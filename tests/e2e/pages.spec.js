// Load every page in a real browser: no JavaScript errors, no broken
// requests, nothing visibly empty.
import { test, expect } from "@playwright/test";
import { PREFIX, readJson, sitemapUrls } from "../site.js";

const pages = sitemapUrls().map((loc) => new URL(loc).pathname.slice(PREFIX.length));

/** Collect console errors, uncaught exceptions and failed same-origin requests. */
function watchForProblems(page) {
  const problems = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") problems.push(`console: ${msg.text()}`);
  });
  page.on("pageerror", (err) => problems.push(`exception: ${err.message}`));
  page.on("response", (res) => {
    if (res.url().startsWith("http://localhost") && res.status() >= 400) {
      problems.push(`${res.status()} ${res.url()}`);
    }
  });
  page.on("requestfailed", (req) => {
    if (req.url().startsWith("http://localhost")) problems.push(`failed ${req.url()}`);
  });
  return problems;
}

// External requests (maps embeds, fonts CDNs, analytics) aren't ours to test
// and make runs flaky, so block anything that isn't the local server.
test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
});

for (const path of pages) {
  test(`/${path} loads cleanly`, async ({ page }) => {
    const problems = watchForProblems(page);
    const res = await page.goto(path);
    expect(res.status()).toBe(200);
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.locator("h1")).not.toBeEmpty();
    await page.waitForLoadState("load");
    // Blocked third-party requests log a console error; ignore those.
    expect(problems.filter((p) => !p.includes("ERR_FAILED"))).toEqual([]);
  });
}

test("unknown URLs get the 404 page", async ({ page }) => {
  const res = await page.goto("this-page-does-not-exist/");
  expect(res.status()).toBe(404);
  await expect(page).toHaveTitle(/Not Found/i);
});

for (const { from, to } of readJson("src/_data/redirects.json")) {
  test(`old URL /${from}/ redirects to ${to}`, async ({ page }) => {
    await page.goto(`${from}/`);
    await expect(page).toHaveURL(new RegExp(`${PREFIX}${to.slice(1)}$`));
    await expect(page.locator("h1")).toBeVisible();
  });
}
