// Shared store for comments, card answers and the facilitator's live card.
// Backed by Neon Postgres (Vercel Marketplace, free plan). One table holds every collection:
//   hpv_docs(col, id, data jsonb, updated_at)  with primary key (col, id).
// Access rules and input validation are enforced here, not in the browser.
const crypto = require("crypto");
const { neon } = require("@neondatabase/serverless");

const DB_URL = process.env.DATABASE_URL || process.env.POSTGRES_URL || "";
const FAC_KEY = process.env.FACILITATOR_KEY || "";
const MAX_BODY = 60000;
// Per-collection limits, enforced in the same SQL statement as the write. The byte budget keeps a full
// list read (GET without id) well under the platform's ~4.5 MB response limit, however many anonymous
// identities write to it.
const CAPS = {
  comments: { docs: 5000, bytes: 3000000 },
  responses: { docs: 2000, bytes: 3000000 },
  live: { docs: 1, bytes: 10000 },
};

let sql = DB_URL ? neon(DB_URL) : null;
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
  // Insert or update one document only if the collection stays within its row and byte caps.
  // Returns false (nothing written) when the write would exceed them.
  async putCapped(col, id, data) {
    const cap = CAPS[col], json = JSON.stringify(data);
    const r = await sql.query(`insert into hpv_docs (col, id, data, updated_at)
      select $1, $2, $3::jsonb, now()
      where (exists (select 1 from hpv_docs where col = $1 and id = $2)
             or (select count(*) from hpv_docs where col = $1) < $4)
        and (select coalesce(sum(octet_length(data::text)), 0) from hpv_docs where col = $1 and id <> $2)
            + $6 <= $5
      on conflict (col, id) do update set data = excluded.data, updated_at = now()
      returning id`, [col, id, json, cap.docs, cap.bytes, Buffer.byteLength(json)]);
    return r.length > 0;
  },
  async put(col, id, data) {
    await sql.query(`insert into hpv_docs (col, id, data, updated_at) values ($1, $2, $3::jsonb, now())
      on conflict (col, id) do update set data = excluded.data, updated_at = now()`, [col, id, JSON.stringify(data)]);
  },
  async del(col, id) { await sql.query("delete from hpv_docs where col = $1 and id = $2", [col, id]); },
};

const participantId = (token) => crypto.createHash("sha256").update("hpv:" + token).digest("hex").slice(0, 32);
function isFacilitator(req) {
  const k = String(req.headers["x-facilitator-key"] || "");
  if (!FAC_KEY || !k || k.length > 256) return false;
  const a = Buffer.from(k), b = Buffer.from(FAC_KEY);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const ID_RE = /^[A-Za-z0-9_\-.:@+~]{1,120}$/;
const deny = (res, code, error) => res.status(code).json({ error });

// Allowed values. These mirror the lists in index.html, engagement.js and cards/index.html;
// anything else is rejected rather than stored.
const PLANS = ["UDF", "UDMP", "SDMP", "TMP", "EMP", "LMP"];
const COMMENT_PLANS = [...PLANS, "FB"];
const COMMENT_KINDS = ["gap", "conflict", "correction", "support", "other"];
const TARGET_KINDS = ["issue", "theme", "objective", "strategy", "action", "subaction", "feedback"];
const STATUSES = ["open", "covered", "gap", "conflict", "na"];
const RATES = ["", "yes", "partly", "no", "unsure"];
const GROUPS = ["", "Government ministry or agency", "Utility or service provider", "NGO / civil society", "Resident or community member", "Private sector / business", "HDC staff", "Academic / research", "Other"];
const TARGET_RE = /^[A-Za-z0-9_.:\- ]{1,80}$/;   // plan item ids such as "UDMP:UDM 1.1.1.a", and "FB:C-12"
const CARD_RE = /^[A-Za-z0-9_.\-]{1,40}$/;
const MAX_TEXT = 4000, MAX_ANSWER_TEXT = 2000, MAX_ANSWERS = 200;

const bad = code => { throw code; };
const oneOf = (v, list, code) => (list.includes(v) ? v : bad(code));
const isoOrNow = v => {
  const t = typeof v === "string" && v.length <= 40 ? Date.parse(v) : NaN;
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date().toISOString();
};
// Drop control characters (keeping tab and newline) and normalise line endings.
// Every script, emoji and joiner (ZWNJ/ZWJ) is kept as typed.
const cleanText = s => String(s).replace(/\r\n?/g, "\n").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim();

let CARD_IDS = null;
function cardIds() {
  if (CARD_IDS) return CARD_IDS;
  try { CARD_IDS = new Set(require("../cards/cards.json").cards.map(c => c.id)); }
  catch { CARD_IDS = { has: id => CARD_RE.test(id) }; }
  return CARD_IDS;
}

function cleanMatches(m) {
  if (!Array.isArray(m)) return [];
  return m.slice(0, 10)
    .filter(x => x && typeof x === "object" && typeof x.id === "string" && TARGET_RE.test(x.id))
    .map(x => ({
      id: x.id,
      score: Number.isFinite(+x.score) ? Math.round(Math.max(0, Math.min(+x.score, 1000)) * 100) / 100 : 0,
      terms: Array.isArray(x.terms) ? x.terms.filter(t => typeof t === "string").slice(0, 12).map(t => t.slice(0, 40)) : [],
    }));
}

function cleanAnswer(a) {
  if (!a || typeof a !== "object" || Array.isArray(a)) bad("invalid_answer");
  const r = oneOf(a.r == null ? "" : a.r, RATES, "invalid_rating");
  const txt = cleanText(a.txt == null ? "" : a.txt);
  if (txt.length > MAX_ANSWER_TEXT) bad("answer_too_long");
  const conflict = a.conflict === true;
  const conflictPlan = conflict ? oneOf(a.conflictPlan || "", ["", ...PLANS], "invalid_plan") : "";
  return { r, txt, conflict, conflictPlan, at: isoOrNow(a.at) };
}

// Per-collection rules. Each returns the document to store, or throws a string error code.
// Only the fields listed here are stored; anything else in the request is refused.
const RULES = {
  comments: {
    add(me, d) {
      if (!me) bad("not_signed_in");
      const text = cleanText(d.text || "");
      if (text.length < 3 || text.length > MAX_TEXT) bad("invalid_text");
      const target = String(d.target || "");
      if (!TARGET_RE.test(target)) bad("invalid_target");
      const plan = oneOf(String(d.plan || ""), COMMENT_PLANS, "invalid_plan");
      if ((plan === "FB") !== target.startsWith("FB:")) bad("invalid_target");
      return {
        target, plan,
        targetKind: oneOf(String(d.targetKind || ""), TARGET_KINDS, "invalid_target_kind"),
        kind: oneOf(String(d.kind || "other"), COMMENT_KINDS, "invalid_kind"),
        text, author: me, createdAt: new Date().toISOString(), status: "open",
        matches: cleanMatches(d.matches),
      };
    },
    update(me, old, patch, fac) {
      if (!fac) bad("facilitator_only");
      return { ...old, status: oneOf(String(patch.status || ""), STATUSES, "invalid_status"), statusBy: me || "", statusAt: new Date().toISOString() };
    },
    remove(me, old, fac) { if (!fac && old.author !== me) bad("not_yours"); },
  },
  responses: {
    set(me, id, d) {
      if (!me || id !== me) bad("not_yours");
      const out = { group: oneOf(d.group == null ? "" : String(d.group), GROUPS, "invalid_group"), updatedAt: new Date().toISOString() };
      const ids = cardIds();
      let n = 0;
      for (const [k, v] of Object.entries(d)) {
        if (k === "group" || k === "updatedAt") continue;
        if (!k.startsWith("a_") || !ids.has(k.slice(2))) bad("invalid_field");
        if (++n > MAX_ANSWERS) bad("too_many_answers");
        out[k] = cleanAnswer(v);
      }
      return out;
    },
    remove(me, old, fac, id) { if (!fac && id !== me) bad("not_yours"); },
  },
  live: {
    set(me, id, d, fac) {
      if (!fac) bad("facilitator_only");
      if (id !== "state") bad("invalid_id");
      const card = String(d.card || "");
      if (card && !cardIds().has(card)) bad("invalid_card");
      return { card, by: me || "", at: new Date().toISOString() };
    },
  },
};

// Slow down passcode guessing: after 10 wrong facilitator keys from one address in 10 minutes,
// further key checks from that address are refused until the window passes. This lives in one warm
// instance only, so it stops casual guessing; a long random FACILITATOR_KEY is the real protection.
//
// Devices that have already signed in as facilitator are remembered (collection "_facdev", keyed by
// participant id, never readable through the API). While an address is locked, a remembered device
// still has its key checked, so participants sharing the venue's network cannot lock the facilitator
// out by typing wrong passcodes; new devices and new guesses from that address stay blocked.
const FAIL_WINDOW = 10 * 60 * 1000, FAIL_LIMIT = 10, fails = new Map();
const TRUSTED_COL = "_facdev", trusted = new Set();
async function isTrustedDevice(me) {
  if (!me || !sql) return false;
  if (trusted.has(me)) return true;
  await ensureSchema();
  if (await db.get(TRUSTED_COL, me)) { trusted.add(me); return true; }
  return false;
}
async function rememberDevice(me) {
  if (!me || !sql || trusted.has(me)) return;
  await ensureSchema();
  await db.put(TRUSTED_COL, me, { at: new Date().toISOString() });
  trusted.add(me);
}
const clientIp = req => String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "unknown";
function lockedOut(ip) {
  const f = fails.get(ip);
  if (!f) return false;
  if (Date.now() - f.since > FAIL_WINDOW) { fails.delete(ip); return false; }
  return f.n >= FAIL_LIMIT;
}
function noteFail(ip) {
  const f = fails.get(ip);
  if (!f || Date.now() - f.since > FAIL_WINDOW) fails.set(ip, { n: 1, since: Date.now() });
  else f.n++;
  if (fails.size > 5000) fails.clear();
}

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
module.exports = async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!METHODS.includes(req.method)) { res.setHeader("Allow", METHODS.join(", ")); return deny(res, 405, "not_allowed"); }
  const col = String(req.query.col || "");
  const id = req.query.id != null ? String(req.query.id) : null;
  const token = String(req.headers["x-participant"] || "");
  if (token && !/^[A-Za-z0-9_-]{16,64}$/.test(token)) return deny(res, 400, "invalid_participant");
  const me = token ? participantId(token) : null;
  const ip = clientIp(req);
  // While an address is locked out, keys are only checked for devices that have signed in as
  // facilitator before; any other request carries on as an ordinary participant. Pages poll with
  // whatever key is stored, so a stale key never breaks the site.
  const triedKey = !!req.headers["x-facilitator-key"];
  const locked = triedKey && lockedOut(ip);
  let fac = false;
  try {
    if (!triedKey) fac = false;
    else if (!locked) {
      fac = isFacilitator(req);
      if (fac) await rememberDevice(me); else if (FAC_KEY) noteFail(ip);
    } else if (await isTrustedDevice(me)) fac = isFacilitator(req);
  } catch (e) { console.error(e); }
  const enabled = !!sql;

  if (col === "_status") {
    if (req.method !== "GET") return deny(res, 405, "not_allowed");
    if (locked && !fac) return deny(res, 429, "too_many_attempts");
    return res.json({ enabled, facilitator: fac, facilitatorConfigured: !!FAC_KEY, me });
  }
  if (!enabled) return deny(res, 503, "not_configured");
  const rule = RULES[col];
  if (!rule) return deny(res, 400, "unknown_collection");
  if (id != null && !ID_RE.test(id)) return deny(res, 400, "invalid_id");
  let body = req.body;
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) return deny(res, 415, "json_only");
    if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
    if (!body || typeof body !== "object" || Array.isArray(body)) return deny(res, 400, "invalid_body");
    if (JSON.stringify(body).length > MAX_BODY) return deny(res, 413, "too_large");
  }
  try {
    await ensureSchema();
    if (req.method === "GET") {
      // Results and feedback are for facilitators: card answers and comments are only listed in full
      // with the facilitator key. Everyone else sees only their own records (their saved answers and
      // the comments they wrote). The live card stays public so the room can follow it.
      const own = (rowId, data) => col === "responses" ? rowId === me : col === "comments" ? !!me && data?.author === me : true;
      if (id != null) {
        const data = await db.get(col, id);
        return res.json({ id, data: fac || data == null || own(id, data) ? data : null });
      }
      const rows = await db.list(col);
      return res.json({ docs: rows.filter(r => fac || own(r.id, r.data)).map(r => ({ id: r.id, data: r.data })) });
    }
    if (req.method === "POST") {
      if (!rule.add) return deny(res, 405, "not_allowed");
      const doc = rule.add(me, body, fac);   // validate before touching the database
      const newId = Date.now().toString(36) + "-" + crypto.randomBytes(5).toString("hex");
      if (!(await db.putCapped(col, newId, doc))) return deny(res, 507, "store_full");
      return res.status(201).json({ id: newId });
    }
    if (id == null) return deny(res, 400, "id_required");
    if (req.method === "PUT") {
      if (!rule.set) return deny(res, 405, "not_allowed");
      if (!(await db.putCapped(col, id, rule.set(me, id, body, fac)))) return deny(res, 507, "store_full");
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
    if (typeof e === "string") return deny(res, e.startsWith("invalid_") || e.endsWith("_too_long") || e === "too_many_answers" ? 400 : 403, e);
    console.error(e);
    return deny(res, 500, "server_error");
  }
};

// Exposed for the local checks in build/test_store.js.
module.exports._rules = RULES;
module.exports._caps = CAPS;
module.exports._setSqlForTest = s => { sql = s; ready = null; trusted.clear(); fails.clear(); };
