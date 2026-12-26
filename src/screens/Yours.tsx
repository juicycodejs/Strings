import { useState, type ReactNode } from "react";
import { Button, ButtonLink, Column, Row } from "../components/ui.tsx";
import { PreviewTools } from "../components/PreviewTools.tsx";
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
      <p>Check-ins, letters, names and chats are stored in this browser. There’s no account and no tracking. Only messages to Twine leave your device, along with your survey answers so it knows what helps.</p>
      {rows.length > 0 && (
        <>
          <h2>What’s been helping</h2>
          <ul className="grid gap-2.5">
            {rows.map((r) => <li key={r.t}><b>{NAMES[r.t]}</b> left you lighter {r.lighter} of {r.n} {r.n === 1 ? "time" : "times"}.</li>)}
          </ul>
        </>
      )}
      <div className="w-full border-b border-hair">
        <Setting title="Your answers" body="They decide what comes first, which small thing you get each day, and how Twine talks to you.">
          <ButtonLink look="quiet" href="#survey">Change my answers</ButtonLink>
        </Setting>
        <Setting title="Take it with you" body={copied === "yes" ? "Copied. Paste it somewhere private." : copied === "no" ? "This browser didn’t allow copying." : "A copy of everything you’ve written here."}>
          <Button look="quiet" onClick={copy}>Copy everything</Button>
        </Setting>
        <PreviewTools>
          {(tools) => <Setting title="This preview" body="Whoever you share it with starts fresh. They can’t see anything you’ve written.">{tools}</Setting>}
        </PreviewTools>
        <Setting title="Start over" body={sure ? "This deletes every check-in, letter and chat. It can’t be undone." : "Clears Strings from this browser."}>
          {sure ? (
            <Row>
              <Button onClick={() => { wipe(); location.hash = "home"; }}>Delete everything</Button>
              <Button look="quiet" onClick={() => setSure(false)}>Keep it</Button>
            </Row>
          ) : <Button look="quiet" onClick={() => setSure(true)}>Delete everything</Button>}
        </Setting>
      </div>
      <p><a href="#about">What Strings is</a></p>
    </Column>
  );
}

function Setting({ title, body, children }: { title: string; body: string; children: ReactNode }) {
  return (
    <section className="grid items-center gap-x-10 gap-y-5 border-t border-hair py-7 sm:grid-cols-[1fr_auto]">
      <div className="grid gap-2">
        <h2>{title}</h2>
        <p className="text-soft" role="status">{body}</p>
      </div>
      <div className="justify-self-start">{children}</div>
    </section>
  );
}
