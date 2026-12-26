import { Button, Column, Disclosure, Nudge } from "../components/ui.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { APPS } from "../lib/mute.ts";
import { update, useStore } from "../lib/store.ts";

export function Mute() {
  const { muted, profile } = useStore();
  const flip = (id: string) => update((s) => ({ ...s, muted: s.muted.includes(id) ? s.muted.filter((m) => m !== id) : [...s.muted, id] }));
  const n = APPS.filter((a) => muted.includes(a.id)).length;
  return (
    <Column>
      <h1>Make it harder to look.</h1>
      <p>Pick the apps where you see them. Each takes under a minute, you can undo it, and none of them tells your ex.</p>
      {profile!.weights.includes("afraid") && (
        <Nudge>You told us you were sometimes afraid of them. Muting is quiet, and it keeps their messages. Before you block or delete anything, take screenshots and talk it through with <a href="#help">people who deal with this</a>.</Nudge>
      )}
      <ul className="w-full border-t border-hair">
        {APPS.map((a) => {
          const done = muted.includes(a.id);
          return (
            <li key={a.id} className="border-b border-hair">
              <Disclosure title={<span className="flex items-baseline gap-3"><b className="font-display text-lg font-normal">{a.name}</b>{done && <span className="inline-flex items-center gap-1.5 text-sm text-soft"><Glyph of="check" className="size-4 self-center stroke-2 text-thread" />Done</span>}</span>}>
                <div className="grid justify-items-start gap-5">
                  <ol className="grid list-decimal gap-2 pl-6 marker:text-soft">{a.steps.map((s) => <li key={s}>{s}</li>)}</ol>
                  <p className="text-soft">{a.after}</p>
                  <Button look={done ? "quiet" : "solid"} aria-pressed={done} onClick={() => flip(a.id)}>
                    {done ? <><Glyph of="check" className="-ml-1 size-5 stroke-2 text-thread" />Done</> : `I’ve muted them on ${a.name}`}
                  </Button>
                </div>
              </Disclosure>
            </li>
          );
        })}
      </ul>
      <p role="status">{n === 0 ? "" : n === 1 ? "That’s one place they can’t surprise you." : `That’s ${n} places they can’t surprise you.`}</p>
      <h2>Two things that help everywhere</h2>
      <p>Clear your recent searches, so their name isn’t the first thing an app offers you.</p>
      <p>Ask your friends to stop passing on news about them, even the funny kind.</p>
      <p className="text-sm text-soft">Steps checked in December 2026. Apps move things around, so the words may be slightly different. If someone is threatening or scaring you, keep their messages and <a href="#help">talk to a person</a> before you block them.</p>
    </Column>
  );
}
