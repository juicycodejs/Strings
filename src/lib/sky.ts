import { slotAt, type Slot } from "./personal.ts";

/**
 * The colours follow the time of day. People whose device is set to dark get
 * the evening colours by day, and nobody gets a bright screen at night.
 */
export function skyFor(slot: Slot = slotAt()): Slot {
  if (slot === "night" || slot === "evening") return slot;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "evening" : slot;
}

export function setSky(sky: Slot): void {
  const root = document.documentElement;
  if (root.dataset.sky === sky) return;
  root.dataset.sky = sky;
  requestAnimationFrame(() => {
    const top = getComputedStyle(root).getPropertyValue("--sky-top").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", top);
  });
}

/** A short, quiet settle when a new screen or step arrives. */
export function settle(): void {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.querySelector("main")?.animate(
    [{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }],
    { duration: 480, easing: "cubic-bezier(.2, .7, .3, 1)" },
  );
}
