import { useState } from "react";
import { Support } from "../components/Support.tsx";
import { useDraft, useStep } from "../lib/nav.ts";
import { WORDS } from "../lib/night.ts";
import { checkRisk } from "../lib/safety.ts";
import { update, type Parked } from "../lib/store.ts";

const park = (kind: Parked["kind"], text: string) =>
  update((s) => ({ ...s, parked: [...s.parked, { id: crypto.randomUUID(), kind, text: text.trim(), at: Date.now() }] }));

function Word({ lead }: { lead: string }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * WORDS.length));
  const word = WORDS[i]!;
  return (
    <section className="column">
      <h1>{lead}</h1>
      <p className="word">{word}</p>
      <p>Start with <b>{word[0]!.toUpperCase()}</b>. Picture something that begins with it, then another, then another. When you run out, move to <b>{word[1]!.toUpperCase()}</b>.</p>
      <p>You're not meant to finish. Turn the screen over and do it with your eyes closed.</p>
      <button className="plain" onClick={() => setI((i + 1) % WORDS.length)}>Give me another word</button>
    </section>
  );
}

export function Night() {
  const [view, setView] = useStep("start");
  const [worry, setWorry] = useDraft("worry");
  const [dream, setDream] = useDraft("dream");
  const [lead, setLead] = useState("Something dull to think about.");
  // Once something is put down, Back goes to the menu, not to an empty box.
  const wind = (to: string, putDown = false) => {
    setLead(to);
    setView("word", { replace: putDown });
  };
  const now = new Date();

  if (view === "word") return <Word lead={lead} />;

  if (view === "racing") {
    return (
      <section className="column">
        <h1>Leave it here until morning.</h1>
        <label className="field">
          What keeps coming back? A few words will do. If there's something you could do about it, add that.
          <textarea id="parked" rows={4} value={worry} onChange={(e) => setWorry(e.target.value)} />
        </label>
        <Support risk={checkRisk(worry)} />
        <p className="row">
          <button disabled={!worry.trim()} onClick={() => { park("worry", worry); setWorry(""); wind("It'll keep until morning.", true); }}>Leave it here</button>
          <button className="quiet" onClick={() => wind("Something dull to think about.")}>Skip this</button>
        </p>
        <p className="small">Strings will bring it back in the daytime, when it's usually smaller. Nothing gets solved at this hour.</p>
      </section>
    );
  }

  if (view === "dream") {
    return (
      <section className="column">
        <h1>That was a dream. It's over.</h1>
        <p>It's {now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} on {now.toLocaleDateString(undefined, { weekday: "long" })}. You're awake, and you're here.</p>
        <p>Put a small light on. Feel the bed under you. Have a sip of water, and let your breath out slowly a few times.</p>
        <label className="field">
          If you want, jot down the dream in one line. In the daytime you can give it a different ending.
          <input id="dream" type="text" maxLength={300} value={dream} onChange={(e) => setDream(e.target.value)} />
        </label>
        <Support risk={checkRisk(dream)} />
        <p className="row">
          <button onClick={() => { const saving = dream.trim() !== ""; if (saving) park("dream", dream); setDream(""); wind("Something dull to drift off to.", saving); }}>{dream.trim() ? "Save it for daytime" : "Help me settle"}</button>
          <a className="button quiet" href="#people">Message someone</a>
        </p>
      </section>
    );
  }

  if (view === "awake") {
    return (
      <section className="column">
        <h1>Then stop trying for a bit.</h1>
        <p>If it feels like twenty minutes or more, get up. Go to another room or another chair, keep the lights low, and do something quiet: fold clothes, read something dull, sit with a warm drink.</p>
        <p>Go back to bed when your eyes get heavy, not before. It teaches your body that bed is for sleeping, not for replaying things.</p>
        <p>Turn the clock away. Working out how little sleep you'll get only wakes you up more.</p>
        <p className="row">
          <button onClick={() => wind("For when you're back in bed.")}>Give me something dull to think about</button>
        </p>
        <p className="small">Stay put if getting up in the dark isn't safe for you. Sit up and put a lamp on instead.</p>
      </section>
    );
  }

  return (
    <section className="column">
      <h1>Nights are the loud part.</h1>
      <ul className="needs">
        <li><button onClick={() => setView("racing")}><b>My head won't stop</b><span>Put it down here, then think about something dull.</span></button></li>
        <li><button onClick={() => setView("dream")}><b>A bad dream woke me</b><span>Come back to the room first.</span></button></li>
        <li><button onClick={() => setView("awake")}><b>I've been lying here for ages</b><span>What to do when sleep won't come.</span></button></li>
        <li><a href="#people"><b>I don't want to be alone with this</b><span>Send one of your people a message.</span></a></li>
      </ul>
      <p className="small">If bad nights or nightmares go on for a few weeks, or you're scared to fall asleep, tell a doctor. There are treatments that work for both. If tonight feels unsafe, <a href="#help">call someone now</a>.</p>
    </section>
  );
}
