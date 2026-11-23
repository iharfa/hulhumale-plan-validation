// Shared store for comments, card answers and the facilitator's live card.
// Backed by Neon Postgres (Vercel Marketplace, free plan). One table holds every collection:
//   hpv_docs(col, id, data jsonb, updated_at)  with primary key (col, id).
// Access rules are enforced here, not in the browser.
const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const FAC_KEY = process.env.FACILITATOR_KEY || "";
const MAX_BODY = 60000;
const MAX_DOCS = 20000;

const sql = DB_URL ? neon(DB_URL) : null;
let ready = null;   // one schema check per warm function instance
function ensureSchema() {
  if (!ready) {
    ready = sql.query(`create table if not exists hpv_docs (
        col text not null, id text not null, data jsonb not null,
        updated_at timestamptz not null default now(), primary key (col, id))`)
      .catch(e => { ready = null; throw e; });
  }
  return ready;
}
const db = {
  async get(col, id) { const r = await sql.query("select data from hpv_docs where col = $1 and id = $2", [col, id]); return r.length ? r[0].data : null; },
  async list(col) { return sql.query("select id, data from hpv_docs where col = $1 order by updated_at", [col]); },
  async count(col) { const r = await sql.query("select count(*)::int as n from hpv_docs where col = $1", [col]); return r[0].n; },
  async put(col, id, data) {
    await sql.query(`insert into hpv_docs (col, id, data, updated_at) values ($1, $2, $3::jsonb, now())
      on conflict (col, id) do update set data = excluded.data, updated_at = now()`, [col, id, JSON.stringify(data)]);
  },
  async del(col, id) { await sql.query("delete from hpv_docs where col = $1 and id = $2", [col, id]); },
};

const participantId = (token) => crypto.createHash("sha256").update("hpv:" + token).digest("hex").slice(0, 32);
function isFacilitator(req) {
  const k = String(req.headers["x-facilitator-key"] || "");
  if (!FAC_KEY || !k) return false;
  const a = Buffer.from(k), b = Buffer.from(FAC_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const ID_RE = /^[A-Za-z0-9_\-.:@+~]{1,120}$/;
const deny = (res, code, error) => res.status(code).json({ error });

// Per-collection rules. Each returns the document to store, or throws a string error code.
const RULES = {
  comments: {
    add(me, d) {
      if (!me) throw "not_signed_in";
      const text = String(d.text || "").trim();
      if (!text || text.length > 4000) throw "invalid_text";
      return {
        target: String(d.target || "").slice(0, 200), plan: String(d.plan || "").slice(0, 10),
        targetKind: String(d.targetKind || "").slice(0, 20), kind: String(d.kind || "other").slice(0, 20),
        text, author: me, createdAt: new Date().toISOString(), status: "open",
        matches: Array.isArray(d.matches) ? d.matches.slice(0, 10) : [],
      };
    },
    update(me, old, patch, fac) {
      if (!fac) throw "facilitator_only";
      const out = { ...old };
      for (const k of ["status", "statusBy", "statusAt"]) if (k in patch) out[k] = String(patch[k]).slice(0, 100);
      return out;
    },
    remove(me, old, fac) { if (!fac && old.author !== me) throw "not_yours"; },
  },
  responses: {
    set(me, id, d) { if (!me || id !== me) throw "not_yours"; return d; },
    remove(me, old, fac, id) { if (!fac && id !== me) throw "not_yours"; },
  },
  live: {
    set(me, id, d, fac) {
      if (!fac) throw "facilitator_only";
      if (id !== "state") throw "invalid_id";
      return { card: String(d.card || "").slice(0, 120), by: me || "", at: new Date().toISOString() };
    },
  },
};

module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  const col = String(req.query.col || "");
  const id = req.query.id != null ? String(req.query.id) : null;
  const token = String(req.headers["x-participant"] || "");
  if (token && !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return deny(res, 400, "invalid_participant");
  const me = token ? participantId(token) : null;
  const fac = isFacilitator(req);
  const enabled = !!sql;

  if (col === "_status") return res.json({ enabled, facilitator: fac, facilitatorConfigured: !!FAC_KEY, me });
  if (!enabled) return deny(res, 503, "not_configured");
  const rule = RULES[col];
  if (!rule) return deny(res, 400, "unknown_collection");
  if (id != null && !ID_RE.test(id)) return deny(res, 400, "invalid_id");
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return deny(res, 400, "invalid_body");
    if (JSON.stringify(body).length > MAX_BODY) return deny(res, 413, "too_large");
  }
  try {
    await ensureSchema();
    if (req.method === "GET") {
      if (id != null) return res.json({ id, data: await db.get(col, id) });
      const rows = await db.list(col);
      return res.json({ docs: rows.map(r => ({ id: r.id, data: r.data })) });
    }
    if (req.method === "POST") {
      if (!rule.add) return deny(res, 405, "not_allowed");
      if ((await db.count(col)) >= MAX_DOCS) return deny(res, 507, "store_full");
      const doc = rule.add(me, body, fac);
      const newId = Date.now().toString(36) + "-" + crypto.randomBytes(5).toString("hex");
      await db.put(col, newId, doc);
      return res.status(201).json({ id: newId });
    }
    if (id == null) return deny(res, 400, "id_required");
    if (req.method === "PUT") {
      if (!rule.set) return deny(res, 405, "not_allowed");
      await db.put(col, id, rule.set(me, id, body, fac));
      return res.json({ id });
    }
    const old = await db.get(col, id);
    if (!old) return deny(res, 404, "not_found");
    if (req.method === "PATCH") {
      if (!rule.update) return deny(res, 405, "not_allowed");
      await db.put(col, id, rule.update(me, old, body, fac));
      return res.json({ id });
    }
    if (req.method === "DELETE") {
      if (!rule.remove) return deny(res, 405, "not_allowed");
      rule.remove(me, old, fac, id);
      await db.del(col, id);
      return res.json({ id });
    }
    return deny(res, 405, "not_allowed");
  } catch (e) {
    if (typeof e === "string") return deny(res, 403, e);
    console.error(e);
    return deny(res, 500, "server_error");
  }
};
