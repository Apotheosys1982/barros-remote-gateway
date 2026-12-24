import { execFileSync } from "node:child_process";
import { check, digest } from "./store.mjs";
export const cli = "/Applications/Tailscale.app/Contents/MacOS/Tailscale";
export function ts(...args) {
  return JSON.parse(
    execFileSync(cli, [...args, "--json"], {
      timeout: 5000,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );
}
export function provider(name, port = 47321) {
  check(Number.isInteger(port) && port > 1024 && port < 65536);
  if (name === "local")
    return { version: 1, name, port, origin: "http://localhost:" + port };
  check(name === "tailscale");
  const state = ts("status");
  check(
    state.BackendState === "Running" && state.Self.DNSName.endsWith(".ts.net."),
  );
  return {
    version: 1,
    name,
    port,
    origin: "https://" + state.Self.DNSName.slice(0, -1) + ":9443",
    peers: Object.values(state.Peer || {})
      .filter(
        (p) =>
          p.OS === "iOS" &&
          p.Online &&
          !p.Expired &&
          p.UserID === state.Self.UserID,
      )
      .map((p) => ({
        login: state.User[p.UserID].LoginName,
        ips: p.TailscaleIPs,
        node: p.ID,
      })),
  };
}
export function peer(config, headers) {
  const h = headers;
  check(
    config.version === 1 &&
      h.host === new URL(config.origin).host &&
      !h["tailscale-funnel-request"],
  );
  if (config.name === "local") {
    check(!h["x-forwarded-for"] && !h["tailscale-user-login"]);
    return "loopback";
  }
  check(config.name === "tailscale" && h["x-forwarded-proto"] === "https");
  const p = config.peers.find(
    (p) =>
      p.login === h["tailscale-user-login"] &&
      p.ips.includes(h["x-forwarded-for"]),
  );
  check(p?.node);
  return digest(p.login + "|" + p.node);
}
