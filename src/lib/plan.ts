import { update, type Plan, type State } from "./store.ts";

/*
 * Our own short set of questions, not a clinical safety plan. The best-known
 * form, Stanley-Brown, can't be put in an app without written permission.
 * See docs/SAFETY.md before changing the wording.
 */

export const BLANK: Plan = { helps: [], people: [], away: [], line: "", at: 0 };

/** Things to do alone. Some are tools in the app. */
export const HELPS: { label: string; to?: string }[] = [
  { label: "Breathe with the string", to: "calm" },
  { label: "The untangling puzzle", to: "untangle" },
  { label: "Write it down and leave it", to: "night" },
  { label: "A hot shower" },
  { label: "Cold water on my face" },
  { label: "A lamp on and something dull to watch" },
];
/** Handled with more care than the rest: it brings up people to call. */
export const HARM = "Anything I could hurt myself with";
export const AWAY = ["Alcohol", "Their number", "Our old photos", "The app I check them on", HARM];
export const LINES = [
  "You’ve had nights like this before. They end.",
  "Don’t decide anything tonight.",
  "It’s loud now. It’ll be quieter by breakfast.",
];

export const toolFor = (help: string): string | undefined => HELPS.find((h) => h.label === help)?.to;

/** An empty plan is no plan. */
export const tidy = (p: Plan): Plan | null => (p.helps.length || p.people.length || p.away.length || p.line.trim() ? p : null);

/** Every change is kept straight away, so a half-made plan still helps. Emptying it removes it. */
export function setPlan(part: Partial<Plan>): void {
  update((s) => ({ ...s, plan: tidy({ ...BLANK, ...s.plan, ...part, at: Date.now() }) }));
}

/** Shown first at night, and on a day someone called unbearable. */
export const wantsPlan = (s: State, night: boolean, today: string): boolean =>
  s.plan !== null && (night || s.checkIns.some((c) => c.date === today && c.mood === 1));
