"use client";

// Thin, hand-rolled canvas animation. The only pure, unit-tested logic it
// depends on is lib/glyphSample.ts (pixel grid -> particle seeds); everything
// below is presentation and is intentionally not unit tested per spec §5.
//
// Each release method is a distinct scene, not just a recolored particle
// dissolve:
//   burn     — a ragged burn front climbs the text from below; flames and
//              smoke live on the front line, passed glyph dots turn into
//              embers that rise and die out.
//   krathong — night-water scene; the text sinks into a krathong (banana-leaf
//              float with a flickering candle) which then drifts away across
//              the water, candlelight reflecting below it.
//   wind     — a gust front sweeps left-to-right; glyph dots tremble as it
//              approaches, then tear off as tumbling paper shreds carried on
//              visible wind streaks.
import { useEffect, useRef } from "react";
import { sampleGlyphPixels, type PixelGrid } from "@/lib/glyphSample";
import type { ReleaseMethod } from "@/lib/ritual";

interface ReleaseCanvasProps {
  text: string;
  method: ReleaseMethod;
  onComplete: () => void;
}

interface Particle {
  x0: number;
  y0: number;
  size: number;
  r1: number; // three independent uniform randoms per particle,
  r2: number; // fixed at spawn so every frame agrees on the same shape
  r3: number;
}

interface Bounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const DURATION_BY_METHOD: Record<ReleaseMethod, number> = {
  burn: 4600,
  krathong: 7200,
  wind: 4000,
};
const REDUCED_MOTION_MS = 1400;

export default function ReleaseCanvas({ text, method, onComplete }: ReleaseCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const reducedMotion =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const rect = canvas.getBoundingClientRect();
    const cssWidth = rect.width || 320;
    const cssHeight = rect.height || 240;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = cssWidth * dpr;
    canvas.height = cssHeight * dpr;

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      onCompleteRef.current();
      return;
    }
    ctx.scale(dpr, dpr);

    if (reducedMotion) {
      // No particles: show the text once, then let it gently fade via CSS —
      // still a real release, just without motion.
      layoutAndDraw(ctx, text, cssWidth, cssHeight);
      canvas.style.opacity = "1";
      canvas.style.transition = `opacity ${REDUCED_MOTION_MS}ms ease`;
      const raf = requestAnimationFrame(() => {
        canvas.style.opacity = "0";
      });
      const timer = window.setTimeout(() => onCompleteRef.current(), REDUCED_MOTION_MS);
      return () => {
        cancelAnimationFrame(raf);
        window.clearTimeout(timer);
      };
    }

    const grid = renderTextToGrid(text, cssWidth, cssHeight);
    const seeds = sampleGlyphPixels(grid, { step: 3, alphaThreshold: 40, maxParticles: 700 });
    const particles: Particle[] = seeds.map((seed) => ({
      x0: seed.x,
      y0: seed.y,
      size: 1.2 + Math.random() * 1.6,
      r1: Math.random(),
      r2: Math.random(),
      r3: Math.random(),
    }));
    const bounds = particleBounds(particles, cssWidth, cssHeight);
    const scene = createScene(method, cssWidth, cssHeight);
    const duration = DURATION_BY_METHOD[method];

    let raf = 0;
    let start = 0;

    function frame(t: number) {
      if (!start) start = t;
      const elapsed = t - start;
      const progress = Math.min(1, elapsed / duration);

      ctx!.clearRect(0, 0, cssWidth, cssHeight);
      switch (method) {
        case "burn":
          renderBurn(ctx!, particles, bounds, progress, elapsed, scene, cssWidth, cssHeight);
          break;
        case "krathong":
          renderKrathong(ctx!, particles, progress, elapsed, scene, cssWidth, cssHeight);
          break;
        case "wind":
        default:
          renderWind(ctx!, particles, bounds, progress, elapsed, scene, cssWidth, cssHeight);
          break;
      }

      if (progress < 1) {
        raf = requestAnimationFrame(frame);
      } else {
        onCompleteRef.current();
      }
    }

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [text, method]);

  return <canvas ref={canvasRef} className="release-canvas" aria-hidden="true" />;
}

/* ------------------------------------------------------------------ */
/* shared scene seeds                                                  */
/* ------------------------------------------------------------------ */

// Per-run random seeds for scene dressing (smoke puffs, wind streaks, water
// ripples) so they don't pop to new positions every frame.
interface SceneSeeds {
  deco: { a: number; b: number; c: number; d: number }[];
}

function createScene(method: ReleaseMethod, width: number, height: number): SceneSeeds {
  const count = method === "burn" ? 26 : method === "wind" ? 7 : 14;
  const deco = Array.from({ length: count }, () => ({
    a: Math.random(),
    b: Math.random(),
    c: Math.random(),
    d: Math.random(),
  }));
  void width;
  void height;
  return { deco };
}

function particleBounds(particles: Particle[], width: number, height: number): Bounds {
  if (particles.length === 0) {
    return { minX: width * 0.2, maxX: width * 0.8, minY: height * 0.4, maxY: height * 0.6 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of particles) {
    if (p.x0 < minX) minX = p.x0;
    if (p.x0 > maxX) maxX = p.x0;
    if (p.y0 < minY) minY = p.y0;
    if (p.y0 > maxY) maxY = p.y0;
  }
  return { minX, maxX, minY, maxY };
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/* ------------------------------------------------------------------ */
/* burn — เผา                                                          */
/* ------------------------------------------------------------------ */

// Front timeline: the burn line starts below the text at progress 0.06 and
// finishes above it at 0.82; the last embers/smoke die out by 1.
const BURN_FRONT_START = 0.06;
const BURN_FRONT_END = 0.82;
const EMBER_LIFE = 0.24; // in progress units

function burnFrontProgress(progress: number): number {
  return clamp01((progress - BURN_FRONT_START) / (BURN_FRONT_END - BURN_FRONT_START));
}

// Ragged burn edge: base line plus two sine octaves keyed by x.
function burnFrontY(x: number, fp: number, bounds: Bounds): number {
  const base = bounds.maxY + 14 - fp * (bounds.maxY - bounds.minY + 42);
  return base + Math.sin(x * 0.055) * 7 + Math.sin(x * 0.021 + 2.1) * 5;
}

function renderBurn(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  bounds: Bounds,
  progress: number,
  elapsed: number,
  scene: SceneSeeds,
  width: number,
  height: number,
) {
  const fp = burnFrontProgress(progress);
  const span = bounds.maxY - bounds.minY + 42;

  // smoke behind everything: puffs spawn along the front over the whole burn
  ctx.save();
  for (const s of scene.deco) {
    const born = s.a * 0.7; // progress at which this puff ignites
    const life = clamp01((progress - born) / 0.35);
    if (life <= 0 || life >= 1) continue;
    const x = bounds.minX + s.b * (bounds.maxX - bounds.minX) + Math.sin(life * 5 + s.c * 9) * 12;
    const yStart = burnFrontY(x, burnFrontProgress(born), bounds);
    const y = yStart - life * (55 + s.c * 40);
    const r = 5 + life * 15;
    ctx.beginPath();
    ctx.fillStyle = `rgba(150, 150, 160, ${0.12 * (1 - life)})`;
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // glyph dots: intact above the front, embers below it
  for (const p of particles) {
    const frontHere = burnFrontY(p.x0, fp, bounds);
    if (p.y0 <= frontHere) {
      // not burned yet — paper dot; glow orange as the front closes in
      const dist = frontHere - p.y0;
      const heat = clamp01(1 - dist / 26);
      const rCol = 232 + heat * 23;
      const gCol = 233 - heat * 93;
      const bCol = 243 - heat * 163;
      ctx.beginPath();
      ctx.fillStyle = `rgba(${rCol | 0}, ${gCol | 0}, ${bCol | 0}, ${0.9})`;
      ctx.arc(p.x0, p.y0, p.size, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // burned: how long ago did the front pass this dot?
    // invert burnFrontY for this particle's x/y to get its ignition progress
    const igniteFp = clamp01(
      (bounds.maxY + 14 + Math.sin(p.x0 * 0.055) * 7 + Math.sin(p.x0 * 0.021 + 2.1) * 5 - p.y0) /
        span,
    );
    const igniteAt = BURN_FRONT_START + igniteFp * (BURN_FRONT_END - BURN_FRONT_START);
    const local = clamp01((progress - igniteAt) / EMBER_LIFE);
    if (local >= 1) continue; // fully consumed
    const rise = local * (44 + p.r1 * 52);
    const sway = Math.sin(local * 9 + p.r2 * 12) * 6 * local;
    // ember color ramp: white-yellow -> orange -> dull red
    const hue = 46 - local * 36;
    const light = 78 - local * 42;
    ctx.beginPath();
    ctx.fillStyle = `hsla(${hue}, 95%, ${light}%, ${1 - local})`;
    ctx.arc(p.x0 + sway, p.y0 - rise, p.size * (1 - local * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }

  // flames riding the front line (additive so they glow)
  if (fp > 0 && fp < 1) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const flameCount = 22;
    for (let i = 0; i < flameCount; i++) {
      const fx = bounds.minX + ((i + 0.5) / flameCount) * (bounds.maxX - bounds.minX);
      const fy = burnFrontY(fx, fp, bounds) + 3;
      const flicker = Math.sin(elapsed * 0.021 + i * 1.7) * 0.5 + Math.sin(elapsed * 0.037 + i * 3.1) * 0.5;
      const h = 15 + flicker * 7 + Math.sin(i * 2.3) * 4;
      const sway = Math.sin(elapsed * 0.012 + i * 2.2) * 3.5;
      const grad = ctx.createLinearGradient(fx, fy, fx + sway, fy - h);
      grad.addColorStop(0, "rgba(255, 244, 190, 0.85)");
      grad.addColorStop(0.45, "rgba(255, 138, 40, 0.55)");
      grad.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.beginPath();
      ctx.moveTo(fx - 4.5, fy);
      ctx.quadraticCurveTo(fx - 4, fy - h * 0.45, fx + sway, fy - h);
      ctx.quadraticCurveTo(fx + 4, fy - h * 0.45, fx + 4.5, fy);
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();
    }
    // warm glow hugging the whole front
    const gy = burnFrontY((bounds.minX + bounds.maxX) / 2, fp, bounds);
    const radial = ctx.createRadialGradient(width / 2, gy, 4, width / 2, gy, width * 0.45);
    radial.addColorStop(0, "rgba(255, 140, 50, 0.16)");
    radial.addColorStop(1, "rgba(255, 140, 50, 0)");
    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* krathong — ลอยกระทง                                                 */
/* ------------------------------------------------------------------ */

const KRATHONG_ABSORB_END = 0.28; // text has fully sunk into the krathong
const KRATHONG_DRIFT_START = 0.24;

function renderKrathong(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  progress: number,
  elapsed: number,
  scene: SceneSeeds,
  width: number,
  height: number,
) {
  const waterline = height * 0.62;
  const fadeOut = progress > 0.92 ? 1 - (progress - 0.92) / 0.08 : 1;

  ctx.save();
  ctx.globalAlpha = fadeOut;

  // night water
  const water = ctx.createLinearGradient(0, waterline, 0, height);
  water.addColorStop(0, "rgba(38, 62, 105, 0.34)");
  water.addColorStop(1, "rgba(8, 14, 32, 0.5)");
  ctx.fillStyle = water;
  ctx.fillRect(0, waterline, width, height - waterline);
  // waterline highlight
  ctx.fillStyle = "rgba(160, 190, 240, 0.14)";
  ctx.fillRect(0, waterline, width, 1);
  // soft moon glow, upper right
  const moon = ctx.createRadialGradient(width * 0.82, height * 0.14, 2, width * 0.82, height * 0.14, 70);
  moon.addColorStop(0, "rgba(226, 234, 255, 0.14)");
  moon.addColorStop(1, "rgba(226, 234, 255, 0)");
  ctx.fillStyle = moon;
  ctx.fillRect(0, 0, width, height);

  // drifting ripple dashes
  for (const s of scene.deco) {
    const y = waterline + 6 + s.a * (height - waterline - 12);
    const drift = ((elapsed * (0.008 + s.b * 0.012) + s.c * width) % (width + 80)) - 40;
    const len = 18 + s.d * 42;
    ctx.strokeStyle = `rgba(150, 180, 230, ${0.05 + s.b * 0.06})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(drift, y);
    ctx.lineTo(drift + len, y);
    ctx.stroke();
  }

  // krathong path: docks at 30% width, drifts to 84%, shrinking with distance
  const dockX = width * 0.3;
  const pb = clamp01((progress - KRATHONG_DRIFT_START) / (1 - KRATHONG_DRIFT_START));
  const drift = 1 - Math.pow(1 - pb, 2);
  const kx = dockX + drift * (width * 0.54);
  const scale = 1 - drift * 0.55;
  const bob = Math.sin(elapsed * 0.0028) * 2.5 * scale;
  const ky = waterline - 2 + bob;

  // text sinks into the krathong
  const pa = clamp01(progress / KRATHONG_ABSORB_END);
  if (pa < 1) {
    const ease = pa * pa * (3 - 2 * pa); // smoothstep
    for (const p of particles) {
      const tx = dockX + (p.r1 - 0.5) * 26;
      const ty = waterline - 10 - p.r2 * 8;
      const x = p.x0 + (tx - p.x0) * ease;
      const y = p.y0 + (ty - p.y0) * ease;
      const alpha = 0.9 * (1 - ease * ease);
      if (alpha <= 0.01) continue;
      ctx.beginPath();
      ctx.fillStyle = `rgba(255, 232, 200, ${alpha})`;
      ctx.arc(x, y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // the krathong itself appears as the text arrives
  const kAlpha = clamp01((pa - 0.35) / 0.4);
  if (kAlpha > 0) {
    drawKrathong(ctx, kx, ky, scale, elapsed, kAlpha);
    drawCandleReflection(ctx, kx, waterline + 2, scale, elapsed, kAlpha);
  }

  ctx.restore();
}

function drawKrathong(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  elapsed: number,
  alpha: number,
) {
  ctx.save();
  ctx.globalAlpha *= alpha;

  // banana-leaf base: two stacked ellipses + folded-leaf spikes on the rim
  ctx.beginPath();
  ctx.fillStyle = "#1d4523";
  ctx.ellipse(x, y, 27 * s, 8.5 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.fillStyle = "#2e6b34";
  ctx.ellipse(x, y - 2.5 * s, 21 * s, 6 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#25592b";
  for (let i = -2; i <= 2; i++) {
    const px = x + i * 9 * s;
    const py = y - 5 * s;
    ctx.beginPath();
    ctx.moveTo(px - 3 * s, py);
    ctx.lineTo(px, py - 7 * s);
    ctx.lineTo(px + 3 * s, py);
    ctx.closePath();
    ctx.fill();
  }

  // flowers on the rim
  const flowers: [number, number, string][] = [
    [-14, -4, "#e78fb3"],
    [-7, -6.5, "#f6f1e4"],
    [8, -6.5, "#f4d35e"],
    [15, -4, "#e78fb3"],
  ];
  for (const [fx, fy, col] of flowers) {
    ctx.beginPath();
    ctx.fillStyle = col;
    ctx.arc(x + fx * s, y + fy * s, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // incense sticks
  ctx.strokeStyle = "#b78952";
  ctx.lineWidth = Math.max(0.8, 1 * s);
  for (const lean of [-0.22, 0.18]) {
    ctx.beginPath();
    ctx.moveTo(x + lean * 30 * s, y - 6 * s);
    ctx.lineTo(x + lean * 42 * s, y - 22 * s);
    ctx.stroke();
    ctx.beginPath();
    ctx.fillStyle = "#e0543c";
    ctx.arc(x + lean * 42 * s, y - 22 * s, 1.1 * s, 0, Math.PI * 2);
    ctx.fill();
  }

  // candle + flame
  ctx.fillStyle = "#f4e6c3";
  ctx.fillRect(x - 1.6 * s, y - 18 * s, 3.2 * s, 12 * s);
  const flick = 1 + Math.sin(elapsed * 0.019) * 0.18 + Math.sin(elapsed * 0.041) * 0.1;
  const fh = 9 * s * flick;
  const tipSway = Math.sin(elapsed * 0.011) * 1.6 * s;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  // halo
  const halo = ctx.createRadialGradient(x, y - 20 * s, 1, x, y - 20 * s, 20 * s);
  halo.addColorStop(0, "rgba(255, 190, 90, 0.4)");
  halo.addColorStop(1, "rgba(255, 190, 90, 0)");
  ctx.fillStyle = halo;
  ctx.fillRect(x - 22 * s, y - 42 * s, 44 * s, 44 * s);
  // flame body
  const fg = ctx.createLinearGradient(x, y - 18 * s, x + tipSway, y - 18 * s - fh);
  fg.addColorStop(0, "rgba(255, 248, 210, 0.95)");
  fg.addColorStop(0.55, "rgba(255, 170, 60, 0.8)");
  fg.addColorStop(1, "rgba(255, 90, 20, 0)");
  ctx.beginPath();
  ctx.moveTo(x - 2.4 * s, y - 18 * s);
  ctx.quadraticCurveTo(x - 2.6 * s, y - 18 * s - fh * 0.5, x + tipSway, y - 18 * s - fh);
  ctx.quadraticCurveTo(x + 2.6 * s, y - 18 * s - fh * 0.5, x + 2.4 * s, y - 18 * s);
  ctx.closePath();
  ctx.fillStyle = fg;
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

function drawCandleReflection(
  ctx: CanvasRenderingContext2D,
  x: number,
  yTop: number,
  s: number,
  elapsed: number,
  alpha: number,
) {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha *= alpha;
  const steps = 9;
  for (let i = 0; i < steps; i++) {
    const frac = i / steps;
    const y = yTop + 4 + frac * 42 * s;
    const jitter = Math.sin(elapsed * 0.006 + i * 1.9) * (2 + frac * 5);
    const w = (5 - frac * 3.4) * s;
    ctx.fillStyle = `rgba(255, 186, 92, ${0.3 * (1 - frac)})`;
    ctx.fillRect(x + jitter - w / 2, y, w, 2.2);
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* wind — ปล่อยกับลม                                                   */
/* ------------------------------------------------------------------ */

const WIND_FRONT_START = 0.05;
const WIND_FRONT_END = 0.72;
const SHRED_LIFE = 0.42;

function renderWind(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  bounds: Bounds,
  progress: number,
  elapsed: number,
  scene: SceneSeeds,
  width: number,
  height: number,
) {
  const fp = clamp01((progress - WIND_FRONT_START) / (WIND_FRONT_END - WIND_FRONT_START));
  const frontBase = bounds.minX - 24 + fp * (bounds.maxX - bounds.minX + 60);
  const span = bounds.maxX - bounds.minX + 60;

  // visible wind streaks racing across the whole canvas
  if (progress < 0.9) {
    ctx.save();
    ctx.lineCap = "round";
    for (const s of scene.deco) {
      const speed = 0.28 + s.a * 0.3; // px per ms
      const lane = height * (0.15 + s.b * 0.7);
      const head = ((elapsed * speed + s.c * (width + 260)) % (width + 260)) - 130;
      const len = 60 + s.d * 70;
      ctx.strokeStyle = `rgba(190, 214, 255, ${0.07 + s.b * 0.09})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(head - len, lane + Math.sin((head - len) * 0.012 + s.c * 8) * 9);
      ctx.quadraticCurveTo(
        head - len / 2,
        lane + Math.sin((head - len / 2) * 0.012 + s.c * 8) * 9,
        head,
        lane + Math.sin(head * 0.012 + s.c * 8) * 9,
      );
      ctx.stroke();
    }
    ctx.restore();
  }

  for (const p of particles) {
    const frontHere = frontBase + Math.sin(p.y0 * 0.05) * 12;
    if (p.x0 > frontHere) {
      // untouched — but tremble when the gust is close
      const dist = p.x0 - frontHere;
      const tremble = dist < 34 ? (1 - dist / 34) * Math.sin(elapsed * 0.03 + p.r1 * 20) * 2.2 : 0;
      ctx.beginPath();
      ctx.fillStyle = "rgba(232, 233, 243, 0.9)";
      ctx.arc(p.x0 + tremble, p.y0 + tremble * 0.6, p.size, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    // torn off: paper shred tumbling to the right
    const passFp = clamp01((p.x0 - (bounds.minX - 24) + Math.sin(p.y0 * 0.05) * 12) / span);
    const passAt = WIND_FRONT_START + passFp * (WIND_FRONT_END - WIND_FRONT_START);
    const local = clamp01((progress - passAt) / SHRED_LIFE);
    if (local >= 1) continue;
    const eased = 1 - Math.pow(1 - local, 1.6);
    const x = p.x0 + eased * width * (0.55 + p.r1 * 0.5);
    const y =
      p.y0 -
      eased * 46 * (p.r2 - 0.32) +
      Math.sin(local * 9 + p.r3 * 12) * 13 * local;
    const rot = local * (4 + p.r3 * 8) * (p.r2 > 0.5 ? 1 : -1);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.fillStyle = `rgba(226, 232, 250, ${(1 - local) * 0.95})`;
    ctx.fillRect(-p.size * 1.8, -p.size * 0.7, p.size * 3.6, p.size * 1.4);
    ctx.restore();
  }
}

/* ------------------------------------------------------------------ */
/* text layout (unchanged)                                             */
/* ------------------------------------------------------------------ */

// Shared by both the particle-sampling path (drawn on an offscreen canvas)
// and the reduced-motion fade path (drawn directly on the visible canvas).
function layoutAndDraw(ctx: CanvasRenderingContext2D, text: string, width: number, height: number) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#ffffff";
  ctx.textBaseline = "top";

  const padding = 16;
  const maxWidth = width - padding * 2;
  const lineHeightRatio = 1.35;
  let fontSize = 26;
  let lines: string[] = [];

  while (fontSize > 12) {
    ctx.font = `${fontSize}px sans-serif`;
    lines = wrapText(ctx, text, maxWidth);
    const totalHeight = lines.length * fontSize * lineHeightRatio;
    if (totalHeight <= height - padding * 2) break;
    fontSize -= 2;
  }

  ctx.font = `${fontSize}px sans-serif`;
  const lineHeight = fontSize * lineHeightRatio;
  const totalHeight = lines.length * lineHeight;
  let y = Math.max(padding, (height - totalHeight) / 2);

  for (const line of lines) {
    ctx.fillText(line, padding, y);
    y += lineHeight;
  }
}

function renderTextToGrid(text: string, width: number, height: number): PixelGrid {
  const offscreen = document.createElement("canvas");
  offscreen.width = width;
  offscreen.height = height;
  const ctx = offscreen.getContext("2d");
  if (!ctx) {
    return { width, height, data: new Uint8ClampedArray(width * height * 4) };
  }
  layoutAndDraw(ctx, text, width, height);
  return ctx.getImageData(0, 0, width, height);
}

// Character-based wrap (not word-based): Thai text has no spaces between
// words, so wrapping on whitespace alone would leave long unbroken lines.
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split("\n");
  const lines: string[] = [];
  for (const para of paragraphs) {
    if (para.length === 0) {
      lines.push("");
      continue;
    }
    let current = "";
    for (const ch of para) {
      const candidate = current + ch;
      if (current.length > 0 && ctx.measureText(candidate).width > maxWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current.length > 0) lines.push(current);
  }
  return lines;
}
