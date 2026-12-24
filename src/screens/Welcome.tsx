import { useState, type FormEvent } from "react";
import { Thread } from "../components/Thread.tsx";
import { HELP, guessCountry, type Country } from "../lib/helplines.ts";
import { localDate, update, type Weight } from "../lib/store.ts";

const WEIGHTS: [Weight, string][] = [
  ["job", "I'm out of work too"],
  ["home", "We lived together"],
  ["friends", "We share friends"],
  ["family", "Family is hard right now"],
  ["afraid", "I was sometimes afraid of them"],
];

export function Welcome() {
  const today = localDate();
  const [endedOn, setEndedOn] = useState(today);
  const [weights, setWeights] = useState<Weight[]>([]);
  const [country, setCountry] = useState<Country>(guessCountry);
  const [adult, setAdult] = useState(false);

  const start = (e: FormEvent) => {
    e.preventDefault();
    update((s) => ({ ...s, profile: { endedOn: endedOn || today, startedOn: today, weights, country } }));
    location.hash = "home";
  };

  return (
    <>
      <div className="hero">
        <h1>It feels like one big knot. It won't always.</h1>
        <p>Strings helps you get through the next ten minutes, then the next thirty days.</p>
      </div>
      <Thread tangle={1} label="A red thread in a tangle" />
      <form className="column" onSubmit={start}>
        <label className="field">
          When did it end? Roughly is fine.
          <input id="ended" type="date" value={endedOn} max={today} onChange={(e) => setEndedOn(e.target.value)} />
        </label>
        <fieldset>
          <legend>Is anything else sitting on top of it?</legend>
          <div className="ticks">
            {WEIGHTS.map(([w, text]) => (
              <label key={w}>
                <input
                  id={`w-${w}`}
                  type="checkbox"
                  checked={weights.includes(w)}
                  onChange={(e) => setWeights((x) => (e.target.checked ? [...x, w] : x.filter((y) => y !== w)))}
                />
                {text}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          Where are you? This sets which helplines you see.
          <select id="country" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
            {Object.entries(HELP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
          </select>
        </label>
        <label className="tick">
          <input id="adult" type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} />
          I'm 18 or older, and I understand Strings isn't therapy or an emergency service.
        </label>
        <button type="submit">Start</button>
        <p className="small">No account. Your answers stay in this browser.</p>
      </form>
    </>
  );
}
