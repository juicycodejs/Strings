export interface Dot { x: number; y: number }
export type Edge = [number, number];
export interface Puzzle { dots: Dot[]; edges: Edge[] }

const side = (a: Dot, b: Dot, c: Dot) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);

/** True when two strings cross. Strings sharing an end don't count. */
export function crosses(dots: Dot[], [a, b]: Edge, [c, d]: Edge): boolean {
  if (a === c || a === d || b === c || b === d) return false;
  const [A, B, C, D] = [dots[a]!, dots[b]!, dots[c]!, dots[d]!];
  return side(A, B, C) * side(A, B, D) < 0 && side(C, D, A) * side(C, D, B) < 0;
}

export function crossed(p: Puzzle): Set<number> {
  const out = new Set<number>();
  for (let i = 0; i < p.edges.length; i++)
    for (let j = i + 1; j < p.edges.length; j++)
      if (crosses(p.dots, p.edges[i]!, p.edges[j]!)) out.add(i).add(j);
  return out;
}

function shuffle<T>(xs: T[], rnd: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Lays strings that don't cross, then moves the dots onto a circle. It was
 * untangled once, so it can always be untangled again.
 */
export function makePuzzle(level: number, rnd: () => number = Math.random): Puzzle {
  const n = Math.min(5 + level, 14);
  for (;;) {
    const solved: Dot[] = Array.from({ length: n }, () => ({ x: rnd(), y: rnd() }));
    const pairs: Edge[] = [];
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
    const length = ([a, b]: Edge) => Math.hypot(solved[a]!.x - solved[b]!.x, solved[a]!.y - solved[b]!.y);
    pairs.sort((p, q) => length(p) - length(q));
    const edges: Edge[] = [];
    const degree = Array<number>(n).fill(0);
    for (const e of pairs) {
      if (degree[e[0]]! >= 4 || degree[e[1]]! >= 4 || edges.length >= n + Math.floor(n / 2)) continue;
      if (edges.some((f) => crosses(solved, e, f))) continue;
      edges.push(e);
      degree[e[0]]!++;
      degree[e[1]]!++;
    }
    const order = shuffle([...Array(n).keys()], rnd);
    const dots: Dot[] = Array(n);
    order.forEach((dot, i) => {
      const a = (i / n) * Math.PI * 2;
      dots[dot] = { x: 0.5 + 0.4 * Math.cos(a), y: 0.5 + 0.4 * Math.sin(a) };
    });
    const p = { dots, edges };
    if (degree.every((d) => d > 0) && crossed(p).size >= 4) return p;
  }
}
