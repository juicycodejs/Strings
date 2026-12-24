import { useState, type FormEvent, type ReactNode } from "react";
import { Icon } from "../components/Icon.tsx";
import { Thread } from "../components/Thread.tsx";
import { HELP, guessCountry, type Country } from "../lib/helplines.ts";
import { planFor, stepFor } from "../lib/journey.ts";
import { useStep } from "../lib/nav.ts";
import { NO_ANSWERS, answersOf, rankNeeds, slotAt, type Answers, type Help, type Since, type Slot, type Trigger } from "../lib/personal.ts";
import { journeyDay, localDate, update, useStore, type Profile, type Weight } from "../lib/store.ts";
import { NEEDS } from "./Home.tsx";

const HARD: [Slot, string][] = [["morning", "Morning"], ["day", "Daytime"], ["evening", "Evening"], ["night", "Night"]];
const TRIGGERS: [Trigger, string][] = [
  ["couples", "Couples and romantic films"], ["songs", "Songs or places"], ["profile", "Their profile"], ["alone", "Empty time alone"], ["work", "Bad news about work"],
];
const HELPS: [Help, string][] = [
  ["people", "Talking to people I love"], ["writing", "Writing it down"], ["busy", "Keeping busy"], ["quiet", "Quiet and breathing"], ["laughing", "Laughing"],
];
const SINCE: [Since, string][] = [["days", "In the last few days"], ["weeks", "In the last few weeks"], ["months", "A few months ago"], ["longer", "Longer ago than that"]];
const WEIGHTS: [Weight, string][] = [
  ["job", "I'm out of work too"], ["home", "We lived together"], ["friends", "We share friends"], ["family", "Family is hard right now"], ["afraid", "I was sometimes afraid of them"],
];

interface Draft extends Answers { weights: Weight[]; country: Country; adult: boolean }
/** Survives a detour to Get help and back. Cleared once it's saved. */
let draft: Draft | null = null;

const STEPS = ["start", "since", "hard", "triggers", "helps", "else", "done"];

export function Survey() {
  const { profile } = useStore();
  const [step, setStep] = useStep("start");
  const [d, setD] = useState<Draft>(() => draft ?? {
    ...NO_ANSWERS, ...(profile ? answersOf(profile) : {}),
    weights: profile?.weights ?? [], country: profile?.country ?? guessCountry(), adult: profile !== null,
  });
  const set = (part: Partial<Draft>) => {
    draft = { ...d, ...part };
    setD(draft);
  };
  const at = Math.max(0, STEPS.indexOf(step));
  const next = () => setStep(STEPS[at + 1]!);
  const many = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

  const { since, hard, triggers, helps } = d;
  const today = localDate();
  const kept = profile ? planFor(profile).slice(0, journeyDay(profile, today)).map((s) => s.title) : undefined;
  const made: Profile = { startedOn: profile?.startedOn ?? today, weights: d.weights, country: d.country, answers: { since, hard, triggers, helps }, kept };

  // After a reload the steps are remembered but the tick isn't.
  if (at === 0 || !d.adult) {
    return (
      <Shell tangle={1}>
        <form className="part" onSubmit={(e: FormEvent) => { e.preventDefault(); if (at === 0) next(); }}>
          <h1>{profile ? "Let's see what's changed." : "Let's make this yours."}</h1>
          <p>Five quick questions, about a minute. Skip anything you don't feel like answering.</p>
          <label className="field">
            Where are you? This sets which helplines you see.
            <select id="country" value={d.country} onChange={(e) => set({ country: e.target.value as Country })}>
              {Object.entries(HELP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </select>
          </label>
          <label className="tick">
            <input id="adult" type="checkbox" required checked={d.adult} onChange={(e) => set({ adult: e.target.checked })} />
            I'm 18 or older, and I understand Strings isn't therapy or an emergency service.
          </label>
          <p className="small">Your answers stay in this browser. If you talk to Twine, the AI, they're sent along so it knows what helps.</p>
          <div className="row">
            <button type="submit">Start</button>
            {!profile && <button type="button" className="plain" disabled={!d.adult} onClick={() => setStep("done")}>I need it now, skip the questions</button>}
          </div>
        </form>
      </Shell>
    );
  }

  if (step === "done") {
    const slot = slotAt();
    const { first } = rankNeeds(made.answers!, slot);
    const thing = stepFor(journeyDay(made, today), made);
    return (
      <Shell tangle={0.3}>
        <h1>Here's how yours starts.</h1>
        <div className="split">
          <div className="part">
            <h2>First on your screen {slot === "night" ? "tonight" : "right now"}</h2>
            <ol className="needs plain-needs">
              {first.map((n) => <li key={n}><Icon of={n} /><b>{NEEDS[n].title}</b><span>{NEEDS[n].body}</span></li>)}
            </ol>
          </div>
          <div className="part">
            <h2>Your one small thing today</h2>
            <p><b>{thing.title}.</b> {thing.body}</p>
            <h2>And after that</h2>
            <p>The order changes with the time of day, and with what leaves you lighter. You can change your answers whenever you like.</p>
            {d.weights.includes("afraid") && <p className="nudge">You said you were sometimes afraid of them. Strings won't nudge you towards contact, and <a href="#help">Get help</a> lists people who deal with exactly this.</p>}
            <button
              onClick={() => {
                update((s) => ({ ...s, profile: made }));
                draft = null;
                location.replace("#home");
              }}
            >
              Open Strings
            </button>
          </div>
        </div>
      </Shell>
    );
  }

  const question = (title: string, hint: string, options: ReactNode, any: boolean) => (
    <Shell tangle={1 - at * 0.12}>
      <p className="small">Question {at} of 5</p>
      <h1>{title}</h1>
      <p>{hint}</p>
      <div className="answers" role="group" aria-label={title}>{options}</div>
      <button className={any ? "" : "quiet"} onClick={next}>{any ? "Next" : "Skip this one"}</button>
    </Shell>
  );
  const list = <T extends string>(all: [T, string][], on: T[], pick: (v: T) => void) =>
    all.map(([v, label]) => <button key={v} className="choice" aria-pressed={on.includes(v)} onClick={() => pick(v)}>{label}</button>);

  if (step === "since") return question("When did it end?", "Roughly is fine.", list(SINCE, since ? [since] : [], (v) => set({ since: since === v ? null : v })), since !== null);
  if (step === "hard") return question("When is it hardest?", "Pick as many as you like. Strings will be ready for those hours.", list(HARD, hard, (v) => set({ hard: many(hard, v) })), hard.length > 0);
  if (step === "triggers") return question("What tends to set it off?", "Pick as many as you like.", list(TRIGGERS, triggers, (v) => set({ triggers: many(triggers, v) })), triggers.length > 0);
  if (step === "helps") return question("What helps, even a little?", "Pick as many as you like. These move to the top.", list(HELPS, helps, (v) => set({ helps: many(helps, v) })), helps.length > 0);
  return question("Is anything else sitting on top of it?", "This changes your daily steps, and what Strings will never suggest.", list(WEIGHTS, d.weights, (v) => set({ weights: many(d.weights, v) })), d.weights.length > 0);
}

/** The thread loosens with every question answered. */
function Shell({ tangle, children }: { tangle: number; children: ReactNode }) {
  return (
    <>
      <Thread tangle={tangle} label="" />
      <section className="column full survey-step">{children}</section>
    </>
  );
}
