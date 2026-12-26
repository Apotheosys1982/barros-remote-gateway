import Extension from "legal-extension";
import WorkspaceLink from "./WorkspaceLink.jsx";
import Documents from "@barros/claims-review";
import React, { useState as use, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  House,
  LayoutGrid,
  Users,
  Laptop,
  MonitorPlay,
  ChartNoAxesColumn,
  Download,
  LogOut,
  ArrowUpRight,
  ArrowRight,
  ChevronRight,
  AudioLines,
  Menu,
  X,
  UserPlus,
  ShieldCheck,
  RefreshCw,
  KeyRound,
  ArrowLeft,
  Clock,
  CheckCircle,
} from "lucide-react";
import { api, login, active, reset, subjects } from "gateway-client";
import "./theme.css";
const pages = {
  Overview: House,
  Applications: LayoutGrid,
  People: Users,
  Devices: Laptop,
  Sessions: MonitorPlay,
  Activity: ChartNoAxesColumn,
  Installation: Download,
};
const title = (x) => x[0].toUpperCase() + x.slice(1);
const when = (x) =>
  new Date(x).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
const ask = (app, op, body = {}) => api("invoke", { app, op, body });
function Brand() {
  return (
    <div className="brand">
      <Layers size={49} />
      <div>
        Remote Gateway<small>BARROS</small>
      </div>
    </div>
  );
}
function Login({ run, error, busy }) {
  const [code, set] = use("");
  const [register, mode] = use(false),
    [step, stage] = use(null),
    [issued, save] = use(null);
  const clear = () => {
    stage(null);
    set("");
  };
  useEffect(() => {
    if (!step && !issued) return;
    const expire = setTimeout(
      () => {
        clear();
        save(null);
      },
      issued ? 300000 : 85000,
    );
    return () => clearTimeout(expire);
  }, [step, issued]);
  const submit = () =>
    run(async () => {
      if (issued) {
        issued.accept();
        save(null);
        return;
      }
      if (step) {
        clear();
        save((await step()) || null);
        return;
      }
      const request = register ? { code } : { accessKey: code };
      set("");
      const next = await login(request);
      stage(() => next);
    });
  return (
    <main className="login">
      <Brand />
      <section>
        <h1>
          {DEMO
            ? "Try the demo"
            : issued
              ? "Save your access key"
              : register
                ? "Enroll this device"
                : "Welcome back"}
        </h1>
        <p>
          {DEMO
            ? "Sandbox · Not the full version. Try your own test documents."
            : issued
              ? "This key appears once. Store it separately from your passkey. You’ll need it before your passkey on future visits."
              : step
                ? "Your key was checked. Continue with your device within 85 seconds."
                : register
                  ? "Enter your one-time invitation before creating a passkey."
                  : "Enter your device’s access key to continue to passkey verification."}
        </p>
        {DEMO ? (
          subjects.map((p) => (
            <button key={p.id} onClick={() => run(() => login(p.id))}>
              {p.name} · {title(p.role)}
            </button>
          ))
        ) : (
          <>
            {issued ? (
              <label>
                New access key
                <input
                  readOnly
                  autoComplete="off"
                  value={issued.key}
                  onFocus={(e) => e.target.select()}
                />
              </label>
            ) : (
              !step && (
                <label>
                  {register ? "One-time invitation" : "Access key"}
                  <input
                    type="password"
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={code}
                    maxLength={100}
                    disabled={busy}
                    onChange={(e) => set(e.target.value.trim())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && code && !busy) submit();
                    }}
                  />
                </label>
              )
            )}
            <button
              className="primary"
              disabled={busy || (!issued && !step && !code)}
              onClick={submit}
            >
              <KeyRound />
              {issued
                ? "I saved my key"
                : step
                  ? register
                    ? "Create passkey"
                    : "Sign in with passkey"
                  : register
                    ? "Check invitation"
                    : "Check access key"}
            </button>
            {!issued && (
              <button
                disabled={busy}
                onClick={() => {
                  if (!step) mode(!register);
                  clear();
                }}
              >
                {step
                  ? "Start over"
                  : register
                    ? "Use an existing access key"
                    : "Enroll this device"}
              </button>
            )}
            {!issued && !register && !step && (
              <small>
                Lost your key? Contact your installation administrator.
              </small>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
function App() {
  const [model, set] = use(),
    [page, pageTo] = use("Overview"),
    [menu, show] = use(false),
    [error, report] = use(""),
    [busy, working] = use(false),
    [code, ticket] = use("");
  const lock = useRef(false),
    epoch = useRef(0);
  function go(k) {
    pageTo(k);
    show(false);
    ticket("");
    report("");
    window.scrollTo(0, 0);
  }
  function end() {
    epoch.current++;
    reset();
    set(null);
    go("Overview");
  }
  async function refresh() {
    const seq = epoch.current;
    const m = await api("view");
    if (seq === epoch.current && active()) set(m);
  }
  async function run(fn) {
    if (lock.current) return;
    lock.current = true;
    working(true);
    report("");
    try {
      await fn();
      if (active()) await refresh();
    } catch (e) {
      if (!active()) end();
      report(
        e.message === "Failed to fetch"
          ? "Connection lost. Reconnect and refresh before trying again."
          : e.message,
      );
    } finally {
      working(false);
      lock.current = false;
    }
  }
  useEffect(() => {
    if (!active()) return;
    if (!model) run(async () => {});
    const poll = async () => {
      try {
        if (!active()) return end();
        if (!lock.current) await refresh();
      } catch {
        if (!active()) end();
        else report("Disconnected. Check the host and private network.");
      }
    };
    const t = setInterval(poll, 12000);
    window.addEventListener("online", poll);
    window.addEventListener("focus", poll);
    return () => {
      clearInterval(t);
      window.removeEventListener("online", poll);
      window.removeEventListener("focus", poll);
    };
  }, [!!model]);
  if (!model) return <Login {...{ run, error, busy }} />;
  const m = model,
    u = m.user,
    admin = u.scopes.includes("manage"),
    audit = u.scopes.includes("audit"),
    nav = admin
      ? Object.keys(pages)
      : ["Workspace", ...(audit ? ["Activity"] : [])];
  const open = m.apps.find((x) => x.name === page);
  const current = nav.includes(page) || open ? page : "Workspace";
  const name = (id) =>
    m.users?.find((x) => x.id === id)?.name || id?.slice(0, 12) || "System";
  const change = (action, target, value) =>
    run(async () => {
      const r = await api("admin", { action, target, value });
      ticket(r.code || "");
    });
  function signOut() {
    run(async () => {
      try {
        await api("logout");
      } finally {
        end();
      }
    });
  }
  const metrics = [
    ["Applications", Layers, m.apps],
    ["People", Users, m.users],
    ["Devices", Laptop, m.devices?.filter((d) => !d.retired)],
    ["Sessions", MonitorPlay, m.sessions],
  ];
  const overview = current === "Overview";
  const sub = {
    ClaimsForge: DEMO
      ? "Sandbox · Document review"
      : "Private workspace · Order review",
    Overview: DEMO
      ? "Sandbox · Not the full version. Try your own test documents."
      : "Monitor applications, access and recent changes.",
    Workspace: "Open an application available to your account.",
    Applications: "Manage access to packages approved on the host.",
    Activity: "Recent access decisions and service changes.",
    People: "Manage individual permissions and enrollment.",
    Sessions: "Active sign-ins on this installation.",
    Devices: "Passkeys enrolled on this installation.",
    Installation: "Manage this installation from the trusted host.",
  };
  return (
    <div className="shell">
      {menu && (
        <button
          className="veil"
          aria-label="Dismiss menu"
          onClick={() => show(false)}
        />
      )}
      <aside className={menu ? "shown" : ""}>
        <Brand />
        <nav>
          {nav.map((k) => {
            const Icon = pages[k] || LayoutGrid;
            return (
              <button
                key={k}
                aria-current={current === k ? "page" : undefined}
                onClick={() => go(k)}
              >
                <Icon />
                {k}
              </button>
            );
          })}
        </nav>
        <div className="identity">
          <b>
            {u.name
              .split(" ")
              .map((s) => s[0])
              .slice(0, 2)}
          </b>
          <div>
            {u.name}
            <small>{title(u.role)}</small>
          </div>
        </div>
      </aside>
      <main>
        <header>
          <button
            className="hamb"
            aria-label="Menu"
            onClick={() => show(!menu)}
          >
            <Menu />
          </button>
          <button className="crumb" onClick={() => go("Workspace")}>
            Workspace
          </button>
          <span>/</span>
          <span>{current}</span>
          <div className="spacer" />
          <input type="checkbox" role="switch" class="sf-mode" title="Toggle color theme" aria-label="Alternate color theme" />
          {DEMO ? (
            <select
              aria-label="Demo role"
              disabled={busy}
              value={u.id}
              onChange={(e) => {
                const id = e.target.value;
                run(async () => {
                  epoch.current++;
                  await login(id);
                  go(id === subjects[0].id ? "Overview" : "Workspace");
                });
              }}
            >
              {subjects.map((x) => (
                <option value={x.id} key={x.id}>
                  {title(x.role)}
                </option>
              ))}
            </select>
          ) : (
            <span>{title(u.role)}</span>
          )}
          <button aria-label="Log out" className="logout" onClick={signOut}>
            <LogOut />
            <span>Log out</span>
          </button>
        </header>
        {DEMO && !overview && (
          <div className="flag">
            Sandbox · Not the full version · Reload to reset
          </div>
        )}
        <div className="hero">
          <div>
            <h1>{current}</h1>
            <p>{sub[current]}</p>
          </div>
          {admin && current !== "Workspace" && !open && (
            <button
              className="primary"
              onClick={() => go(DEMO && overview ? "ClaimsForge" : "Workspace")}
            >
              {DEMO && overview ? "Open sandbox" : "Open workspace"}{" "}
              <ArrowUpRight />
            </button>
          )}
          {(open || (current === "Workspace" && admin)) && (
            <button
              className="plain"
              onClick={() => go(open ? "Workspace" : "Overview")}
            >
              <ArrowLeft />
              {open ? "Workspace" : "Overview"}
            </button>
          )}
        </div>
        {DEMO && <WorkspaceLink />}
        {error && (
          <div role="alert">
            {error}
            <button onClick={() => report("")}>Dismiss</button>
          </div>
        )}
        {code && (
          <div className="ticket">
            {!DEMO && "One-time invitation · Valid for 10 minutes "}
            <code>{code}</code>
            <button onClick={() => ticket("")}>Dismiss</button>
          </div>
        )}
        {overview && admin && (
          <div className="metrics panel">
            {metrics.map(([k, Icon, rows]) => (
              <button key={k} onClick={() => go(k)}>
                <Icon />
                <div>
                  {k}
                  <strong>{rows?.length || 0}</strong>
                </div>
              </button>
            ))}
          </div>
        )}
        {overview && (
          <div className="heading">
            <h2>Applications</h2>
            <button onClick={() => go("Applications")}>
              View all <ArrowRight />
            </button>
          </div>
        )}
        {["Overview", "Applications", "Workspace"].includes(current) && (
          <div className="panel">
            {m.apps
              .filter(
                (a) => current !== "Workspace" || (a.enabled && a.ops.length),
              )
              .map((a) => (
                <div className="entry" key={a.id}>
                  <button
                    className="app"
                    onClick={() => go(a.name)}
                    disabled={a.status !== "Available" || !a.ops.length}
                  >
                    <span className={"icon " + a.id}>
                      {a.id === "voiceforge" ? <AudioLines /> : <Layers />}
                    </span>
                    <div>
                      <b>{a.name}</b>
                      <small>v{a.version}</small>
                    </div>
                    <span className="status">
                      <i className={a.status === "Available" ? "green" : ""} />
                      {a.status}
                    </span>
                    <ChevronRight />
                  </button>
                  {current === "Applications" && admin && (
                    <div className="controls">
                      {a.enabled && (
                        <button
                          onClick={() =>
                            change(
                              a.status === "Maintenance" ||
                                a.status === "Unavailable"
                                ? "start"
                                : "stop",
                              a.id,
                            )
                          }
                        >
                          {a.status === "Maintenance" ||
                          a.status === "Unavailable"
                            ? "Start"
                            : "Stop"}
                        </button>
                      )}
                      <button
                        onClick={() =>
                          change(a.enabled ? "disable" : "enable", a.id)
                        }
                      >
                        {a.enabled ? "Disable" : "Enable"}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            {(!m.apps.length ||
              (current === "Workspace" &&
                !m.apps.some((x) => x.enabled && x.ops.length))) && (
              <p>No applications assigned.</p>
            )}
          </div>
        )}
        {open &&
          (open.status === "Available" ? (
            !DEMO && open.id === "lex4i" ? (
              <Extension key={open.id + u.id} api={api} open={open} />
            ) : DEMO && open.id === "claimsforge" ? (
              <Documents
                sandbox
                key={u.id}
                app={open}
                api={api}
                refreshApp={refresh}
              />
            ) : (
              <Workspace key={open.id + u.id} {...{ open, run, busy }} />
            )
          ) : (
            <p>{open.status}</p>
          ))}
        {overview && <h2>Recent activity</h2>}
        {(overview || current === "Activity") && audit && (
          <div className="panel">
            {m.events.slice(0, overview ? 3 : 100).map((x, i) => {
              const Icon = x.action.includes("Person")
                ? UserPlus
                : x.action.includes("Device")
                  ? Laptop
                  : MonitorPlay;
              return (
                <div className="event" key={i}>
                  <Icon />
                  <div>
                    <b>{title(x.action)}</b>
                    <small>
                      {name(x.actor)} · {name(x.target)}{" "}
                      {x.result === "accepted" ? "" : x.result}
                    </small>
                  </div>
                  <time>{when(x.at)}</time>
                </div>
              );
            })}
          </div>
        )}
        {admin && current === "People" && <People {...{ m, change }} />}
        {admin && ["Devices", "Sessions"].includes(current) && (
          <div className="panel">
            {m[current.toLowerCase()].map((d) => (
              <div className="entry" key={d.id}>
                <div>
                  <b>{name(d.user)}</b>
                  <small>
                    {d.id.slice(0, 8)} ·{" "}
                    {d.retired
                      ? "Retired"
                      : (d.created ? "Added " : "Expires ") +
                        when(d.created || d.until)}
                  </small>
                </div>
                {!d.retired && (
                  <button
                    disabled={
                      d.created &&
                      m.users.find((x) => x.id === d.user)?.role === "owner"
                    }
                    onClick={() => change(d.created ? "retire" : "end", d.id)}
                  >
                    {d.created ? "Retire" : "End session"}
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
        {admin && current === "Installation" && (
          <section>
            <h2>Remote Gateway v{m.version}</h2>
            <p>
              {m.installation} · {m.provider}
            </p>
            {DEMO && (
              <p>
                <a
                  href="https://github.com/Apotheosys1982/barros-remote-gateway"
                  target="_blank"
                  rel="noreferrer"
                >
                  View the source and verification report on GitHub ↗
                </a>
              </p>
            )}
            <h3>Updates and recovery</h3>
            <p>
              Use the host console to verify packages, take a snapshot or
              restore a previous release. Owner recovery requires local access.
            </p>
            <p>
              Applications have separate storage. Restarting a service keeps
              committed records.
            </p>
            <button onClick={() => go("Applications")}>
              Manage services <ArrowRight />
            </button>
          </section>
        )}
      </main>
    </div>
  );
}
function People({ m, change }) {
  const [form, edit] = use(null);
  const controls = Object.entries(m.roles).filter(
    ([k]) =>
      k !== "owner" &&
      (m.user.role === "owner" || DEMO || k !== "administrator"),
  );
  return (
    <>
      <button
        className="plain"
        onClick={() =>
          edit({
            name: "",
            role: "reviewer",
            scopes: m.roles.reviewer,
            records: "all",
          })
        }
      >
        <UserPlus />
        Add person
      </button>
      {form && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const { id, name, role, scopes, records } = form;
            change(id ? "update" : "create", id, {
              name,
              role,
              scopes,
              records:
                records === "all"
                  ? "all"
                  : records
                      .split(",")
                      .map((v) => v.trim())
                      .filter(Boolean),
            });
            edit(null);
          }}
        >
          <label>
            Name
            <input
              required
              maxLength={56}
              value={form.name}
              onChange={(e) => edit({ ...form, name: e.target.value })}
            />
          </label>
          <label>
            Role
            <select
              value={form.role}
              onChange={(e) =>
                edit({
                  ...form,
                  role: e.target.value,
                  scopes: m.roles[e.target.value],
                })
              }
            >
              {controls.map(([k]) => (
                <option key={k} value={k}>
                  {title(k)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Record IDs (comma separated or all)
            <input
              value={form.records}
              onChange={(e) => edit({ ...form, records: e.target.value })}
              required
            />
          </label>
          <div className="controls">
            {[
              ...new Set(
                controls
                  .flatMap((x) => x[1])
                  .filter(
                    (scope) =>
                      scope !== "manage" || form.role === "administrator",
                  ),
              ),
            ].map((scope) => (
              <label key={scope}>
                <input
                  type="checkbox"
                  checked={form.scopes.includes(scope)}
                  onChange={(e) =>
                    edit({
                      ...form,
                      scopes: e.target.checked
                        ? [...form.scopes, scope]
                        : form.scopes.filter((s) => s !== scope),
                    })
                  }
                />
                {scope}
              </label>
            ))}
          </div>
          <button className="primary">Save permissions</button>
          <button type="button" onClick={() => edit(null)}>
            Cancel
          </button>
        </form>
      )}
      <div className="panel">
        {m.users.map((p) => (
          <div key={p.id} className="entry">
            <div>
              <b>{p.name}</b>
              <small>
                {title(p.role)} · {p.status}
              </small>
            </div>
            {p.role !== "owner" && p.id !== m.user.id && (
              <div className="controls">
                <button
                  onClick={() =>
                    edit({
                      ...p,
                      records:
                        p.records === "all" ? "all" : p.records.join(","),
                    })
                  }
                >
                  Edit
                </button>
                {p.status === "enabled" && (
                  <button onClick={() => change("invite", p.id)}>Invite</button>
                )}
                <button
                  onClick={() =>
                    change(p.status === "enabled" ? "suspend" : "restore", p.id)
                  }
                >
                  {p.status === "enabled" ? "Suspend" : "Restore"}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
function Workspace({ open: a, run, busy }) {
  const [result, set] = use(),
    [selected, choose] = use(""),
    [answer, reply] = use(""),
    [prompt, type] = use(""),
    [evidence, show] = use(),
    [stale, flag] = use(false),
    [tab, mode] = use(
      a.ops.includes("orders")
        ? "orders"
        : a.ops.includes("cases")
          ? "cases"
          : "projects",
    );
  const call = (op, body) => ask(a.id, op, body);
  const refresh = async (id = selected) => {
    try {
      const v = await call(tab);
      const evidence =
        tab === "orders" && id ? await call("evidence", { record: id }) : null;
      set(v);
      flag(false);
      show(evidence);
    } catch (e) {
      flag(true);
      throw e;
    }
  };
  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const next = await call(tab);
        if (alive) {
          set(next);
          if (
            evidence &&
            evidence.revision !==
              next.items.find((x) => x.id === evidence.record)?.revision
          )
            flag(true);
        }
      } catch {
        if (alive) flag(true);
      }
    };
    if (tab === "documents") return;
    if (!result) tick();
    const timer = setInterval(tick, 5000);
    window.addEventListener("online", tick);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("online", tick);
    };
  }, [tab, evidence, result?.revision]);
  const action = (op, revision, snapshot) =>
    run(async () => {
      await call(op, {
        record: selected,
        revision,
        operation: crypto.randomUUID(),
        snapshot,
      });
      await refresh();
    });
  const ev = evidence;
  return (
    <section>
      <div className="controls">
        {a.ops
          .filter((o) => ["cases", "orders", "documents"].includes(o))
          .map((k) => (
            <button
              className={tab === k ? "primary" : ""}
              key={k}
              onClick={() => {
                set(null);
                choose("");
                show(null);
                mode(k);
              }}
            >
              {title(k)}
            </button>
          ))}
        {tab !== "documents" && (
          <button onClick={() => run(() => refresh())}>
            <RefreshCw /> Refresh
          </button>
        )}
      </div>
      {stale && (
        <p role="alert">
          This view may be out of date. Reconnect and refresh before continuing.
        </p>
      )}
      {tab === "projects" && (
        <>
          <h2>Project review</h2>
          <p>{result?.scope}</p>
          {a.ops.includes("ask") && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                run(async () =>
                  reply((await call("ask", { text: prompt })).text),
                );
              }}
            >
              <label>
                Ask about VoiceForge
                <input
                  value={prompt}
                  onChange={(e) => type(e.target.value)}
                  required
                  maxLength={400}
                  placeholder="What are the dependencies?"
                />
              </label>
              <button className="primary" disabled={busy}>
                Ask VoiceForge
              </button>
              <p>{answer}</p>
            </form>
          )}
        </>
      )}
      {tab === "documents" && <Documents app={a} api={api} />}
      {tab !== "documents" && tab !== "projects" && result && (
        <>
          <p>Synthetic records only. No live transaction will be sent.</p>
          <label>
            {tab === "orders" ? "Purchase order" : "Claim"}
            <select
              value={selected}
              onChange={(e) => {
                const id = e.target.value;
                choose(id);
                show(null);
                run(() => refresh(id));
              }}
              disabled={busy}
            >
              <option value="">Choose a record</option>
              {result.items.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.id} · {x.label || x.status}
                </option>
              ))}
            </select>
          </label>
          {tab === "cases" &&
            result.items
              .filter((x) => x.id === selected)
              .map((x) => (
                <div key={x.id}>
                  <p>{x.detail}</p>
                  <p>
                    {x.status} · Revision {x.revision}
                  </p>
                  {a.ops.includes("advance") &&
                    !["CLOSED", "EXCEPTION"].includes(x.status) && (
                      <button
                        className="primary"
                        disabled={busy || stale}
                        onClick={() =>
                          action(
                            x.status === "APPROVAL_PENDING"
                              ? "decide"
                              : "advance",
                            x.revision,
                          )
                        }
                      >
                        {x.status === "APPROVAL_PENDING"
                          ? "Approve replacement"
                          : "Next step"}
                      </button>
                    )}
                </div>
              ))}
          {ev && ev.record === selected && (
            <>
              <h2>{ev.record}</h2>
              <p>
                {ev.authority} · {ev.provenance.join(" · ")} · Revision{" "}
                {ev.revision}
              </p>
              {ev.entry && (
                <div className="panel">
                  {Object.keys(ev.entry).map((k) => (
                    <div className="entry" key={k}>
                      <b>{k === "unitCents" ? "Price (cents)" : title(k)}</b>
                      <span>
                        Source {ev.source?.[k] ?? "—"} · Entry {ev.entry[k]}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              <p>
                {ev.issues?.join(" ")}{" "}
                {ev.receipt &&
                  "Last decision · " +
                    ev.receipt.result +
                    " by " +
                    ev.receipt.actor +
                    " " +
                    (ev.receipt.order || "")}
              </p>
              <div className="controls">
                {[
                  ["inspect", "Check order", true],
                  ["correct", "Use verified values", ev.correctable],
                  ["approve", "Approve simulated order", ev.eligible],
                  ["escalate", "Route for review", !ev.eligible && ev.snapshot],
                ].map(([op, label, visible]) =>
                  visible &&
                  a.ops.includes(op) &&
                  (op === "inspect" ||
                    !["submitted", "escalated"].includes(
                      ev.receipt?.result,
                    )) ? (
                    <button
                      className="primary"
                      key={op}
                      disabled={busy || stale}
                      onClick={() =>
                        action(
                          op,
                          ev.revision,
                          op === "inspect" ? undefined : ev.snapshot,
                        )
                      }
                    >
                      {label}
                    </button>
                  ) : null,
                )}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
