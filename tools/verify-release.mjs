import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { join } from "node:path";
import { digest, check } from "../server/store.mjs";
export function tree(dir) {
  const list = readdirSync(dir, { recursive: true }).sort();
  return digest(
    JSON.stringify(
      list.flatMap((f) => {
        const p = join(dir, f);
        const s = lstatSync(p);
        check(!s.isSymbolicLink());
        return s.isFile() ? [[f, digest(readFileSync(p))]] : [];
      }),
    ),
  );
}
if (process.argv[2]) {
  const result = tree(process.argv[2]);
  if (process.argv[3]) check(result === process.argv[3]);
  console.log(result);
}
