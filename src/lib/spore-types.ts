export type EvolutionStage = "cell" | "creature" | "tribe";
export type DietType = "herbivore" | "carnivore" | "omnivore";
export type Temperament = "friendly" | "curious" | "predator";

export type BodyShape = "blob" | "oval" | "long" | "star" | "shell";
export type EyeStyle = "cute" | "cyclops" | "stalk" | "fierce" | "triple";
export type MouthStyle = "filter" | "fangs" | "beak" | "proboscis";
export type TailStyle = "flagella" | "twin" | "jet" | "spike";
export type AccessoryStyle = "none" | "spikes" | "wings" | "antennae" | "crown" | "glow";
export type PatternStyle = "none" | "spots" | "stripes" | "rings";

export interface SpeciesDNA {
  id: string;
  name: string;
  authorName: string;
  description: string;
  diet: DietType;
  temperament: Temperament;
  catchphrase: string;
  bodyColor: string;
  accentColor: string;
  pattern: PatternStyle;
  bodyShape: BodyShape;
  eyeStyle: EyeStyle;
  mouthStyle: MouthStyle;
  tailStyle: TailStyle;
  accessory: AccessoryStyle;
  size: number; // 0.85 ~ 1.45
  parentId?: string | null;
  parentName?: string | null;
  version: number;
  changelog: string;
  likes: number;
  createdAt: string;
}

export interface SpeciesStats {
  speed: number;
  attack: number;
  charm: number;
  health: number;
}

export function computeSpeciesStats(dna: Pick<
  SpeciesDNA,
  "bodyShape" | "mouthStyle" | "tailStyle" | "accessory" | "size"
>): SpeciesStats {
  let speed = 55;
  let attack = 30;
  let charm = 40;
  let health = 60;

  if (dna.tailStyle === "jet") speed += 28;
  else if (dna.tailStyle === "twin") speed += 20;
  else if (dna.tailStyle === "flagella") speed += 14;
  else if (dna.tailStyle === "spike") {
    speed += 8;
    attack += 18;
  }

  if (dna.mouthStyle === "fangs") attack += 30;
  else if (dna.mouthStyle === "beak") {
    attack += 16;
    charm += 12;
  } else if (dna.mouthStyle === "proboscis") {
    attack += 10;
    speed += 6;
  } else if (dna.mouthStyle === "filter") {
    charm += 18;
    health += 15;
  }

  if (dna.accessory === "spikes") attack += 25;
  else if (dna.accessory === "wings") {
    speed += 15;
    charm += 20;
  } else if (dna.accessory === "antennae") charm += 25;
  else if (dna.accessory === "crown") charm += 35;
  else if (dna.accessory === "glow") {
    charm += 22;
    health += 12;
  }

  if (dna.bodyShape === "shell") {
    health += 30;
    speed -= 8;
  } else if (dna.bodyShape === "long") {
    speed += 12;
  } else if (dna.bodyShape === "star") {
    charm += 15;
  }

  health += Math.round((dna.size - 1) * 40);
  speed -= Math.round((dna.size - 1) * 18);

  return {
    speed: Math.max(25, Math.min(100, speed)),
    attack: Math.max(15, Math.min(100, attack)),
    charm: Math.max(20, Math.min(100, charm)),
    health: Math.max(40, Math.min(120, health)),
  };
}

export const STAGE_META: Record<
  EvolutionStage,
  {
    name: string;
    subtitle: string;
    nextDna: number | null;
    nextStage: EvolutionStage | null;
    goalText: string;
  }
> = {
  cell: {
    name: "细胞阶段 · 原始海洋",
    subtitle: "吞噬浮游植物与小型微生物，躲避巨型捕食者，积累 DNA 完成登陆进化！",
    nextDna: 120,
    nextStage: "creature",
    goalText: "攒够 120 DNA 即可进化登陆！",
  },
  creature: {
    name: "生物阶段 · 远古大陆",
    subtitle: "用鼠标/WASD 探索大陆！靠近朋友的物种按 [E] 友好共舞结盟，或按 [Space] 冲刺狩猎！",
    nextDna: 280,
    nextStage: "tribe",
    goalText: "结识伙伴并攒够 280 DNA 开启部落文明！",
  },
  tribe: {
    name: "部落阶段 · 共创聚落",
    subtitle: "你的物种已点亮智慧火种！带领族人采集果实、点击地图修建部落图腾与小屋，和朋友物种共存！",
    nextDna: null,
    nextStage: null,
    goalText: "自由扩建部落，并去 AI 孢子百科创造更多物种加入生态！",
  },
};
