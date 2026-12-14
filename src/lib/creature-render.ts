import { EvolutionStage, SpeciesDNA } from "./spore-types";

export interface RenderCreatureOptions {
  stage?: EvolutionStage;
  isPlayer?: boolean;
  isAllied?: boolean;
  hurtFlash?: number;
  dancePulse?: number;
  label?: string;
  speech?: string | null;
}

/**
 * Procedural 2D Canvas Creature Renderer inspired by Spore!
 * Every creature—hand-edited or AI-generated—immediately swims, wiggles, and blinks.
 */
export function drawCreature(
  ctx: CanvasRenderingContext2D,
  dna: SpeciesDNA,
  x: number,
  y: number,
  angle: number,
  scale: number,
  time: number,
  options: RenderCreatureOptions = {}
) {
  const s = scale * (dna.size || 1);
  const wiggle = Math.sin(time * 7 + x * 0.05);
  const breath = 1 + Math.sin(time * 3.5) * 0.04;
  const danceScale = options.dancePulse ? 1 + Math.sin(time * 18) * 0.12 : 1;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(s * danceScale, s * danceScale);

  // Soft bioluminescent aura
  if (dna.accessory === "glow" || options.isPlayer) {
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, 42);
    grad.addColorStop(
      0,
      dna.accessory === "glow" ? `${dna.accentColor}66` : "rgba(255,255,255,0.22)"
    );
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 42, 0, Math.PI * 2);
    ctx.fill();
  }

  // 1. Tail / Propulsion (back, -X direction)
  ctx.save();
  ctx.strokeStyle = dna.accentColor;
  ctx.fillStyle = dna.accentColor;
  if (dna.tailStyle === "flagella") {
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.bezierCurveTo(-28, wiggle * 12, -38, -wiggle * 12, -48, wiggle * 8);
    ctx.stroke();
  } else if (dna.tailStyle === "twin") {
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(-16, dir * 6);
      ctx.quadraticCurveTo(-30, dir * 14 + wiggle * 6, -42, dir * 10 - wiggle * 6);
      ctx.stroke();
    }
  } else if (dna.tailStyle === "jet") {
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(-27, -10);
    ctx.lineTo(-27, 10);
    ctx.lineTo(-15, 7);
    ctx.closePath();
    ctx.fill();
    // Jet bubbles
    ctx.fillStyle = "rgba(186, 230, 253, 0.85)";
    ctx.beginPath();
    ctx.arc(-33 - Math.abs(wiggle) * 4, wiggle * 3, 4, 0, Math.PI * 2);
    ctx.arc(-41, -wiggle * 4, 2.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (dna.tailStyle === "spike") {
    ctx.beginPath();
    ctx.moveTo(-15, -7);
    ctx.lineTo(-38, wiggle * 5);
    ctx.lineTo(-15, 7);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 2. Side Fins / Legs (in creature/tribe stage they step like cute feet!)
  const legSwing = Math.sin(time * 9) * 5;
  ctx.save();
  ctx.fillStyle = dna.accentColor;
  if (options.stage === "creature" || options.stage === "tribe") {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(-6 + legSwing * dir, dir * 18, 7, 4, dir * 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(7 - legSwing * dir, dir * 17, 6, 4, -dir * 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Swimming fins in Cell Stage
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(
        -2,
        dir * 18,
        9,
        4.5,
        dir * (0.5 + wiggle * 0.25),
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
  ctx.restore();

  // 3. Wings / Spikes Accessory (under/around body)
  if (dna.accessory === "wings") {
    const flap = Math.sin(time * 12) * 0.35;
    ctx.save();
    ctx.fillStyle = `${dna.accentColor}cc`;
    for (const dir of [-1, 1]) {
      ctx.save();
      ctx.rotate(dir * flap);
      ctx.beginPath();
      ctx.ellipse(-2, dir * 24, 15, 8, dir * 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  } else if (dna.accessory === "spikes") {
    ctx.fillStyle = dna.accentColor;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.15) * 16, Math.sin(a - 0.15) * 14);
      ctx.lineTo(Math.cos(a) * 28, Math.sin(a) * 25);
      ctx.lineTo(Math.cos(a + 0.15) * 16, Math.sin(a + 0.15) * 14);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 4. Mouth (front, +X direction)
  ctx.save();
  if (dna.mouthStyle === "fangs") {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#1e293b";
    ctx.lineWidth = 1.2;
    const chomp = Math.abs(Math.sin(time * 6)) * 3;
    ctx.beginPath();
    ctx.moveTo(16, -8);
    ctx.lineTo(29, -4 - chomp);
    ctx.lineTo(18, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(16, 8);
    ctx.lineTo(29, 4 + chomp);
    ctx.lineTo(18, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (dna.mouthStyle === "beak") {
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath();
    ctx.moveTo(17, -6);
    ctx.lineTo(31, 0);
    ctx.lineTo(17, 6);
    ctx.closePath();
    ctx.fill();
  } else if (dna.mouthStyle === "proboscis") {
    ctx.strokeStyle = dna.accentColor;
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(32, wiggle * 2);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(32, wiggle * 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Filter mouth (cute herbivore bristles)
    ctx.fillStyle = dna.accentColor;
    ctx.beginPath();
    ctx.arc(20, 0, 6, -Math.PI / 2, Math.PI / 2);
    ctx.fill();
  }
  ctx.restore();

  // 5. Main Body Shape
  ctx.save();
  ctx.scale(breath, 2 - breath);
  ctx.fillStyle = options.hurtFlash && options.hurtFlash > 0 ? "#ef4444" : dna.bodyColor;
  ctx.strokeStyle = "rgba(15, 23, 42, 0.45)";
  ctx.lineWidth = 2;

  ctx.beginPath();
  if (dna.bodyShape === "long") {
    ctx.ellipse(0, 0, 25, 13, 0, 0, Math.PI * 2);
  } else if (dna.bodyShape === "star") {
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 22 : 13;
      const a = (i / 10) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (dna.bodyShape === "shell") {
    ctx.arc(0, 0, 19, 0, Math.PI * 2);
  } else if (dna.bodyShape === "blob") {
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = 19 + Math.sin(a * 3 + time * 4) * 2.2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * (r * 0.88);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else {
    ctx.ellipse(0, 0, 21, 16, 0, 0, Math.PI * 2);
  }
  ctx.fill();
  ctx.stroke();

  // Pattern overlay
  ctx.save();
  ctx.clip();
  ctx.fillStyle = `${dna.accentColor}66`;
  if (dna.pattern === "spots") {
    ctx.beginPath();
    ctx.arc(-6, -6, 5, 0, Math.PI * 2);
    ctx.arc(-10, 5, 4, 0, Math.PI * 2);
    ctx.arc(2, 7, 4.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (dna.pattern === "stripes") {
    ctx.fillRect(-14, -20, 4, 40);
    ctx.fillRect(-5, -20, 4, 40);
    ctx.fillRect(4, -20, 4, 40);
  } else if (dna.pattern === "rings") {
    ctx.strokeStyle = `${dna.accentColor}88`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(-3, 0, 10, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Glossy specular highlight (Spore translucent cell feel!)
  ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
  ctx.beginPath();
  ctx.ellipse(-3, -7, 11, 5, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();

  // 6. Antennae or Crown
  if (dna.accessory === "antennae") {
    ctx.strokeStyle = dna.accentColor;
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(8, dir * 10);
      ctx.quadraticCurveTo(18, dir * 18, 22, dir * 16 + wiggle * 3);
      ctx.stroke();
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(22, dir * 16 + wiggle * 3, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (dna.accessory === "crown") {
    ctx.fillStyle = "#facc15";
    ctx.strokeStyle = "#a16207";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(-6, -24);
    ctx.lineTo(0, -19);
    ctx.lineTo(4, -25);
    ctx.lineTo(8, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // 7. Eyes
  const drawEye = (ex: number, ey: number, r: number, fierce = false) => {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#0f172a";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ex, ey, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#0f172a";
    ctx.beginPath();
    ctx.arc(ex + r * 0.3, ey, r * 0.48, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(ex + r * 0.45, ey - r * 0.25, r * 0.18, 0, Math.PI * 2);
    ctx.fill();

    if (fierce) {
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - r, ey - r * 1.1);
      ctx.lineTo(ex + r, ey - r * 0.4);
      ctx.stroke();
    }
  };

  if (dna.eyeStyle === "cyclops") {
    drawEye(10, 0, 6.5);
  } else if (dna.eyeStyle === "stalk") {
    ctx.strokeStyle = dna.bodyColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -8);
    ctx.lineTo(18, -15);
    ctx.moveTo(10, 8);
    ctx.lineTo(18, 15);
    ctx.stroke();
    drawEye(19, -15, 4.5);
    drawEye(19, 15, 4.5);
  } else if (dna.eyeStyle === "triple") {
    drawEye(11, -7, 3.8);
    drawEye(14, 0, 4.2);
    drawEye(11, 7, 3.8);
  } else if (dna.eyeStyle === "fierce") {
    drawEye(10, -7, 4.5, true);
    drawEye(10, 7, 4.5, true);
  } else {
    drawEye(10, -7, 5);
    drawEye(10, 7, 5);
  }

  ctx.restore();

  // Unrotated UI overlays (Nameplate, Alliance heart, Speech bubble)
  if (options.label) {
    ctx.save();
    ctx.font = "bold 11px -apple-system, PingFang SC, sans-serif";
    ctx.textAlign = "center";
    const text = options.isAllied ? `💚 ${options.label}` : options.label;
    const w = ctx.measureText(text).width + 12;
    ctx.fillStyle = options.isPlayer
      ? "rgba(15, 23, 42, 0.82)"
      : "rgba(15, 23, 42, 0.62)";
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y + 26 * s, w, 18, 9);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x, y + 26 * s + 12.5);
    ctx.restore();
  }

  if (options.speech) {
    ctx.save();
    ctx.font = "12px -apple-system, PingFang SC, sans-serif";
    ctx.textAlign = "center";
    const w = Math.min(220, ctx.measureText(options.speech).width + 18);
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - w / 2, y - 48 * s, w, 24, 12);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#0f172a";
    ctx.fillText(options.speech.slice(0, 18), x, y - 48 * s + 16);
    ctx.restore();
  }
}
