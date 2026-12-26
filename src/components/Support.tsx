import { Glyph } from "./Glyph.tsx";
import { HELP, guessCountry, linesFor, type Helpline } from "../lib/helplines.ts";
import type { Risk } from "../lib/safety.ts";
import { useStore } from "../lib/store.ts";

export function Lines({ lines }: { lines: Helpline[] }) {
  return (
    <ul className="w-full border-t border-current/20">
      {lines.map((l) => (
        <li key={l.name + l.contact} className="border-b border-current/20">
          <a data-tap className="group grid grid-cols-[1fr_auto] items-center gap-x-4 py-4 no-underline" href={l.href}>
            <span className="font-display text-[1.75rem] leading-[1.2] decoration-1 underline-offset-6 group-hover:underline">{l.contact}</span>
            <span className="row-span-2 grid size-12 place-items-center rounded-full border border-current/40"><Glyph of={l.href.startsWith("tel:") ? "phone" : l.href.startsWith("http") ? "out" : "talk"} className="size-5" /></span>
            <span className="mt-1">{l.name && <b>{l.name} </b>}{l.note}</span>
          </a>
        </li>
      ))}
    </ul>
  );
}

const WORDS: Record<Exclude<Risk, "none">, { title: string; body: string }> = {
  self_harm: {
    title: "Please talk to a person now",
    body: "What you wrote matters, and it’s more than an app should hold alone. These people answer this kind of call all the time, and you don’t need the right words.",
  },
  abuse: {
    title: "You deserve to be safe",
    body: "If someone is hurting, threatening or following you, these lines can help you think through what to do. You decide what happens next.",
  },
  harm_others: {
    title: "Put some distance in first",
    body: "Being this angry makes sense. Before anything else, get away from them and from your phone, and talk to someone now.",
  },
};

export function Support({ risk }: { risk: Risk }) {
  const { profile, plan } = useStore();
  if (risk === "none") return null;
  const country = profile?.country ?? guessCountry();
  return (
    <section className="grid w-full animate-arrive scroll-mt-24 gap-4 rounded-[1.75rem] bg-weft p-5 text-raw shadow-float sm:p-8" id="support" role="alert">
      <h2>{WORDS[risk].title}</h2>
      <p>{WORDS[risk].body}</p>
      <Lines lines={linesFor(country, risk)} />
      {plan && risk === "self_harm" && <p>You made a plan for a night like this. <a className="font-bold decoration-current" href="#plan">Open it</a>.</p>}
      <p>In danger right now? Call <Emergency numbers={HELP[country].emergency} />.</p>
    </section>
  );
}

/** Emergency numbers inside a sentence, each one tappable. */
function Emergency({ numbers }: { numbers: string[] }) {
  if (numbers.length === 0) return <b>your local emergency number</b>;
  return numbers.map((n, i) => <span key={n}>{i > 0 && " or "}<a className="font-bold decoration-current" href={`tel:${n}`}>{n}</a></span>);
}
