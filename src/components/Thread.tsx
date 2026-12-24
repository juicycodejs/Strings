import { useEffect, useRef } from "react";
import { drawThread, fit, lessMotion, springy } from "../lib/thread.ts";

/** `tangle` runs from 1 (day one) to 0 (day thirty), and eases when it changes. */
export function Thread({ tangle, label }: { tangle: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const goal = useRef(tangle);
  goal.current = tangle;

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const css = getComputedStyle(document.documentElement);
    const still = lessMotion();
    let shown = still ? goal.current : Math.min(1, goal.current + 0.25);
    let frame = 0;
    const spring = springy(canvas);
    const tick = (time: number) => {
      shown = still ? goal.current : shown + (goal.current - shown) * 0.02;
      if (!still) spring.step();
      drawThread(ctx, { ...fit(canvas, ctx), tangle: shown, time: still ? 0 : time, colour: css.getPropertyValue("--thread"), pull: spring.pull });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      spring.stop();
    };
  }, []);

  return <canvas ref={ref} className="thread" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
