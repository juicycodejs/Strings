import { cx } from "../lib/cx.ts";
import { restart } from "../lib/nav.ts";
import { Glyph, Mark, type GlyphName } from "./Glyph.tsx";

const TABS: { to: string; label: string; icon: GlyphName }[] = [
  { to: "home", label: "Now", icon: "now" },
  { to: "talk", label: "Talk", icon: "talk" },
  { to: "write", label: "Write", icon: "write" },
  { to: "journey", label: "Journey", icon: "journey" },
];
/** Screens you reach from Now keep it lit, so you can tell where you are. */
const FROM_NOW = ["pause", "calm", "untangle", "night", "people", "setoff", "plan", "mute", "backup"];

/**
 * On a computer this is one row. On a phone the tabs float at the bottom,
 * where a thumb can reach them, and the top keeps the name and Get help.
 * `bare` leaves out everything but those two. `over` lies on top of the page.
 */
export function Header({ screen, bare, over }: { screen: string; bare: boolean; over: boolean }) {
  return (
    <header
      className={cx(
        "top-0 z-20 grid items-center gap-4 px-gut py-3 md:py-4 short:gap-3 short:py-1.5",
        bare ? "grid-cols-[1fr_auto]" : "grid-cols-[minmax(max-content,1fr)_auto_minmax(max-content,1fr)] dock:grid-cols-[1fr_auto]",
        over ? "fixed inset-x-0" : "sticky",
      )}
    >
      {!over && <span className="sky pointer-events-none absolute inset-x-0 top-0 -z-1 h-26 mask-b-from-65% dock:h-22 short:h-20" aria-hidden="true" />}
      <a className="group inline-flex min-h-11 items-center gap-2.5 justify-self-start font-display text-[1.5rem] no-underline" href="#home">
        <Mark className="w-9 stroke-[2.2]" />
        <span className="short:max-md:sr-only">Strings</span>
      </a>
      {!bare && <Tabs screen={screen} />}
      <div className="flex items-center gap-2 justify-self-end">
        <a data-tap className="inline-flex min-h-11 items-center gap-2 rounded-full border border-edge bg-raw/35 px-4 text-control font-bold whitespace-nowrap no-underline transition-colors hover:border-weft hover:bg-raw/70" href="#help" aria-current={screen === "help" ? "page" : undefined}>
          <Glyph of="phone" className="hidden size-4.5 text-thread md:block" />
          Get help
        </a>
        {!bare && (
          <a data-tap className={cx("grid size-11 place-items-center rounded-full border no-underline transition-colors hover:border-weft", screen === "yours" ? "border-weft bg-washed" : "border-edge bg-raw/35 hover:bg-raw/70")} href="#yours" aria-label="Your data and settings" title="Your data and settings" aria-current={screen === "yours" ? "page" : undefined}>
            <Glyph of="you" className="size-5" />
          </a>
        )}
      </div>
    </header>
  );
}

function Tabs({ screen }: { screen: string }) {
  const at = TABS.findIndex((t) => t.to === screen || (t.to === "home" && FROM_NOW.includes(screen)) || (t.to === "write" && screen === "unsaid"));
  return (
    <>
      <span className="sky pointer-events-none fixed inset-x-0 bottom-0 -z-1 hidden h-30 bg-bottom mask-t-from-55% dock:block" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="grid grid-cols-4 rounded-full border border-hair bg-raw/70 p-1 shadow-float backdrop-blur-xl dock:fixed dock:bottom-[max(0.75rem,env(safe-area-inset-bottom))] dock:left-1/2 dock:w-[min(22rem,calc(100%-2rem))] dock:-translate-x-1/2 dock:rounded-[1.75rem] short:p-0.5"
      >
        {/* Slides to the tab you're on. It shares their row, so it has to say which columns it spans. */}
        <span
          className={cx("col-start-1 row-start-1 rounded-full bg-washed transition-[translate,opacity] duration-500 ease-settle dock:rounded-[1.5rem]", at < 0 && "opacity-0")}
          style={{ translate: `${Math.max(at, 0) * 100}%` }}
          data-testid="here"
          aria-hidden="true"
        />
        {TABS.map((t, i) => (
          <a
            key={t.to}
            href={`#${t.to}`}
            style={{ gridColumn: i + 1 }}
            aria-current={t.to === screen ? "page" : i === at ? "true" : undefined}
            className={cx(
              "relative row-start-1 inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4.5 text-control no-underline transition-colors hover:text-weft focus-visible:-outline-offset-2 forced-colors:aria-[current]:underline dock:min-h-14 dock:flex-col dock:gap-0.5 dock:px-1 dock:text-xs short:px-3",
              i === at ? "text-weft" : "text-soft",
            )}
            onClick={(e) => {
              if (location.hash !== `#${t.to}`) return;
              e.preventDefault();
              restart();
            }}
          >
            <Glyph of={t.icon} className={cx("hidden size-5 transition-colors duration-500 wide:block dock:block dock:size-5.5", i === at && "text-thread")} />
            {t.label}
          </a>
        ))}
      </nav>
    </>
  );
}
