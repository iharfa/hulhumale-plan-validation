// Shared store for comments, card answers and the facilitator's live card.
// Backed by Upstash Redis (Vercel Marketplace). Each collection is one Redis hash: hpv:<col> -> { id: JSON }.
// Access rules are enforced here, not in the browser.
const crypto = require("crypto");

const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const FAC_KEY = process.env.FACILITATOR_KEY || "";
const MAX_BODY = 60000;
const MAX_DOCS = 20000;

async function redis(cmd) {
  const r = await fetch(REDIS_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
    body: JSON.stringify(cmd),
  });
  const j = await r.json();
  if (j.error) throw new Error(j.error);
  return j.result;
}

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
  const enabled = !!(REDIS_URL && REDIS_TOKEN);

  if (col === "_status") return res.json({ enabled, facilitator: fac, facilitatorConfigured: !!FAC_KEY, me });
  if (!enabled) return deny(res, 503, "not_configured");
  const rule = RULES[col];
  if (!rule) return deny(res, 400, "unknown_collection");
  if (id != null && !ID_RE.test(id)) return deny(res, 400, "invalid_id");
  const key = "hpv:" + col;
  let body = req.body;
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = null; } }
  if (["POST", "PUT", "PATCH"].includes(req.method)) {
    if (!body || typeof body !== "object" || Array.isArray(body)) return deny(res, 400, "invalid_body");
    if (JSON.stringify(body).length > MAX_BODY) return deny(res, 413, "too_large");
  }
  try {
    if (req.method === "GET") {
      if (id != null) { const v = await redis(["HGET", key, id]); return res.json({ id, data: v ? JSON.parse(v) : null }); }
      const flat = (await redis(["HGETALL", key])) || [];
      const docs = [];
      for (let i = 0; i < flat.length; i += 2) docs.push({ id: flat[i], data: JSON.parse(flat[i + 1]) });
      return res.json({ docs });
    }
    if (req.method === "POST") {
      if (!rule.add) return deny(res, 405, "not_allowed");
      if ((await redis(["HLEN", key])) >= MAX_DOCS) return deny(res, 507, "store_full");
      const doc = rule.add(me, body, fac);
      const newId = Date.now().toString(36) + "-" + crypto.randomBytes(5).toString("hex");
      await redis(["HSET", key, newId, JSON.stringify(doc)]);
      return res.status(201).json({ id: newId });
    }
    if (id == null) return deny(res, 400, "id_required");
    if (req.method === "PUT") {
      if (!rule.set) return deny(res, 405, "not_allowed");
      const doc = rule.set(me, id, body, fac);
      await redis(["HSET", key, id, JSON.stringify(doc)]);
      return res.json({ id });
    }
    const raw = await redis(["HGET", key, id]);
    if (!raw) return deny(res, 404, "not_found");
    const old = JSON.parse(raw);
    if (req.method === "PATCH") {
      if (!rule.update) return deny(res, 405, "not_allowed");
      await redis(["HSET", key, id, JSON.stringify(rule.update(me, old, body, fac))]);
      return res.json({ id });
    }
    if (req.method === "DELETE") {
      if (!rule.remove) return deny(res, 405, "not_allowed");
      rule.remove(me, old, fac, id);
      await redis(["HDEL", key, id]);
      return res.json({ id });
    }
    return deny(res, 405, "not_allowed");
  } catch (e) {
    if (typeof e === "string") return deny(res, 403, e);
    console.error(e);
    return deny(res, 500, "server_error");
  }
};
