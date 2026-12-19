// Every page the site should have was built, and none of them shows
// template leftovers or missing data.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { SITE, htmlFiles, readJson, readSite } from "../site.js";

const CORE_PAGES = [
  "index.html",
  "404.html",
  "about/index.html",
  "cabinets/index.html",
  "contact/index.html",
  "countertops/index.html",
  "countertops/granite/index.html",
  "countertops/marble/index.html",
  "countertops/quartz/index.html",
  "countertops/natural-stone/index.html",
  "gallery/index.html",
  "reviews/index.html",
  "service-areas/index.html",
  "thanks/index.html",
  "tile/index.html",
];

const stonePages = Object.values(readJson("src/_data/naturalStonePages.json")).map(
  (s) => `countertops/natural-stone/${s.slug}/index.html`,
);
const redirectStubs = readJson("src/_data/redirects.json").map((r) => `${r.from}/index.html`);

// Regular pages: everything except the redirect stubs and the CMS admin shell.
const contentPages = htmlFiles().filter(
  (f) => !redirectStubs.includes(f) && !f.startsWith("admin/"),
);

test("every expected page is built", () => {
  for (const page of [...CORE_PAGES, ...stonePages, ...redirectStubs]) {
    assert.ok(existsSync(join(SITE, page)), `missing ${page}`);
  }
});

test("text files are built", () => {
  for (const file of ["sitemap.xml", "robots.txt", "llms.txt"]) {
    assert.ok(existsSync(join(SITE, file)), `missing ${file}`);
  }
});

for (const page of contentPages) {
  test(`${page}: has a title, one h1 and a meta description`, () => {
    const html = readSite(page);
    assert.match(html, /<title>[^<]{5,}<\/title>/, "empty or missing <title>");
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, "expected exactly one <h1>");
    assert.match(html, /<meta name="description" content="[^"]{20,}"/, "missing meta description");
  });
}

for (const page of htmlFiles()) {
  test(`${page}: no template leftovers or missing data`, () => {
    const html = readSite(page);
    for (const bad of ["{{", "{%", "[object Object]", ">NaN<", ">null<"]) {
      assert.ok(!html.includes(bad), `found "${bad}"`);
    }
  });
}

for (const file of [...htmlFiles(), "llms.txt"]) {
  test(`${file}: no "undefined" text`, () => {
    assert.doesNotMatch(readSite(file), /\bundefined\b/);
  });
}
