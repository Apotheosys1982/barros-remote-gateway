import { test } from "node:test";
import assert from "node:assert/strict";
import { batch, parse, template } from "@barros/claims-review/orders";
import { intake, ledger } from "@barros/claims-review/intake";
const staff = {
  user: "a",
  scopes: ["orders.read", "orders.inspect"],
  records: "all",
};
const manager = {
  ...staff,
  user: "b",
  scopes: [...staff.scopes, "orders.approve"],
};
const req = () => ({
  operation: crypto.randomUUID(),
  revision: 0,
  rows: parse(template),
  reviewed: true,
});
test("Unknown input, invalid prices, duplicate headers and oversize sets fail atomically", () => {
  for (const bad of [
    null,
    { ...req().rows[0], foreign: 1 },
    { ...req().rows[0], unitPrice: "0.005" },
    { ...req().rows[0], quantity: -2 },
    { ...req().rows[0], customer: "<script>" },
  ])
    assert.throws(() => batch([req().rows[0], bad]));
  assert.throws(() => parse("order,order\na,b"));
  assert.throws(() => batch(Array(11).fill(req().rows[0])));
});
test("Review is required. Only the authorized actor can replay an import", () => {
  const s = ledger(),
    body = req();
  assert.throws(() => intake(s, "import", { ...body, reviewed: false }, staff));
  const a = intake(s, "import", body, staff);
  assert.deepEqual(intake(s, "import", body, staff), a);
  assert.throws(() => intake(s, "import", body, manager));
  assert.throws(() => intake(s, "import", { ...body, rows: [] }, staff));
  assert.equal(s.items.length, 2);
  assert.equal(s.items[0].source.unitPrice, 1250);
});
test("Blocked mismatch, stale correction, record-level denial and separate approval", () => {
  const s = ledger(),
    { id } = intake(s, "import", req(), staff);
  const decide = (action, actor = staff, revision = s.revision) =>
    intake(
      s,
      "review",
      { id, action, revision, operation: crypto.randomUUID() },
      actor,
    );
  assert.equal(decide("check").status, "Mismatch");
  assert.throws(() => decide("approve", manager));
  assert.throws(() => decide("correct", staff, 1));
  assert.throws(() => decide("correct", { ...staff, records: [] }));
  assert.equal(decide("correct").status, "Ready");
  assert.throws(() => decide("approve"));
  assert.equal(decide("approve", manager).status, "Approved");
  assert.throws(() => decide("approve", manager));
  assert.equal(s.items[0].original.quantity, 240);
  assert.equal(s.items[0].entry.quantity, 24);
});
