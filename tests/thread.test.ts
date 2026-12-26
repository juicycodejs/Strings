import { expect, test } from "vitest";
import { loopsAt, loosening, threadPath, type Spot } from "../src/lib/thread.ts";

const SIZES = [[320, 190], [390, 253], [768, 300], [844, 150], [1240, 258], [1920, 300]] as const;
const DAYS = Array.from({ length: 30 }, (_, i) => i + 1);
const tangleOn = (day: number) => Math.max(0.03, 1 - (day - 1) / 29);
const loops = (day: number) => loopsAt(tangleOn(day)).reduce((a, b) => a + b, 0);

/** The most the thread changes direction within about eight pixels, in degrees. */
function sharpest(path: Spot[]): number {
  let most = 0;
  for (let i = 2; i < path.length - 4; i++) {
    let turn = 0;
    for (const k of [i, i + 1]) {
      const [a, b, c] = [path[k - 1]!, path[k]!, path[k + 1]!];
      const d = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x);
      turn += Math.atan2(Math.sin(d), Math.cos(d));
    }
    most = Math.max(most, Math.abs(turn));
  }
  return (most * 180) / Math.PI;
}

/** How many times the thread crosses itself. */
function crossings(p: Spot[]): number {
  const side = (a: Spot, b: Spot, c: Spot) => (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) > 0;
  let n = 0;
  for (let i = 0; i < p.length - 1; i++) {
    for (let k = i + 2; k < p.length - 1; k++) {
      const [a, b, c, d] = [p[i]!, p[i + 1]!, p[k]!, p[k + 1]!];
      if (side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b)) n++;
    }
  }
  return n;
}

test("four loops come undone one at a time, and none are left for the last week", () => {
  expect([1, 5, 11, 17, 22].map(loops)).toEqual([4, 3, 2, 1, 0]);
  expect(DAYS.slice(1).every((d) => loops(d - 1) - loops(d) <= 1 && loops(d) <= loops(d - 1))).toBe(true);
});

test("at every size the loops really cross, then really open", () => {
  for (const [w, h] of SIZES) {
    for (const day of [1, 4, 5, 10, 16, 21, 22, 30]) {
      const n = crossings(threadPath({ w, h, tangle: tangleOn(day), time: 0 }));
      if (loops(day) === 0) expect(n, `${w}x${h} day ${day}`).toBe(0);
      else expect(n, `${w}x${h} day ${day}`).toBeGreaterThanOrEqual(loops(day));
    }
  }
});

test("the thread never rests on a sharp point", () => {
  for (const [w, h] of SIZES) {
    for (const day of DAYS) expect(sharpest(threadPath({ w, h, tangle: tangleOn(day), time: 0 })), `${w}x${h} day ${day}`).toBeLessThan(70);
  }
});

test("a loop goes in its own time, even if the tangle drops at once", () => {
  const step = loosening(1);
  expect(step(0)[4]).toBeGreaterThan(0.9);
  for (let i = 0; i < 120; i++) step(0);
  expect(Math.max(...step(0))).toBeLessThan(0.01);
});
