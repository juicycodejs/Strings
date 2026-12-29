import { useState, type FormEvent } from "react";
import { Felt } from "../components/Felt.tsx";
import { Button, ButtonLink, ChipButton, Column, Field, Input, Row, TextArea, TextButton } from "../components/ui.tsx";
import { isNight } from "../lib/night.ts";
import { heavyAlone, update, useStore } from "../lib/store.ts";

const DAY = [
  "Rough day. Can I call you?",
  "Can we do something this week? I could use the company.",
  "You don’t have to fix anything. I just miss talking to you.",
];
const LATE = [
  "Rough night. If you’re up, can you talk?",
  "No need to reply now. Can I call you tomorrow?",
  "Can’t sleep. Tell me something boring about your day?",
];
/** For a day they've called heavy and told nobody about. Admitting that is the hard part. */
const HEAVY = "Today’s heavier than I’ve been letting on. Can we talk?";
const HEAVY_LATE = "Tonight’s heavier than I’ve been letting on. If you’re up, can you talk?";

export function People() {
  const { people, checkIns } = useStore();
  const late = isNight();
  const lines = [...(heavyAlone(checkIns) ? [late ? HEAVY_LATE : HEAVY] : []), ...(late ? LATE : DAY)];
  const [name, setName] = useState("");
  const [to, setTo] = useState<string | null>(people[0] ?? null);
  const [text, setText] = useState(lines[0]!);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [sent, setSent] = useState(false);

  const add = (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (!n || people.includes(n)) return;
    update((s) => ({ ...s, people: [...s.people, n] }));
    setTo(n);
    setName("");
  };
  const remove = (n: string) => {
    update((s) => ({ ...s, people: s.people.filter((p) => p !== n) }));
    if (to === n) setTo(null);
  };
  const body = encodeURIComponent(text);

  return (
    <Column>
      <h1>{people.length ? "Who feels safe right now?" : "Who do you feel better after talking to?"}</h1>
      {people.length > 0 && (
        <Row role="group" aria-label="Your people">
          {people.map((p) => <Button key={p} look="choice" aria-pressed={to === p} onClick={() => setTo(p)}>{p}</Button>)}
        </Row>
      )}
      {people.length < 6 && (
        <form className="grid w-full grid-cols-[1fr_auto] items-end gap-2.5" onSubmit={add}>
          <Field>
            {people.length ? "Add someone else" : "A friend, a sister, your dad. First names are fine."}
            <Input id="person" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          <Button type="submit" look="quiet" className="h-13" disabled={!name.trim()}>Add</Button>
        </form>
      )}
      {to && (
        <>
          <Field>
            {late ? `It’s late, but ${to} can always read it in the morning.` : `You don’t have to explain it all to ${to}.`}
            <TextArea id="reach" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
          </Field>
          <Row>
            {lines.filter((l) => l !== text).map((l) => <ChipButton key={l} onClick={() => setText(l)}>“{l}”</ChipButton>)}
          </Row>
          <Row>
            <ButtonLink href={`https://wa.me/?text=${body}`} target="_blank" rel="noreferrer" onClick={() => setSent(true)}>Open WhatsApp</ButtonLink>
            <ButtonLink look="quiet" href={`sms:?&body=${body}`} onClick={() => setSent(true)}>Text message</ButtonLink>
            <Button look="quiet" onClick={() => navigator.clipboard.writeText(text).then(() => { setCopied("yes"); setSent(true); }, () => setCopied("no"))}>Copy</Button>
          </Row>
          <p className="text-sm text-soft" role="status">
            {copied === "yes" ? "Copied. Paste it wherever you talk to them."
              : copied === "no" ? "This browser didn’t allow copying. Select the text above instead."
              : "You choose who gets it and press send yourself. Strings never messages anyone for you."}
          </p>
          <TextButton onClick={() => remove(to)}>Take {to} off this list</TextButton>
        </>
      )}
      {sent && <Felt tool="people" />}
      <p className="text-sm text-soft">Names stay in this browser. Nobody to message tonight? <a href="#help">There are people who’ll pick up</a>.</p>
    </Column>
  );
}
