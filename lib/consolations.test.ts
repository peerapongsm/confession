import { describe, expect, test } from "vitest";
import { CONSOLATIONS, pickConsolation } from "@/lib/consolations";

describe("CONSOLATIONS list", () => {
  test("has around 15 curated lines", () => {
    expect(CONSOLATIONS.length).toBeGreaterThanOrEqual(12);
    expect(CONSOLATIONS.length).toBeLessThanOrEqual(20);
  });

  test("every line is non-empty Thai text with no leading/trailing whitespace", () => {
    for (const line of CONSOLATIONS) {
      expect(line.length).toBeGreaterThan(0);
      expect(line).toBe(line.trim());
    }
  });

  test("has no duplicate lines", () => {
    expect(new Set(CONSOLATIONS).size).toBe(CONSOLATIONS.length);
  });

  test("contains no toxic-positivity commands or crisis-triggering words", () => {
    const bannedFragments = ["ต้องเข้มแข็ง", "ควรจะดีขึ้น", "คิดบวกเข้าไว้", "ฆ่าตัวตาย", "อยากตาย"];
    for (const line of CONSOLATIONS) {
      for (const banned of bannedFragments) {
        expect(line.includes(banned)).toBe(false);
      }
    }
  });
});

describe("pickConsolation rotation", () => {
  test("returns a line from the curated list", () => {
    const picked = pickConsolation(null);
    expect(CONSOLATIONS).toContain(picked);
  });

  test("never repeats the immediately previous line", () => {
    let previous: string | null = null;
    for (let i = 0; i < 200; i++) {
      const next = pickConsolation(previous);
      expect(next).not.toBe(previous);
      previous = next;
    }
  });

  test("with no previous line, still returns a valid pick", () => {
    const picked = pickConsolation(undefined);
    expect(CONSOLATIONS).toContain(picked);
  });
});
