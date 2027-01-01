import { useSyncExternalStore } from "react";
import type { Country } from "./helplines.ts";
import { native } from "./native.ts";
import type { Answers } from "./personal.ts";
import { clearDrafts } from "./nav.ts";

/** Everything here lives in this browser, or on this phone. Nothing is uploaded. */
export type Weight = "job" | "home" | "friends" | "afraid" | "family";
export type Felt = "lighter" | "same" | "heavier";
export type Tool = "pause" | "talk" | "calm" | "untangle" | "write" | "people" | "setoff" | "someone";

export interface Profile {
  /** Missing for people who started before there was a survey. */
  answers?: Answers;
  /** Steps for days already lived, so new answers never rewrite the past. */
  kept?: string[];
  startedOn: string; // first day in Strings
  weights: Weight[];
  country: Country;
  /** They said they can't think of anyone to talk to right now. */
  nobody?: boolean;
}
/** `known` means they said somebody knows how heavy that day was. */
export interface CheckIn { date: string; mood: number; note: string; known?: boolean }
export interface Page { id: string; kind: "them" | "me" | "facts" | "dream"; text: string; at: number }
/** Something put down at night, to look at in daylight. "plan" is a wish to make a plan for bad nights. */
export interface Parked { id: string; kind: "worry" | "dream" | "plan"; text: string; at: number }
/** Someone they're comfortable talking to. The number is optional. */
export interface Ally { name: string; phone: string }
/** Made on a calmer day, for a bad night. Saved as they go, so any part may be empty. */
export interface Plan { helps: string[]; people: Ally[]; away: string[]; line: string; at: number }
export interface Outcome { tool: Tool; felt: Felt; at: number }
export interface Wave { kind: "text" | "look"; rode: boolean; at: number }
export interface ChatTurn { role: "user" | "assistant"; content: string }

export interface State {
  v: 1;
  profile: Profile | null;
  checkIns: CheckIn[];
  pages: Page[];
  outcomes: Outcome[];
  waves: Wave[];
  stepsDone: number[];
  chat: ChatTurn[];
  /** People they can talk to about this. Never sent anywhere. */
  people: Ally[];
  parked: Parked[];
  /** A pause in progress, kept here so it survives leaving the screen. */
  pause: { kind: Wave["kind"]; until: number } | null;
  plan: Plan | null;
  /** Apps where they've muted their ex. */
  muted: string[];
  /** When they last saved a backup. */
  savedAt: number | null;
  /** In the phone apps, they've said yes to sending what they type to an AI. */
  agreed?: boolean;
}

export const EMPTY: State = {
  v: 1, profile: null, checkIns: [], pages: [], outcomes: [], waves: [], stepsDone: [], chat: [], people: [], parked: [], pause: null,
  plan: null, muted: [], savedAt: null,
};
const KEY = "strings.v1";

/** Up to version 0.8, people were only names, and any numbers were in the plan. */
export const numbered = (people: Ally[], plan?: Plan | null): Ally[] =>
  people.map((p) => ({ name: p.name, phone: p.phone || plan?.people.find((a) => a.name === p.name)?.phone || "" }));
export const upgrade = (old: State): State => {
  const people = ((old.people ?? []) as (Ally | string)[]).map((p) => (typeof p === "string" ? { name: p, phone: "" } : p));
  return { ...EMPTY, ...old, people: numbered(people, old.plan) };
};

function load(): State {
  try {
    const raw = native ? native.saved : localStorage.getItem(KEY);
    if (raw) return upgrade(JSON.parse(raw) as State);
  } catch {
    // Storage blocked or damaged: carry on in memory.
  }
  return EMPTY;
}

let state: State = load();
const listeners = new Set<() => void>();

export function update(fn: (s: State) => State): void {
  state = fn(state);
  try {
    const text = JSON.stringify(state);
    if (native) native.save(text);
    else localStorage.setItem(KEY, text);
  } catch {
    // Private mode or full storage: the session still works.
  }
  listeners.forEach((l) => l());
}

export function wipe(): void {
  clearDrafts();
  state = EMPTY;
  try {
    if (native) native.erase();
    else localStorage.removeItem(KEY);
  } catch {
    // Nothing was stored.
  }
  listeners.forEach((l) => l());
}

export function useStore(): State {
  return useSyncExternalStore(
    (l) => { listeners.add(l); return () => listeners.delete(l); },
    () => state,
  );
}

/** Local calendar date. toISOString() would be a day out for much of the world. */
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function daysBetween(from: string, to: string): number {
  const at = (s: string) => {
    const [y, m, d] = s.split("-").map(Number);
    return Date.UTC(y!, m! - 1, d!);
  };
  return Math.round((at(to) - at(from)) / 86_400_000);
}

/** Day 1 is the day they opened Strings, however long ago the breakup was. */
export function journeyDay(p: Profile, today = localDate()): number {
  return Math.max(1, daysBetween(p.startedOn, today) + 1);
}

/** Today is one of the two heaviest moods, and as far as we know nobody has been told. */
export function heavyAlone(checkIns: CheckIn[], today = localDate()): boolean {
  return checkIns.some((c) => c.date === today && c.mood <= 2 && !c.known);
}

/**
 * Research on people who ruminate found that repeatedly writing about the
 * feelings of a separation went worse for them than writing plain facts about
 * the day. After three letters to an ex within a week, offer the plainer kind.
 */
export function shouldSuggestFacts(pages: Page[], now = Date.now()): boolean {
  const week = now - 7 * 86_400_000;
  return pages.filter((p) => p.kind === "them" && p.at > week).length >= 3;
}
