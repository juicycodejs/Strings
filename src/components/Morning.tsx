import { useState } from "react";
import { dueThisMorning } from "../lib/night.ts";
import { checkRisk } from "../lib/safety.ts";
import { update, useStore, type Parked } from "../lib/store.ts";
import { Support } from "./Support.tsx";

const drop = (id: string) => update((s) => ({ ...s, parked: s.parked.filter((p) => p.id !== id) }));

function Dream({ dream }: { dream: Parked }) {
  const [ending, setEnding] = useState("");
  const save = () => {
    const text = `${dream.text}\n\nThe new ending: ${ending.trim()}`;
    update((s) => ({
      ...s,
      parked: s.parked.filter((p) => p.id !== dream.id),
      pages: [...s.pages, { id: crypto.randomUUID(), kind: "dream", text, at: Date.now() }],
    }));
  };
  return (
    <>
      <p className="note">{dream.text}</p>
      <label className="field">
        Change how it goes, any way you like. Then picture the new version for a few minutes today.
        <textarea id={`end-${dream.id}`} rows={3} value={ending} onChange={(e) => setEnding(e.target.value)} />
      </label>
      <Support risk={checkRisk(ending)} />
      <p className="row">
        <button disabled={!ending.trim()} onClick={save}>Keep the new ending</button>
        <button className="quiet" onClick={() => drop(dream.id)}>Forget the dream</button>
      </p>
      <p className="small">Leave this one alone if the dream replays something that really happened and it still frightens you. That's worth doing with a professional.</p>
    </>
  );
}

/** What was put down in the night, handed back in daylight, one at a time. */
export function Morning() {
  const { parked } = useStore();
  const due = dueThisMorning(parked);
  const item = due[0];
  if (!item) return null;
  return (
    <section className="column full morning">
      <h2>{item.kind === "dream" ? "You had a bad dream" : "You left this here in the night"}</h2>
      {item.kind === "dream" ? <Dream key={item.id} dream={item} /> : (
        <>
          <p className="note">{item.text}</p>
          <p>How does it look in daylight? If there's one small thing to do about it, do that today. If not, let it go.</p>
          <button onClick={() => drop(item.id)}>I'm done with it</button>
        </>
      )}
      {due.length > 1 && <p className="small">{due.length - 1} more after this.</p>}
    </section>
  );
}
