import type { Need } from "../lib/personal.ts";

/** Each one is drawn as if from a single length of thread. */
const PATHS: Record<Need, string> = {
  night: "M30 7a17 17 0 1 0 11 24A14 14 0 0 1 30 7Z",
  people: "M5 39c0-9 5-13 11-13s8 4 8 9c0-5 2-9 8-9s11 4 11 13M16 26a6.5 6.5 0 1 1 .1 0M32 26a6.5 6.5 0 1 1 .1 0",
  setoff: "M24 41C10 31 5 24 5 17a9.5 9.5 0 0 1 19-2 9.5 9.5 0 0 1 19 2c0 7-5 14-19 24ZM24 15l-4 7 7 4-4 8",
  pause: "M13 6h22M13 42h22M16 6c0 11 16 12 16 18S16 31 16 42M32 6c0 11-16 12-16 18s16 7 16 18",
  talk: "M13 7h22a5 5 0 0 1 5 5v14a5 5 0 0 1-5 5H23l-9 9v-9h-1a5 5 0 0 1-5-5V12a5 5 0 0 1 5-5Z",
  calm: "M3 28c5-15 10-15 14 0s9 10 13-2 9-10 15 2",
  untangle: "M3 31c11 0 12-19 23-19s10 19 0 19-10-15 3-17 11 10 16 10",
  write: "M8 40l3-10L32 9l7 7-21 21-10 3ZM28 13l7 7",
};

export function Icon({ of }: { of: Need }) {
  return (
    <svg className="icon" viewBox="0 0 48 48" aria-hidden="true">
      <path pathLength={1} d={PATHS[of]} />
    </svg>
  );
}
