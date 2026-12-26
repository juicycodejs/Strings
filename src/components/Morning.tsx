import { useState } from "react";
import { dueThisMorning } from "../lib/night.ts";
import { checkRisk } from "../lib/safety.ts";
import { update, useStore, type Parked } from "../lib/store.ts";
import { Support } from "./Support.tsx";
import { Button, Card, Field, Row, TextArea } from "./ui.tsx";

const drop = (id: string) => update((s) => ({ ...s, parked: s.parked.filter((p) => p.id !== id) }));

function Dream({ dream }: { dream: Parked }) {
  const [ending, setEnding] = useState("");
  const save = () => {
    const text = `${dream.text}\n\nThe new ending: ${ending.trim()}`;
    update((s) => ({
      ...s,
      parked: s.parked.filter((p) => p.id !== dream.id),
      pages: [...s.pages, { id: crypto.randomUUID(), kind: "dream", text, at: Date.now() }],
    }));
  };
  return (
    <>
      <p className="wrap-anywhere whitespace-pre-wrap">{dream.text}</p>
      <Field>
        Change how it goes, any way you like. Then picture the new version for a few minutes today.
        <TextArea id={`end-${dream.id}`} rows={3} value={ending} onChange={(e) => setEnding(e.target.value)} />
      </Field>
      <Support risk={checkRisk(ending)} />
      <Row>
        <Button disabled={!ending.trim()} onClick={save}>Keep the new ending</Button>
        <Button look="quiet" onClick={() => drop(dream.id)}>Forget the dream</Button>
      </Row>
      <p className="text-sm text-soft">Leave this one alone if the dream replays something that really happened and it still frightens you. That’s worth doing with a professional.</p>
    </>
  );
}

const TITLES: Record<Parked["kind"], string> = {
  worry: "You left this here in the night",
  dream: "You had a bad dream",
  plan: "You wanted a plan for nights like that",
};

/** What was put down in the night, handed back in daylight, one at a time. */
export function Morning() {
  const { parked } = useStore();
  const due = dueThisMorning(parked);
  const item = due[0];
  if (!item) return null;
  return (
    <div className="mx-auto mb-12 max-w-page animate-arrive px-gut">
      <Card className="max-w-read">
        <h2>{TITLES[item.kind]}</h2>
        {item.kind === "dream" ? <Dream key={item.id} dream={item} /> : item.kind === "plan" ? (
          <>
            <p>It takes a few minutes: what helps, who to call, and what to keep out of reach. Then it’s ready when you need it.</p>
            <Row>
              <Button onClick={() => { drop(item.id); location.hash = "plan"; }}>Make my plan</Button>
              <Button look="quiet" onClick={() => drop(item.id)}>Not today</Button>
            </Row>
          </>
        ) : (
          <>
            <p className="wrap-anywhere whitespace-pre-wrap">{item.text}</p>
            <p>How does it look in daylight? If there’s one small thing to do about it, do that today. If not, let it go.</p>
            <Button onClick={() => drop(item.id)}>I’m done with it</Button>
          </>
        )}
        {due.length > 1 && <p className="text-sm text-soft">{due.length - 1} more after this.</p>}
      </Card>
    </div>
  );
}
