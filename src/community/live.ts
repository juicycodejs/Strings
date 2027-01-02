import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Line } from "../../server/community/rules.ts";
import type { Get } from "../../server/community/web.ts";
import { native } from "../lib/native.ts";
import { ask, whyNot, type Said } from "./api.ts";

/** Keeps asking, and asks at once when they come back to the page or the connection returns. */
export function useLive<T>(question: () => Promise<T>, every: number, key = ""): { now: T | null; failed: Said | null; again: () => Promise<void> } {
  const [state, set] = useState<{ now: T | null; failed: Said | null }>({ now: null, failed: null });
  const latest = useRef(question);
  latest.current = question;
  const go = useRef<() => Promise<void>>(async () => {});
  useEffect(() => {
    let on = true, timer: ReturnType<typeof setTimeout> | undefined, running: Promise<void> | null = null;
    const once = async () => {
      clearTimeout(timer);
      try {
        const now = await latest.current();
        if (on) set({ now, failed: null });
      } catch (e) {
        if (on) set((s) => ({ ...s, failed: whyNot(e) }));
      }
      running = null;
      if (on) timer = setTimeout(() => void go.current(), every);
    };
    // Asked again while it's still asking: wait for that one, then ask afresh.
    go.current = () => (running ? running.then(() => go.current()) : (running = once()));
    void go.current();
    const wake = () => { if (!document.hidden) void go.current(); };
    document.addEventListener("visibilitychange", wake);
    addEventListener("online", wake);
    return () => {
      on = false;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      removeEventListener("online", wake);
    };
  }, [every, key]);
  return { ...state, again: () => go.current() };
}

/** The lines of a conversation. The server only sends the new ones each time. */
export function useLines(): { after: (chat: string | null) => number; take: (chat: string | null, fresh: Line[]) => Line[] } {
  const held = useRef<{ chat: string | null; lines: Line[] }>({ chat: null, lines: [] });
  return {
    after: (chat) => (chat !== null && held.current.chat === chat ? (held.current.lines.at(-1)?.n ?? 0) : 0),
    take: (chat, fresh) => {
      if (held.current.chat !== chat) held.current = { chat, lines: [] };
      const last = held.current.lines.at(-1)?.n ?? 0;
      const news = fresh.filter((l) => l.n > last);
      if (news.length) held.current = { chat, lines: [...held.current.lines, ...news] };
      return held.current.lines;
    },
  };
}

/* ---- Whether the community is there, and whether anyone's in ---- */

export type Status = Get<"status">;
let status: Status | null = null;
/** Who this browser is signed in as. Null means nobody, and undefined means we haven't asked yet. */
export type Me = Get<"me"> | undefined;
let me: Me;
const watching = new Set<() => void>();
const tell = () => watching.forEach((w) => w());
const watch = (w: () => void) => { watching.add(w); return () => { watching.delete(w); }; };

export async function askStatus(): Promise<void> {
  if (native) return; // Not in the phone apps yet: see docs/MOBILE.md.
  // Losing the connection for a moment shouldn't make it vanish. Being switched off should.
  const now = await ask("status").catch(() => undefined) as Status | { on: false } | undefined;
  if (now !== undefined) status = now.on ? now : null;
  tell();
}
/** Null when there's no community here, and then nothing about it shows anywhere. */
export const useStatus = (): Status | null => useSyncExternalStore(watch, () => status);

export async function askMe(): Promise<Me> {
  me = await ask("me").catch(() => me ?? null);
  tell();
  return me;
}
export const setMe = (now: Me): void => { me = now; tell(); };
export const useMe = (): Me => useSyncExternalStore(watch, () => me);

/** Starts when the app does, then once a minute. */
export function startAsking(): () => void {
  void askStatus().then(() => { if (status) void askMe(); });
  const timer = setInterval(() => { if (!document.hidden && status) void askStatus(); }, 60_000);
  const wake = () => { if (!document.hidden && status) void askStatus(); };
  document.addEventListener("visibilitychange", wake);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", wake); };
}

/* ---- Words for times ---- */

/** "midnight", "9:30pm" */
export function hour(at: number): string {
  const d = new Date(at);
  if (d.getHours() === 0 && d.getMinutes() === 0) return "midnight";
  return `${d.getHours() % 12 || 12}${d.getMinutes() ? `:${String(d.getMinutes()).padStart(2, "0")}` : ""}${d.getHours() < 12 ? "am" : "pm"}`;
}
/** The next whole hours, starting at least 15 minutes from now. Counted on their own clock: India is five and a half hours from UTC, so a whole hour there isn't one here. */
export function hoursAhead(count: number, now = Date.now()): number[] {
  const first = new Date(now + 15 * 60_000);
  if (first.getMinutes() || first.getSeconds() || first.getMilliseconds()) first.setHours(first.getHours() + 1, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => first.getTime() + i * 3_600_000);
}
/** "today at 9pm", "on Friday 8 January at 9pm" */
export function when(at: number, now = Date.now()): string {
  const d = new Date(at);
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000);
  const day = days === 0 ? "today" : days === 1 ? "tomorrow" : days === -1 ? "yesterday" : `on ${d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}`;
  return `${day} at ${hour(at)}`;
}
