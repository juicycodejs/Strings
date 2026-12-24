import { useEffect, useRef } from "react";

const POINTS = 480;
const bump = (u: number) => Math.sin(Math.PI * u) ** 2;

/**
 * One unbroken thread across the screen. `tangle` runs from 1 (day one) to 0
 * (day thirty). Drag it and it pulls, then springs back.
 */
export function Thread({ tangle, label }: { tangle: number; label: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const last = useRef<number | null>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const css = getComputedStyle(document.documentElement);
    const red = css.getPropertyValue("--thread").trim();
    const cloth = css.getPropertyValue("--denim").trim();
    let w = 0;
    let h = 0;
    let frame = 0;
    let shown = still ? tangle : (last.current ?? Math.min(1, tangle + 0.25));
    const pull = { x: 0, y: 0, tx: 0, ty: 0, at: 0.5, vx: 0, vy: 0 };
    let from: { x: number; y: number } | null = null;

    const point = (u: number, time: number): [number, number] => {
      const e = bump(u) * shown;
      const a = u * Math.PI * 2;
      const drift = still ? 0 : Math.sin(time / 2600 + u * 5) * 3;
      const near = Math.exp(-(((u - pull.at) / 0.09) ** 2));
      const reach = Math.min(w * 0.24, h * 0.55);
      // Loops of changing size, drawn towards the middle so they overlap.
      const squeeze = e * 0.4 * (0.5 - u) * w;
      const turn = a * 8;
      return [
        u * (w + 40) - 20 + squeeze + e * reach * (0.72 + 0.28 * Math.sin(a * 1.7)) * Math.sin(turn),
        h / 2 + Math.sin(a * 0.5) * 16 * (1 - shown) - e * h * (0.33 + 0.12 * Math.sin(a * 3 + 1)) * Math.cos(turn + 0.45 * Math.sin(a * 2)) + drift + near * pull.y,
      ].map((v, i) => (i ? v : v + near * pull.x)) as [number, number];
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, w, h);
      ctx.lineJoin = "round";
      const pts = Array.from({ length: POINTS + 1 }, (_, i) => point(i / POINTS, time));
      const step = 6;
      // Drawn in short runs, each with a cloth-coloured edge, so later runs
      // pass visibly over earlier ones and the crossings read as a knot.
      for (let i = 0; i < POINTS; i += step) {
        const run = pts.slice(i, i + step + 1);
        const path = new Path2D();
        run.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)));
        ctx.lineCap = "butt";
        ctx.strokeStyle = cloth;
        ctx.lineWidth = 13;
        // Tight curls near the ends would be cut in two by the edge.
        if (bump(i / POINTS) > 0.4) ctx.stroke(path);
        ctx.lineCap = "round";
        ctx.strokeStyle = red;
        ctx.lineWidth = 5;
        const back = pts.slice(Math.max(0, i - 1), i + step + 1);
        const top = new Path2D();
        back.forEach(([x, y], k) => (k ? top.lineTo(x, y) : top.moveTo(x, y)));
        ctx.stroke(top);
      }
    };

    const tick = (time: number) => {
      shown += (tangle - shown) * 0.02;
      last.current = shown;
      pull.vx = (pull.vx + (pull.tx - pull.x) * 0.12) * 0.82;
      pull.vy = (pull.vy + (pull.ty - pull.y) * 0.12) * 0.82;
      pull.x += pull.vx;
      pull.y += pull.vy;
      draw(time);
      frame = requestAnimationFrame(tick);
    };

    const size = () => {
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (still) draw(0);
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    size();

    const down = (e: PointerEvent) => {
      from = { x: e.offsetX, y: e.offsetY };
      pull.at = e.offsetX / w;
      canvas.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!from) return;
      pull.tx = e.offsetX - from.x;
      pull.ty = Math.max(-h / 2, Math.min(h / 2, e.offsetY - from.y));
    };
    const up = () => {
      from = null;
      pull.tx = pull.ty = 0;
    };
    if (!still) {
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      frame = requestAnimationFrame(tick);
    }
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", up);
    };
  }, [tangle]);

  return <canvas ref={ref} className="thread" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} />;
}
