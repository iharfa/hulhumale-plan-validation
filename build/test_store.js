// Checks the API's input rules without a database: every real plan item, collated issue and card
// must be accepted, and malformed or unexpected input must be refused.
// Run: node build/test_store.js
const assert = require("assert");
const path = require("path");
const root = path.join(__dirname, "..");
const R = require(path.join(root, "api/store.js"))._rules;
const data = require(path.join(root, "data.json"));
const fb = require(path.join(root, "feedback.json"));
const cards = require(path.join(root, "cards/cards.json"));

const ME = "a".repeat(32);
const throws = (fn, code) => { try { fn(); } catch (e) { assert.strictEqual(e, code); return; } assert.fail("expected " + code); };
let n = 0;

// Every plan item and issue a comment can be attached to.
for (const p of data.plans) {
  const walk = t => { R.comments.add(ME, { target: t.id, plan: p.key, targetKind: t.kind, kind: "gap", text: "Needs shade" }); n++; (t.children || []).forEach(walk); };
  p.themes.forEach(walk);
  for (const i of p.issues) { R.comments.add(ME, { target: i.id, plan: p.key, targetKind: "issue", kind: "other", text: "Check this" }); n++; }
}
for (const c of fb.compiled) { R.comments.add(ME, { target: "FB:" + c.id, plan: "FB", targetKind: "feedback", kind: "support", text: "Agree" }); n++; }

// Every card can be answered and led.
const body = { group: "HDC staff", updatedAt: "x" };
for (const c of cards.cards) body["a_" + c.id] = { r: "partly", txt: "ok", conflict: true, conflictPlan: "TMP", at: new Date().toISOString() };
const out = R.responses.set(ME, ME, body);
assert.strictEqual(Object.keys(out).length, cards.cards.length + 2);
for (const c of cards.cards) R.live.set(ME, "state", { card: c.id }, true);

// Text keeps every script and joiner, drops control characters.
const kept = R.comments.add(ME, { target: "UDF:p1", plan: "UDF", targetKind: "theme", text: "ހުޅުމާލެ 🌴 می‌خواهم\u0007\r\nline" }).text;
assert.strictEqual(kept, "ހުޅުމާލެ 🌴 می‌خواهم\nline");

// Refusals.
const ok = { target: "UDF:p1", plan: "UDF", targetKind: "theme", kind: "gap", text: "Fine text" };
throws(() => R.comments.add(null, ok), "not_signed_in");
throws(() => R.comments.add(ME, { ...ok, text: "x".repeat(4001) }), "invalid_text");
throws(() => R.comments.add(ME, { ...ok, text: "  " }), "invalid_text");
throws(() => R.comments.add(ME, { ...ok, target: "<img src=x>" }), "invalid_target");
throws(() => R.comments.add(ME, { ...ok, plan: "XYZ" }), "invalid_plan");
throws(() => R.comments.add(ME, { ...ok, plan: "FB" }), "invalid_target");
throws(() => R.comments.add(ME, { ...ok, kind: "spam" }), "invalid_kind");
throws(() => R.comments.add(ME, { ...ok, targetKind: "x" }), "invalid_target_kind");
const extra = R.comments.add(ME, { ...ok, author: "someone-else", status: "gap", evil: 1, matches: [{ id: "<b>", score: 1 }, { id: "UDF:p1", score: "9", terms: ["a", 3] }] });
assert.strictEqual(extra.author, ME); assert.strictEqual(extra.status, "open"); assert.ok(!("evil" in extra));
assert.deepStrictEqual(extra.matches, [{ id: "UDF:p1", score: 9, terms: ["a"] }]);
throws(() => R.comments.update(ME, extra, { status: "gap" }, false), "facilitator_only");
throws(() => R.comments.update(ME, extra, { status: "<script>" }, true), "invalid_status");
assert.deepStrictEqual(Object.keys(R.comments.update(ME, extra, { status: "gap", text: "rewritten" }, true)).filter(k => k === "text").length, 1);
assert.strictEqual(R.comments.update(ME, extra, { status: "gap", text: "rewritten" }, true).text, "Fine text");
throws(() => R.comments.remove("other", extra, false), "not_yours");

throws(() => R.responses.set(ME, "b".repeat(32), {}), "not_yours");
throws(() => R.responses.set(ME, ME, { group: "Hackers" }), "invalid_group");
throws(() => R.responses.set(ME, ME, { junk: 1 }), "invalid_field");
throws(() => R.responses.set(ME, ME, { a_nope: {} }), "invalid_field");
throws(() => R.responses.set(ME, ME, { ["a_" + cards.cards[0].id]: { r: "maybe" } }), "invalid_rating");
throws(() => R.responses.set(ME, ME, { ["a_" + cards.cards[0].id]: { txt: "x".repeat(2001) } }), "answer_too_long");
throws(() => R.responses.set(ME, ME, { ["a_" + cards.cards[0].id]: "text" }), "invalid_answer");
throws(() => R.responses.set(ME, ME, { ["a_" + cards.cards[0].id]: { conflict: true, conflictPlan: "ZZ" } }), "invalid_plan");
throws(() => R.live.set(ME, "state", { card: "UDF-vision" }, false), "facilitator_only");
throws(() => R.live.set(ME, "other", { card: "UDF-vision" }, true), "invalid_id");
throws(() => R.live.set(ME, "state", { card: "nope" }, true), "invalid_card");

console.log(`ok: ${n} comment targets, ${cards.cards.length} cards accepted; all refusal cases refused`);
