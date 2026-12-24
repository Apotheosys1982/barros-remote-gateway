import { test } from "node:test";
import assert from "node:assert/strict";
import { peer } from "../server/network.mjs";
import { manifest } from "../server/catalog.mjs";
import { permit } from "../server/store.mjs";
const config = {
  version: 1,
  name: "tailscale",
  origin: "https://example.invalid:9443",
  peers: [{ login: "test", node: "n", ips: ["192.0.2.1"] }],
};
const good = {
  host: "example.invalid:9443",
  "x-forwarded-proto": "https",
  "x-forwarded-for": "192.0.2.1",
  "tailscale-user-login": "test",
};
test("Provider contract requires a registered private peer", () => {
  assert.ok(peer(config, good));
  for (const k in good)
    assert.throws(() => peer(config, { ...good, [k]: "wrong" }));
  assert.throws(() =>
    peer(config, { ...good, "tailscale-funnel-request": "1" }),
  );
  assert.throws(() => peer({ ...config, version: 2 }, good));
});
test("An operator needs an active grant", () => {
  const r = { role: "reviewer", scopes: ["orders.read"], status: "enabled" };
  assert.equal(permit(r, "orders.approve"), false);
  assert.equal(permit(r, "orders.read"), true);
  assert.equal(permit({ ...r, status: "suspended" }, "orders.read"), false);
});
test("Registry binds only the IPC contract and accepts no arbitrary command", () => {
  const m = {
    name: "Example",
    version: "1.0.0",
    id: "example",
    operations: { read: { scope: "records.read", write: false } },
    contract: 1,
    endpoint: "ipc:adapter",
    health: "ping",
    data: "organization.json",
    recovery: "snapshot",
  };
  assert.ok(manifest.parse(m));
  for (const change of [
    { version: "latest" },
    { id: "a/b" },
    { contract: 2 },
    { endpoint: "https://example.invalid" },
    { command: "other" },
  ])
    assert.throws(() => manifest.parse({ ...m, ...change }));
});
import { authority } from "../server/auth.mjs";
test("A session at its expiry is rejected, independent of other clients", () => {
  let now = 9;
  const auth = authority(
    {
      users: [{ id: "one", status: "enabled" }],
      devices: [{ id: "first", user: "one", peer: "n" }],
      provider: { origin: "http://localhost:47321" },
    },
    () => now,
  );
  for (const n of [10, 20])
    auth.sessions.set(n, {
      id: n,
      peer: "n",
      user: "one",
      device: "first",
      until: n,
    });
  assert.ok(auth.resolve(10, "n"));
  assert.throws(() => auth.resolve(10, "other"));
  now = 10;
  assert.throws(() => auth.resolve(10, "n"));
  assert.ok(auth.resolve(20, "n"));
  auth.revoke("user", "one");
  assert.throws(() => auth.resolve(20, "n"));
});

import { digest, secret } from "../server/store.mjs";
test("Key gates one credential on one peer and excludes retired or suspended identities", async () => {
  const first = secret(),
    second = secret();
  const users = [
    { id: "a", status: "enabled" },
    { id: "b", status: "enabled" },
  ];
  const devices = [first, second].map((k, i) => ({
    id: i ? "QkJC" : "QUFB",
    accessHash: digest(k),
    user: users[i].id,
    peer: "n",
  }));
  const auth = authority({
    users,
    devices,
    invites: [],
    provider: { origin: "https://gateway.example" },
  });
  for (const raw of [
    {},
    { accessKey: secret() },
    { accessKey: first, code: "a".repeat(24) },
  ])
    await assert.rejects(auth.issue("n", raw));
  await assert.rejects(auth.issue("other", { accessKey: first }));
  const { ref, options } = await auth.issue("n", { accessKey: first });
  assert.deepEqual(
    options.allowCredentials.map((x) => x.id),
    ["QUFB"],
  );
  await assert.rejects(
    auth.finish("n", { ref, response: { id: devices[1].id } }),
    /refused/,
  );
  users[0].status = "suspended";
  await assert.rejects(auth.issue("n", { accessKey: first }));
  devices[1].retired = true;
  await assert.rejects(auth.issue("n", { accessKey: second }));
  assert.equal(auth.sessions.size, 0);
});
test("Limit repeated invalid key requests", async () => {
  const auth = authority({
    users: [],
    devices: [],
    provider: { origin: "https://gateway.example" },
  });
  for (let i = 0; i < 24; i++)
    await assert.rejects(auth.issue("n", { accessKey: secret() }), {
      code: 403,
    });
  await assert.rejects(auth.issue("n", {}), { code: 429 });
});
