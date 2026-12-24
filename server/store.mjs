import fs from "node:fs";
import { join, resolve } from "node:path";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { homedir } from "node:os";
export const id = () => randomUUID(),
  secret = () => randomBytes(32).toString("base64url"),
  digest = (data) => createHash("sha256").update(data).digest("hex");
export const home = resolve(
  process.env.GATEWAY_HOME ||
    join(homedir(), "Library/Application Support/BARROS Gateway"),
);
export function check(ok, code = 403) {
  if (!ok) throw Object.assign(Error("Operation refused"), { code });
}
export function write(file, value) {
  const tmp = file + "." + id();
  fs.writeFileSync(tmp, JSON.stringify(value), {
    flag: "wx",
    mode: 0o600,
    flush: true,
  });
  fs.renameSync(tmp, file);
}
export const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
export const file = join(home, "installation.json");
export const roles = {
  owner: ["manage", "audit", "*"],
  administrator: ["manage", "audit"],
  supervisor: [
    "orders.read",
    "orders.inspect",
    "orders.approve",
    "claims.read",
    "claims.decide",
    "studio.read",
    "studio.ask",
  ],
  employee: ["orders.read", "orders.inspect", "claims.read", "studio.read"],
  reviewer: ["orders.read", "claims.read"],
  legal: ["legal.read", "legal.write"],
  curator: ["legal.read", "legal.write", "legal.manage", "legal.export"],
  auditor: ["audit"],
};
export const permit = (user, scope) =>
  user?.status === "enabled" &&
  (user.role === "owner" || user.scopes.includes(scope));
export function enroll(state, user) {
  const code = randomBytes(12).toString("hex");
  state.invites = state.invites.filter(
    (i) => i.user !== user && i.until > Date.now(),
  );
  state.invites.push({ user, hash: digest(code), until: Date.now() + 600000 });
  return code;
}
export function init(provider) {
  check(!home.startsWith(process.cwd() + "/") && home !== process.cwd());
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  check(
    !fs.lstatSync(home).isSymbolicLink() &&
      (fs.statSync(home).mode & 0o077) === 0,
  );
  check(!fs.existsSync(file) && fs.readdirSync(home).length === 0);
  const owner = {
    id: id(),
    role: "owner",
    name: "Installation owner",
    status: "enabled",
    scopes: roles.owner,
  };
  const s = {
    schema: 1,
    installation: id(),
    provider,
    users: [owner],
    devices: [],
    disabled: [],
    invites: [],
    maintenance: [],
    apps: [],
  };
  const code = enroll(s, owner.id);
  write(file, s);
  return code;
}
export function audit(
  action,
  actor = "host",
  target = "gateway",
  result = "accepted",
) {
  fs.appendFileSync(
    join(home, "events.jsonl"),
    JSON.stringify({
      at: new Date().toISOString(),
      action,
      actor,
      target,
      result,
    }) + "\n",
    { mode: 0o600, flush: true },
  );
}
export function events() {
  const p = join(home, "events.jsonl");
  if (!fs.existsSync(p)) return [];
  const fd = fs.openSync(p, "r");
  try {
    const size = fs.fstatSync(fd).size,
      buf = Buffer.alloc(Math.min(size, 65536));
    fs.readSync(fd, buf, 0, buf.length, size - buf.length);
    return buf
      .toString()
      .trim()
      .split("\n")
      .slice(size > buf.length ? 1 : 0)
      .filter(Boolean)
      .slice(-100)
      .map((x) => JSON.parse(x))
      .reverse();
  } finally {
    fs.closeSync(fd);
  }
}
export function exclusive() {
  const lock = join(home, "service.lock");
  if (fs.existsSync(lock)) {
    const { pid } = read(lock);
    try {
      process.kill(pid, 0);
      check(false);
    } catch (e) {
      if (e.code !== "ESRCH") throw e;
    }
    fs.unlinkSync(lock);
  }
  fs.writeFileSync(lock, JSON.stringify({ pid: process.pid }), {
    flag: "wx",
    mode: 0o600,
  });
  process.on("exit", () => {
    if (fs.existsSync(lock) && read(lock).pid === process.pid)
      fs.unlinkSync(lock);
  });
}
