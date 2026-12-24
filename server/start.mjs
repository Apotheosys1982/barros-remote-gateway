import { createServer } from "node:http";
import { join, resolve, extname } from "node:path";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import {
  check,
  audit,
  events,
  read,
  file,
  write,
  exclusive,
  roles,
  id,
  permit,
  enroll,
  home,
} from "./store.mjs";
import { authority } from "./auth.mjs";
import { peer } from "./network.mjs";
import { supervisor } from "./services.mjs";
process.umask(0o077);
exclusive();
const root = fileURLToPath(new URL("../dist", import.meta.url));
const version = read(join(root, "../package.json")).version;
const s = read(file);
check(s.schema === 1);
const auth = authority(s),
  svc = supervisor(s);
const token = z.string().regex(/^[a-zA-Z0-9_-]{1,75}$/);
const input = z.strictObject({
  role: z.enum(Object.keys(roles).slice(1)),
  name: z.string().trim().min(1).max(56),
  scopes: z.array(z.string()).max(20),
  records: z.union([z.literal("all"), z.array(token).max(64)]),
});
const summarize = (u) => {
  auth.purge();
  const manage = permit(u, "manage"),
    inspect = permit(u, "audit");
  const apps = [];
  for (const { meta: m, status, item } of svc.apps.values()) {
    const ops = Object.entries(m?.operations || {})
      .filter(([, v]) => permit(u, v.scope))
      .map(([op]) => op);
    const enabled = !s.disabled.includes(item.id);
    if (manage || (enabled && ops.length))
      apps.push({
        id: item.id,
        name: m?.name || item.id,
        version: m?.version,
        enabled,
        status: enabled ? status : "Disabled",
        ops,
      });
  }
  return {
    version,
    user: u,
    apps,
    events: inspect ? events() : [],
    ...(manage
      ? {
          installation: s.installation,
          provider: s.provider.name,
          roles,
          users: s.users,
          devices: s.devices.map(({ id, created, user, retired }) => ({
            id,
            created,
            user,
            retired,
          })),
          sessions: [...auth.sessions.values()].map(({ id, user, until }) => ({
            id,
            user,
            until,
          })),
        }
      : {}),
  };
};
function admin(u, cmd) {
  check(permit(u, "manage"));
  const { action, target, value } = z
    .strictObject({
      action: token,
      target: z.string().max(1500).optional(),
      value: z.unknown().optional(),
    })
    .parse(cmd);
  const person = s.users.find((x) => x.id === target);
  const app = svc.apps.get(target);
  const canEdit = (p) =>
    p &&
    p.role !== "owner" &&
    (u.role === "owner" ||
      (!p.scopes.includes("manage") && p.role !== "administrator"));
  let code;
  if (["enable", "disable", "start", "stop"].includes(action)) {
    check(app);
    if (action === "disable" || action === "stop") {
      app.stop();
      if (action === "disable")
        s.disabled = [...new Set([...s.disabled, target])];
      else s.maintenance = [...new Set([...s.maintenance, target])];
    } else {
      check(action === "enable" || !s.disabled.includes(target));
      app.start();
      s.disabled = s.disabled.filter((x) => x !== target);
      s.maintenance = s.maintenance.filter((x) => x !== target);
    }
  } else if (action === "create" || action === "update") {
    const p = input.parse(value);
    const options = new Set(Object.values(roles).flat());
    check(
      p.scopes.every(
        (v) =>
          v !== "*" && options.has(v) && (u.role === "owner" || v !== "manage"),
      ),
    );
    check(p.role !== "administrator" || u.role === "owner");
    check(!p.scopes.includes("manage") || p.role === "administrator");
    if (action === "create") {
      check(s.users.length < 200);
      const user = { ...p, id: id(), status: "enabled" };
      s.users.push(user);
      code = enroll(s, user.id);
    } else {
      check(canEdit(person));
      Object.assign(person, p);
      auth.revoke("user", target);
    }
  } else if (action === "invite") {
    check(canEdit(person) && person.status === "enabled");
    code = enroll(s, target);
  } else if (action === "suspend" || action === "restore") {
    check(canEdit(person));
    person.status = action === "restore" ? "enabled" : "suspended";
    s.invites = s.invites.filter((x) => x.user !== target);
    auth.revoke("user", target);
  } else if (action === "retire") {
    const d = s.devices.find((x) => x.id === target);
    check(d && canEdit(s.users.find((x) => x.id === d.user)));
    d.retired = true;
    auth.revoke("device", target);
  } else if (action === "end") {
    const t = [...auth.sessions.values()].find((x) => x.id === target);
    check(
      t && (t.user === u.id || canEdit(s.users.find((x) => x.id === t.user))),
    );
    auth.revoke("id", target);
  } else check(false, 400);
  write(file, s);
  audit(
    action,
    u.id,
    action === "create" ? s.users.at(-1).id : target?.slice(0, 36),
  );
  return { code };
}
const server = createServer(async (req, res) => {
  const headers = {
    "cache-control": "no-store",
    "content-security-policy":
      "default-src 'none'; connect-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
    "x-content-type-options": "nosniff",
    "referrer-policy": "no-referrer",
    "permissions-policy": "microphone=(), camera=(), geolocation=()",
  };
  const json = (data, status = 200) => {
    res.writeHead(status, { ...headers, "content-type": "application/json" });
    res.end(JSON.stringify(data));
  };
  let actor = "unknown";
  try {
    const key = peer(s.provider, req.headers);
    if (req.method === "GET") {
      const path = req.url === "/" ? "/index.html" : req.url;
      check(
        /^\/(?:assets\/)?[a-zA-Z0-9_-]+\.(pdf|txt|html|woff2|png|webmanifest|css|js|svg)$/.test(
          path,
        ),
        404,
      );
      const data = readFileSync(join(root, path));
      res.writeHead(200, {
        ...headers,
        "content-type": {
          js: "text/javascript",
          pdf: "application/pdf",
          html: "text/html",
          txt: "text/plain; charset=utf-8",
          css: "text/css",
          png: "image/png",
          webmanifest: "application/manifest+json",
          woff2: "font/woff2",
          svg: "image/svg+xml",
        }[extname(path).slice(1)],
      });
      return res.end(data);
    }
    check(
      req.method === "POST" &&
        req.headers.origin === s.provider.origin &&
        req.headers["content-type"] === "application/json",
    );
    const intake = req.url === "/intake";
    if (intake) {
      const bearer = req.headers.authorization;
      check(bearer?.startsWith("Bearer "), 401);
      check(permit(auth.resolve(bearer.slice(7), key).user, "legal.write"));
    }
    let buf = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      buf += chunk;
      check(buf.length <= (intake ? 1700000 : 16384), 413);
    }
    const raw = JSON.parse(buf);
    if (req.url === "/challenge") return json(await auth.issue(key, raw));
    if (req.url === "/verify") return json(await auth.finish(key, raw));
    const bearer = req.headers.authorization;
    check(bearer?.startsWith("Bearer "), 401);
    const cred = bearer.slice(7),
      { user: u, session: t } = auth.resolve(cred, key);
    actor = u.id;
    if (req.url === "/logout") {
      auth.revoke("id", t.id);
      audit("Session ended", actor, t.id);
      return json({});
    }
    if (req.url === "/view") return json(summarize(u));
    if (req.url === "/admin") return json(admin(u, raw));
    check(intake || req.url === "/invoke", 404);
    if (intake) check(raw.app === "lex4i" && raw.op === "ingest");
    const { app, op, body } = z
      .strictObject({
        app: token,
        op: token,
        body: z.record(z.string(), z.unknown()),
      })
      .parse(raw);
    const a = svc.apps.get(app);
    const spec = a?.meta?.operations;
    const ok = () => {
      try {
        return (
          !!spec &&
          Object.hasOwn(spec, op) &&
          !a.off &&
          !s.disabled.includes(app) &&
          permit(auth.resolve(cred, key).user, spec[op].scope)
        );
      } catch {
        return false;
      }
    };
    check(ok());
    const ctx = {
      installation: s.installation,
      user: actor,
      session: t.id,
      scopes: u.role === "owner" ? Object.values(roles).flat() : u.scopes,
      records: u.records || "all",
    };
    const result = await svc.invoke(a, ctx, op, body, ok);
    audit(op, actor, app);
    json(result);
  } catch (e) {
    const code = [400, 401, 403, 404, 409, 413, 429, 503].includes(e.code)
      ? e.code
      : 400;
    audit("Request rejected", actor, "gateway", String(code));
    json({ error: code }, code);
  }
});
server.requestTimeout = 12000;
server.listen(s.provider.port, "127.0.0.1", () => {
  audit("Gateway started");
  console.log("Ready");
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => {
    svc.stop();
    server.close();
    setTimeout(() => process.exit(), 300).unref();
  });
