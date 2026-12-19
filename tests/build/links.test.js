// Every internal link and asset reference in the built site points at a file
// that exists, and carries the /wgmt/ path prefix exactly once. This catches
// broken nav, missing images (including CMS-uploaded ones), and path-prefix
// regressions like the old double-prefix bug in the redirect stubs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { PREFIX, SITE, fileForUrlPath, htmlFiles, readSite, siteFiles } from "../site.js";

// URL-bearing attributes. data-thanks-url is where main.js sends visitors
// after a successful form submit, so it must resolve like any other link.
const ATTRS = ["href", "src", "poster", "action", "data-thanks-url"];
const ATTR_RE = new RegExp(`\\s(${ATTRS.join("|")})="([^"]*)"`, "g");

const isExternal = (url) => /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url);

/** Every URL referenced by one HTML page, with a label saying where it came from. */
function urlsIn(html) {
  const urls = [];
  for (const [, attr, value] of html.matchAll(ATTR_RE)) urls.push({ attr, url: value });
  for (const [, value] of html.matchAll(/\ssrcset="([^"]*)"/g)) {
    for (const part of value.split(",")) urls.push({ attr: "srcset", url: part.trim().split(/\s+/)[0] });
  }
  for (const [, value] of html.matchAll(/http-equiv="refresh" content="\d+;\s*url=([^"]+)"/g)) {
    urls.push({ attr: "meta refresh", url: value });
  }
  for (const [, value] of html.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
    urls.push({ attr: "inline style url()", url: value });
  }
  return urls.filter(({ url }) => url && !isExternal(url));
}

for (const page of htmlFiles()) {
  test(`${page}: internal links and assets resolve`, () => {
    const problems = [];
    for (const { attr, url } of urlsIn(readSite(page))) {
      if (url.startsWith(PREFIX + PREFIX.slice(1))) problems.push(`${attr}="${url}" has a doubled path prefix`);
      else if (url.startsWith("/") && !url.startsWith(PREFIX)) problems.push(`${attr}="${url}" is missing the ${PREFIX} prefix`);
      else if (url.startsWith("/") && !fileForUrlPath(url)) problems.push(`${attr}="${url}" points at nothing`);
      else if (!url.startsWith("/") && !existsSync(join(SITE, dirname(page), url.split(/[?#]/)[0]))) {
        problems.push(`${attr}="${url}" (relative) points at nothing`);
      }
    }
    assert.deepEqual(problems, []);
  });
}

for (const css of siteFiles().filter((f) => f.endsWith(".css"))) {
  test(`${css}: url() references resolve`, () => {
    const problems = [];
    for (const [, url] of readSite(css).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (isExternal(url) || url.startsWith("data:")) continue;
      const target = url.startsWith("/")
        ? fileForUrlPath(url)
        : existsSync(join(SITE, normalize(join(dirname(css), url.split(/[?#]/)[0]))));
      if (!target) problems.push(url);
    }
    assert.deepEqual(problems, []);
  });
}
