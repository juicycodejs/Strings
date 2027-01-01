import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/** Serves /api during `npm run dev`, so there is only one thing to start. */
function api(): Plugin {
  return {
    name: "strings-api",
    async configureServer(server) {
      Object.assign(process.env, loadEnv("development", process.cwd(), ["ANTHROPIC_", "STRINGS_"]));
      const { handlerFor, nodeApi } = await import("./server/node.ts");
      server.middlewares.use((req, res, next) => {
        const api = handlerFor((req.url ?? "/").split("?")[0]!, req.method);
        if (api) nodeApi(req, res, api).catch(next);
        else next();
      });
    },
  };
}

/** The preview is a single page, so drop links to files that won't be there. */
const oneFile: Plugin = {
  name: "strings-one-file",
  transformIndexHtml: (html) => html.replace(/\s*<link rel="(icon|manifest)"[^>]*>/g, "")
    .replace("one thread that slowly comes undone.", "one thread that slowly comes undone. Also a demo of a community of volunteers who listen, with a dashboard for its admins and made-up people."),
};

// `--mode preview` makes one self-contained page with no server.
export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss(), api(), ...(mode === "preview" ? [viteSingleFile(), oneFile] : [])],
  build: mode === "preview" ? { outDir: "dist-preview" } : {},
}));
