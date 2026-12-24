import { HELP, guessCountry, linesFor, type Helpline } from "../lib/helplines.ts";
import type { Risk } from "../lib/safety.ts";
import { useStore } from "../lib/store.ts";

export function Lines({ lines }: { lines: Helpline[] }) {
  return (
    <ul className="grid w-full gap-3.5">
      {lines.map((l) => (
        <li key={l.name} className="grid gap-0.5">
          <a className="justify-self-start text-[1.5625rem] leading-[1.3] font-bold" href={l.href}>{l.contact}</a>
          <span><b>{l.name}</b> {l.note}</span>
        </li>
      ))}
    </ul>
  );
}

const WORDS: Record<Exclude<Risk, "none">, { title: string; body: string }> = {
  self_harm: {
    title: "Please talk to a person now",
    body: "What you wrote matters, and it's more than an app should hold alone. These people answer this kind of call all the time, and you don't need the right words.",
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
  const { profile } = useStore();
  if (risk === "none") return null;
  const country = profile?.country ?? guessCountry();
  return (
    <section className="grid w-full animate-arrive gap-3.5 rounded-2xl bg-weft p-5.5 text-raw" id="support" role="alert">
      <h2>{WORDS[risk].title}</h2>
      <p>{WORDS[risk].body}</p>
      <Lines lines={linesFor(country, risk)} />
      <p>In danger right now? Call <b>{HELP[country].emergency}</b>.</p>
    </section>
  );
}
