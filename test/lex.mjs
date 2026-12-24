import assert from "node:assert/strict";
export async function qualifyLegal({ owner, user, admin, reader }) {
  const invoke = (c, op, body = {}, status = 200) =>
    c.invoke(op, body, status, "lex4i");
  const matter = "training";
  await invoke(owner, "create", { matter, title: "Example review" });
  await invoke(owner, "create", { matter: "restricted", title: "Private" });
  const a = await user("legal", [matter]);
  const b = await user("legal", [matter]);
  const read = (c) => invoke(c, "read", { matter });
  assert.deepEqual(await invoke(a, "matters"), [
    { id: matter, title: "Example review" },
  ]);
  await invoke(a, "read", { matter: "restricted" }, 403);
  await invoke(reader, "read", { matter }, 403);
  const nonce = crypto.randomUUID(),
    text = "Source " + nonce;
  const input = {
    app: "lex4i",
    op: "ingest",
    body: {
      matter,
      operation: crypto.randomUUID(),
      original: Buffer.from(text).toString("base64"),
      name: "source.txt",
      pages: [text],
    },
  };
  await reader.req("intake", input, 403);
  const first = await a.req("intake", input);
  assert.deepEqual(await a.req("intake", input), first);
  assert.equal(first.actor, a.id);
  assert.deepEqual(await read(a), await read(b));
  for (const [client, draft] of [
    [a, "private A"],
    [b, "private B"],
  ]) {
    const p = client.page;
    await p.getByText("Lex 4i", { exact: true }).first().click();
    await p.getByLabel("Open matter").selectOption(matter);
    await p.getByText("source.txt · r1", { exact: true }).click();
    await p.getByLabel("Review note").fill(draft);
    await p.getByLabel("Exact quote").fill(nonce);
    await p.getByText("Check source", { exact: true }).click();
    await p.getByText(/Transcription match/).waitFor();
  }
  if (process.env.LEX_SCAN) {
    const page = b.page;
    await page.locator("input[type=file]").setInputFiles(process.env.LEX_SCAN);
    await page
      .getByText("Evidence stored.", { exact: false })
      .waitFor({ timeout: 75000 });
    const uploaded = (await read(a)).find((x) => x.name.endsWith(".pdf"));
    const source = await invoke(a, "investigate", { matter, id: uploaded.id });
    assert.ok(source.text.includes(process.env.LEX_EXPECT));
    console.log("PASS independent private re-upload with browser OCR");
  }
  assert.equal(
    await a.page.getByLabel("Review note").inputValue(),
    "private A",
  );
  const body = { matter, id: first.id, revision: 1 };
  const results = await Promise.allSettled(
    [a, b].map((c) =>
      invoke(c, "revise", {
        ...body,
        note: c.id,
        operation: crypto.randomUUID(),
      }),
    ),
  );
  assert.equal(results.filter((x) => x.status === "fulfilled").length, 1);
  await invoke(
    a,
    "revise",
    { ...body, note: "stale", operation: crypto.randomUUID() },
    409,
  );
  await b.sign();
  const current = await invoke(b, "investigate", body);
  assert.equal(current.revision, 2);
  assert.equal(current.by, current.note);
  await admin("update", a.id, {
    role: "reviewer",
    name: "retired access",
    scopes: [],
    records: [],
  });
  await invoke(a, "read", { matter }, 401);
  await invoke(b, "original", body, 403);
  console.log(
    "PASS Lex 4i authenticated upload, separate notes, two active identities, record conflict, quote coordinator, reconnection, restrictions and withdrawal",
  );
}
