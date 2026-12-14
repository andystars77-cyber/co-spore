"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { EvolutionStage, SpeciesDNA, STAGE_META } from "@/lib/spore-types";
import {
  SporeCanvas,
  TRIBE_BUILDING_META,
  TribeBuildingKind,
} from "@/components/SporeCanvas";
import { EditorModal } from "@/components/EditorModal";
import { CreaturePreview } from "@/components/CreaturePreview";
import {
  Dna,
  Sparkles,
  Zap,
  Music,
  Heart,
  GitFork,
  ArrowUpCircle,
  BookOpen,
  X,
} from "lucide-react";

const DEFAULT_PLAYER_DNA: SpeciesDNA = {
  id: "player_starter",
  name: "初心小孢子",
  authorName: "你",
  description: "刚刚在原始海洋中诞生的好奇小生命，拥有无限进化可能。",
  diet: "omnivore",
  temperament: "curious",
  catchphrase: "你好呀，新世界！",
  bodyColor: "#38bdf8",
  accentColor: "#fde047",
  pattern: "spots",
  bodyShape: "oval",
  eyeStyle: "cute",
  mouthStyle: "filter",
  tailStyle: "flagella",
  accessory: "glow",
  size: 1.0,
  version: 1,
  changelog: "初始形态",
  likes: 1,
  createdAt: new Date().toISOString(),
};

const PLAYER_STORAGE_KEY = "cospore_player_profile_v1";

const STARTER_COLORS = [
  { name: "深海蓝", body: "#38bdf8", accent: "#fde047" },
  { name: "荧光绿", body: "#34d399", accent: "#fef08a" },
  { name: "珊瑚粉", body: "#fb7185", accent: "#fde68a" },
  { name: "星云紫", body: "#a855f7", accent: "#facc15" },
  { name: "橘子橙", body: "#fb923c", accent: "#fef3c7" },
];

export default function CoSporePage() {
  const [stage, setStage] = useState<EvolutionStage>("cell");
  const [dnaPoints, setDnaPoints] = useState(20);
  const [allyCount, setAllyCount] = useState(0);
  const [tribeStats, setTribeStats] = useState({
    buildings: 1,
    workers: 1,
    alliedTribes: 0,
  });
  const [towerCount, setTowerCount] = useState(0);
  const [wonderInfo, setWonderInfo] = useState({
    level: 1,
    progress: 20,
    target: 60,
    nearPlaza: false,
    biomeName: "🏖️ 碧蓝浅滩绿洲",
  });
  const [playerName, setPlayerName] = useState("");
  const [welcomeOpen, setWelcomeOpen] = useState(true);
  const [loginNameInput, setLoginNameInput] = useState("");
  const [starterColorIdx, setStarterColorIdx] = useState(0);
  const [playerDna, setPlayerDna] = useState<SpeciesDNA>(DEFAULT_PLAYER_DNA);
  const [communitySpecies, setCommunitySpecies] = useState<SpeciesDNA[]>([]);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"visual" | "ai">("visual");
  const [remixTarget, setRemixTarget] = useState<SpeciesDNA | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      if (window.innerWidth >= 1024) {
        setDrawerOpen(true);
      }
      try {
        const saved = window.localStorage.getItem(PLAYER_STORAGE_KEY);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed.playerName) {
            setPlayerName(parsed.playerName);
            setLoginNameInput(parsed.playerName);
            setWelcomeOpen(false);
          }
          if (parsed.playerDna) {
            setPlayerDna(parsed.playerDna);
          }
        }
      } catch {
        // ignore storage errors
      }
    }
  }, []);

  const handleEnterWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = loginNameInput.trim().slice(0, 14) || "探索者";
    const palette = STARTER_COLORS[starterColorIdx] ?? STARTER_COLORS[0];
    const nextDna: SpeciesDNA = {
      ...playerDna,
      authorName: cleanName,
      name: playerDna.id === "player_starter" ? `${cleanName}的小孢子` : playerDna.name,
      bodyColor: palette.body,
      accentColor: palette.accent,
    };
    setPlayerName(cleanName);
    setPlayerDna(nextDna);
    setWelcomeOpen(false);
    try {
      window.localStorage.setItem(
        PLAYER_STORAGE_KEY,
        JSON.stringify({ playerName: cleanName, playerDna: nextDna })
      );
    } catch {
      // ignore
    }
    showToast(`欢迎 ${cleanName}！按住屏幕拖动游动，吃掉浮游粒子攒 DNA 吧！`);
  };

  const actionRef = useRef<{
    dash: () => void;
    socialize: () => void;
    buildStructure: (kind: TribeBuildingKind) => void;
    donateWonder: () => boolean;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const loadSporepedia = useCallback(async () => {
    try {
      const res = await fetch("/api/species", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setCommunitySpecies(data.species || []);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    loadSporepedia();
  }, [loadSporepedia]);

  const handleDnaGain = useCallback(
    (amount: number, reason?: string) => {
      setDnaPoints((prev) => prev + amount);
      if (reason) showToast(reason);
    },
    [showToast]
  );

  const stageInfo = STAGE_META[stage];
  const canEvolve =
    stageInfo.nextDna !== null && dnaPoints >= stageInfo.nextDna && stageInfo.nextStage;

  const handleSwitchStage = (next: EvolutionStage) => {
    setStage(next);
    if (next === "tribe" && dnaPoints < 90) {
      setDnaPoints(120);
      showToast("⛺ 已进入部落阶段（赠送 120 初始部落 DNA，快试试建造 4 种功能建筑吧！）");
    }
  };

  const handleEvolveStage = () => {
    if (!stageInfo.nextStage) return;
    setStage(stageInfo.nextStage);
    showToast(
      stageInfo.nextStage === "creature"
        ? "🌿 进化跃迁！你的物种成功登陆远古大陆，长出了四肢！"
        : "🔥 智慧觉醒！你的物种建立了部落营地，可以建造繁育小屋、图腾、哨塔与奇观！"
    );
  };

  const handleLike = async (id: string) => {
    const res = await fetch("/api/species", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "like", id }),
    });
    if (res.ok) {
      const data = await res.json();
      setCommunitySpecies(data.species || []);
    }
  };

  const handleBuildTribeStructure = (kind: TribeBuildingKind) => {
    const meta = TRIBE_BUILDING_META[kind];
    if (kind === "tower" && towerCount >= 3) {
      showToast("🛡️ 尖刺哨塔已达上限（3 座），配合族人和社交外交来壮大部落吧！");
      return;
    }
    if (dnaPoints < meta.cost) {
      showToast(`建造【${meta.name}】需要 ${meta.cost} DNA，先让族人采集或去社交攒一点吧！`);
      return;
    }
    setDnaPoints((d) => d - meta.cost);
    if (kind === "tower") setTowerCount((c) => c + 1);
    actionRef.current?.buildStructure(kind);
  };

  const handleDonateWonder = () => {
    if (dnaPoints < 20) {
      showToast("需要 20 DNA 才能为全服创世奇观添砖加瓦！");
      return;
    }
    const ok = actionRef.current?.donateWonder();
    if (ok) {
      setDnaPoints((d) => d - 20);
    } else {
      showToast("请先走到地图正中央的【🏛️ 中央公共广场】再捐献！");
    }
  };

  return (
    <div className="relative w-screen h-[100dvh] overflow-hidden overscroll-none bg-slate-950 select-none">
      {/* Fullscreen Live 60fps Spore Canvas */}
      <SporeCanvas
        stage={stage}
        playerDna={playerDna}
        communitySpecies={communitySpecies}
        onDnaGain={handleDnaGain}
        onAllyCountChange={setAllyCount}
        onTribeStatsChange={setTribeStats}
        onWorldWonderChange={setWonderInfo}
        triggerActionRef={actionRef}
      />

      {/* Current Biome Indicator above Mini-Map */}
      {stage !== "cell" && (
        <div className="fixed left-3.5 bottom-[210px] z-30 px-2.5 py-1 rounded-lg bg-slate-900/80 backdrop-blur border border-slate-700/80 text-[11px] font-bold text-slate-100 shadow pointer-events-none">
          {wonderInfo.biomeName}
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-slate-900/90 border border-emerald-400/60 text-emerald-100 text-xs sm:text-sm font-bold shadow-xl backdrop-blur">
          {toast}
        </div>
      )}

      {/* Top HUD */}
      <header className="fixed top-3 left-3 right-3 z-30 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
        {/* Left: Stage & DNA Progress */}
        <div className="pointer-events-auto flex items-center gap-3 px-3.5 py-2 rounded-2xl bg-slate-900/80 backdrop-blur border border-slate-700/80 shadow-lg">
          <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center text-emerald-300">
            <Dna className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-extrabold text-white">
                {stageInfo.name}
              </span>
              {playerName && (
                <button
                  type="button"
                  onClick={() => setWelcomeOpen(true)}
                  className="px-2 py-0.5 rounded-full bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 text-[11px] font-bold"
                  title="点击修改昵称或外观"
                >
                  👤 {playerName}
                </button>
              )}
              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-mono font-bold">
                🧬 {dnaPoints} DNA
              </span>
              {allyCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-bold">
                  💚 {allyCount} 伙伴
                </span>
              )}
              {stage === "tribe" && (
                <>
                  <span className="px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300 text-xs font-bold">
                    👥 {tribeStats.workers} 族人
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-fuchsia-500/20 text-fuchsia-300 text-xs font-bold">
                    🏘️ {tribeStats.alliedTribes}/4 同盟部落
                  </span>
                </>
              )}
            </div>
            <p className="text-[11px] text-slate-300 hidden sm:block mt-0.5">
              {stage === "tribe"
                ? "族人会自动采果子与迎战掠食者！往东北/西南探索还能拜访朋友的邻邦部落，按 [E] 结盟！"
                : stageInfo.subtitle}
            </p>
          </div>

          {canEvolve && (
            <button
              type="button"
              onClick={handleEvolveStage}
              className="ml-1 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:brightness-110 text-slate-950 font-extrabold text-xs shadow-lg animate-bounce"
            >
              <ArrowUpCircle className="w-4 h-4" />
              进化到下一阶段！
            </button>
          )}
        </div>

        {/* Right: Stage Switcher + Editor + Sporepedia Toggle */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center bg-slate-900/80 backdrop-blur border border-slate-700/80 rounded-xl p-1 text-[11px] font-bold">
            {(
              [
                ["cell", "🦠 细胞"],
                ["creature", "🦎 生物"],
                ["tribe", "⛺ 部落"],
              ] as [EvolutionStage, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleSwitchStage(key)}
                className={`px-2.5 py-1 rounded-lg transition-colors ${
                  stage === key
                    ? "bg-emerald-600 text-white"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              setRemixTarget(null);
              setEditorMode("visual");
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-lg"
          >
            <Dna className="w-4 h-4" />
            进化编辑器
          </button>

          <button
            type="button"
            onClick={() => {
              setRemixTarget(null);
              setEditorMode("ai");
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-xs font-bold shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            AI 造物种
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900/85 hover:bg-slate-800 border border-slate-700 text-slate-100 text-xs font-bold shadow-lg"
          >
            <BookOpen className="w-4 h-4 text-sky-400" />
            百科 ({communitySpecies.length})
          </button>
        </div>
      </header>

      {/* Bottom Action Bar (Thumb-friendly for mobile & WeChat) */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-2 rounded-2xl bg-slate-900/88 backdrop-blur border border-slate-700/80 shadow-xl max-w-[96vw] mb-[env(safe-area-inset-bottom)]">
        <button
          type="button"
          onClick={() => actionRef.current?.dash()}
          className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-sky-600 active:scale-95 hover:bg-sky-500 text-white text-xs font-bold"
        >
          <Zap className="w-3.5 h-3.5" />
          冲刺
        </button>

        <button
          type="button"
          onClick={() => actionRef.current?.socialize()}
          className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-pink-600 active:scale-95 hover:bg-pink-500 text-white text-xs font-bold"
        >
          <Music className="w-3.5 h-3.5" />
          共舞结盟
        </button>

        {stage !== "cell" && wonderInfo.nearPlaza && (
          <button
            type="button"
            onClick={handleDonateWonder}
            className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 active:scale-95 text-slate-950 text-xs font-extrabold shadow-lg animate-pulse"
          >
            🏛️ 捐献奇观 (20)
          </button>
        )}

        {stage === "tribe" && (
          <div className="flex flex-wrap items-center justify-center gap-1.5 pl-1 sm:border-l border-slate-700">
            {(["hut", "totem", "tower", "wonder"] as TribeBuildingKind[]).map(
              (kind) => {
                const m = TRIBE_BUILDING_META[kind];
                const affordable = dnaPoints >= m.cost;
                return (
                  <button
                    key={kind}
                    type="button"
                    onClick={() => handleBuildTribeStructure(kind)}
                    title={m.desc}
                    className={`inline-flex items-center gap-1 px-2 sm:px-2.5 py-2 rounded-xl text-[11px] sm:text-xs font-bold active:scale-95 transition-all ${
                      affordable
                        ? "bg-amber-500 hover:bg-amber-400 text-slate-950 shadow"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}
                  >
                    <span>{m.emoji}</span>
                    <span>{m.name}</span>
                    <span className="text-[10px] opacity-80">{m.cost}</span>
                  </button>
                );
              }
            )}
          </div>
        )}
      </div>

      {/* Right Drawer: Shared Sporepedia */}
      {drawerOpen && (
        <aside className="fixed top-20 right-3 bottom-24 w-72 sm:w-80 z-30 bg-slate-900/88 backdrop-blur-md border border-slate-700/80 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-xs font-extrabold text-white flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 text-sky-400" />
                共享孢子百科（实时活在世界里）
              </h3>
              <p className="text-[10px] text-slate-400 mt-0.5">
                朋友捏的或用 AI 造的物种都会立刻游进这片生态
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-3.5 py-2 bg-slate-950/50 border-b border-slate-800 flex items-center gap-2 text-xs">
            <span className="text-slate-400 shrink-0">你的署名：</span>
            <input
              type="text"
              maxLength={14}
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              className="w-full bg-slate-800 border border-slate-700 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
            {communitySpecies.map((sp) => (
              <div
                key={sp.id}
                className="p-2.5 rounded-xl bg-slate-800/75 border border-slate-700/80 space-y-2"
              >
                <div className="flex items-start gap-2.5">
                  <CreaturePreview
                    dna={sp}
                    stage={stage}
                    size={58}
                    className="border-slate-600 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-xs font-bold text-white truncate">
                        {sp.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-slate-700 text-slate-300 font-mono">
                        v{sp.version}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-400 mt-0.5">
                      创造者：<strong className="text-slate-200">{sp.authorName}</strong>
                      {sp.parentName && (
                        <span className="text-fuchsia-300">
                          {" "}
                          · 魔改自《{sp.parentName}》
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-300 line-clamp-2 mt-1">
                      {sp.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1.5 border-t border-slate-700/60 text-[11px]">
                  <button
                    type="button"
                    onClick={() => handleLike(sp.id)}
                    className="inline-flex items-center gap-1 text-slate-300 hover:text-rose-400"
                  >
                    <Heart className="w-3.5 h-3.5" />
                    {sp.likes}
                  </button>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRemixTarget(sp);
                        setEditorMode("ai");
                        setEditorOpen(true);
                      }}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/35 text-fuchsia-200 font-semibold"
                    >
                      <GitFork className="w-3 h-3" />
                      基因魔改
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPlayerDna(sp);
                        showToast(`已切换扮演《${sp.name}》！`);
                      }}
                      className="px-2 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
                    >
                      扮演它
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </aside>
      )}

      {/* Mobile-Friendly Welcome / Nickname Login Modal */}
      {welcomeOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4">
          <form
            onSubmit={handleEnterWorld}
            className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700 shadow-2xl overflow-hidden"
          >
            <div className="px-6 pt-6 pb-4 bg-gradient-to-br from-emerald-950/80 to-slate-900 border-b border-slate-800 text-center">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                朋友圈共创生态世界
              </div>
              <h1 className="text-2xl font-extrabold text-white">
                共创孢子 · CoSpore
              </h1>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                从原始细胞一路进化到陆地生物与部落，和朋友一起用 AI 造物种、共建世界奇观！
              </p>
              <div className="mt-4 flex justify-center">
                <CreaturePreview
                  dna={{
                    ...playerDna,
                    bodyColor:
                      STARTER_COLORS[starterColorIdx]?.body ?? playerDna.bodyColor,
                    accentColor:
                      STARTER_COLORS[starterColorIdx]?.accent ??
                      playerDna.accentColor,
                  }}
                  stage="cell"
                  size={92}
                  className="border-slate-700"
                />
              </div>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  输入你的昵称（将显示在你的物种与部落上）
                </label>
                <input
                  type="text"
                  required
                  maxLength={14}
                  value={loginNameInput}
                  onChange={(e) => setLoginNameInput(e.target.value)}
                  placeholder="例如：阿夏 / 凌风 / 晚星"
                  className="w-full rounded-xl bg-slate-800 border border-slate-700 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  选择初始孢子配色
                </label>
                <div className="flex items-center justify-between gap-2">
                  {STARTER_COLORS.map((c, idx) => (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setStarterColorIdx(idx)}
                      className={`flex-1 py-1.5 rounded-xl border text-[11px] font-bold flex flex-col items-center gap-1 transition-all ${
                        starterColorIdx === idx
                          ? "border-emerald-400 bg-slate-800 text-white scale-105"
                          : "border-slate-800 bg-slate-900 text-slate-400"
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full"
                        style={{ backgroundColor: c.body }}
                      />
                      <span>{c.name.slice(0, 2)}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:brightness-110 active:scale-[0.99] text-slate-950 font-extrabold text-sm shadow-lg"
              >
                🚀 进入生态世界
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Visual & AI Creature Editor Modal */}
      <EditorModal
        open={editorOpen}
        initialMode={editorMode}
        stage={stage}
        currentDna={playerDna}
        remixTarget={remixTarget}
        authorName={playerName}
        onClose={() => setEditorOpen(false)}
        onApplyPlayer={(dna) => {
          setPlayerDna(dna);
          showToast(`🧬 进化形态已更新为《${dna.name}》！`);
        }}
        onPublished={(_created, allSpecies, msg) => {
          setCommunitySpecies(allSpecies);
          showToast(msg);
        }}
      />
    </div>
  );
}
