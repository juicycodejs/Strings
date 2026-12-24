import { CheckInForm } from "../components/CheckInForm.tsx";
import { Morning } from "../components/Morning.tsx";
import { Needs } from "../components/Needs.tsx";
import { Thread } from "../components/Thread.tsx";
import { Button, Column, LinkRow, TextLink } from "../components/ui.tsx";
import { stepFor } from "../lib/journey.ts";
import { answered, answersOf, headline, rankNeeds, slotAt, type Need } from "../lib/personal.ts";
import { journeyDay, update, useStore } from "../lib/store.ts";
import { useNow } from "../lib/useNow.ts";

export const NEEDS: Record<Need, { to: string; title: string; body: string }> = {
  night: { to: "night", title: "I can't sleep", body: "For a loud head, a bad dream, or lying there for ages." },
  people: { to: "people", title: "I need my people", body: "Message a friend or family. The words are already written." },
  setoff: { to: "setoff", title: "Something set me off", body: "A couple, a film, a song, and now it's “why me?”" },
  pause: { to: "pause", title: "I'm about to text my ex", body: "Or look at their profile. Wait ten minutes with me first." },
  talk: { to: "talk", title: "I need to talk", body: "Twine is an AI that listens, helps you think, or makes you laugh." },
  calm: { to: "calm", title: "Calm me down", body: "Breathe along with a string for a minute." },
  untangle: { to: "untangle", title: "Take my mind off it", body: "A small puzzle about undoing knots." },
  write: { to: "write", title: "Get it out of my head", body: "A letter you'll never send, or just what happened today." },
};

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Home() {
  const { profile, pause, stepsDone, outcomes } = useStore();
  const now = useNow(pause !== null);
  const answers = answersOf(profile!);
  const slot = slotAt();
  const { first, more } = rankNeeds(answers, slot, outcomes);
  const day = journeyDay(profile!);
  const step = stepFor(day, profile!);
  const stepId = Math.min(day, 30);
  const done = stepsDone.includes(stepId);
  const tangle = Math.max(0.04, 1 - (day - 1) / 29);

  return (
    <>
      <div className="mx-auto grid max-w-page gap-3.5 px-gut pt-[clamp(1.75rem,6vw,3.5rem)]">
        <h1>{slot === "night" ? "Night" : "Day"} {day}. {headline(answers, slot, day)}</h1>
      </div>
      <Thread tangle={tangle} label={`A red thread, ${Math.round(tangle * 100)} percent tangled`} />
      <Morning />
      <Column full>
        <h2>What do you need right now?</h2>
        <Needs
          wide
          choices={first.map((k) => ({
            title: NEEDS[k].title,
            body: k === "pause" && pause
              ? pause.until > now ? `${clock(pause.until - now)} left on your pause.` : "Your ten minutes are up. See how you feel."
              : NEEDS[k].body,
            icon: k,
            href: `#${NEEDS[k].to}`,
          }))}
        />
        <LinkRow>
          {more.map((k) => <TextLink key={k} href={`#${NEEDS[k].to}`}>{NEEDS[k].title}</TextLink>)}
        </LinkRow>
        <p className="text-sm text-soft">
          {answered(answers)
            ? <>In this order because of what you told us and what's helped so far. <a href="#survey">Change your answers</a></>
            : <>This is the same order everyone gets. <a href="#survey">Answer five quick questions</a> to make it yours.</>}
        </p>
      </Column>
      <div className="mt-14 -mb-18 bg-raw/60">
        <div className="mx-auto grid max-w-page gap-12 px-gut pt-12 pb-16 pair:grid-cols-[2fr_3fr]">
          <section className="grid content-start justify-items-start gap-4.5">
            <h2>{step.title}</h2>
            <p>{step.body}</p>
            <Button
              look={done ? "quiet" : "solid"}
              aria-pressed={done}
              onClick={() => update((s) => ({ ...s, stepsDone: done ? s.stepsDone.filter((d) => d !== stepId) : [...s.stepsDone, stepId] }))}
            >
              {done ? "Done today" : "Mark as done"}
            </Button>
          </section>
          <CheckInForm />
        </div>
      </div>
    </>
  );
}
