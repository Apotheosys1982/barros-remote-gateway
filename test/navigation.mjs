// Exercise static navigation. Intercept only the destination in the test
// browser and serve the isolated private build. Never probe a customer host.
import { chromium } from "playwright-core";
import { preview } from "vite";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const remote = process.env.DEMO_URL;
const base = remote || "http://127.0.0.1:47739/";
const origin = process.env.TEST_WORKSPACE_ORIGIN || "https://workspace.example";
assert.equal(new URL(origin).protocol, "https:");
const digest = createHash("sha256").update(origin).digest("hex");
const server = remote
  ? null
  : await preview({
      build: { outDir: "demo" },
      preview: { host: "127.0.0.1", port: 47739, strictPort: true },
    });
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(8000);
  const ctx = p.context();
  const calls = [];
  if (!remote)
    await ctx.route(
      (url) => url.origin === new URL(base).origin && url.pathname === "/",
      async (r) => {
        const html = readFileSync("demo/index.html", "utf8").replace(
          /name="workspace-pin" content="[^"]*"/,
          'name="workspace-pin" content="' + digest + '"',
        );
        await r.fulfill({ body: html, contentType: "text/html" });
      },
    );
  await ctx.route(origin + "/**", async (r) => {
    const req = r.request(),
      path = new URL(req.url()).pathname;
    const h = await req.allHeaders();
    calls.push({
      method: req.method(),
      root: req.url() === origin + "/",
      path,
      auth: !!(h.cookie || h.authorization || req.postData()),
      referrer: !!h.referer,
    });
    if (!/^\/(?:assets\/[\w.-]+)?$/.test(path)) return r.abort();
    return r.fulfill({ path: "dist" + (path === "/" ? "/index.html" : path) });
  });
  const label = "Access Private Workspace";
  const link = p.getByRole("link", { name: label });
  await p.goto(
    base + "?workspace=https://wrong.example#workspace=https://wrong.example",
  );
  await p.getByRole("button", { name: label }).click();
  const input = p.getByLabel("Private Gateway address");
  for (const value of [
    origin + "/?state=secret",
    origin + "/#session",
    origin + "/invoke",
    "https://bad.example",
    "javascript:alert(1)",
  ]) {
    await input.fill(value);
    assert.equal(await link.count(), 0);
  }
  await input.fill(origin);
  await link.waitFor();
  await p.goto("about:blank");
  await p.goto(base + "#workspace=" + encodeURIComponent(origin));
  await link.waitFor();
  assert.equal(await p.evaluate(() => location.hash), "");
  await p.getByRole("button", { name: "Open sandbox" }).click();
  await p.locator("input[type=file]").setInputFiles({
    name: "independent.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        order: "NO-SHARE",
        customer: "North Mill",
        sku: "AX-120",
        quantity: 8,
        unitPrice: 12.5,
      }),
    ),
  });
  await p.getByRole("checkbox").check();
  await p.getByRole("button", { name: "Add to sandbox" }).click();
  await p.getByText("NO-SHARE", { exact: true }).waitFor();
  assert.equal(calls.length, 0);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  await p.evaluate(() => sessionStorage.setItem("draft", "private-probe"));
  const [auth] = await Promise.all([
    ctx.waitForEvent("page", { timeout: 10000 }),
    link.click(),
  ]);
  await auth
    .getByRole("button", { name: "Check access key" })
    .waitFor({ timeout: 10000 });
  assert.equal(
    await auth.getByRole("button", { name: "Sign in with passkey" }).count(),
    0,
  );
  assert.ok(calls[0].root && !calls[0].referrer);
  assert.ok(calls.every((c) => c.method === "GET" && !c.auth));
  assert.ok(
    await auth.evaluate(
      () =>
        !window.opener &&
        !document.referrer &&
        !sessionStorage.length &&
        !localStorage.length &&
        !location.search &&
        !location.hash,
    ),
  );
  assert.doesNotMatch(
    await auth.locator("body").innerText(),
    /NO-SHARE|private-probe|Open sandbox/,
  );
  await p.getByText("NO-SHARE", { exact: true }).waitFor();
  console.log(
    "PASS isolated navigation, rejected redirects, root GET, no opener, referrer, credentials or sandbox records, fresh sign-in UI",
  );
} finally {
  await b.close();
  await server?.close();
}
