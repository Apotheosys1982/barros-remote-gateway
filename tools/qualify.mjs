import { readFileSync as read, readdirSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const { CLAIMS: C, EIL: E, VOICE: V } = process.env;
assert(C && E && V, "Set CLAIMS, VOICE and EIL to reviewed checkouts");
const G = process.cwd();
const { qualify } = await import(
  pathToFileURL(resolve(E, "tools/acceptance.mjs"))
);
const json = (p) => JSON.parse(read(p));
const rules = json("test/owner-policy.json"),
  requirements = json("docs/acceptance.json");
const forbidden = [
  "ui/read-document.js",
  "ui/Documents.jsx",
  "shared/orders.js",
  "adapters/intake.js",
];
function ownership(root) {
  for (const path of forbidden)
    assert(!existsSync(join(root, path)), "Misplaced implementation " + path);
  assert.equal(
    read(join(root, "adapters/claims.mjs"), "utf8")
      .split("\n")
      .filter((l) => l.trim() && !l.startsWith("//"))
      .join("")
      .replace(/\s/g, ""),
    'export{seed,available,run}from"claims/05_Packages/Access/claims.mjs";',
  );
  for (const dir of ["ui", "adapters", "server", "shared"]) {
    if (!existsSync(join(root, dir))) continue;
    for (const file of readdirSync(join(root, dir), { recursive: true }).filter(
      (x) => /\.[jt]sx?$|\.mjs$/.test(x),
    ))
      assert.doesNotMatch(
        read(join(root, dir, file), "utf8"),
        /worker\.recognize\(|function (?:reconcile|decide|intake|batch|parse850)\(|from ["'](?:tesseract\.js|pdfjs-dist)/,
      );
  }
}
function dependencyCheck() {
  ownership(G);
  for (const [dir, pkg] of [
    ["DocumentReader", "document-reader"],
    ["OrderReview", "claims-review"],
  ]) {
    const source = join(C, "05_Packages", dir),
      path = "node_modules/@barros/" + pkg;
    const lock = json("package-lock.json").packages[path];
    assert.equal(
      lock.integrity,
      "sha512-" +
        createHash("sha512")
          .update(read(lock.resolved.slice(5)))
          .digest("base64"),
    );
    assert.deepEqual(readdirSync(source).sort(), readdirSync(path).sort());
    for (const file of readdirSync(source)) {
      const bytes = read(join(source, file));
      assert.deepEqual(bytes, read(join(path, file)));
      if (/\.jsx?$/.test(file))
        assert.doesNotMatch(
          String(bytes),
          dir === "DocumentReader"
            ? /gateway|claims-review|OrderReview|registries\.json/i
            : /remote-gateway/i,
        );
    }
  }
  return true;
}
const cmd =
  (cwd, args, markers, negative = false) =>
  () => {
    const x = spawnSync(args[0], args.slice(1), {
      cwd,
      encoding: "utf8",
      timeout: 240000,
      env: { ...process.env, DEMO_ONLY: "", DEMO_URL: "", SHOTS: "" },
    });
    const output = (x.stdout + "\n" + x.stderr).replace(
      /ℹ fail (\d+)/g,
      "# fail $1",
    );
    if (
      x.error ||
      x.status !== (negative ? 1 : 0) ||
      !markers.every((m) => output.includes(m))
    )
      throw Error(args.join(" ") + " failed " + output.slice(-2200));
    console.error(
      "PASS",
      args.join(" "),
      negative ? "(substitution rejected)" : "",
    );
    return {
      passed: true,
      sha256: createHash("sha256").update(output).digest("hex"),
      markers,
    };
  };
const tests = {
  navigation: cmd(
    G,
    ["node", "test/navigation.mjs"],
    ["PASS isolated navigation"],
  ),
  fixedReader: cmd(
    C,
    ["node", "10_Validation/scan.mjs", "--simulated"],
    [
      "SUBSTITUTED reader",
      "AssertionError [ERR_ASSERTION]: independent order was not read",
    ],
    true,
  ),
  standalone: cmd(
    C,
    ["node", "10_Validation/scan.mjs"],
    ["PASS standalone raster-only PDF"],
  ),
  claims: cmd(C, ["npm", "test"], ["# fail 0", "Independent price Conflict"]),
  gateway: cmd(G, ["npm", "test"], ["# fail 0"]),
  private: cmd(
    G,
    ["npm", "run", "browser"],
    [
      "PASS unauthenticated private landing",
      "PASS required key before WebAuthn",
      ...(process.env.LEX ? ["PASS Lex 4i authenticated"] : []),
      ...(process.env.LEX_SCAN ? ["PASS independent private re-upload"] : []),
      "PASS two authenticated editors",
      "PASS private OCR",
      "PASS different document checks",
      "PASS rollback",
      "PASS old key revoked",
    ],
  ),
  interoperability: cmd(
    G,
    ["node", "test/interop.mjs"],
    ["PASS browser executive"],
  ),
  sandbox: cmd(
    G,
    ["node", "test/document.mjs"],
    [
      "PASS raster PDF pages",
      "PASS copied wrong contract price held",
      "PASS independently generated JPEG",
    ],
  ),
  ledger: cmd(E, ["npm", "test"], ["# fail 0", "check:functional-integrity"]),
  discovery: cmd(
    E,
    [
      "node",
      "tools/eil.mjs",
      "search",
      "standalone capability missing simulated OCR",
    ],
    ['"id": "functional-integrity"'],
  ),
};
const options = {
  rules,
  requirements,
  roots: { ClaimsForge: C, Gateway: G, Ledger: E },
  tests,
  dependencyCheck,
};
// Material negative control in a disposable tree, without touching a live checkout.
const { mkdtempSync, mkdirSync, copyFileSync, rmSync } =
  await import("node:fs");
const { tmpdir } = await import("node:os");
const misplaced = mkdtempSync(join(tmpdir(), "owner-fixture-"));
try {
  mkdirSync(join(misplaced, "ui"));
  copyFileSync(
    join(C, "05_Packages/DocumentReader/read-document.js"),
    join(misplaced, "ui/read-document.js"),
  );
  assert.throws(() => ownership(misplaced), /Misplaced implementation/);
  console.error("PASS copied OCR implementation rejected");
} finally {
  rmSync(misplaced, { recursive: true });
}
const wrong = structuredClone(requirements);
wrong[0].owner = "Gateway";
await assert.rejects(
  qualify({ ...options, requirements: wrong }),
  /Ownership violation/,
);
console.error("PASS wrong architectural owner rejected");
for (const cwd of [C, G]) cmd(cwd, ["npm", "run", "build"], [])();
cmd(G, ["node", "tools/check-demo.mjs"], ["PASS public"])();
console.log(JSON.stringify(await qualify(options), null, 2));
