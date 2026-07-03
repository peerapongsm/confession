"use client";

// Thin, hand-rolled canvas animation. The only pure, unit-tested logic it
// depends on is lib/glyphSample.ts (pixel grid -> particle seeds); everything
// below is presentation and is intentionally not unit tested per spec §5.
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
  hue: number;
  seedRand: number;
}

const DURATION_MS = 2600;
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
      size: 1.2 + Math.random() * 1.8,
      hue: hueForMethod(method),
      seedRand: Math.random(),
    }));

    let raf = 0;
    let start = 0;

    function frame(t: number) {
      if (!start) start = t;
      const elapsed = t - start;
      const progress = Math.min(1, elapsed / DURATION_MS);

      ctx!.clearRect(0, 0, cssWidth, cssHeight);
      for (const p of particles) {
        const { x, y, alpha } = particlePosition(p, method, progress, cssWidth, cssHeight);
        ctx!.beginPath();
        ctx!.fillStyle = `hsla(${p.hue}, 85%, 70%, ${Math.max(0, alpha)})`;
        ctx!.arc(x, y, p.size, 0, Math.PI * 2);
        ctx!.fill();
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

function hueForMethod(method: ReleaseMethod): number {
  switch (method) {
    case "burn":
      return 18 + Math.random() * 30; // ember orange/red
    case "krathong":
      return 42 + Math.random() * 18; // warm candlelight
    case "wind":
    default:
      return 210 + Math.random() * 40; // cool moonlit scatter
  }
}

function particlePosition(
  p: Particle,
  method: ReleaseMethod,
  progress: number,
  width: number,
  height: number,
): { x: number; y: number; alpha: number } {
  const eased = 1 - Math.pow(1 - progress, 2);

  switch (method) {
    case "burn": {
      const rise = eased * height * 0.9 * (0.6 + p.seedRand * 0.6);
      const sway = Math.sin(progress * 6 + p.seedRand * 10) * 10 * progress;
      return { x: p.x0 + sway, y: p.y0 - rise, alpha: 1 - eased };
    }
    case "krathong": {
      const drift = eased * width * 0.8 * (0.5 + p.seedRand * 0.6);
      const bob = Math.sin(progress * Math.PI * 4 + p.seedRand * 6) * 6;
      const sink = eased * height * 0.15;
      return { x: p.x0 + drift, y: p.y0 + sink + bob, alpha: 1 - eased };
    }
    case "wind":
    default: {
      const blow = eased * width * 1.1 * (0.6 + p.seedRand * 0.6);
      const turbulence = Math.sin(progress * 10 + p.seedRand * 10) * 14 * progress;
      return { x: p.x0 + blow, y: p.y0 + turbulence, alpha: 1 - eased };
    }
  }
}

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
