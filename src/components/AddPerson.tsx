import type { FormEvent } from "react";
import { NOBODY } from "../lib/people.ts";
import type { Ally } from "../lib/store.ts";
import { Button, Field, Input } from "./ui.tsx";

/** One person at a time. A name is enough to start, and the number can come later. */
export function AddPerson({ who, onWho, onAdd }: { who: Ally; onWho: (who: Ally) => void; onAdd: (who: Ally) => void }) {
  const add = (e: FormEvent) => {
    e.preventDefault();
    if (!who.name.trim()) return;
    onAdd(who);
    onWho(NOBODY);
  };
  return (
    <form className="grid w-full max-w-160 items-end gap-4 sm:grid-cols-[1fr_1fr_auto]" onSubmit={add}>
      <Field>
        First name
        <Input id="person" autoComplete="off" maxLength={40} value={who.name} onChange={(e) => onWho({ ...who, name: e.target.value })} />
      </Field>
      <Field>
        Phone number, if you like
        <Input id="person-phone" type="tel" autoComplete="off" maxLength={24} value={who.phone} onChange={(e) => onWho({ ...who, phone: e.target.value })} />
      </Field>
      <Button type="submit" look="quiet" className="h-13 justify-self-start" disabled={!who.name.trim()}>Add</Button>
    </form>
  );
}
