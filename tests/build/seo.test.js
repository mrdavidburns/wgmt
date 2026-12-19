// Sitemap, robots.txt, structured data and the old-URL redirect stubs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { PREFIX, fileForUrlPath, htmlFiles, readJson, readSite, sitemapUrls } from "../site.js";

const site = readJson("src/_data/site.json");
const siteUrl = new URL(site.url);
const redirects = readJson("src/_data/redirects.json");

test("site.url in site.json is an absolute https URL", () => {
  assert.equal(siteUrl.protocol, "https:");
});

test("sitemap lists pages that exist, on the site's own origin", () => {
  const urls = sitemapUrls();
  assert.ok(urls.length >= 15, `only ${urls.length} URLs in sitemap`);
  for (const loc of urls) {
    const url = new URL(loc);
    assert.equal(url.origin, siteUrl.origin, `${loc} is on another origin`);
    assert.ok(fileForUrlPath(url.pathname), `${loc} has no built page`);
  }
});

test("sitemap has no duplicates", () => {
  const urls = sitemapUrls();
  assert.equal(new Set(urls).size, urls.length);
});

test("sitemap leaves out admin, thanks, 404 and redirect stubs", () => {
  const paths = sitemapUrls().map((loc) => new URL(loc).pathname);
  const excluded = ["admin/", "thanks/", "404.html", ...redirects.map((r) => `${r.from}/`)];
  for (const path of excluded) {
    assert.ok(!paths.includes(PREFIX + path), `${PREFIX + path} should not be in the sitemap`);
  }
});

test("robots.txt points at the sitemap", () => {
  const robots = readSite("robots.txt");
  const match = robots.match(/^Sitemap: (.+)$/m);
  assert.ok(match, "no Sitemap: line");
  assert.ok(fileForUrlPath(new URL(match[1]).pathname), `${match[1]} does not exist`);
});

for (const page of htmlFiles()) {
  test(`${page}: JSON-LD blocks are valid JSON with a @context`, () => {
    const blocks = [...readSite(page).matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)];
    for (const [, json] of blocks) {
      const data = JSON.parse(json);
      assert.ok(data["@context"] || data["@graph"], "JSON-LD without @context");
    }
  });
}

for (const { from, to } of redirects) {
  test(`redirect /${from}/ → ${to} points at a real page`, () => {
    const html = readSite(`${from}/index.html`);
    const refresh = html.match(/http-equiv="refresh" content="0; url=([^"]+)"/);
    assert.ok(refresh, "no meta refresh");
    assert.equal(refresh[1], PREFIX + to.replace(/^\//, ""));
    assert.ok(fileForUrlPath(refresh[1]), `${refresh[1]} does not exist`);
    assert.match(html, /<meta name="robots" content="noindex">/);
  });
}
