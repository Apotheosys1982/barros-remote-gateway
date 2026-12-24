import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const base = process.env.DEMO_URL || "http://127.0.0.1:47739/";
const server = process.env.DEMO_URL
  ? null
  : await preview({
      build: { outDir: "demo" },
      preview: { host: "127.0.0.1", port: 47739, strictPort: true },
    });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 890 },
      hasTouch: width < 500,
    });
    const external = [];
    page.on("request", (req) => {
      if (!req.url().startsWith(base)) external.push("unexpected origin");
    });
    await page.goto(
      base + "?workspace=stale#workspace=https%3A%2F%2Fobsolete.example",
    );
    const button = page.locator(".workspace-link button");
    await button.waitFor({ timeout: 9000 });
    assert(await button.isDisabled());
    assert.equal(
      await page
        .locator(
          ".workspace-link a,.workspace-link input,meta[name=workspace-pin]",
        )
        .count(),
      0,
    );
    assert.equal(await page.evaluate(() => location.hash), "");
    const before = page.url();
    await button.evaluate((b) => {
      b.click();
      b.focus();
    });
    assert(!(await button.evaluate((b) => b === document.activeElement)));
    await page.keyboard.press("Enter");
    const box = await button.boundingBox();
    const xy = [box.x + 15, box.y + 15];
    if (width < 500) await page.touchscreen.tap(...xy);
    else await page.mouse.click(...xy);
    assert.equal(page.url(), before);
    assert.equal(page.context().pages().length, 1);
    assert.deepEqual(external, []);
    assert(
      await button.evaluate((b) => {
        const [r, g, blue] = getComputedStyle(b)
          .color.match(/\d+/g)
          .map(Number);
        return Math.abs(r - g) < 14 && Math.abs(g - blue) < 14;
      }),
    );
    assert(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    if (process.env.CAPTURE)
      await page.screenshot({
        path: process.env.CAPTURE + "-" + width + ".png",
      });
    await page.close();
  }
  console.log(
    "PASS isolated navigation disabled, stale bookmark, gray, keyboard, touch and mouse, no private requests",
  );
} finally {
  await browser.close();
  if (server) server.httpServer.close();
}
