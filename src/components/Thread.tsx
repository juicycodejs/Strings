import { useEffect, useRef } from "react";
import { drawThread, fit, lessMotion, loosening, springy } from "../lib/thread.ts";
import { cx } from "../lib/cx.ts";

const HEIGHTS = {
  tall: "h-[clamp(190px,30vh,300px)] short:h-37.5",
  /** Tall, but makes room for what's around it on a phone held sideways. */
  yielding: "h-[clamp(190px,30vh,300px)] short:h-17.5",
  low: "h-[clamp(110px,18vh,180px)] short:h-17.5",
};

/** `tangle` runs from 1 (day one) to 0 (day thirty), and eases when it changes. */
export function Thread({ tangle, label, height = "tall", className }: { tangle: number; label: string; height?: keyof typeof HEIGHTS; className?: string }) {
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
    const loosen = loosening(shown);
    const tick = (time: number) => {
      shown = still ? goal.current : shown + (goal.current - shown) * 0.02;
      if (!still) spring.step();
      drawThread(ctx, { ...fit(canvas, ctx), tangle: shown, loops: still ? undefined : loosen(shown), time: still ? 0 : time, colour: css.getPropertyValue("--thread"), pull: spring.pull });
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      spring.stop();
    };
  }, []);

  return (
    <canvas
      ref={ref}
      className={cx("w-full cursor-grab touch-pan-y active:cursor-grabbing", HEIGHTS[height], className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
}
