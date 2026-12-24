import { useEffect, useRef, useState } from "react";
import { useStore } from "./lib/store.ts";
import { Calm } from "./screens/Calm.tsx";
import { Help } from "./screens/Help.tsx";
import { Home } from "./screens/Home.tsx";
import { Journey } from "./screens/Journey.tsx";
import { Night } from "./screens/Night.tsx";
import { Pause } from "./screens/Pause.tsx";
import { People } from "./screens/People.tsx";
import { SetOff } from "./screens/SetOff.tsx";
import { Talk } from "./screens/Talk.tsx";
import { Untangle } from "./screens/Untangle.tsx";
import { Welcome } from "./screens/Welcome.tsx";
import { Write } from "./screens/Write.tsx";
import { Yours } from "./screens/Yours.tsx";

const SCREENS = { home: Home, pause: Pause, talk: Talk, calm: Calm, untangle: Untangle, write: Write, journey: Journey, help: Help, yours: Yours, night: Night, people: People, setoff: SetOff };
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
    const on = () => setScreen(current());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);

  // Help never waits behind the welcome questions.
  const welcoming = !profile && screen !== "help";
  const Screen = welcoming ? Welcome : SCREENS[screen];

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [screen, welcoming]);

  const link = (to: Name, label: string) => (
    <a href={`#${to}`} aria-current={screen === to ? "page" : undefined}>{label}</a>
  );

  return (
    <>
      <header className="top">
        <a className="mark" href="#home">Strings</a>
        {profile && (
          <nav aria-label="Main">
            {link("home", "Now")}
            {link("talk", "Talk")}
            {link("write", "Write")}
            {link("journey", "Journey")}
          </nav>
        )}
        <a className="help-link" href="#help">Get help</a>
      </header>
      <main ref={main} tabIndex={-1} className={`screen ${screen}`}>
        <Screen />
      </main>
    </>
  );
}
