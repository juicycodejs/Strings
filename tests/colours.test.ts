import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/styles.css", "utf8");
const blocks = [...css.matchAll(/^(:root, \[data-sky="night"\]|\[data-sky="\w+"\]) \{([^}]+)\}/gm)];
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Lays colour `b` over `a`, `share` of the way. */
const mix = (a: string, b: string, share: number) =>
  "#" + rgb(a).map((v, i) => Math.round(v + (rgb(b)[i]! - v) * share).toString(16).padStart(2, "0")).join("");

test("there are five palettes to check", () => expect(blocks).toHaveLength(5));

test.each(blocks.map((b) => [b[1]!, b[2]!]))("%s stays readable", (_, body) => {
  const c = Object.fromEntries([...body.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((m) => [m[1]!, m[2]!]));
  const low: string[] = [];
  const need = (fg: string, bg: string, min: number) => {
    const got = contrast(c[fg]!, c[bg]!);
    if (got < min) low.push(`${fg} on ${bg}: ${got.toFixed(2)}, needs ${min}`);
  };
  for (const bg of ["sky-top", "sky-low", "raw"]) {
    need("weft", bg, 7);
    need("soft", bg, 4.5);
    need("thread", bg, 3);
    need("loose", bg, 3);
    need("edge", bg, 3);
  }
  need("weft", "washed", 4.5);

  // The sun or moon lights the sky up, most of all on a short screen. The light is 40rem tall.
  const glow = body.match(/--glow: (#[0-9a-f]{6})([0-9a-f]{2})/)!;
  const sun = Number(body.match(/--sun-y: (-?\d+)%/)![1]) / 100;
  for (let y = 0; y <= 1; y += 0.05) {
    const reach = Math.max(0, 1 - (Math.abs(y - sun) * 560) / 640);
    const name = `the sky ${Math.round(y * 100)}% down`;
    c[name] = mix(mix(c["sky-top"]!, c["sky-low"]!, y), glow[1]!, (parseInt(glow[2]!, 16) / 255) * reach);
    need("weft", name, 7);
    need("soft", name, 4.5);
    need("thread", name, 3);
    need("loose", name, 3);
    need("edge", name, 3);
  }
  expect(low).toEqual([]);
});
