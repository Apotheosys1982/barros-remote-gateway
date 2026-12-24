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
  let token, accessKey;
  async function sign(code) {
    if (!code) await page.reload();
    assert.equal(await by(page, "Sign in with passkey").count(), 0);
    if (code) await by(page, "Enroll this device").click();
    await page
      .getByLabel(code ? "One-time invitation" : "Access key", { exact: true })
      .fill(code || accessKey);
    await by(page, code ? "Check invitation" : "Check access key").click();
    const res = page.waitForResponse((r) => r.url() === base + "/verify", {
      timeout: 8000,
    });
    await by(page, code ? "Create passkey" : "Sign in with passkey").click();
    const resp = await res;
    assert.equal(resp.status(), 200);
    const result = await resp.json();
    token = result.token;
    if (code) {
      accessKey = await page.getByLabel("New access key").inputValue();
      assert.equal(accessKey.length, 43);
      assert.ok(accessKey === result.issuedKey);
      await by(page, "I saved my key").click();
    } else assert.ok(!result.issuedKey);
    await by(page, "Log out").waitFor();
    assert.ok(!JSON.stringify(await req("view")).includes(accessKey));
    assert.ok(
      !readFileSync(join(home, "installation.json"), "utf8").includes(
        accessKey,
      ),
    );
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
    rotate: async (next) => {
      await req("challenge", { accessKey }, 403);
      accessKey = next;
      await sign();
    },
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
    const landing = await browser.newPage();
    await landing.goto(base + "/");
    await by(landing, "Check access key").waitFor({ timeout: 8000 });
    assert.equal(await by(landing, "Sign in with passkey").count(), 0);
    await landing
      .getByLabel("Access key", { exact: true })
      .fill("x".repeat(43));
    await by(landing, "Check access key").click();
    await landing.getByRole("alert").waitFor({ timeout: 6000 });
    assert.equal(await by(landing, "Sign in with passkey").count(), 0);
    assert.equal(
      await landing.getByText("Access Private Workspace").count(),
      0,
    );
    const denied = await landing.evaluate(
      async () =>
        (
          await fetch("/view", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: "{}",
          })
        ).status,
    );
    assert.ok([401, 403].includes(denied), "Fresh session denied");
    await landing.close();
    console.log("PASS unauthenticated private landing and workspace denial");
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
    await reader.req("challenge", {}, 403);
    await reader.req("challenge", { accessKey: "x".repeat(43) }, 403);
    await reader.sign();
    console.log(
      "PASS required key before WebAuthn, denied missing and incorrect keys, real virtual-authenticator sign-in",
    );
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
      if (process.env.LEX) {
        await stop();
        cli("tools/provision.mjs", "lex", process.env.LEX);
        await started();
        await owner.sign();
        await employee.sign();
        await reader.sign();
        await (
          await import("./lex.mjs")
        ).qualifyLegal({ owner, user, admin, reader });
      }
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
      // A retains a pending MAIL-02 review while B opens MAIL-03.
      const other = { record: "MAIL-03" };
      await owner.invoke("inspect", {
        ...other,
        revision: 0,
        operation: crypto.randomUUID(),
      });
      const third = await owner.invoke("evidence", other);
      assert.equal(third.revision, 1);
      assert.equal((await get(employee)).revision, 1);
      const fix = {
        ...rec,
        revision: 1,
        operation: crypto.randomUUID(),
        snapshot: (await get(employee)).snapshot,
      };
      const [fixed, second] = await Promise.all([
        employee.invoke("correct", fix),
        owner.invoke("correct", {
          ...other,
          snapshot: third.snapshot,
          revision: 1,
          operation: crypto.randomUUID(),
        }),
      ]);
      assert.equal(second.actor, (await owner.get()).user.id);
      assert.equal((await owner.invoke("evidence", other)).revision, 2);
      assert.equal((await get(employee)).receipt.actor, employee.id);
      const race = { record: "EDI-08", revision: 0 };
      const competing = await Promise.allSettled(
        [owner, employee].map((c) =>
          c.invoke("inspect", { ...race, operation: crypto.randomUUID() }),
        ),
      );
      assert.equal(competing.filter((r) => r.status === "fulfilled").length, 1);
      assert.match(
        competing.find((r) => r.status === "rejected").reason.message,
        /got 409/,
      );
      console.log(
        "PASS two authenticated editors, different EDI reviews corrected concurrently, same-document compare-and-swap",
      );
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
      const stock = await employee.invoke("documents");
      const row = {
        customer: "North Mill",
        sku: "AX-120",
        quantity: 11,
        unitPrice: "12.50",
      };
      const make = (order) => ({
        ...row,
        order: crypto.randomUUID().slice(0, 8) + order,
      });
      const add = await owner.invoke("import", {
        revision: stock.revision,
        operation: crypto.randomUUID(),
        reviewed: true,
        rows: [make("A"), make("B"), { ...make("C"), unitPrice: 12.49 }],
      });
      const [, x, y, z] = (await employee.invoke("documents")).items;
      assert.equal(x.id, add.id);
      const command = (r, action) => ({
        revision: r.revision,
        id: r.id,
        operation: crypto.randomUUID(),
        action,
      });
      const [a, b] = await Promise.all([
        owner.invoke("review", command(x, "check")),
        employee.invoke("review", command(y, "check")),
      ]);
      assert.equal(a.status, "Ready");
      assert.equal(b.status, "Ready");
      const [, xr, yr] = (await owner.invoke("documents")).items;
      assert.equal(xr.history[0].actor, (await owner.get()).user.id);
      assert.equal(yr.history[0].actor, employee.id);
      await employee.invoke("review", command(x, "check"), 409);
      const same = await Promise.allSettled(
        [owner, employee].map((c) => c.invoke("review", command(z, "check"))),
      );
      assert.equal(same.filter((s) => s.status === "fulfilled").length, 1);
      assert.equal(
        same.find((s) => s.status === "fulfilled").value.status,
        "Registry hold",
      );
      assert.match(
        same.find((s) => s.status === "rejected").reason.message,
        /got 409/,
      );
      await owner.invoke(
        "review",
        command({ ...z, revision: 2 }, "approve"),
        400,
      );
      console.log(
        "PASS different document checks, same-record conflict, attributed receipts and independent price hold",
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
        const state = JSON.parse(readFileSync(join(home, "installation.json")));
        const credential = state.devices.find(
          (d) =>
            d.user === state.users.find((u) => u.role === "owner").id &&
            !d.retired,
        );
        cli("tools/manage.mjs", "issue-key", credential.id);
        const rotated = readFileSync(
          join(home, "AccessKey.txt"),
          "utf8",
        ).trim();
        assert.equal(rotated.length, 43);
        cli("tools/manage.mjs", "snapshot", join(fixture, "after"));
        assert.equal(existsSync(join(fixture, "after/AccessKey.txt")), false);
        assert.ok(
          !readFileSync(join(home, "events.jsonl"), "utf8").includes(rotated),
        );
        await started();
        await owner.rotate(rotated);
        await stop();
        console.log(
          "PASS old key revoked, new key accepted with existing passkey, secret excluded from snapshot and audit",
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
