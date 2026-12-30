import { readFileSync } from "node:fs";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as { version: string };

/**
 * Builds the same screens as the web app for the phones to carry inside them.
 * `--mode check` swaps the phone's side for a stand-in, so the build can be
 * tested in an ordinary browser. Never ship that one.
 */
export default defineConfig(({ mode }) => {
  const server = loadEnv(mode, import.meta.dirname, "STRINGS_").STRINGS_SERVER ?? "";
  const local = mode === "check" && /^http:\/\/localhost:\d+$/.test(server);
  if (server && !local && !/^https:\/\/[^/?#]+$/.test(server)) throw new Error("STRINGS_SERVER must look like https://example.com, with nothing after it");
  return {
    root: import.meta.dirname,
    define: { __VERSION__: JSON.stringify(version), __SERVER__: JSON.stringify(server) },
    plugins: [
      react(),
      tailwindcss(),
      // The page may only talk to itself and to Twine's server.
      { name: "strings-policy", transformIndexHtml: (html: string) => html.replace("%SERVER%", server) },
    ],
    build: {
      outDir: mode === "check" ? (process.env.OUT ?? "../node_modules/.cache/strings-check") : "www",
      emptyOutDir: true,
      target: ["chrome111", "safari16.4"],
      ...(mode === "check" ? {} : { rollupOptions: { output: { minify: { compress: { dropConsole: true, dropDebugger: true } } } } }),
    },
  };
});
