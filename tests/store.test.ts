import { expect, test } from "vitest";
import { STEPS, planFor, stepFor } from "../src/lib/journey.ts";
import { WORDS, dueThisMorning, isNight } from "../src/lib/night.ts";
import { NO_ANSWERS } from "../src/lib/personal.ts";
import { recent } from "../src/screens/Talk.tsx";
import { daysBetween, heavyAlone, journeyDay, localDate, shouldSuggestFacts, type Page, type Profile, type Weight } from "../src/lib/store.ts";

const person = (p: Partial<Profile>): Profile => ({ startedOn: "2026-12-24", weights: [], country: "IN", ...p });

test("dates are local and survive clock changes", () => {
  expect(localDate(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  expect(daysBetween("2026-03-28", "2026-03-30")).toBe(2);
  expect(journeyDay(person({ startedOn: "2026-12-24" }), "2026-12-25")).toBe(2);
});

const titles = (p: Profile) => planFor(p).map((s) => s.title);

test("everyone gets thirty different steps, with milestones on their day", () => {
  const people = [
    person({}), person({ weights: ["job", "afraid", "home"] }),
    person({ answers: { since: "days", hard: ["night"], triggers: ["couples", "profile"], helps: ["people", "busy"] }, weights: ["job"] }),
  ];
  for (const p of people) {
    const t = titles(p);
    expect(new Set(t).size).toBe(STEPS.length);
    expect([t[0], t[6], t[13], t[29]]).toEqual(["Drink a glass of water", "One week", "Two weeks", "Thirty days"]);
  }
  for (const d of [0, 1, 30, 400]) expect(stepFor(d, person({})).title).toBeTruthy();
});

test("steps that fit someone come sooner", () => {
  const at = (p: Profile, t: string) => titles(p).indexOf(t);
  const couples = person({ answers: { ...NO_ANSWERS, triggers: ["couples"] } });
  expect(at(couples, "Pick three things with no love story")).toBe(1);
  expect(at(person({ weights: ["afraid"] }), "Tighten your privacy")).toBe(1);
  expect(titles(person({ weights: ["afraid"] }))).not.toContain("Box up their things");
  expect(titles(person({ weights: ["job"] }))).toContain("Send one application");
});

test("new answers never rewrite days already lived", () => {
  const before = titles(person({}));
  for (const weights of [[], ["job", "afraid"]] as Weight[][]) {
    const after = titles(person({ weights, kept: before.slice(0, 9), answers: { since: null, hard: ["evening"], triggers: ["couples"], helps: ["busy"] } }));
    expect(after.slice(0, 9)).toEqual(before.slice(0, 9));
    expect(after).toHaveLength(30);
    expect(new Set(after).size).toBe(30);
    expect(after.every(Boolean)).toBe(true);
  }
});

test("steps saved with straight apostrophes still count as lived", () => {
  const kept = ["Drink a glass of water", "Mute, don't stalk", "Move until you're warm"];
  expect(titles(person({ kept })).slice(0, 3)).toEqual(["Drink a glass of water", "Mute, don’t stalk", "Move until you’re warm"]);
  expect(new Set(titles(person({ kept }))).size).toBe(30);
});

test("suggests plain facts after three letters to them in a week", () => {
  const now = Date.now();
  const page = (kind: Page["kind"], daysAgo: number): Page => ({ id: "x", kind, text: "x", at: now - daysAgo * 86_400_000 });
  expect(shouldSuggestFacts([page("them", 1), page("them", 2)], now)).toBe(false);
  expect(shouldSuggestFacts([page("them", 1), page("them", 2), page("them", 3)], now)).toBe(true);
  expect(shouldSuggestFacts([page("them", 1), page("them", 2), page("them", 9), page("me", 1)], now)).toBe(false);
});

test("only a heavy day nobody knows about asks whether anyone knows", () => {
  const day = (mood: number, known?: boolean, date = "2026-12-26") => [{ date, mood, note: "", ...(known && { known }) }];
  expect([1, 2, 3, 4, 5].map((m) => heavyAlone(day(m), "2026-12-26"))).toEqual([true, true, false, false, false]);
  expect(heavyAlone(day(1, true), "2026-12-26")).toBe(false);
  expect(heavyAlone(day(1, false, "2026-12-25"), "2026-12-26")).toBe(false);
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
