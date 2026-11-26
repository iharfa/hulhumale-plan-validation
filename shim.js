// Web-host adapter: on claude.ai the artifact runtime provides window.claude.
// Everywhere else this file provides the same small surface (db, user, downloads) backed by /api/store.
(function () {
  if (window.claude) return;
  const API = "/api/store";
  const ls = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch {} } };
  let tok = ls.get("hpv_participant");
  if (!tok || !/^[A-Za-z0-9_-]{16,64}$/.test(tok)) {
    const b = new Uint8Array(24); crypto.getRandomValues(b);
    tok = btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    ls.set("hpv_participant", tok);
  }
  let fkey = ls.get("hpv_facilitator") || "";
  const headers = () => Object.assign({ "Content-Type": "application/json", "x-participant": tok }, fkey ? { "x-facilitator-key": fkey } : {});
  const getStatus = () => fetch(API + "?col=_status", { headers: headers(), cache: "no-store" });
  // A stored passcode that is wrong, or locked out after too many tries, is dropped so the page carries on as a participant.
  const status = getStatus()
    .then(r => (r.status === 429 && fkey ? (fkey = "", getStatus()) : r))
    .then(r => r.json())
    .then(s => { if (fkey && s.enabled && s.facilitatorConfigured && !s.facilitator) fkey = ""; return s; })
    .catch(() => ({ enabled: false }));

  async function call(method, col, id, body) {
    const r = await fetch(`${API}?col=${encodeURIComponent(col)}${id != null ? "&id=" + encodeURIComponent(id) : ""}`,
      { method, headers: headers(), body: body ? JSON.stringify(body) : undefined, cache: "no-store" });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw { code: j.error === "not_yours" || j.error === "facilitator_only" ? "permission_denied" : (j.error || "http_" + r.status), message: j.error || r.statusText };
    return j;
  }
  const meta = { fromCache: false, hasPendingWrites: false };
  const snap = (id, data) => ({ id, exists: data != null, data: () => data == null ? undefined : data, metadata: meta });
  const refreshers = new Set();
  const kick = () => refreshers.forEach(f => f());
  function poll(fn, ms) {
    let stop = false;
    const tick = async () => { if (stop) return; await fn(); if (!stop) setTimeout(tick, document.hidden ? ms * 4 : ms); };
    tick();
    return () => { stop = true; };
  }
  function docRef(col, id) {
    return {
      id,
      async get() { const j = await call("GET", col, id); return snap(id, j.data); },
      async set(d) { await call("PUT", col, id, d); kick(); },
      async update(d) { await call("PATCH", col, id, d); kick(); },
      async delete() { await call("DELETE", col, id); kick(); },
      onSnapshot(next, err) {
        const f = async () => { try { const j = await call("GET", col, id); next(snap(id, j.data)); } catch (e) { err && err(e); } };
        refreshers.add(f); const stop = poll(f, col === "live" ? 2500 : 6000);
        return () => { stop(); refreshers.delete(f); };
      },
    };
  }
  function colRef(col) {
    const load = async () => { const j = await call("GET", col); const docs = j.docs.map(x => snap(x.id, x.data)); return { docs, size: docs.length, empty: !docs.length, docChanges: () => [], metadata: meta }; };
    return {
      doc: id => docRef(col, id),
      async add(d) { const j = await call("POST", col, null, d); kick(); return docRef(col, j.id); },
      get: load,
      onSnapshot(next, err) {
        const f = async () => { try { next(await load()); } catch (e) { err && err(e); } };
        refreshers.add(f); const stop = poll(f, 6000);
        return () => { stop(); refreshers.delete(f); };
      },
    };
  }
  const db = { collection: colRef, doc: path => { const [c, i] = path.split("/"); return docRef(c, i); } };
  const user = {
    async id() { return (await status).me || null; },
    async canEdit() { return !!(await status).facilitator; },
    async isOwner() { return !!(await status).facilitator; },
    async can() { return null; },
    async me() { const s = await status; return { id: s.me, name: "", email: null }; },
    async profiles(ids) { return Object.fromEntries((ids || []).map(i => [i, { id: i, name: "" }])); },
  };
  const downloads = {
    async save({ filename, data }) {
      const blob = data instanceof Blob ? data : new Blob([data], { type: "text/csv;charset=utf-8" });
      const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
      return "saved";
    },
  };
  window.claude = {
    __web: true,
    async use(name) {
      if (name === "downloads") return downloads;
      const s = await status;
      if (!s.enabled) return null;
      if (name === "db") return db;
      if (name === "user") return user;
      return null;
    },
  };
})();
