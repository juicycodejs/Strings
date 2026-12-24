import { expect, test } from "vitest";
import { STEPS, stepFor } from "../src/lib/journey.ts";
import { WORDS, dueThisMorning, isNight } from "../src/lib/night.ts";
import { recent } from "../src/screens/Talk.tsx";
import { daysBetween, journeyDay, localDate, shouldSuggestFacts, type Page } from "../src/lib/store.ts";

test("dates are local and survive clock changes", () => {
  expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  expect(journeyDay({ endedOn: "2026-01-01", startedOn: "2026-12-24", weights: [], country: "IN" }, "2026-12-25")).toBe(2);
});

test("there is a step for every day, before and after the thirty", () => {
  expect(STEPS).toHaveLength(30);
  for (const d of [0, 1, 30, 400]) expect(stepFor(d, []).title).toBeTruthy();
  expect(stepFor(17, ["job"]).title).toBe("Send one application");
  expect(stepFor(11, ["afraid"]).title).toBe("Tighten your privacy");
});

test("suggests plain facts after three letters to them in a week", () => {
  const now = Date.now();
  const page = (kind: Page["kind"], daysAgo: number): Page => ({ id: "x", kind, text: "x", at: now - daysAgo * 86_400_000 });
  expect(shouldSuggestFacts([page("them", 1), page("them", 2)], now)).toBe(false);
  expect(shouldSuggestFacts([page("them", 1), page("them", 2), page("them", 3)], now)).toBe(true);
  expect(shouldSuggestFacts([page("them", 1), page("them", 2), page("them", 9), page("me", 1)], now)).toBe(false);
});

test("things parked at night come back in the morning, not before", () => {
  const at = (d: number, h: number) => new Date(2026, 0, d, h, 30);
  const parked = [{ id: "a", kind: "worry" as const, text: "x", at: at(5, 23).getTime() }, { id: "b", kind: "dream" as const, text: "y", at: at(6, 3).getTime() }];
  expect([21, 22, 3, 5].map((h) => isNight(at(5, h)))).toEqual([false, true, true, false]);
  expect(dueThisMorning(parked, at(6, 4))).toEqual([]);
  expect(dueThisMorning(parked, at(6, 8))).toHaveLength(2);
  expect(dueThisMorning([{ ...parked[0]!, at: at(6, 14).getTime() }], at(6, 15))).toEqual([]);
  expect(WORDS.length).toBeGreaterThan(5);
});

test("a trimmed chat still starts with the person", () => {
  const chat = Array.from({ length: 51 }, (_, i) => ({ role: i % 2 ? ("assistant" as const) : ("user" as const), content: String(i) }));
  const cut = recent(chat);
  expect(cut.length).toBeLessThanOrEqual(40);
  expect(cut[0]!.role).toBe("user");
  expect(cut.at(-1)!.content).toBe("50");
});
