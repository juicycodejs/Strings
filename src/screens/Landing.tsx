import { useEffect, useRef, useState, type MouseEvent } from "react";
import { slotAt, type Slot } from "../lib/personal.ts";
import { setSky, skyFor } from "../lib/sky.ts";
import { useStore } from "../lib/store.ts";
import { drawThread, fit, lessMotion, springy } from "../lib/thread.ts";

interface Scene { sky: Slot; tangle: number; title: string; body: string }

/** Night to morning. The thread comes loose as the sky gets lighter. */
const SCENES: Scene[] = [
  { sky: "night", tangle: 1, title: "It feels like one big knot.", body: "Strings is for the first weeks after a breakup." },
  { sky: "night", tangle: 0.82, title: "For when you're about to text them", body: "Type it here instead. Then wait ten minutes." },
  { sky: "night", tangle: 0.6, title: "For the nights that go on and on", body: "Put the thought down here. It'll keep until morning." },
  { sky: "evening", tangle: 0.36, title: "For when you need your people", body: "A message to someone who loves you, already written." },
  { sky: "evening", tangle: 0.1, title: "One small thing a day", body: "Thirty days. No streaks to lose, no way to fall behind." },
  { sky: "morning", tangle: 0, title: "It comes loose a little at a time.", body: "Tell us what you need, and we'll put that first." },
];
const LAST = SCENES.length - 1;

function Vignette({ i }: { i: number }) {
  if (i === 1) {
    return (
      <div className="vignette">
        <p className="bubble mine typing">{"I miss you".split("").map((c, k) => <span key={k} style={{ animationDelay: `${0.5 + k * 0.11}s, ${2.6 + k * 0.08}s` }}>{c === " " ? "\u00a0" : c}</span>)}</p>
        <p className="wait">10:00</p>
      </div>
    );
  }
  if (i === 2) return <div className="vignette"><p className="slip">What if it was my fault?</p></div>;
  if (i === 3) {
    return (
      <div className="vignette talk">
        <p className="bubble mine">Rough night. Can you talk?</p>
        <p className="bubble theirs">Always. Calling you now.</p>
      </div>
    );
  }
  return null;
}

export function Landing() {
  const { profile } = useStore();
  const [at, setAt] = useState(0);
  const story = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const c = canvas.current!;
    const ctx = c.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const still = lessMotion();
    const spring = springy(c);
    let shown = 1;
    let lift = 0;
    let beads = 0;
    let frame = 0;
    let scene = -1;
    const tick = (time: number) => {
      const el = story.current!;
      const p = Math.min(LAST, Math.max(0, (scrollY - el.offsetTop) / innerHeight));
      const i = Math.round(p);
      if (i !== scene) {
        scene = i;
        setAt(i);
        // Never finish on a bright screen in the middle of the night.
        setSky(SCENES[i]!.sky === "morning" ? (slotAt() === "night" ? "evening" : skyFor("morning")) : SCENES[i]!.sky);
      }
      const a = SCENES[Math.floor(p)]!;
      const b = SCENES[Math.min(LAST, Math.floor(p) + 1)]!;
      const goal = a.tangle + (b.tangle - a.tangle) * (p % 1);
      const ease = still ? 1 : 0.06;
      shown += (goal - shown) * ease;
      // On the night scene the thread breathes, in for four and out for six.
      const s = (time / 1000) % 10;
      const breath = s < 4 ? 0.5 - Math.cos((Math.PI * s) / 4) / 2 : 0.5 + Math.cos((Math.PI * (s - 4)) / 6) / 2;
      lift += ((i === 2 && !still ? breath : 0) - lift) * 0.05;
      const want = i >= 4 ? 30 : 0;
      beads = still ? want : want > beads ? Math.min(want, beads + 0.22) : Math.max(want, beads - 0.8);
      spring.step();
      const { w, h } = fit(c, ctx);
      drawThread(ctx, {
        w, h, tangle: shown, time: still ? 0 : time, lift, beads, mid: 0.56, room: h * 0.8, pull: spring.pull,
        colour: css.getPropertyValue("--thread"), beadColour: css.getPropertyValue("--weft"),
      });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      spring.stop();
      setSky(skyFor());
    };
  }, []);

  const next = () => {
    if (at < LAST) scrollTo({ top: story.current!.offsetTop + (at + 1) * innerHeight, behavior: lessMotion() ? "auto" : "smooth" });
  };
  // A tap moves on. A drag plays with the thread, and links stay links.
  const pressed = useRef({ x: 0, y: 0 });
  const tap = (e: MouseEvent) => {
    if ((e.target as Element).closest("a, button")) return;
    if (Math.hypot(e.clientX - pressed.current.x, e.clientY - pressed.current.y) < 8) next();
  };

  return (
    <section ref={story} className="story" style={{ height: `${SCENES.length * 100}vh` }}>
      <div className="stage" onPointerDown={(e) => { pressed.current = { x: e.clientX, y: e.clientY }; }} onClick={tap}>
        <div className="stars" aria-hidden="true">
          {Array.from({ length: 36 }, (_, k) => <i key={k} style={{ left: `${(k * 61.8) % 100}%`, top: `${(k * 38.2 + k * k) % 78}%`, animationDelay: `${(k % 9) * 0.6}s` }} />)}
        </div>
        <div className="scene-art" data-quiet={at >= 1 && at <= 3}>
          <canvas ref={canvas} aria-hidden="true" />
          <div aria-hidden="true" key={at}><Vignette i={at} /></div>
        </div>
        <div className="scene-words">
          {SCENES.map((s, i) => {
            const Title = i === 0 ? "h1" : "h2";
            return (
              <div key={s.title} className={i === at ? "words on" : "words"} inert={i === LAST && at !== LAST}>
                <Title>{s.title}</Title>
                <p>{s.body}</p>
                {i === LAST && (
                  <>
                    <a className="button big" href={profile ? "#home" : "#survey"}>{profile ? "Open Strings" : "Take the survey"}</a>
                    <p className="small">
                      {profile ? <a href="#survey">Take the survey again</a> : "Five quick questions. Skip any you like."}
                    </p>
                    <p className="small fine">For adults. Strings isn't therapy or an emergency service. What you write stays in this browser, except your survey answers and anything you say to the AI.</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div className="onward" inert={at === LAST} data-gone={at === LAST}>
          <div className="dots" aria-hidden="true">{SCENES.map((s, i) => <i key={s.title} className={i <= at ? "lit" : ""} />)}</div>
          <button className="quiet" onClick={next}>Keep going</button>
          <a className="small" href={profile ? "#home" : "#survey"}>{profile ? "Open Strings" : "Skip to the survey"}</a>
        </div>
      </div>
    </section>
  );
}
