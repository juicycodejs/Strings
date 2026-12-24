import { useEffect, useRef, useState } from "react";
import { Felt } from "../components/Felt.tsx";
import { useStep } from "../lib/nav.ts";

const IN = 4000;
const OUT = 6000;
const ROUNDS = 6;
const ease = (x: number) => 0.5 - Math.cos(Math.PI * x) / 2;

function Breathe({ onDone }: { onDone: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState({ inhale: true, round: 1 });
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const red = getComputedStyle(document.documentElement).getPropertyValue("--thread").trim();
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const began = performance.now();
    let frame = 0;
    let last = "";

    const tick = (now: number) => {
      const t = now - began;
      const round = Math.floor(t / (IN + OUT));
      if (round >= ROUNDS) {
        done.current();
        return;
      }
      const r = t % (IN + OUT);
      const inhale = r < IN;
      const key = `${inhale}${round}`;
      if (key !== last) {
        last = key;
        setPhase({ inhale, round: round + 1 });
      }
      const lift = inhale ? ease(r / IN) : 1 - ease((r - IN) / OUT);
      const w = c.clientWidth;
      const h = c.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      if (c.width !== Math.round(w * dpr)) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      // A plucked string: the shiver settles a little more with every round.
      const shiver = still ? 0 : 12 * (1 - t / ((IN + OUT) * ROUNDS)) ** 1.5;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const u = i / 120;
        const y = h - 24 - Math.sin(Math.PI * u) * lift * (h - 60) + Math.sin(Math.PI * 6 * u) * Math.sin(now / 45) * shiver * Math.sin(Math.PI * u);
        if (i) ctx.lineTo(u * w, y);
        else ctx.moveTo(0, y);
      }
      ctx.strokeStyle = red;
      ctx.lineWidth = 5;
      ctx.stroke();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <>
      <h1 aria-live="polite">{phase.inhale ? "Breathe in" : "And slowly out"}</h1>
      <canvas ref={canvas} className="breath" aria-hidden="true" />
      <p className="small">Breath {phase.round} of {ROUNDS}</p>
    </>
  );
}

const SENSES = [
  "Find five things you can see. Say them out loud if you can.",
  "Four things you can touch. Press your feet into the floor.",
  "Three things you can hear, near or far.",
  "Two things you can smell. Your sleeve counts.",
  "One thing you can taste. A sip of water works.",
];

export function Calm() {
  const [view, go] = useStep("start");
  const finish = () => go("done", { replace: true });

  if (view === "breathe") {
    return (
      <section className="column">
        <Breathe onDone={finish} />
        <button className="quiet" onClick={finish}>Stop here</button>
      </section>
    );
  }
  if (view.startsWith("sense-")) {
    const sense = Number(view.slice(6));
    return (
      <section className="column">
        <h1 aria-live="polite">{SENSES[sense]}</h1>
        <button onClick={() => (sense < 4 ? go(`sense-${sense + 1}`) : finish())}>{sense < 4 ? "Next" : "Finish"}</button>
      </section>
    );
  }
  if (view === "done") {
    return (
      <section className="column">
        <h1>That's a bit more slack.</h1>
        <Felt tool="calm" />
        <button className="plain" onClick={() => go("start")}>Go again</button>
      </section>
    );
  }
  return (
    <section className="column">
      <h1>Let's bring it down a notch.</h1>
      <ul className="needs">
        <li><button onClick={() => go("breathe")}><b>Breathe with the string</b><span>One minute. In as it rises, out as it falls.</span></button></li>
        <li><button onClick={() => go("sense-0")}><b>Come back to the room</b><span>Five quick prompts, for when your head is racing.</span></button></li>
      </ul>
      <p className="small">If breathing slowly makes you dizzy or more anxious, stop and try the second one.</p>
    </section>
  );
}
