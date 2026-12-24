// Foreground owner of a single private route. Never reset other Serve rules.
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import { file, read, check } from "../server/store.mjs";
import { cli, ts } from "../server/network.mjs";
const { provider: p } = read(file);
function status() {
  const config = ts("serve", "status") || {};
  const routes = [config, ...Object.values(config.Foreground || {})];
  const names = routes.flatMap((r) =>
    Object.keys(r.Web || {}).filter((k) => k.endsWith(":9443")),
  );
  check(
    !routes.some((r) =>
      Object.entries(r.AllowFunnel || {}).some(
        ([name, on]) => name.endsWith(":9443") && on,
      ),
    ),
  );
  return {
    occupied: names.length || routes.some((r) => r.TCP?.["9443"]),
    ok: routes.some(
      (r) =>
        r.Web?.[new URL(p.origin).host]?.Handlers?.["/"]?.Proxy ===
        "http://127.0.0.1:" + p.port,
    ),
  };
}
const mesh = p.name === "tailscale";
if (mesh) check(!status().occupied);
const server = spawn(process.execPath, ["server/start.mjs"], {
  stdio: ["ignore", "pipe", "inherit"],
});
let serve,
  closing = false;
const close = () => {
  if (closing) return;
  closing = true;
  serve?.kill("SIGINT");
  server.kill("SIGTERM");
};
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, close);
server.once("exit", close);
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Gateway stopped");
    }),
  ]);
  if (mesh && !closing) {
    serve = spawn(
      cli,
      ["serve", "--https=9443", "http://127.0.0.1:" + p.port],
      { stdio: "ignore" },
    );
    serve.once("exit", close);
    for (let i = 0; i < 25 && !closing && !status().ok; i++) await delay(400);
    check(!closing && status().ok);
  }
  if (!closing) console.log("Private listener ready");
  while (!closing) {
    await delay(3000);
    if (!closing && mesh) check(status().ok);
  }
} finally {
  close();
}
