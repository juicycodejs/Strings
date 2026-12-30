import { registerPlugin } from "@capacitor/core";

/** The part each phone does for itself, written in Kotlin and in Swift. Both offer exactly this. */
export interface ShellPlugin {
  /** Unlocks what was saved. Fails if this phone's key doesn't open it any more. */
  open(): Promise<{ text: string | null }>;
  save(o: { text: string }): Promise<void>;
  /** Deletes the words, and the key that locked them. */
  erase(): Promise<void>;
  /**
   * `hidden` keeps the screen out of the app switcher, screenshots and recordings.
   * `guarded` ignores taps that came through another app's window.
   */
  screen(o: { hidden: boolean; guarded: boolean }): Promise<void>;
  /** The colours at the edges of the sky, for the places a page can't reach: `top` behind the clock on older Androids, and `low` behind the corners of an iPhone's keyboard. */
  sky(o: { top: number; low: number }): Promise<void>;
  /** How big they like their text, chosen in the phone's settings. 1 is the usual size. */
  textSize(): Promise<{ scale: number }>;
  copy(o: { text: string }): Promise<void>;
  /** Lets them choose where a file goes. `saved` is false if they changed their mind. */
  hand(o: { name: string; text: string }): Promise<{ saved: boolean }>;
}

export const Shell = registerPlugin<ShellPlugin>("Shell", import.meta.env.MODE === "check" ? { web: () => import("./stand-in.ts").then((m) => m.standIn) } : {});
