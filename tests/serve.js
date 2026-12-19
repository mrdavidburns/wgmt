// Tiny static server for _site/ that mimics GitHub Pages at
// mrdavidburns.github.io/wgmt/: files are served under /wgmt/, directories
// serve index.html, and unknown paths get 404.html with a 404 status.
// Used by Playwright (see playwright.config.js). No dependencies.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { SITE, fileForUrlPath, PREFIX } from "./site.js";

const PORT = Number(process.env.PORT || 4173);

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".yml": "text/yaml; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
};

createServer(async (req, res) => {
  const urlPath = new URL(req.url, "http://localhost").pathname;

  // GitHub Pages redirects a directory without a trailing slash to the slash form.
  const file = fileForUrlPath(urlPath);
  if (file && file.endsWith("index.html") && !urlPath.endsWith("/")) {
    res.writeHead(301, { Location: `${urlPath}/` }).end();
    return;
  }
  if (urlPath === "/") {
    res.writeHead(302, { Location: PREFIX }).end();
    return;
  }

  const status = file ? 200 : 404;
  const path = join(SITE, file ?? "404.html");
  try {
    const body = await readFile(path);
    res.writeHead(status, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(500).end("Could not read " + path);
  }
}).listen(PORT, () => {
  console.log(`Serving _site/ at http://localhost:${PORT}${PREFIX}`);
});
