import { useState } from "react";
import { Lines } from "../components/Support.tsx";
import { DIRECTORY, HELP, guessCountry, type Country } from "../lib/helplines.ts";
import { useStore } from "../lib/store.ts";

export function Help() {
  const { profile } = useStore();
  const [country, setCountry] = useState<Country>(profile?.country ?? guessCountry());
  const h = HELP[country];
  return (
    <section className="column">
      <h1>Talk to a real person.</h1>
      <p>In danger right now, or hurt? Call <b>{h.emergency}</b>.</p>
      {h.crisis.length > 0 && <><h2>If it feels like too much</h2><Lines lines={h.crisis} /></>}
      {h.abuse.length > 0 && <><h2>If someone is hurting or scaring you</h2><Lines lines={h.abuse} /></>}
      <h2>{h.crisis.length ? "Something else" : "Find a line near you"}</h2>
      <Lines lines={[DIRECTORY]} />
      <label className="field">
        Show lines for
        <select id="help-country" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
          {Object.entries(HELP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </label>
      <h2>If it's not that kind of night</h2>
      <p>Message one friend: “Rough night. Can I call you?” Most people are glad to be asked.</p>
    </section>
  );
}
