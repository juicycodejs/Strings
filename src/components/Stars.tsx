import { cx } from "../lib/cx.ts";

const STARS = Array.from({ length: 34 }, (_, k) => ({
  left: `${2 + ((k * 61.8 + (k % 3) * 7) % 96)}%`,
  top: `${2 + ((k * 38.2 + k * k * 1.3) % 94)}%`,
  size: [1.5, 1.5, 2, 1, 2.5][k % 5]!,
  animationDelay: `${(k % 9) * 0.7}s`,
}));

/** A few stars, only at night. Put them around a picture: behind words they look like stray full stops. */
export function Stars({ className }: { className?: string }) {
  return (
    <div className={cx("pointer-events-none absolute inset-x-0 opacity-0 transition-opacity duration-1400 in-data-[sky=night]:opacity-100", className)} aria-hidden="true">
      {STARS.map(({ size, ...at }, k) => (
        <i key={k} className="absolute animate-twinkle rounded-full bg-weft opacity-25" style={{ ...at, width: size, height: size }} />
      ))}
    </div>
  );
}
