import { useEffect, useRef, useState } from "react";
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
    const paint = () => setSky(skyFor());
    paint();
    const t = setInterval(paint, 60_000);
    return () => clearInterval(t);
  }, [landing]);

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
      <header className="top">
        <a className="mark" href="#home">Strings</a>
        {tabs && (
          <nav aria-label="Main">
            {link("home", "Now")}
            {link("talk", "Talk")}
            {link("write", "Write")}
            {link("journey", "Journey")}
          </nav>
        )}
        <a className="help-link" href="#help">Get help</a>
      </header>
      <main ref={main} tabIndex={-1} className={`screen ${landing ? "landing" : screen}`}>
        {!landing && screen !== "home" && (
          <div className="back">
            <button className="plain" onClick={goBack}>
              <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
              Back
            </button>
          </div>
        )}
        <Screen />
      </main>
    </>
  );
}
