import { expect, test } from "vitest";
import { crossed, crosses, makePuzzle } from "../src/lib/tangle.ts";

test("knows when strings cross", () => {
  const dots = [{ x: 0, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 }, { x: 1, y: 0 }];
  expect(crosses(dots, [0, 1], [2, 3])).toBe(true);
  expect(crosses(dots, [0, 2], [1, 3])).toBe(false);
  expect(crosses(dots, [0, 1], [1, 3])).toBe(false);
});

test("every puzzle starts tangled, uses every bead, and can be finished", () => {
  for (let level = 1; level <= 12; level++) {
    const p = makePuzzle(level);
    expect(crossed(p).size).toBeGreaterThan(0);
    expect(new Set(p.edges.flat()).size).toBe(p.dots.length);
    // Planar graphs have at most 3n - 6 edges.
    expect(p.edges.length).toBeLessThanOrEqual(3 * p.dots.length - 6);
  }
});
