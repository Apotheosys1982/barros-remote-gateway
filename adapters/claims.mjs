import { intake, ledger as intakeLedger } from "./intake.js";
// Compiled only on the customer host with an authorized ClaimsForge checkout.
import {
  initial,
  transition,
} from "claims/05_Packages/Workflows/OrderIngestionAndVerification/index.ts";
import { create, advance } from "claims/05_Packages/Workflows/index.ts";
import { inbound } from "claims/07_SyntheticEnterprise/inbound.ts";
import { z } from "zod";
const revision = z.number().int().nonnegative();
const target = z.enum(inbound.map((x) => x.id));
const verify = (ok, status = 403) => {
  if (!ok) throw Object.assign(Error("Rejected"), { status });
};
export const seed = () => ({
  ledger: initial(),
  versions: {},
  decisions: [],
  cases: [
    create(1, 42, "Demonstration", "case-001"),
    create(2, 42, "Demonstration", "case-002"),
  ],
  operations: {},
});
export function available() {
  return true;
}
function allowed(ctx, id) {
  return ctx.records === "all" || ctx.records.includes(id);
}
export async function run(state, ctx, op, args) {
  if (["documents", "import", "review"].includes(op)) {
    const docs = state.documents ?? intakeLedger();
    const value = intake(docs, op, args, ctx);
    if (op !== "documents") state.documents = docs;
    return value;
  }
  const { ledger, cases, decisions } = state;
  const visible = inbound.filter((x) => allowed(ctx, x.id));
  const last = (id) => decisions.filter((r) => r.record === id).at(-1);
  if (op === "orders") {
    verify(ctx.scopes.includes("orders.read"));
    return {
      revision: ledger.revision,
      items: visible.map((d) => ({
        id: d.id,
        label: d.label,
        receipt: last(d.id),
      })),
    };
  }
  if (op === "cases") {
    verify(ctx.scopes.includes("claims.read"));
    return {
      items: cases
        .filter((c) => allowed(ctx, c.id))
        .map((c) => ({
          id: c.id,
          status: c.db.Case[0].status,
          revision: state.versions[c.id] || 0,
          detail: c.db.CustomerCorrespondence[0].text,
        })),
    };
  }
  const isCase = op === "advance" || op === "decide";
  const mutation = [
    "inspect",
    "correct",
    "approve",
    "escalate",
    "advance",
    "decide",
  ].includes(op);
  const body = z
    .strictObject({
      record: isCase ? z.enum(["case-001", "case-002"]) : target,
      ...(mutation ? { revision, operation: z.string().uuid() } : {}),
      ...(["correct", "approve", "escalate"].includes(op)
        ? { snapshot: z.string().regex(/^[a-f0-9]{64}$/) }
        : {}),
    })
    .parse(args);
  const { record, operation } = body;
  verify(allowed(ctx, record));
  const reqScope = {
    inspect: "orders.inspect",
    correct: "orders.inspect",
    approve: "orders.approve",
    escalate: "orders.inspect",
    advance: "claims.decide",
    decide: "claims.decide",
    evidence: "orders.read",
  }[op];
  verify(
    reqScope &&
      ctx.scopes.includes(reqScope) &&
      ctx.scopes.includes(isCase ? "claims.read" : "orders.read"),
  );
  if (op === "evidence") {
    const r = ledger.review?.document.id === record ? ledger.review : null;
    const item = inbound.find((d) => d.id === record);
    return {
      authority: "ClaimsForge",
      record,
      revision: ledger.revision,
      at: new Date().toISOString(),
      provenance: [item.channel, item.id],
      access: "organization",
      freshness: "current",
      boundary: r?.boundary.state ?? "unavailable",
      checks: r?.findings.map((f) => ({ id: f.id, status: f.status })) || [],
      source: r?.authority,
      entry: r?.candidate,
      issues: r?.issues,
      eligible: r?.eligible,
      correctable: r?.correctable,
      snapshot: r?.snapshot,
      receipt: last(record),
    };
  }
  const prior = state.operations[operation];
  if (prior) {
    verify(
      prior.actor === ctx.user &&
        prior.action === op &&
        prior.record === record &&
        prior.from === body.revision,
      409,
    );
    return prior;
  }
  let result;
  if (isCase) {
    const c = cases.find((c) => c.id === record);
    verify((state.versions[c.id] || 0) === body.revision, 409);
    advance(c, op === "decide" ? "approve" : "step");
    state.versions[c.id] = body.revision + 1;
    result = { revision: state.versions[c.id], result: c.db.Case[0].status };
  } else {
    verify(ledger.revision === body.revision, 409);
    const next = await transition(ledger, {
      document: record,
      op,
      revision: body.revision,
      snapshot: body.snapshot,
    });
    const receipt = next.receipts.at(-1);
    state.ledger = next;
    result = {
      revision: next.revision,
      result: receipt.result,
      order: receipt.salesOrder,
      id: receipt.id,
      at: receipt.at,
    };
  }
  const decision = {
    action: op,
    actor: ctx.user,
    operation,
    record,
    from: body.revision,
    at: new Date().toISOString(),
    ...result,
  };
  state.operations[operation] = decision;
  decisions.push(decision);
  return decision;
}
