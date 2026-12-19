import { test } from "node:test";
import assert from "node:assert/strict";
import { fileForUrlPath } from "../site.js";

test("URL paths resolve only to files inside the built site", () => {
  assert.equal(fileForUrlPath("/wgmt/"), "index.html");
  assert.equal(fileForUrlPath("/wgmt/..%2fpackage.json"), null);
  assert.equal(fileForUrlPath("/wgmt/%2e%2e%2fpackage.json"), null);
  assert.equal(fileForUrlPath("/wgmt/%"), null);
});
