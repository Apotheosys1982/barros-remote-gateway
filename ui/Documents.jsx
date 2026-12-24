import React, { useState, useRef, useEffect } from "react";
import {
  FileUp,
  FileText,
  Plus,
  RotateCcw,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  X,
} from "lucide-react";
import {
  parse,
  batch,
  label,
  fields,
  entered,
  template,
  difference,
} from "../shared/orders.js";
import "./documents.css";
const money = (v) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    v / 100,
  );
const fmt = (k, v) => (k === "unitPrice" ? money(v) : v);
function draft(text = "") {
  const grab = (pattern) => text.match(pattern)?.[1].trim() || "";
  const values = {
    order: grab(
      /^(?:order(?: id| number| no\.?)?|po(?: number| no\.?)?|purchase order)\s*[:#-]\s*([^\n]+)/im,
    ),
    customer: grab(/^(?:customer|buyer|sold to|bill to)\s*[:#-]\s*([^\n]+)/im),
    sku: grab(/^(?:sku|product code|item(?: number)?)\s*[:#-]\s*([^\n]+)/im),
    quantity: grab(/^(?:quantity|qty)\s*[:#-]\s*(\d+)\s*$/im),
    unitPrice: grab(
      /^(?:unit price|price|unit cost)\s*[:#-]\s*\$?\s*(\d+(?:\.\d{1,2})?)\s*$/im,
    ),
  };
  for (const k of fields) values[entered(k)] = values[k];
  return values;
}
const reasons = {
  Pending: "Check the source against the proposed entry.",
  Ready: "The entry matches the reviewed source. Approval is a separate step.",
  Mismatch: "Resolve the highlighted differences before approval.",
  Duplicate:
    "An order with this customer and order ID already exists. Approval is blocked.",
  "In review": "Held for review. No order was submitted.",
  Approved: "Approved locally. Nothing was sent to an ERP.",
};
const steps = {
  check: "Check order",
  correct: "Use verified values",
  approve: "Approve simulated order",
  route: "Route for review",
};
export default function Documents({ app, api, refreshApp }) {
  const [store, set] = useState({ items: [], revision: 0 }),
    [id, select] = useState(""),
    [pages, display] = useState([]),
    [n, page] = useState(0),
    [rows, edit] = useState([]),
    [error, fail] = useState(""),
    [progress, report] = useState(""),
    [busy, lock] = useState(false),
    [confirm, mark] = useState(false),
    [zoom, enlarge] = useState(false);
  const controller = useRef(),
    input = useRef(),
    alive = useRef(true);
  const current = store.items.find((r) => r.id === id) || store.items[0],
    can = (op) => app.ops.includes(op),
    writer = can("import");
  const request = (op, body = {}) => api("invoke", { app: app.id, op, body });
  async function sync() {
    const data = await request("documents");
    if (alive.current)
      set((prev) => (prev.revision > data.revision ? prev : data));
  }
  useEffect(() => {
    alive.current = true;
    const check = () => sync().catch((e) => fail(e.message));
    check();
    const t = DEMO ? null : setInterval(check, 6000);
    window.addEventListener("online", check);
    return () => {
      alive.current = false;
      clearInterval(t);
      window.removeEventListener("online", check);
      controller.current?.abort();
    };
  }, []);
  function clear() {
    controller.current?.abort();
    display([]);
    page(0);
    edit([]);
    mark(false);
    fail("");
    report("");
    enlarge(false);
  }
  async function load(files) {
    if (!files.length || busy || progress) return;
    clear();
    const ctl = (controller.current = new AbortController());
    try {
      if (files.length > 10)
        throw Error(
          "Choose up to 10 structured files or a single PDF or image.",
        );
      if (files.length === 1 && /\.(pdf|png|jpe?g)$/i.test(files[0].name)) {
        report("Starting document reader…");
        const { scan } = await import("./read-document.js");
        const result = await scan(
          files[0],
          (msg) => {
            if (!ctl.signal.aborted) report(msg);
          },
          ctl.signal,
        );
        if (ctl.signal.aborted) return;
        display(result);
        edit([draft(result.map((p) => p.text).join("\n"))]);
      } else {
        report("Reading your records…");
        const parsed = [];
        for (const file of files) {
          if (!/\.(csv|json)$/i.test(file.name) || file.size > 65536)
            throw Error(
              "Use one PDF or image, or CSV and JSON files up to 64 KB each.",
            );
          parsed.push(...parse(await file.text()));
        }
        batch(parsed);
        if (!ctl.signal.aborted) edit(parsed);
      }
    } catch (e) {
      if (!ctl.signal.aborted) fail(e.message);
    } finally {
      if (!ctl.signal.aborted) report("");
    }
  }
  async function commit(action) {
    if (busy) return;
    lock(true);
    fail("");
    try {
      const body = { operation: crypto.randomUUID(), revision: store.revision };
      if (!action) {
        batch(
          rows,
          store.items.filter((r) => !r.sample),
          false,
          DEMO,
        );
        body.rows = rows;
        body.reviewed = confirm;
      } else Object.assign(body, { action, id: current.id });
      const value = await request(action ? "review" : "import", body);
      clear();
      select(value.id);
      await sync();
      await refreshApp?.();
    } catch (e) {
      fail(e.message);
      await sync().catch(() => {});
    } finally {
      lock(false);
    }
  }
  const update = (i, k, v) => {
    mark(false);
    edit(rows.map((r, j) => (i === j ? { ...r, [k]: v } : r)));
  };
  const r = current;
  return (
    <div className="documents">
      <div className="intake panel">
        <div className="line">
          <h2>{DEMO ? "Document sandbox" : "Document intake"}</h2>
          {DEMO ? (
            <button onClick={() => location.reload()}>
              <RotateCcw />
              Reset sandbox
            </button>
          ) : (
            <button onClick={() => sync().catch((e) => fail(e.message))}>
              <RefreshCw />
              Refresh records
            </button>
          )}
        </div>
        <p>
          {DEMO
            ? "This is a sandbox, not the full version. Try your own redacted test documents. Files and orders stay in this tab. Reset or reload to clear them. No live submission or private connection."
            : "Files and OCR text stay on this device. Reviewed fields you add will be shared with authorized users on your organization’s host. ERP submission is simulated."}
        </p>
        {writer && !rows.length && !progress && (
          <>
            <button
              className="drop"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                load([...e.dataTransfer.files]);
              }}
              onClick={() => input.current.click()}
            >
              <FileUp />
              <span>
                Choose a file or drop it here
                <small>
                  PDF, JPG or PNG · English OCR · 20 pages, 15 MB max
                </small>
                <small>
                  CSV or JSON · 64 KB per file · 10 orders per{" "}
                  {DEMO ? "set" : "import"}
                </small>
              </span>
            </button>
            <input
              hidden
              type="file"
              aria-label="Choose documents"
              ref={input}
              accept=".pdf,.jpg,.jpeg,.png,.csv,.json"
              multiple
              onChange={(e) => {
                load([...e.target.files]);
                e.target.value = "";
              }}
            />
            <div className="tools">
              <button
                onClick={() => {
                  clear();
                  edit([draft()]);
                }}
              >
                <Plus />
                Enter an order
              </button>
              <a href="/assets/example.pdf" download="practice-order.pdf">
                <FileText />
                Sample scan
              </a>
              <a
                download="orders.csv"
                href={
                  "data:text/csv;charset=utf-8," + encodeURIComponent(template)
                }
              >
                CSV template
              </a>
            </div>
            <details>
              <summary>Supported fields</summary>
              <p>
                Use one product per order. The reader scans every page and
                suggests fields from labels like “Order ID”, “Customer”, “SKU”,
                “Quantity” and “Unit price”. Review every value. Add another row
                for a separate order. For JSON use the CSV keys in an object or
                array. Optional entry fields are entryCustomer, entrySku,
                entryQuantity and entryUnitPrice. Prices are in US dollars.
              </p>
            </details>
          </>
        )}
        {!writer && (
          <p>Read-only access. You can inspect records and their decisions.</p>
        )}
        {progress && (
          <div className="line">
            <strong role="status">{progress}</strong>
            <button onClick={clear}>Cancel</button>
          </div>
        )}
        {!!rows.length && (
          <>
            <div className="line">
              <h3>Review before adding</h3>
              <button onClick={clear}>
                <X />
                Discard
              </button>
            </div>
            {pages.length > 0 && (
              <>
                <div className="line">
                  <button
                    aria-label="Previous page"
                    disabled={!n}
                    onClick={() => page(n - 1)}
                  >
                    <ChevronLeft />
                  </button>
                  <strong>
                    Page {n + 1} of {pages.length} · OCR {pages[n].confidence}%
                  </strong>
                  <button
                    aria-label="Next page"
                    disabled={n >= pages.length - 1}
                    onClick={() => page(n + 1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
                <div className="proof">
                  <button
                    className={zoom ? "enlarged" : ""}
                    aria-label="Toggle page zoom"
                    onClick={() => enlarge(!zoom)}
                  >
                    <img src={pages[n].url} alt={"Source page " + (n + 1)} />
                  </button>
                  <pre>
                    {pages[n].text ||
                      "No readable text on this page. Enter the values manually."}
                  </pre>
                </div>
                <p>
                  Confidence is an estimate. Check the document itself. Correct
                  the source column and keep the proposed entry for comparison.
                </p>
              </>
            )}
            {rows.map((row, i) => (
              <div className="sheet" key={i}>
                <label>
                  Order ID
                  <input
                    value={row.order ?? ""}
                    maxLength={60}
                    onChange={(e) => update(i, "order", e.target.value)}
                  />
                </label>
                <div className="pair">
                  <strong>Source</strong>
                  <strong>Proposed entry</strong>
                </div>
                {fields.map((k) => (
                  <div className="pair" key={k}>
                    {[k, entered(k)].map((key) => (
                      <label key={key}>
                        {label[k]}
                        <input
                          aria-label={
                            (key === k ? "Source " : "Entry ") + label[k]
                          }
                          inputMode={
                            k === "quantity"
                              ? "numeric"
                              : k === "unitPrice"
                                ? "decimal"
                                : "text"
                          }
                          value={row[key] ?? ""}
                          placeholder={
                            key === k ? "Required" : "Same as source"
                          }
                          maxLength={60}
                          onChange={(e) => update(i, key, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                ))}
                {rows.length > 1 && (
                  <button
                    onClick={() => {
                      mark(false);
                      edit(rows.filter((_, j) => i !== j));
                    }}
                  >
                    Remove this order
                  </button>
                )}
              </div>
            ))}
            {rows.length < 10 && (
              <button
                onClick={() => {
                  mark(false);
                  edit([...rows, draft(pages[n]?.text)]);
                }}
              >
                <Plus />
                Add another order
              </button>
            )}
            <label className="confirm">
              <input
                type="checkbox"
                checked={confirm}
                onChange={(e) => mark(e.target.checked)}
              />
              I checked the source fields against my document.
            </label>
            <button
              className="primary"
              disabled={!confirm || busy}
              onClick={() => commit()}
            >
              {DEMO ? "Add to sandbox" : "Share reviewed fields"} <ArrowRight />
            </button>
            {store.items[0]?.sample && (
              <small>Your first import replaces the examples.</small>
            )}
          </>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
      {r && !rows.length && !progress && (
        <section>
          <label>
            {r.sample ? "Example orders" : "Reviewed documents"} ·{" "}
            {store.items.length}
            <select
              value={r.id}
              onChange={(e) => {
                select(e.target.value);
                fail("");
              }}
            >
              {store.items.map((x) => (
                <option value={x.id} key={x.id}>
                  {x.order} · {x.source.customer} · {x.state}
                </option>
              ))}
            </select>
          </label>
          <div className="line">
            <h2>{r.order}</h2>
            <strong>{r.state}</strong>
          </div>
          <p>
            {reasons[r.state]}{" "}
            {r.duplicate &&
              r.state === "Duplicate" &&
              "See " + r.duplicate + "."}
          </p>
          <div className="compare">
            <div>
              <strong>Field</strong>
              <strong>Source</strong>
              <strong>Entry</strong>
            </div>
            {fields.map((k) => (
              <div key={k} className={difference(r).includes(k) ? "diff" : ""}>
                <span>{label[k]}</span>
                <span>{fmt(k, r.source[k])}</span>
                <span>{fmt(k, r.entry[k])}</span>
              </div>
            ))}
            <div>
              <strong>Total</strong>
              {[r.source, r.entry].map((a, i) => (
                <strong key={i}>{money(a.quantity * a.unitPrice)}</strong>
              ))}
            </div>
          </div>
          <div className="tools">
            {(
              {
                Pending: ["check"],
                Mismatch: ["correct", "route"],
                Duplicate: ["route"],
                Ready: ["approve"],
              }[r.state] || []
            ).map(
              (k) =>
                can(k === "approve" ? "approve" : "inspect") && (
                  <button
                    className={k === "route" ? "" : "primary"}
                    key={k}
                    disabled={busy}
                    onClick={() => commit(k)}
                  >
                    {steps[k]}
                  </button>
                ),
            )}
          </div>
          {r.history.length > 0 && (
            <>
              <h3>Decision history</h3>
              {r.history.map((h, i) => (
                <p key={i}>
                  {h.result} by {h.actor} ·{" "}
                  {new Date(h.at).toLocaleTimeString()}{" "}
                  {h.action === "correct" &&
                    h.delta
                      .map(
                        (k) =>
                          label[k] +
                          " " +
                          fmt(k, r.original[k]) +
                          " → " +
                          fmt(k, r.source[k]),
                      )
                      .join(", ")}
                </p>
              ))}
            </>
          )}
        </section>
      )}
    </div>
  );
}
