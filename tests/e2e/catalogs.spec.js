import { test, expect } from "@playwright/test";

// Keep real browser origin boundaries, with deterministic stand-ins for MSI.
const msi = "https://www.msisurfaces.com";
const html = (body) => ({ contentType: "text/html", body });

for (const material of ["granite", "quartz"]) {
  test(`${material} follows MSI sizes across filtering and navigation`, async ({ page }) => {
    await page.route(msi + "/**", (route) => {
      if (route.request().url() === msi + "/product/") {
        return route.fulfill(html('<a href="/listing/">Back to colors</a><div style="height:4000px"></div>'));
      }
      return route.fulfill(html(`
        <body style="margin:0">
          <main style="height:2400px">
            <button onclick="document.querySelector('main').style.height='312.5px'">Filter</button>
            <a href="/product/">Product</a>
          </main>
          <script>
            new ResizeObserver(([entry]) => {
              parent.postMessage(["setHeight", entry.contentRect.height], "*");
            }).observe(document.querySelector("main"));
          </script>
        </body>`));
    });
    await page.goto("countertops/" + material + "/");
    const frame = page.locator("iframe");
    const catalog = frame.contentFrame();
    await expect(frame).toHaveCSS("height", "2400px");
    await catalog.getByText("Filter").click();
    await expect(frame).toHaveCSS("height", "313px");
    await catalog.getByText("Product").click();
    const back = catalog.getByText("Back to colors");
    await expect(back).toBeVisible();
    await expect.poll(() => frame.evaluate((el) => el.clientHeight)).toBeGreaterThanOrEqual(640);
    await back.click();
    await expect(frame).toHaveCSS("height", "2400px");
  });
}

test("only valid size reports from the embedded MSI page can resize it", async ({ page }) => {
  await page.route(msi + "/**", (route) => route.fulfill(html("<p>Catalog</p>")));
  await page.goto("countertops/granite/");
  const frame = page.locator("iframe");
  await frame.contentFrame().getByText("Catalog").waitFor();
  const before = await frame.boundingBox();
  await frame.evaluate((el, origin) => {
    const window = el.ownerDocument.defaultView;
    const source = el.contentWindow;
    const send = (options) => window.dispatchEvent(new MessageEvent("message", {
      source, origin, data: ["setHeight", 2500], ...options,
    }));
    send({ source: window });
    send({ origin: "https://www.msisurfaces.com.example.org" });
    send({ data: ["other", 2500] });
    for (const height of ["2500", -1, 0, Infinity, 1e9]) send({ data: ["setHeight", height] });
  }, msi);
  expect((await frame.boundingBox()).height).toBe(before.height);
});
