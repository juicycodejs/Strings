import { useState } from "react";
import { Glyph } from "../components/Glyph.tsx";
import { Lines } from "../components/Support.tsx";
import { ButtonLink, Column, Field, Row, Select } from "../components/ui.tsx";
import { DIRECTORY, HELP, guessCountry, type Country } from "../lib/helplines.ts";
import { useStore } from "../lib/store.ts";

export function Help() {
  const { profile, plan } = useStore();
  const [country, setCountry] = useState<Country>(profile?.country ?? guessCountry());
  const h = HELP[country];
  return (
    <Column>
      <h1>Talk to a real person.</h1>
      <div className="grid gap-4">
        <p>In danger right now, or hurt?{h.emergency.length === 0 && <> Call <b>your local emergency number</b>.</>}</p>
        {h.emergency.length > 0 && (
          <Row>
            {h.emergency.map((n) => <ButtonLink key={n} href={`tel:${n}`}><Glyph of="phone" className="-ml-1 size-5" />Call {n}</ButtonLink>)}
          </Row>
        )}
      </div>
      {h.crisis.length > 0 && <><h2>If it feels like too much</h2><Lines lines={h.crisis} /></>}
      {h.abuse.length > 0 && <><h2>If someone is hurting or scaring you</h2><Lines lines={h.abuse} /></>}
      {plan && <p>You made a plan for bad nights. <a href="#plan">Open it</a>.</p>}
      <h2>{h.crisis.length ? "Something else" : "Find a line near you"}</h2>
      <Lines lines={[DIRECTORY]} />
      <Field>
        Show lines for
        <Select id="help-country" value={country} onChange={(e) => setCountry(e.target.value as Country)}>
          {Object.entries(HELP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </Select>
      </Field>
      <h2>If it’s not that kind of night</h2>
      <p>Message one friend: “Rough night. Can I call you?” Most people are glad to be asked.</p>
    </Column>
  );
}
