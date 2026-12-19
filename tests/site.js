// Shared helpers for the build checks and the browser tests.
// Both run against the production-style build in _site/, made with
// PATH_PREFIX=/wgmt/ (npm run build:pages) — the same build CI deploys.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(fileURLToPath(import.meta.url), "../..");
export const SITE = join(ROOT, "_site");
export const PREFIX = "/wgmt/";

export const readJson = (path) => JSON.parse(readFileSync(join(ROOT, path), "utf8"));

export function readSite(path) {
  return readFileSync(join(SITE, path), "utf8");
}

/** Every file in _site/, as POSIX paths relative to _site/. */
export function siteFiles(dir = SITE) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return siteFiles(full);
    return [relative(SITE, full).split(sep).join("/")];
  });
}

export const htmlFiles = () => siteFiles().filter((f) => f.endsWith(".html"));

/** Map a URL path like /wgmt/about/ to the file that serves it, or null. */
export function fileForUrlPath(urlPath) {
  let path;
  try {
    path = decodeURIComponent(urlPath.split(/[?#]/)[0]);
  } catch {
    return null;
  }
  if (!path.startsWith(PREFIX)) return null;
  path = path.slice(PREFIX.length);
  const candidates = path === "" || path.endsWith("/")
    ? [`${path}index.html`]
    : [path, `${path}/index.html`, `${path}.html`];
  return candidates.find((candidate) => {
    if (candidate.includes("\0")) return false;
    const fullPath = resolve(SITE, candidate);
    const relativePath = relative(SITE, fullPath);
    if (relativePath === ".." || relativePath.startsWith(`..${sep}`) || isAbsolute(relativePath)) return false;
    return existsSync(fullPath) && statSync(fullPath).isFile();
  }) ?? null;
}

/** Turn an HTML file path into the URL path it's served at: about/index.html → /wgmt/about/ */
export function urlPathForFile(file) {
  return PREFIX + file.replace(/(^|\/)index\.html$/, "$1");
}

/** The absolute URLs listed in sitemap.xml. */
export function sitemapUrls() {
  const xml = readSite("sitemap.xml");
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
}
