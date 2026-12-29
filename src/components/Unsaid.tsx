import { useState } from "react";
import { checkRisk, type Risk } from "../lib/safety.ts";
import { useStore } from "../lib/store.ts";
import { Felt } from "./Felt.tsx";
import { Support } from "./Support.tsx";
import { Button, ButtonLink, Field, Nudge, Row, TextArea } from "./ui.tsx";

/** What people feel and don't admit to, in their words, and a plain answer. Anger stays first. */
export const UNSAID: { says: string; reply: string; afraid?: string }[] = [
  { says: "I’m furious", reply: "You’re allowed to be. Feeling angry and acting on it are two different things, and right now you only have to feel it." },
  { says: "I’m jealous", reply: "Jealousy mostly points at something you miss. It doesn’t make you a bad person." },
  { says: "I’m relieved", reply: "You can be glad it’s over and sad it’s over on the same day. Neither one is a lie." },
  {
    says: "I still want them back",
    reply: "You can want someone back and still know why it ended. Wanting it doesn’t mean you have to do anything about it.",
    afraid: "Missing someone who scared you is common. It doesn’t mean it wasn’t that bad, or that it’s safe to go back.",
  },
  { says: "I’m ashamed", reply: "Plenty of people have a part of this they’d hate anyone to know. It’s something you did, and it isn’t all of you." },
  { says: "I feel nothing", reply: "That happens to plenty of people after a loss. It doesn’t mean you didn’t care. If it goes on for weeks, tell a doctor." },
];

interface Props { text: string; onText: (text: string) => void; feeling: number | null; onFeeling: (i: number) => void; onLetGo: () => void }

/**
 * There's no way to keep this one. In two experiments, people who threw away
 * what they’d written in anger calmed right down, and people who kept it stayed
 * angrier.
 */
export function Unsaid({ text, onText, feeling, onFeeling, onLetGo }: Props) {
  const { profile } = useStore();
  const risk = checkRisk(text);
  const chosen = feeling === null ? null : UNSAID[feeling]!;
  return (
    <>
      <h2>What don’t you say out loud?</h2>
      <Row role="group" aria-label="The feeling">
        {UNSAID.map(({ says }, i) => <Button key={says} look="choice" aria-pressed={feeling === i} onClick={() => onFeeling(i)}>{says}</Button>)}
      </Row>
      {chosen && <p role="status">{(profile?.weights.includes("afraid") && chosen.afraid) || chosen.reply}</p>}
      <Field>
        Say it here, if you like. One line is enough.
        <TextArea id="unsaid" rows={4} value={text} onChange={(e) => onText(e.target.value)} />
      </Field>
      <Support risk={risk} />
      <Button disabled={!text.trim() && !chosen} onClick={onLetGo}>Let it unravel</Button>
      <p className="text-sm text-soft">Nothing you write here is saved or sent, and it can’t be brought back.</p>
      {risk === "none" && <Nudge>If you’re not safe, or you’re thinking about hurting yourself or someone else, this page isn’t enough. <a href="#help">Talk to a person</a>.</Nudge>}
    </>
  );
}

const ABOUT: [Risk, string][] = [["self_harm", "Hurting myself"], ["harm_others", "Hurting someone else"], ["abuse", "Not being safe"], ["none", "None of these"]];

/**
 * The patterns in safety.ts miss most things that are said indirectly, and this
 * page invites those. So when the words were their own, it asks. The answer
 * isn't stored.
 */
export function AfterUnsaid({ angry, asks, found }: { angry: boolean; asks: boolean; found: Risk }) {
  const [about, setAbout] = useState<Risk | null>(found !== "none" ? found : asks ? null : "none");
  if (about === null) {
    return (
      <fieldset className="grid w-full animate-arrive gap-4 border-t border-hair pt-6">
        <legend className="float-left mb-4 w-full">Before you go, was any of it about one of these?</legend>
        <Row>
          {ABOUT.map(([risk, label]) => <Button key={risk} look="quiet" onClick={() => setAbout(risk)}>{label}</Button>)}
        </Row>
      </fieldset>
    );
  }
  if (about !== "none") return <Support risk={about} />;
  return (
    <>
      <p>{angry ? "Anger sits in the body too. A minute of slow breathing helps it settle." : "If it keeps coming back, it might be one to tell someone you trust."}</p>
      {angry ? <ButtonLink look="quiet" href="#calm">Breathe with the string</ButtonLink> : <ButtonLink look="quiet" href="#people">Message someone</ButtonLink>}
      <Felt tool="write" />
    </>
  );
}
