import { useState, type ReactNode } from "react";
import { Button, ButtonLink, Column, Row } from "../components/ui.tsx";
import { PreviewTools } from "../components/PreviewTools.tsx";
import { useMe, useStatus } from "../community/live.ts";
import { inWords } from "../lib/backup.ts";
import { here, native, place } from "../lib/native.ts";
import { update, useStore, wipe, type Tool } from "../lib/store.ts";
import { dated } from "./Backup.tsx";

const NAMES: Record<Tool, string> = { pause: "Pausing", talk: "Talking to Twine", calm: "Calming down", untangle: "Untangling", write: "Writing", people: "Reaching out to someone", setoff: "Getting past a reminder", someone: "Talking to a volunteer" };

export function Yours() {
  const s = useStore();
  const volunteers = useStatus();
  const me = useMe();
  const [sure, setSure] = useState(false);
  const rows = (Object.keys(NAMES) as Tool[])
    .map((t) => {
      const all = s.outcomes.filter((o) => o.tool === t);
      return { t, n: all.length, lighter: all.filter((o) => o.felt === "lighter").length };
    })
    .filter((r) => r.n > 0);

  return (
    <Column>
      <h1>Yours, and only here.</h1>
      <p>Check-ins, letters, chats, and the names and numbers of your people are stored {here()}{native && ", locked with a key that never leaves it"}. {volunteers ? "There’s no tracking, and no account unless you talk to a volunteer. Apart from those conversations, only" : "There’s no account and no tracking. Only"} messages to Twine leave your device, along with your survey answers so it knows what helps.</p>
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
        <Setting title="Your people" body={s.people.length ? `${inWords(s.people.map((p) => p.name))}. Their numbers are only ${here()}.` : "Nobody added yet. You can add someone whenever they come to mind."}>
          <ButtonLink look="quiet" href="#people">{s.people.length ? "See or change" : "Add someone"}</ButtonLink>
        </Setting>
        <Setting title="Backup" body={s.savedAt ? `Last saved on ${dated(s.savedAt)}.` : `Your words are only ${here()}. Save a copy, or bring one back.`}>
          <ButtonLink look="quiet" href="#backup">Save or bring back</ButtonLink>
        </Setting>
        <Setting title="Your plan for bad nights" body={s.plan ? "Open it to see it or change it." : "What helps, who to call and what to keep out of reach."}>
          <ButtonLink look="quiet" href="#plan">{s.plan ? "Open my plan" : "Make a plan"}</ButtonLink>
        </Setting>
        {s.agreed && (
          <Setting title="Twine" body="You’ve said yes to sending what you type to Twine, and your survey answers, to an AI.">
            <Button look="quiet" onClick={() => update((x) => ({ ...x, agreed: false, chat: [] }))}>Stop, and delete the chat</Button>
          </Setting>
        )}
        {volunteers && (
          <Setting title="Volunteers" body={me ? "You’re signed in, for a day at a time. Your conversations are kept for 30 days, and you can delete them sooner." : "People who listen, on some evenings. You only need an account if you talk to one."}>
            <ButtonLink look="quiet" href="#someone">{me ? "See or delete them" : "See who’s here"}</ButtonLink>
          </Setting>
        )}
        <PreviewTools>
          {(tools) => <Setting title="This preview" body="Whoever you share it with starts fresh. They can’t see anything you’ve written.">{tools}</Setting>}
        </PreviewTools>
        <Setting title="Start over" body={sure ? `This deletes everything you’ve written, and your plan. Only a backup could bring it back.${me ? " Your conversations with volunteers are kept separately: delete them above." : ""}` : `Clears Strings from ${place()}.`}>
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
