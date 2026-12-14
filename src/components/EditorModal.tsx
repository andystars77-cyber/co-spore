"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AccessoryStyle,
  BodyShape,
  computeSpeciesStats,
  EvolutionStage,
  EyeStyle,
  MouthStyle,
  PatternStyle,
  SpeciesDNA,
  TailStyle,
} from "@/lib/spore-types";
import { buildSpeciesAiPrompt, parseSpeciesJson } from "@/lib/species-sandbox";
import { CreaturePreview } from "./CreaturePreview";
import { Check, Copy, Dna, Sparkles, Wand2, X, AlertCircle } from "lucide-react";

interface EditorModalProps {
  open: boolean;
  initialMode: "visual" | "ai";
  stage: EvolutionStage;
  currentDna: SpeciesDNA;
  remixTarget: SpeciesDNA | null;
  authorName: string;
  onClose: () => void;
  onApplyPlayer: (dna: SpeciesDNA) => void;
  onPublished: (created: SpeciesDNA, allSpecies: SpeciesDNA[], message: string) => void;
}

const SAMPLE_AI_SPECIES = `{
  "name": "珍珠奶茶水母",
  "description": "半透明琥珀色身体里飘着圆滚滚的珍珠斑点，走到哪都飘着甜甜的奶香。",
  "diet": "herbivore",
  "temperament": "friendly",
  "catchphrase": "三分糖去冰，交个朋友吧！",
  "bodyColor": "#f59e0b",
  "accentColor": "#fef3c7",
  "pattern": "spots",
  "bodyShape": "blob",
  "eyeStyle": "cute",
  "mouthStyle": "filter",
  "tailStyle": "twin",
  "accessory": "glow",
  "size": 1.15
}`;

const PALETTE = [
  "#34d399",
  "#38bdf8",
  "#a855f7",
  "#f43f5e",
  "#fb923c",
  "#facc15",
  "#ec4899",
  "#14b8a6",
];

export function EditorModal({
  open,
  initialMode,
  stage,
  currentDna,
  remixTarget,
  authorName,
  onClose,
  onApplyPlayer,
  onPublished,
}: EditorModalProps) {
  const [mode, setMode] = useState<"visual" | "ai">(initialMode);
  const [draft, setDraft] = useState<SpeciesDNA>(currentDna);
  const [rawCode, setRawCode] = useState("");
  const [changelog, setChangelog] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(initialMode);
      setDraft(remixTarget ? { ...remixTarget } : { ...currentDna });
      setRawCode("");
      setChangelog("");
      setError(null);
    }
  }, [open, initialMode, currentDna, remixTarget]);

  const promptText = useMemo(() => buildSpeciesAiPrompt(remixTarget), [remixTarget]);
  const aiParsed = useMemo(
    () => (rawCode.trim() ? parseSpeciesJson(rawCode) : null),
    [rawCode]
  );

  const previewDna: SpeciesDNA = useMemo(() => {
    if (mode === "ai" && aiParsed && aiParsed.ok) {
      return {
        ...draft,
        ...aiParsed.data,
      };
    }
    return draft;
  }, [mode, aiParsed, draft]);

  const stats = useMemo(() => computeSpeciesStats(previewDna), [previewDna]);

  if (!open) return null;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(promptText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const handlePublish = async (alsoUseAsPlayer: boolean) => {
    setSubmitting(true);
    setError(null);
    try {
      const payload =
        mode === "ai"
          ? {
              action: "publish",
              rawCode,
              authorName,
              parentId: remixTarget?.id ?? null,
              changelog: changelog.trim() || (remixTarget ? "AI 基因魔改" : "AI 创世新物种"),
            }
          : {
              action: "publish",
              dna: draft,
              authorName,
              parentId: remixTarget?.id ?? null,
              changelog: changelog.trim() || (remixTarget ? "手动基因改良" : "编辑器原创物种"),
            };

      const res = await fetch("/api/species", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "发布失败");
      } else {
        if (alsoUseAsPlayer) {
          onApplyPlayer(data.created);
        }
        onPublished(data.created, data.species, data.message);
        onClose();
      }
    } catch {
      setError("网络异常，请重试。");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-3">
      <div className="bg-slate-900 text-slate-100 border border-slate-700 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Dna className="w-5 h-5 text-emerald-400" />
            <h2 className="text-base font-bold">
              {remixTarget
                ? `基因魔改：《${remixTarget.name}》v${remixTarget.version} → v${remixTarget.version + 1}`
                : "孢子进化编辑器 · 创造你的物种"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-400"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-2 bg-slate-950/60 p-1.5 gap-1.5 border-b border-slate-800">
          <button
            type="button"
            onClick={() => setMode("visual")}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              mode === "visual"
                ? "bg-emerald-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Dna className="w-3.5 h-3.5" />
            可视化部件拼装
          </button>
          <button
            type="button"
            onClick={() => setMode("ai")}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              mode === "ai"
                ? "bg-fuchsia-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            AI 贴代码造物 / 魔改
          </button>
        </div>

        {/* Live Petri-dish Preview + Stats */}
        <div className="px-5 py-3.5 bg-slate-950/40 border-b border-slate-800 flex flex-col sm:flex-row items-center gap-4">
          <CreaturePreview
            dna={previewDna}
            stage={stage}
            size={112}
            className="border-slate-700 shrink-0"
          />
          <div className="flex-1 w-full space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-white">
                {previewDna.name || "未命名物种"}
              </span>
              <span className="text-[11px] text-slate-400 italic">
                “{previewDna.catchphrase}”
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px]">
              {[
                { label: "游动/奔跑速度", val: stats.speed, color: "bg-sky-400" },
                { label: "捕食攻击力", val: stats.attack, color: "bg-rose-400" },
                { label: "社交魅力值", val: stats.charm, color: "bg-fuchsia-400" },
                { label: "生命体质", val: stats.health, color: "bg-emerald-400" },
              ].map((st) => (
                <div key={st.label}>
                  <div className="flex justify-between text-slate-300 mb-0.5">
                    <span>{st.label}</span>
                    <span className="font-mono font-bold">{st.val}</span>
                  </div>
                  <div className="h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className={`h-full ${st.color} rounded-full transition-all`}
                      style={{ width: `${Math.min(100, st.val)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {mode === "visual" ? (
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1">物种名称</label>
                  <input
                    type="text"
                    maxLength={16}
                    value={draft.name}
                    onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
                <div>
                  <label className="block text-slate-400 mb-1">相遇气泡台词</label>
                  <input
                    type="text"
                    maxLength={24}
                    value={draft.catchphrase}
                    onChange={(e) =>
                      setDraft({ ...draft, catchphrase: e.target.value })
                    }
                    className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-white"
                  />
                </div>
              </div>

              {/* Part Pickers */}
              {(
                [
                  {
                    label: "体型轮廓",
                    key: "bodyShape",
                    opts: [
                      ["blob", "果冻团"],
                      ["oval", "流线卵"],
                      ["long", "细长龙"],
                      ["star", "海星型"],
                      ["shell", "硬壳盾"],
                    ] as [BodyShape, string][],
                  },
                  {
                    label: "眼睛部件",
                    key: "eyeStyle",
                    opts: [
                      ["cute", "萌大眼"],
                      ["cyclops", "独眼巨瞳"],
                      ["stalk", "触角眼"],
                      ["fierce", "凶猛怒眼"],
                      ["triple", "三眼灵眸"],
                    ] as [EyeStyle, string][],
                  },
                  {
                    label: "口器部件",
                    key: "mouthStyle",
                    opts: [
                      ["filter", "滤食绒毛(草食)"],
                      ["fangs", "锯齿尖牙(高攻)"],
                      ["beak", "灵巧鸟喙(杂食)"],
                      ["proboscis", "吸管口器(敏捷)"],
                    ] as [MouthStyle, string][],
                  },
                  {
                    label: "推进尾鳍",
                    key: "tailStyle",
                    opts: [
                      ["flagella", "摆动鞭毛"],
                      ["twin", "双尾摆鳍"],
                      ["jet", "喷射尾管(极速)"],
                      ["spike", "尾刺鞭(高攻)"],
                    ] as [TailStyle, string][],
                  },
                  {
                    label: "特殊器官",
                    key: "accessory",
                    opts: [
                      ["none", "无"],
                      ["glow", "荧光体"],
                      ["wings", "滑翔双翼"],
                      ["spikes", "全身尖刺"],
                      ["antennae", "发光触须"],
                      ["crown", "王者皇冠"],
                    ] as [AccessoryStyle, string][],
                  },
                  {
                    label: "体表花纹",
                    key: "pattern",
                    opts: [
                      ["none", "纯色"],
                      ["spots", "波点"],
                      ["stripes", "条纹"],
                      ["rings", "年轮环"],
                    ] as [PatternStyle, string][],
                  },
                ] as const
              ).map((group) => (
                <div key={group.key}>
                  <label className="block text-slate-400 mb-1.5">{group.label}</label>
                  <div className="flex flex-wrap gap-1.5">
                    {group.opts.map(([val, lbl]) => {
                      const active = draft[group.key] === val;
                      return (
                        <button
                          key={val}
                          type="button"
                          onClick={() => setDraft({ ...draft, [group.key]: val })}
                          className={`px-2.5 py-1.5 rounded-lg border text-xs transition-colors ${
                            active
                              ? "bg-emerald-600 border-emerald-400 text-white font-bold"
                              : "bg-slate-800 border-slate-700 text-slate-300 hover:border-slate-500"
                          }`}
                        >
                          {lbl}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Colors & Size */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-400 mb-1.5">身体主色</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraft({ ...draft, bodyColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full ${
                          draft.bodyColor === c ? "ring-2 ring-white scale-110" : ""
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1.5">器官点缀色</label>
                  <div className="flex flex-wrap gap-1.5">
                    {PALETTE.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setDraft({ ...draft, accentColor: c })}
                        style={{ backgroundColor: c }}
                        className={`w-6 h-6 rounded-full ${
                          draft.accentColor === c ? "ring-2 ring-white scale-110" : ""
                        }`}
                      />
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 mb-1.5">
                    体型大小 ({draft.size.toFixed(2)}x)
                  </label>
                  <input
                    type="range"
                    min={0.85}
                    max={1.4}
                    step={0.05}
                    value={draft.size}
                    onChange={(e) =>
                      setDraft({ ...draft, size: Number(e.target.value) })
                    }
                    className="w-full accent-emerald-500"
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3.5 text-xs">
              <div className="bg-slate-800/70 border border-slate-700 rounded-xl p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <span className="font-bold text-fuchsia-300">
                    第 1 步 · 复制提示词给任意 AI（DeepSeek / 豆包 / ChatGPT / Claude / Gemini）
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setRawCode(SAMPLE_AI_SPECIES)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-700 hover:bg-slate-600 text-slate-200"
                    >
                      <Wand2 className="w-3.5 h-3.5" />
                      填入示例试试看
                    </button>
                    <button
                      type="button"
                      onClick={handleCopyPrompt}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-bold"
                    >
                      {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {copied ? "已复制！" : "一键复制 Prompt"}
                    </button>
                  </div>
                </div>
                <pre className="text-[11px] text-slate-300 bg-slate-950/70 rounded-lg p-2.5 max-h-28 overflow-y-auto whitespace-pre-wrap font-mono">
                  {promptText}
                </pre>
              </div>

              <div>
                <label className="block font-bold text-fuchsia-300 mb-1.5">
                  第 2 步 · 粘贴 AI 生成的物种 JSON（上方培养皿实时预览活体动画！）
                </label>
                <textarea
                  value={rawCode}
                  onChange={(e) => setRawCode(e.target.value)}
                  rows={6}
                  placeholder="粘贴 AI 输出的 JSON 代码..."
                  className="w-full rounded-xl bg-slate-950 border border-slate-700 p-3 font-mono text-xs text-emerald-300 focus:outline-none focus:ring-2 focus:ring-fuchsia-500"
                />
              </div>

              {aiParsed && !aiParsed.ok && (
                <div className="flex items-center gap-2 p-2.5 rounded-lg bg-rose-950/80 border border-rose-700 text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{aiParsed.error}</span>
                </div>
              )}
            </div>
          )}

          <div>
            <label className="block text-xs text-slate-400 mb-1">
              进化日志 / 魔改说明（可选）
            </label>
            <input
              type="text"
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="例如：加上了喷射尾鳍，现在游得飞快！"
              className="w-full rounded-lg bg-slate-800 border border-slate-700 px-3 py-2 text-xs text-white"
            />
          </div>

          {error && <p className="text-xs text-rose-400 font-medium">{error}</p>}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-800 bg-slate-950/60">
          {mode === "visual" && (
            <button
              type="button"
              onClick={() => {
                onApplyPlayer(draft);
                onClose();
              }}
              className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-white text-xs font-bold"
            >
              仅应用到当前生物
            </button>
          )}
          <button
            type="button"
            disabled={submitting || (mode === "ai" && (!aiParsed || !aiParsed.ok))}
            onClick={() => handlePublish(true)}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white text-xs font-bold shadow-lg"
          >
            {submitting ? "投放中..." : "🚀 发布到共享孢子百科并扮演它"}
          </button>
        </div>
      </div>
    </div>
  );
}
