import { MOODS } from "../components/CheckInForm.tsx";
import { MoodThread } from "../components/MoodThread.tsx";
import { Column, Nudge } from "../components/ui.tsx";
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
        {rode > 0 && `You've let ${rode} ${rode === 1 ? "urge" : "urges"} to text or look go by. `}
        {stepsDone.length > 0 && `You've done ${stepsDone.length} small ${stepsDone.length === 1 ? "thing" : "things"} for yourself. `}
        Missed days don't undo anything.
      </p>
      <div className="grid w-full gap-10 wide:grid-cols-2 wide:gap-16">
        <div className="grid content-start justify-items-start gap-6">
          {checkIns.length === 0 ? (
            <Nudge>Your first check-in starts the thread. <a href="#home">Check in for today</a></Nudge>
          ) : (
            <>
              <MoodThread checkIns={checkIns} startedOn={p.startedOn} day={day} />
              <p className="text-sm text-soft">It'll go up and down. Look at where it's heading, not at any one day.</p>
              <details className="w-full">
                <summary className="min-h-12 cursor-pointer py-3">See check-ins as a list</summary>
                <ul className="grid gap-2.5">
                  {[...checkIns].sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
                    <li key={c.date}><b>Day {daysBetween(p.startedOn, c.date) + 1}, {MOODS[c.mood - 1]!.toLowerCase()}.</b> {c.note}</li>
                  ))}
                </ul>
              </details>
            </>
          )}
        </div>
        <div className="grid content-start justify-items-start gap-6">
          <h2>One small thing a day</h2>
          <ol className="grid w-full list-decimal gap-5 pl-10 marker:text-soft marker:tabular-nums">
            {Array.from({ length: shown }, (_, i) => shown - i).map((d) => {
              const s = plan[d - 1]!;
              return (
                <li key={d} value={d}>
                  <b>{s.title}</b> {stepsDone.includes(d) && <span className="ml-1.5 text-loose">Done</span>}
                  <p className="text-soft">{s.body}</p>
                </li>
              );
            })}
          </ol>
          {shown < 30 && <p className="text-sm text-soft">Tomorrow's shows up tomorrow. No reading ahead.</p>}
        </div>
      </div>
      <p><a href="#yours">Your data and settings</a></p>
    </Column>
  );
}
