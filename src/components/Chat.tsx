import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import { Glyph } from "./Glyph.tsx";

/** What this person said, on the right. */
export function Mine({ children }: { children: ReactNode }) {
  return <p className="max-w-[min(85%,46ch)] animate-arrive justify-self-end rounded-3xl rounded-br-lg bg-washed px-5 py-3 wrap-anywhere whitespace-pre-wrap">{children}</p>;
}

/** What the other side said, beside their mark. */
export function Theirs({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <div className="grid animate-arrive grid-cols-[2.25rem_1fr] gap-3.5 justify-self-start">
      <span className="grid size-9 place-items-center rounded-full border border-hair bg-raw/60" aria-hidden="true">{mark}</span>
      <p className="pt-1 wrap-anywhere whitespace-pre-wrap">{children}</p>
    </div>
  );
}

/** Where they type. It floats above the tabs, when there are any. */
export function Composer({ id, label = "Your message", placeholder, value, onChange, onSend, busy = false, max = 4000, docked = true }: {
  id: string; label?: string; placeholder: string; value: string; onChange: (text: string) => void; onSend: () => void; busy?: boolean; max?: number; docked?: boolean;
}) {
  const send = (e: FormEvent) => { e.preventDefault(); onSend(); };
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend();
    }
  };
  return (
    <form
      className={`sticky bottom-5 z-30 ${docked ? "dock:bottom-[calc(var(--spacing-dock)+0.75rem)] " : ""}flex w-full items-end gap-2 rounded-[1.75rem] border border-edge bg-raw/85 p-1.5 pl-5 shadow-float backdrop-blur-xl transition-colors focus-within:border-weft has-[textarea:focus-visible]:outline-3 has-[textarea:focus-visible]:outline-offset-3 has-[textarea:focus-visible]:outline-loose short:bottom-2`}
      onSubmit={send}
    >
      <label htmlFor={id} className="sr-only">{label}</label>
      <textarea className="field-sizing-content max-h-40 min-h-11 flex-1 resize-none py-2.5 leading-[1.4] outline-none placeholder:text-soft short:max-h-11" id={id} rows={1} maxLength={max} placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} onKeyDown={onKey} />
      <button type="submit" aria-label="Send" title="Send" className="grid size-11 flex-none cursor-pointer place-items-center rounded-full bg-weft text-raw transition-opacity disabled:cursor-default disabled:opacity-35" disabled={busy || !value.trim()}>
        <Glyph of="send" className="size-5 stroke-2" />
      </button>
    </form>
  );
}
