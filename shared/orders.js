import Papa from "papaparse";

export const fields = ["customer", "sku", "quantity", "unitPrice"];
export const label = {
  order: "Order ID",
  customer: "Customer",
  sku: "Product code",
  quantity: "Quantity",
  unitPrice: "Unit price",
};
export const entered = (k) => "entry" + k[0].toUpperCase() + k.slice(1);
const required = ["order", ...fields],
  columns = [...required, ...fields.map(entered)];
export const template =
  "order,customer,sku,quantity,unitPrice,entryQuantity,entryUnitPrice\nPO-104,Aster Supply,AX-12,24,12.50,240,12.50\nPO-105,North Mill,XP-3,7,18.00,7,18.00\n";
const allowed = (ok, msg) => {
  if (!ok) throw Error(msg);
};
export function parse(text) {
  allowed(
    typeof text === "string" && new TextEncoder().encode(text).length <= 65536,
    "Use a file of 64 KB or less.",
  );
  text = text.trim();
  if (/^[\[{]/.test(text)) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw Error("Invalid JSON. Use one order or an array of orders.");
    }
    return Array.isArray(data) ? data : [data];
  }
  const { data, errors } = Papa.parse(text, {
    delimiter: ",",
    skipEmptyLines: "greedy",
    preview: 13,
  });
  allowed(
    !errors.length && data.length >= 2,
    "Check your CSV header, quotation marks and rows.",
  );
  const keys = data.shift().map((k) => k.trim());
  allowed(
    new Set(keys).size === keys.length &&
      keys.every((k) => columns.includes(k)) &&
      required.every((k) => keys.includes(k)),
    "Use the CSV template headers without duplicates.",
  );
  return data.map((line, i) => {
    allowed(
      line.length === keys.length,
      "Check the number of fields on row " + (i + 2) + ".",
    );
    return Object.fromEntries(keys.map((k, n) => [k, line[n]]));
  });
}
function normalize(key, v, index) {
  const fail =
    "Order " + index + " needs a valid " + label[key].toLowerCase() + ".";
  allowed(typeof v === "string" || typeof v === "number", fail);
  const t = String(v).trim();
  if (key === "quantity") {
    allowed(/^[1-9]\d{0,5}$/.test(t), fail);
    return Number(t);
  }
  if (key === "unitPrice") {
    allowed(/^\d{1,6}(\.\d{1,2})?$/.test(t), fail);
    const [d, c = ""] = t.split(".");
    return Number(d) * 100 + Number(c.padEnd(2, "0"));
  }
  allowed(
    t.length > 0 &&
      t.length <= 60 &&
      !/[\u0000-\u001f\u007f<>\u202a-\u202e\u2066-\u2069]/u.test(t),
    fail,
  );
  return t;
}
const canonical = (t) => t.normalize("NFKC").toUpperCase().replace(/\s+/g, " ");
export const difference = (r) =>
  fields.filter((k) => r.source[k] !== r.entry[k]);
export function batch(rows, prior = [], sample = false, sandbox = true) {
  allowed(
    rows.length > 0 &&
      rows.length <= 10 &&
      (!sandbox || rows.length + prior.length <= 10),
    "Keep between 1 and 10 orders in your set. Reset the sandbox or import fewer rows.",
  );
  const result = [...prior];
  for (const [i, row] of rows.entries()) {
    allowed(
      row &&
        typeof row === "object" &&
        !Array.isArray(row) &&
        Object.keys(row).every((k) => columns.includes(k)),
      "Use only the fields in the order template.",
    );
    const order = normalize("order", row.order, i + 1),
      source = {},
      entry = {};
    for (const k of fields) {
      source[k] = normalize(k, row[k], i + 1);
      const v = row[entered(k)];
      entry[k] =
        v === undefined || v === "" ? source[k] : normalize(k, v, i + 1);
    }
    const duplicate = result.find(
      (r) =>
        canonical(r.order) === canonical(order) &&
        canonical(r.source.customer) === canonical(source.customer),
    );
    const id = sample
      ? order
      : "DOC-" + String(result.length + 1).padStart(2, "0");
    result.push({
      id,
      order,
      source,
      entry,
      original: { ...entry },
      sample,
      duplicate: duplicate?.id,
      state: "Pending",
      history: [],
    });
  }
  return result;
}
export const samples = () =>
  batch(
    [
      {
        order: "MAIL-02",
        customer: "North Mill",
        sku: "PX-14",
        quantity: 10,
        unitPrice: 25,
        entryQuantity: 100,
      },
      {
        order: "PO-381",
        customer: "Aster Supply",
        sku: "BT-8",
        quantity: 5,
        unitPrice: 18.75,
      },
      {
        order: "PO-427",
        customer: "Mesa Works",
        sku: "XM-4",
        quantity: 40,
        unitPrice: 8.5,
        entryUnitPrice: 85,
        entrySku: "MX-4",
      },
    ],
    [],
    true,
  );
export function decide(r, action, actor) {
  const delta = difference(r);
  const next = {
    Pending: {
      check: r.duplicate ? "Duplicate" : delta.length ? "Mismatch" : "Ready",
    },
    Mismatch: { correct: "Ready", route: "In review" },
    Duplicate: { route: "In review" },
    Ready: { approve: "Approved" },
  }[r.state]?.[action];
  allowed(next, "This step requires another review.");
  const receipt = {
    action,
    actor,
    delta,
    result: next,
    at: new Date().toISOString(),
  };
  return {
    ...r,
    state: next,
    entry: action === "correct" ? { ...r.source } : r.entry,
    history: [...r.history, receipt],
  };
}
