// Curated consolation lines shown once, after a release, in the afterglow
// screen. Tone: listening, not instructing. No toxic positivity ("just think
// positive", "everything happens for a reason"), no commands, no analysis of
// what was written — the app never reads the confession, only the fact that
// something was released.

export const CONSOLATIONS: readonly string[] = [
  "ปล่อยแล้ว... เบาขึ้นไหม",
  "สิ่งที่พูดไปเมื่อกี้ ไม่มีที่ไหนเก็บไว้อีกแล้ว",
  "ไม่เป็นไรที่จะรู้สึกแบบนั้น",
  "บางเรื่องก็แค่อยากมีที่ให้พูด ไม่ต้องมีคำตอบ",
  "ขอบคุณที่ยอมพูดออกมา",
  "มันหนักจริงๆ ใช่ไหม",
  "ตอนนี้ไม่มีใครรู้เรื่องนี้นอกจากคุณคนเดียว",
  "หายใจเข้าลึกๆ อีกสักครั้งก็ได้",
  "ความรู้สึกแบบนี้ก็มีเหตุผลของมันเสมอ",
  "ไม่ต้องรีบดีขึ้นตอนนี้ก็ได้",
  "แค่ปล่อยออกมาได้ ก็ถือว่าเก่งมากแล้ว",
  "เรื่องนี้จบแล้ว อย่างน้อยก็ตรงนี้",
  "คุณไม่ได้แปลกที่รู้สึกแบบนี้",
  "พักตรงนี้สักครู่ก่อนก็ได้ ไม่มีใครเร่ง",
  "สิ่งที่ปล่อยไป กลายเป็นอากาศไปแล้ว",
];

/**
 * Picks a random consolation line, avoiding an immediate repeat of the
 * previously shown line (pass null/undefined if there was none yet).
 */
export function pickConsolation(previous: string | null | undefined): string {
  const pool =
    previous != null && CONSOLATIONS.length > 1
      ? CONSOLATIONS.filter((line) => line !== previous)
      : CONSOLATIONS;
  const index = Math.floor(Math.random() * pool.length);
  return pool[index];
}
