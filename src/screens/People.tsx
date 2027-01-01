import { useState } from "react";
import { AddPerson } from "../components/AddPerson.tsx";
import { Felt } from "../components/Felt.tsx";
import { Lines } from "../components/Support.tsx";
import { useStatus } from "../community/live.ts";
import { Button, ButtonLink, ChipButton, Column, Disclosure, Field, Input, Row, TextArea, TextButton } from "../components/ui.tsx";
import { linesFor } from "../lib/helplines.ts";
import { copy, here, native } from "../lib/native.ts";
import { isNight } from "../lib/night.ts";
import { MOST, NOBODY, addPerson, cannotThink, removePerson, setPhone } from "../lib/people.ts";
import { dial, whatsapp } from "../lib/phone.ts";
import { heavyAlone, useStore, type Ally } from "../lib/store.ts";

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
  const { people, profile } = useStore();
  const volunteers = useStatus();
  const [who, setWho] = useState(NOBODY);
  if (people.length) return <Reach />;
  const add = <AddPerson who={who} onWho={setWho} onAdd={addPerson} />;

  if (profile!.nobody) {
    return (
      <Column>
        <h1>There are people who’ll pick up.</h1>
        <p>It’s hard to think of anyone on a bad day. These people are there to listen, and you don’t need an emergency to call.</p>
        <Lines lines={linesFor(profile!.country, "self_harm")} />
        {volunteers?.open && <p>There are volunteers here tonight too, by text. <a href="#someone">Talk to one of them</a>.</p>}
        <p>Or <a href="#talk">talk to Twine</a>, an AI, for now.</p>
        <h2 className="mt-4">Has someone come to mind?</h2>
        <p>Maybe a cousin, someone at work who asks how you are, or a friend you’ve lost touch with. People tend to be gladder to hear from you than you’d expect.</p>
        {add}
        <Small />
      </Column>
    );
  }
  return (
    <Column>
      <h1>Who could you talk to about this?</h1>
      <p>People you love and feel comfortable with. Not your ex.</p>
      {add}
      <Button look="quiet" onClick={cannotThink}>I can’t think of anyone right now</Button>
      <Small />
    </Column>
  );
}

const Small = () => <p className="text-sm text-soft">Names and numbers stay {here()}. Strings never contacts anyone for you, and Twine never sees them.</p>;

function Reach() {
  const { people, checkIns, profile } = useStore();
  const volunteers = useStatus();
  const late = isNight();
  const lines = [...(heavyAlone(checkIns) ? [late ? HEAVY_LATE : HEAVY] : []), ...(late ? LATE : DAY)];
  const [chosen, setChosen] = useState<string | null>(null);
  const [who, setWho] = useState(NOBODY);
  const [text, setText] = useState(lines[0]!);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const [sent, setSent] = useState(false);

  const to = people.find((p) => p.name === chosen) ?? people[0]!;
  const tel = dial(to.phone);
  const direct = whatsapp(to.phone, profile!.country);
  const body = encodeURIComponent(text);
  const add = (a: Ally) => { addPerson(a); setChosen(a.name.trim()); };

  return (
    <Column>
      <h1>Who feels safe right now?</h1>
      <Row role="group" aria-label="Your people">
        {people.map((p) => <Button key={p.name} look="choice" aria-pressed={to === p} onClick={() => setChosen(p.name)}>{p.name}</Button>)}
      </Row>
      <Field>
        {late ? `It’s late, but ${to.name} can always read it in the morning.` : `You don’t have to explain it all to ${to.name}.`}
        <TextArea id="reach" rows={2} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <Row>
        {lines.filter((l) => l !== text).map((l) => <ChipButton key={l} onClick={() => setText(l)}>“{l}”</ChipButton>)}
      </Row>
      <Row>
        <ButtonLink href={`https://wa.me/${direct ?? ""}?text=${body}`} target="_blank" rel="noreferrer" onClick={() => setSent(true)}>{direct ? `WhatsApp ${to.name}` : "Open WhatsApp"}</ButtonLink>
        <ButtonLink look="quiet" href={`sms:${tel?.slice(4) ?? ""}?&body=${body}`} onClick={() => setSent(true)}>{tel ? `Text ${to.name}` : "Text message"}</ButtonLink>
        {tel && <ButtonLink look="quiet" href={tel} onClick={() => setSent(true)}>Call {to.name}</ButtonLink>}
        <Button look="quiet" onClick={() => copy(text).then(() => { setCopied("yes"); setSent(true); }, () => setCopied("no"))}>Copy</Button>
      </Row>
      <p className="text-sm text-soft" role="status">
        {copied === "yes" ? "Copied. Paste it wherever you talk to them."
          : copied === "no" ? `${native ? "Copying didn’t work" : "This browser didn’t allow copying"}. Select the text above instead.`
          : tel ? `These open with ${to.name} already picked. You press send yourself.`
          : "You choose who gets it and press send yourself. Strings never messages anyone for you."}
      </p>
      {sent && <Felt tool="people" />}
      <div className="w-full border-b border-hair">
        <Details key={to.name} to={to} direct={direct !== null} />
        {people.length < MOST && (
          <Disclosure className="border-t border-hair" title="Add someone else"><AddPerson who={who} onWho={setWho} onAdd={add} /></Disclosure>
        )}
      </div>
      <Small />
      <p className="text-sm text-soft">Not up to messaging anyone tonight? <a href="#help">There are people who’ll pick up</a>{volunteers?.open && <>, and <a href="#someone">volunteers here tonight</a></>}.</p>
    </Column>
  );
}

/** Their number, and a way to take them off the list. Starts open if there's no number yet. */
function Details({ to, direct }: { to: Ally; direct: boolean }) {
  const tel = dial(to.phone);
  const [open] = useState(!tel); // Decided once, or it would close while they're typing.
  return (
    <Disclosure open={open} className="border-t border-hair" title={<span>{tel ? <><b>{to.name}</b> <span className="whitespace-nowrap text-soft">{to.phone}</span></> : `Add ${to.name}’s number`}</span>}>
      <div className="grid justify-items-start gap-4">
        <Field className="max-w-90">
          Phone number
          <Input id="number" type="tel" autoComplete="off" maxLength={24} value={to.phone} onChange={(e) => setPhone(to.name, e.target.value)} />
        </Field>
        <p className="text-sm text-soft" role="status">
          {!tel ? `Then the buttons above go straight to ${to.name}.` : direct ? `The buttons above now go straight to ${to.name}.` : "For WhatsApp, use the whole number with its country code, like +91 or +44."}
        </p>
        <TextButton onClick={() => removePerson(to.name)}>Take {to.name} off this list</TextButton>
      </div>
    </Disclosure>
  );
}
