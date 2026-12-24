import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
for (const file of readdirSync("demo", {
  recursive: true,
  withFileTypes: true,
})) {
  if (file.isDirectory()) continue;
  assert.match(
    file.name,
    /^(example\.pdf|notices\.txt|_headers|[\w-]+\.(png|js|css|html|woff2|webmanifest))$/,
  );
  const bytes = readFileSync(file.parentPath + "/" + file.name);
  const content = bytes.toString();
  if (file.name === "reader.js") {
    // Pinned URL parser includes a regex for localhost. Require exact worker bytes.
    const worker =
      readFileSync(
        new URL(import.meta.resolve("@barros/document-reader/language")),
        "utf8",
      ) +
      "\n" +
      readFileSync("node_modules/tesseract.js/dist/worker.min.js", "utf8");
    assert.ok(worker === content);
  } else if (!/woff2|png|pdf/.test(file.name))
    assert.ok(!/localhost/.test(content), file.name);
  assert.ok(
    !/\.ts\.net|\/Users\/|127\.0\.0\.1|\/challenge|\/invoke|\/verify|Bearer |@simplewebauthn|Check access key|Sign in with passkey|issuedKey|\.synthetic-v2|installation\.json/.test(
      content,
    ),
    file.name,
  );
}
assert.match(readFileSync("demo/_headers", "utf8"), /connect-src 'none'/);
console.log("PASS public asset types, private strings and CSP");
