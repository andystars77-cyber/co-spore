"use client";

import React, { useEffect, useRef } from "react";
import { EvolutionStage, SpeciesDNA } from "@/lib/spore-types";
import { drawCreature } from "@/lib/creature-render";

interface CreaturePreviewProps {
  dna: SpeciesDNA;
  stage?: EvolutionStage;
  size?: number;
  className?: string;
}

/**
 * Live animated Petri-dish preview canvas for the Editor & Sporepedia cards.
 */
export function CreaturePreview({
  dna,
  stage = "cell",
  size = 110,
  className = "",
}: CreaturePreviewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const render = (now: number) => {
      const t = now / 1000;
      const dpr = window.devicePixelRatio || 1;
      const w = size;
      const h = size;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle Petri dish background
      const grad = ctx.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
      if (stage === "cell") {
        grad.addColorStop(0, "#0e4d64");
        grad.addColorStop(1, "#082f49");
      } else {
        grad.addColorStop(0, "#dcfce7");
        grad.addColorStop(1, "#bbf7d0");
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      const bobY = Math.sin(t * 2.5) * 3;
      const gentleAngle = Math.sin(t * 1.4) * 0.14;
      drawCreature(
        ctx,
        dna,
        w / 2 + 4,
        h / 2 + bobY,
        gentleAngle,
        (size / 110) * 1.05,
        t,
        { stage }
      );
      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [dna, stage, size]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width: size, height: size }}
      className={`rounded-2xl border border-slate-200/80 shadow-inner ${className}`}
    />
  );
}
