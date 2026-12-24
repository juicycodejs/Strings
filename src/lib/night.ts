import { slotAt } from "./personal.ts";
import type { Parked } from "./store.ts";

/** Ten at night until five in the morning. */
export const isNight = (d = new Date()): boolean => slotAt(d) === "night";

/** Things parked during the night come back once it's morning, never before. */
export function dueThisMorning(parked: Parked[], now = new Date()): Parked[] {
  if (isNight(now)) return [];
  const morning = new Date(now);
  morning.setHours(5, 0, 0, 0);
  return parked.filter((p) => p.at < morning.getTime());
}

/** Plain, unromantic words with no repeated letters. */
export const WORDS = ["blanket", "garden", "picnic", "lantern", "orchid", "bakery", "pencil", "island", "monkey", "basket", "winter", "kettle"]
  .filter((w) => new Set(w).size === w.length);
