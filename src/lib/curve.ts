export interface Point { x: number; y: number }

/**
 * A smooth line through every point that never rises above or dips below the
 * points on either side, so it can't suggest a mood nobody had.
 * (Fritsch and Carlson's monotone cubic.)
 */
export function smooth(p: Point[]): string {
  if (p.length === 0) return "";
  const n = p.length;
  const slope = p.slice(1).map((b, i) => (b.y - p[i]!.y) / (b.x - p[i]!.x));
  const m = p.map((_, i) => {
    if (i === 0) return slope[0] ?? 0;
    if (i === n - 1) return slope[n - 2]!;
    const [a, b] = [slope[i - 1]!, slope[i]!];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  });
  const f = (v: number) => String(Math.round(v * 100) / 100);
  return `M${f(p[0]!.x)} ${f(p[0]!.y)}` + p.slice(1).map((b, i) => {
    const a = p[i]!;
    const h = (b.x - a.x) / 3;
    return `C${f(a.x + h)} ${f(a.y + m[i]! * h)} ${f(b.x - h)} ${f(b.y - m[i + 1]! * h)} ${f(b.x)} ${f(b.y)}`;
  }).join("");
}
