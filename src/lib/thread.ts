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
  /** From `loosening`, to see loops come undone. Without it each is whole or open. */
  loops?: number[];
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

export interface Spot { x: number; y: number; /** How far along the thread, from 0 to 1. */ u: number }

/** The same line with its points a set distance apart, so every curve is treated alike. */
function even(pts: Spot[], gap: number): Spot[] {
  const out = [pts[0]!];
  let need = gap;
  for (let i = 1; i < pts.length; i++) {
    let a = pts[i - 1]!;
    const b = pts[i]!;
    let left = Math.hypot(b.x - a.x, b.y - a.y);
    while (left >= need) {
      const t = need / left;
      a = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, u: a.u + (b.u - a.u) * t };
      out.push(a);
      left -= need;
      need = gap;
    }
    need -= left;
  }
  return out;
}

function soften(pts: Spot[], reach: number): Spot[] {
  return pts.map((p, i) => {
    const r = Math.min(reach, i, pts.length - 1 - i);
    let x = 0;
    let y = 0;
    for (let k = i - r; k <= i + r; k++) {
      x += pts[k]!.x;
      y += pts[k]!.y;
    }
    return { x: x / (2 * r + 1), y: y / (2 * r + 1), u: p.u };
  });
}

/** Waves along the thread. Four of them can be loops instead. */
const WAVES = 8;
/**
 * Which waves are loops, and how tangled the thread is when each comes undone:
 * days 5, 11, 17 and 22 of thirty. A loop stays whole until then and goes in one
 * movement, because a loop that slowly shrinks pinches to a sharp point.
 */
const LOOPS = [{ wave: 2, until: 0.88 }, { wave: 5, until: 0.67 }, { wave: 3, until: 0.47 }, { wave: 4, until: 0.28 }];

/** For each wave, 1 is a whole loop and 0 is open. */
export function loopsAt(tangle: number): number[] {
  return Array.from({ length: WAVES }, (_, k) => (LOOPS.some((l) => l.wave === k && tangle > l.until) ? 1 : 0));
}

/** Eases each loop open or closed in its own time, however fast the tangle changes. */
export function loosening(tangle: number): (tangle: number) => number[] {
  const now = loopsAt(tangle);
  return (to) => {
    loopsAt(to).forEach((whole, k) => { now[k]! += (whole - now[k]!) * 0.07; });
    return now;
  };
}

/** How much of a loop the thread is in at u, easing from one wave to the next. */
function looped(loops: number[], u: number): number {
  const at = u * WAVES - 0.5;
  const k = Math.floor(at);
  const t = at - k;
  const ease = t * t * (3 - 2 * t);
  return (loops[k] ?? 0) * (1 - ease) + (loops[k + 1] ?? 0) * ease;
}

const GAP = 4;

/** Where the thread runs, as points four pixels apart. */
export function threadPath(o: Omit<Look, "colour">): Spot[] {
  const { w, h, tangle, time, pull } = o;
  const room = o.room ?? h;
  const mid = h * (o.mid ?? 0.5);
  const loops = o.loops ?? loopsAt(tangle);
  const reach = Math.min(w * 0.24, room * 0.55);
  // A tall wave on a narrow screen would be all points, so narrow means shallow.
  const wave = (w + 40) / (WAVES * 2 * Math.PI);
  const ripple = Math.min(room * 0.1, wave * wave * 0.1) * Math.min(1, tangle * 3);
  const point = (u: number): Spot => {
    const a = u * Math.PI * 2;
    const drift = Math.sin(time / 2600 + u * 5) * 3;
    const near = pull ? Math.exp(-(((u - pull.at) / 0.09) ** 2)) : 0;
    const whole = looped(loops, u);
    const size = whole * bump(u) ** 2 * (0.6 + 0.4 * tangle);
    const turn = a * WAVES;
    // Drawn towards the middle, so the loops overlap.
    const squeeze = bump(u) * tangle * 0.4 * (0.5 - u) * w;
    // Loops of different sizes, but never so narrow for the screen that they close up.
    const pace = w + 40 + 0.4 * w * tangle * (Math.PI * Math.sin(a) * (0.5 - u) - bump(u));
    const wide = Math.max(size * reach * (0.72 + 0.28 * Math.sin(a * 1.7)), (whole * 2.3 * pace) / (WAVES * 2 * Math.PI));
    const x = u * (w + 40) - 20 + squeeze + wide * Math.sin(turn);
    const y = mid + Math.sin(a * 0.5 + time / 5200) * 14 * (1 - tangle)
      - (size * room * (0.33 + 0.12 * Math.sin(a * 3 + 1)) + (1 - whole) * bump(u) * ripple) * Math.cos(turn + 0.45 * Math.sin(a * 2))
      - Math.sin(Math.PI * u) * (o.lift ?? 0) * room * 0.3 + drift;
    return { x: x + near * (pull?.x ?? 0), y: y + near * (pull?.y ?? 0), u };
  };
  const raw = Array.from({ length: POINTS + 1 }, (_, i) => point(i / POINTS));
  return soften(soften(even(raw, GAP), 3), 3);
}

/** Draws one unbroken thread. Works over any background. */
export function drawThread(ctx: CanvasRenderingContext2D, o: Look): void {
  const { w, h } = o;
  const pts = threadPath(o);
  const loops = o.loops ?? loopsAt(o.tangle);
  const last = pts.length - 1;
  ctx.clearRect(0, 0, w, h);
  ctx.lineJoin = "round";
  const line = (from: number, to: number) => {
    const p = new Path2D();
    const start = Math.max(0, from);
    p.moveTo(pts[start]!.x, pts[start]!.y);
    for (let i = start + 1; i <= Math.min(last, to); i++) p.lineTo(pts[i]!.x, pts[i]!.y);
    return p;
  };
  // Drawn in short runs. Each first clears a thin gap, so later runs pass
  // visibly over earlier ones and the crossings read as a knot.
  const run = 8;
  for (let i = 0; i < last; i += run) {
    if (looped(loops, pts[i]!.u) > 0.3) {
      ctx.globalCompositeOperation = "destination-out";
      ctx.lineCap = "butt";
      ctx.lineWidth = 11;
      ctx.stroke(line(i, i + run));
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.lineCap = "round";
    ctx.strokeStyle = o.colour;
    ctx.lineWidth = 3;
    ctx.stroke(line(i - 1, i + run));
  }

  if (o.beads) {
    const r = Math.max(3, Math.min(8, w / 130));
    for (let b = 0, at = 0; b < Math.min(30, o.beads); b++) {
      const grow = Math.min(1, o.beads - b);
      while (at < last && pts[at]!.u < 0.08 + (b / 29) * 0.84) at++;
      ctx.beginPath();
      ctx.arc(pts[at]!.x, pts[at]!.y, r * (0.4 + 0.6 * grow), 0, Math.PI * 2);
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
