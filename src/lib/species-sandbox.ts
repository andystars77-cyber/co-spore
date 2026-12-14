import {
  AccessoryStyle,
  BodyShape,
  DietType,
  EyeStyle,
  MouthStyle,
  PatternStyle,
  SpeciesDNA,
  TailStyle,
  Temperament,
} from "./spore-types";

const BODY_SHAPES: BodyShape[] = ["blob", "oval", "long", "star", "shell"];
const EYE_STYLES: EyeStyle[] = ["cute", "cyclops", "stalk", "fierce", "triple"];
const MOUTH_STYLES: MouthStyle[] = ["filter", "fangs", "beak", "proboscis"];
const TAIL_STYLES: TailStyle[] = ["flagella", "twin", "jet", "spike"];
const ACCESSORIES: AccessoryStyle[] = ["none", "spikes", "wings", "antennae", "crown", "glow"];
const PATTERNS: PatternStyle[] = ["none", "spots", "stripes", "rings"];
const DIETS: DietType[] = ["herbivore", "carnivore", "omnivore"];
const TEMPERAMENTS: Temperament[] = ["friendly", "curious", "predator"];

function pickValid<T extends string>(val: unknown, list: T[], fallback: T): T {
  const s = String(val ?? "").toLowerCase() as T;
  return list.includes(s) ? s : fallback;
}

function validColor(val: unknown, fallback: string): string {
  const s = String(val ?? "").trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(s) ? s : fallback;
}

export type ParsedSpeciesInput = Omit<
  SpeciesDNA,
  "id" | "authorName" | "parentId" | "parentName" | "version" | "changelog" | "likes" | "createdAt"
>;

export function parseSpeciesJson(
  rawText: string
): { ok: true; data: ParsedSpeciesInput } | { ok: false; error: string } {
  if (!rawText.trim()) {
    return { ok: false, error: "请粘贴 AI 生成的物种基因 JSON。" };
  }

  let candidate = rawText.trim();
  const fence = candidate.match(/```(?:json|js|javascript)?\s*([\s\S]*?)```/i);
  if (fence) candidate = fence[1].trim();

  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    return { ok: false, error: "未找到有效的 JSON 对象（需要包含 { ... }）。" };
  }

  candidate = candidate.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1");

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(candidate);
  } catch (e) {
    return {
      ok: false,
      error: `JSON 解析失败：${e instanceof Error ? e.message : "格式错误"}`,
    };
  }

  const name = String(parsed.name ?? "").trim().slice(0, 18);
  if (!name) {
    return { ok: false, error: "缺少物种名称 (name)。" };
  }

  const sizeNum = Number(parsed.size);
  const size = Number.isFinite(sizeNum)
    ? Math.max(0.85, Math.min(1.45, Number(sizeNum.toFixed(2))))
    : 1.05;

  return {
    ok: true,
    data: {
      name,
      description: String(parsed.description ?? "来自 AI 基因实验室的奇妙新物种。").slice(0, 90),
      diet: pickValid(parsed.diet, DIETS, "omnivore"),
      temperament: pickValid(parsed.temperament, TEMPERAMENTS, "curious"),
      catchphrase: String(parsed.catchphrase ?? "哔哩哔哩！交个朋友吗？").slice(0, 32),
      bodyColor: validColor(parsed.bodyColor, "#34d399"),
      accentColor: validColor(parsed.accentColor, "#059669"),
      pattern: pickValid(parsed.pattern, PATTERNS, "spots"),
      bodyShape: pickValid(parsed.bodyShape, BODY_SHAPES, "blob"),
      eyeStyle: pickValid(parsed.eyeStyle, EYE_STYLES, "cute"),
      mouthStyle: pickValid(parsed.mouthStyle, MOUTH_STYLES, "filter"),
      tailStyle: pickValid(parsed.tailStyle, TAIL_STYLES, "flagella"),
      accessory: pickValid(parsed.accessory, ACCESSORIES, "glow"),
      size,
    },
  };
}

export function buildSpeciesAiPrompt(remixTarget?: SpeciesDNA | null): string {
  const spec = `请为致敬《孢子(Spore)》的多人共创生态游戏《共创孢子》设计一个新物种，并【只输出一个标准 JSON 代码块】，不要输出额外说明。

JSON 基因规范：
{
  "name": "物种名（2~8个字，生动有趣）",
  "description": "一句生态习性介绍（40字以内）",
  "diet": "herbivore | carnivore | omnivore",
  "temperament": "friendly | curious | predator",
  "catchphrase": "在世界里遇到玩家时冒出的可爱/搞怪气泡台词（16字以内）",
  "bodyColor": "#主色十六进制（例如 #38bdf8）",
  "accentColor": "#点缀色十六进制（例如 #f472b6）",
  "pattern": "none | spots | stripes | rings",
  "bodyShape": "blob | oval | long | star | shell",
  "eyeStyle": "cute | cyclops | stalk | fierce | triple",
  "mouthStyle": "filter | fangs | beak | proboscis",
  "tailStyle": "flagella | twin | jet | spike",
  "accessory": "none | spikes | wings | antennae | crown | glow",
  "size": 0.9 到 1.4 之间的数字
}`;

  if (!remixTarget) {
    return `${spec}

我想创造的生物灵感是：【在这里写你的脑洞，例如：爱喝奶茶的发光水母 / 喷气式暴躁海星 / 戴皇冠的深海小龙】`;
  }

  return `${spec}

请基于朋友「${remixTarget.authorName}」创造的物种《${remixTarget.name}》(v${remixTarget.version}) 进行基因魔改进化！
原版基因如下：
${JSON.stringify(
  {
    name: remixTarget.name,
    description: remixTarget.description,
    diet: remixTarget.diet,
    temperament: remixTarget.temperament,
    catchphrase: remixTarget.catchphrase,
    bodyColor: remixTarget.bodyColor,
    accentColor: remixTarget.accentColor,
    pattern: remixTarget.pattern,
    bodyShape: remixTarget.bodyShape,
    eyeStyle: remixTarget.eyeStyle,
    mouthStyle: remixTarget.mouthStyle,
    tailStyle: remixTarget.tailStyle,
    accessory: remixTarget.accessory,
    size: remixTarget.size,
  },
  null,
  2
)}

我希望它的进化/魔改方向是：【例如：进化出双翼和发光触角，性格变得更爱社交】`;
}
