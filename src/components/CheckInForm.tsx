import { useState, type FormEvent } from "react";
import { checkRisk } from "../lib/safety.ts";
import { localDate, update, useStore } from "../lib/store.ts";
import { Support } from "./Support.tsx";
import { Button, Field, Input, Nudge } from "./ui.tsx";

const PART = "grid content-start justify-items-start gap-4.5";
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
      <section className={PART}>
        <h2>Today: {MOODS[saved.mood - 1]!.toLowerCase()}</h2>
        {saved.note && <p className="wrap-anywhere whitespace-pre-wrap">{saved.note}</p>}
        <Button look="quiet" onClick={() => setEditing(true)}>Change today's check-in</Button>
        <Support risk={risk} />
        {risk === "none" && saved.mood === 1 && (
          <Nudge>Unbearable is a lot to carry by yourself. You don't need an emergency to <a href="#help">call someone</a>.</Nudge>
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
    <form className={PART} onSubmit={save}>
      <fieldset className="w-full">
        <legend className="mb-3"><h2>How heavy is today?</h2></legend>
        <div className="flex flex-wrap gap-2">
          {MOODS.map((m, i) => (
            <label key={m} className="cursor-pointer">
              <input className="peer absolute opacity-0" id={`mood-${i + 1}`} type="radio" name="mood" required checked={mood === i + 1} onChange={() => setMood(i + 1)} />
              <span className="inline-flex min-h-12 items-center rounded-2xl border-[1.5px] border-edge px-4 py-2 peer-checked:border-weft peer-checked:bg-washed peer-checked:font-bold peer-focus-visible:outline-3 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-loose">{m}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field>
        One thing that happened today, if you like
        <Input id="note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
      <Button type="submit">Save check-in</Button>
    </form>
  );
}
