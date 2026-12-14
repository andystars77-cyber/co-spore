import fs from "fs";
import path from "path";

const KV_URL =
  process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL || "";
const KV_TOKEN =
  process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN || "";

const LOCAL_DIR =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "co-spore-data")
    : path.join(process.cwd(), "data");

export function isCloudKvEnabled(): boolean {
  return Boolean(KV_URL && KV_TOKEN);
}

/**
 * Unified JSON KV store:
 * - Uses Vercel KV / Upstash Redis automatically when env vars are present
 * - Falls back to local JSON file (or /tmp on Vercel) for zero-config play
 */
export async function kvGetJson<T>(key: string, fallback: T): Promise<T> {
  if (isCloudKvEnabled()) {
    try {
      const res = await fetch(`${KV_URL}/get/${encodeURIComponent(key)}`, {
        headers: { Authorization: `Bearer ${KV_TOKEN}` },
        cache: "no-store",
      });
      if (res.ok) {
        const payload = await res.json();
        if (payload && payload.result) {
          return typeof payload.result === "string"
            ? (JSON.parse(payload.result) as T)
            : (payload.result as T);
        }
      }
    } catch {
      // fall through to fallback
    }
    return fallback;
  }

  try {
    if (!fs.existsSync(LOCAL_DIR)) {
      fs.mkdirSync(LOCAL_DIR, { recursive: true });
    }
    const file = path.join(LOCAL_DIR, `${key}.json`);
    if (!fs.existsSync(file)) {
      fs.writeFileSync(file, JSON.stringify(fallback, null, 2), "utf-8");
      return fallback;
    }
    const raw = fs.readFileSync(file, "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function kvSetJson<T>(key: string, value: T): Promise<void> {
  if (isCloudKvEnabled()) {
    try {
      await fetch(`${KV_URL}/set/${encodeURIComponent(key)}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${KV_TOKEN}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(JSON.stringify(value)),
      });
      return;
    } catch {
      // fall through
    }
  }

  try {
    if (!fs.existsSync(LOCAL_DIR)) {
      fs.mkdirSync(LOCAL_DIR, { recursive: true });
    }
    const file = path.join(LOCAL_DIR, `${key}.json`);
    fs.writeFileSync(file, JSON.stringify(value, null, 2), "utf-8");
  } catch {
    // ignore readonly filesystem errors
  }
}
