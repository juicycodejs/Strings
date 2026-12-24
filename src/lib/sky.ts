import { slotAt, type Slot } from "./personal.ts";

/** A part of the day, or the dimmest colours of all for reading in bed. */
export type Sky = Slot | "bed";

/**
 * The colours follow the time of day. People whose device is set to dark get
 * the evening colours by day, and nobody gets a bright screen at night.
 */
export function skyFor(slot: Slot = slotAt()): Slot {
  if (slot === "night" || slot === "evening") return slot;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "evening" : slot;
}

let changing: ReturnType<typeof setTimeout> | undefined;

export function setSky(sky: Sky): void {
  const root = document.documentElement;
  if (root.dataset.sky === sky) return;
  root.dataset.sky = sky;
  // A phone's status bar takes its colour from here. The sky needs 1.4 seconds
  // to change, so asking any sooner gives the colour it's leaving behind.
  clearTimeout(changing);
  changing = setTimeout(() => {
    const top = getComputedStyle(root).getPropertyValue("--sky-top").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", top);
  }, 1500);
}

/** A short, quiet settle when a new screen or step arrives. */
export function settle(): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelector("main")?.animate(
    [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
    { duration: 480, easing: "cubic-bezier(.2, .7, .3, 1)" },
  );
}
