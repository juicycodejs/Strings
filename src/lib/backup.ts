import { HELP, type Country } from "./helplines.ts";
import { native } from "./native.ts";
import { withPeople } from "./people.ts";
import type { Help, Since, Slot, Trigger } from "./personal.ts";
import {
  EMPTY, daysBetween, localDate, numbered,
  type Ally, type ChatTurn, type CheckIn, type Felt, type Outcome, type Page, type Parked, type Plan, type Profile, type State, type Tool, type Wave, type Weight,
} from "./store.ts";

/*
 * Browsers can throw away what a site has saved. On an iPhone, Safari may do it
 * after a week without a visit. A backup is a plain file the person keeps.
 */

export const fileName = (now = new Date()): string => `strings-backup-${localDate(now)}.json`;

/** Everything except a pause that's running right now, and a yes that was given on this phone. */
export function makeBackup(s: State, now = new Date()): string {
  const { pause: _, agreed: __, ...state } = s;
  return JSON.stringify({ app: "Strings", savedAt: now.toISOString(), state }, null, 1);
}

/* ---- Reading one back. A file can hold anything, so each piece is checked. ---- */

type Bag = Record<string, unknown>;
const bag = (x: unknown): Bag | null => (typeof x === "object" && x !== null && !Array.isArray(x) ? (x as Bag) : null);
const words = (x: unknown, max: number): string | null => (typeof x === "string" ? x.slice(0, max) : null);
const time = (x: unknown): number | null => (typeof x === "number" && Number.isFinite(x) && x > 0 && x < 8.64e15 ? x : null);
const day = (x: unknown): string | null => (typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x) && !Number.isNaN(Date.parse(x)) ? x : null);
const one = <T extends string>(x: unknown, all: readonly T[]): T | null => (all.includes(x as T) ? (x as T) : null);
const list = <T>(x: unknown, read: (item: unknown) => T | null, max: number): T[] =>
  (Array.isArray(x) ? x.slice(0, max) : []).map(read).filter((v): v is T => v !== null);
const unique = <T>(xs: T[], key: (x: T) => unknown = (x) => x): T[] => [...new Map(xs.map((x) => [key(x), x])).values()];

const WEIGHTS: readonly Weight[] = ["job", "home", "friends", "afraid", "family"];
const SINCE: readonly Since[] = ["days", "weeks", "months", "longer"];
const SLOTS: readonly Slot[] = ["morning", "day", "evening", "night"];
const TRIGGERS: readonly Trigger[] = ["couples", "songs", "profile", "alone", "work"];
const HELPS: readonly Help[] = ["people", "writing", "busy", "quiet", "laughing"];
const TOOLS: readonly Tool[] = ["pause", "talk", "calm", "untangle", "write", "people", "setoff", "someone"];
const FELT: readonly Felt[] = ["lighter", "same", "heavier"];
const PAGES: readonly Page["kind"][] = ["them", "me", "facts", "dream"];
const PARKED: readonly Parked["kind"][] = ["worry", "dream", "plan"];

function readProfile(x: unknown): Profile | null {
  const p = bag(x);
  const startedOn = day(p?.startedOn);
  if (!p || !startedOn) return null;
  const a = bag(p.answers);
  return {
    startedOn,
    weights: unique(list(p.weights, (w) => one(w, WEIGHTS), 20)),
    country: one(p.country, Object.keys(HELP) as Country[]) ?? "OTHER",
    ...(a && {
      answers: {
        since: one(a.since, SINCE),
        hard: unique(list(a.hard, (v) => one(v, SLOTS), 20)),
        triggers: unique(list(a.triggers, (v) => one(v, TRIGGERS), 20)),
        helps: unique(list(a.helps, (v) => one(v, HELPS), 20)),
      },
    }),
    ...(Array.isArray(p.kept) && { kept: list(p.kept, (t) => words(t, 120), 30) }),
    ...(p.nobody === true && { nobody: true }),
  };
}

const readCheckIn = (x: unknown): CheckIn | null => {
  const c = bag(x);
  const date = day(c?.date);
  const mood = c?.mood;
  return c && date && typeof mood === "number" && [1, 2, 3, 4, 5].includes(mood) ? { date, mood, note: words(c.note, 1000) ?? "", ...(c.known === true && { known: true }) } : null;
};
const written = <K extends string>(kinds: readonly K[]) => (x: unknown): { id: string; kind: K; text: string; at: number } | null => {
  const p = bag(x);
  const kind = one(p?.kind, kinds);
  const text = words(p?.text, 100_000);
  const at = time(p?.at);
  return p && kind && text !== null && at ? { id: words(p.id, 80) || `${kind}-${at}`, kind, text, at } : null;
};
const readOutcome = (x: unknown): Outcome | null => {
  const o = bag(x);
  const tool = one(o?.tool, TOOLS);
  const felt = one(o?.felt, FELT);
  const at = time(o?.at);
  return tool && felt && at ? { tool, felt, at } : null;
};
const readWave = (x: unknown): Wave | null => {
  const w = bag(x);
  const kind = one(w?.kind, ["text", "look"] as const);
  const at = time(w?.at);
  return w && kind && at ? { kind, rode: w.rode === true, at } : null;
};
const readTurn = (x: unknown): ChatTurn | null => {
  const t = bag(x);
  const role = one(t?.role, ["user", "assistant"] as const);
  const content = words(t?.content, 20_000);
  return role && content ? { role, content } : null;
};
/** Up to version 0.8, people were only names. */
const readAlly = (x: unknown): Ally | null => {
  const a = typeof x === "string" ? { name: x } : bag(x);
  const name = words(a?.name, 40);
  return name ? { name, phone: words(a?.phone, 30) ?? "" } : null;
};
function readPlan(x: unknown): Plan | null {
  const p = bag(x);
  if (!p) return null;
  const plan: Plan = {
    helps: unique(list(p.helps, (t) => words(t, 120) || null, 30)),
    people: unique(list(p.people, readAlly, 12), (a) => a.name),
    away: unique(list(p.away, (t) => words(t, 120) || null, 30)),
    line: words(p.line, 500) ?? "",
    at: time(p.at) ?? 1,
  };
  return plan.helps.length + plan.people.length + plan.away.length + plan.line.length ? plan : null;
}

export interface Backup { state: State; savedAt: number | null }

/** Null if it isn't one of ours. Also reads the text "Copy everything" gives. */
export function readBackup(raw: string): Backup | null {
  let x: Bag | null;
  try {
    x = bag(JSON.parse(raw));
  } catch {
    return null;
  }
  if (!x) return null;
  const s = bag(x.state) ?? x;
  const plan = readPlan(s.plan);
  const state: State = {
    ...EMPTY,
    profile: readProfile(s.profile),
    checkIns: unique(list(s.checkIns, readCheckIn, 5000), (c) => c.date),
    pages: unique(list(s.pages, written(PAGES), 5000), (p) => p.id),
    outcomes: list(s.outcomes, readOutcome, 5000),
    waves: list(s.waves, readWave, 5000),
    stepsDone: unique(list(s.stepsDone, (d) => (typeof d === "number" && Number.isInteger(d) && d >= 1 && d <= 30 ? d : null), 100)),
    chat: list(s.chat, readTurn, 2000),
    people: numbered(unique(list(s.people, readAlly, 12), (a) => a.name), plan),
    parked: unique(list(s.parked, written(PARKED), 500), (p) => p.id),
    plan,
    muted: unique(list(s.muted, (m) => words(m, 20) || null, 30)),
  };
  if (!contents(state).length && !state.profile) return null;
  const saved = typeof x.savedAt === "string" ? time(Date.parse(x.savedAt)) : null;
  return { state, savedAt: saved };
}

/* ---- Putting it together ---- */

const many = (n: number, thing: string): string => `${n} ${thing}${n === 1 ? "" : "s"}`;

/** What someone would miss, in words. */
export function contents(s: State): string[] {
  return [
    s.pages.length && many(s.pages.length, "page") + " you wrote",
    s.checkIns.length && many(s.checkIns.length, "check-in"),
    s.parked.length && many(s.parked.length, "thought") + " left for morning",
    s.people.length && (s.people.length === 1 ? "1 person" : `${s.people.length} people`),
    s.chat.length > 0 && "a chat with Twine",
    s.plan && "your plan for bad nights",
  ].filter((x): x is string => Boolean(x));
}

export const inWords = (xs: string[]): string => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/**
 * Adds a backup to what's already here. Nothing written in this browser is
 * lost: where both have the same thing, the one here stays.
 */
export function merge(here: State, old: State): State {
  const older = old.profile && (!here.profile || old.profile.startedOn < here.profile.startedOn);
  const sameStart = here.profile?.startedOn === old.profile?.startedOn;
  const byTime = <T extends { at: number }>(xs: T[], key: (x: T) => unknown) => unique(xs, key).sort((a, b) => a.at - b.at);
  const people = [
    ...here.people.map((p) => ({ ...p, phone: p.phone || old.people.find((o) => o.name === p.name)?.phone || "" })),
    ...old.people.filter((o) => !here.people.some((p) => p.name === o.name)),
  ];
  const both: State = {
    ...here,
    // The journey that began first carries on, with its own steps and ticks.
    profile: older ? old.profile : here.profile,
    stepsDone: sameStart ? unique([...here.stepsDone, ...old.stepsDone]) : older ? old.stepsDone : here.stepsDone,
    checkIns: unique([...old.checkIns, ...here.checkIns], (c) => c.date).sort((a, b) => daysBetween(b.date, a.date)),
    pages: byTime([...old.pages, ...here.pages], (p) => p.id),
    parked: byTime([...old.parked, ...here.parked], (p) => p.id),
    outcomes: byTime([...old.outcomes, ...here.outcomes], (o) => `${o.tool} ${o.at}`),
    waves: byTime([...old.waves, ...here.waves], (w) => `${w.kind} ${w.at}`),
    chat: here.chat.length ? here.chat : old.chat,
    plan: !here.plan || (old.plan && old.plan.at > here.plan.at) ? old.plan : here.plan,
    muted: unique([...here.muted, ...old.muted]),
  };
  // Someone they'd saved means there is somebody after all.
  return withPeople(both, people, both.profile?.nobody);
}

/* ---- Handing the file over ---- */

interface Downloads { save(file: { filename: string; data: string }): Promise<unknown> }
export type Saved = "saved" | "stopped" | "blocked";

/** In a claude.ai preview the page has to ask before it can save a file. Ask early, so the button is quick. */
export const previewDownloads = (): Promise<Downloads | null> =>
  window.claude?.use?.("downloads").then((d) => d as Downloads | null, () => null) ?? Promise.resolve(null);

export async function hand(name: string, data: string): Promise<Saved> {
  if (native) return native.hand(name, data);
  if (window.claude?.use) {
    const downloads = await previewDownloads();
    if (!downloads) return "blocked";
    return downloads.save({ filename: name, data }).then(() => "saved" as const, (e: { code?: string }) => (e?.code === "declined" ? "stopped" as const : "blocked" as const));
  }
  const file = new File([data], name, { type: name.endsWith(".txt") ? "text/plain" : "application/json" });
  // Phones do this best through the share sheet: Files, email, a message to yourself.
  if (matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return "saved";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "stopped";
    }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return "saved";
}

/** Any browser on an iPhone or iPad. */
export const onApplePhone = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const onHomeScreen = (): boolean =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
