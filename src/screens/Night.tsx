import { useState } from "react";
import { Needs } from "../components/Needs.tsx";
import { Support } from "../components/Support.tsx";
import { Button, ButtonLink, Column, Field, Input, Row, TextArea, TextButton } from "../components/ui.tsx";
import { useDraft, useStep } from "../lib/nav.ts";
import { WORDS } from "../lib/night.ts";
import { checkRisk } from "../lib/safety.ts";
import { update, useStore, type Parked } from "../lib/store.ts";

const park = (kind: Parked["kind"], text: string) =>
  update((s) => ({ ...s, parked: [...s.parked, { id: crypto.randomUUID(), kind, text: text.trim(), at: Date.now() }] }));

function Word({ lead }: { lead: string }) {
  const [i, setI] = useState(() => Math.floor(Math.random() * WORDS.length));
  const word = WORDS[i]!;
  return (
    <Column>
      <h1>{lead}</h1>
      <p className="font-display text-[clamp(3.5rem,15vw,6rem)] leading-none">{word}</p>
      <p>Start with <b>{word[0]!.toUpperCase()}</b>. Picture something that begins with it, then another, then another. When you run out, move to <b>{word[1]!.toUpperCase()}</b>.</p>
      <p>You’re not meant to finish. Turn the screen over and do it with your eyes closed.</p>
      <TextButton onClick={() => setI((i + 1) % WORDS.length)}>Give me another word</TextButton>
    </Column>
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
  const { plan, parked, profile } = useStore();
  const now = new Date();

  if (view === "word") return <Word lead={lead} />;

  if (view === "racing") {
    return (
      <Column>
        <h1>Leave it here until morning.</h1>
        <Field>
          What keeps coming back? A few words will do. If there’s something you could do about it, add that.
          <TextArea id="parked" rows={4} value={worry} onChange={(e) => setWorry(e.target.value)} />
        </Field>
        <Support risk={checkRisk(worry)} />
        <Row>
          <Button disabled={!worry.trim()} onClick={() => { park("worry", worry); setWorry(""); wind("It’ll keep until morning.", true); }}>Leave it here</Button>
          <Button look="quiet" onClick={() => wind("Something dull to think about.")}>Skip this</Button>
        </Row>
        <p className="text-sm text-soft">Strings will bring it back in the daytime, when it’s usually smaller. Nothing gets solved at this hour.</p>
      </Column>
    );
  }

  if (view === "dream") {
    return (
      <Column>
        <h1>That was a dream. It’s over.</h1>
        <p>It’s {now.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })} on {now.toLocaleDateString(undefined, { weekday: "long" })}. You’re awake, and you’re here.</p>
        <p>Put a small light on. Feel the bed under you. Have a sip of water, and let your breath out slowly a few times.</p>
        <Field>
          If you want, jot down the dream in one line. In the daytime you can give it a different ending.
          <Input id="dream" maxLength={300} value={dream} onChange={(e) => setDream(e.target.value)} />
        </Field>
        <Support risk={checkRisk(dream)} />
        <Row>
          <Button onClick={() => { const saving = dream.trim() !== ""; if (saving) park("dream", dream); setDream(""); wind("Something dull to drift off to.", saving); }}>{dream.trim() ? "Save it for daytime" : "Help me settle"}</Button>
          <ButtonLink look="quiet" href="#people">Message someone</ButtonLink>
        </Row>
      </Column>
    );
  }

  if (view === "awake") {
    return (
      <Column>
        <h1>Then stop trying for a bit.</h1>
        <p>If it feels like twenty minutes or more, get up. Go to another room or another chair, keep the lights low, and do something quiet: fold clothes, read something dull, sit with a warm drink.</p>
        <p>Go back to bed when your eyes get heavy, not before. It teaches your body that bed is for sleeping, not for replaying things.</p>
        <p>Turn the clock away. Working out how little sleep you’ll get only wakes you up more.</p>
        <Row>
          <Button onClick={() => wind("For when you’re back in bed.")}>Give me something dull to think about</Button>
        </Row>
        <p className="text-sm text-soft">Stay put if getting up in the dark isn’t safe for you. Sit up and put a lamp on instead.</p>
      </Column>
    );
  }

  return (
    <Column>
      <h1>Nights are the loud part.</h1>
      <Needs
        choices={[
          ...(plan ? [{ title: "Open my plan", body: "You made it for a night like this.", href: "#plan" }] : []),
          { title: "My head won’t stop", body: "Put it down here, then think about something dull.", onClick: () => setView("racing") },
          { title: "A bad dream woke me", body: "Come back to the room first.", onClick: () => setView("dream") },
          { title: "I’ve been lying here for ages", body: "What to do when sleep won’t come.", onClick: () => setView("awake") },
          { title: "I don’t want to be alone with this", body: profile?.nobody ? "Talk to someone who’s awake." : "Send one of your people a message.", href: "#people" },
        ]}
      />
      {!plan && (
        <p className="text-sm text-soft" role="status">
          {parked.some((p) => p.kind === "plan")
            ? "Okay. It’ll be waiting on your first screen in the morning."
            : <>A plan makes nights like this easier, and daylight is the time to make one. <TextButton inline className="text-sm" onClick={() => park("plan", "")}>Remind me in the morning</TextButton></>}
        </p>
      )}
      <p className="text-sm text-soft">If bad nights or nightmares go on for a few weeks, or you’re scared to fall asleep, tell a doctor. There are treatments that work for both. If tonight feels unsafe, <a href="#help">call someone now</a>.</p>
    </Column>
  );
}
