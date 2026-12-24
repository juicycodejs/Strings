import { MOODS } from "../components/CheckInForm.tsx";
import { MoodThread } from "../components/MoodThread.tsx";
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
    <section className="column full">
      <h1>{day > 30 ? "Your thirty days, and then some." : `Day ${day} of thirty.`}</h1>
      <p>
        {rode > 0 && `You've let ${rode} ${rode === 1 ? "urge" : "urges"} to text or look go by. `}
        {stepsDone.length > 0 && `You've done ${stepsDone.length} small ${stepsDone.length === 1 ? "thing" : "things"} for yourself. `}
        Missed days don't undo anything.
      </p>
      <div className="split">
      <div className="part">
      {checkIns.length === 0 ? (
        <p className="nudge">Your first check-in starts the thread. <a href="#home">Check in for today</a></p>
      ) : (
        <>
          <MoodThread checkIns={checkIns} startedOn={p.startedOn} day={day} />
          <p className="small">It'll go up and down. Look at where it's heading, not at any one day.</p>
          <details>
            <summary>See check-ins as a list</summary>
            <ul className="plainlist">
              {[...checkIns].sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
                <li key={c.date}><b>Day {daysBetween(p.startedOn, c.date) + 1}, {MOODS[c.mood - 1]!.toLowerCase()}.</b> {c.note}</li>
              ))}
            </ul>
          </details>
        </>
      )}
      </div>
      <div className="part">
      <h2>One small thing a day</h2>
      <ol className="steps">
        {Array.from({ length: shown }, (_, i) => shown - i).map((d) => {
          const s = plan[d - 1]!;
          return (
            <li key={d} value={d} className={stepsDone.includes(d) ? "did" : ""}>
              <b>{s.title}</b> {stepsDone.includes(d) && <span className="tag">Done</span>}
              <p>{s.body}</p>
            </li>
          );
        })}
      </ol>
      {shown < 30 && <p className="small">Tomorrow's shows up tomorrow. No reading ahead.</p>}
      </div>
      </div>
      <p><a href="#yours">Your data and settings</a></p>
    </section>
  );
}
