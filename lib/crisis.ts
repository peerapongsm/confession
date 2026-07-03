// Keyword floor for crisis detection. Static (no AI), runs fully local — the
// confession text never leaves the device, so this is the only safety layer
// available (the other is the always-visible 1323 footer).
// Ported from project-5-debt-companion/lib/crisis.ts, itself ported from
// project-3-cbt-thought-record/lib/crisis.ts. Not clinical triage.
const CRISIS_PATTERNS = [
  'ฆ่าตัวตาย',
  'อยากตาย',
  'ไม่อยากมีชีวิต',
  'ไม่อยากอยู่',
  'ทำร้ายตัวเอง',
  'จบชีวิต',
  'ไม่อยากตื่น',
  'จบทุกอย่าง',
  'ตายไปซะ',
  'อยากหายไป',
  'ไม่ไหวอยากตาย',
];

export function detectCrisis(text: string): boolean {
  const t = (text ?? '').replace(/\s+/g, '');
  return CRISIS_PATTERNS.some((p) => t.includes(p.replace(/\s+/g, '')));
}
