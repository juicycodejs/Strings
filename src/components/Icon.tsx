import { cx } from "../lib/cx.ts";
import type { Need } from "../lib/personal.ts";

export type IconName = Need | "plan" | "mute" | "keep";

/** Each one is drawn as if from a single length of thread. */
const PATHS: Record<IconName, string> = {
  night: "M30 7a17 17 0 1 0 11 24A14 14 0 0 1 30 7Z",
  people: "M5 39c0-9 5-13 11-13s8 4 8 9c0-5 2-9 8-9s11 4 11 13M16 26a6.5 6.5 0 1 1 .1 0M32 26a6.5 6.5 0 1 1 .1 0",
  someone: "M12 23a6.5 6.5 0 1 1 .1 0M36 23a6.5 6.5 0 1 1 .1 0M12 23c0 9 4 13 9 13s4-7 0-7-3 10 4 10 11-7 11-16",
  setoff: "M24 41C10 31 5 24 5 17a9.5 9.5 0 0 1 19-2 9.5 9.5 0 0 1 19 2c0 7-5 14-19 24ZM24 15l-4 7 7 4-4 8",
  pause: "M13 6h22M13 42h22M16 6c0 11 16 12 16 18S16 31 16 42M32 6c0 11-16 12-16 18s16 7 16 18",
  talk: "M13 7h22a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H23l-9 9v-9h-1a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5Z",
  calm: "M3 28c5-15 10-15 14 0s9 10 13-2 9-10 15 2",
  untangle: "M3 31c11 0 12-19 23-19s10 19 0 19-10-15 3-17 11 10 16 10",
  write: "M8 40l3-10L32 9l7 7-21 21-10 3ZM28 13l7 7",
  plan: "M24 4v5M16 9h16M15 14h18l3 25H12l3-25ZM24 21c-4 4-4 6-4 8a4 4 0 0 0 8 0c0-2 0-4-4-8Z",
  mute: "M5 20c6 9 12 12 19 12s13-3 19-12M11 28l-4 6M24 32v8M37 28l4 6M17 31l-2 7M31 31l2 7",
  keep: "M7 19h34v21H7zM7 19l5-10h24l5 10M20 27h8",
};
/** Icons in a list start one after another. */
const WAITS = ["", "[animation-delay:.15s]", "[animation-delay:.3s]", "[animation-delay:.45s]"];

/** Only the drawing. It draws itself on arrival, and again when its row is pointed at. */
export function NeedMark({ of, className, place = 0 }: { of: IconName; className?: string; place?: number }) {
  return (
    <svg className={cx("flex-none overflow-visible fill-none stroke-thread stroke-[2.6]", className)} viewBox="0 0 48 48" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path pathLength={1} strokeDasharray={1} className={cx("animate-draw group-hover:animate-redraw", WAITS[place])} d={PATHS[of]} />
    </svg>
  );
}

/** The drawing in a ring, for the big choices. */
export function Icon({ of, place = 0 }: { of: IconName; place?: number }) {
  return (
    <span className="row-span-2 grid size-13 place-items-center rounded-full border border-hair bg-raw/45 transition-colors group-hover:border-thread" aria-hidden="true">
      <NeedMark of={of} className="size-7" place={place} />
    </span>
  );
}
