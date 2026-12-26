import { cx } from "../lib/cx.ts";

/** Small icons for getting around, in the same fine line as the thread. */
const PATHS = {
  now: "M12 4a8 8 0 1 0 .01 0M12 8.2v4.1l2.7 1.7",
  talk: "M5.5 5.5h13A1.5 1.5 0 0 1 20 7v8.5a1.5 1.5 0 0 1-1.5 1.5h-6l-4.5 3.5V17H5.5A1.5 1.5 0 0 1 4 15.5V7a1.5 1.5 0 0 1 1.5-1.5Z",
  write: "M4.5 19.5l1.1-4.1L16.2 4.8a1.8 1.8 0 0 1 2.5 0l.5.5a1.8 1.8 0 0 1 0 2.5L8.6 18.4ZM14.3 6.7l3 3",
  journey: "M5.5 18.5c6 0 3-6.5 6.5-6.5s.5-6.5 6.5-6.5M3 18.5a2.5 2.5 0 1 0 2.5-2.5M18.5 8A2.5 2.5 0 1 0 16 5.5",
  you: "M12 4.5a3.5 3.5 0 1 1-.01 0M5 19.5c.6-3.5 3.4-5.5 7-5.5s6.4 2 7 5.5",
  phone: "M6.6 4.5h2.6l1.4 3.7-1.9 1.4a11 11 0 0 0 5.7 5.7l1.4-1.9 3.7 1.4v2.6a2.2 2.2 0 0 1-2.4 2.1C10.4 18.9 5.1 13.6 4.5 6.9a2.2 2.2 0 0 1 2.1-2.4Z",
  send: "M12 19V5.5M6 11.5l6-6 6 6",
  back: "M14.5 6l-6 6 6 6",
  next: "M9.5 6l6 6-6 6",
  down: "M6 9.5l6 6 6-6",
  out: "M8 16L16.5 7.5M9 7.5h7.5V15",
  check: "M5.5 12.5l4.3 4.3L18.5 8",
};
export type GlyphName = keyof typeof PATHS;

export function Glyph({ of, className }: { of: GlyphName; className?: string }) {
  return (
    <svg className={cx("flex-none fill-none stroke-current stroke-[1.5]", className)} viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[of]} />
    </svg>
  );
}

/** The logo: one thread, one loop. */
export function Mark({ className }: { className?: string }) {
  return (
    <svg className={cx("flex-none overflow-visible fill-none stroke-thread", className)} viewBox="0 0 40 24" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path pathLength={1} strokeDasharray={1} className="animate-draw group-hover:animate-redraw" d="M1 14c5 0 7-9 13-9s8 7 4 12-10 1-7-5 11-6 15 0 7 6 13 3" />
    </svg>
  );
}
