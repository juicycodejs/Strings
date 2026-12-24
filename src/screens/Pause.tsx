import { useState } from "react";
import { Felt } from "../components/Felt.tsx";
import { Support } from "../components/Support.tsx";
import { useDraft } from "../lib/nav.ts";
import { Thread } from "../components/Thread.tsx";
import { checkRisk } from "../lib/safety.ts";
import { update, useStore, type Wave } from "../lib/store.ts";
import { useNow } from "../lib/useNow.ts";
import { clock } from "./Home.tsx";

const TEN = 10 * 60_000;

export function Pause() {
  const { pause, waves, profile } = useStore();
  const now = useNow(pause !== null);
  const [kind, setKind] = useState<Wave["kind"]>("text");
  const [text, setText] = useDraft("unsent");
  const [ended, setEnded] = useState<boolean | null>(null);

  const finish = (rode: boolean) => {
    update((s) => ({ ...s, pause: null, waves: [...s.waves, { kind: s.pause?.kind ?? kind, rode, at: Date.now() }] }));
    setEnded(rode);
  };

  if (ended !== null) {
    const ridden = waves.filter((w) => w.rode).length;
    return (
      <section className="column">
        <h1>{ended ? "You let it pass." : "Okay. You did it, and you're still okay."}</h1>
        <p>
          {ended
            ? ridden > 1 ? `That's ${ridden} times now. The number only goes up. There's no streak to lose.` : "That's one. The number only goes up. There's no streak to lose."
            : "Nothing resets. If the reply hurts, or never comes, come back here first."}
        </p>
        <Felt tool="pause" />
      </section>
    );
  }

  if (pause) {
    const left = pause.until - now;
    const over = left <= 0;
    return (
      <section className="column">
        <h1>{over ? "That's ten minutes. Still want to?" : "Let the wave go past."}</h1>
        {!over && <p className="count" role="timer" aria-live="off">{clock(left)}</p>}
        <Thread tangle={Math.max(0.03, Math.min(1, left / TEN))} label="A knotted thread that loosens as the ten minutes pass" />
        <p>{over ? "Either answer is allowed. It's your call, and now it's a slower one." : "You can leave this screen. The clock keeps going."}</p>
        <p className="row">
          <button onClick={() => finish(true)}>{pause.kind === "text" ? "I didn't send it" : "I didn't look"}</button>
          <button className="quiet" onClick={() => finish(false)}>{pause.kind === "text" ? "I sent it" : "I looked"}</button>
        </p>
        {!over && (
          <p className="row while">
            <a href="#untangle">Untangle something</a>
            <a href="#calm">Breathe</a>
            <a href="#talk">Talk to Twine</a>
          </p>
        )}
      </section>
    );
  }

  return (
    <section className="column">
      <h1>Wait ten minutes first.</h1>
      <fieldset>
        <legend>What's the pull?</legend>
        <div className="row">
          <button type="button" className="choice" aria-pressed={kind === "text"} onClick={() => setKind("text")}>Texting or calling them</button>
          <button type="button" className="choice" aria-pressed={kind === "look"} onClick={() => setKind("look")}>Checking their profile</button>
        </div>
      </fieldset>
      <label className="field">
        {kind === "text" ? "Type it here instead of there." : "What are you hoping to find? What are you scared to find?"}
        <textarea id="unsent" rows={5} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      {profile!.weights.includes("afraid") && kind === "text" && (
        <p>You told us you were sometimes afraid of them. You don't owe them a message or a reply. If they're pushing you to answer, <a href="#help">there are people who can help</a>.</p>
      )}
      <Support risk={checkRisk(text)} />
      <button
        onClick={() => {
          const at = Date.now();
          update((s) => ({
            ...s,
            pause: { kind, until: at + TEN },
            pages: text.trim() ? [...s.pages, { id: crypto.randomUUID(), kind: kind === "text" ? "them" : "me", text: text.trim(), at }] : s.pages,
          }));
          setText("");
        }}
      >
        Start ten minutes
      </button>
      <p className="small">Anything you type is kept under Write. It isn't sent to anyone.</p>
    </section>
  );
}
