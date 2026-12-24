import { useEffect, useRef, useState } from "react";
import { cx } from "./components/ui.tsx";
import { goBack, restart, startTracking } from "./lib/nav.ts";
import { setSky, settle, skyFor } from "./lib/sky.ts";
import { useStore } from "./lib/store.ts";
import { Calm } from "./screens/Calm.tsx";
import { Help } from "./screens/Help.tsx";
import { Home } from "./screens/Home.tsx";
import { Landing } from "./screens/Landing.tsx";
import { Journey } from "./screens/Journey.tsx";
import { Night } from "./screens/Night.tsx";
import { Pause } from "./screens/Pause.tsx";
import { People } from "./screens/People.tsx";
import { SetOff } from "./screens/SetOff.tsx";
import { Talk } from "./screens/Talk.tsx";
import { Untangle } from "./screens/Untangle.tsx";
import { Survey } from "./screens/Survey.tsx";
import { Write } from "./screens/Write.tsx";
import { Yours } from "./screens/Yours.tsx";

const SCREENS = { home: Home, pause: Pause, talk: Talk, calm: Calm, untangle: Untangle, write: Write, journey: Journey, help: Help, yours: Yours, night: Night, people: People, setoff: SetOff, survey: Survey, about: Landing };
type Name = keyof typeof SCREENS;

const current = (): Name => {
  const h = location.hash.slice(1);
  return Object.hasOwn(SCREENS, h) ? (h as Name) : "home";
};

export function App() {
  const { profile } = useStore();
  const [screen, setScreen] = useState<Name>(current);
  const main = useRef<HTMLElement>(null);
  const first = useRef(true);

  useEffect(() => {
    const stop = startTracking();
    const on = () => setScreen(current());
    addEventListener("hashchange", on);
    return () => {
      stop();
      removeEventListener("hashchange", on);
    };
  }, []);

  // Help never waits behind the survey.
  const landing = screen === "about" || (!profile && screen !== "help" && screen !== "survey");
  const Screen = landing ? Landing : SCREENS[screen];
  // The landing page and the survey stand on their own, even for someone who
  // is already set up and comes back to look.
  const tabs = profile !== null && !landing && screen !== "survey";

  // The landing page paints its own sky as you scroll.
  useEffect(() => {
    if (landing) return;
    const paint = () => setSky(screen === "night" ? "bed" : skyFor());
    paint();
    const t = setInterval(paint, 60_000);
    return () => clearInterval(t);
  }, [landing, screen]);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo(0, 0);
    settle();
    main.current?.focus({ preventScroll: true });
  }, [screen, landing]);

  const link = (to: Name, label: string) => (
    <a
      className="px-3 py-2.5 text-soft no-underline aria-[current=page]:text-weft aria-[current=page]:shadow-[inset_0_-3px_var(--color-thread)]"
      href={`#${to}`}
      onClick={(e) => {
        if (location.hash !== `#${to}`) return;
        e.preventDefault();
        restart();
      }}
      aria-current={screen === to ? "page" : undefined}
    >
      {label}
    </a>
  );

  return (
    <>
      <header
        className={cx(
          "top-0 z-5 flex items-center gap-x-6 gap-y-2 px-gut py-2.5 max-sm:flex-wrap max-sm:gap-y-0 max-sm:pb-0 short:flex-nowrap short:gap-x-4 short:gap-y-2 short:py-0",
          landing ? "fixed inset-x-0" : "sticky bg-top/82 backdrop-blur-[14px]",
        )}
      >
        <a className="py-1.5 text-[1.625rem] font-bold no-underline short:py-0 short:text-[1.375rem]" href="#home">Strings</a>
        {tabs && (
          <nav aria-label="Main" className="mx-auto flex gap-1 max-sm:order-3 max-sm:mx-0 max-sm:w-full max-sm:justify-between short:order-none short:mx-auto short:w-auto">
            {link("home", "Now")}
            {link("talk", "Talk")}
            {link("write", "Write")}
            {link("journey", "Journey")}
          </nav>
        )}
        <a className={cx("ml-auto py-2.5 font-bold whitespace-nowrap", tabs ? "sm:ml-0" : "max-sm:pb-3.5 short:pb-2.5")} href="#help">Get help</a>
      </header>
      <main ref={main} tabIndex={-1} className={cx("outline-none", !landing && "pb-18")}>
        {!landing && screen !== "home" && (
          <div className={cx("mx-auto px-gut pt-3", screen === "journey" || screen === "survey" ? "max-w-page" : "max-w-read")}>
            <button className="-ml-1.5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 pr-3 text-control leading-control underline-offset-4 hover:underline active:translate-y-px" onClick={goBack}>
              <svg className="size-5.5 fill-none stroke-thread stroke-3" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              Back
            </button>
          </div>
        )}
        <Screen />
      </main>
    </>
  );
}
