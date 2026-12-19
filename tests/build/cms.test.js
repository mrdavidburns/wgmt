// The Sveltia CMS admin is a passthrough copy of an npm package, so a
// Renovate update to @sveltia/cms can break it without breaking the build.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT, SITE, readSite } from "../site.js";

test("Sveltia CMS bundle and lazy-loaded modules are copied into /admin/", () => {
  const bundle = join(SITE, "admin/sveltia-cms.js");
  assert.ok(existsSync(bundle), "admin/sveltia-cms.js missing — did the package move its dist file?");
  assert.ok(statSync(bundle).size > 100_000, "admin/sveltia-cms.js is suspiciously small");

  const chunks = join(ROOT, "node_modules/@sveltia/cms/dist/chunks");
  for (const file of readdirSync(chunks, { recursive: true })) {
    if (file.endsWith(".js")) {
      assert.ok(existsSync(join(SITE, "admin/chunks", file)), `Missing CMS module: ${file}`);
    }
  }
});

test("admin page loads the bundle and its config", () => {
  assert.match(readSite("admin/index.html"), /<script src="\.\/sveltia-cms\.js"><\/script>/);
  assert.ok(existsSync(join(SITE, "admin/config.yml")));
});

test("every data file the CMS edits exists and is valid JSON", () => {
  const config = readFileSync(join(ROOT, "src/admin/config.yml"), "utf8");
  const files = [...config.matchAll(/^\s+file:\s*(\S+)/gm)].map((m) => m[1]);
  assert.ok(files.length > 0, "no file: entries found in config.yml");
  for (const file of files) {
    assert.ok(existsSync(join(ROOT, file)), `config.yml points at missing ${file}`);
    assert.doesNotThrow(() => JSON.parse(readFileSync(join(ROOT, file), "utf8")), `${file} is not valid JSON`);
  }
});

test("CMS media folder exists", () => {
  const config = readFileSync(join(ROOT, "src/admin/config.yml"), "utf8");
  const media = config.match(/^media_folder:\s*(\S+)/m)?.[1];
  assert.ok(media, "no media_folder in config.yml");
  assert.ok(existsSync(join(ROOT, media)), `${media} does not exist`);
});
