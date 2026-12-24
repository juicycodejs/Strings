import { useState } from "react";
import { Thread } from "../components/Thread.tsx";
import { NO_ANSWERS, rankNeeds, type Answers, type Slot } from "../lib/personal.ts";
import { useStore } from "../lib/store.ts";
import { NEEDS } from "./Home.tsx";
import { HARD, HELPS, TRIGGERS, seedSurvey } from "./Survey.tsx";

const MOMENTS = [
  { time: "8:15", part: "am", title: "You wake up and remember.", body: "One small thing to do today, picked for you. Some days it's a walk. Some days it's a glass of water." },
  { time: "6:40", part: "pm", title: "Your song comes on in a shop.", body: "What to do in the next minute, and a better question than “why me?”" },
  { time: "11:20", part: "pm", title: "Your thumb is over their name.", body: "Type it here instead, and wait ten minutes. It's still your choice after that." },
  { time: "2:05", part: "am", title: "You're awake and it's all replaying.", body: "Leave the thought here until morning. If a bad dream woke you, start with getting back to the room." },
];

/** The real ranking, run live, so what people see here is what they'd get. */
function Preview() {
  const [slot, setSlot] = useState<Slot>("evening");
  const [a, setA] = useState<Answers>({ ...NO_ANSWERS, triggers: ["profile"], helps: ["people"] });
  const flip = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const picked = { ...a, hard: [slot] };
  const { first } = rankNeeds(picked, slot);

  return (
    <div className="split tryit">
      <div className="part">
        <h2>Your first screen depends on you</h2>
        <fieldset>
          <legend>Say it's hardest in the</legend>
          <div className="row">
            {HARD.map(([v, label]) => <button key={v} className="choice" aria-pressed={slot === v} onClick={() => setSlot(v)}>{label}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>what sets you off is</legend>
          <div className="row">
            {TRIGGERS.map(([v, label]) => <button key={v} className="choice" aria-pressed={a.triggers.includes(v)} onClick={() => setA({ ...a, triggers: flip(a.triggers, v) })}>{label}</button>)}
          </div>
        </fieldset>
        <fieldset>
          <legend>and what helps a little is</legend>
          <div className="row">
            {HELPS.map(([v, label]) => <button key={v} className="choice" aria-pressed={a.helps.includes(v)} onClick={() => setA({ ...a, helps: flip(a.helps, v) })}>{label}</button>)}
          </div>
        </fieldset>
      </div>
      <div className="part">
        <h3>Then Strings opens with this</h3>
        <ol className="needs plain-needs" aria-live="polite">
          {first.map((n) => <li key={n}><b>{NEEDS[n].title}</b><span>{NEEDS[n].body}</span></li>)}
        </ol>
        <a className="button" href="#survey" onClick={() => seedSurvey(picked)}>Start with these answers</a>
      </div>
    </div>
  );
}

export function Landing() {
  const { profile } = useStore();
  const go = profile ? <a className="button" href="#home">Open Strings</a> : <a className="button" href="#survey">Make it yours</a>;

  return (
    <>
      <div className="hero landing-hero">
        <h1>It feels like one big knot. It won't always.</h1>
        <p>Strings helps you through the first weeks after a breakup: the next ten minutes, then the next thirty days.</p>
        <div className="row">
          {go}
          {!profile && <span className="small">Five quick questions. Skip any of them.</span>}
        </div>
      </div>
      <Thread tangle={1} label="A red thread in a tangle. You can pull on it." />
      <section className="column full moments">
        <h2>For the moments nobody else is around for</h2>
        <ul>
          {MOMENTS.map((m) => (
            <li key={m.time}>
              <span className="time">{m.time}<small>{m.part}</small></span>
              <div><h3>{m.title}</h3><p>{m.body}</p></div>
            </li>
          ))}
        </ul>
      </section>
      <div className="band flush">
        <section className="column full"><Preview /></section>
      </div>
      <section className="column full">
        <div className="split">
          <div className="part">
            <h2>What you write is yours</h2>
            <p>There's no account, no ads and no tracking. Letters, check-ins and names stay in your browser.</p>
            <p>The one exception is Twine, the AI you can talk to. Those messages and your survey answers go to the company that runs the AI.</p>
          </div>
          <div className="part">
            <h2>What Strings isn't</h2>
            <p>It isn't therapy, and it can't help in an emergency. It's an early version for adults, and no mental health professional has reviewed it yet.</p>
            <p>If tonight feels unsafe, <a href="#help">talk to a real person now</a>. You don't need to sign up for that.</p>
          </div>
        </div>
      </section>
      <div className="ending">
        <Thread tangle={0.04} label="The same thread, nearly straight" />
        <div className="hero">
          <h2>It comes loose a little at a time.</h2>
          <div className="row">{go}</div>
        </div>
      </div>
    </>
  );
}
