import { NextResponse } from "next/server";
import { parseSpeciesJson } from "@/lib/species-sandbox";
import { readSporepedia, writeSporepedia } from "@/lib/spore-store";
import { SpeciesDNA } from "@/lib/spore-types";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({ species: await readSporepedia() });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const action = String(body.action ?? "publish");
    const list = await readSporepedia();

    if (action === "like") {
      const id = String(body.id ?? "");
      const target = list.find((s) => s.id === id);
      if (!target) {
        return NextResponse.json({ error: "未找到该物种。" }, { status: 404 });
      }
      target.likes = (target.likes || 0) + 1;
      await writeSporepedia(list);
      return NextResponse.json({ species: await readSporepedia() });
    }

    const authorName =
      String(body.authorName ?? "进化者").trim().slice(0, 16) || "进化者";
    const parentId = body.parentId ? String(body.parentId) : null;
    const changelog =
      String(body.changelog ?? "").trim().slice(0, 60) ||
      (parentId ? "基因魔改升级" : "新物种诞生");

    let parsedData;
    if (body.rawCode) {
      const parsed = parseSpeciesJson(String(body.rawCode));
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      parsedData = parsed.data;
    } else if (body.dna) {
      const parsed = parseSpeciesJson(JSON.stringify(body.dna));
      if (!parsed.ok) {
        return NextResponse.json({ error: parsed.error }, { status: 400 });
      }
      parsedData = parsed.data;
    } else {
      return NextResponse.json({ error: "缺少物种基因数据。" }, { status: 400 });
    }

    const parent = parentId ? list.find((s) => s.id === parentId) ?? null : null;
    const newSpecies: SpeciesDNA = {
      id: `sp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ...parsedData,
      authorName,
      parentId: parent ? parent.id : null,
      version: parent ? parent.version + 1 : 1,
      changelog,
      likes: 1,
      createdAt: new Date().toISOString(),
    };

    list.unshift(newSpecies);
    await writeSporepedia(list);

    return NextResponse.json({
      created: newSpecies,
      message: `🎉 新物种《${newSpecies.name}》v${newSpecies.version} 已投放进共享生态世界！`,
      species: await readSporepedia(),
    });
  } catch {
    return NextResponse.json({ error: "保存物种失败。" }, { status: 500 });
  }
}
