// Pure pixel sampling: takes an ImageData-like pixel grid (as produced by
// rendering confession text onto an offscreen canvas) and returns particle
// seed positions at the ink (opaque) pixels. No canvas/DOM access here so
// this stays fully unit-testable with synthetic grids.

export interface PixelGrid {
  width: number;
  height: number;
  /** RGBA bytes, length === width * height * 4 (same layout as ImageData.data). */
  data: ArrayLike<number>;
}

export interface ParticleSeed {
  x: number;
  y: number;
}

export interface SampleOptions {
  /** Sampling stride in pixels; larger = fewer, sparser particles. Default 3. */
  step?: number;
  /** Minimum alpha (0-255) for a pixel to count as "ink". Default 10. */
  alphaThreshold?: number;
  /** Optional cap on the number of returned seeds, thinned deterministically. */
  maxParticles?: number;
}

export function sampleGlyphPixels(grid: PixelGrid, options: SampleOptions = {}): ParticleSeed[] {
  const step = Math.max(1, Math.floor(options.step ?? 3));
  const alphaThreshold = options.alphaThreshold ?? 10;

  const seeds: ParticleSeed[] = [];
  for (let y = 0; y < grid.height; y += step) {
    for (let x = 0; x < grid.width; x += step) {
      const idx = (y * grid.width + x) * 4;
      if (grid.data[idx + 3] > alphaThreshold) {
        seeds.push({ x, y });
      }
    }
  }

  const maxParticles = options.maxParticles;
  if (maxParticles !== undefined && maxParticles > 0 && seeds.length > maxParticles) {
    const stride = seeds.length / maxParticles;
    const thinned: ParticleSeed[] = [];
    for (let i = 0; i < maxParticles; i++) {
      thinned.push(seeds[Math.floor(i * stride)]);
    }
    return thinned;
  }

  return seeds;
}
