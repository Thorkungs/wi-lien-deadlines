#!/usr/bin/env node
/**
 * A ~50-line static file server so the browser demo can be opened locally.
 *
 * The demo loads `src/index.js` as an ES module, and browsers refuse module
 * imports over `file://`, so it needs to be served over HTTP. This exists only
 * so that `npm run serve` works without adding a dependency to a library that
 * advertises having none.
 *
 *   npm run serve        then open http://localhost:8080
 */

import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { extname, dirname, join, normalize, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// `import.meta.dirname` would read better but only exists from Node 20.11,
// and package.json advertises Node 20.
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.PORT ?? 8080);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
};

const server = createServer(async (request, response) => {
  const requested = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  // normalize() collapses "..", and the prefix check rejects anything that
  // still escapes the repo root.
  const target = join(ROOT, normalize(requested).replace(/^(\.\.[/\\])+/, ""));

  if (!target.startsWith(ROOT)) {
    response.writeHead(403).end("Forbidden");
    return;
  }

  try {
    const info = await stat(target);
    const file = info.isDirectory() ? join(target, "index.html") : target;
    await stat(file);
    response.writeHead(200, {
      "content-type": TYPES[extname(file)] ?? "application/octet-stream",
      "cache-control": "no-store",
    });
    createReadStream(file).pipe(response);
  } catch {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" }).end("Not found");
  }
});

server.listen(PORT, () => {
  process.stdout.write(`wi-lien-deadlines demo running at http://localhost:${PORT}\n`);
});
