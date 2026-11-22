/* Issues → responses: the collated public engagement issues mapped to each plan's themes and responses.
   Solid bands are documented (the plan repeats the issue's wording and names actions); dashed bands are
   proposed word matches; issues the engagement team tagged to a plan with no matching response are shown
   as gaps. Loaded after engagement.js; shares its globals. */
"use strict";
if (!S.flowSrc) S.flowSrc = "public";
window.flowSrcToggle = () => `<div class="seg" role="group" aria-label="Which issues"><button data-flowsrc="public" aria-pressed="${S.flowSrc === "public"}">Public engagement issues</button><button data-flowsrc="plan" aria-pressed="${S.flowSrc === "plan"}">Each plan's own issue lists</button></div>`;
const RESP_LABEL = {EMP: "ACTIONS", SDMP: "OBJECTIVES", LMP: "OBJECTIVES", UDMP: "STRATEGIES", TMP: "STRATEGIC DIRECTIONS"};

function fbPlanUnits(k){
  const units = [];
  for (const c of FB.compiled){
    let n = 0;
    (c.traces || []).filter(t => t.plan === k).forEach(t => t.links.forEach(l => {
      const nd = N.get(l); if (!nd) return;
      units.push({c: c.id, m: nd._theme.id, r: l, style: "stated"}); n++;
    }));
    strongProps(c).filter(p => p.plan === k).forEach(p => {
      const nd = N.get(p.target);
      if (nd && !units.some(u => u.c === c.id && u.r === p.target)){ units.push({c: c.id, m: nd._theme.id, r: p.target, style: "proposed", conf: p.conf, words: p.issueWords}); n++; }
    });
    if (!n && c.taggedPlans.includes(k)) units.push({c: c.id, m: "__gap", r: null, style: "none"});
  }
  return units;
}

window.fbFlowView = function(){
  if (!FB) return `<div class="toolbar">${flowSrcToggle()}</div><div class="loading">Loading the engagement records…</div>`;
  if (!PLAN_ORDER.includes(S.flowPlan)) S.flowPlan = "EMP";
  const k = S.flowPlan, units = fbPlanUnits(k);
  const all = new Set(units.map(u => u.c));
  const gap = new Set(units.filter(u => u.m === "__gap").map(u => u.c));
  const stated = new Set(units.filter(u => u.style === "stated").map(u => u.c));
  const prop = new Set(units.filter(u => u.style === "proposed" && !stated.has(u.c)).map(u => u.c));
  const btn = PLAN_ORDER.map(p => `<button data-p="${p}" style="--pc:var(--${p.toLowerCase()})" aria-pressed="${p === k}" data-flowpick="${p}">${SHORT[p]}</button>`).join("");
  const parts = [stated.size ? `${stated.size} through wording the plan itself repeats` : "", prop.size ? `${prop.size} through proposed word matches` : "", gap.size ? `${gap.size} tagged to this plan by the engagement team with no matching response` : ""].filter(Boolean);
  return `<div class="toolbar">${flowSrcToggle()}</div>
  <div class="flow-head">
    <div><div class="eyebrow">Public engagement issues → responses</div><h2 style="font-size:1.5rem">${esc(FB.planNames[k])}</h2>
      <p>${all.size} of the ${FB.compiled.length} collated public issues connect to this plan${parts.length ? ": " + parts.join("; ") : ""}.</p>
      <p class="muted" style="font-size:.85rem">No document maps the collated public issues to objectives or actions. Solid bands are documented; dashed bands are proposals for the plan team to confirm.</p></div>
    <div class="seg" role="group" aria-label="Choose a plan">${btn}</div>
  </div>
  <label class="toolbar" style="font-size:.88rem"><input type="checkbox" id="fbpweak" ${FBS.weak ? "checked" : ""}> Include weak matches</label>
  <div class="flow-box" id="fbpflow"></div>
  <div class="legend"><span><b>Band width</b> = number of issue–response links.</span><span class="basis b-action">Documented: the plan repeats the wording</span><span class="basis b-proposed">Proposed by shared words</span><span class="basis b-none">Tagged to this plan, no matching response</span><span>Left column: the public issues in their workshop sub-groups. Click a box or band to list the issues; click a response to see it in the plan.</span></div>
  <div id="fbpflowlist"></div>`;
};

window.drawFbPlanFlow = function(){
  const box = $("#fbpflow"); if (!box || !FB) return;
  const k = S.flowPlan, p = P[k], units = fbPlanUnits(k);
  if (!units.length){ box.innerHTML = `<div class="empty">No collated public issue connects to this plan.</div>`; return; }
  const order = new Map(FB.compiled.map((c, i) => [c.id, i]));
  const subOf = id => FBI.get(id).group ? FBI.get(id).group.sub : id;
  const subOrder = new Map(Object.keys(SUBS).map((key, i) => [key, i]));
  units.forEach(u => u.l = subOf(u.c));
  const L = [...new Set(units.map(u => u.l))].sort((a, b) => (subOrder.get(a) ?? 999) - (subOrder.get(b) ?? 999))
    .map(id => SUBS[id] ? {id, label: SUBS[id].name, group: SUBS[id]._g.name, color: GCOL(SUBS[id]._g)} : {id, label: FBI.get(id).summary, group: "", color: "var(--ink-2)"});
  const M = p.themes.map(t => ({id: t.id, label: `${t.code} ${t.title}`, color: tcolor(t)}));
  if (units.some(u => u.m === "__gap")) M.push({id: "__gap", label: "No matching response found", color: "var(--none)"});
  const R = [...new Set(units.filter(u => u.r).map(u => u.r))].map(id => { const n = N.get(id); return {id, label: `${n.code ? n.code + " " : ""}${n.title || n.text}`, color: tcolor(n), th: n._theme._ci}; })
    .sort((a, b) => a.th - b.th || a.label.localeCompare(b.label, undefined, {numeric: true}));
  L.forEach(n => n.u = units.filter(u => u.l === n.id).length);
  R.forEach(n => n.u = units.filter(u => u.r === n.id).length);
  M.forEach(n => { n.inU = units.filter(u => u.m === n.id).length; n.outU = units.filter(u => u.m === n.id && u.r).length; });
  const Mv = M.filter(n => n.inU);
  const W = Math.max(1180, box.clientWidth - 2), padT = 30, minH = 12, gap = 4, nw = 10;
  const cols = [Math.round(W * 0.30), Math.round(W * 0.50), Math.round(W * 0.68)];
  const rows = Math.max(L.length, R.length, Mv.length);
  const H = Math.max(520, rows * 22 + 60);
  const tot = Math.max(L.reduce((a, n) => a + n.u, 0), Mv.reduce((a, n) => a + Math.max(n.inU, n.outU), 0), R.reduce((a, n) => a + n.u, 0));
  const kk = Math.max(1.5, Math.min(16, (H - padT - rows * (gap + minH)) / tot));
  const place = (arr, hf, g) => { let y = padT; arr.forEach(n => { n.h = Math.max(minH, hf(n) * kk); n.y = y; y += n.h + g; }); return y; };
  const totalH = Math.max(place(L, n => n.u, gap), place(Mv, n => Math.max(n.inU, n.outU), 10), place(R, n => n.u, gap)) + 12;
  const Li = new Map(L.map(n => [n.id, n])), Mi = new Map(Mv.map(n => [n.id, n])), Ri = new Map(R.map(n => [n.id, n]));
  const oL = new Map(L.map(n => [n.id, n.y])), oMi = new Map(Mv.map(n => [n.id, n.y])), oMo = new Map(Mv.map(n => [n.id, n.y])), oR = new Map(R.map(n => [n.id, n.y]));
  const band = (x0, y0, x1, y1, color, style, attrs, tip) => {
    const cx = (x0 + x1) / 2, th = kk;
    const d = `M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1} L${x1},${y1 + th} C${cx},${y1 + th} ${cx},${y0 + th} ${x0},${y0 + th} Z`;
    const st = style === "proposed" ? `fill="${color}" fill-opacity=".14" stroke="${color}" stroke-dasharray="3 3" stroke-width=".8"` : `fill="${color}" fill-opacity="${style === "none" ? ".3" : ".5"}"`;
    return `<path class="lk" d="${d}" ${st} ${attrs}><title>${esc(tip)}</title></path>`;
  };
  const SO = {stated: 0, proposed: 1, none: 2};
  const iL = new Map(L.map((n, i) => [n.id, i])), iM = new Map(Mv.map((n, i) => [n.id, i])), iR = new Map(R.map((n, i) => [n.id, i]));
  let svg = "";
  [...units].sort((a, b) => iL.get(a.l) - iL.get(b.l) || iM.get(a.m) - iM.get(b.m) || SO[a.style] - SO[b.style]).forEach(u => {
    const y0 = oL.get(u.l), y1 = oMi.get(u.m); oL.set(u.l, y0 + kk); oMi.set(u.m, y1 + kk);
    svg += band(cols[0] + nw, y0, cols[1], y1, Mi.get(u.m).color, u.style, `data-l="${esc(u.l)}" data-m="${esc(u.m)}"`, `${Li.get(u.l).label} → ${Mi.get(u.m).label}${u.style === "proposed" ? " (proposed)" : ""}`);
  });
  units.filter(u => u.r).sort((a, b) => iM.get(a.m) - iM.get(b.m) || iR.get(a.r) - iR.get(b.r) || SO[a.style] - SO[b.style]).forEach(u => {
    const y0 = oMo.get(u.m), y1 = oR.get(u.r); oMo.set(u.m, y0 + kk); oR.set(u.r, y1 + kk);
    svg += band(cols[1] + nw, y0, cols[2], y1, Ri.get(u.r).color, u.style, `data-l="${esc(u.l)}" data-m="${esc(u.m)}" data-r="${esc(u.r)}"`, `${Mi.get(u.m).label} → ${Ri.get(u.r).label}${u.style === "proposed" ? " (proposed)" : ""}`);
  });
  const fit = (s, px) => { const max = Math.floor(px / 6.1); return s.length > max ? s.slice(0, max - 1) + "…" : s; };
  L.forEach(n => svg += `<g class="nd" data-l="${esc(n.id)}"><rect x="${cols[0]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="${n.color}"></rect><text x="${cols[0] - 6}" y="${n.y + Math.min(n.h / 2, 10) + 4}" text-anchor="end" style="font-size:11.5px">${esc(fit(n.label, cols[0] - 12))}</text><title>${esc(n.group ? n.group + " › " + n.label : n.label)}</title></g>`);
  Mv.forEach(n => svg += `<g class="nd" data-m="${esc(n.id)}"><rect x="${cols[1]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="${n.color}"></rect><text x="${cols[1] + nw + 5}" y="${n.y - 3 > padT ? n.y - 3 : n.y + 10}" style="font-size:11px;font-weight:600">${esc(fit(n.label, cols[2] - cols[1] - 24))}</text><title>${esc(n.label)}</title></g>`);
  R.forEach(n => svg += `<g class="nd" data-r="${esc(n.id)}"><rect x="${cols[2]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="${n.color}"></rect><text x="${cols[2] + nw + 6}" y="${n.y + Math.min(n.h / 2, 10) + 4}" style="font-size:11.5px">${esc(fit(n.label, W - cols[2] - 24))}</text><title>${esc(n.label)}</title></g>`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${totalH}" width="${W}" height="${totalH}" role="img" aria-label="Public engagement issues to ${esc(FB.planNames[k])} themes and responses">
    <text class="colh" x="${cols[0] + nw}" y="16" text-anchor="end">PUBLIC ISSUE SUB-GROUPS (${L.length})</text><text class="colh" x="${cols[1]}" y="16">${esc(label(k, "theme").toUpperCase())}S</text><text class="colh" x="${cols[2]}" y="16">${RESP_LABEL[k]} (${R.length})</text>${svg}</svg>`;
  box.classList.remove("has-sel");
  box.onclick = e => {
    const el = e.target.closest("[data-c],[data-m],[data-r]"); if (!el) return;
    const {l, m, r} = el.dataset, isNode = el.classList.contains("nd");
    if (isNode && r) return openAny(r);
    const sel = units.filter(u => (!l || u.l === l) && (!m || u.m === m) && (!r || u.r === r));
    box.classList.add("has-sel");
    box.querySelectorAll(".lk").forEach(x => x.classList.toggle("on", sel.some(u => u.l === x.dataset.l && (!x.dataset.m || u.m === x.dataset.m) && (!x.dataset.r || u.r === x.dataset.r))));
    const byIssue = new Map(); sel.forEach(u => { if (!byIssue.has(u.c)) byIssue.set(u.c, []); byIssue.get(u.c).push(u); });
    const title = [m && Mi.get(m)?.label, r && Ri.get(r)?.label].filter(Boolean).join(" → ") || Li.get(l).label;
    $("#fbpflowlist").innerHTML = `<div class="flow-list"><h3>${esc(trunc(title, 150))} <span class="muted">· ${byIssue.size} issue${byIssue.size === 1 ? "" : "s"}</span></h3><ol>${[...byIssue].map(([cid, us]) => `<li><button data-fbopen="${cid}">${esc(FBI.get(cid).summary)}</button>
      ${us.map(u => u.r ? `<div style="font-size:.82rem">${u.style === "stated" ? `<span class="basis b-action">Documented</span>` : `<span class="basis b-proposed">Proposed · ${u.conf}</span>`} <button class="linkbtn" data-open-any="${esc(u.r)}">${esc(Ri.get(u.r).label)}</button>${u.words ? ` <span class="muted">shared: ${esc(u.words.slice(0, 5).join(", "))}</span>` : ""}</div>` : `<div style="font-size:.82rem"><span class="basis b-none">Tagged to this plan, no matching response</span></div>`).join("")}</li>`).join("")}</ol></div>`;
  };
};

document.addEventListener("click", e => {
  const t = e.target.closest("[data-flowsrc]"); if (!t) return;
  S.flowSrc = t.dataset.flowsrc; render();
});
document.addEventListener("change", e => { if (e.target.id === "fbpweak"){ FBS.weak = e.target.checked; render(); } });
