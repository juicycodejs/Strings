import { useSyncExternalStore } from "react";

/*
 * Strings runs in a browser, and inside the phone apps in /mobile. A phone app
 * hands in its own way of doing these few things before anything else starts.
 * In a browser `native` stays null and none of this is used.
 */
export interface Native {
  /** Everything they've written, as it was when the app opened. */
  saved: string | null;
  save(text: string): void;
  erase(): void;
  copy(text: string): Promise<void>;
  /** Offers them a file, to keep wherever they choose. */
  hand(name: string, text: string): Promise<"saved" | "stopped" | "blocked">;
  /** The address of Twine's server. */
  server: string;
}
export let native: Native | null = null;
export const runInside = (app: Native): void => { native = app; };

/** Where their words are, for use in a sentence: "They stay in this browser." */
export const here = (): string => (native ? "on this phone" : "in this browser");
export const place = (): string => (native ? "this phone" : "this browser");

export const copy = (text: string): Promise<void> => (native ? native.copy(text) : navigator.clipboard.writeText(text));

/**
 * Whether Twine can be used. "off" means there's no server, or it has been
 * switched off. "old" means this version of the app may no longer reach it.
 * A browser finds out by asking, so there it's always "on".
 */
export type Twine = "on" | "off" | "old";
let twine: Twine = "on";
const watching = new Set<() => void>();
export function setTwine(now: Twine): void {
  twine = now;
  watching.forEach((w) => w());
}
export const useTwine = (): Twine => useSyncExternalStore((w) => { watching.add(w); return () => watching.delete(w); }, () => twine);
