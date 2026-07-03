import { describe, expect, test } from "vitest";
import {
  initialRitualState,
  ritualReducer,
  type RitualState,
} from "@/lib/ritual";

describe("ritualReducer state machine (idle -> typing -> releasing -> afterglow -> idle)", () => {
  test("starts idle with empty text and no method", () => {
    expect(initialRitualState).toEqual({ phase: "idle", text: "", method: null });
  });

  test("typing non-empty text moves idle -> typing", () => {
    const next = ritualReducer(initialRitualState, { type: "TEXT_CHANGED", text: "สวัสดี" });
    expect(next.phase).toBe("typing");
    expect(next.text).toBe("สวัสดี");
  });

  test("clearing text moves typing -> idle", () => {
    const typing: RitualState = { phase: "typing", text: "สวัสดี", method: null };
    const next = ritualReducer(typing, { type: "TEXT_CHANGED", text: "" });
    expect(next.phase).toBe("idle");
    expect(next.text).toBe("");
  });

  test("RELEASE from typing with non-empty text moves to releasing and records method", () => {
    const typing: RitualState = { phase: "typing", text: "เรื่องที่อยากปล่อย", method: null };
    const next = ritualReducer(typing, { type: "RELEASE", method: "burn" });
    expect(next.phase).toBe("releasing");
    expect(next.method).toBe("burn");
    expect(next.text).toBe("เรื่องที่อยากปล่อย");
  });

  test("RELEASE is ignored from idle (empty text)", () => {
    const next = ritualReducer(initialRitualState, { type: "RELEASE", method: "wind" });
    expect(next).toEqual(initialRitualState);
  });

  test("RELEASE is ignored when text is only whitespace", () => {
    const typing: RitualState = { phase: "typing", text: "   ", method: null };
    const next = ritualReducer(typing, { type: "RELEASE", method: "krathong" });
    expect(next).toEqual(typing);
  });

  test("RELEASE_COMPLETE moves releasing -> afterglow", () => {
    const releasing: RitualState = { phase: "releasing", text: "x", method: "wind" };
    const next = ritualReducer(releasing, { type: "RELEASE_COMPLETE" });
    expect(next.phase).toBe("afterglow");
  });

  test("RELEASE_COMPLETE is ignored outside releasing", () => {
    const next = ritualReducer(initialRitualState, { type: "RELEASE_COMPLETE" });
    expect(next).toEqual(initialRitualState);
  });

  test("RESET moves afterglow -> idle and clears text/method", () => {
    const afterglow: RitualState = { phase: "afterglow", text: "x", method: "burn" };
    const next = ritualReducer(afterglow, { type: "RESET" });
    expect(next).toEqual({ phase: "idle", text: "", method: null });
  });

  test("RESET is ignored outside afterglow", () => {
    const typing: RitualState = { phase: "typing", text: "x", method: null };
    const next = ritualReducer(typing, { type: "RESET" });
    expect(next).toEqual(typing);
  });

  test("TEXT_CHANGED is ignored while releasing or afterglow (typing locked during ritual)", () => {
    const releasing: RitualState = { phase: "releasing", text: "x", method: "burn" };
    expect(ritualReducer(releasing, { type: "TEXT_CHANGED", text: "y" })).toEqual(releasing);

    const afterglow: RitualState = { phase: "afterglow", text: "x", method: "burn" };
    expect(ritualReducer(afterglow, { type: "TEXT_CHANGED", text: "y" })).toEqual(afterglow);
  });

  test("full lifecycle: idle -> typing -> releasing -> afterglow -> idle", () => {
    let state = initialRitualState;
    state = ritualReducer(state, { type: "TEXT_CHANGED", text: "บางเรื่องอยากปล่อยไป" });
    expect(state.phase).toBe("typing");

    state = ritualReducer(state, { type: "RELEASE", method: "krathong" });
    expect(state.phase).toBe("releasing");
    expect(state.method).toBe("krathong");

    state = ritualReducer(state, { type: "RELEASE_COMPLETE" });
    expect(state.phase).toBe("afterglow");

    state = ritualReducer(state, { type: "RESET" });
    expect(state).toEqual(initialRitualState);
  });
});
