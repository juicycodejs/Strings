import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

const css = readFileSync("src/styles.css", "utf8");
const blocks = [...css.matchAll(/^(:root, \[data-sky="night"\]|\[data-sky="\w+"\]|html:has\(\.night\)) \{([^}]+)\}/gm)];
const light = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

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
  expect(low).toEqual([]);
});
