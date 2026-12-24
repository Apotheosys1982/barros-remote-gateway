import { z } from "zod";
import fs from "node:fs";
import { join } from "node:path";
import { home, digest, check, read } from "./store.mjs";
const word = z.string().regex(/^[a-z][a-z0-9-]{1,31}$/);
const scope = z.string().regex(/^[a-z]+\.[a-z]+$/);
export const manifest = z.strictObject({
  id: word,
  name: z.string().min(1).max(48),
  version: z.string().regex(/^\d+\.\d+\.\d+(?:-rc\.\d+)?$/),
  contract: z.literal(1),
  endpoint: z.literal("ipc:adapter"),
  health: z.literal("ping"),
  data: z.literal("organization.json"),
  recovery: z.literal("snapshot"),
  operations: z.record(word, z.strictObject({ scope, write: z.boolean() })),
});
export const root = (id, release) =>
  join(
    home,
    "installed",
    word.parse(id),
    z
      .string()
      .regex(/^[a-f0-9]{64}$/)
      .parse(release),
  );
export function fingerprint(path) {
  const files = fs
    .readdirSync(path, { recursive: true })
    .sort()
    .flatMap((name) => {
      const p = join(path, name),
        f = fs.lstatSync(p);
      check(!f.isSymbolicLink());
      return f.isDirectory() ? [] : [[name, digest(fs.readFileSync(p))]];
    });
  return digest(JSON.stringify(files));
}
export function verify(item) {
  const dir = root(item.id, item.release);
  check(fingerprint(dir) === item.release);
  const m = manifest.parse(read(join(dir, "manifest.json")));
  check(m.id === item.id);
  return { dir, m };
}
