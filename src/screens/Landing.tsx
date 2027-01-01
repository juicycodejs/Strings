import { Fragment, useEffect, useRef, useState, type MouseEvent } from "react";
import { Stars } from "../components/Stars.tsx";
import { Button, ButtonLink, Row } from "../components/ui.tsx";
import { useStatus } from "../community/live.ts";
import { cx } from "../lib/cx.ts";
import { here } from "../lib/native.ts";
import { slotAt, type Slot } from "../lib/personal.ts";
import { setSky, skyFor } from "../lib/sky.ts";
import { useStore } from "../lib/store.ts";
import { drawThread, fit, lessMotion, loosening, springy } from "../lib/thread.ts";
import { clock } from "./Home.tsx";

interface Scene { sky: Slot; tangle: number; title: string; body: string }

/** Night to morning. The thread comes loose as the sky gets lighter. */
const SCENES: Scene[] = [
  { sky: "night", tangle: 1, title: "It feels like one big knot.", body: "Strings is for the first weeks after a breakup." },
  { sky: "night", tangle: 0.82, title: "For when you’re about to text them", body: "Type it here instead. Then wait ten minutes." },
  { sky: "night", tangle: 0.6, title: "For the nights that go on and on", body: "Put the thought down here. It’ll keep until morning." },
  { sky: "evening", tangle: 0.36, title: "For when you need your people", body: "A message to someone who loves you, already written." },
  { sky: "evening", tangle: 0.1, title: "One small thing a day", body: "Thirty days. No streaks to lose, no way to fall behind." },
  { sky: "morning", tangle: 0, title: "It comes loose a little at a time.", body: "Tell us what you need, and we’ll put that first." },
];
const LAST = SCENES.length - 1;

const BUBBLE = "rounded-[1.375rem] px-5 py-3 text-lg shadow-float short:px-3.5 short:py-1.5 short:text-sm";
const MINE = `${BUBBLE} rounded-br-md bg-raw text-weft`;
const THEIRS = `${BUBBLE} rounded-bl-md bg-weft text-raw`;

const FADED_IN = 4600;
const RUN = 6500;

/**
 * Ten minutes going by in a few seconds. It ticks like a real clock at first,
 * hurries through the middle, and slows again to land on 00:00.
 */
function Countdown() {
  const [left, setLeft] = useState(600);
  useEffect(() => {
    if (lessMotion()) return;
    const from = performance.now() + FADED_IN;
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, Math.max(0, (now - from) / RUN));
      const gone = p < 0.5 ? 4 * p ** 3 : 1 - 4 * (1 - p) ** 3;
      setLeft(Math.round(600 * (1 - gone)));
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <p data-testid="countdown" className="col-start-1 row-start-1 animate-[arrive_1.4s_4s_both] self-center text-[clamp(3.5rem,11vw,6.5rem)] leading-none tabular-nums short:text-[3.25rem]">
      {clock(left * 1000).padStart(5, "0")}
    </p>
  );
}

/** The little moment that plays over the thread in the middle scenes. */
function Vignette({ i }: { i: number }) {
  if (i === 1) {
    return (
      <>
        <p className={`${MINE} col-start-1 row-start-1 animate-[away_.6s_4s_both] self-center`}>
          {"I miss you".split("").map((c, k) => (
            <span key={k} className="inline-block animate-type opacity-0" style={{ animationDelay: `${0.5 + k * 0.11}s, ${2.6 + k * 0.08}s` }}>{c === " " ? "\u00a0" : c}</span>
          ))}
        </p>
        <Countdown />
      </>
    );
  }
  if (i === 2) return <p className={`${BUBBLE} animate-[settle-down_4.5s_cubic-bezier(.3,.1,.3,1)_both] bg-raw text-weft`}>What if it was my fault?</p>;
  if (i === 3) {
    return (
      <>
        <p className={`${MINE} animate-[arrive_.7s_.5s_both] justify-self-end`}>Rough night. Can you talk?</p>
        <p className={`${THEIRS} animate-[arrive_.7s_1.9s_both] justify-self-start`}>Always. Calling you now.</p>
      </>
    );
  }
  return null;
}

export function Landing() {
  const { profile } = useStore();
  const volunteers = useStatus();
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
    const loosen = loosening(shown);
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
        w, h, tangle: shown, loops: still ? undefined : loosen(shown), time: still ? 0 : time, lift, beads, mid: 0.56, room: h * 0.8, pull: spring.pull,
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
    <section ref={story} className="relative" style={{ height: `${SCENES.length * 100}vh` }}>
      <div
        className="sticky top-0 grid h-svh cursor-pointer grid-rows-[minmax(0,1fr)_auto] overflow-hidden px-gut pt-6 pb-[clamp(1.25rem,5vh,3.5rem)] short:px-6 short:pt-5 short:pb-3"
        onPointerDown={(e) => { pressed.current = { x: e.clientX, y: e.clientY }; }}
        onClick={tap}
      >
        <Stars className="top-[9vh] h-[37vh]" />
        <div data-testid="scene-art" className="relative -mx-gut short:-mx-6">
          {/* The thread steps back while something is being said over it. */}
          <canvas ref={canvas} className={cx("absolute inset-0 size-full touch-pan-y transition-opacity duration-1200", at >= 1 && at <= 3 ? "opacity-42" : "opacity-100")} aria-hidden="true" />
          <div key={at} className="pointer-events-none absolute inset-0 grid place-content-center justify-items-center gap-3" aria-hidden="true"><Vignette i={at} /></div>
        </div>
        <div className="grid text-center">
          {SCENES.map((s, i) => {
            const Title = i === 0 ? "h1" : "h2";
            return (
              <div
                key={s.title}
                data-scene
                data-on={i === at || undefined}
                className="pointer-events-none col-start-1 row-start-1 grid translate-y-4.5 content-start justify-items-center gap-3.5 opacity-0 transition-[opacity,translate] duration-350 data-on:pointer-events-auto data-on:translate-y-0 data-on:opacity-100 data-on:delay-300 data-on:duration-900 data-on:ease-settle short:gap-1.5"
                inert={i === LAST && at !== LAST}
              >
                <Title className="max-w-[17ch] text-[clamp(2rem,5.4vw,3.75rem)] short:max-w-none short:text-[1.625rem]">{s.title}</Title>
                <p className="max-w-[34ch] text-[clamp(1.1875rem,2vw,1.4375rem)] text-soft short:max-w-none short:text-[1.0625rem]">{s.body}</p>
                {i === LAST && (
                  <>
                    <div className="grid justify-items-center gap-4.5 short:flex short:items-center short:gap-5">
                      <ButtonLink size="big" className="animate-glow" href="#survey">Take the survey</ButtonLink>
                      {profile && <ButtonLink look="quiet" href="#home">Open Strings</ButtonLink>}
                    </div>
                    {!profile && <p className="text-sm text-soft">Six quick questions. Used Strings before? <a href="#backup">Bring your words back</a></p>}
                    <p className="max-w-[56ch] text-xs text-soft [@media(max-height:640px)]:hidden">For adults. Strings isn’t therapy or an emergency service. What you write stays {here()}, except your survey answers and anything you say to the AI{volunteers && " or a volunteer"}.</p>
                  </>
                )}
              </div>
            );
          })}
        </div>
        <div
          className={cx("absolute inset-x-gut bottom-[clamp(1rem,4vh,2.5rem)] flex flex-wrap items-center justify-center gap-x-6 transition-opacity duration-500 short:inset-x-6 short:bottom-2", profile ? "gap-y-4" : "gap-y-2", at === LAST && "opacity-0")}
          inert={at === LAST}
        >
          <div className={cx("flex items-center justify-center", profile && "max-sm:basis-full short:basis-auto")} aria-hidden="true">
            {SCENES.map((s, i) => (
              <Fragment key={s.title}>
                {i > 0 && <i className="mx-px w-3.5 border-t-[1.5px] border-edge" />}
                <i className={cx("size-[9px] rounded-full border-[1.5px] transition-[background-color,border-color] duration-600", i <= at ? "border-thread bg-thread" : "border-edge")} />
              </Fragment>
            ))}
          </div>
          {/* Everyone sees this page every time, so someone who's set up can go in from its first scene. */}
          <Row className="justify-center">
            {profile && <ButtonLink data-testid="enter" href="#home">Open Strings</ButtonLink>}
            <Button look="quiet" onClick={next}>Keep going</Button>
          </Row>
          {!profile && <a data-tap className="inline-flex min-h-11 items-center text-sm text-soft" href="#survey">Skip to the survey</a>}
        </div>
      </div>
    </section>
  );
}
