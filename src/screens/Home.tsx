import { CheckInForm } from "../components/CheckInForm.tsx";
import { Thread } from "../components/Thread.tsx";
import { stepFor } from "../lib/journey.ts";
import { journeyDay, update, useStore } from "../lib/store.ts";
import { useNow } from "../lib/useNow.ts";

const NEEDS = [
  { to: "pause", title: "I'm about to text them", body: "Or look at their profile. Wait ten minutes with me first." },
  { to: "talk", title: "I need to talk", body: "Twine is an AI that listens, helps you think, or makes you laugh." },
  { to: "calm", title: "Calm me down", body: "Breathe along with a string for a minute." },
  { to: "untangle", title: "Take my mind off it", body: "A small puzzle about undoing knots." },
];

const line = (day: number) =>
  day <= 3 ? "All knots. Just get through today."
  : day <= 10 ? "Still tangled, and that's normal."
  : day <= 20 ? "There's some slack in it now."
  : day < 30 ? "Look how much has come loose."
  : "Mostly thread now, hardly any knot.";

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Home() {
  const { profile, pause, stepsDone } = useStore();
  const now = useNow(pause !== null);
  const day = journeyDay(profile!);
  const step = stepFor(day, profile!.weights);
  const stepId = Math.min(day, 30);
  const done = stepsDone.includes(stepId);
  const tangle = Math.max(0.04, 1 - (day - 1) / 29);

  return (
    <>
      <div className="hero">
        <h1>Day {day}. {line(day)}</h1>
      </div>
      <Thread tangle={tangle} label={`A red thread, ${Math.round(tangle * 100)} percent tangled`} />
      <section className="column">
        <h2>What do you need right now?</h2>
        <ul className="needs">
          {NEEDS.map((n) => (
            <li key={n.to}>
              <a href={`#${n.to}`}>
                <b>{n.title}</b>
                <span>
                  {n.to === "pause" && pause
                    ? pause.until > now ? `${clock(pause.until - now)} left on your pause.` : "Your ten minutes are up. See how you feel."
                    : n.body}
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>
      <div className="band">
        <div className="pair">
          <section>
            <h2>{step.title}</h2>
            <p>{step.body}</p>
            <button
              className={done ? "quiet" : ""}
              aria-pressed={done}
              onClick={() => update((s) => ({ ...s, stepsDone: done ? s.stepsDone.filter((d) => d !== stepId) : [...s.stepsDone, stepId] }))}
            >
              {done ? "Done today" : "Mark as done"}
            </button>
          </section>
          <CheckInForm />
        </div>
      </div>
    </>
  );
}
