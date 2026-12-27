import "@fontsource/overlock/latin-400.css";
import "@fontsource/overlock/latin-700.css";
import "@fontsource/marcellus/latin-400.css";
import "./styles.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App.tsx";
import { startAtTheFront } from "./lib/nav.ts";

startAtTheFront();
createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
