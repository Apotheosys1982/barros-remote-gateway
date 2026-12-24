import { build } from "esbuild";
import { fileURLToPath } from "node:url";
import { join, resolve, dirname } from "node:path";
import fs from "node:fs";
import {
  read,
  write,
  file,
  exclusive,
  home,
  check,
  audit,
} from "../server/store.mjs";
import { fingerprint, manifest, root, verify } from "../server/catalog.mjs";
process.umask(0o077);
const [kind, path] = process.argv.slice(2);
const conf = {
  lex: {
    id: "lex4i",
    name: "Lex 4i",
    ops: {
      matters: "legal.read",
      create: "legal.manage",
      read: "legal.read",
      investigate: "legal.read",
      original: "legal.export",
      ingest: "legal.write",
      revise: "legal.write",
    },
  },
  claims: {
    id: "claimsforge",
    name: "ClaimsForge",
    ops: {
      orders: "orders.read",
      documents: "orders.read",
      import: "orders.inspect",
      review: "orders.read",
      evidence: "orders.read",
      inspect: "orders.inspect",
      correct: "orders.inspect",
      approve: "orders.approve",
      escalate: "orders.inspect",
      cases: "claims.read",
      advance: "claims.decide",
      decide: "claims.decide",
    },
  },
  voice: {
    id: "voiceforge",
    name: "VoiceForge",
    ops: { projects: "studio.read", ask: "studio.ask" },
  },
};
exclusive();
const s = read(file);
if (kind === "rollback" || kind === "remove") {
  const app = s.apps.find((x) => x.id === path);
  check(app);
  if (kind === "remove") s.apps = s.apps.filter((x) => x !== app);
  else {
    check(app.previous);
    [app.release, app.previous] = [app.previous, app.release];
    verify(app);
  }
  write(file, s);
  audit(kind, "host", app.id);
} else {
  check(Object.hasOwn(conf, kind));
  const { id, name, ops } = conf[kind],
    src = resolve(path);
  const pkg = read(join(src, "package.json"));
  check(pkg.name === "barros-" + id);
  const m = manifest.parse({
    id,
    name,
    contract: 1,
    version: pkg.version,
    endpoint: "ipc:adapter",
    health: "ping",
    data: "organization.json",
    recovery: "snapshot",
    operations: Object.fromEntries(
      Object.entries(ops).map(([key, scope]) => [
        key,
        {
          scope,
          write: ![
            "matters",
            "read",
            "investigate",
            "original",
            "documents",
            "orders",
            "cases",
            "evidence",
            "projects",
            "ask",
          ].includes(key),
        },
      ]),
    ),
  });
  const tmp = fs.mkdtempSync(join(home, "provision-"));
  try {
    write(join(tmp, "manifest.json"), m);
    if (kind === "voice") {
      const lock = "design/evidence-lock.json";
      for (const f of [
        lock,
        ...Object.keys(read(join(src, lock)).voiceforge),
      ]) {
        check(
          /^[A-Za-z0-9_.\/-]+$/.test(f) &&
            !f.includes("..") &&
            !f.startsWith("/"),
        );
        fs.mkdirSync(dirname(join(tmp, f)), { recursive: true });
        fs.copyFileSync(join(src, f), join(tmp, f));
      }
    }
    const entry = fileURLToPath(
      new URL("../adapters/" + kind + ".mjs", import.meta.url),
    );
    await build({
      entryPoints: [entry],
      outfile: join(tmp, "adapter.mjs"),
      alias: { [kind]: src },
      platform: "node",
      bundle: true,
      format: "esm",
      target: "node22",
      plugins: [
        {
          name: "no-browser-preview",
          setup(b) {
            b.onResolve({ filter: /^playwright-core$/ }, () => ({
              path: "disabled",
              namespace: "blocked",
            }));
            b.onLoad({ filter: /.*/, namespace: "blocked" }, () => ({
              contents: "export const chromium=null",
            }));
          },
        },
      ],
    });
    const release = fingerprint(tmp),
      dst = root(id, release);
    fs.mkdirSync(dirname(dst), { recursive: true });
    if (!fs.existsSync(dst)) fs.renameSync(tmp, dst);
    verify({ id, release });
    const old = s.apps.find((x) => x.id === id);
    if (old?.release !== release) {
      const app = { id, release, previous: old?.release };
      s.apps = [...s.apps.filter((x) => x !== old), app];
      write(file, s);
      audit(old ? "Package updated" : "Application registered", "host", id);
    }
    console.log(id, m.version, release);
  } finally {
    if (fs.existsSync(tmp)) fs.rmSync(tmp, { recursive: true });
  }
}
