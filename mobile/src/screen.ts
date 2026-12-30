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

/** The clock and battery have to be readable against whichever sky is behind them. */
export const barsFor = (sky: string | undefined): SystemBarsStyle => (sky === "morning" || sky === "day" ? SystemBarsStyle.Light : SystemBarsStyle.Dark);

const numbers = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).map(Number);

/**
 * The colour of the sky in the middle of an edge, as the single number both
 * phones understand. It's worked out the way styles.css draws it: one colour,
 * with a glow over it that fades out 56rem to the side and 40rem up and down.
 */
export function skyAt(edge: string, glow: string, across: number, down: number): number {
  const [r = 0, g = 0, b = 0, a = 1] = numbers(glow);
  const strength = a * Math.max(0, 1 - Math.hypot(across / 56, down / 40));
  const [red, green, blue] = numbers(edge).map((c, i) => Math.round(c + ([r, g, b][i]! - c) * strength)) as [number, number, number];
  return (255 << 24) | (red << 16) | (green << 8) | blue;
}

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

  // The page eases from one sky to the next. This has the new colours straight away.
  const sample = Object.assign(document.createElement("i"), { className: "phone-sky", ariaHidden: "true" });
  document.body.append(sample);
  const paint = async (changed: boolean) => {
    sample.dataset.sky = html.dataset.sky ?? "night";
    const css = getComputedStyle(sample);
    const get = (name: string) => css.getPropertyValue(name);
    const rem = parseFloat(getComputedStyle(html).fontSize);
    const [sunX, sunY] = ["--sun-x", "--sun-y"].map((name) => parseFloat(get(name)) / 100) as [number, number];
    const edge = (colour: string, y: number) => skyAt(get(colour), get("--glow"), ((0.5 - sunX) * innerWidth) / rem, ((y - sunY) * innerHeight) / rem);
    const top = edge("--sky-top", 0);
    const low = edge("--sky-low", 1);
    // Capacitor paints its own colour when it sets the style, so ours goes on afterwards.
    if (changed) await SystemBars.setStyle({ style: barsFor(html.dataset.sky) }).catch(() => {});
    await Shell.sky({ top, low }).catch(() => {});
  };
  new MutationObserver(() => void paint(true)).observe(html, { attributeFilter: ["data-sky"] });
  addEventListener("resize", () => void paint(false));
  void paint(true);

  const view = window.visualViewport!;
  const tallest = new Map<number, number>(); // One for each way of holding it.
  const typing = () => {
    const width = Math.round(view.width);
    tallest.set(width, Math.max(tallest.get(width) ?? 0, view.height));
    const before = html.hasAttribute("data-typing");
    const now = html.toggleAttribute("data-typing", isTyping(tallest.get(width)!, view.height));
    if (now && !before) document.activeElement?.scrollIntoView({ block: "nearest" });
  };
  view.addEventListener("resize", typing);
  typing();
}
