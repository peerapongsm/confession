"use client";

import { useEffect, useReducer, useRef, useState, type SVGProps } from "react";
import { useRouter } from "next/navigation";
import { initialRitualState, ritualReducer, type ReleaseMethod } from "@/lib/ritual";
import { detectCrisis } from "@/lib/crisis";
import { pickConsolation } from "@/lib/consolations";
import CrisisBanner from "@/components/CrisisBanner";
import Footer1323 from "@/components/Footer1323";
import ReleaseCanvas from "@/components/ReleaseCanvas";

const CRISIS_DEBOUNCE_MS = 400;
const AFTERGLOW_SILENCE_MS = 2600;

// Hand-drawn line-art icons for the three release rituals. Deliberately
// quiet and small — the Thai label is the visible affordance, revealed on
// hover/focus, so the icon alone doesn't need to shout.
function FlameIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 21c-3.6 0-6-2.3-6-5.6 0-2.6 1.6-4 2.4-6.4.5-1.5.3-3 .3-3s2 1 2.6 3c.4-1.6-.2-3.6-.9-5 2.6 1 4.6 3.3 4.6 6.4 0 1-.3 1.8-.3 1.8.9-.5 1.5-1.5 1.7-2.4.9 1.4 1.6 3 1.6 5.1 0 3.3-2.4 6.1-6 6.1Z"
      />
    </svg>
  );
}

function KrathongIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" {...props}>
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M4 15.5c1.6 1.4 4.8 2.2 8 2.2s6.4-.8 8-2.2M4 15.5c0-1.8 3.6-3.2 8-3.2s8 1.4 8 3.2M4 15.5 3 18h18l-1-2.5"
      />
      <path strokeLinecap="round" d="M12 12.3V8.4" />
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 4.5c1 .9 1 2.2 0 3.1-1-.9-1-2.2 0-3.1Z"
      />
    </svg>
  );
}

function WindIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" {...props}>
      <path strokeLinecap="round" d="M3 9h11a2.5 2.5 0 1 0-2.3-3.5" />
      <path strokeLinecap="round" d="M3 13.5h14.5a2.5 2.5 0 1 1-2.3 3.5" />
      <path strokeLinecap="round" d="M3 18h8" />
    </svg>
  );
}

const RELEASE_METHODS: { method: ReleaseMethod; label: string; Icon: (props: SVGProps<SVGSVGElement>) => React.JSX.Element }[] = [
  { method: "burn", label: "เผา", Icon: FlameIcon },
  { method: "krathong", label: "ลอยกระทง", Icon: KrathongIcon },
  { method: "wind", label: "ปล่อยกับลม", Icon: WindIcon },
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
                {RELEASE_METHODS.map(({ method, label, Icon }) => (
                  <button
                    key={method}
                    type="button"
                    className="btn-ritual"
                    onClick={() => dispatch({ type: "RELEASE", method })}
                  >
                    <Icon className="btn-ritual-icon" aria-hidden="true" />
                    <span className="btn-ritual-label">{label}</span>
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
