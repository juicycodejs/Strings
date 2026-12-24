import { useState, type FormEvent } from "react";
import { checkRisk } from "../lib/safety.ts";
import { localDate, update, useStore } from "../lib/store.ts";
import { Support } from "./Support.tsx";

export const MOODS = ["Unbearable", "Heavy", "Getting by", "Okay", "Light"];

export function CheckInForm() {
  const { checkIns } = useStore();
  const today = localDate();
  const saved = checkIns.find((c) => c.date === today);
  const [editing, setEditing] = useState(false);
  const [mood, setMood] = useState(saved?.mood ?? 0);
  const [note, setNote] = useState(saved?.note ?? "");

  if (saved && !editing) {
    const risk = checkRisk(saved.note);
    return (
      <section>
        <h2>Today: {MOODS[saved.mood - 1]!.toLowerCase()}</h2>
        {saved.note && <p className="note">{saved.note}</p>}
        <button className="quiet" onClick={() => setEditing(true)}>Change today's check-in</button>
        <Support risk={risk} />
        {risk === "none" && saved.mood === 1 && (
          <p className="nudge">Unbearable is a lot to carry by yourself. You don't need an emergency to <a href="#help">call someone</a>.</p>
        )}
      </section>
    );
  }

  const save = (e: FormEvent) => {
    e.preventDefault();
    update((s) => ({
      ...s,
      checkIns: [...s.checkIns.filter((c) => c.date !== today), { date: today, mood, note: note.trim() }],
    }));
    setEditing(false);
  };

  return (
    <form onSubmit={save}>
      <fieldset>
        <legend><h2>How heavy is today?</h2></legend>
        <div className="moods">
          {MOODS.map((m, i) => (
            <label key={m}>
              <input id={`mood-${i + 1}`} type="radio" name="mood" required checked={mood === i + 1} onChange={() => setMood(i + 1)} />
              <span>{m}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        One thing that happened today, if you like
        <input id="note" type="text" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </label>
      <button type="submit">Save check-in</button>
    </form>
  );
}
