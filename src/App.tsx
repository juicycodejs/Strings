import { lazy, Suspense, useEffect, useState } from "react";
import { startAsking } from "./community/live.ts";
import { Someone, StillTalking } from "./community/Someone.tsx";
import { Glyph } from "./components/Glyph.tsx";
import { Header } from "./components/Header.tsx";
import { cx } from "./lib/cx.ts";
import { goBack, startTracking, useArrival } from "./lib/nav.ts";
import { isNight } from "./lib/night.ts";
import { setSky, skyFor } from "./lib/sky.ts";
import { useStore } from "./lib/store.ts";
import { Backup } from "./screens/Backup.tsx";
import { Calm } from "./screens/Calm.tsx";
import { Help } from "./screens/Help.tsx";
import { Home } from "./screens/Home.tsx";
import { Landing } from "./screens/Landing.tsx";
import { Journey } from "./screens/Journey.tsx";
import { Mute } from "./screens/Mute.tsx";
import { Night } from "./screens/Night.tsx";
import { Pause } from "./screens/Pause.tsx";
import { People } from "./screens/People.tsx";
import { Plan } from "./screens/Plan.tsx";
import { SetOff } from "./screens/SetOff.tsx";
import { Talk } from "./screens/Talk.tsx";
import { Untangle } from "./screens/Untangle.tsx";
import { Survey } from "./screens/Survey.tsx";
import { Write } from "./screens/Write.tsx";
import { Yours } from "./screens/Yours.tsx";

/** The writing screen, opened at what they don't say out loud. */
const Unsaid = () => <Write start="unsaid" />;

// Few people ever open these two, so nobody else has to download them.
const Volunteer = lazy(() => import("./community/Volunteer.tsx").then((m) => ({ default: m.Volunteer })));
const Admin = lazy(() => import("./community/Admin.tsx").then((m) => ({ default: m.Admin })));

const DemoBar = import.meta.env.MODE === "preview" ? lazy(() => import("./community/demo.tsx").then((m) => ({ default: m.DemoBar }))) : null;

const SCREENS = { home: Home, pause: Pause, talk: Talk, calm: Calm, untangle: Untangle, write: Write, unsaid: Unsaid, journey: Journey, help: Help, yours: Yours, night: Night, people: People, setoff: SetOff, survey: Survey, about: Landing, plan: Plan, mute: Mute, backup: Backup, someone: Someone, volunteer: Volunteer, admin: Admin };
type Name = keyof typeof SCREENS;

const current = (): Name => {
  const h = location.hash.slice(1).split("/")[0]!;
  if (h === "") return "about";
  return Object.hasOwn(SCREENS, h) ? (h as Name) : "home";
};

export function App() {
  const { profile } = useStore();
  const [screen, setScreen] = useState<Name>(current);

  useEffect(() => {
    const stop = startTracking();
    const quiet = startAsking();
    const on = () => setScreen(current());
    addEventListener("hashchange", on);
    return () => {
      stop();
      quiet();
      removeEventListener("hashchange", on);
    };
  }, []);

  // Help never waits behind the survey, and nor does getting your words back.
  // Volunteers and admins may never need the rest of Strings at all.
  const landing = screen === "about" || (!profile && !["help", "survey", "backup", "someone", "volunteer", "admin"].includes(screen));
  const Screen = landing ? Landing : SCREENS[screen];
  // The landing page and the survey stand on their own, even for someone who
  // is already set up.
  const tabs = profile !== null && !landing && !["survey", "volunteer", "admin"].includes(screen);

  // The landing page paints its own sky as you scroll.
  useEffect(() => {
    if (landing) return;
    const paint = () => setSky(screen === "night" || (screen === "plan" && isNight()) ? "bed" : skyFor());
    paint();
    const t = setInterval(paint, 60_000);
    return () => clearInterval(t);
  }, [landing, screen]);

  useArrival(landing ? "about" : screen);

  return (
    <>
      <Header screen={screen} bare={!tabs} over={landing} />
      <main tabIndex={-1} className={cx("outline-none", !landing && (tabs ? "pb-24 dock:pb-[calc(var(--spacing-dock)+3.5rem)] short:pb-12" : "pb-18"))}>
        {!landing && screen !== "home" && screen !== "admin" && (
          <div className={cx("mx-auto px-gut pt-2 md:pt-5 short:pt-1", screen === "journey" || screen === "survey" ? "max-w-page" : "max-w-read")}>
            <button className="group -ml-1 inline-flex min-h-11 cursor-pointer items-center gap-3 text-control text-soft transition-colors hover:text-weft" onClick={goBack}>
              <span className="grid size-9 place-items-center rounded-full border border-hair bg-raw/40 transition-[translate,border-color] duration-300 group-hover:-translate-x-0.5 group-hover:border-edge"><Glyph of="back" className="size-4.5" /></span>
              Back
            </button>
          </div>
        )}
        {DemoBar && ["someone", "volunteer", "admin"].includes(screen) && <Suspense><DemoBar screen={screen} /></Suspense>}
        <Suspense><Screen /></Suspense>
      </main>
      {screen !== "someone" && !landing && <StillTalking />}
    </>
  );
}
