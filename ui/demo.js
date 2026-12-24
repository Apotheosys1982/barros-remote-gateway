import { ledger, intake } from "@barros/claims-review/intake";
let docs = ledger(true);
// Offline sandbox. No gateway client or authorization primitives in this build.
import { version } from "../package.json";
const roles = {
  administrator: ["manage", "audit"],
  supervisor: [
    "orders.read",
    "orders.inspect",
    "orders.approve",
    "studio.read",
    "studio.ask",
  ],
  reviewer: ["orders.read"],
  employee: ["studio.read"],
  auditor: ["audit"],
};
export const subjects = ["Jordan Shaw", "Morgan Lee", "Riley Park"].map(
  (name, i) => {
    const role = ["administrator", "supervisor", "reviewer"][i];
    return {
      name,
      id: "person-" + i,
      role,
      status: "enabled",
      scopes: roles[role],
      records: "all",
    };
  },
);
const users = structuredClone(subjects),
  devices = users.map((u, i) => ({
    id: "Device-0" + (i + 1),
    user: u.id,
    created: new Date().toISOString(),
  })),
  sessions = devices
    .slice(0, 2)
    .map((d) => ({ id: d.id, user: d.user, until: Date.now() + 600000 }));
const apps = [
  {
    name: "VoiceForge",
    id: "voiceforge",
    version: "0.3.0",
    ops: ["projects", "ask"],
  },
  {
    name: "ClaimsForge",
    id: "claimsforge",
    version: "0.5.0",
    ops: [
      "orders",
      "documents",
      "import",
      "review",
      "inspect",
      "approve",
      "correct",
    ],
  },
].map((a) => ({ ...a, enabled: true, status: "Available" }));
const events = ["Person added", "Device enrolled", "Session started"].map(
  (action, i) => ({
    action,
    actor: users[0].id,
    target: ["Morgan Lee", "Device-03", "VoiceForge"][i],
    at: new Date(Date.now() - 600000 * (i + 1)).toISOString(),
  }),
);
let me = users[0];
export const active = () => !!me;
export function reset() {
  docs = ledger(true);
  me = null;
}
export async function login(id) {
  const next = users.find((u) => u.id === id) || users[0];
  if (next.status !== "enabled")
    throw Error("This sample account is suspended.");
  me = next;
}
export async function api(path, { action, target, value, app, op, body } = {}) {
  if (path === "logout") return reset();
  const manage = me.scopes.includes("manage");
  if (path === "view")
    return structuredClone({
      apps: apps
        .filter(
          (a) =>
            manage ||
            (a.enabled &&
              me.scopes.includes(
                a.id === "voiceforge" ? "studio.read" : "orders.read",
              )),
        )
        .map((a) => ({
          ...a,
          ops: manage
            ? a.ops
            : a.ops.filter(
                (o) =>
                  o === "orders" ||
                  o === "documents" ||
                  o === "projects" ||
                  me.scopes.includes(
                    o === "ask"
                      ? "studio.ask"
                      : "orders." + (o === "approve" ? "approve" : "inspect"),
                  ),
              ),
        })),
      user: me,
      users,
      roles,
      devices,
      sessions,
      events,
      provider: "Simulation",
      version,
      installation: "Demo installation",
    });
  if (path === "admin") {
    const person = users.find((u) => u.id === target),
      a = apps.find((u) => u.id === target);
    if (action === "create")
      users.push({ ...value, id: crypto.randomUUID(), status: "enabled" });
    if (action === "update") Object.assign(person, value);
    if (action === "end")
      sessions.splice(
        sessions.findIndex((s) => s.id === target),
        1,
      );
    if (action === "retire")
      devices.find((d) => d.id === target).retired = true;
    if (person && ["restore", "suspend"].includes(action))
      person.status = action === "restore" ? "enabled" : "suspended";
    if (a) {
      a.enabled = action !== "disable";
      a.status =
        action === "stop"
          ? "Maintenance"
          : a.enabled
            ? "Available"
            : "Disabled";
    }
    events.unshift({
      action,
      actor: me.id,
      target: person?.name || a?.name || target || value?.name,
      at: new Date().toISOString(),
    });
    return {
      code:
        action === "invite" || action === "create"
          ? "Sample only · no invitation sent"
          : null,
    };
  }
  if (app === "voiceforge")
    return {
      name: "VoiceForge",
      scope: "A voice-directed workstation for reviewing projects.",
      text: "Sample response. The workstation brings project evidence and voice workflows together.",
    };
  const result = intake(
    docs,
    op,
    body,
    {
      user: me.name,
      records: me.records,
      scopes: manage ? roles.supervisor : me.scopes,
    },
    true,
  );
  if (op !== "documents")
    events.unshift({
      action:
        op === "import"
          ? "Documents added"
          : "Order " + result.status.toLowerCase(),
      actor: me.id,
      target: result.id,
      at: new Date().toISOString(),
    });
  return result;
}
