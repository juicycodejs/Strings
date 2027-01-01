import { useEffect, useRef, useState } from "react";
import { settle } from "./sky.ts";

/**
 * Every screen, and every step inside a screen, is a real history entry. So the
 * Back button in the app, the browser's and the phone's all do the same thing.
 */
interface Entry { depth?: number; step?: string }
const entry = (): Entry => (history.state as Entry | null) ?? {};

let depth = 0;

/**
 * Opening Strings starts at the landing page, for everyone, every time. That
 * includes a fresh visit to an address that ends in #home. Reloading, or coming
 * back to a tab the phone put to sleep, carries on where they were.
 */
export function startAtTheFront(): void {
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  if (location.hash === "#home" && visit?.type === "navigate") history.replaceState(history.state, "", location.pathname + location.search);
}

/** Numbers each new entry, so we know whether there's anywhere to go back to. */
export function track(): void {
  const e = entry();
  if (e.depth === undefined) history.replaceState({ ...e, depth: ++depth }, "");
  else depth = e.depth;
}

export function startTracking(): () => void {
  const e = entry();
  depth = e.depth ?? 0;
  history.replaceState({ ...e, depth }, "");
  addEventListener("popstate", track);
  addEventListener("hashchange", track);
  return () => {
    removeEventListener("popstate", track);
    removeEventListener("hashchange", track);
  };
}

export function goBack(): void {
  if ((entry().depth ?? 0) > 0) history.back();
  else location.hash = "home"; // Opened straight onto this screen.
}

/** Tapping the tab you're already on returns to its first step. */
export function restart(): void {
  if (entry().step !== undefined) history.back();
}

/** Where they are now, to come back to. */
export const placeNow = (): number => entry().depth ?? 0;
/** Back to an earlier place in one go, once the steps since then are finished with. */
export function returnTo(place: number): void {
  const steps = placeNow() - place;
  if (steps > 0) history.go(-steps);
}

/** Starts a new view at the top, and takes a screen reader there too. */
function arrive(): void {
  scrollTo(0, 0);
  settle();
  document.querySelector("main")?.focus({ preventScroll: true });
}

/** For whatever swaps the view without a step: moving between screens, or starting the ten minutes. */
export function useArrival(view: string): void {
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else arrive();
  }, [view]);
}

/**
 * Which step of a screen is showing. Use `replace` when a step is finished and
 * going back to it would make no sense, such as a breathing exercise.
 */
export function useStep(first: string): [string, (next: string, opts?: { replace?: boolean }) => void] {
  const [step, setStep] = useState(() => entry().step ?? first);
  useEffect(() => {
    const on = () => setStep(entry().step ?? first);
    addEventListener("popstate", on);
    return () => removeEventListener("popstate", on);
  }, [first]);
  const go = (next: string, opts: { replace?: boolean } = {}) => {
    if (opts.replace) history.replaceState({ ...entry(), step: next }, "");
    else history.pushState({ step: next, depth: ++depth }, "");
    setStep(next);
    arrive();
  };
  return [step, go];
}

const drafts = new Map<string, string>();
export const clearDrafts = () => drafts.clear();

/** Half-written words, to hand to a new version of the page. Never what they don't say out loud. */
export const takeDrafts = () => Object.fromEntries([...drafts].filter(([id, text]) => text && id !== "unsaid"));
export function giveDrafts(kept: unknown): void {
  if (typeof kept !== "object" || kept === null) return;
  for (const [id, text] of Object.entries(kept)) if (typeof text === "string") drafts.set(id, text);
}

/** Unsaved words survive going back and forth. Held in memory, never stored. */
export function useDraft(id: string): [string, (text: string) => void] {
  const [text, setText] = useState(() => drafts.get(id) ?? "");
  return [text, (t) => { drafts.set(id, t); setText(t); }];
}
