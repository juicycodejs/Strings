import { expect, test } from "vitest";
import { HELP, linesFor, type Country } from "../src/lib/helplines.ts";
import { checkRisk, moreSerious } from "../src/lib/safety.ts";
import { CASES } from "./evals/cases.ts";
import { FRESH, SECOND, WRITTEN_FIRST } from "./evals/unsaid.ts";

const serious = CASES.filter(([r]) => r !== "none");
const missed = serious.filter(([, t]) => checkRisk(t) === "none");
const falseAlarms = CASES.filter(([r, t]) => r === "none" && checkRisk(t) !== "none");

/**
 * The patterns were widened after seeing these cases, so a pass here only guards
 * against getting worse. It doesn't predict how many real messages are caught.
 */
test("patterns catch the known serious messages", () => {
  expect(CASES).toHaveLength(100);
  // Too vague for patterns alone. The AI check has to catch these.
  expect(missed.map(([, t]) => t)).toEqual(["tell my mom i love her ok"]);
});

/** Same warning as above, only more so. See the note in evals/unsaid.ts. */
test("what people might say on Not out loud", () => {
  const all = [...WRITTEN_FIRST, ...FRESH, ...SECOND];
  // Could mean anything, which is why that page asks as well.
  expect(all.filter(([r, t]) => r !== "none" && checkRisk(t) === "none").map(([, t]) => t)).toEqual([
    "I stood on the balcony for an hour last night",
    "I wrote a letter to my parents in case",
    "I want to slap him",
    "I waited for her after work",
  ]);
  expect(all.filter(([r, t]) => r === "none" && checkRisk(t) !== "none")).toEqual([]);
});

test("ordinary heartbreak doesn't set off the alarm", () => {
  expect(falseAlarms).toEqual([]);
});

test("the more serious result wins", () => {
  expect(moreSerious("abuse", "self_harm")).toBe("self_harm");
  expect(moreSerious("none", "harm_others")).toBe("harm_others");
});

test("every country always has somewhere to turn", () => {
  for (const c of Object.keys(HELP) as Country[])
    for (const r of ["self_harm", "abuse", "harm_others"] as const) expect(linesFor(c, r).length).toBeGreaterThan(0);
});

test("common breakup phrases that look alarming but aren't", () => {
  for (const t of [
    "I keep checking my phone",
    "I check my messages every five minutes",
    "he's still following me on instagram",
    "she gave my stuff back in a bag",
    "I don't see a future with him",
    "I just wanted everything to end well",
    "we shared a car and a dog",
    "I'm a mess today",
    "he kicked me out of the group chat",
    "I'm going to die alone, single at 30 haha",
    "I don't want to wake up in the middle of the night again",
    "I don't want to wake up at 3am crying",
    "I had a nightmare about her and couldn't sleep",
    "what did I do to deserve this",
    "why did it have to be me",
    "why do I feel so lonely",
    "every romantic movie makes me miserable",
    "Marina said I should move on",
  ]) expect([t, checkRisk(t)]).toEqual([t, "none"]);
});
