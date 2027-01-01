/*
 * What the community keeps, and the only way to reach it. There are two stores:
 * Postgres for real use, and this file's `memory` for tests and the demo.
 * tests/community.test.ts runs every rule against both.
 *
 * Times are milliseconds. A name ending in Box holds locked text: see crypt.ts.
 */
import type { Topic } from "../../src/community/topics.ts";

/** Someone who signed in with a code by email. They may also volunteer. */
export interface Account { id: string; emailKey: string; emailBox: string; madeAt: number; seenAt: number; agreedAt: number | null; blockedAt: number | null }
export interface Session { id: string; kind: "person" | "admin"; owner: string; usedAt: number; until: number }
export interface Code { id: string; hash: string; tries: number; until: number }

export type VolunteerState = "applied" | "ready" | "paused" | "turned_down" | "removed";
export type Mood = "fine" | "shaken" | "not_ok";
/** Has the same id as their account. */
export interface Volunteer {
  id: string; name: string; whyBox: string; topics: Topic[]; state: VolunteerState; madeAt: number;
  metAt: number | null; lessons: string[]; agreedAt: number | null; practisedAt: number | null; feedbackBox: string | null;
  onDuty: boolean; seenAt: number; breakUntil: number; lastAt: number;
  /** They've finished a conversation, and haven't said how they are yet. */
  asked: boolean; mood: Mood | null;
}

export interface Admin {
  id: string; emailKey: string; emailBox: string; name: string; owner: boolean; madeAt: number; seenAt: number;
  password: string | null; secretBox: string | null; lastStep: number; tries: number; lockedUntil: number;
}
/** A link that lets a new admin choose a password. Works once. */
export interface Invite { id: string; admin: string; secretBox: string | null; until: number }

export type EndedBy = "person" | "volunteer" | "admin" | "report" | "quiet" | "left" | "closed" | "missed";
export interface Chat {
  id: string; kind: "talk" | "practice"; state: "waiting" | "offered" | "talking" | "ended"; madeAt: number;
  /** Who needs to talk. Nobody in a practice chat, where an admin plays them. */
  account: string | null; nick: string; topics: Topic[]; seenAt: number;
  volunteer: string | null;
  /** In a practice chat, who's playing. In a real one, the admin who took over from the volunteer. */
  admin: string | null;
  /** Volunteers who were offered it and couldn't take it. */
  missed: string[];
  offeredAt: number | null; startedAt: number | null; endedAt: number | null; endedBy: EndedBy | null; lastAt: number;
  /** The danger check noticed something, or it was handed over. */
  heavy: boolean;
  /** They asked for it to be deleted, but a report has to be dealt with first. */
  forget: boolean;
}
export type By = "person" | "volunteer" | "admin" | "note";
export interface Message { id: string; chat: string; n: number; by: By; box: string; at: number }

export type AlertKind = "handover" | "danger" | "filter" | "dropped";
export interface Alert { id: string; chat: string; kind: AlertKind; at: number; doneAt: number | null }
export interface Report { id: string; chat: string | null; against: "volunteer" | "person"; volunteer: string; account: string; whyBox: string | null; at: number; doneAt: number | null; verdict: "carry_on" | "stop" | null }
/** An admin may read this conversation, for now. */
export interface Look { id: string; chat: string; admin: string; until: number }
export interface Block { id: string; account: string; volunteer: string; at: number }
/** There's one of these. */
export interface Desk { id: string; openUntil: number; nextOpen: number | null; tidiedAt: number; sweptAt: number }
/** The record of what admins did. The database refuses to change or delete one. */
export interface Entry { id: string; n: number; at: number; who: string; what: string; hash: string }

export interface Rows {
  accounts: Account; sessions: Session; codes: Code; volunteers: Volunteer; admins: Admin; invites: Invite; chats: Chat; messages: Message;
  alerts: Alert; reports: Report; looks: Look; blocks: Block; desk: Desk; record: Entry;
}
export type Name = keyof Rows;

type Test<V> = V | { below: number } | { above: number } | { not: V } | { in: readonly V[] };
export type Where<R> = { [K in keyof R]?: Test<R[K]> };
export interface Table<R> {
  get(id: string): Promise<R | null>;
  find(where?: Where<R>, o?: { by?: keyof R & string; last?: boolean; limit?: number }): Promise<R[]>;
  count(where?: Where<R>): Promise<number>;
  add(row: R): Promise<R>;
  set(id: string, change: Partial<R>): Promise<void>;
  drop(where: Where<R>): Promise<number>;
}
export type Tables = { [K in Name]: Table<Rows[K]> };

export interface Store {
  /**
   * Changes things. One piece of work at a time, all of it or none of it, so a
   * rule never has to wonder whether someone else got there first. That's good
   * for hundreds of changes a second, far more than this needs.
   */
  run<T>(work: (t: Tables) => Promise<T>): Promise<T>;
  /** Only looks. */
  read<T>(work: (t: Tables) => Promise<T>): Promise<T>;
  /** Counts a try, and says how many there have been in this stretch of time. */
  hit(key: string, now: number, ms: number): Promise<number>;
  /** Forgets every count that has run out. */
  clear(now: number): Promise<void>;
}

export const DESK: Desk = { id: "desk", openUntil: 0, nextOpen: null, tidiedAt: 0, sweptAt: 0 };

export const isTest = (v: unknown): v is { below?: number; above?: number; not?: unknown; in?: unknown[] } => typeof v === "object" && v !== null && !Array.isArray(v);
function fits(value: unknown, want: unknown): boolean {
  if (!isTest(want)) return value === want;
  if (want.in) return want.in.includes(value);
  if (want.below !== undefined) return typeof value === "number" && value < want.below;
  if (want.above !== undefined) return typeof value === "number" && value > want.above;
  return value !== want.not;
}

export function memory(): Store {
  const names: Name[] = ["accounts", "sessions", "codes", "volunteers", "admins", "invites", "chats", "messages", "alerts", "reports", "looks", "blocks", "desk", "record"];
  let all = new Map<Name, Map<string, unknown>>(names.map((n) => [n, new Map()]));
  all.get("desk")!.set("desk", { ...DESK });
  const hits = new Map<string, { n: number; until: number }>();
  let line: Promise<unknown> = Promise.resolve();

  const table = <R extends { id: string }>(name: Name): Table<R> => {
    const rows = () => all.get(name) as Map<string, R>;
    const match = (where: Where<R> = {}) => [...rows().values()].filter((r) => Object.entries(where).every(([k, v]) => fits(r[k as keyof R], v)));
    return {
      get: async (id) => structuredClone(rows().get(id) ?? null),
      find: async (where, { by, last, limit } = {}) => {
        const found = match(where);
        if (by) found.sort((a, b) => (Number(a[by]) - Number(b[by])) * (last ? -1 : 1));
        return structuredClone(found.slice(0, limit));
      },
      count: async (where) => match(where).length,
      add: async (row) => { rows().set(row.id, structuredClone(row)); return row; },
      set: async (id, change) => { const row = rows().get(id); if (row) rows().set(id, { ...row, ...structuredClone(change) }); },
      drop: async (where) => { const gone = match(where); for (const r of gone) rows().delete(r.id); return gone.length; },
    };
  };
  const tables = Object.fromEntries(names.map((n) => [n, table(n)])) as unknown as Tables;

  const queue = <T>(work: () => Promise<T>): Promise<T> => {
    const turn = line.then(work);
    line = turn.catch(() => {});
    return turn;
  };
  return {
    run: (work) => queue(async () => {
      const before = structuredClone(all);
      try { return await work(tables); } catch (e) { all = before; throw e; }
    }),
    read: (work) => queue(() => work(tables)),
    hit: async (key, now, ms) => {
      const h = hits.get(key);
      const next = h && h.until > now ? { ...h, n: h.n + 1 } : { n: 1, until: now + ms };
      hits.set(key, next);
      return next.n;
    },
    clear: async (now) => { for (const [k, h] of hits) if (h.until <= now) hits.delete(k); },
  };
}
