import type { ComponentProps } from "react";

/** Joins class names, leaving out any that are switched off. */
export const cx = (...names: (string | false | null | undefined)[]): string => names.filter(Boolean).join(" ");

/*
 * When two Tailwind classes set the same property, their order in the class
 * list doesn't decide which wins. So each look and each size below sets its own
 * properties, and none of them overlap.
 */
const TOUCH = "inline-flex cursor-pointer items-center leading-control transition-[background-color,border-color,box-shadow,translate] active:translate-y-px disabled:cursor-default disabled:opacity-50";
const PILL = `${TOUCH} rounded-full border-[1.5px] font-bold no-underline`;

const LOOKS = {
  solid: `${PILL} border-weft bg-weft text-raw`,
  quiet: `${PILL} border-edge text-weft aria-pressed:border-dashed`,
  choice: `${PILL} border-edge text-weft aria-pressed:border-weft aria-pressed:bg-washed aria-pressed:ring-4 aria-pressed:ring-washed/55`,
};
const SIZES = {
  normal: "min-h-12 px-5.5 py-3 text-control",
  answer: "min-h-14 px-5.5 py-3 text-[1.25rem]",
  big: "min-h-14.5 px-8 py-3 text-lg short:min-h-11.5 short:text-control",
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
  return <button className={cx(TOUCH, "text-left text-control underline underline-offset-4", !inline && "min-h-11", className)} {...rest} />;
}

/** A link on its own line or in a row of them. */
export function TextLink({ className, ...rest }: ComponentProps<"a">) {
  return <a data-tap className={cx("inline-flex min-h-11 items-center", className)} {...rest} />;
}

/** The body of a screen. `full` is for screens that use two columns. */
export function Column({ full = false, className, ...rest }: ComponentProps<"section"> & { full?: boolean }) {
  return <section className={cx("mx-auto grid justify-items-start gap-6 px-gut pt-3 short:gap-4", full ? "max-w-page" : "max-w-read", className)} {...rest} />;
}

/** Buttons side by side, wrapping when they run out of room. */
export function Row({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("flex flex-wrap items-center gap-2.5", className)} {...rest} />;
}

/** The same, spaced for text links. */
export function LinkRow({ className, ...rest }: ComponentProps<"div">) {
  return <div className={cx("flex max-w-[60ch] flex-wrap items-center gap-x-6 gap-y-2", className)} {...rest} />;
}

/** A question, with the box for its answer underneath. */
export function Field({ className, ...rest }: ComponentProps<"label">) {
  return <label className={cx("grid w-full gap-2", className)} {...rest} />;
}

const BOX = "min-h-12 w-full rounded-2xl border-[1.5px] border-edge bg-raw px-3.5 py-2.5 text-weft placeholder:text-soft";

export function Input({ className, ...rest }: ComponentProps<"input">) {
  return <input type="text" className={cx(BOX, className)} {...rest} />;
}
export function TextArea({ className, ...rest }: ComponentProps<"textarea">) {
  return <textarea className={cx(BOX, "leading-[1.6]", className)} {...rest} />;
}
export function Select({ className, ...rest }: ComponentProps<"select">) {
  return <select className={cx(BOX, "max-w-80", className)} {...rest} />;
}

/** Something worth noticing, said quietly. */
export function Nudge({ className, ...rest }: ComponentProps<"p">) {
  return <p className={cx("animate-arrive border-l-3 border-thread pl-4", className)} {...rest} />;
}
