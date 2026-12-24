import { useState } from "react";
import { update, type Felt as Feeling, type Tool } from "../lib/store.ts";

const REPLY: Record<Feeling, string> = {
  lighter: "Good. That was you doing that.",
  same: "Fair enough. Sometimes holding steady is the win.",
  heavier: "That happens, and it's worth knowing. Try something different, or talk to a person.",
};

/** One question after each tool. This is how we learn whether Strings helps. */
export function Felt({ tool }: { tool: Tool }) {
  const [felt, setFelt] = useState<Feeling | null>(null);
  if (felt) {
    return (
      <div className="felt" role="status">
        <p>{REPLY[felt]}</p>
        <p className="row">
          <a className="button" href="#home">Back to now</a>
          {felt === "heavier" && <a className="button quiet" href="#help">Talk to a person</a>}
        </p>
      </div>
    );
  }
  const pick = (f: Feeling) => {
    update((s) => ({ ...s, outcomes: [...s.outcomes, { tool, felt: f, at: Date.now() }] }));
    setFelt(f);
  };
  return (
    <fieldset className="felt">
      <legend>How is it now, compared with before?</legend>
      <div className="row">
        <button className="quiet" onClick={() => pick("lighter")}>Lighter</button>
        <button className="quiet" onClick={() => pick("same")}>About the same</button>
        <button className="quiet" onClick={() => pick("heavier")}>Heavier</button>
      </div>
    </fieldset>
  );
}
