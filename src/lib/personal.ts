import type { Outcome, Profile } from "./store.ts";

export type Slot = "morning" | "day" | "evening" | "night";
export type Since = "days" | "weeks" | "months" | "longer";
export type Trigger = "couples" | "songs" | "profile" | "alone" | "work";
export type Help = "people" | "writing" | "busy" | "quiet" | "laughing";
export type Need = "night" | "people" | "setoff" | "pause" | "talk" | "calm" | "untangle" | "write" | "someone";

export interface Answers { since: Since | null; hard: Slot[]; triggers: Trigger[]; helps: Help[] }
export const NO_ANSWERS: Answers = { since: null, hard: [], triggers: [], helps: [] };

export function slotAt(d = new Date()): Slot {
  const h = d.getHours();
  return h >= 22 || h < 5 ? "night" : h < 11 ? "morning" : h < 17 ? "day" : "evening";
}

/** Order for someone who has told us nothing. */
const DAY: Need[] = ["pause", "setoff", "people", "talk", "calm", "untangle", "write", "night"];
const NIGHT: Need[] = ["night", "people", "pause", "talk", "calm", "untangle", "write", "setoff"];

const BY_HELP: Record<Help, Partial<Record<Need, number>>> = {
  people: { people: 5 },
  writing: { write: 5 },
  busy: { untangle: 5 },
  quiet: { calm: 5 },
  laughing: { talk: 4 },
};
const BY_TRIGGER: Record<Trigger, Partial<Record<Need, number>>> = {
  couples: { setoff: 4 },
  songs: { setoff: 3 },
  profile: { pause: 4 },
  alone: { people: 2, talk: 2, untangle: 1 },
  work: { talk: 2, calm: 1 },
};

/**
 * Puts what someone needs first. Starts from the time of day, moves things up
 * for each answer, then adjusts to what has left them lighter or heavier.
 * Everything stays reachable: an answer changes the order, never what's there.
 * `someone` says whether volunteers are in right now. Without a community it's null.
 */
export function rankNeeds(a: Answers, slot: Slot, outcomes: Pick<Outcome, "tool" | "felt">[] = [], someone: "in" | "out" | null = null): { first: Need[]; more: Need[] } {
  const base = slot === "night" ? NIGHT : DAY;
  const score = new Map(base.map((n, i) => [n, base.length - i]));
  const add = (n: Need, by: number) => score.set(n, score.get(n)! + by);

  // What helps matters most in the hours they said are hardest.
  const weight = a.hard.includes(slot) ? 1.5 : 1;
  for (const h of a.helps) for (const [n, by] of Object.entries(BY_HELP[h])) add(n as Need, by * weight);
  for (const t of a.triggers) for (const [n, by] of Object.entries(BY_TRIGGER[t])) add(n as Need, by);

  const learned = new Map<Need, number>();
  for (const o of outcomes) learned.set(o.tool, (learned.get(o.tool) ?? 0) + (o.felt === "lighter" ? 1 : o.felt === "heavier" ? -1.5 : 0));
  for (const [n, by] of learned) if (score.has(n)) add(n, Math.max(-6, Math.min(4, by)));

  if (slot === "night") add("night", 20); // At night, sleep always comes first.
  const order = [...base].sort((x, y) => score.get(y)! - score.get(x)!);
  // Beside their own people while volunteers are in, and out of the way when they aren't.
  if (someone) order.splice(someone === "in" ? order.indexOf("people") + 1 : order.length, 0, "someone");
  return { first: order.slice(0, 4), more: order.slice(4) };
}

const HARD_LINE: Record<Slot, string> = {
  morning: "Mornings are the hard part. Start small.",
  day: "Daytime’s the hard part. One hour at a time.",
  evening: "This is your hard part of the day. You planned for it.",
  night: "Nights are the hard part. You’re not doing this one alone.",
};

/** The line under the day count. Falls back to how far along they are. */
export function headline(a: Answers, slot: Slot, day: number): string {
  if (a.hard.includes(slot)) return HARD_LINE[slot];
  if (slot === "night") return "It’s louder in the dark.";
  if (day <= 3) return a.since === "longer" || a.since === "months" ? "It’s still heavy, and you’re still here." : "All knots. Just get through today.";
  if (day <= 10) return "Still tangled, and that’s normal.";
  if (day <= 20) return "There’s some slack in it now.";
  if (day < 30) return "Look how much has come loose.";
  return "Mostly thread now, hardly any knot.";
}

export const answersOf = (p: Profile): Answers => ({ ...NO_ANSWERS, ...p.answers });
export const answered = (a: Answers): boolean => a.since !== null || a.hard.length + a.triggers.length + a.helps.length > 0;
