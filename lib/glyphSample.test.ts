import { describe, expect, test } from "vitest";
import { sampleGlyphPixels, type PixelGrid } from "@/lib/glyphSample";

function makeGrid(width: number, height: number, opaquePixels: Array<[number, number]>): PixelGrid {
  const data = new Uint8ClampedArray(width * height * 4);
  for (const [x, y] of opaquePixels) {
    const idx = (y * width + x) * 4;
    data[idx] = 255;
    data[idx + 1] = 255;
    data[idx + 2] = 255;
    data[idx + 3] = 255; // fully opaque
  }
  return { width, height, data };
}

describe("sampleGlyphPixels (pure: pixel grid -> particle seed positions)", () => {
  test("an all-transparent grid yields no seeds", () => {
    const grid = makeGrid(10, 10, []);
    expect(sampleGlyphPixels(grid)).toEqual([]);
  });

  test("a single opaque pixel at the sampled origin yields one seed", () => {
    const grid = makeGrid(4, 4, [[0, 0]]);
    const seeds = sampleGlyphPixels(grid, { step: 1 });
    expect(seeds).toEqual([{ x: 0, y: 0 }]);
  });

  test("finds every opaque pixel when step is 1", () => {
    const grid = makeGrid(4, 4, [
      [0, 0],
      [2, 1],
      [3, 3],
    ]);
    const seeds = sampleGlyphPixels(grid, { step: 1 });
    expect(seeds).toEqual(
      expect.arrayContaining([
        { x: 0, y: 0 },
        { x: 2, y: 1 },
        { x: 3, y: 3 },
      ]),
    );
    expect(seeds.length).toBe(3);
  });

  test("respects alphaThreshold — low-alpha pixels are ignored", () => {
    const width = 4;
    const height = 4;
    const data = new Uint8ClampedArray(width * height * 4);
    const idx = (1 * width + 1) * 4;
    data[idx + 3] = 5; // barely visible
    const grid: PixelGrid = { width, height, data };
    expect(sampleGlyphPixels(grid, { step: 1, alphaThreshold: 10 })).toEqual([]);
    expect(sampleGlyphPixels(grid, { step: 1, alphaThreshold: 2 })).toEqual([{ x: 1, y: 1 }]);
  });

  test("larger step samples fewer, evenly-spaced points", () => {
    // Fill an entire 12x12 opaque square.
    const opaque: Array<[number, number]> = [];
    for (let y = 0; y < 12; y++) {
      for (let x = 0; x < 12; x++) opaque.push([x, y]);
    }
    const grid = makeGrid(12, 12, opaque);
    const dense = sampleGlyphPixels(grid, { step: 1 });
    const sparse = sampleGlyphPixels(grid, { step: 4 });
    expect(dense.length).toBe(144);
    expect(sparse.length).toBe(9); // 3x3 grid of samples at x,y = 0,4,8
    for (const seed of sparse) {
      expect(seed.x % 4).toBe(0);
      expect(seed.y % 4).toBe(0);
    }
  });

  test("maxParticles thins the result deterministically without exceeding the cap", () => {
    const opaque: Array<[number, number]> = [];
    for (let y = 0; y < 10; y++) {
      for (let x = 0; x < 10; x++) opaque.push([x, y]);
    }
    const grid = makeGrid(10, 10, opaque);
    const first = sampleGlyphPixels(grid, { step: 1, maxParticles: 20 });
    const second = sampleGlyphPixels(grid, { step: 1, maxParticles: 20 });
    expect(first.length).toBeLessThanOrEqual(20);
    expect(first).toEqual(second); // deterministic, no randomness
  });

  test("maxParticles has no effect when the sample is already smaller", () => {
    const grid = makeGrid(4, 4, [[0, 0], [1, 1]]);
    const seeds = sampleGlyphPixels(grid, { step: 1, maxParticles: 50 });
    expect(seeds.length).toBe(2);
  });
});
