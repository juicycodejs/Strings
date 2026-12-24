const POINTS = 480;
const bump = (u: number) => Math.sin(Math.PI * u) ** 2;

export interface Pull { x: number; y: number; at: number }
export interface Look {
  w: number;
  h: number;
  /** 1 is all knots, 0 is a slack line. */
  tangle: number;
  time: number;
  colour: string;
  /** Height of the middle of the thread, as a share of h. */
  mid?: number;
  /** Height the knot may fill, in pixels. */
  room?: number;
  pull?: Pull;
  /** 0 to 1: how far the whole thread has risen, for breathing. */
  lift?: number;
  /** How many of thirty beads are showing. May be a fraction. */
  beads?: number;
  beadColour?: string;
}

function soften(pts: [number, number][], reach = 6): [number, number][] {
  return pts.map((p, i) => {
    const r = Math.min(reach, i, pts.length - 1 - i);
    if (r === 0) return p;
    let x = 0;
    let y = 0;
    for (let k = i - r; k <= i + r; k++) {
      x += pts[k]![0];
      y += pts[k]![1];
    }
    return [x / (2 * r + 1), y / (2 * r + 1)];
  });
}

/** Draws one unbroken thread. Works over any background. */
export function drawThread(ctx: CanvasRenderingContext2D, o: Look): void {
  const { w, h, tangle, time, pull } = o;
  const room = o.room ?? h;
  const mid = h * (o.mid ?? 0.5);
  const point = (u: number): [number, number] => {
    const e = bump(u) * tangle;
    const a = u * Math.PI * 2;
    const drift = Math.sin(time / 2600 + u * 5) * 3;
    const near = pull ? Math.exp(-(((u - pull.at) / 0.09) ** 2)) : 0;
    const reach = Math.min(w * 0.24, room * 0.55);
    // Loops of changing size, drawn towards the middle so they overlap.
    const squeeze = e * 0.4 * (0.5 - u) * w;
    const turn = a * 8;
    const x = u * (w + 40) - 20 + squeeze + e * reach * (0.72 + 0.28 * Math.sin(a * 1.7)) * Math.sin(turn);
    const y = mid + Math.sin(a * 0.5 + time / 5200) * 14 * (1 - tangle)
      - e * room * (0.33 + 0.12 * Math.sin(a * 3 + 1)) * Math.cos(turn + 0.45 * Math.sin(a * 2))
      - Math.sin(Math.PI * u) * (o.lift ?? 0) * room * 0.3 + drift;
    return [x + near * (pull?.x ?? 0), y + near * (pull?.y ?? 0)];
  };

  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  // Rounds off the sharp points a loop makes just as it comes undone.
  const pts = soften(soften(Array.from({ length: POINTS + 1 }, (_, i) => point(i / POINTS))));
  const step = 6;
  const line = (from: number, to: number) => {
    const p = new Path2D();
    for (let i = Math.max(0, from); i <= Math.min(POINTS, to); i++) i === Math.max(0, from) ? p.moveTo(...pts[i]!) : p.lineTo(...pts[i]!);
    return p;
  };
  // Drawn in short runs. Each first clears a thin gap, so later runs pass
  // visibly over earlier ones and the crossings read as a knot.
  for (let i = 0; i < POINTS; i += step) {
    // Tight curls near the ends would be cut in two by the gap.
    if (bump(i / POINTS) > 0.4 && tangle > 0.02) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "butt";
      ctx.lineWidth = 12;
      ctx.stroke(line(i, i + step));
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = o.colour;
    ctx.lineWidth = 4;
    ctx.stroke(line(i - 1, i + step));
  }

  if (o.beads) {
    const r = Math.max(3, Math.min(8, w / 130));
    for (let b = 0; b < Math.min(30, o.beads); b++) {
      const grow = Math.min(1, o.beads - b);
      const [x, y] = point(0.08 + (b / 29) * 0.84);
      ctx.beginPath();
      ctx.arc(x, y, r * (0.4 + 0.6 * grow), 0, Math.PI * 2);
      ctx.globalAlpha = grow;
      ctx.fillStyle = o.beadColour ?? o.colour;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

export const lessMotion = (): boolean => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Matches the canvas to its box and the screen's pixels. */
export function fit(canvas: HTMLCanvasElement, ctx: CanvasRenderingContext2D): { w: number; h: number } {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const dpr = Math.min(devicePixelRatio || 1, 2);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { w, h };
}

/** Dragging pulls the thread, and it springs back when let go. */
export function springy(canvas: HTMLCanvasElement): { pull: Pull; step: () => void; stop: () => void } {
  const pull: Pull = { x: 0, y: 0, at: 0.5 };
  const v = { x: 0, y: 0 };
  const to = { x: 0, y: 0 };
  let from: { x: number; y: number } | null = null;
  const down = (e: PointerEvent) => {
    from = { x: e.offsetX, y: e.offsetY };
    pull.at = e.offsetX / canvas.clientWidth;
  };
  const move = (e: PointerEvent) => {
    if (!from) return;
    to.x = e.offsetX - from.x;
    to.y = Math.max(-120, Math.min(120, e.offsetY - from.y));
  };
  const up = () => {
    from = null;
    to.x = to.y = 0;
  };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  addEventListener("pointerup", up);
  addEventListener("pointercancel", up);
  return {
    pull,
    step: () => {
      v.x = (v.x + (to.x - pull.x) * 0.12) * 0.82;
      v.y = (v.y + (to.y - pull.y) * 0.12) * 0.82;
      pull.x += v.x;
      pull.y += v.y;
    },
    stop: () => {
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
    },
  };
}
