import { expect, test } from "vitest";
import { smooth, type Point } from "../src/lib/curve.ts";

/** Every number in the path, in order: a start, then two handles and an end for each piece. */
const points = (d: string): Point[] => {
  const n = d.match(/-?[\d.]+/g)!.map(Number);
  return Array.from({ length: n.length / 2 }, (_, i) => ({ x: n[i * 2]!, y: n[i * 2 + 1]! }));
};
const DAYS: Point[] = [[0, 90], [20, 70], [30, 70], [50, 40], [60, 70], [70, 20]].map(([x, y]) => ({ x: x!, y: y! }));

test("goes through every check-in", () => {
  const drawn = points(smooth(DAYS));
  expect(drawn.filter((_, i) => i % 3 === 0)).toEqual(DAYS);
});

test("never shows a mood better or worse than the ones either side", () => {
  const drawn = points(smooth(DAYS));
  DAYS.slice(1).forEach((b, i) => {
    const a = DAYS[i]!;
    for (const handle of [drawn[i * 3 + 1]!, drawn[i * 3 + 2]!]) {
      expect(handle.y).toBeGreaterThanOrEqual(Math.min(a.y, b.y) - 0.01);
      expect(handle.y).toBeLessThanOrEqual(Math.max(a.y, b.y) + 0.01);
    }
  });
});

test("copes with no check-ins, or only one", () => {
  expect(smooth([])).toBe("");
  expect(smooth([{ x: 5, y: 6 }])).toBe("M5 6");
});
