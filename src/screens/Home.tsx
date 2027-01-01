import { CheckInForm } from "../components/CheckInForm.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { NeedMark } from "../components/Icon.tsx";
import { Morning } from "../components/Morning.tsx";
import { Needs } from "../components/Needs.tsx";
import { Stars } from "../components/Stars.tsx";
import { Thread } from "../components/Thread.tsx";
import { Button, ButtonLink, Card, Chip, Column, Row } from "../components/ui.tsx";
import { demo } from "../community/demo-info.ts";
import { hour, useStatus } from "../community/live.ts";
import { stepFor } from "../lib/journey.ts";
import { native } from "../lib/native.ts";
import { answered, answersOf, headline, rankNeeds, slotAt, type Need } from "../lib/personal.ts";
import { dial } from "../lib/phone.ts";
import { wantsPlan } from "../lib/plan.ts";
import { journeyDay, localDate, update, useStore, type Plan } from "../lib/store.ts";
import { useNow } from "../lib/useNow.ts";
import { dated } from "./Backup.tsx";

export const NEEDS: Record<Need, { to: string; title: string; body: string }> = {
  night: { to: "night", title: "I can’t sleep", body: "For a loud head, a bad dream, or lying there for ages." },
  people: { to: "people", title: "I need my people", body: "Message a friend or family. The words are already written." },
  someone: { to: "someone", title: "I need someone to listen", body: "A trained volunteer, by text." },
  setoff: { to: "setoff", title: "Something set me off", body: "A couple, a film, a song, and now it’s “why me?”" },
  pause: { to: "pause", title: "I’m about to text my ex", body: "Or look at their profile. Wait ten minutes with me first." },
  talk: { to: "talk", title: "I need to talk", body: "Twine is an AI that listens, helps you think, or makes you laugh." },
  calm: { to: "calm", title: "Calm me down", body: "Breathe along with a string for a minute." },
  untangle: { to: "untangle", title: "Take my mind off it", body: "A small puzzle about undoing knots." },
  write: { to: "write", title: "Get it out of my head", body: "A letter you’ll never send, or what you don’t say out loud." },
};

/** "I need my people" would only hurt someone who can't think of anyone right now. */
export const needFor = (n: Need, nobody = false) =>
  n === "people" && nobody ? { ...NEEDS.people, title: "I need a person", body: "Someone who’ll pick up, day or night." } : NEEDS[n];

export function clock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Home() {
  const state = useStore();
  const { profile, pause, stepsDone, outcomes, plan, muted, people, savedAt } = state;
  const now = useNow(pause !== null);
  const answers = answersOf(profile!);
  const slot = slotAt();
  const volunteers = useStatus();
  const { first, more } = rankNeeds(answers, slot, outcomes, volunteers && (volunteers.open ? "in" : "out"));
  const need = (n: Need) => needFor(n, profile!.nobody);
  const day = journeyDay(profile!);
  const step = stepFor(day, profile!);
  const stepId = Math.min(day, 30);
  const done = stepsDone.includes(stepId);
  const tangle = Math.max(0.04, 1 - (day - 1) / 29);

  return (
    <>
      <div className="mx-auto max-w-page px-gut pt-[clamp(1.75rem,6vw,4rem)] pb-2 short:pt-3">
        <h1>{slot === "night" ? "Night" : "Day"} {day}. {headline(answers, slot, day)}</h1>
      </div>
      {/* Above the thread, so nobody has to scroll for it on a bad night. */}
      {wantsPlan(state, slot === "night", localDate()) && <Planned plan={plan!} night={slot === "night"} />}
      <div className="relative isolate">
        <Stars className="inset-y-0 -z-1" />
        <Thread tangle={tangle} label={`A thread, ${Math.round(tangle * 100)} percent tangled`} />
      </div>
      <Morning />
      <Column full>
        <h2>What do you need right now?</h2>
        <Needs
          wide
          choices={first.map((k) => ({
            title: need(k).title,
            body: k === "pause" && pause
              ? pause.until > now ? `${clock(pause.until - now)} left on your pause.` : "Your ten minutes are up. See how you feel."
              : k === "someone" && volunteers?.open ? `${need(k).body} ${volunteers.free ? "They’re" : "They’re all talking, but you can wait. They’re"} here until ${hour(volunteers.until!)}.${demo ? " This is a demo." : ""}`
              : need(k).body,
            icon: k,
            href: `#${NEEDS[k].to}`,
          }))}
        />
        <Row>
          {more.map((k) => <Chip key={k} className="group" href={`#${NEEDS[k].to}`}><NeedMark of={k} className="size-5 stroke-3" />{need(k).title}</Chip>)}
        </Row>
        <p className="max-w-[75ch] text-sm text-soft">
          {answered(answers)
            ? <>In this order because of what you told us and what’s helped so far. <a href="#survey">Change your answers</a></>
            : <>This is the same order everyone gets. <a href="#survey">Answer six quick questions</a> to make it yours.</>}
        </p>
      </Column>
      <div className="mx-auto mt-14 grid max-w-page gap-5 px-gut pair:grid-cols-[2fr_3fr]">
        <Card>
          <p className="text-soft">One small thing for today</p>
          <h2>{step.title}</h2>
          <p>{step.body}</p>
          <Row className="mt-auto">
            <Button
              look={done ? "quiet" : "solid"}
              aria-pressed={done}
              onClick={() => update((s) => ({ ...s, stepsDone: done ? s.stepsDone.filter((d) => d !== stepId) : [...s.stepsDone, stepId] }))}
            >
              {done ? <><Glyph of="check" className="-ml-1 size-5 stroke-2 text-thread" />Done today</> : "Mark as done"}
            </Button>
            {step.guide && !done && <ButtonLink look="quiet" href={`#${step.guide}`}>Show me how</ButtonLink>}
          </Row>
        </Card>
        <CheckInForm />
      </div>
      {/* Nobody should be sorting things out in the middle of the night. */}
      {slot !== "night" && (
        <Column full className="mt-14">
          <h2>For a calmer moment</h2>
          <Needs
            wide={people.length || profile!.nobody ? 3 : true}
            testid="calmer"
            choices={[
              ...(people.length || profile!.nobody ? [] : [{ icon: "people" as const, href: "#people", title: "Someone to talk to", body: "Add a name and a number, ready for when you need them." }]),
              { icon: "plan", href: "#plan", title: "A plan for bad nights", body: plan ? "It’s made. Strings puts it first when night comes." : "What helps and who to call, ready before you need it." },
              { icon: "mute", href: "#mute", title: "Make it harder to look", body: muted.length ? `Done in ${muted.length} ${muted.length === 1 ? "app" : "apps"}. They can’t surprise you there.` : "Mute them in the apps you use. They aren’t told." },
              { icon: "keep", href: "#backup", title: "Keep your words safe", body: savedAt ? `Last saved on ${dated(savedAt)}.` : `Save a copy, in case ${native ? "you lose this phone" : "this browser clears them"}.` },
            ]}
          />
        </Column>
      )}
    </>
  );
}

/** What they decided on a better day, before anything else. */
function Planned({ plan, night }: { plan: Plan; night: boolean }) {
  const ally = plan.people.find((a) => dial(a.phone));
  return (
    <div className="mx-auto max-w-page animate-arrive px-gut py-5 short:py-3">
      <Card className="max-w-read">
        <h2>{night ? "You planned for this." : "You have a plan for days like this."}</h2>
        {plan.line.trim() && <p className="border-l-2 border-thread pl-5 font-display text-lg leading-[1.35] wrap-anywhere">{plan.line}</p>}
        <Row>
          <ButtonLink href="#plan">Open my plan</ButtonLink>
          {ally && <ButtonLink look="quiet" href={dial(ally.phone)!}><Glyph of="phone" className="-ml-1 size-5" />Call {ally.name}</ButtonLink>}
        </Row>
      </Card>
    </div>
  );
}
