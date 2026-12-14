"use client";

import React, { useEffect, useRef } from "react";
import { computeSpeciesStats, EvolutionStage, SpeciesDNA } from "@/lib/spore-types";
import { drawCreature } from "@/lib/creature-render";

export type TribeBuildingKind = "hut" | "totem" | "tower" | "wonder";

export const TRIBE_BUILDING_META: Record<
  TribeBuildingKind,
  { name: string; emoji: string; cost: number; desc: string }
> = {
  hut: {
    name: "繁育小屋",
    emoji: "⛺",
    cost: 25,
    desc: "自动孵化 1 只族人帮你采果子与护卫营地",
  },
  totem: {
    name: "社交图腾",
    emoji: "🥁",
    cost: 30,
    desc: "音乐光环吸引路过物种来做客送礼结盟",
  },
  tower: {
    name: "尖刺哨塔",
    emoji: "🛡️",
    cost: 45,
    desc: "牵制并击退靠近营地的掠食者（上限 3 座，需配合族人迎战）",
  },
  wonder: {
    name: "部落奇观",
    emoji: "✨",
    cost: 60,
    desc: "金色光环加速所有族人并产出高额被动 DNA",
  },
};

interface SporeCanvasProps {
  stage: EvolutionStage;
  playerDna: SpeciesDNA;
  communitySpecies: SpeciesDNA[];
  onDnaGain: (amount: number, reason?: string) => void;
  onAllyCountChange: (count: number) => void;
  onTribeStatsChange: (stats: {
    buildings: number;
    workers: number;
    alliedTribes: number;
  }) => void;
  onWorldWonderChange?: (info: {
    level: number;
    progress: number;
    target: number;
    nearPlaza: boolean;
    biomeName: string;
  }) => void;
  triggerActionRef: React.MutableRefObject<{
    dash: () => void;
    socialize: () => void;
    buildStructure: (kind: TribeBuildingKind) => void;
    donateWonder: () => boolean;
  } | null>;
}

interface FoodPellet {
  x: number;
  y: number;
  kind: "plant" | "meat" | "fossil";
  value: number;
  radius: number;
}

interface NpcEntity {
  id: string;
  dna: SpeciesDNA;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  hp: number;
  maxHp: number;
  allied: boolean;
  homeCampId?: string;
  speech: string | null;
  speechTimer: number;
  hurtFlash: number;
  dancePulse: number;
  wanderTimer: number;
}

interface TribeWorker {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  carrying: boolean;
  carryColor: string;
  targetFoodIdx: number | null;
  attackCooldown: number;
}

interface TribeStructure {
  x: number;
  y: number;
  kind: "campfire" | TribeBuildingKind;
  color: string;
  cooldown: number;
}

interface NeighborCamp {
  id: string;
  species: SpeciesDNA;
  x: number;
  y: number;
  allied: boolean;
  giftTimer: number;
}

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  text?: string;
}

const WORLD_SIZE = 6000;
const PLAZA_X = WORLD_SIZE / 2;
const PLAZA_Y = WORLD_SIZE / 2;
const PLAZA_RADIUS = 460;

type BiomeId = "plaza" | "forest" | "volcano" | "oasis" | "tundra";

function getBiomeAt(x: number, y: number): BiomeId {
  if (Math.hypot(x - PLAZA_X, y - PLAZA_Y) <= PLAZA_RADIUS) return "plaza";
  if (x < PLAZA_X && y < PLAZA_Y) return "forest";
  if (x >= PLAZA_X && y < PLAZA_Y) return "volcano";
  if (x < PLAZA_X && y >= PLAZA_Y) return "oasis";
  return "tundra";
}

const BIOME_LABEL: Record<BiomeId, string> = {
  plaza: "🏛️ 中央公共广场（安全区）",
  forest: "🌲 翡翠密林",
  volcano: "🌋 赤岩火山原",
  oasis: "🏖️ 碧蓝浅滩绿洲",
  tundra: "❄️ 霜晶苔原",
};

const WONDER_TARGETS = [60, 140, 260, 420, 650];

export function SporeCanvas({
  stage,
  playerDna,
  communitySpecies,
  onDnaGain,
  onAllyCountChange,
  onTribeStatsChange,
  onWorldWonderChange,
  triggerActionRef,
}: SporeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef(stage);
  const playerDnaRef = useRef(playerDna);
  const communityRef = useRef(communitySpecies);
  const onDnaGainRef = useRef(onDnaGain);
  const onAllyRef = useRef(onAllyCountChange);
  const onTribeStatsRef = useRef(onTribeStatsChange);
  const onWonderRef = useRef(onWorldWonderChange);

  stageRef.current = stage;
  playerDnaRef.current = playerDna;
  communityRef.current = communitySpecies;
  onDnaGainRef.current = onDnaGain;
  onAllyRef.current = onAllyCountChange;
  onTribeStatsRef.current = onTribeStatsChange;
  onWonderRef.current = onWorldWonderChange;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Place player camp just southwest of the Central Plaza so it's easy to explore both!
    const campCenter = { x: PLAZA_X - 520, y: PLAZA_Y + 420 };

    const player = {
      x: campCenter.x + 80,
      y: campCenter.y - 40,
      vx: 0,
      vy: 0,
      angle: 0,
      dashTimer: 0,
      dashCooldown: 0,
      danceTimer: 0,
      hurtFlash: 0,
    };

    const worldWonder = {
      level: 1,
      progress: 20,
    };

    const pointer = { active: false, screenX: 0, screenY: 0 };
    const keys: Record<string, boolean> = {};

    const particles: Particle[] = [];
    const projectiles: Projectile[] = [];
    const foods: FoodPellet[] = [];
    const npcs: NpcEntity[] = [];
    const workers: TribeWorker[] = [];
    const structures: TribeStructure[] = [
      {
        x: campCenter.x,
        y: campCenter.y,
        kind: "campfire",
        color: "#f97316",
        cooldown: 0,
      },
    ];
    const neighborCamps: NeighborCamp[] = [];

    const deco = Array.from({ length: 420 }, (_, i) => {
      const x = (i * 977 + 173) % WORLD_SIZE;
      const y = (i * 1453 + 311) % WORLD_SIZE;
      return {
        x,
        y,
        r: 18 + (i % 28),
        biome: getBiomeAt(x, y),
      };
    });

    const emitTribeStats = () => {
      onTribeStatsRef.current({
        buildings: structures.length,
        workers: workers.length,
        alliedTribes: neighborCamps.filter((c) => c.allied).length,
      });
    };

    const spawnParticles = (
      x: number,
      y: number,
      color: string,
      count: number,
      text?: string
    ) => {
      if (text) {
        particles.push({
          x,
          y: y - 16,
          vx: 0,
          vy: -36,
          life: 1.25,
          maxLife: 1.25,
          color,
          size: 13,
          text,
        });
      }
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 30 + Math.random() * 85;
        particles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          life: 0.5 + Math.random() * 0.35,
          maxLife: 0.85,
          color,
          size: 3 + Math.random() * 4,
        });
      }
    };

    const spawnFood = () => {
      const fx = 140 + Math.random() * (WORLD_SIZE - 280);
      const fy = 140 + Math.random() * (WORLD_SIZE - 280);
      const biome = getBiomeAt(fx, fy);
      const r = Math.random();
      let kind: FoodPellet["kind"] = "plant";
      if (biome === "volcano") {
        kind = r < 0.25 ? "plant" : r < 0.65 ? "meat" : "fossil";
      } else if (biome === "tundra") {
        kind = r < 0.4 ? "plant" : r < 0.65 ? "meat" : "fossil";
      } else if (biome === "forest" || biome === "oasis") {
        kind = r < 0.78 ? "plant" : r < 0.92 ? "meat" : "fossil";
      } else {
        kind = r < 0.62 ? "plant" : r < 0.9 ? "meat" : "fossil";
      }
      foods.push({
        x: fx,
        y: fy,
        kind,
        value: kind === "fossil" ? 18 : kind === "meat" ? 12 : 8,
        radius: kind === "fossil" ? 11 : kind === "meat" ? 9 : 7,
      });
    };

    const spawnWorker = (x: number, y: number) => {
      workers.push({
        id: `wk_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
        x,
        y,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        carrying: false,
        carryColor: "#ec4899",
        targetFoodIdx: null,
        attackCooldown: 0,
      });
    };

    const spawnNpc = (dna: SpeciesDNA, nearX?: number, nearY?: number, homeCampId?: string) => {
      let nx = nearX ?? 180 + Math.random() * (WORLD_SIZE - 360);
      let ny = nearY ?? 180 + Math.random() * (WORLD_SIZE - 360);
      if (nearX === undefined && Math.hypot(nx - player.x, ny - player.y) < 260) {
        nx = ((nx + 500) % (WORLD_SIZE - 200)) + 100;
      }
      const maxHp = dna.temperament === "predator" ? 10 : 5;
      npcs.push({
        id: `npc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dna,
        x: nx,
        y: ny,
        vx: 0,
        vy: 0,
        angle: Math.random() * Math.PI * 2,
        hp: maxHp,
        maxHp,
        allied: false,
        homeCampId,
        speech: null,
        speechTimer: 0,
        hurtFlash: 0,
        dancePulse: 0,
        wanderTimer: 0,
      });
    };

    // Seed initial foods for 6000x6000 world
    for (let i = 0; i < 320; i++) spawnFood();
    spawnWorker(campCenter.x + 35, campCenter.y + 25);

    const ensureWorldPopulated = () => {
      const list = communityRef.current;
      if (!list.length) return;
      while (npcs.length < 48) {
        spawnNpc(list[npcs.length % list.length]);
      }
      // Create 4 Neighbor Friend Tribe Camps—one in each ecological biome!
      if (neighborCamps.length === 0 && list.length >= 2) {
        const spots = [
          { x: 1550, y: 1550 }, // NW Emerald Forest
          { x: 4450, y: 1550 }, // NE Volcanic Highlands
          { x: 1550, y: 4450 }, // SW Coral Oasis
          { x: 4450, y: 4450 }, // SE Frost Tundra
        ];
        spots.forEach((spot, idx) => {
          const sp = list[idx % list.length];
          const campId = `camp_${idx}`;
          neighborCamps.push({
            id: campId,
            species: sp,
            x: spot.x,
            y: spot.y,
            allied: false,
            giftTimer: 8,
          });
          spawnNpc(sp, spot.x + 45, spot.y + 20, campId);
          spawnNpc(sp, spot.x - 40, spot.y - 25, campId);
        });
      }
    };
    ensureWorldPopulated();
    emitTribeStats();

    const doDash = () => {
      if (player.dashCooldown > 0) return;
      player.dashTimer = 0.28;
      player.dashCooldown = 1.05;
      spawnParticles(player.x, player.y, "#38bdf8", 10);
    };

    const doSocialize = () => {
      player.danceTimer = 1.25;
      spawnParticles(player.x, player.y, "#f472b6", 14, "🎵 共舞交流!");
      let newlyAllied = 0;
      for (const npc of npcs) {
        const dist = Math.hypot(npc.x - player.x, npc.y - player.y);
        if (dist < 190) {
          npc.dancePulse = 1.6;
          npc.speech = npc.dna.catchphrase;
          npc.speechTimer = 3.5;
          if (!npc.allied) {
            npc.allied = true;
            newlyAllied++;
            spawnParticles(npc.x, npc.y, "#4ade80", 12, "💚 结为伙伴 +20 DNA");
            onDnaGainRef.current(20, `与《${npc.dna.name}》成为生态伙伴！`);
          }
        }
      }
      // Also check Neighbor Tribe Camp diplomacy!
      if (stageRef.current === "tribe") {
        for (const camp of neighborCamps) {
          const dist = Math.hypot(camp.x - player.x, camp.y - player.y);
          if (dist < 170 && !camp.allied) {
            camp.allied = true;
            spawnParticles(
              camp.x,
              camp.y,
              "#facc15",
              22,
              `🤝 与【${camp.species.name}部落】结盟！+45 DNA`
            );
            onDnaGainRef.current(
              45,
              `🎉 你与「${camp.species.authorName}」的【${camp.species.name}部落】缔结了同盟！`
            );
            emitTribeStats();
          }
        }
      }
      if (newlyAllied > 0) {
        onAllyRef.current(npcs.filter((n) => n.allied).length);
      }
    };

    const doBuildStructure = (kind: TribeBuildingKind) => {
      if (stageRef.current !== "tribe") return;
      const bx = Math.max(
        80,
        Math.min(WORLD_SIZE - 80, player.x + Math.cos(player.angle) * 68)
      );
      const by = Math.max(
        80,
        Math.min(WORLD_SIZE - 80, player.y + Math.sin(player.angle) * 68)
      );
      structures.push({
        x: bx,
        y: by,
        kind,
        color: playerDnaRef.current.bodyColor,
        cooldown: 0,
      });

      const meta = TRIBE_BUILDING_META[kind];
      spawnParticles(bx, by, "#fbbf24", 18, `${meta.emoji} ${meta.name}落成!`);

      if (kind === "hut") {
        spawnWorker(bx + 26, by + 22);
        spawnParticles(bx + 26, by + 22, "#4ade80", 10, "🐣 新族人诞生!");
      }
      emitTribeStats();
    };

    const doDonateWonder = (): boolean => {
      const dist = Math.hypot(player.x - PLAZA_X, player.y - PLAZA_Y);
      if (dist > PLAZA_RADIUS + 40) return false;
      const target = WONDER_TARGETS[Math.min(worldWonder.level - 1, WONDER_TARGETS.length - 1)];
      worldWonder.progress += 20;
      spawnParticles(PLAZA_X, PLAZA_Y, "#facc15", 16, "🏛️ 捐献 +20 奇观进度!");
      if (worldWonder.progress >= target && worldWonder.level < 5) {
        worldWonder.progress -= target;
        worldWonder.level += 1;
        spawnParticles(
          PLAZA_X,
          PLAZA_Y,
          "#fef08a",
          30,
          `✨ 世界奇观升至 Lv.${worldWonder.level}！`
        );
        onDnaGainRef.current(
          30,
          `🏛️ 全服共享【创世奇观】升至 Lv.${worldWonder.level}！获得 30 DNA 庆典奖励！`
        );
      }
      return true;
    };

    triggerActionRef.current = {
      dash: doDash,
      socialize: doSocialize,
      buildStructure: doBuildStructure,
      donateWonder: doDonateWonder,
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }
      keys[e.key.toLowerCase()] = true;
      if (e.code === "Space") {
        e.preventDefault();
        doDash();
      } else if (e.key.toLowerCase() === "e") {
        doSocialize();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys[e.key.toLowerCase()] = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.active = true;
      pointer.screenX = e.clientX - rect.left;
      pointer.screenY = e.clientY - rect.top;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!pointer.active) return;
      const rect = canvas.getBoundingClientRect();
      pointer.screenX = e.clientX - rect.left;
      pointer.screenY = e.clientY - rect.top;
    };
    const onPointerUp = () => {
      pointer.active = false;
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    canvas.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    let lastTime = performance.now();
    let passiveTick = 0;
    let rafId = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now / 1000;

      const dpr = window.devicePixelRatio || 1;
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
        canvas.width = Math.floor(cw * dpr);
        canvas.height = Math.floor(ch * dpr);
      }

      const curStage = stageRef.current;
      const pDna = playerDnaRef.current;
      const pStats = computeSpeciesStats(pDna);

      ensureWorldPopulated();
      const latestSpecies = communityRef.current[0];
      if (latestSpecies && !npcs.some((n) => n.dna.id === latestSpecies.id)) {
        spawnNpc(latestSpecies);
      }
      if (foods.length < 300) spawnFood();

      // Periodically report player biome & World Wonder proximity to HUD
      const curBiome = getBiomeAt(player.x, player.y);
      const nearPlaza = Math.hypot(player.x - PLAZA_X, player.y - PLAZA_Y) <= PLAZA_RADIUS + 20;
      if (Math.floor(now / 350) !== Math.floor((now - dt * 1000) / 350)) {
        const target =
          WONDER_TARGETS[Math.min(worldWonder.level - 1, WONDER_TARGETS.length - 1)];
        onWonderRef.current?.({
          level: worldWonder.level,
          progress: worldWonder.progress,
          target,
          nearPlaza,
          biomeName: BIOME_LABEL[curBiome],
        });
      }

      // Count wonders for Tribe speed & passive bonus
      const wonderCount = structures.filter((s) => s.kind === "wonder").length;

      // ================= TRIBE STAGE MECHANICS =================
      if (curStage === "tribe") {
        // 1. Passive DNA from structures & allied neighbor camps
        passiveTick += dt;
        if (passiveTick >= 5) {
          passiveTick = 0;
          const alliedCount = neighborCamps.filter((c) => c.allied).length;
          const tribeGain = structures.length * 4 + wonderCount * 10 + alliedCount * 8;
          onDnaGainRef.current(tribeGain);
          spawnParticles(
            campCenter.x,
            campCenter.y,
            "#fbbf24",
            5,
            `🔥 部落丰收 +${tribeGain} DNA`
          );
        }

        // 2. Structure active abilities (Defense Tower & Social Totem)
        for (const st of structures) {
          if (st.cooldown > 0) st.cooldown -= dt;

          // Defense Tower: balanced suppression & knockback (range 190, 2.6s cooldown)
          if (st.kind === "tower" && st.cooldown <= 0) {
            let targetNpc: NpcEntity | null = null;
            let bestDist = 190;
            for (const npc of npcs) {
              if (npc.allied || npc.dna.temperament !== "predator") continue;
              const d = Math.hypot(npc.x - st.x, npc.y - st.y);
              if (d < bestDist) {
                bestDist = d;
                targetNpc = npc;
              }
            }
            if (targetNpc) {
              st.cooldown = 2.6;
              const ang = Math.atan2(targetNpc.y - st.y, targetNpc.x - st.x);
              projectiles.push({
                x: st.x,
                y: st.y - 12,
                vx: Math.cos(ang) * 320,
                vy: Math.sin(ang) * 320,
                life: 0.65,
                color: "#f97316",
              });
              spawnParticles(st.x, st.y - 12, "#fb923c", 3);
            }
          }

          // Social Totem: pulse music aura, lure & befriend passing species!
          if (st.kind === "totem" && st.cooldown <= 0) {
            st.cooldown = 4.5;
            for (const npc of npcs) {
              const d = Math.hypot(npc.x - st.x, npc.y - st.y);
              if (d < 250) {
                npc.dancePulse = 1.4;
                npc.speech = npc.dna.catchphrase;
                npc.speechTimer = 3.0;
                if (!npc.allied) {
                  npc.allied = true;
                  onAllyRef.current(npcs.filter((n) => n.allied).length);
                  onDnaGainRef.current(15, `🥁 社交图腾吸引了《${npc.dna.name}》加入盟友！`);
                  spawnParticles(npc.x, npc.y, "#f472b6", 10, "🥁 图腾感化 +15 DNA");
                } else {
                  onDnaGainRef.current(6);
                  spawnParticles(st.x, st.y - 16, "#f472b6", 5, "🎵 盟友赠礼 +6 DNA");
                }
                break;
              }
            }
          }
        }

        // 3. Tribe Workers AI (Gather food -> return to campfire, or fight predators!)
        const workerSpeed = 125 + wonderCount * 22;
        for (const wk of workers) {
          if (wk.attackCooldown > 0) wk.attackCooldown -= dt;

          // Check if a hostile predator is threatening camp
          let threat: NpcEntity | null = null;
          for (const npc of npcs) {
            if (
              !npc.allied &&
              npc.dna.temperament === "predator" &&
              Math.hypot(npc.x - campCenter.x, npc.y - campCenter.y) < 320
            ) {
              threat = npc;
              break;
            }
          }

          if (threat) {
            const ang = Math.atan2(threat.y - wk.y, threat.x - wk.x);
            wk.vx = Math.cos(ang) * (workerSpeed * 1.15);
            wk.vy = Math.sin(ang) * (workerSpeed * 1.15);
            wk.angle = ang;
            if (
              Math.hypot(threat.x - wk.x, threat.y - wk.y) < 30 &&
              wk.attackCooldown <= 0
            ) {
              wk.attackCooldown = 1.0;
              threat.hp -= 1;
              threat.hurtFlash = 0.25;
              spawnParticles(threat.x, threat.y, "#fb7185", 6, "⚔️ 族人反击!");
              if (threat.hp <= 0) {
                const idx = npcs.indexOf(threat);
                if (idx >= 0) npcs.splice(idx, 1);
                onDnaGainRef.current(20, "族人们联手击退了入侵掠食者！");
                spawnParticles(threat.x, threat.y, "#f43f5e", 14, "+20 DNA");
              }
            }
          } else if (wk.carrying) {
            // Return to campfire to deposit food!
            const d = Math.hypot(campCenter.x - wk.x, campCenter.y - wk.y);
            const ang = Math.atan2(campCenter.y - wk.y, campCenter.x - wk.x);
            wk.vx = Math.cos(ang) * workerSpeed;
            wk.vy = Math.sin(ang) * workerSpeed;
            wk.angle = ang;
            if (d < 34) {
              wk.carrying = false;
              const deposit = 10 + wonderCount * 3;
              onDnaGainRef.current(deposit);
              spawnParticles(
                campCenter.x,
                campCenter.y,
                "#4ade80",
                7,
                `🧺 族人入库 +${deposit} DNA`
              );
            }
          } else {
            // Seek nearest food pellet
            let nearestIdx = -1;
            let bestDist = 650;
            for (let i = 0; i < foods.length; i++) {
              const d = Math.hypot(foods[i].x - wk.x, foods[i].y - wk.y);
              if (d < bestDist) {
                bestDist = d;
                nearestIdx = i;
              }
            }
            if (nearestIdx >= 0) {
              const target = foods[nearestIdx];
              const ang = Math.atan2(target.y - wk.y, target.x - wk.x);
              wk.vx = Math.cos(ang) * workerSpeed;
              wk.vy = Math.sin(ang) * workerSpeed;
              wk.angle = ang;
              if (bestDist < 22) {
                wk.carrying = true;
                wk.carryColor =
                  target.kind === "fossil"
                    ? "#facc15"
                    : target.kind === "meat"
                    ? "#fb7185"
                    : "#ec4899";
                foods.splice(nearestIdx, 1);
              }
            } else {
              // Patrol near camp
              const ang = Math.atan2(campCenter.y - wk.y, campCenter.x - wk.x) + 0.8;
              wk.vx = Math.cos(ang) * 60;
              wk.vy = Math.sin(ang) * 60;
              wk.angle = ang;
            }
          }

          wk.x = Math.max(40, Math.min(WORLD_SIZE - 40, wk.x + wk.vx * dt));
          wk.y = Math.max(40, Math.min(WORLD_SIZE - 40, wk.y + wk.vy * dt));
        }
      }

      // Update Defense Tower Projectiles
      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        pr.life -= dt;
        let hit = false;
        for (let j = npcs.length - 1; j >= 0; j--) {
          const npc = npcs[j];
          if (npc.allied || npc.dna.temperament !== "predator") continue;
          if (Math.hypot(npc.x - pr.x, npc.y - pr.y) < 26) {
            hit = true;
            npc.hp -= 1;
            npc.hurtFlash = 0.25;
            npc.vx += pr.vx * 0.45;
            npc.vy += pr.vy * 0.45;
            spawnParticles(npc.x, npc.y, "#fb923c", 8, "🛡️ 哨塔命中!");
            if (npc.hp <= 0) {
              npcs.splice(j, 1);
              onDnaGainRef.current(8);
              spawnParticles(npc.x, npc.y, "#f43f5e", 10, "🛡️ 击退 +8 DNA");
            }
            break;
          }
        }
        if (hit || pr.life <= 0) projectiles.splice(i, 1);
      }

      // ================= PLAYER MOVEMENT =================
      let ix = 0;
      let iy = 0;
      if (keys["w"] || keys["arrowup"]) iy -= 1;
      if (keys["s"] || keys["arrowdown"]) iy += 1;
      if (keys["a"] || keys["arrowleft"]) ix -= 1;
      if (keys["d"] || keys["arrowright"]) ix += 1;

      if (ix === 0 && iy === 0 && pointer.active) {
        const dx = pointer.screenX - cw / 2;
        const dy = pointer.screenY - ch / 2;
        const dist = Math.hypot(dx, dy);
        if (dist > 14) {
          ix = dx / dist;
          iy = dy / dist;
        }
      }

      const baseSpeed = 145 + pStats.speed * 1.6;
      const speedMult = player.dashTimer > 0 ? 2.15 : 1;
      if (ix !== 0 || iy !== 0) {
        const len = Math.hypot(ix, iy);
        const tx = (ix / len) * baseSpeed * speedMult;
        const ty = (iy / len) * baseSpeed * speedMult;
        player.vx += (tx - player.vx) * Math.min(1, dt * 8);
        player.vy += (ty - player.vy) * Math.min(1, dt * 8);
        const targetAngle = Math.atan2(iy, ix);
        let diff = targetAngle - player.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.angle += diff * Math.min(1, dt * 10);
      } else {
        player.vx *= Math.pow(0.08, dt);
        player.vy *= Math.pow(0.08, dt);
      }

      player.x = Math.max(40, Math.min(WORLD_SIZE - 40, player.x + player.vx * dt));
      player.y = Math.max(40, Math.min(WORLD_SIZE - 40, player.y + player.vy * dt));
      if (player.dashTimer > 0) player.dashTimer -= dt;
      if (player.dashCooldown > 0) player.dashCooldown -= dt;
      if (player.danceTimer > 0) player.danceTimer -= dt;
      if (player.hurtFlash > 0) player.hurtFlash -= dt;

      // Eat Food Pellets
      for (let i = foods.length - 1; i >= 0; i--) {
        const f = foods[i];
        if (Math.hypot(f.x - player.x, f.y - player.y) < 28 * pDna.size + f.radius) {
          foods.splice(i, 1);
          onDnaGainRef.current(f.value);
          spawnParticles(
            f.x,
            f.y,
            f.kind === "fossil" ? "#facc15" : f.kind === "meat" ? "#fb7185" : "#4ade80",
            7,
            `+${f.value} DNA`
          );
        }
      }

      // Update Community NPCs
      for (let i = npcs.length - 1; i >= 0; i--) {
        const npc = npcs[i];
        npc.wanderTimer -= dt;
        if (npc.speechTimer > 0) {
          npc.speechTimer -= dt;
          if (npc.speechTimer <= 0) npc.speech = null;
        }
        if (npc.hurtFlash > 0) npc.hurtFlash -= dt;
        if (npc.dancePulse > 0) npc.dancePulse -= dt;

        const distToPlayer = Math.hypot(player.x - npc.x, player.y - npc.y);

        if (npc.allied) {
          if (distToPlayer > 95) {
            const ang = Math.atan2(player.y - npc.y, player.x - npc.x);
            npc.vx += (Math.cos(ang) * 145 - npc.vx) * dt * 3;
            npc.vy += (Math.sin(ang) * 145 - npc.vy) * dt * 3;
          } else {
            npc.vx *= 0.94;
            npc.vy *= 0.94;
          }
        } else if (
          npc.dna.temperament === "predator" &&
          distToPlayer < 240 &&
          npc.dna.size > pDna.size * 0.95 &&
          getBiomeAt(player.x, player.y) !== "plaza"
        ) {
          const ang = Math.atan2(player.y - npc.y, player.x - npc.x);
          npc.vx += (Math.cos(ang) * 125 - npc.vx) * dt * 3;
          npc.vy += (Math.sin(ang) * 125 - npc.vy) * dt * 3;
          if (!npc.speech && Math.random() < 0.008) {
            npc.speech = npc.dna.catchphrase;
            npc.speechTimer = 2.5;
          }
        } else if (npc.wanderTimer <= 0) {
          npc.wanderTimer = 1.6 + Math.random() * 2.5;
          const ang = Math.random() * Math.PI * 2;
          const spd = 45 + Math.random() * 60;
          npc.vx = Math.cos(ang) * spd;
          npc.vy = Math.sin(ang) * spd;
        }

        npc.x = Math.max(50, Math.min(WORLD_SIZE - 50, npc.x + npc.vx * dt));
        npc.y = Math.max(50, Math.min(WORLD_SIZE - 50, npc.y + npc.vy * dt));
        if (Math.hypot(npc.vx, npc.vy) > 5) {
          npc.angle = Math.atan2(npc.vy, npc.vx);
        }

        if (!npc.allied && distToPlayer < 32 * (pDna.size + npc.dna.size) * 0.5) {
          if (player.dashTimer > 0 || pStats.attack >= 65) {
            npc.hp -= player.dashTimer > 0 ? 3 : 2;
            npc.hurtFlash = 0.25;
            const pushAng = Math.atan2(npc.y - player.y, npc.x - player.x);
            npc.vx = Math.cos(pushAng) * 240;
            npc.vy = Math.sin(pushAng) * 240;
            spawnParticles(npc.x, npc.y, "#fb7185", 8);
            if (npc.hp <= 0) {
              npcs.splice(i, 1);
              onDnaGainRef.current(25, `捕食了《${npc.dna.name}》，获得基因精华！`);
              spawnParticles(npc.x, npc.y, "#f43f5e", 16, "+25 DNA!");
              const list = communityRef.current;
              if (list.length) {
                spawnNpc(list[Math.floor(Math.random() * list.length)]);
              }
            }
          } else if (npc.dna.temperament === "predator") {
            player.hurtFlash = 0.25;
            const pushAng = Math.atan2(player.y - npc.y, player.x - npc.x);
            player.vx = Math.cos(pushAng) * 220;
            player.vy = Math.sin(pushAng) * 220;
          } else if (!npc.speech) {
            npc.speech = npc.dna.catchphrase;
            npc.speechTimer = 2.8;
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }

      // ================= RENDER =================
      ctx.save();
      ctx.scale(dpr, dpr);

      const camX = player.x - cw / 2;
      const camY = player.y - ch / 2;

      if (curStage === "cell") {
        const bg = ctx.createLinearGradient(0, 0, 0, ch);
        bg.addColorStop(0, "#083344");
        bg.addColorStop(1, "#0f172a");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, cw, ch);
      } else {
        // Fill fallback base
        ctx.fillStyle = "#c7e8b3";
        ctx.fillRect(0, 0, cw, ch);
      }

      ctx.save();
      ctx.translate(-camX, -camY);

      // Render 4 Distinct Biome Quadrants + Central Public Plaza in Creature & Tribe stages!
      if (curStage !== "cell") {
        // NW: Emerald Forest
        ctx.fillStyle = "#b8dfa3";
        ctx.fillRect(0, 0, PLAZA_X, PLAZA_Y);
        // NE: Volcanic Highlands
        ctx.fillStyle = "#e6c7a8";
        ctx.fillRect(PLAZA_X, 0, PLAZA_X, PLAZA_Y);
        // SW: Coral Oasis
        ctx.fillStyle = "#dce8c5";
        ctx.fillRect(0, PLAZA_Y, PLAZA_X, PLAZA_Y);
        // SE: Frost Crystal Tundra
        ctx.fillStyle = "#d5ebe9";
        ctx.fillRect(PLAZA_X, PLAZA_Y, PLAZA_X, PLAZA_Y);

        // Soft biome boundary roads leading to Central Plaza
        ctx.strokeStyle = "rgba(255, 251, 235, 0.35)";
        ctx.lineWidth = 28;
        ctx.beginPath();
        ctx.moveTo(PLAZA_X, 80);
        ctx.lineTo(PLAZA_X, WORLD_SIZE - 80);
        ctx.moveTo(80, PLAZA_Y);
        ctx.lineTo(WORLD_SIZE - 80, PLAZA_Y);
        ctx.stroke();

        // Central Public Sanctuary Plaza
        const plazaGrad = ctx.createRadialGradient(
          PLAZA_X,
          PLAZA_Y,
          40,
          PLAZA_X,
          PLAZA_Y,
          PLAZA_RADIUS
        );
        plazaGrad.addColorStop(0, "#fef9c3");
        plazaGrad.addColorStop(0.75, "#f5ecd2");
        plazaGrad.addColorStop(1, "#e5d5ad");
        ctx.fillStyle = plazaGrad;
        ctx.beginPath();
        ctx.arc(PLAZA_X, PLAZA_Y, PLAZA_RADIUS, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "#d97706";
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.arc(PLAZA_X, PLAZA_Y, PLAZA_RADIUS - 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Shared World Wonder Monument in the center!
        ctx.save();
        ctx.translate(PLAZA_X, PLAZA_Y);
        const wGlow = ctx.createRadialGradient(0, 0, 12, 0, 0, 120 + worldWonder.level * 18);
        wGlow.addColorStop(0, "rgba(250, 204, 21, 0.45)");
        wGlow.addColorStop(1, "rgba(250, 204, 21, 0)");
        ctx.fillStyle = wGlow;
        ctx.beginPath();
        ctx.arc(0, 0, 120 + worldWonder.level * 18, 0, Math.PI * 2);
        ctx.fill();

        // Stepped marble platform
        ctx.fillStyle = "#fde68a";
        ctx.strokeStyle = "#b45309";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 62, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#fffbeb";
        ctx.beginPath();
        ctx.arc(0, 0, 42, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Pillars unlocked at Lv.2+
        if (worldWonder.level >= 2) {
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2;
            ctx.fillStyle = "#fef3c7";
            ctx.beginPath();
            ctx.arc(Math.cos(a) * 50, Math.sin(a) * 50, 7, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }
        }

        // Levitating Golden Crystal Spire (grows taller with level!)
        const crystalH = 26 + worldWonder.level * 10;
        const hover = Math.sin(t * 3) * 4;
        ctx.fillStyle = worldWonder.level >= 4 ? "#38bdf8" : "#facc15";
        ctx.beginPath();
        ctx.moveTo(0, -crystalH + hover);
        ctx.lineTo(18, -4 + hover);
        ctx.lineTo(0, 14 + hover);
        ctx.lineTo(-18, -4 + hover);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Wonder Nameplate
        const wTarget =
          WONDER_TARGETS[Math.min(worldWonder.level - 1, WONDER_TARGETS.length - 1)];
        const wLabel = `🏛️ 全服创世奇观 Lv.${worldWonder.level} (${worldWonder.progress}/${wTarget})`;
        ctx.font = "bold 12px -apple-system, PingFang SC, sans-serif";
        ctx.textAlign = "center";
        const wTextW = ctx.measureText(wLabel).width + 18;
        ctx.fillStyle = "rgba(120, 53, 15, 0.88)";
        ctx.beginPath();
        ctx.roundRect(-wTextW / 2, 72, wTextW, 24, 12);
        ctx.fill();
        ctx.fillStyle = "#fef9c3";
        ctx.fillText(wLabel, 0, 88);
        ctx.restore();
      }

      ctx.strokeStyle =
        curStage === "cell" ? "rgba(56, 189, 248, 0.25)" : "rgba(21, 128, 61, 0.25)";
      ctx.lineWidth = 6;
      ctx.strokeRect(20, 20, WORLD_SIZE - 40, WORLD_SIZE - 40);

      // Biome-specific environment deco
      for (const d of deco) {
        if (d.biome === "plaza") continue;
        if (
          d.x < camX - 80 ||
          d.x > camX + cw + 80 ||
          d.y < camY - 80 ||
          d.y > camY + ch + 80
        ) {
          continue;
        }
        if (curStage === "cell") {
          const driftY = Math.sin(t * 0.8 + d.x * 0.01) * 10;
          ctx.fillStyle = "rgba(125, 211, 252, 0.07)";
          ctx.beginPath();
          ctx.arc(d.x, d.y + driftY, d.r * 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (d.biome === "volcano") {
          // Dark volcanic basalt boulders & lava cracks
          ctx.fillStyle = "#78716c";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 0.78, 0, Math.PI * 2);
          ctx.fill();
          if (d.r > 32) {
            ctx.fillStyle = "rgba(249, 115, 22, 0.65)";
            ctx.beginPath();
            ctx.arc(d.x + 3, d.y - 2, d.r * 0.28, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (d.biome === "oasis") {
          // Turquoise tide pools & coastal palms
          if (d.r > 30) {
            ctx.fillStyle = "rgba(56, 189, 248, 0.35)";
            ctx.beginPath();
            ctx.ellipse(d.x, d.y, d.r * 1.15, d.r * 0.75, 0.3, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.fillStyle = "#16a34a";
            ctx.beginPath();
            ctx.arc(d.x, d.y, d.r * 0.75, 0, Math.PI * 2);
            ctx.fill();
          }
        } else if (d.biome === "tundra") {
          // Glowing frost crystals
          ctx.fillStyle = "rgba(56, 189, 248, 0.45)";
          ctx.strokeStyle = "rgba(255, 255, 255, 0.7)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - d.r * 0.9);
          ctx.lineTo(d.x + d.r * 0.55, d.y);
          ctx.lineTo(d.x, d.y + d.r * 0.65);
          ctx.lineTo(d.x - d.r * 0.55, d.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        } else {
          // Emerald Forest trees
          ctx.fillStyle = "rgba(22, 101, 52, 0.16)";
          ctx.beginPath();
          ctx.arc(d.x + 5, d.y + 6, d.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = d.r > 28 ? "#15803d" : "#4d7c0f";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.r * 0.85, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // ================= RENDER TRIBE CAMPS & STRUCTURES =================
      if (curStage === "tribe") {
        // Player camp territory circle
        ctx.save();
        ctx.strokeStyle = `${pDna.bodyColor}55`;
        ctx.fillStyle = `${pDna.bodyColor}12`;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(campCenter.x, campCenter.y, 210, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        // Neighbor Friend Tribe Camps!
        for (const camp of neighborCamps) {
          ctx.save();
          ctx.translate(camp.x, camp.y);
          ctx.strokeStyle = camp.allied ? "#10b981" : `${camp.species.bodyColor}88`;
          ctx.fillStyle = camp.allied
            ? "rgba(16, 185, 129, 0.12)"
            : `${camp.species.bodyColor}14`;
          ctx.lineWidth = 2.5;
          ctx.setLineDash([6, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, 125, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          // Campfire + 2 neighbor huts
          ctx.fillStyle = "#f97316";
          ctx.beginPath();
          ctx.arc(0, 0, 11 + Math.sin(t * 10) * 2, 0, Math.PI * 2);
          ctx.fill();

          for (const [hx, hy] of [
            [-52, -30],
            [52, -26],
          ]) {
            ctx.fillStyle = "#fef3c7";
            ctx.strokeStyle = "#78350f";
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(hx, hy, 18, Math.PI, 0);
            ctx.lineTo(hx + 18, hy + 12);
            ctx.lineTo(hx - 18, hy + 12);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = camp.species.bodyColor;
            ctx.beginPath();
            ctx.moveTo(hx - 21, hy);
            ctx.lineTo(hx, hy - 22);
            ctx.lineTo(hx + 21, hy);
            ctx.closePath();
            ctx.fill();
          }

          // Neighbor Camp Banner
          ctx.font = "bold 12px -apple-system, PingFang SC, sans-serif";
          ctx.textAlign = "center";
          const label = camp.allied
            ? `🤝 同盟 · ${camp.species.name}部落 (${camp.species.authorName})`
            : `🏘️ ${camp.species.name}部落 (${camp.species.authorName}) · 按[E]结盟`;
          const tw = ctx.measureText(label).width + 16;
          ctx.fillStyle = camp.allied ? "rgba(6, 95, 70, 0.88)" : "rgba(15, 23, 42, 0.78)";
          ctx.beginPath();
          ctx.roundRect(-tw / 2, -78, tw, 22, 11);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.fillText(label, 0, -63);
          ctx.restore();
        }

        // Player Tribe Structures
        for (const st of structures) {
          ctx.save();
          ctx.translate(st.x, st.y);

          if (st.kind === "campfire") {
            ctx.fillStyle = "rgba(251, 146, 60, 0.22)";
            ctx.beginPath();
            ctx.arc(0, 0, 44 + Math.sin(t * 6) * 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#78350f";
            ctx.fillRect(-14, -4, 28, 8);
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            ctx.arc(0, -4, 12 + Math.sin(t * 12) * 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(0, -6, 6, 0, Math.PI * 2);
            ctx.fill();
          } else if (st.kind === "hut") {
            ctx.fillStyle = "rgba(15, 23, 42, 0.16)";
            ctx.beginPath();
            ctx.ellipse(0, 16, 26, 10, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fef3c7";
            ctx.strokeStyle = "#92400e";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 4, 22, Math.PI, 0);
            ctx.lineTo(22, 16);
            ctx.lineTo(-22, 16);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = st.color;
            ctx.beginPath();
            ctx.moveTo(-26, 4);
            ctx.lineTo(0, -24);
            ctx.lineTo(26, 4);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = "#451a03";
            ctx.beginPath();
            ctx.arc(0, 16, 7, Math.PI, 0);
            ctx.fill();
          } else if (st.kind === "totem") {
            // Music social aura pulse
            const wave = (t * 40) % 90;
            ctx.strokeStyle = `rgba(244, 114, 182, ${Math.max(0, 0.55 - wave / 160)})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, 26 + wave, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = "#78350f";
            ctx.fillRect(-8, -30, 16, 46);
            ctx.fillStyle = "#ec4899";
            ctx.beginPath();
            ctx.arc(0, -24, 13, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "#fef08a";
            ctx.beginPath();
            ctx.arc(-4, -25, 2.5, 0, Math.PI * 2);
            ctx.arc(4, -25, 2.5, 0, Math.PI * 2);
            ctx.fill();
          } else if (st.kind === "tower") {
            // Defense range ring matches exact 190px firing radius
            ctx.strokeStyle = "rgba(249, 115, 22, 0.22)";
            ctx.lineWidth = 1.5;
            ctx.setLineDash([5, 5]);
            ctx.beginPath();
            ctx.arc(0, 0, 190, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);

            ctx.fillStyle = "#64748b";
            ctx.strokeStyle = "#334155";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(-16, 18);
            ctx.lineTo(-11, -24);
            ctx.lineTo(11, -24);
            ctx.lineTo(16, 18);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = "#f97316";
            ctx.beginPath();
            ctx.moveTo(-15, -24);
            ctx.lineTo(0, -40);
            ctx.lineTo(15, -24);
            ctx.closePath();
            ctx.fill();
          } else if (st.kind === "wonder") {
            // Golden Wonder radiance
            const grad = ctx.createRadialGradient(0, -8, 6, 0, -8, 68);
            grad.addColorStop(0, "rgba(250, 204, 21, 0.45)");
            grad.addColorStop(1, "rgba(250, 204, 21, 0)");
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, -8, 68, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = "#fef3c7";
            ctx.strokeStyle = "#b45309";
            ctx.lineWidth = 2;
            ctx.fillRect(-22, 4, 44, 14);
            ctx.strokeRect(-22, 4, 44, 14);
            ctx.fillStyle = "#facc15";
            ctx.beginPath();
            ctx.moveTo(0, -38 + Math.sin(t * 4) * 3);
            ctx.lineTo(14, -10);
            ctx.lineTo(0, 4);
            ctx.lineTo(-14, -10);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
          }
          ctx.restore();
        }

        // Render Tribe Workers (mini versions of player's species!)
        for (const wk of workers) {
          drawCreature(ctx, pDna, wk.x, wk.y, wk.angle, 0.68, t, {
            stage: "tribe",
            label: wk.carrying ? "🧺 搬运中" : "族人",
          });
          if (wk.carrying) {
            ctx.fillStyle = wk.carryColor;
            ctx.beginPath();
            ctx.arc(
              wk.x + Math.cos(wk.angle) * 18,
              wk.y + Math.sin(wk.angle) * 18,
              5.5,
              0,
              Math.PI * 2
            );
            ctx.fill();
          }
        }
      }

      // Draw Food Pellets
      for (const f of foods) {
        if (
          f.x < camX - 30 ||
          f.x > camX + cw + 30 ||
          f.y < camY - 30 ||
          f.y > camY + ch + 30
        ) {
          continue;
        }
        const pulse = 1 + Math.sin(t * 4 + f.x) * 0.12;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.scale(pulse, pulse);
        if (f.kind === "plant") {
          ctx.fillStyle = curStage === "cell" ? "#4ade80" : "#ec4899";
          ctx.beginPath();
          ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
          ctx.fill();
        } else if (f.kind === "meat") {
          ctx.fillStyle = "#fb7185";
          ctx.beginPath();
          ctx.ellipse(0, 0, f.radius * 1.2, f.radius * 0.85, 0.4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#facc15";
          ctx.beginPath();
          ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }

      // Draw Defense Tower Projectiles
      for (const pr of projectiles) {
        ctx.fillStyle = pr.color;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw Community NPCs
      for (const npc of npcs) {
        if (
          npc.x < camX - 100 ||
          npc.x > camX + cw + 100 ||
          npc.y < camY - 100 ||
          npc.y > camY + ch + 100
        ) {
          continue;
        }
        drawCreature(ctx, npc.dna, npc.x, npc.y, npc.angle, 0.95, t, {
          stage: curStage,
          isAllied: npc.allied,
          hurtFlash: npc.hurtFlash,
          dancePulse: npc.dancePulse,
          label: `${npc.dna.name} · ${npc.dna.authorName}`,
          speech: npc.speech,
        });
        // Show mini HP bar when an NPC is damaged
        if (npc.hp < npc.maxHp) {
          const barW = 36;
          const pct = Math.max(0, npc.hp / npc.maxHp);
          ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
          ctx.fillRect(npc.x - barW / 2, npc.y - 34, barW, 5);
          ctx.fillStyle = pct > 0.4 ? "#fb923c" : "#ef4444";
          ctx.fillRect(npc.x - barW / 2 + 1, npc.y - 33, (barW - 2) * pct, 3);
        }
      }

      // Draw Player Creature
      if (player.danceTimer > 0) {
        ctx.strokeStyle = `rgba(244, 114, 182, ${Math.min(1, player.danceTimer)})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(player.x, player.y, (1.4 - player.danceTimer) * 140, 0, Math.PI * 2);
        ctx.stroke();
      }
      drawCreature(ctx, pDna, player.x, player.y, player.angle, 1.05, t, {
        stage: curStage,
        isPlayer: true,
        hurtFlash: player.hurtFlash,
        dancePulse: player.danceTimer,
        label: `★ ${pDna.name} (你)`,
      });

      // Draw Particles & Floating Texts
      for (const pt of particles) {
        const alpha = Math.max(0, pt.life / pt.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        if (pt.text) {
          ctx.font = "bold 13px -apple-system, PingFang SC, sans-serif";
          ctx.textAlign = "center";
          ctx.fillStyle = pt.color;
          ctx.fillText(pt.text, pt.x, pt.y);
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      ctx.restore();

      // ================= MINI-MAP (bottom-left with 4 Biomes & Plaza) =================
      const mmSize = 124;
      const mmX = 14;
      const mmY = ch - mmSize - 80;
      const mmScale = mmSize / WORLD_SIZE;

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(mmX, mmY, mmSize, mmSize, 12);
      ctx.save();
      ctx.clip();
      if (curStage === "cell") {
        ctx.fillStyle = "rgba(8, 51, 68, 0.85)";
        ctx.fillRect(mmX, mmY, mmSize, mmSize);
      } else {
        const half = mmSize / 2;
        ctx.fillStyle = "rgba(134, 239, 172, 0.35)";
        ctx.fillRect(mmX, mmY, half, half);
        ctx.fillStyle = "rgba(251, 146, 60, 0.35)";
        ctx.fillRect(mmX + half, mmY, half, half);
        ctx.fillStyle = "rgba(56, 189, 248, 0.32)";
        ctx.fillRect(mmX, mmY + half, half, half);
        ctx.fillStyle = "rgba(165, 243, 252, 0.38)";
        ctx.fillRect(mmX + half, mmY + half, half, half);
        // Central Plaza on minimap
        ctx.fillStyle = "rgba(250, 204, 21, 0.7)";
        ctx.beginPath();
        ctx.arc(mmX + half, mmY + half, PLAZA_RADIUS * mmScale, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.strokeStyle = "rgba(148, 163, 184, 0.6)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // NPC dots
      for (const npc of npcs) {
        ctx.fillStyle = npc.allied
          ? "#4ade80"
          : npc.dna.temperament === "predator"
          ? "#fb7185"
          : "rgba(226, 232, 240, 0.55)";
        ctx.fillRect(mmX + npc.x * mmScale - 1, mmY + npc.y * mmScale - 1, 2, 2);
      }

      // Tribe camps on minimap
      if (curStage === "tribe") {
        ctx.fillStyle = "#f97316";
        ctx.beginPath();
        ctx.arc(mmX + campCenter.x * mmScale, mmY + campCenter.y * mmScale, 3.8, 0, Math.PI * 2);
        ctx.fill();

        for (const camp of neighborCamps) {
          ctx.fillStyle = camp.allied ? "#10b981" : "#c084fc";
          ctx.beginPath();
          ctx.arc(mmX + camp.x * mmScale, mmY + camp.y * mmScale, 3.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Player dot
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(mmX + player.x * mmScale, mmY + player.y * mmScale, 3.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.restore();

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
    };
  }, [triggerActionRef]);

  return (
    <canvas
      ref={canvasRef}
      className="w-full h-full block touch-none cursor-crosshair select-none"
    />
  );
}
