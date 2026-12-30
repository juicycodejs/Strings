import { expect, test } from "vitest";
import { STEPS } from "../src/lib/journey.ts";
import { APPS } from "../src/lib/mute.ts";
import { dial } from "../src/lib/phone.ts";
import { HELPS, HARM, AWAY, toolFor, wantsPlan } from "../src/lib/plan.ts";
import { checkRisk } from "../src/lib/safety.ts";
import { EMPTY, type State } from "../src/lib/store.ts";

const plan = { helps: ["A hot shower"], people: [], away: [], line: "", at: 1 };
const on = (mood: number): State => ({ ...EMPTY, plan, checkIns: [{ date: "2026-12-26", mood, note: "" }] });

test("numbers become something a phone can dial", () => {
  expect(dial("+91 98765-43210")).toBe("tel:+919876543210");
  expect(dial("(0) 20 7946 0000")).toBe("tel:02079460000");
  expect(dial(" 112 ")).toBe("tel:112");
  for (const x of ["", "Mum", "12", "+"]) expect(dial(x), x).toBeNull();
});

test("the plan comes first at night, and on an unbearable day, and never if there isn't one", () => {
  expect(wantsPlan(on(4), true, "2026-12-26")).toBe(true);
  expect(wantsPlan(on(1), false, "2026-12-26")).toBe(true);
  expect(wantsPlan(on(2), false, "2026-12-26")).toBe(false);
  expect(wantsPlan(on(1), false, "2026-12-27")).toBe(false);
  expect(wantsPlan({ ...on(1), plan: null }, true, "2026-12-26")).toBe(false);
});

test("suggestions that name a tool open it", () => {
  expect(HELPS.filter((h) => h.to).map((h) => toolFor(h.label))).toEqual(["calm", "untangle", "night"]);
  expect(toolFor("A hot shower")).toBeUndefined();
});

test("the plan's own words don't set off the safety check, and someone's might", () => {
  // The harm option has its own message and helplines on that screen.
  for (const a of [...AWAY.filter((x) => x !== HARM), ...HELPS.map((h) => h.label)]) expect(checkRisk(a), a).toBe("none");
  expect(checkRisk("the pills I want to kill myself with")).toBe("self_harm");
});

test("the muting guide is complete, and the daily step opens it", () => {
  expect(new Set(APPS.map((a) => a.id)).size).toBe(APPS.length);
  for (const a of APPS) expect(a.steps.length, a.name).toBeGreaterThan(1);
  expect(STEPS.filter((s) => s.guide).map((s) => s.title)).toEqual(["Mute, don’t stalk"]);
});
