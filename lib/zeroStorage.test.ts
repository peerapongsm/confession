// Zero-storage invariant: the confession text must never touch network,
// localStorage, sessionStorage, cookies, IndexedDB, or otherwise survive a
// reload. This test statically scans every source file under app/ and
// components/ for references to storage/network APIs. It is the product's
// core promise, enforced as code rather than as a claim in the README.
//
// The Umami pageview snippet in app/layout.tsx is the one sanctioned
// exception (standard analytics, disclosed on /method) — it is a static
// <script src> tag, not a call to any of the banned APIs below, but its
// markup is stripped before scanning anyway so it can never accidentally
// trip this test or mask a real violation nearby.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const SCAN_DIRS = ["app", "components"];

// Patterns require actual code-usage syntax (a following `.`, `[`, or `(`),
// not just the bare word — the /method page legitimately *names* these APIs
// in its zero-storage disclosure prose without ever calling them.
const FORBIDDEN: Array<{ name: string; pattern: RegExp }> = [
  { name: "localStorage", pattern: /localStorage\s*[.[]/ },
  { name: "sessionStorage", pattern: /sessionStorage\s*[.[]/ },
  { name: "document.cookie", pattern: /document\.cookie/ },
  { name: "indexedDB", pattern: /indexedDB\s*[.[]/i },
  { name: "fetch()", pattern: /\bfetch\s*\(/ },
  { name: "XMLHttpRequest", pattern: /new\s+XMLHttpRequest\s*\(/ },
  { name: "navigator.sendBeacon", pattern: /sendBeacon\s*\(/ },
  { name: "WebSocket", pattern: /new\s+WebSocket\s*\(/ },
  { name: "service worker registration", pattern: /serviceWorker\s*\./ },
  { name: "cache storage", pattern: /\bcaches\s*\./ },
];

const UMAMI_SNIPPET_PATTERN = /<script[^>]*data-website-id[^>]*\/?>(?:<\/script>)?/g;

function collectSourceFiles(dir: string): string[] {
  let entries: string[];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }

  let files: string[] = [];
  for (const entry of entries) {
    const full = path.join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      files = files.concat(collectSourceFiles(full));
    } else if (/\.(ts|tsx)$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      files.push(full);
    }
  }
  return files;
}

const files = SCAN_DIRS.flatMap((dir) => collectSourceFiles(path.join(ROOT, dir)));

describe("zero-storage invariant (app/ and components/ touch no storage or network API)", () => {
  test("scan discovered at least the expected source files", () => {
    // Guards against a typo in SCAN_DIRS silently making this test vacuous.
    expect(files.length).toBeGreaterThan(0);
  });

  for (const file of files) {
    const relative = path.relative(ROOT, file);
    test(`${relative} references no storage/network API`, () => {
      const raw = readFileSync(file, "utf8");
      const content = raw.replace(UMAMI_SNIPPET_PATTERN, "");

      for (const { name, pattern } of FORBIDDEN) {
        expect(pattern.test(content), `${relative} references forbidden API: ${name}`).toBe(false);
      }
    });
  }
});
