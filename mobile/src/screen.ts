import { SystemBars, SystemBarsStyle } from "@capacitor/core";
import { Shell } from "./shell.ts";

/** The landing page and the helplines hold nothing private, and someone may want a picture of a number. */
const OPEN = ["about", "help"];
/** Where one tap can delete or replace everything. */
const GUARDED = ["yours", "backup"];
export function careFor(hash: string): { hidden: boolean; guarded: boolean } {
  const screen = hash.slice(1) || "about";
  return { hidden: !OPEN.includes(screen), guarded: GUARDED.includes(screen) };
}

/**
 * The clock and battery have to be readable against whichever sky is behind
 * them. On older versions of Android they sit on a night-blue strip instead.
 */
export const barsFor = (sky: string | undefined, onSky: boolean): SystemBarsStyle =>
  (onSky && (sky === "morning" || sky === "day") ? SystemBarsStyle.Light : SystemBarsStyle.Dark);

/** The keyboard is up when the page has lost a good part of its height. */
export const isTyping = (tallest: number, now: number): boolean => tallest - now > 140;

/** Beyond double, a line only holds a word or two. */
export const textScale = (scale: number): number => Math.min(2, Math.max(0.85, scale || 1));

/** Neither phone passes its text size on to a page in the same way, so we ask, and grow everything with it. */
export async function followTextSize(): Promise<void> {
  const { scale } = await Shell.textSize().catch(() => ({ scale: 1 }));
  const html = document.documentElement;
  html.style.setProperty("--text-scale", String(textScale(scale)));
  html.toggleAttribute("data-big", scale > 1.1);
}

declare global {
  interface Window {
    /** Android's back gesture. False when there's nowhere to go back to, and the app should step aside. */
    stepBack?: () => boolean;
  }
}

export function followThePhone(): void {
  const html = document.documentElement;

  // nav.ts numbers every step, and the landing page is 0.
  window.stepBack = () => {
    const { depth = 0 } = (history.state ?? {}) as { depth?: number };
    if (depth > 0) history.back();
    return depth > 0;
  };

  const care = () => void Shell.screen(careFor(location.hash)).catch(() => {});
  addEventListener("hashchange", care);
  care();

  const notch = Object.assign(document.createElement("i"), { className: "phone-notch", ariaHidden: "true" });
  document.body.append(notch);
  const bars = () => void SystemBars.setStyle({ style: barsFor(html.dataset.sky, notch.offsetHeight > 0) }).catch(() => {});
  new MutationObserver(bars).observe(html, { attributeFilter: ["data-sky"] });
  new ResizeObserver(bars).observe(notch);
  bars();

  const view = window.visualViewport!;
  const tallest = new Map<number, number>(); // One for each way of holding it.
  const typing = () => {
    const width = Math.round(view.width);
    tallest.set(width, Math.max(tallest.get(width) ?? 0, view.height));
    html.toggleAttribute("data-typing", isTyping(tallest.get(width)!, view.height));
  };
  view.addEventListener("resize", typing);
  typing();
}
