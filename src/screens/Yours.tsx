import { useState } from "react";
import { Button, ButtonLink, Column, Row } from "../components/ui.tsx";
import { useStore, wipe, type Tool } from "../lib/store.ts";

const NAMES: Record<Tool, string> = { pause: "Pausing", talk: "Talking to Twine", calm: "Calming down", untangle: "Untangling", write: "Writing", people: "Reaching out to someone", setoff: "Getting past a reminder" };

export function Yours() {
  const s = useStore();
  const [sure, setSure] = useState(false);
  const [copied, setCopied] = useState<"yes" | "no" | null>(null);
  const rows = (Object.keys(NAMES) as Tool[])
    .map((t) => {
      const all = s.outcomes.filter((o) => o.tool === t);
      return { t, n: all.length, lighter: all.filter((o) => o.felt === "lighter").length };
    })
    .filter((r) => r.n > 0);

  const copy = () =>
    navigator.clipboard.writeText(JSON.stringify(s, null, 2)).then(() => setCopied("yes"), () => setCopied("no"));

  return (
    <Column>
      <h1>Yours, and only here.</h1>
      <p>Check-ins, letters, names and chats are stored in this browser. There's no account and no tracking. Only messages to Twine leave your device, along with your survey answers so it knows what helps.</p>
      {rows.length > 0 && (
        <>
          <h2>What's been helping</h2>
          <ul className="grid gap-2.5">
            {rows.map((r) => <li key={r.t}><b>{NAMES[r.t]}</b> left you lighter {r.lighter} of {r.n} {r.n === 1 ? "time" : "times"}.</li>)}
          </ul>
        </>
      )}
      <h2>Your answers</h2>
      <p>They decide what comes first, which small thing you get each day, and how Twine talks to you.</p>
      <ButtonLink look="quiet" href="#survey">Change my answers</ButtonLink>
      <h2>Take it with you</h2>
      <Button look="quiet" onClick={copy}>Copy everything</Button>
      <p role="status">{copied === "yes" && "Copied. Paste it somewhere private."}{copied === "no" && "This browser didn't allow copying."}</p>
      <h2>Start over</h2>
      {sure ? (
        <>
          <p>This deletes every check-in, letter and chat. It can't be undone.</p>
          <Row>
            <Button onClick={() => { wipe(); location.hash = "home"; }}>Delete everything</Button>
            <Button look="quiet" onClick={() => setSure(false)}>Keep it</Button>
          </Row>
        </>
      ) : (
        <Button look="quiet" onClick={() => setSure(true)}>Delete everything</Button>
      )}
      <p><a href="#about">What Strings is</a></p>
    </Column>
  );
}
