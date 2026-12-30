import { lived } from "./journey.ts";
import { tidy } from "./plan.ts";
import { update, type Ally, type State } from "./store.ts";

export const MOST = 6;
export const NOBODY: Ally = { name: "", phone: "" };

/**
 * Changes who they can talk to. The plan for bad nights follows, so a removed
 * person or an old number can't turn up there. `nobody` means they said they
 * can't think of anyone right now, and it ends when someone is added.
 */
export function withPeople(s: State, people: Ally[], nobody = false): State {
  const none = nobody && people.length === 0;
  const gone = s.people.filter((p) => !people.some((q) => q.name === p.name)).map((p) => p.name);
  const plan = s.plan && tidy({ ...s.plan, people: s.plan.people.filter((a) => !gone.includes(a.name)).map((a) => people.find((p) => p.name === a.name) ?? a) });
  const p = s.profile;
  return { ...s, people, plan, profile: p && Boolean(p.nobody) !== none ? { ...p, kept: lived(p), nobody: none } : p };
}

/** Adding a name that's already there only fills in the number. */
export function join(people: Ally[], { name, phone }: Ally): Ally[] {
  const who = { name: name.trim(), phone: phone.trim() };
  if (!who.name) return people;
  if (!people.some((p) => p.name === who.name)) return [...people, who];
  return people.map((p) => (p.name === who.name ? { ...p, phone: who.phone || p.phone } : p));
}

export const addPerson = (who: Ally) => update((s) => withPeople(s, join(s.people, who)));
export const removePerson = (name: string) => update((s) => withPeople(s, s.people.filter((p) => p.name !== name)));
/** An older plan can hold someone who isn't on the list any more. Giving them a number puts them back. */
export const setPhone = (name: string, phone: string) =>
  update((s) => withPeople(s, s.people.some((p) => p.name === name) ? s.people.map((p) => (p.name === name ? { name, phone } : p)) : [...s.people, { name, phone }]));
export const cannotThink = () => update((s) => withPeople(s, [], true));
