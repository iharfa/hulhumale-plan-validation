// Checks the passcode lockout, the per-collection write caps and the CSV formula guard, using an
// in-memory stand-in for the database (no network, no real credentials).
// Run: node build/test_lockout_caps.js
const assert = require("assert");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
process.env.FACILITATOR_KEY = "dummy-facilitator-key-for-tests";
delete process.env.DATABASE_URL; delete process.env.POSTGRES_URL;
const root = path.join(__dirname, "..");
const handler = require(path.join(root, "api/store.js"));

// ---- in-memory database: answers the handful of statements api/store.js issues ----
const rows = new Map();   // "col\u0000id" -> { col, id, data }
const key = (c, i) => c + "\u0000" + i;
const fakeSql = {
  async query(text, p = []) {
    const t = text.replace(/\s+/g, " ").trim();
    if (t.startsWith("create table")) return [];
    if (t.startsWith("select data from hpv_docs where col = $1 and id = $2")) { const r = rows.get(key(p[0], p[1])); return r ? [{ data: r.data }] : []; }
    if (t.startsWith("select id, data from hpv_docs where col = $1")) return [...rows.values()].filter(r => r.col === p[0]).map(r => ({ id: r.id, data: r.data }));
    if (t.startsWith("insert into hpv_docs") && t.includes("returning id")) {   // capped write
      const [col, id, json, maxDocs, maxBytes, newBytes] = p;
      const inCol = [...rows.values()].filter(r => r.col === col);
      const exists = rows.has(key(col, id));
      const others = inCol.filter(r => r.id !== id).reduce((n, r) => n + Buffer.byteLength(JSON.stringify(r.data)), 0);
      if ((exists || inCol.length < maxDocs) && others + newBytes <= maxBytes) { rows.set(key(col, id), { col, id, data: JSON.parse(json) }); return [{ id }]; }
      return [];
    }
    if (t.startsWith("insert into hpv_docs")) { rows.set(key(p[0], p[1]), { col: p[0], id: p[1], data: JSON.parse(p[2]) }); return []; }
    if (t.startsWith("delete from hpv_docs")) { rows.delete(key(p[0], p[1])); return []; }
    throw new Error("unexpected SQL in test: " + t.slice(0, 80));
  },
};
handler._setSqlForTest(fakeSql);

async function call({ method = "GET", col, id, ip = "10.0.0.1", token, fkey, body }) {
  const headers = { "x-real-ip": ip };
  if (token) headers["x-participant"] = token;
  if (fkey) headers["x-facilitator-key"] = fkey;
  if (body) headers["content-type"] = "application/json";
  const res = { code: 200, body: null, headers: {}, setHeader(k, v) { this.headers[k] = v; }, status(c) { this.code = c; return this; }, json(o) { this.body = o; return this; } };
  await handler({ method, query: id == null ? { col } : { col, id }, headers, body }, res);
  return res;
}
const tok = name => (name + "-token-0123456789").slice(0, 32);
const idOf = t => crypto.createHash("sha256").update("hpv:" + t).digest("hex").slice(0, 32);
const GOOD = process.env.FACILITATOR_KEY;

(async () => {
  // ---- lockout ----
  const F = tok("facilitator"), X = tok("participant"), N = tok("newdevice");
  let r = await call({ col: "_status", token: F, fkey: GOOD });
  assert.strictEqual(r.body.facilitator, true, "facilitator signs in");
  for (let i = 0; i < 10; i++) await call({ col: "_status", token: X, fkey: "wrong-" + i });
  r = await call({ col: "_status", token: X, fkey: "wrong-again" });
  assert.strictEqual(r.code, 429, "guesser on the shared address is locked out");
  r = await call({ col: "_status", token: X, fkey: GOOD });
  assert.strictEqual(r.code, 429, "a correct guess from an unknown device is still refused while locked");
  r = await call({ col: "_status", token: N, fkey: GOOD });
  assert.strictEqual(r.code, 429, "a new device cannot sign in from the locked address");
  r = await call({ col: "_status", token: F, fkey: GOOD });
  assert.strictEqual(r.code, 200); assert.strictEqual(r.body.facilitator, true, "remembered facilitator device keeps working on the locked address");
  r = await call({ method: "PUT", col: "live", id: "state", token: F, fkey: GOOD, body: { card: "" } });
  assert.strictEqual(r.code, 200, "remembered facilitator can still lead the room");
  r = await call({ col: "_status", token: F, fkey: "wrong" });
  assert.strictEqual(r.code, 429, "remembered device with a wrong key gets no facilitator rights");
  r = await call({ col: "_status", ip: "10.0.0.2", token: N, fkey: GOOD });
  assert.strictEqual(r.body.facilitator, true, "other addresses are unaffected");
  r = await call({ col: "_facdev" });
  assert.strictEqual(r.code, 400, "remembered-device list is not readable through the API");

  // ---- caps ----
  const caps = handler._caps;
  caps.responses.docs = 3;
  const answer = { group: "Other" };
  for (const n of ["a", "b", "c"]) {
    const t = tok("cap" + n); r = await call({ method: "PUT", col: "responses", id: idOf(t), token: t, body: answer });
    assert.strictEqual(r.code, 200, "within the row cap");
  }
  const t4 = tok("capd");
  r = await call({ method: "PUT", col: "responses", id: idOf(t4), token: t4, body: answer });
  assert.strictEqual(r.code, 507, "fourth new identity is refused");
  r = await call({ method: "PUT", col: "responses", id: idOf(tok("capa")), token: tok("capa"), body: { group: "HDC staff" } });
  assert.strictEqual(r.code, 200, "an existing record can still be updated at the cap");
  caps.comments.bytes = 600;
  const c = { target: "UDF:p1", plan: "UDF", targetKind: "theme", kind: "gap" };
  r = await call({ method: "POST", col: "comments", token: X, body: { ...c, text: "x".repeat(200) } });
  assert.strictEqual(r.code, 201, "within the byte budget");
  r = await call({ method: "POST", col: "comments", token: X, body: { ...c, text: "y".repeat(400) } });
  assert.strictEqual(r.code, 507, "a write past the byte budget is refused");

  // ---- results and feedback are facilitator-only ----
  caps.responses.docs = 2000; caps.comments.bytes = 3000000;
  const P1 = tok("readerone"), P2 = tok("readertwo");
  await call({ method: "PUT", col: "responses", id: idOf(P1), token: P1, body: { group: "Other" } });
  await call({ method: "PUT", col: "responses", id: idOf(P2), token: P2, body: { group: "HDC staff" } });
  await call({ method: "POST", col: "comments", token: P1, body: { ...c, text: "mine, from reader one" } });
  await call({ method: "POST", col: "comments", token: P2, body: { ...c, text: "from reader two" } });
  r = await call({ col: "responses", token: P1 });
  assert.deepStrictEqual(r.body.docs.map(d => d.id), [idOf(P1)], "a participant lists only their own answers");
  r = await call({ col: "responses", id: idOf(P2), token: P1 });
  assert.strictEqual(r.body.data, null, "another participant's answers read as empty");
  r = await call({ col: "responses", id: idOf(P1), token: P1 });
  assert.strictEqual(r.body.data.group, "Other", "a participant can read their own answers");
  r = await call({ col: "comments", token: P1 });
  assert.ok(r.body.docs.length >= 1 && r.body.docs.every(d => d.data.author === idOf(P1)), "a participant lists only their own comments");
  r = await call({ col: "comments" });
  assert.strictEqual(r.body.docs.length, 0, "an anonymous visitor lists no comments");
  r = await call({ col: "responses", ip: "10.0.0.9", token: F, fkey: GOOD });
  assert.ok(r.body.docs.length >= 2, "the facilitator lists every answer");
  r = await call({ col: "comments", ip: "10.0.0.9", token: F, fkey: GOOD });
  assert.ok(r.body.docs.some(d => d.data.author === idOf(P2)) && r.body.docs.some(d => d.data.author === idOf(P1)), "the facilitator lists every comment");
  r = await call({ col: "live", id: "state", token: P1 });
  assert.ok(r.body.data && "card" in r.body.data, "the live card stays public");

  // ---- CSV formula guard (the exact helper from both pages) ----
  for (const page of ["index.html", "cards/index.html"]) {
    const line = fs.readFileSync(path.join(root, page), "utf8").match(/const q = v => \{.*?\};/)[0];
    const q = new Function(line + " return q;")();
    assert.strictEqual(q("=HYPERLINK(\"x\")"), "\"'=HYPERLINK(\"\"x\"\")\"", page + ": = is neutralised");
    for (const lead of ["+", "-", "@"]) assert.ok(q(lead + "1").startsWith("\"'"), page + ": " + lead + " is neutralised");
    assert.strictEqual(q("plain text"), "\"plain text\"", page + ": ordinary text unchanged");
  }
  console.log("ok: lockout keeps remembered facilitator devices, caps refuse new rows and oversized writes, answers and comments are facilitator-only, CSV formulas neutralised");
})().catch(e => { console.error(e); process.exit(1); });
