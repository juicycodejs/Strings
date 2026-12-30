import type { ComponentProps, ReactNode } from "react";
import { cx } from "../lib/cx.ts";
import { Glyph } from "./Glyph.tsx";

/*
 * When two Tailwind classes set the same property, their order in the class
 * list doesn't decide which wins. So each look and each size below sets its own
 * properties, and none of them overlap.
 */
const TOUCH = "inline-flex cursor-pointer items-center leading-control transition-[background-color,border-color,box-shadow,translate,color] disabled:cursor-default disabled:opacity-45";
const PILL = `${TOUCH} justify-center gap-2 rounded-full border font-bold tracking-[0.01em] no-underline not-disabled:hover:-translate-y-px not-disabled:active:translate-y-0`;

const LOOKS = {
  solid: `${PILL} border-weft bg-weft text-raw shadow-lift not-disabled:hover:shadow-lifted`,
  quiet: `${PILL} border-edge bg-raw/25 text-weft not-disabled:hover:border-weft not-disabled:hover:bg-raw/65`,
  choice: `${PILL} border-edge bg-raw/25 text-weft hover:border-weft aria-pressed:border-weft aria-pressed:bg-washed forced-colors:aria-pressed:underline`,
};
const SIZES = {
  normal: "min-h-12 px-6 py-3 text-control",
  answer: "min-h-14 px-6 py-3 text-[1.1875rem]",
  big: "min-h-15 px-9 py-3 text-[1.25rem] short:min-h-11.5 short:text-control",
};
interface Dress { look?: keyof typeof LOOKS; size?: keyof typeof SIZES }

export function Button({ look = "solid", size = "normal", className, ...rest }: ComponentProps<"button"> & Dress) {
  return <button className={cx(LOOKS[look], SIZES[size], className)} {...rest} />;
}

/*
 * `data-tap` marks links that stand on their own, not in a sentence.
 * tests/responsive.cjs checks that they're big enough for a finger.
 */
export function ButtonLink({ look = "solid", size = "normal", className, ...rest }: ComponentProps<"a"> & Dress) {
  return <a data-tap className={cx(LOOKS[look], SIZES[size], className)} {...rest} />;
}

/** A button that reads as a link. Use `inline` inside a sentence. */
export function TextButton({ inline = false, className, ...rest }: ComponentProps<"button"> & { inline?: boolean }) {
  return <button className={cx(TOUCH, "text-left text-control underline decoration-edge underline-offset-4 not-disabled:hover:decoration-thread", !inline && "min-h-11", className)} {...rest} />;
}

/** A small way onwards, quieter than a button. */
export function Chip({ className, ...rest }: ComponentProps<"a">) {
  return <a data-tap className={cx(CHIP, className)} {...rest} />;
}
export function ChipButton({ className, ...rest }: ComponentProps<"button">) {
  return <button className={cx(CHIP, "cursor-pointer", className)} {...rest} />;
}
const CHIP = "inline-flex min-h-11 items-center gap-2.5 rounded-[1.375rem] border border-hair bg-raw/30 px-4.5 py-2.5 text-left text-control leading-[1.35] no-underline transition-colors hover:border-edge hover:bg-raw/70";

/** The body of a screen. `full` is for screens that use two columns. */
export function Column({ full = false, className, ...rest }: ComponentProps<"section"> & { full?: boolean }) {
  return <section className={cx("mx-auto grid justify-items-start gap-6 px-gut pt-4 short:gap-4", full ? "max-w-page" : "max-w-read", className)} {...rest} />;
}

/** A quiet panel for something that stands apart from the page. */
export function Card({ className, ...rest }: ComponentProps<"section">) {
  return <section className={cx("flex flex-col items-start gap-5 rounded-[1.75rem] border border-hair bg-raw/45 p-5 shadow-float sm:p-8", className)} {...rest} />;
}

/** Buttons side by side, wrapping when they run out of room. */
export function Row({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("flex flex-wrap items-center gap-2.5", className)} {...rest} />;
}

/** Text links side by side. */
export function LinkRow({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("flex max-w-[60ch] flex-wrap items-center gap-x-6 gap-y-2", className)} {...rest} />;
}

/** A question, with the box for its answer underneath. */
export function Field({ className, ...rest }: ComponentProps<"label">) {
  return <label className={cx("grid w-full gap-2.5", className)} {...rest} />;
}

const BOX = "w-full border border-edge bg-raw/75 text-weft transition-colors placeholder:text-soft hover:border-weft";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input type="text" className={cx(BOX, "h-13 rounded-2xl px-4.5", className)} {...rest} />;
}
/** Grows with what's written. A browser that can't do that yet goes by `rows`, and scrolls. */
export function TextArea({ rows = 3, className, ...rest }: ComponentProps<"textarea">) {
  return <textarea rows={rows} style={{ minHeight: `calc(${rows}lh + 2rem + 2px)` }} className={cx(BOX, "field-sizing-content resize-none rounded-3xl px-5 py-4 leading-[1.65]", className)} {...rest} />;
}
export function Select({ className, ...rest }: ComponentProps<"select">) {
  return (
    <span className="relative block w-full max-w-80">
      <select className={cx(BOX, "h-13 cursor-pointer appearance-none rounded-2xl pr-12 pl-4.5 [&_option]:bg-raw", className)} {...rest} />
      <Glyph of="down" className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-soft" />
    </span>
  );
}

/** Something that opens to show more. */
export function Disclosure({ title, className, open, children }: { title: ReactNode; className?: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className={cx("group w-full", className)}>
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden">
        {title}
        <Glyph of="down" className="size-5 text-soft transition-[rotate] duration-300 group-open:rotate-180" />
      </summary>
      <div className="animate-arrive pb-5">{children}</div>
    </details>
  );
}

/** Something worth noticing, said quietly. */
export function Nudge({ className, ...rest }: ComponentProps<"p">) {
  return <p className={cx("animate-arrive border-l-2 border-thread pl-5", className)} {...rest} />;
}
