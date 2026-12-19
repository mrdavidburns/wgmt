// The progressive-enhancement features in src/assets/js/main.js, plus the
// CMS admin that ships as a copy of the @sveltia/cms package.
import { test, expect } from "@playwright/test";
import { readJson } from "../site.js";

test.beforeEach(async ({ page }) => {
  await page.route(/^https?:\/\/(?!localhost)/, (route) => route.abort());
});

test("mobile nav opens and closes", async ({ page, isMobile }) => {
  test.skip(!isMobile, "the toggle is only shown on small screens");
  await page.goto("");
  const toggle = page.locator(".header__toggle");
  const nav = page.locator("#site-nav");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  await expect(nav).toHaveClass(/is-open/);
  await expect(nav.getByRole("link").first()).toBeVisible();
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test.describe("stone library", () => {
  const stones = readJson("src/_data/stones.json");
  const types = [...new Set(stones.map((s) => s.type))];

  test("filter chips show only the chosen type", async ({ page }) => {
    await page.goto("countertops/");
    const cards = page.locator("[data-stone-type]");
    await expect(cards).toHaveCount(stones.length);

    for (const type of types) {
      await page.locator(`.chip[data-filter="${type}"]`).click();
      const expected = stones.filter((s) => s.type === type).length;
      await expect(page.locator("[data-stone-type]:visible")).toHaveCount(expected);
      await expect(page.locator(`[data-stone-type="${type}"]:visible`)).toHaveCount(expected);
      await expect(page.locator("[data-stone-count]")).toHaveText(`${expected} stone${expected === 1 ? "" : "s"}`);
    }

    await page.locator('.chip[data-filter="All"]').click();
    await expect(page.locator("[data-stone-type]:visible")).toHaveCount(stones.length);
  });

  test("favorites survive a reload", async ({ page }) => {
    await page.goto("countertops/");
    const fav = page.locator(".stone__fav").first();
    await expect(fav).toHaveAttribute("aria-pressed", "false");
    await fav.click();
    await expect(fav).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("[data-fav-banner]")).toContainText("1 favorite saved");

    await page.reload();
    await expect(page.locator(".stone__fav").first()).toHaveAttribute("aria-pressed", "true");

    await page.locator(".stone__fav").first().click();
    await expect(page.locator(".stone__fav").first()).toHaveAttribute("aria-pressed", "false");
  });
});

test.describe("estimate form", () => {
  async function fillForm(page) {
    const form = page.locator("form[data-estimate-form]");
    // Fill every required field with something valid for its type.
    for (const field of await form.locator("[required]").all()) {
      const tag = await field.evaluate((el) => el.tagName.toLowerCase());
      const type = await field.getAttribute("type");
      if (tag === "select") await field.selectOption({ index: 1 });
      else if (type === "checkbox" || type === "radio") await field.check();
      else if (type === "email") await field.fill("test@example.com");
      else if (type === "tel") await field.fill("610-555-0100");
      else await field.fill("Test");
    }
    return form;
  }

  test("successful submit goes to the thanks page", async ({ page }) => {
    await page.route("https://formspree.io/**", (route) =>
      route.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true}' }),
    );
    await page.goto("contact/");
    const form = await fillForm(page);
    await form.locator('button[type="submit"]').click();
    await expect(page).toHaveURL(/\/wgmt\/thanks\/$/);
    await expect(page.locator("h1")).toBeVisible();
  });

  test("failed submit shows an error and re-enables the button", async ({ page }) => {
    await page.route("https://formspree.io/**", (route) => route.fulfill({ status: 500, body: "" }));
    await page.goto("contact/");
    const form = await fillForm(page);
    const button = form.locator('button[type="submit"]');
    await button.click();
    await expect(form.locator(".form-error")).toContainText("please call us");
    await expect(button).toBeEnabled();
    await expect(page).toHaveURL(/\/wgmt\/contact\/$/);
  });
});

test("CMS admin boots without errors", async ({ page }) => {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.goto("admin/");
  // Sveltia renders its own UI (the sign-in screen when logged out) into the page.
  await expect.poll(() => page.locator("body *:not(script)").count(), { timeout: 15_000 }).toBeGreaterThan(5);
  expect(errors).toEqual([]);
});
