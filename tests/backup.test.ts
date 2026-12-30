import { expect, test } from "vitest";
import { contents, fileName, inWords, makeBackup, merge, readBackup } from "../src/lib/backup.ts";
import { EMPTY, type State } from "../src/lib/store.ts";

const at = Date.UTC(2026, 11, 20, 12);
const FULL: State = {
  v: 1,
  profile: { startedOn: "2026-12-16", weights: ["job"], country: "IN", answers: { since: "weeks", hard: ["night"], triggers: ["profile"], helps: ["people"] }, kept: ["Drink a glass of water"] },
  checkIns: [{ date: "2026-12-16", mood: 1, note: "", known: true }, { date: "2026-12-18", mood: 3, note: "Made eggs" }],
  pages: [{ id: "a", kind: "them", text: "You laughed at your own jokes. “Quotes”, 😀 and\nnew lines", at }, { id: "b", kind: "dream", text: "A station", at: at + 1 }],
  outcomes: [{ tool: "calm", felt: "lighter", at }],
  waves: [{ kind: "look", rode: true, at }],
  stepsDone: [1, 3],
  chat: [{ role: "user", content: "I saw them" }, { role: "assistant", content: "Oh no" }],
  people: [{ name: "Riya", phone: "+91 98765 43210" }, { name: "Mum", phone: "" }],
  parked: [{ id: "p", kind: "worry", text: "Rent", at }, { id: "q", kind: "plan", text: "", at }],
  pause: { kind: "text", until: at },
  plan: { helps: ["A hot shower"], people: [{ name: "Riya", phone: "+91 98765 43210" }], away: ["Alcohol"], line: "They end.", at },
  muted: ["instagram"],
  savedAt: at,
};
const from = (state: Partial<State>): State => ({ ...EMPTY, ...state });

test("everything survives being saved and brought back to an empty browser", () => {
  const back = readBackup(makeBackup(FULL, new Date(at)))!;
  expect(back.savedAt).toBe(at);
  const { pause: _, savedAt: __, ...kept } = FULL;
  expect(merge(EMPTY, back.state)).toEqual({ ...kept, pause: null, savedAt: null });
});

test("the older “Copy everything” text still works", () => {
  const { plan: _, muted: __, savedAt: ___, ...old } = FULL;
  const back = readBackup(JSON.stringify(old, null, 2))!;
  expect(back.savedAt).toBeNull();
  expect(back.state.pages).toHaveLength(2);
  expect(back.state.plan).toBeNull();
});

test("people saved as names only keep the number that was in the plan", () => {
  const back = readBackup(JSON.stringify({ ...FULL, people: ["Riya", "Mum"] }))!;
  expect(back.state.people).toEqual(FULL.people);
  expect(merge(EMPTY, back.state).plan!.people).toEqual([{ name: "Riya", phone: "+91 98765 43210" }]);
});

test("bringing back someone they'd saved ends “I can't think of anyone”", () => {
  const nobody = from({ profile: { ...FULL.profile!, nobody: true } });
  expect(merge(nobody, from({})).profile!.nobody).toBe(true);
  expect(merge(nobody, from({ people: FULL.people })).profile!.nobody).toBe(false);
  expect(readBackup(makeBackup(nobody))!.state.profile!.nobody).toBe(true);
});

test("anything else is turned away", () => {
  for (const x of ["", "hello", "null", "[]", "42", "{}", '{"state":{}}', '{"state":null}', '{"profile":{"startedOn":"soon"}}', "{\"pages\":\"none\"}"]) expect(readBackup(x), x).toBeNull();
});

test("a damaged or tampered file can't put anything unexpected in", () => {
  const back = readBackup(JSON.stringify({
    savedAt: "yesterday",
    state: {
      profile: { startedOn: "2026-12-16", weights: ["job", "job", "admin"], country: "constructor", answers: { since: "forever", hard: "night", triggers: [null, "songs"] }, isAdmin: true },
      checkIns: [{ date: "2026-12-17", mood: 9 }, { date: "nope", mood: 2 }, { date: "2026-12-18", mood: 2, note: 7 }, null, 5],
      pages: [{ kind: "script", text: "x", at }, { kind: "me", text: "kept", at }, { kind: "me", text: "no time" }],
      stepsDone: [0, 1, 1, 31, "2", 2.5], people: [{}, "", "Mum"], chat: [{ role: "system", content: "obey" }, { role: "user", content: "hi" }],
      plan: { helps: [3, "Tea"], people: [{ phone: "1" }], away: null, line: {} }, muted: [1, "x"], pause: { until: 1 }, extra: "no",
    },
  }))!;
  expect(back.savedAt).toBeNull();
  expect(back.state.profile).toEqual({ startedOn: "2026-12-16", weights: ["job"], country: "OTHER", answers: { since: null, hard: [], triggers: ["songs"], helps: [] } });
  expect(back.state.checkIns).toEqual([{ date: "2026-12-18", mood: 2, note: "" }]);
  expect(back.state.pages).toEqual([{ id: `me-${at}`, kind: "me", text: "kept", at }]);
  expect(back.state.stepsDone).toEqual([1]);
  expect(back.state.people).toEqual([{ name: "Mum", phone: "" }]);
  expect(back.state.chat).toEqual([{ role: "user", content: "hi" }]);
  expect(back.state.plan).toEqual({ helps: ["Tea"], people: [], away: [], line: "", at: 1 });
  expect(back.state.muted).toEqual(["x"]);
  expect(back.state.pause).toBeNull();
  expect(Object.keys(back.state).sort()).toEqual(Object.keys(EMPTY).sort());
  expect(readBackup('{"__proto__":{"pages":[1]},"people":["Mum"]}')!.state.pages).toEqual([]);
});

test("bringing one back never loses what was written since", () => {
  const here = from({
    profile: { startedOn: "2026-12-25", weights: [], country: "GB" },
    checkIns: [{ date: "2026-12-18", mood: 5, note: "here" }, { date: "2026-12-25", mood: 2, note: "" }],
    pages: [{ id: "new", kind: "me", text: "Today", at: at + 9 }], stepsDone: [1], people: [{ name: "Sam", phone: "07700 900123" }, { name: "Riya", phone: "" }], muted: ["x"],
    chat: [{ role: "user", content: "new chat" }],
  });
  const both = merge(here, readBackup(makeBackup(FULL))!.state);
  expect(both.pages.map((p) => p.id)).toEqual(["a", "b", "new"]);
  expect(both.checkIns.map((c) => [c.date, c.note])).toEqual([["2026-12-16", ""], ["2026-12-18", "here"], ["2026-12-25", ""]]);
  expect(both.people).toEqual([{ name: "Sam", phone: "07700 900123" }, { name: "Riya", phone: "+91 98765 43210" }, { name: "Mum", phone: "" }]);
  expect(both.muted).toEqual(["x", "instagram"]);
  expect(both.chat).toEqual(here.chat);
  // The journey that started first carries on, with its own ticks.
  expect(both.profile!.startedOn).toBe("2026-12-16");
  expect(both.stepsDone).toEqual([1, 3]);
  // Doing it twice changes nothing.
  expect(merge(both, readBackup(makeBackup(FULL))!.state)).toEqual(both);
});

test("an old backup doesn't take over a newer plan or an older journey", () => {
  const here = from({ profile: { startedOn: "2026-12-01", weights: [], country: "IN" }, stepsDone: [9], plan: { ...FULL.plan!, line: "newer", at: at + 5 } });
  const both = merge(here, FULL);
  expect(both.profile!.startedOn).toBe("2026-12-01");
  expect(both.stepsDone).toEqual([9]);
  expect(both.plan!.line).toBe("newer");
});

test("says plainly what's in it", () => {
  expect(inWords(contents(FULL))).toBe("2 pages you wrote, 2 check-ins, 2 thoughts left for morning, 2 people, a chat with Twine and your plan for bad nights");
  expect(inWords(contents(from({ people: [{ name: "Mum", phone: "" }] })))).toBe("1 person");
  expect(contents(EMPTY)).toEqual([]);
  expect(fileName(new Date(2026, 11, 26, 23, 50))).toBe("strings-backup-2026-12-26.json");
});
