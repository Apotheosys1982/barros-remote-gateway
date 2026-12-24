// One isolated application process. No per-user duplicate of domain state.
import { existsSync } from "node:fs";
import { write, read } from "./store.mjs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
process.umask(0o077);
const app = await import(pathToFileURL(resolve("adapter.mjs")));
const path = process.env.DATA_FILE;
let state = existsSync(path) ? read(path) : app.seed();
if (!(await app.available())) throw Error("No healthy adapter");
process.on("disconnect", () => process.exit());
let queue = Promise.resolve();
process.on("message", (msg) => {
  if (msg.commit) return;
  if (msg.ping) return process.send({ pong: true });
  queue = queue.then(async () => {
    const { id, op, ctx, body, writeAccess } = msg;
    try {
      const next = writeAccess ? structuredClone(state) : state;
      const result = await app.run(next, ctx, op, body);
      if (writeAccess) {
        // Recheck the grant in the gateway immediately before authorizing commit.
        const ok = await new Promise((resolve) => {
          const handler = (m) => {
            if (m.commit === id) {
              clearTimeout(t);
              process.off("message", handler);
              resolve(m.ok);
            }
          };
          const t = setTimeout(() => {
            process.off("message", handler);
            resolve(false);
          }, 1500);
          process.on("message", handler);
          process.send({ prepare: id });
        });
        if (!ok) throw Error("Access withdrawn");
        write(path, next);
        state = next;
      }
      process.send({ id, result });
    } catch (e) {
      process.send({ id, error: e.status || 400 });
    }
  });
});
process.send({ ready: true });
