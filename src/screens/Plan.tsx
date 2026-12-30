import { useState, type FormEvent, type ReactNode } from "react";
import { Glyph } from "../components/Glyph.tsx";
import { Lines, Support } from "../components/Support.tsx";
import { Button, ButtonLink, ChipButton, Column, Field, Input, Row, TextArea } from "../components/ui.tsx";
import { linesFor } from "../lib/helplines.ts";
import { here } from "../lib/native.ts";
import { useStep } from "../lib/nav.ts";
import { isNight } from "../lib/night.ts";
import { addPerson, setPhone } from "../lib/people.ts";
import { dial } from "../lib/phone.ts";
import { AWAY, BLANK, HARM, HELPS, LINES, setPlan, toolFor } from "../lib/plan.ts";
import { checkRisk } from "../lib/safety.ts";
import { useStore, type Plan as Made } from "../lib/store.ts";

const STEPS = ["helps", "people", "away", "line"] as const;

export function Plan() {
  const { plan, people, profile } = useStore();
  const [step, setStep] = useStep("start");
  const p = plan ?? BLANK;
  const at = STEPS.indexOf(step as (typeof STEPS)[number]);

  if (at < 0) return plan ? <Ready plan={plan} onChange={() => setStep("helps")} /> : <Intro onStart={() => setStep("helps")} />;

  const last = at === STEPS.length - 1;
  const ask = (title: string, hint: string, filled: boolean, children: ReactNode) => (
    <Column>
      <p className="text-sm text-soft">Question {at + 1} of 4</p>
      <h1>{title}</h1>
      <p>{hint}</p>
      {children}
      {/* The last question is over once it's answered, so Back shouldn't return to it. */}
      <Button look={filled ? "solid" : "quiet"} onClick={() => setStep(last ? "ready" : STEPS[at + 1]!, { replace: last })}>
        {last ? "Finish my plan" : filled ? "Next" : "Skip this one"}
      </Button>
    </Column>
  );
  const flip = (xs: string[], x: string) => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
  const pick = (options: string[], on: string[], change: (xs: string[]) => void) => (
    <Row role="group" aria-label="Choices">
      {[...new Set([...options, ...on])].map((o) => <Button key={o} look="choice" aria-pressed={on.includes(o)} onClick={() => change(flip(on, o))}>{o}</Button>)}
    </Row>
  );

  if (step === "helps") {
    return ask("What gets you through ten minutes?", "Small things you can do on your own, in the dark. Pick as many as you like.", p.helps.length > 0, (
      <>
        {pick(HELPS.map((h) => h.label), p.helps, (helps) => setPlan({ helps }))}
        <Add id="plan-help" label="Something else that helps" onAdd={(x) => setPlan({ helps: [...new Set([...p.helps, x])] })} />
        <Support risk={checkRisk(p.helps.join(". "))} />
      </>
    ));
  }

  if (step === "people") {
    const names = p.people.map((a) => a.name);
    const set = (names: string[]) => setPlan({ people: names.map((name) => people.find((a) => a.name === name) ?? p.people.find((a) => a.name === name) ?? { name, phone: "" }) });
    return ask("Who could you call, even late?", "Someone who’d want you to ring. Not your ex.", p.people.length > 0, (
      <>
        {people.length + names.length > 0 && pick(people.map((a) => a.name), names, set)}
        <Add
          id="plan-person"
          label={people.length + names.length ? "Add someone else" : "A friend, a sister, your dad. First names are fine."}
          onAdd={(name) => {
            addPerson({ name, phone: "" });
            set([...new Set([...names, name])]);
          }}
        />
        {p.people.map((a, i) => (
          <Field key={a.name}>
            {a.name}’s number, if you want to call from here
            <Input id={`phone-${i}`} type="tel" autoComplete="off" maxLength={24} value={a.phone} onChange={(e) => setPhone(a.name, e.target.value)} />
          </Field>
        ))}
        <p className="text-sm text-soft">Names and numbers stay {here()}.</p>
      </>
    ));
  }

  if (step === "away") {
    return ask("What’s better out of reach?", "Things that make a bad night worse. Put them away while it’s calm, or give them to someone.", p.away.length > 0, (
      <>
        {pick(AWAY, p.away, (away) => setPlan({ away }))}
        {p.away.includes(HARM) && (
          <div className="grid w-full animate-arrive gap-4" role="status">
            <p className="border-l-2 border-thread pl-5">That’s a good one to put away. Ask someone to hold on to it for you, today if you can. And if you’ve been thinking about hurting yourself, please tell someone now. You don’t have to wait for a bad night.</p>
            <Lines lines={linesFor(profile!.country, "self_harm")} />
          </div>
        )}
        <Add id="plan-away" label="Something else" onAdd={(x) => setPlan({ away: [...new Set([...p.away, x])] })} />
        <Support risk={checkRisk(p.away.filter((a) => a !== HARM).join(". "))} />
      </>
    ));
  }

  return ask("What do you want to hear that night?", "Say it the way you’d say it to a friend. One line is enough.", p.line.trim() !== "", (
    <>
      <Field>
        A note to yourself
        <TextArea id="plan-line" rows={2} maxLength={300} value={p.line} onChange={(e) => setPlan({ line: e.target.value })} />
      </Field>
      <Row>{LINES.filter((l) => l !== p.line).map((l) => <ChipButton key={l} onClick={() => setPlan({ line: l })}>{l}</ChipButton>)}</Row>
      <Support risk={checkRisk(p.line)} />
    </>
  ));
}

function Add({ id, label, onAdd }: { id: string; label: string; onAdd: (text: string) => void }) {
  const [text, setText] = useState("");
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onAdd(text.trim());
    setText("");
  };
  return (
    <form className="grid w-full grid-cols-[1fr_auto] items-end gap-2.5" onSubmit={add}>
      <Field>
        {label}
        <Input id={id} maxLength={40} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Button type="submit" look="quiet" className="h-13" disabled={!text.trim()}>Add</Button>
    </form>
  );
}

function Intro({ onStart }: { onStart: () => void }) {
  return (
    <Column>
      <h1>A plan for bad nights.</h1>
      <p>Thinking is hard at 2am. So decide now what helps, who to call and what to keep out of reach, and Strings will put it first when the night comes.</p>
      <p>Four short questions. Skip any you like.</p>
      <Button onClick={onStart}>Make my plan</Button>
      <p className="text-sm text-soft">It stays {here()}. If a professional has already made a safety plan with you, keep using that one.</p>
    </Column>
  );
}

function Ready({ plan, onChange }: { plan: Made; onChange: () => void }) {
  const { profile } = useStore();
  return (
    <Column className="gap-8">
      <h1>{isNight() ? "You planned for this." : "Your plan for a bad night."}</h1>
      {plan.line.trim() && <p className="border-l-2 border-thread pl-5 font-display text-xl leading-[1.35] wrap-anywhere">{plan.line}</p>}
      {plan.helps.length > 0 && (
        <section className="grid w-full gap-4">
          <h2>Do one of these</h2>
          <ul className="w-full border-t border-hair">
            {plan.helps.map((h) => {
              const to = toolFor(h);
              return (
                <li key={h} className="border-b border-hair">
                  {to ? (
                    <a data-tap className="group flex min-h-14 items-center justify-between gap-4 py-3 no-underline" href={`#${to}`}>
                      <span className="decoration-1 underline-offset-4 group-hover:underline">{h}</span>
                      <Glyph of="next" className="size-5 text-soft transition-[translate] duration-300 group-hover:translate-x-1" />
                    </a>
                  ) : <span className="flex min-h-14 items-center py-3 wrap-anywhere">{h}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {plan.people.length > 0 && (
        <section className="grid w-full gap-4">
          <h2>{plan.helps.length ? "Or call someone" : "Call someone"}</h2>
          <Lines lines={plan.people.map((a) => { const tel = dial(a.phone); return { name: "", contact: a.name, href: tel ?? "#people", note: tel ? "Tap to call" : "Send a message" }; })} />
        </section>
      )}
      {plan.away.length > 0 && (
        <section className="grid w-full gap-4">
          <h2>Out of reach?</h2>
          <p>Put these away first, or hand them to someone: {plan.away.map((a) => a === HARM ? "anything you could hurt yourself with" : AWAY.includes(a) ? a.charAt(0).toLowerCase() + a.slice(1) : a).join(", ")}.</p>
        </section>
      )}
      <section className="grid w-full gap-4">
        <h2>If it’s more than a bad night</h2>
        <Lines lines={linesFor(profile!.country, "self_harm")} />
        <p>You don’t need an emergency to call. If you’re in danger, <a href="#help">get help now</a>.</p>
      </section>
      <Row>
        <Button look="quiet" onClick={onChange}>Change my plan</Button>
        <ButtonLink look="quiet" href="#home">Back to now</ButtonLink>
      </Row>
    </Column>
  );
}
