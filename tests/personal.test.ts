import { expect, test } from "vitest";
import { NO_ANSWERS, headline, rankNeeds, slotAt, type Answers, type Help, type Need, type Slot, type Trigger } from "../src/lib/personal.ts";

const a = (x: Partial<Answers>): Answers => ({ ...NO_ANSWERS, ...x });
const SLOTS: Slot[] = ["morning", "day", "evening", "night"];

test("knows the part of the day", () => {
  expect([4, 5, 11, 17, 22].map((h) => slotAt(new Date(2026, 0, 1, h)))).toEqual(["night", "morning", "day", "evening", "night"]);
});

test("what helps someone comes first", () => {
  const top: Record<Help, Need> = { people: "people", writing: "write", busy: "untangle", quiet: "calm", laughing: "talk" };
  for (const h of Object.keys(top) as Help[]) expect(rankNeeds(a({ helps: [h], hard: ["evening"] }), "evening").first.slice(0, 2)).toContain(top[h]);
});

test("nothing ever disappears, and sleep is first at night", () => {
  const helps: Help[] = ["people", "writing", "busy", "quiet", "laughing"];
  const triggers: Trigger[] = ["couples", "songs", "profile", "alone", "work"];
  for (const slot of SLOTS) for (let bits = 0; bits < 1024; bits++) {
    const answers = a({ hard: [slot], helps: helps.filter((_, i) => bits & (1 << i)), triggers: triggers.filter((_, i) => bits & (32 << i)) });
    const { first, more } = rankNeeds(answers, slot);
    expect(new Set([...first, ...more]).size).toBe(8);
    expect(first).toHaveLength(4);
    if (slot === "night") expect(first[0]).toBe("night");
  }
});

test("learns from what left someone lighter or heavier", () => {
  const before = rankNeeds(a({}), "day");
  expect(before.first).not.toContain("calm");
  expect(rankNeeds(a({}), "day", Array(5).fill({ tool: "calm", felt: "lighter" })).first).toContain("calm");
  expect(rankNeeds(a({}), "day", Array(5).fill({ tool: "setoff", felt: "heavier" })).first).not.toContain("setoff");
});

test("the headline speaks to the hours someone finds hard", () => {
  expect(headline(a({ hard: ["evening"] }), "evening", 5)).toContain("hard part");
  expect(headline(a({ hard: ["evening"] }), "morning", 5)).not.toContain("hard part");
});
