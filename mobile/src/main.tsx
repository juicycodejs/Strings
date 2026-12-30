import "@fontsource/overlock/latin-400.css";
import "@fontsource/overlock/latin-700.css";
import "@fontsource/marcellus/latin-400.css";
import "../../src/styles.css";
import "./phone.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { runInside, setTwine } from "../../src/lib/native.ts";
import { keeper } from "./keeper.ts";
import { tell } from "./notice.ts";
import { followTextSize, followThePhone } from "./screen.ts";
import { Shell } from "./shell.ts";
import { askServer } from "./status.ts";

async function start(): Promise<void> {
  const root = createRoot(document.getElementById("root")!);
  const { save, erase, retry } = keeper(Shell, tell);
  const app = {
    save, erase, server: __SERVER__, saved: null as string | null,
    copy: (text: string) => Shell.copy({ text }),
    hand: (name: string, text: string) => Shell.hand({ name, text }).then((r) => (r.saved ? "saved" as const : "stopped" as const), () => "blocked" as const),
  };
  followThePhone();

  // The screens read what was saved as soon as they load, so unlock it first.
  try {
    [app.saved] = await Promise.all([Shell.open().then((o) => o.text), followTextSize()]);
  } catch {
    runInside(app);
    const { Trouble } = await import("./Trouble.tsx");
    root.render(<Trouble />);
    return;
  }
  runInside(app);
  const { App } = await import("../../src/App.tsx");
  root.render(<StrictMode><App /></StrictMode>);

  const check = () => void askServer(__SERVER__, __VERSION__).then(setTwine);
  setTwine(__SERVER__ ? "on" : "off");
  check();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) return;
    check();
    retry();
    void followTextSize();
  });
}

void start();
