import { fork } from "node:child_process";
import { join } from "node:path";
import fs from "node:fs";
import { audit, check, id, home } from "./store.mjs";
import { verify } from "./catalog.mjs";
export function supervisor(s) {
  const apps = new Map();
  for (const item of s.apps) {
    const a = { item, status: "Stopped", failed: 0, pending: new Map() };
    apps.set(item.id, a);
    const data = join(home, "records", item.id);
    fs.mkdirSync(data, { mode: 0o700, recursive: true });
    function start() {
      if (a.child || a.off) return;
      try {
        const { dir, m } = verify(item);
        a.meta = m;
        const child = (a.child = fork(
          new URL("./worker.mjs", import.meta.url),
          [],
          {
            cwd: dir,
            env: {
              HOME: data,
              VF_HOME: data,
              VF_ROOT: data,
              DATA_FILE: join(data, m.data),
            },
            execArgv: [],
            stdio: ["ignore", "ignore", "ignore", "ipc"],
          },
        ));
        a.status = "Starting";
        a.beat = Date.now();
        child.on("message", (msg) => {
          if (msg.ready) {
            if (a.off) return;
            a.status = "Available";
            a.started = Date.now();
            audit("Application available", "host", m.id);
            return;
          }
          if (msg.pong) {
            a.beat = Date.now();
            return;
          }
          if (msg.prepare) {
            const w = a.pending.get(msg.prepare);
            child.send({ commit: msg.prepare, ok: !!w && w.ok() });
            return;
          }
          a.pending.get(msg.id)?.done(msg);
        });
        child.on("error", () => child.kill());
        child.once("exit", () => {
          a.child = null;
          for (const w of a.pending.values()) w.done({ error: 503 });
          if (a.off) return;
          if (Date.now() - a.started > 30000) a.failed = 0;
          a.status = "Unavailable";
          audit("Service stopped", "host", m.id, "failed");
          if (++a.failed <= 5)
            a.timer = setTimeout(start, Math.min(15000, 300 * 2 ** a.failed));
        });
      } catch {
        a.status = "Integrity check failed";
        audit(a.status, "host", item.id, "denied");
      }
    }
    a.stop = () => {
      clearTimeout(a.timer);
      a.off = true;
      a.status = "Maintenance";
      a.child?.kill();
    };
    a.start = () => {
      check(!a.child, 409);
      a.off = false;
      a.failed = 0;
      start();
    };
    if (s.maintenance.includes(item.id) || s.disabled.includes(item.id)) {
      try {
        a.meta = verify(item).m;
      } catch {}
      a.stop();
    } else start();
  }
  const timer = setInterval(() => {
    for (const a of apps.values()) {
      if (a.child?.connected && !a.off) {
        if (Date.now() - a.beat > 10000) a.child.kill("SIGKILL");
        else a.child.send({ ping: true });
      }
    }
  }, 2500);
  return {
    apps,
    stop() {
      clearInterval(timer);
      for (const a of apps.values()) a.stop();
    },
    async invoke(a, ctx, op, body, ok) {
      check(a?.child?.connected && a.status === "Available", 503);
      check(a.pending.size < 32, 429);
      const uid = id();
      const reply = await new Promise((resolve) => {
        const done = (m) => {
          clearTimeout(t);
          a.pending.delete(uid);
          resolve(m);
        };
        const t = setTimeout(() => done({ error: 503 }), 8000);
        a.pending.set(uid, { ok, done });
        a.child.send({
          id: uid,
          op,
          ctx,
          body,
          writeAccess: a.meta.operations[op].write,
        });
      });
      check(ok());
      check(
        !reply.error,
        reply.error === 409
          ? 409
          : reply.error === 403
            ? 403
            : reply.error === 503
              ? 503
              : 400,
      );
      return reply.result;
    },
  };
}
