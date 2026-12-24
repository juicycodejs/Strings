import { useState } from "react";
import { Felt } from "../components/Felt.tsx";
import { useStep } from "../lib/nav.ts";

const WHAT: [string, string][] = [
  ["A couple", "Look somewhere else, or cross the road. You're allowed to walk away from other people's happiness for a while."],
  ["A film or a show", "Switch it off. You don't have to finish it. Put on something with no love story: animals, cooking, football."],
  ["A song", "Skip it. If it's on somewhere you can't control, step outside until it's over."],
  ["A place", "Leave if you can. If you can't, find one thing here that has nothing to do with them."],
  ["Something online", "Close the app and put the phone in another room for ten minutes. People post the good five seconds."],
];

const THOUGHTS: [string, string, string][] = [
  ["Why me?", "It feels like a question with an answer. Mostly it isn't one. This happened to you, and that isn't the same as deserving it.", "What would make the next ten minutes a bit easier?"],
  ["What did I do wrong?", "Maybe some things, as everyone does. A relationship ending isn't a verdict on whether you can be loved.", "What's one thing you'd do the same again?"],
  ["Why does everyone else get this?", "You saw one moment of theirs and compared it with your worst one. Plenty of them have been where you are.", "Who's someone you know who came out the other side of this?"],
  ["Will I always be this lonely?", "Lonely is how tonight feels. It can't tell you about next year. Missing one person can also hide the ones still here.", "Who would be glad to hear from you today?"],
];

/** For the moment something romantic turns into "why me?". */
export function SetOff() {
  const [what, setWhat] = useState<number | null>(null);
  const [thought, setThought] = useState<number | null>(null);
  const [step, setStep] = useStep("ask");

  if (step === "done") {
    return (
      <section className="column">
        <h1>You got past that one.</h1>
        <Felt tool="setoff" />
      </section>
    );
  }
  return (
    <section className="column">
      <h1>Ouch. What was it?</h1>
      <div className="row" role="group" aria-label="What set it off">
        {WHAT.map(([label], i) => <button key={label} className="choice" aria-pressed={what === i} onClick={() => setWhat(i)}>{label}</button>)}
      </div>
      {what !== null && (
        <>
          <p role="status">{WHAT[what]![1]}</p>
          <h2>What's it saying to you now?</h2>
          <div className="row" role="group" aria-label="The thought">
            {THOUGHTS.map(([label], i) => <button key={label} className="choice" aria-pressed={thought === i} onClick={() => setThought(i)}>{label}</button>)}
          </div>
        </>
      )}
      {thought !== null && (
        <>
          <p role="status">{THOUGHTS[thought]![1]}</p>
          <h2>Try this question instead: {THOUGHTS[thought]![2]}</h2>
          <p className="row">
            <a className="button" href="#people">Message someone</a>
            <a className="button quiet" href="#untangle">Take my mind off it</a>
            <a className="button quiet" href="#talk">Talk to Twine</a>
          </p>
          <button className="plain" onClick={() => setStep("done")}>I'm okay for now</button>
        </>
      )}
    </section>
  );
}
