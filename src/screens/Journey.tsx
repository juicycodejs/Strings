import { MOODS } from "../components/CheckInForm.tsx";
import { MoodThread } from "../components/MoodThread.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { Column, Disclosure, Nudge } from "../components/ui.tsx";
import { cx } from "../lib/cx.ts";
import { planFor } from "../lib/journey.ts";
import { daysBetween, journeyDay, useStore } from "../lib/store.ts";

export function Journey() {
  const { profile, checkIns, stepsDone, waves } = useStore();
  const p = profile!;
  const day = journeyDay(p);
  const rode = waves.filter((w) => w.rode).length;
  const shown = Math.min(day, 30);
  const plan = planFor(p);

  return (
    <Column full>
      <h1>{day > 30 ? "Your thirty days, and then some." : `Day ${day} of thirty.`}</h1>
      <p>
        {rode > 0 && `You’ve let ${rode} ${rode === 1 ? "urge" : "urges"} to text or look go by. `}
        {stepsDone.length > 0 && `You’ve done ${stepsDone.length} small ${stepsDone.length === 1 ? "thing" : "things"} for yourself. `}
        Missed days don’t undo anything.
      </p>
      <div className="mt-4 grid w-full gap-14 wide:grid-cols-[6fr_5fr] wide:gap-20">
        <div className="grid content-start justify-items-start gap-6">
          {checkIns.length === 0 ? (
            <Nudge>Your first check-in starts the thread. <a href="#home">Check in for today</a></Nudge>
          ) : (
            <>
              <MoodThread checkIns={checkIns} startedOn={p.startedOn} day={day} />
              <p className="text-sm text-soft">It’ll go up and down. Look at where it’s heading, not at any one day.</p>
              <Disclosure className="border-y border-hair" title="See check-ins as a list">
                <ul className="grid gap-2.5">
                  {[...checkIns].sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
                    <li key={c.date}><b>Day {daysBetween(p.startedOn, c.date) + 1}, {MOODS[c.mood - 1]!.toLowerCase()}.</b> {c.note}</li>
                  ))}
                </ul>
              </Disclosure>
            </>
          )}
        </div>
        <div className="grid content-start justify-items-start gap-6">
          <h2>One small thing a day</h2>
          <ol className="w-full" reversed>
            {Array.from({ length: shown }, (_, i) => shown - i).map((d) => {
              const s = plan[d - 1]!;
              const did = stepsDone.includes(d);
              const isToday = d === shown && day <= 30;
              return (
                <li key={d} className="group relative grid grid-cols-[1.75rem_1fr] gap-x-5 pb-8 last:pb-0">
                  {/* The thread these beads hang on. */}
                  <span className="absolute top-2 -bottom-2 left-3.5 w-px bg-thread/50 group-last:hidden" aria-hidden="true" />
                  <span className={cx("relative grid size-7 place-items-center rounded-full border", did ? "border-thread bg-thread text-raw" : isToday ? "border-thread bg-raw" : "border-edge bg-raw")}>
                    {did ? <Glyph of="check" className="size-4 stroke-2" /> : isToday && <i className="size-2.5 rounded-full bg-thread" />}
                  </span>
                  <div className="grid gap-1">
                    <p className="text-sm text-soft">{isToday ? "Today" : `Day ${d}`}{did && ", done"}</p>
                    <h3 className="font-display text-lg leading-[1.25]">{s.title}</h3>
                    <p className="text-soft">{s.body}</p>
                  </div>
                </li>
              );
            })}
          </ol>
          {shown < 30 && <p className="text-sm text-soft">Tomorrow’s shows up tomorrow. No reading ahead.</p>}
        </div>
      </div>
      <p><a href="#yours">Your data and settings</a></p>
    </Column>
  );
}
