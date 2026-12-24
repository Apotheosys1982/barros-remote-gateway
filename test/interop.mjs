import { pathToFileURL } from "node:url";
import { join } from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { build } from "esbuild";
import { investigator, evidenceProvider } from "../adapters/evidence.mjs";
const sample = {
  record: "catalog-1",
  authority: "Synthetic College",
  access: "staff",
  checks: [],
  at: new Date().toISOString(),
  provenance: ["catalog"],
  revision: 2,
  boundary: "verified",
  freshness: "current",
};
const source = evidenceProvider({
  read: async () => sample,
  authority: sample.authority,
  validate: (r) => r.access === "staff",
});
const agent = investigator(
  (id, s, r) => id === "staff" && s === "catalog" && r === sample.record,
  { catalog: source },
);
await assert.rejects(agent("guest", "catalog", sample.record));
await assert.rejects(agent("staff", "other", sample.record));
await assert.rejects(source(sample.record, 3));
const { evidence } = await agent("staff", "catalog", sample.record);
const runtime = join(
  process.env.CLAIMS,
  "node_modules/@barros/cooperative-runtime/src/executive.js",
);
const js = await build({
  stdin: {
    contents:
      'import {coordinate} from "./adapters/evidence.mjs";import {executive} from ' +
      JSON.stringify(runtime) +
      ";window.test=(r,selection)=>coordinate(executive,async()=>r,r.record,selection?async()=>selection:null)",
    resolveDir: process.cwd(),
  },
  platform: "browser",
  bundle: true,
  write: false,
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: js.outputFiles[0].text });
  const result = await page.evaluate((r) => window.test(r), evidence);
  assert.equal(result.results.explain.value, 2);
  assert.equal(result.trace.calls, 0);
  await assert.rejects(
    page.evaluate((r) => window.test(r, "approve"), evidence),
    /Invalid proposal/,
  );
  assert.equal(
    (
      await page.evaluate(
        (r) => window.test({ ...r, boundary: "conflicting" }),
        evidence,
      )
    ).results.explain.requiresReview,
    true,
  );
  console.log(
    "PASS browser executive, synthetic provider, host read contract, conflict and invalid proposal, zero inference",
  );
} finally {
  await browser.close();
}
