import { createReadStream, existsSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize, sep } from "node:path";
import { handlerFor, nodeApi } from "./node.ts";

const root = join(import.meta.dirname, "..", "dist");
const TYPES: Record<string, string> = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css",
  ".svg": "image/svg+xml", ".woff2": "font/woff2", ".woff": "font/woff",
  ".webmanifest": "application/manifest+json", ".png": "image/png",
};

if (!existsSync(join(root, "index.html"))) {
  console.error("Run `npm run build` first.");
  process.exit(1);
}

const port = Number(process.env.PORT) || 3000;
createServer((req, res) => {
  const path = (req.url ?? "/").split("?")[0]!;
  const api = handlerFor(path, req.method);
  if (api) {
    nodeApi(req, res, api).catch(() => {
      if (!res.headersSent) res.writeHead(500);
      res.end();
    });
    return;
  }
  let file = join(root, "index.html");
  try {
    const wanted = normalize(join(root, decodeURIComponent(path)));
    if (wanted.startsWith(root + sep) && existsSync(wanted) && statSync(wanted).isFile()) file = wanted;
  } catch {
    // Malformed URL: serve the app.
  }
  res.writeHead(200, { "content-type": TYPES[extname(file)] ?? "application/octet-stream", "x-content-type-options": "nosniff" });
  createReadStream(file).pipe(res);
}).listen(port, () => console.log(`Strings is running at http://localhost:${port}`));
