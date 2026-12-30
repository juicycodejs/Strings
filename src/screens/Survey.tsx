import { useState, type FormEvent, type ReactNode } from "react";
import { AddPerson } from "../components/AddPerson.tsx";
import { Needs } from "../components/Needs.tsx";
import { Thread } from "../components/Thread.tsx";
import { Button, Field, Nudge, Row, Select, TextButton } from "../components/ui.tsx";
import { HELP, guessCountry, type Country } from "../lib/helplines.ts";
import { inWords } from "../lib/backup.ts";
import { lived, stepFor } from "../lib/journey.ts";
import { here } from "../lib/native.ts";
import { useStep } from "../lib/nav.ts";
import { MOST, NOBODY, join, withPeople } from "../lib/people.ts";
import { NO_ANSWERS, answersOf, rankNeeds, slotAt, type Answers, type Help, type Since, type Slot, type Trigger } from "../lib/personal.ts";
import { journeyDay, localDate, update, useStore, type Ally, type Profile, type Weight } from "../lib/store.ts";
import { needFor } from "./Home.tsx";

const HARD: [Slot, string][] = [["morning", "Morning"], ["day", "Daytime"], ["evening", "Evening"], ["night", "Night"]];
const TRIGGERS: [Trigger, string][] = [
  ["couples", "Couples and romantic films"], ["songs", "Songs or places"], ["profile", "Their profile"], ["alone", "Empty time alone"], ["work", "Bad news about work"],
];
const HELPS: [Help, string][] = [
  ["people", "Talking to people I love"], ["writing", "Writing it down"], ["busy", "Keeping busy"], ["quiet", "Quiet and breathing"], ["laughing", "Laughing"],
];
const SINCE: [Since, string][] = [["days", "In the last few days"], ["weeks", "In the last few weeks"], ["months", "A few months ago"], ["longer", "Longer ago than that"]];
const WEIGHTS: [Weight, string][] = [
  ["job", "I’m out of work too"], ["home", "We lived together"], ["friends", "We share friends"], ["family", "Family is hard right now"], ["afraid", "I was sometimes afraid of them"],
];

interface Draft extends Answers { weights: Weight[]; country: Country; adult: boolean; people: Ally[]; nobody: boolean; /** Typed, and not added yet. */ who: Ally }
/** Survives a detour to Get help and back. Cleared once it's saved. */
let draft: Draft | null = null;

const STEPS = ["start", "since", "hard", "triggers", "helps", "else", "people", "done"];
const ASKED = STEPS.length - 2;

export function Survey() {
  const { profile, people } = useStore();
  const [step, setStep] = useStep("start");
  const [d, setD] = useState<Draft>(() => draft ?? {
    ...NO_ANSWERS, ...(profile ? answersOf(profile) : {}),
    weights: profile?.weights ?? [], country: profile?.country ?? guessCountry(), adult: profile !== null, people, nobody: profile?.nobody ?? false, who: NOBODY,
  });
  // Builds on the draft, because two changes can land before the next render.
  const set = (part: Partial<Draft>) => {
    draft = { ...(draft ?? d), ...part };
    setD(draft);
  };
  const at = Math.max(0, STEPS.indexOf(step));
  const next = () => setStep(STEPS[at + 1]!);
  const many = <T,>(xs: T[], x: T) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);

  const { since, hard, triggers, helps } = d;
  const today = localDate();
  const nobody = d.nobody && d.people.length === 0;
  const kept = profile ? lived(profile, today) : undefined;
  const made: Profile = { startedOn: profile?.startedOn ?? today, weights: d.weights, country: d.country, answers: { since, hard, triggers, helps }, kept, nobody };

  // After a reload the steps are remembered but the tick isn't.
  if (at === 0 || !d.adult) {
    return (
      <Shell tangle={1}>
        <form className="grid w-full max-w-160 content-start justify-items-start gap-6" onSubmit={(e: FormEvent) => { e.preventDefault(); if (at === 0) next(); }}>
          <h1>{profile ? "Let’s see what’s changed." : "Let’s make this yours."}</h1>
          <p>Six quick questions, about a minute. Skip anything you don’t feel like answering.</p>
          <Field>
            Where are you? This sets which helplines you see.
            <Select id="country" value={d.country} onChange={(e) => set({ country: e.target.value as Country })}>
              {Object.entries(HELP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
            </Select>
          </Field>
          <label className="flex min-h-12 cursor-pointer items-start gap-3">
            <span className="relative my-px flex-none">
              <input className="peer block size-6.5 cursor-pointer appearance-none rounded-lg border border-edge bg-raw checked:border-thread checked:bg-thread" id="adult" type="checkbox" required checked={d.adult} onChange={(e) => set({ adult: e.target.checked })} />
              <svg className="pointer-events-none absolute inset-0 m-auto hidden size-[23px] fill-none stroke-white stroke-4 peer-checked:block" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10" /></svg>
            </span>
            I’m 18 or older, and I understand Strings isn’t therapy or an emergency service.
          </label>
          <p className="text-sm text-soft">Your answers stay {here()}. If you talk to Twine, the AI, they’re sent along so it knows what helps.</p>
          <Row>
            <Button type="submit">Start</Button>
            {!profile && <TextButton type="button" disabled={!d.adult} onClick={() => setStep("done")}>I need it now, skip the questions</TextButton>}
          </Row>
          {!profile && <p className="text-sm text-soft">Used Strings before? <a href="#backup">Bring your words back</a></p>}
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
        <h1>Here’s how yours starts.</h1>
        <div className="grid w-full gap-10 wide:grid-cols-2 wide:gap-16">
          <div className="grid content-start justify-items-start gap-6">
            <h2>First on your screen {slot === "night" ? "tonight" : "right now"}</h2>
            <Needs choices={first.map((n) => ({ title: needFor(n, nobody).title, body: needFor(n, nobody).body, icon: n }))} />
          </div>
          <div className="grid content-start justify-items-start gap-6">
            <h2>Your one small thing today</h2>
            <p><b>{thing.title}.</b> {thing.body}</p>
            <h2>And after that</h2>
            <p>The order changes with the time of day, and with what leaves you lighter. You can change your answers whenever you like.</p>
            {d.people.length > 0 && <p>{inWords(d.people.map((p) => p.name))} {d.people.length === 1 ? "is" : "are"} one tap away, under “I need my people”.</p>}
            {nobody && <p>If someone comes to mind, you can add them under “I need a person”.</p>}
            {d.weights.includes("afraid") && <Nudge>You said you were sometimes afraid of them. Strings won’t nudge you towards contact, and <a href="#help">Get help</a> lists people who deal with exactly this.</Nudge>}
            <Button
              onClick={() => {
                update((s) => withPeople({ ...s, profile: made }, d.people, nobody));
                draft = null;
                location.replace("#home");
              }}
            >
              Open Strings
            </Button>
          </div>
        </div>
      </Shell>
    );
  }

  const question = (title: string, hint: string, options: ReactNode, any: boolean) => (
    <Shell tangle={1 - at * 0.11}>
      <p className="text-sm text-soft">Question {at} of {ASKED}</p>
      <h1>{title}</h1>
      <p>{hint}</p>
      <div className="flex max-w-190 flex-wrap gap-3 max-[30rem]:grid max-[30rem]:w-full" role="group" aria-label={title}>{options}</div>
      <Button look={any ? "solid" : "quiet"} onClick={next}>{any ? "Next" : "Skip this one"}</Button>
    </Shell>
  );
  const list = <T extends string>(all: [T, string][], on: T[], pick: (v: T) => void) =>
    all.map(([v, label]) => <Button key={v} look="choice" size="answer" aria-pressed={on.includes(v)} onClick={() => pick(v)}>{label}</Button>);

  if (step === "since") return question("When did it end?", "Roughly is fine.", list(SINCE, since ? [since] : [], (v) => set({ since: since === v ? null : v })), since !== null);
  if (step === "hard") return question("When is it hardest?", "Pick as many as you like. Strings will be ready for those hours.", list(HARD, hard, (v) => set({ hard: many(hard, v) })), hard.length > 0);
  if (step === "triggers") return question("What tends to set it off?", "Pick as many as you like.", list(TRIGGERS, triggers, (v) => set({ triggers: many(triggers, v) })), triggers.length > 0);
  if (step === "helps") return question("What helps, even a little?", "Pick as many as you like. These move to the top.", list(HELPS, helps, (v) => set({ helps: many(helps, v) })), helps.length > 0);
  if (step === "else") return question("Is anything else sitting on top of it?", "This changes your daily steps, and what Strings will never suggest.", list(WEIGHTS, d.weights, (v) => set({ weights: many(d.weights, v) })), d.weights.length > 0);

  const typed = d.who.name.trim() !== "";
  const some = d.people.length > 0 || typed;
  return (
    <Shell tangle={1 - at * 0.11}>
      <p className="text-sm text-soft">Question {at} of {ASKED}</p>
      <h1>Who could you talk to about this?</h1>
      <p>People you love and feel comfortable with. Not your ex.</p>
      {d.people.length > 0 && (
        <ul className="w-full max-w-160 border-t border-hair">
          {d.people.map((p) => (
            <li key={p.name} className="flex items-center justify-between gap-4 border-b border-hair py-1.5">
              <span className="wrap-anywhere"><b>{p.name}</b> <span className="whitespace-nowrap text-soft">{p.phone}</span></span>
              <TextButton className="flex-none" aria-label={`Remove ${p.name}`} onClick={() => set({ people: d.people.filter((q) => q.name !== p.name) })}>Remove</TextButton>
            </li>
          ))}
        </ul>
      )}
      {d.people.length < MOST && <AddPerson who={d.who} onWho={(who) => set({ who })} onAdd={(who) => set({ people: join(d.people, who), nobody: false, who: NOBODY })} />}
      {!some && <Button look="choice" size="answer" aria-pressed={d.nobody} onClick={() => set({ nobody: !d.nobody })}>I can’t think of anyone right now</Button>}
      {!some && d.nobody && <Nudge>That’s okay. It’s hard to think of people on a bad day, and you can add someone later. Until then, Strings will show you people who’ll pick up.</Nudge>}
      <p className="text-sm text-soft">With a number, reaching them takes one tap. Names and numbers stay {here()}. Strings never contacts anyone for you, and Twine never sees them.</p>
      {/* A name that was typed and never added still counts. */}
      <Button look={some || d.nobody ? "solid" : "quiet"} onClick={() => { if (typed) set({ people: join(d.people, d.who), nobody: false, who: NOBODY }); next(); }}>{some || d.nobody ? "Next" : "Skip this one"}</Button>
    </Shell>
  );
}

/** The thread loosens with every question answered. */
function Shell({ tangle, children }: { tangle: number; children: ReactNode }) {
  return (
    <>
      <Thread height="low" tangle={tangle} label="" />
      <section className="mx-auto grid max-w-page justify-items-start gap-6 px-gut pt-4 short:gap-4">{children}</section>
    </>
  );
}
