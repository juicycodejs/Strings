import "@fontsource/overlock/latin-400.css";
import "@fontsource/overlock/latin-700.css";
import "@fontsource/marcellus/latin-400.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { giveDrafts, startAtTheFront, takeDrafts } from "./lib/nav.ts";

startAtTheFront();
const start = (kept?: { drafts?: unknown }) => {
  giveDrafts(kept?.drafts);
  createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
};
// In a claude.ai preview, a new version reloads the page, even mid-letter.
const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ drafts: takeDrafts() }));
const go = () => { if (hot?.ready) hot.ready(start); else start(hot?.data); };
// The preview has no server, so it brings made-up people along.
if (import.meta.env.MODE === "preview") void import("./community/demo.tsx").then((d) => d.startDemo()).then(go, go);
else go();
