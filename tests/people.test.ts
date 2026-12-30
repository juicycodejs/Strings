import { expect, test } from "vitest";
import { planFor } from "../src/lib/journey.ts";
import { NOBODY, join, setPhone, withPeople } from "../src/lib/people.ts";
import { whatsapp } from "../src/lib/phone.ts";
import { EMPTY, localDate, update, upgrade, type Profile, type State } from "../src/lib/store.ts";

const ago = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return localDate(d); };
const profile: Profile = { startedOn: ago(4), weights: [], country: "IN" };
const riya = { name: "Riya", phone: "98765 43210" };
const mum = { name: "Mum", phone: "" };
const snapshot = () => { let now!: State; update((s) => (now = s)); return now; };
const plan = { helps: [], people: [riya], away: [], line: "", at: 1 };

test("WhatsApp gets the country code, however the number was typed", () => {
  for (const x of ["98765 43210", "098765 43210", "91 98765 43210", "+91 98765-43210", "0091 98765 43210"]) expect(whatsapp(x, "IN"), x).toBe("919876543210");
  expect(whatsapp("07700 900123", "GB")).toBe("447700900123");
  expect(whatsapp("(212) 555-0123", "US")).toBe("12125550123");
  expect(whatsapp("1 212 555 0123", "US")).toBe("12125550123");
  expect(whatsapp("085 123 4567", "IE")).toBe("353851234567");
  expect(whatsapp("+61 412 345 678", "OTHER")).toBe("61412345678");
});

test("a number we can't be sure of is never guessed at", () => {
  for (const x of ["", "98765", "98765 432101", "Riya", "+91"]) expect(whatsapp(x, "IN"), x).toBeNull();
  expect(whatsapp("0412 345 678", "OTHER")).toBeNull();
});

test("adding someone twice only fills in the number", () => {
  expect(join([mum], { name: " Mum ", phone: "123456" })).toEqual([{ name: "Mum", phone: "123456" }]);
  expect(join([riya], { name: "Riya", phone: "" })).toEqual([riya]);
  expect(join([riya], NOBODY)).toEqual([riya]);
});

test("the plan follows when a number changes or someone is removed", () => {
  const s: State = { ...EMPTY, profile, people: [riya, mum], plan };
  expect(withPeople(s, [{ name: "Riya", phone: "" }, mum]).plan!.people).toEqual([{ name: "Riya", phone: "" }]);
  expect(withPeople(s, [mum]).plan).toBeNull();
  expect(withPeople({ ...s, plan: { ...plan, line: "They end." } }, [mum]).plan!.people).toEqual([]);
});

test("a number typed for someone only the plan knows about isn't lost", () => {
  update(() => ({ ...EMPTY, profile, people: [], plan }));
  setPhone("Riya", "123456");
  expect(snapshot().people).toEqual([{ name: "Riya", phone: "123456" }]);
  expect(snapshot().plan!.people).toEqual([{ name: "Riya", phone: "123456" }]);
});

test("names from before version 0.9 become people, with the number from their plan", () => {
  const old = { ...EMPTY, people: ["Riya", "Mum"], plan } as unknown as State;
  expect(upgrade(old).people).toEqual([riya, mum]);
  expect(upgrade(upgrade(old)).people).toEqual([riya, mum]);
  expect(upgrade({ v: 1, profile } as unknown as State).people).toEqual([]);
});

test("someone who can't think of anyone isn't told to message someone who loves them", () => {
  const titles = (p: Profile) => planFor(p).map((s) => s.title);
  const alone = withPeople({ ...EMPTY, profile }, [], true).profile!;
  expect(alone.nobody).toBe(true);
  expect(new Set(titles({ ...alone, kept: undefined })).size).toBe(30);
  expect(titles({ ...alone, kept: undefined })).not.toContain("Tell one person who loves you");
  expect(JSON.stringify(planFor({ ...alone, kept: undefined }))).not.toMatch(/loves you|someone you love/);
});

test("adding someone later changes the days ahead, and none already lived", () => {
  const alone = withPeople({ ...EMPTY, profile: { ...profile, startedOn: ago(0) } }, [], true);
  const later = { ...alone, profile: { ...alone.profile!, startedOn: ago(9) } };
  const before = planFor(later.profile).map((s) => s.title);
  const after = withPeople(later, [mum]).profile!;
  expect(after.nobody).toBe(false);
  expect(planFor(after).map((s) => s.title).slice(0, 10)).toEqual(before.slice(0, 10));
  expect(new Set(planFor(after).map((s) => s.title)).size).toBe(30);
});
