"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { initialRitualState, ritualReducer, type ReleaseMethod } from "@/lib/ritual";
import { detectCrisis } from "@/lib/crisis";
import { pickConsolation } from "@/lib/consolations";
import CrisisBanner from "@/components/CrisisBanner";
import Footer1323 from "@/components/Footer1323";
import ReleaseCanvas from "@/components/ReleaseCanvas";

const CRISIS_DEBOUNCE_MS = 400;
const AFTERGLOW_SILENCE_MS = 2600;

const RELEASE_METHODS: { method: ReleaseMethod; label: string }[] = [
  { method: "burn", label: "เผา" },
  { method: "krathong", label: "ลอยกระทง" },
  { method: "wind", label: "ปล่อยกับลม" },
];

export default function Home() {
  const router = useRouter();
  const [state, dispatch] = useReducer(ritualReducer, initialRitualState);
  const [crisisVisible, setCrisisVisible] = useState(false);
  const [crisisDismissed, setCrisisDismissed] = useState(false);
  const [showConsolation, setShowConsolation] = useState(false);
  const [consolation, setConsolation] = useState("");
  const lastConsolationRef = useRef<string | null>(null);
  const wasCrisisRef = useRef(false);

  // Local, debounced crisis check as the user types. detectCrisis runs
  // entirely in memory against state.text — nothing is sent anywhere.
  useEffect(() => {
    if (state.phase !== "typing" && state.phase !== "idle") return;
    const timer = window.setTimeout(() => {
      const hit = detectCrisis(state.text);
      setCrisisVisible(hit);
      // Only re-open a dismissed banner on a fresh hit (false -> true), so
      // dismissing it while the same phrase is still on screen sticks.
      if (hit && !wasCrisisRef.current) setCrisisDismissed(false);
      wasCrisisRef.current = hit;
    }, CRISIS_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [state.text, state.phase]);

  // Afterglow: a few seconds of pure emptiness before the consolation line
  // and "type again" button appear.
  useEffect(() => {
    if (state.phase !== "afterglow") {
      setShowConsolation(false);
      return;
    }
    const timer = window.setTimeout(() => {
      const line = pickConsolation(lastConsolationRef.current);
      lastConsolationRef.current = line;
      setConsolation(line);
      setShowConsolation(true);
    }, AFTERGLOW_SILENCE_MS);
    return () => window.clearTimeout(timer);
  }, [state.phase]);

  const showBanner =
    crisisVisible && !crisisDismissed && (state.phase === "idle" || state.phase === "typing");

  return (
    <main className="app-shell">
      <nav className="top-nav">
        <button type="button" className="btn btn-ghost" onClick={() => router.push("/method/")}>
          เกี่ยวกับที่นี่
        </button>
      </nav>

      <div className="stage">
        {(state.phase === "idle" || state.phase === "typing") && (
          <>
            <h1 className="title">สารภาพกับความว่างเปล่า</h1>
            <p className="subtitle">พิมพ์ ปล่อย แล้วมันจะหายไปจริงๆ ไม่มีการเก็บไว้ที่ไหนเลย</p>
            <textarea
              className="confession-textarea"
              placeholder="พิมพ์สิ่งที่อยากปล่อยไป..."
              value={state.text}
              maxLength={500}
              autoFocus
              onChange={(e) => dispatch({ type: "TEXT_CHANGED", text: e.target.value })}
            />
            {state.phase === "typing" && state.text.trim().length > 0 && (
              <div className="release-methods">
                {RELEASE_METHODS.map(({ method, label }) => (
                  <button
                    key={method}
                    type="button"
                    className="btn btn-primary"
                    onClick={() => dispatch({ type: "RELEASE", method })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        {state.phase === "releasing" && state.method && (
          <ReleaseCanvas
            text={state.text}
            method={state.method}
            onComplete={() => dispatch({ type: "RELEASE_COMPLETE" })}
          />
        )}

        {state.phase === "afterglow" && (
          <div className="afterglow">
            {showConsolation && (
              <>
                <p className="afterglow-line">{consolation}</p>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => dispatch({ type: "RESET" })}
                >
                  พิมพ์อีกครั้ง
                </button>
              </>
            )}
          </div>
        )}
      </div>

      <CrisisBanner visible={showBanner} onDismiss={() => setCrisisDismissed(true)} />
      <Footer1323 />
    </main>
  );
}
