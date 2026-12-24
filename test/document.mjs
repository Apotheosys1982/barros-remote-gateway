import assert from "node:assert/strict";
import { join } from "node:path";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { preview } from "vite";
const base = process.env.DEMO_URL || "http://127.0.0.1:47749/";
const web = process.env.DEMO_URL
  ? null
  : await preview({
      build: { outDir: "demo" },
      preview: {
        host: "127.0.0.1",
        port: 47749,
        strictPort: true,
        headers: {
          "Content-Security-Policy": readFileSync("demo/_headers", "utf8")
            .split("\n")[1]
            .split(": ")[1],
        },
      },
    });
const browser = await chromium.launch({ channel: "chrome" });
const p = await browser.newPage({ viewport: { width: 1280, height: 920 } });
p.setDefaultTimeout(9500);
const bad = [];
p.on("request", (r) => {
  if (
    !r.url().startsWith(base) ||
    r.method() !== "GET" ||
    r.url().includes("4827") ||
    r.url().includes("PRIVATEPROBE") ||
    ["fetch", "xhr", "websocket"].includes(r.resourceType())
  )
    bad.push(r.resourceType());
});
p.on("pageerror", (e) => {
  console.log("Error", e.message.slice(0, 140));
  bad.push("pageerror");
});
p.on("console", (m) => {
  if (["error", "warning"].includes(m.type()))
    console.log(m.type(), m.text().slice(0, 200));
});
p.on("requestfailed", (r) =>
  console.log("Request failed", r.url().slice(0, 90)),
);
const b = (name) => p.getByRole("button", { name, exact: true });
const shot = async (n) => {
  if (process.env.SHOTS)
    await p.screenshot({ path: join(process.env.SHOTS, n + ".png") });
  assert(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
};
const load = (files) => p.locator("input[type=file]").setInputFiles(files);
try {
  await p.goto(base);
  await b("Open sandbox").click();
  await p.getByText(/This is a sandbox/).waitFor();
  await shot("intake");
  const t = performance.now();
  await load("samples/example.pdf");
  await p.locator("pre,[role=alert]").first().waitFor({ timeout: 100000 });
  console.log("Reader ms", Math.round(performance.now() - t));
  if (await p.locator("[role=alert]").count())
    throw Error(await p.locator("[role=alert]").first().innerText());
  console.log("Page 1", await p.locator("pre").innerText());
  assert.match(await p.locator("pre").innerText(), /4827/);
  await p.locator(".proof").scrollIntoViewIfNeeded();
  await shot("proof");
  await b("Next page").click();
  assert.match(await p.locator("pre").innerText(), /72618/);
  await p.setViewportSize({ width: 390, height: 844 });
  await p.locator(".proof").scrollIntoViewIfNeeded();
  await shot("scan-mobile");
  assert.equal(await p.getByLabel("Source Quantity").inputValue(), "24");
  assert.equal(await p.getByLabel("Source Unit price").inputValue(), "12.50");
  await p.getByLabel("Entry Quantity").fill("240");
  assert(await b("Add to sandbox").isDisabled());
  await p.getByRole("checkbox").check();
  await b("Add to sandbox").click();
  await b("Check order").click();
  await p.getByText("Mismatch", { exact: true }).waitFor();
  assert.equal(await b("Approve simulated order").count(), 0);
  await b("Use verified values").click();
  await b("Approve simulated order").click();
  await p.getByText(/Approved by/).waitFor();
  await shot("decision");
  await b("Reset sandbox").click();
  await b("Open sandbox").click();
  await p.getByText("MAIL-02", { exact: true }).waitFor();
  assert.doesNotMatch(await p.locator("body").innerText(), /4827/);
  await load({
    name: "new.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      "order,customer,sku,quantity,unitPrice\nT-9,PRIVATEPROBE,AB,23,4.40",
    ),
  });
  await p.getByRole("checkbox").check();
  await b("Add to sandbox").click();
  await p.getByText("T-9", { exact: true }).waitFor();
  await load({
    name: "copy.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        order: "T-9",
        customer: "PRIVATEPROBE",
        sku: "AB",
        quantity: 23,
        unitPrice: 4.4,
      }),
    ),
  });
  await p.getByRole("checkbox").check();
  await b("Add to sandbox").click();
  await b("Check order").click();
  await p.getByText("Duplicate", { exact: true }).waitFor();
  await b("Route for review").click();
  await p.getByText("In review", { exact: true }).waitFor();
  assert.equal(
    await p.evaluate(() =>
      JSON.stringify([localStorage, sessionStorage]).includes("PRIVATEPROBE"),
    ),
    false,
  );
  // New raster content at test time, independent of the shipped PDF.
  const number = String(Math.floor(100000 + Math.random() * 899999));
  const jpg = await p.evaluate((value) => {
    const c = document.createElement("canvas");
    c.width = 1400;
    c.height = 840;
    const g = c.getContext("2d");
    g.fillStyle = "white";
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "black";
    g.font = "52px Arial";
    [
      "PURCHASE ORDER",
      "Order ID: " + value,
      "Customer: Lake Trading",
      "SKU: XR-98",
      "Quantity: 57",
      "Unit price: 4.75",
    ].forEach((line, i) => g.fillText(line, 130, 120 + i * 108));
    return c.toDataURL("image/jpeg", 0.93).split(",")[1];
  }, number);
  await load({
    name: "phone.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(jpg, "base64"),
  });
  await p.locator("pre").waitFor({ timeout: 45000 });
  assert.ok((await p.locator("pre").innerText()).includes(number));
  assert.equal(await p.getByLabel("Source Quantity").inputValue(), "57");
  console.log("PASS independently generated JPEG, new numeric ID and quantity");
  await b("Discard").click();
  await load({
    name: "wrong-price.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        order: "P-" + number,
        customer: "North Mill",
        sku: "AX-120",
        quantity: 7,
        unitPrice: 12.49,
      }),
    ),
  });
  await p.getByRole("checkbox").check();
  await b("Add to sandbox").click();
  await b("Check order").click();
  await p.getByText("Registry hold", { exact: true }).waitFor();
  assert.equal(await b("Approve simulated order").count(), 0);
  console.log("PASS copied wrong contract price held");
  await load({
    name: "bad.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("bad"),
  });
  await p.getByRole("alert").waitFor({ timeout: 20000 });
  assert.equal(await b("Add to sandbox").count(), 0);
  assert.deepEqual(bad, []);
  console.log(
    "PASS raster PDF pages 1 and 2, review gate, correction, approval, reset, CSV, JSON, duplicate block, escalation, same-origin GET only",
  );
} catch (e) {
  console.log((await p.locator("body").innerText()).slice(-400));
  throw e;
} finally {
  await browser.close();
  await web?.close();
}
