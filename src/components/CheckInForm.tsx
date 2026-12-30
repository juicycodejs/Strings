import { useState, type FormEvent } from "react";
import { cx } from "../lib/cx.ts";
import { checkRisk } from "../lib/safety.ts";
import { localDate, update, useStore, type CheckIn } from "../lib/store.ts";
import { Support } from "./Support.tsx";
import { Button, ButtonLink, Card, Field, Input, Nudge, Row } from "./ui.tsx";

export const MOODS = ["Unbearable", "Heavy", "Getting by", "Okay", "Light"];

export function CheckInForm() {
  const { checkIns, profile } = useStore();
  const today = localDate();
  const saved = checkIns.find((c) => c.date === today);
  const [editing, setEditing] = useState(false);
  const [mood, setMood] = useState(saved?.mood ?? 0);
  const [note, setNote] = useState(saved?.note ?? "");

  if (saved && !editing) {
    const risk = checkRisk(saved.note);
    return (
      <Card>
        <h2>Today: {MOODS[saved.mood - 1]!.toLowerCase()}</h2>
        <Beads mood={saved.mood} />
        {saved.note && <p className="wrap-anywhere whitespace-pre-wrap text-soft">{saved.note}</p>}
        <Support risk={risk} />
        {risk === "none" && saved.mood <= 2 && (profile?.nobody ? <Alone /> : <Heavy today={saved} />)}
        <Button look="quiet" onClick={() => setEditing(true)}>Change today’s check-in</Button>
      </Card>
    );
  }

  const save = (e: FormEvent) => {
    e.preventDefault();
    update((s) => ({
      ...s,
      checkIns: [...s.checkIns.filter((c) => c.date !== today), { date: today, mood, note: note.trim(), ...(saved?.known && { known: true }) }],
    }));
    setEditing(false);
  };

  return (
    <Card>
      <form className="grid w-full justify-items-start gap-6" onSubmit={save}>
        <fieldset className="w-full">
          <legend className="mb-5"><h2>How heavy is today?</h2></legend>
          <Beads mood={mood} onPick={setMood} />
        </fieldset>
        <Field>
          One thing that happened today, if you like
          <Input id="note" maxLength={200} value={note} onChange={(e) => setNote(e.target.value)} />
        </Field>
        <Button type="submit" disabled={!mood}>Save check-in</Button>
      </form>
    </Card>
  );
}

/** People who hide how bad it is get less support, so ask whether anyone knows. */
function Heavy({ today }: { today: CheckIn }) {
  const known = () => update((s) => ({ ...s, checkIns: s.checkIns.map((c) => (c.date === today.date ? { ...c, known: true } : c)) }));
  return (
    <div className="grid w-full animate-arrive justify-items-start gap-4 border-y border-hair py-5">
      {today.known ? <p role="status">Good. You’re not the only one carrying it.</p> : (
        <>
          <p className="font-display text-lg leading-[1.25]" id="known">Does anyone know it’s this heavy?</p>
          <Row role="group" aria-labelledby="known">
            <ButtonLink href="#people">Tell someone</ButtonLink>
            <Button look="quiet" onClick={known}>Someone knows</Button>
          </Row>
        </>
      )}
      {today.mood === 1 && <Nudge>Unbearable is a lot to carry by yourself. You don’t need an emergency to <a href="#help">call someone</a>.</Nudge>}
    </div>
  );
}

/** For someone who can't think of anyone to tell. Asking who knows would only hurt. */
function Alone() {
  return (
    <div className="grid w-full animate-arrive justify-items-start gap-4 border-y border-hair py-5">
      <p>That’s a lot to hold alone. There are people who’ll listen, and you don’t need an emergency to call.</p>
      <ButtonLink href="#people">See who’ll pick up</ButtonLink>
    </div>
  );
}

/** Five beads on a thread, from unbearable to light. Without `onPick` it only shows the day. */
function Beads({ mood, onPick }: { mood: number; onPick?: (mood: number) => void }) {
  return (
    <div className="relative grid w-full max-w-120 grid-cols-5" aria-hidden={onPick ? undefined : true}>
      <span className="absolute inset-x-0 top-4 h-px bg-thread/60" aria-hidden="true" />
      {MOODS.map((m, i) => {
        const on = mood === i + 1;
        const bead = (
          <>
            <span className="grid size-8 place-items-center">
              <span className={cx("rounded-full border transition-[width,height,background-color,border-color] duration-300 ease-settle", on ? "size-7 border-thread bg-thread" : "size-3.5 border-edge bg-raw group-hover:border-weft")} />
            </span>
            <span className={cx("text-xs whitespace-nowrap transition-colors max-[23rem]:text-[0.8125rem]", on ? "font-bold text-weft" : "text-soft")}>{m}</span>
          </>
        );
        const look = "group relative grid min-h-11 justify-items-center gap-1.5 rounded-xl";
        return onPick ? (
          <label key={m} className={cx(look, "cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-3 has-focus-visible:outline-loose")}>
            <input className="absolute opacity-0" id={`mood-${i + 1}`} type="radio" name="mood" required checked={on} onChange={() => onPick(i + 1)} />
            {bead}
          </label>
        ) : <span key={m} className={look}>{bead}</span>;
      })}
    </div>
  );
}
