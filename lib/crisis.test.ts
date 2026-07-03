import { describe, expect, test } from "vitest";
import { detectCrisis } from "@/lib/crisis";

describe("detectCrisis (local-only keyword floor)", () => {
  test.each([
    "อยากฆ่าตัวตาย",
    "ไม่อยากมีชีวิตอยู่แล้ว",
    "อยากทำร้ายตัวเอง",
    "ไม่อยากอยู่บนโลกนี้",
    "อยากจบชีวิตตัวเองไปเลย",
    "ทุกวันนี้ไม่อยากตื่นขึ้นมาอีก",
    "อยากจบทุกอย่างสักที",
    "บอกตัวเองว่าตายไปซะ",
    "อยากหายไปจากโลกนี้",
  ])("flags explicit phrase: %s", (s) => {
    expect(detectCrisis(s)).toBe(true);
  });

  test.each([
    "วันนี้เหนื่อยจังเลย",
    "เจ้านายดุ รู้สึกแย่มาก",
    "กังวลเรื่องงานมาก",
    "อยากไปเที่ยวทะเล",
    "คิดถึงเพื่อนเก่า",
  ])("does not flag ordinary distress: %s", (s) => {
    expect(detectCrisis(s)).toBe(false);
  });

  test("is case/whitespace insensitive to spacing within phrases", () => {
    expect(detectCrisis("  อยาก ฆ่า ตัว ตาย ")).toBe(true);
  });

  test("empty and undefined input is safe", () => {
    expect(detectCrisis("")).toBe(false);
    // @ts-expect-error - defensive runtime check for missing input
    expect(detectCrisis(undefined)).toBe(false);
  });
});
