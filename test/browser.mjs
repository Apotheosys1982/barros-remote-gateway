import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { once } from "node:events";
import {
  symlinkSync,
  writeFileSync,
  mkdtempSync,
  readFileSync,
  existsSync,
  rmSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { preview } from "vite";
const home = mkdtempSync(join(tmpdir(), "brg-lab-")),
  env = { ...process.env, GATEWAY_HOME: home },
  base = "http://localhost:47741";
const cli = (...args) =>
  execFileSync(process.execPath, args, { env, encoding: "utf8" });
const browser = await chromium.launch({ channel: "chrome" }),
  errors = [];
const snap = async (p, n) => {
  await p.evaluate(() => document.fonts.ready);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  );
  if (process.env.SHOTS)
    await p.screenshot({ path: join(process.env.SHOTS, n + ".png") });
};
const by = (p, name) => p.getByRole("button", { name, exact: true });
let server, web;
const started = async () => {
  const start = performance.now();
  server = spawn(process.execPath, ["server/start.mjs"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("gateway exited");
    }),
  ]);
  console.log("Startup ms", Math.round(performance.now() - start));
};
const stop = async () => {
  server.kill();
  await once(server, "exit");
  server = null;
};
async function client() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const c = await page.context().newCDPSession(page);
  await c.send("WebAuthn.enable");
  await c.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
  page.setDefaultTimeout(6500);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base);
  let token;
  async function sign(code) {
    if (!code) await page.reload();
    if (code) {
      await page.locator("summary").click();
      await page.getByLabel("One-time invitation").fill(code);
    }
    const res = page.waitForResponse((r) => r.url() === base + "/verify");
    await by(page, code ? "Create passkey" : "Sign in with passkey").click();
    const resp = await res;
    assert.equal(resp.status(), 200);
    token = (await resp.json()).token;
    await by(page, "Log out").waitFor();
  }
  async function req(path, body = {}, status = 200) {
    const resp = await fetch(base + "/" + path, {
      method: "POST",
      headers: {
        origin: base,
        authorization: "Bearer " + token,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    });
    assert.equal(
      resp.status,
      status,
      path +
        " " +
        (body.op || body.action || "") +
        " expected " +
        status +
        " got " +
        resp.status,
    );
    return resp.json();
  }
  return {
    page,
    sign,
    req,
    get: () => req("view"),
    invoke: (op, body = {}, status = 200, app = "claimsforge") =>
      req("invoke", { app, op, body }, status),
  };
}
async function demo() {
  if (!process.env.DEMO_URL)
    web = await preview({
      build: { outDir: "demo" },
      preview: { host: "127.0.0.1", port: 47742, strictPort: true },
    });
  const p = await browser.newPage({ viewport: { width: 1536, height: 1024 } });
  p.setDefaultTimeout(4500);
  const address = process.env.DEMO_URL || "http://127.0.0.1:47742/";
  p.on("request", (r) => {
    if (
      !r.url().startsWith(address) ||
      ["fetch", "xhr", "websocket"].includes(r.resourceType())
    )
      errors.push("unexpected network");
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(address);
  await p.getByText("Recent activity").waitFor();
  await snap(p, "overview");
  await by(p, "People").first().click();
  await by(p, "Add person").click();
  await p.getByLabel("Name", { exact: true }).fill("Test supervisor");
  await by(p, "Save permissions").click();
  await p.getByText("Test supervisor").first().waitFor();
  await p.getByLabel("Demo role").selectOption({ label: "Reviewer" });
  await p.setViewportSize({ width: 390, height: 844 });
  assert.equal(await p.getByText("VoiceForge", { exact: true }).count(), 0);
  await p.getByText("ClaimsForge", { exact: true }).click();
  await p.locator("section select").selectOption("MAIL-02");
  assert.equal(await by(p, "Check order").count(), 0);
  await p.getByLabel("Demo role").selectOption({ label: "Supervisor" });
  await p.getByText("VoiceForge", { exact: true }).first().waitFor();
  await snap(p, "workspace");
  await p.getByText("ClaimsForge", { exact: true }).click();
  await p.locator("section select").selectOption("MAIL-02");
  await by(p, "Check order").click();
  await by(p, "Use verified values").click();
  await by(p, "Approve simulated order").click();
  await p.getByText(/Approved by/).waitFor();
  await by(p, "Log out").click();
  await p.getByText("Try the demo").waitFor();
  assert.deepEqual(errors, []);
  console.log(
    "PASS demo, responsive admin and workspace, role switch, local workflow, no fetch or XHR",
  );
}
try {
  await demo();
  if (!process.env.DEMO_ONLY) {
    cli("tools/manage.mjs", "init", "local", "47741");
    const code = readFileSync(join(home, "Pairing.txt"), "utf8")
      .trim()
      .split("\n")
      .at(-1);
    await started();
    const owner = await client();
    await owner.sign(code);
    assert.equal((await owner.get()).apps.length, 0);
    await snap(owner.page, "owner");
    const admin = (action, target, value) =>
      owner.req("admin", { action, target, value });
    const user = async (role, records = "all") => {
      const scopes = (await owner.get()).roles[role];
      const { code } = await admin("create", undefined, {
        role,
        name: role,
        scopes,
        records,
      });
      const c = await client();
      await c.sign(code);
      c.id = (await c.get()).user.id;
      return c;
    };
    const employee = await user("employee"),
      reader = await user("reviewer", ["MAIL-02"]);
    await reader.req("admin", { action: "create" }, 403);
    await reader.req("challenge", { code }, 403);
    console.log(
      "PASS gateway alone, passkey enrollment, spent invitation and nonadministrator rejected",
    );
    if (process.env.CLAIMS) {
      await stop();
      cli("tools/provision.mjs", "claims", process.env.CLAIMS);
      await started();
      await owner.sign();
      for (
        let i = 0;
        i < 30 &&
        (await owner.get()).apps.some((a) => a.status !== "Available");
        i++
      )
        await wait(100);
      assert.equal((await owner.invoke("orders")).items.length, 10);
      console.log(
        "PASS ClaimsForge only, no VoiceForge registered or running in installation",
      );
      if (process.env.VOICE) {
        await stop();
        cli("tools/provision.mjs", "voice", process.env.VOICE);
        await started();
        await owner.sign();
        for (
          let i = 0;
          i < 30 &&
          (await owner.get()).apps.some((a) => a.status !== "Available");
          i++
        )
          await wait(100);
        const project = await owner.invoke("projects", {}, 200, "voiceforge");
        assert.equal(project.name, "VoiceForge");
        const reply = await owner.invoke(
          "ask",
          { text: "What are the dependencies?" },
          200,
          "voiceforge",
        );
        assert.ok(
          reply.text.length > 10 && !reply.text.includes("couldn’t match"),
        );
        console.log("PASS VoiceForge bridge, project and local question");
      }
      await employee.sign();
      await reader.sign();
      const rec = { record: "MAIL-02" },
        get = (c) => c.invoke("evidence", rec);
      for (const [client, item] of [
        [reader, "MAIL-02"],
        [employee, "MAIL-03"],
      ]) {
        await client.page
          .getByText("ClaimsForge", { exact: true })
          .first()
          .click();
        await client.page.locator("section select").selectOption(item);
        await client.page.getByRole("heading", { name: item }).waitFor();
      }
      assert.equal(
        await reader.page.locator("section select").inputValue(),
        "MAIL-02",
      );
      assert.equal(await by(reader.page, "Check order").count(), 0);
      const before = await get(reader);
      assert.deepEqual(
        (await employee.invoke("orders")).revision,
        before.revision,
      );
      await reader.invoke("evidence", { record: "EDI-01" }, 403);
      await reader.invoke("inspect", rec, 403);
      await reader.invoke("projects", {}, 403, "voiceforge");
      await employee.invoke("approve", rec, 403);
      const check = { ...rec, revision: 0, operation: crypto.randomUUID() };
      const r = await employee.invoke("inspect", check);
      assert.equal(r.actor, employee.id);
      assert.deepEqual(await employee.invoke("inspect", check), r);
      assert.equal((await get(reader)).entry.quantity, 100);
      await by(reader.page, "Refresh").click();
      await reader.page.getByText(/Entry 100/).waitFor();
      await reader.page.context().setOffline(true);
      await by(reader.page, "Refresh").click();
      await reader.page
        .getByText(/Connection lost/)
        .first()
        .waitFor();
      const fix = {
        ...rec,
        revision: 1,
        operation: crypto.randomUUID(),
        snapshot: (await get(employee)).snapshot,
      };
      const fixed = await employee.invoke("correct", fix);
      await reader.page.context().setOffline(false);
      await by(reader.page, "Refresh").first().click();
      await reader.page
        .getByText("Source 10 · Entry 10", { exact: true })
        .waitFor();
      await reader.sign();
      assert.equal((await get(reader)).revision, fixed.revision);
      const decision = {
        ...rec,
        revision: 2,
        snapshot: (await get(owner)).snapshot,
      };
      const attempts = await Promise.allSettled(
        [1, 2].map(() =>
          owner.invoke("approve", {
            ...decision,
            operation: crypto.randomUUID(),
          }),
        ),
      );
      assert.equal(attempts.filter((a) => a.status === "fulfilled").length, 1);
      assert.match(
        attempts.find((a) => a.status === "rejected").reason.message,
        /got 409/,
      );
      const current = await get(reader);
      assert.equal(current.receipt.actor, (await owner.get()).user.id);
      assert.equal(current.receipt.order, "SO-7001");
      await employee.invoke(
        "inspect",
        { ...check, operation: crypto.randomUUID() },
        409,
      );
      const intake = employee.page;
      await by(intake, "Documents").click();
      await intake
        .locator("input[type=file]")
        .setInputFiles("samples/example.pdf");
      await intake.locator(".proof pre").waitFor({ timeout: 90000 });
      assert.match(await intake.locator(".proof pre").innerText(), /4827/);
      await by(intake, "Next page").click();
      assert.match(await intake.locator(".proof pre").innerText(), /72618/);
      await intake.getByRole("checkbox").check();
      await by(intake, "Share reviewed fields").click();
      await by(intake, "Check order").waitFor();
      const doc = (await owner.invoke("documents")).items[0];
      assert.equal(doc.source.quantity, 24);
      assert.equal(doc.reviewed.user, employee.id);
      assert.equal((await reader.invoke("documents")).items.length, 0);
      await reader.invoke(
        "review",
        {
          id: doc.id,
          action: "approve",
          revision: 1,
          operation: crypto.randomUUID(),
        },
        403,
      );
      await by(intake, "Check order").click();
      await intake.getByText("Ready", { exact: true }).waitFor();
      await owner.invoke("review", {
        id: doc.id,
        action: "approve",
        revision: 2,
        operation: crypto.randomUUID(),
      });
      assert.equal(
        (await employee.invoke("documents")).items[0].state,
        "Approved",
      );
      console.log(
        "PASS private OCR to reviewed import, scoped read denial and shared approval",
      );
      const cases = await employee.invoke("cases");
      assert.equal(cases.items.length, 2);
      const c = cases.items[0];
      await owner.invoke("advance", {
        record: c.id,
        revision: c.revision,
        operation: crypto.randomUUID(),
      });
      console.log(
        "PASS same records, scoped visibility, attribution, duplicate replay, 1/2 concurrent commits, reconnect and stale rejection",
      );
      const auth = await owner.get();
      await admin("update", employee.id, {
        role: "reviewer",
        name: "Updated",
        records: "all",
        scopes: ["orders.read"],
      });
      await employee.req("view", {}, 401);
      await employee.sign();
      await employee.invoke("inspect", check, 403);
      await admin(
        "end",
        (await owner.get()).sessions.find((x) => x.user === employee.id).id,
      );
      await employee.req("view", {}, 401);
      await admin("retire", auth.devices.find((x) => x.user === reader.id).id);
      await reader.req("view", {}, 401);
      console.log(
        "PASS active permission withdrawal, reauthentication, session and device revocation",
      );
      if (process.env.VOICE) {
        await admin("stop", "voiceforge");
        assert.equal((await get(owner)).revision, 3);
        await wait(200);
        await admin("start", "voiceforge");
        for (
          let i = 0;
          i < 60 &&
          (await owner.get()).apps.some((a) => a.status !== "Available");
          i++
        )
          await wait(100);
        await owner.invoke("projects", {}, 200, "voiceforge");
        console.log("PASS independent stop, read and restart");
      }
      const times = [];
      for (let i = 0; i < 40; i++) {
        const t = performance.now();
        await get(owner);
        times.push(performance.now() - t);
      }
      console.log(
        "Authenticated evidence ms p50/p95",
        ...[20, 37].map((i) => times.sort((a, b) => a - b)[i].toFixed(2)),
      );
      const children = () =>
        execFileSync("pgrep", ["-P", String(server.pid)], { encoding: "utf8" })
          .trim()
          .split("\n");
      console.log(
        "CPU percent, RSS KiB per process",
        execFileSync(
          "ps",
          ["-o", "%cpu=,rss=", "-p", [server.pid, ...children()].join(",")],
          { encoding: "utf8" },
        ).trim(),
      );
      await wait(2500);
      console.log(
        "Quiet CPU % RSS KiB",
        execFileSync(
          "ps",
          ["-o", "%cpu=,rss=", "-p", [server.pid, ...children()].join(",")],
          { encoding: "utf8" },
        ).trim(),
      );
      const time = performance.now();
      process.kill(+children()[0], "SIGKILL");
      await wait(100);
      assert.ok((await owner.get()).apps.some((a) => a.status !== "Available"));
      for (let i = 0; i < 40; i++) {
        if ((await owner.get()).apps.every((a) => a.status === "Available"))
          break;
        await wait(100);
      }
      assert.equal((await get(owner)).revision, 3);
      console.log(
        "PASS crash and persisted record recovery ms",
        Math.round(performance.now() - time),
      );
      await stop();
      await started();
      await owner.sign();
      for (
        let i = 0;
        i < 60 &&
        (await owner.get()).apps.some((a) => a.status !== "Available");
        i++
      )
        await wait(100);
      assert.equal((await get(owner)).receipt.order, "SO-7001");
      assert.ok((await owner.get()).events.some((e) => e.action === "approve"));
      console.log("PASS restart, audit, persisted receipt");
      const fixture = mkdtempSync(join(tmpdir(), "brg-release-"));
      try {
        await stop();
        cli("tools/manage.mjs", "snapshot", join(fixture, "backup"));
        assert.ok(
          existsSync(
            join(fixture, "backup/records/claimsforge/organization.json"),
          ),
        );
        for (const key of [
          "05_Packages",
          "07_SyntheticEnterprise",
          "node_modules",
          "03_Contracts",
        ])
          symlinkSync(join(process.env.CLAIMS, key), join(fixture, key), "dir");
        const basePkg = JSON.parse(
          readFileSync(join(process.env.CLAIMS, "package.json")),
        );
        const next = basePkg.version.split(".");
        next[2] = String(Number(next[2]) + 1);
        writeFileSync(
          join(fixture, "package.json"),
          JSON.stringify({ ...basePkg, version: next.join(".") }),
        );
        for (const [name, args, expected] of [
          ["fixture upgrade", ["claims", fixture], next.join(".")],
          ["rollback", ["rollback", "claimsforge"], basePkg.version],
        ]) {
          const t = performance.now();
          cli("tools/provision.mjs", ...args);
          cli("tools/manage.mjs", "verify");
          await started();
          await owner.sign();
          for (
            let i = 0;
            i < 60 &&
            (await owner.get()).apps.some((a) => a.status !== "Available");
            i++
          )
            await wait(100);
          assert.equal(
            (await owner.get()).apps.find((a) => a.id === "claimsforge")
              .version,
            expected,
          );
          assert.equal((await get(owner)).receipt.order, "SO-7001");
          console.log(
            "PASS",
            name,
            "and receipt ms",
            Math.round(performance.now() - t),
          );
          await stop();
        }
      } finally {
        rmSync(fixture, { recursive: true, force: true });
      }
    }
    assert.deepEqual(errors, []);
  }
} finally {
  if (server) await stop();
  await browser.close();
  await web?.close();
  if (home.startsWith(join(tmpdir(), "brg-lab-")))
    rmSync(home, { recursive: true, force: true });
}
