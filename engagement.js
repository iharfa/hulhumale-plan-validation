/* Engagement views: how the public's issues were gathered, grouped, and how they compare with the plans.
   All issue text is quoted from the engagement workbook and the feedback-analysis PDF. Links to plan
   responses are either documented (wording reused in a plan's issue table, or the engagement team's
   own plan tags) or labelled as proposed. Loaded after the main script; shares its globals. */
"use strict";
let FB = null, FBI = new Map(), FBM = {}, NOTE_USED = new Map(), GRP = {}, SUBS = {};
const GCOL = g => `var(--c${(g._i % 8) + 1})`;
const FBS = {sub: "", meetings: [], plan: "", q: "", sel: null, tab: "issues", nq: "", nmeet: "", nplan: "", basis: "both", weak: false};
const MEET_SHORT = {HDC: "HDC internal", INST: "Institutions", NGO: "NGOs & associations", STU: "Students", PUB1: "Public session 1", PUB2: "Public session 2"};
const PLAN_ORDER = ["SDMP", "LMP", "TMP", "EMP", "UDMP"];

(function injectStyles(){
  const css = `
  .eng-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0;background:var(--surface);border:1px solid var(--line);border-radius:var(--r);overflow:hidden}
  .eng-strip > div{padding:14px 16px;border-right:1px solid var(--line);position:relative}
  .eng-strip > div:last-child{border-right:0}
  .eng-strip b{display:block;font-family:var(--f-display);font-size:1.9rem;line-height:1.1;font-variant-numeric:tabular-nums}
  .eng-strip span{font-size:.85rem;color:var(--ink-2)}
  .eng-strip > div:not(:last-child)::after{content:"→";position:absolute;right:-9px;top:50%;transform:translateY(-50%);background:var(--surface);color:var(--accent);font-weight:700;z-index:1}
  .meet-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:10px}
  .meet{background:var(--surface);border:1px solid var(--line);border-top:3px solid var(--accent);border-radius:var(--r);padding:12px 14px;display:flex;flex-direction:column;gap:4px}
  .meet h4{margin:0;font-family:var(--f-display);font-size:1rem}
  .meet .muted{font-size:.82rem}
  .meet button{align-self:flex-start}
  .ana{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.4fr);gap:16px;align-items:start}
  .bars{display:flex;flex-direction:column;gap:8px}
  .barrow{display:grid;grid-template-columns:110px minmax(0,1fr) 48px;gap:10px;align-items:center;font-size:.88rem}
  .barrow .track{height:14px;background:var(--sunk);border-radius:3px;overflow:hidden}
  .barrow .track span{display:block;height:100%;background:var(--accent)}
  .barrow b{font-family:var(--f-mono);font-weight:500;text-align:right;font-variant-numeric:tabular-nums}
  .points{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:10px}
  .points .panel ul{margin:6px 0 0;padding-left:18px;font-size:.88rem;color:var(--ink-2)} .points .panel li{margin:3px 0}
  .points .panel h4{margin:0;font-family:var(--f-display);font-size:.95rem}
  .fb-wrap{display:grid;grid-template-columns:minmax(260px,1fr) minmax(0,1.6fr);gap:14px;align-items:start}
  .fb-detail{display:flex;flex-direction:column;gap:12px;padding:14px 16px}
  .fb-detail h3{font-size:1.15rem}
  .fb-lines{margin:0;padding-left:18px} .fb-lines li{margin:3px 0}
  .mchip{display:inline-flex;font-size:.74rem;font-weight:600;padding:2px 8px;border-radius:99px;background:var(--accent-soft);color:var(--ink);border:1px solid var(--line);white-space:nowrap}
  .note-card{border:1px solid var(--line);border-radius:var(--r);padding:8px 10px;font-size:.88rem;display:flex;flex-direction:column;gap:3px;background:var(--bg)}
  .note-card .meta{display:flex;flex-wrap:wrap;gap:6px;align-items:center;font-size:.76rem;color:var(--ink-3)}
  .fb-sec{display:flex;flex-direction:column;gap:6px}
  .fb-sec > h4{margin:0;font-size:.74rem;letter-spacing:.07em;text-transform:uppercase;color:var(--ink-3)}
  .resp-row{border:1px solid var(--line);border-left:4px solid var(--tc,var(--accent));border-radius:var(--r);padding:8px 10px;display:flex;flex-direction:column;gap:4px;font-size:.88rem}
  .resp-row.prop{border-left-style:dashed}
  .b-proposed{color:var(--c2);border-style:dashed} .b-proposed::before{background:transparent;border:1px dashed currentColor}
  .b-tagged{color:var(--accent)}
  .ntable td,.ntable th{font-size:.84rem}
  .grp-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:10px}
  .grp-card{background:var(--surface);border:1px solid var(--line);border-left:4px solid var(--gc);border-radius:var(--r);padding:12px 14px;display:flex;flex-direction:column;gap:8px}
  .grp-card h4{margin:0;font-family:var(--f-display);font-size:1rem}
  .sub-row{display:flex;flex-direction:column;gap:4px;border-top:1px dashed var(--line);padding-top:6px}
  .sub-row > button{all:unset;cursor:pointer;font-weight:600;font-size:.88rem} .sub-row > button:hover{color:var(--accent);text-decoration:underline}
  .sub-row .iss{display:flex;flex-wrap:wrap;gap:4px}
  .sub-row .iss button{font-size:.76rem;padding:2px 7px;border-radius:4px;border:1px solid var(--line);background:var(--bg);color:var(--ink-2);cursor:pointer}
  .sub-row .iss button:hover{border-color:var(--gc);color:var(--ink)}
  .ghead{padding:10px 14px 2px;font-size:.78rem;font-weight:700;color:var(--ink);border-left:4px solid var(--gc);margin-top:6px}
  .shead{padding:6px 14px 2px 22px;font-size:.72rem;font-weight:700;letter-spacing:.04em;color:var(--ink-3);text-transform:uppercase}
  .flow-legend-line{display:inline-block;width:22px;height:8px;border-radius:2px;vertical-align:middle;margin-right:4px}
  @media (max-width:860px){ .eng-strip{grid-template-columns:repeat(2,minmax(0,1fr))} .eng-strip > div:nth-child(2){border-right:0} .eng-strip > div:nth-child(2)::after{display:none} .ana,.fb-wrap{grid-template-columns:minmax(0,1fr)} }`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- data ---------- */
fetch("feedback.json").then(r => r.json()).then(j => {
  FB = j;
  FB.meetings.forEach(m => FBM[m.key] = m);
  FB.raw.forEach(r => FBI.set(r.id, r));
  (FB.grouping?.groups || []).forEach((g, gi) => { GRP[g.key] = g; g._i = gi; g.subs.forEach(sb => { SUBS[sb.key] = sb; sb._g = g; }); });
  FB.compiled.forEach(c => { FBI.set(c.id, c); c.rawMatches.forEach(m => { if (!NOTE_USED.has(m.raw)) NOTE_USED.set(m.raw, []); NOTE_USED.get(m.raw).push(c.id); }); });
  if (typeof S !== "undefined" && ["engagement", "public-issues", "flow"].includes(S.view)) render();
}).catch(() => {});

const fbLines = s => (s || "").split(/\s*\n\s*|\s+\/\s+/).map(x => x.trim()).filter(x => x && x !== "/");
const strongProps = c => c.proposals.filter(p => FBS.weak || p.conf !== "low");
function respPlans(c){
  const out = new Map();
  c.taggedPlans.forEach(k => out.set(k, "tagged"));
  (c.traces || []).forEach(t => out.set(t.plan, out.get(t.plan) === "tagged" ? "tagged" : "trace"));
  strongProps(c).forEach(p => { if (!out.has(p.plan)) out.set(p.plan, "proposed"); });
  (c.related || []).forEach(r => { if (!out.has(r.plan)) out.set(r.plan, "related"); });
  return out;
}

/* ---------- Engagement overview ---------- */
function vEngagement(){
  if (!FB) return `<div class="loading">Loading the engagement records…</div>`;
  const A = FB.analysis, maxc = Math.max(...A.byPlan.map(b => b.count));
  const linked = FB.compiled.filter(c => c.rawMatches.length).length;
  const noMatch = FB.compiled.filter(c => !respPlans(c).size);
  return `
  <div class="intro">
    <div>
      <div class="eyebrow">Stakeholder engagement · October 2025</div>
      <h2>What people told us, how it was grouped, and where the plans respond</h2>
      <p>Six engagement sessions produced ${fmt(FB.raw.length)} recorded notes. The planning team collated them into ${FB.compiled.length} issues, each listing the sessions it came from. Follow any issue back to the original notes, and forward to the plans.</p>
    </div>
    <div class="rule-box"><h3>Sources</h3><ul>
      <li><span class="mono">${esc(FB.sources.workbook)}</span>: the notes from each session and the collated list.</li>
      <li><span class="mono">${esc(FB.sources.analysis)}</span>: session dates, participants and the issue analysis.</li>
      <li>Issue wording is quoted as recorded, including spelling.</li></ul></div>
  </div>
  <div class="eng-strip" aria-label="From sessions to plans">
    <div><b>${FB.meetings.length}</b><span>engagement sessions · ${esc(A.totalParticipants.replace("TOTAL PARTICIPANTS REACHED - ", ""))} participants</span></div>
    <div><b>${fmt(FB.raw.length)}</b><span>notes recorded in the workbook</span></div>
    <div><b>${FB.compiled.length}</b><span>collated issues (${linked} reuse the wording of specific notes)</span></div>
    <div><b>5</b><span>masterplans compared · ${noMatch.length} issue${noMatch.length === 1 ? "" : "s"} with no clear match</span></div>
  </div>
  <section class="tier"><div class="tier-label"><h3>The sessions</h3><span class="muted">From the feedback analysis, page 2</span></div>
    <div class="meet-grid">${FB.meetings.map(m => { const n = FB.raw.filter(r => r.meeting === m.key).length, ci = FB.compiled.filter(c => c.meetings.includes(m.key)).length;
      return `<div class="meet"><h4>${esc(MEET_SHORT[m.key])}</h4><div class="muted">${esc(m.date)}</div><div>${esc(m.participants)}</div><div class="muted">${n} notes · in ${ci} collated issues</div><button class="linkbtn" data-fbmeet="${m.key}">See this session's notes</button></div>`; }).join("")}</div></section>
  ${groupingSection()}
  <section class="tier"><div class="tier-label"><h3>Issue journey</h3><span class="muted">sessions → collated issues → plans</span></div>
    <div class="toolbar"><div class="seg" role="group" aria-label="Plan links to show">
      <button data-fbbasis="both" aria-pressed="${FBS.basis === "both"}">Tags and proposed matches</button>
      <button data-fbbasis="tagged" aria-pressed="${FBS.basis === "tagged"}">Engagement team's plan tags only</button>
      <button data-fbbasis="proposed" aria-pressed="${FBS.basis === "proposed"}">Proposed matches only</button></div>
      <label class="toolbar" style="font-size:.88rem"><input type="checkbox" id="fbweak" ${FBS.weak ? "checked" : ""}> Include weak matches</label></div>
    <div class="flow-box" id="fbflow"></div>
    <div class="legend"><span><span class="flow-legend-line" style="background:var(--ink-3);opacity:.5"></span>Session → issue, from “From Which Meeting”</span>
      <span><span class="flow-legend-line" style="background:var(--accent)"></span>Issue → plan, from the plan tags on the notes it collates (or a documented trace)</span>
      <span><span class="flow-legend-line" style="border:1px dashed var(--c2)"></span>Issue → plan, proposed by shared words; not stated in any document</span>
      <span>Click any box or band to list its issues.</span></div>
    <div id="fbflowlist"></div></section>
  <section class="tier"><div class="tier-label"><h3>The analysis</h3><span class="muted">${esc(A.totalIssues)} · ${esc(A.crossCutting)}</span></div>
    <div class="ana"><div class="panel"><h4 style="margin:0 0 10px;font-family:var(--f-display)">Issues by plan (page 3)</h4><div class="bars">${A.byPlan.map(b => `<div class="barrow"><span>${esc(b.label)}</span><div class="track"><span style="width:${b.count / maxc * 100}%"></span></div><b>${b.count}</b></div>`).join("")}</div>
      <p class="muted" style="font-size:.8rem;margin:10px 0 0">The analysis counted 731 issues. The workbook holds the session notes (${fmt(FB.raw.length)}) and the collated list, not the coded 731, so these totals can't be traced item by item here.</p></div>
    <div class="points">${A.sections.map(s => `<div class="panel"><h4>${esc(s.plan)}</h4><div class="muted" style="font-size:.78rem">${esc(s.total || "")} · page ${s.page}</div><ul>${s.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul>${s.note ? `<div class="muted" style="font-size:.78rem;margin-top:4px">${esc(s.note)}</div>` : ""}</div>`).join("")}</div></div></section>
  ${noMatch.length ? `<section class="panel"><h3 style="font-size:1rem">Collated issues with no clear match in any plan</h3><p class="muted" style="font-size:.88rem;margin:4px 0 8px">Their notes carry no plan tag, no plan lists the same wording, and no plan response is a medium or strong word match${FBS.weak ? "" : " (weak matches are hidden)"}. Worth checking at the workshop.</p><ul>${noMatch.map(c => `<li><button class="linkbtn" data-fbopen="${c.id}" style="font-size:.92rem">${esc(c.summary)}</button></li>`).join("")}</ul></section>` : ""}`;
}
function groupingSection(withFlow = true){
  if (!FB.grouping) return "";
  return `<section class="tier"><div class="tier-label"><h3>The issues in ${FB.grouping.groups.length} groups</h3><span class="muted">${FB.grouping.groups.reduce((a, g) => a + g.subs.length, 0)} sub-groups · all ${FB.compiled.length} collated issues</span></div>
    <div class="note-why">${esc(FB.grouping.note)}</div>
    <div class="grp-grid">${FB.grouping.groups.map(g => `<div class="grp-card" style="--gc:${GCOL(g)}"><h4>${esc(g.name)} <span class="muted" style="font-weight:400;font-size:.82rem">· ${g.subs.reduce((a, s) => a + s.issues.length, 0)} issues</span></h4>
      ${g.subs.map(sb => `<div class="sub-row"><button data-fbsub="${sb.key}">${esc(sb.name)} <span class="muted" style="font-weight:400">· ${sb.issues.length}</span></button><div class="iss">${sb.issues.map(id => `<button data-fbopen="${id}" title="${esc(FBI.get(id).summary)}">${esc(trunc(FBI.get(id).summary.replace(/\s*\n\s*/g, " "), 34))}</button>`).join("")}</div></div>`).join("")}</div>`).join("")}</div>
    ${withFlow ? `<div class="tier-label" style="margin-top:6px"><h3 style="font-size:.95rem">Groups → sub-groups → plans</h3><span class="muted">Band width = number of issue links</span></div>
    <div class="flow-box" id="grpflow"></div><div id="grpflowlist"></div>` : ""}</section>`;
}
function drawGroupFlow(){
  const box = $("#grpflow"); if (!box || !FB.grouping) return;
  const segs = [];
  FB.compiled.forEach(c => {
    const sb = SUBS[c.group.sub], g = sb._g;
    segs.push({col: 0, from: g.key, to: sb.key, style: "stated", c: c.id});
    const rp = respPlans(c);
    if (!rp.size) segs.push({col: 1, from: sb.key, to: "__none", style: "none", c: c.id});
    rp.forEach((how, k) => segs.push({col: 1, from: sb.key, to: k, style: how === "proposed" ? "proposed" : "stated", c: c.id}));
  });
  const cols = [
    FB.grouping.groups.map(g => ({id: g.key, label: g.name, color: GCOL(g)})),
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
    [...PLAN_ORDER.map(k => ({id: k, label: FB.planNames[k], color: `var(--${k.toLowerCase()})`})), {id: "__none", label: "No clear match", color: "var(--none)"}],
  ];
  drawSankeyN(box, cols, segs, ["GROUPS", "SUB-GROUPS", "PLANS"], [0.22, 0.50, 0.78], (sel, title) => {
    const ids = [...new Set(sel.map(u => u.c))];
    $("#grpflowlist").innerHTML = `<div class="flow-list"><h3>${esc(title)} <span class="muted">· ${ids.length} collated issue${ids.length === 1 ? "" : "s"}</span></h3><ol>${ids.map(id => `<li><button data-fbopen="${id}">${esc(FBI.get(id).summary)}</button> <span class="muted" style="font-size:.8rem">${esc(SUBS[FBI.get(id).group.sub].name)}</span></li>`).join("")}</ol></div>`;
  });
}
/* Generic multi-column Sankey. cols: [[{id,label,color,grp?}]...]; segs: [{col, from, to, c, ...}], col = index of the left column.
   Links between the same two nodes are merged into one band; bands take the colour of the node they leave;
   columns after the first are ordered to reduce crossings (nodes whose id starts with "__" stay last; nodes
   sharing a grp stay together). Hover a node to highlight everything connected to it; click to list it. */
function drawSankeyN(box, cols, segs, heads, xs, onSelect){
  const used = cols.map((nodes, ci) => nodes.filter(n => segs.some(s => (s.col === ci && s.from === n.id) || (s.col === ci - 1 && s.to === n.id))).map(n => ({...n})));
  used.forEach((nodes, ci) => nodes.forEach(n => { n.inU = segs.filter(s => s.col === ci - 1 && s.to === n.id).length; n.outU = segs.filter(s => s.col === ci && s.from === n.id).length; }));
  // order columns 1.. by the average position of the nodes feeding them
  for (let ci = 1; ci < used.length; ci++){
    const prev = new Map(used[ci - 1].map((n, i) => [n.id, i]));
    used[ci].forEach((n, i) => {
      const inc = segs.filter(s => s.col === ci - 1 && s.to === n.id);
      n.bary = inc.length ? inc.reduce((a, s) => a + prev.get(s.from), 0) / inc.length : 1e6 + i;
      if (n.id.startsWith("__")) n.bary = 2e6 + i;
    });
    if (used[ci].some(n => n.grp)){
      const gb = {}; used[ci].forEach(n => { if (n.grp && !n.id.startsWith("__")) (gb[n.grp] ||= []).push(n.bary); });
      const gm = Object.fromEntries(Object.entries(gb).map(([g, a]) => [g, a.reduce((x, y) => x + y, 0) / a.length]));
      used[ci].sort((a, b) => (a.id.startsWith("__") - b.id.startsWith("__")) || ((gm[a.grp] ?? a.bary) - (gm[b.grp] ?? b.bary)) || a.bary - b.bary);
    } else used[ci].sort((a, b) => a.bary - b.bary);
  }
  const W = Math.max(1100, box.clientWidth - 2), padT = 32, minH = 14, nw = 12;
  const X = xs.map(x => Math.round(W * x));
  const rows = Math.max(...used.map(a => a.length));
  const gaps = used.map(a => a.length > 25 ? 7 : 14);
  const H = Math.max(480, rows * 28 + 60);
  const tot = Math.max(...used.map(a => a.reduce((t, n) => t + Math.max(n.inU, n.outU), 0)));
  const k = Math.max(1.5, Math.min(18, (H - padT - rows * (Math.min(...gaps) + minH)) / tot));
  let bottom = 0;
  used.forEach((nodes, ci) => { let y = padT; nodes.forEach(n => { n.h = Math.max(minH, Math.max(n.inU, n.outU) * k); n.y = y; y += n.h + gaps[ci]; }); bottom = Math.max(bottom, y); });
  const pos = used.map(nodes => new Map(nodes.map((n, i) => [n.id, i])));
  const nodeBy = used.map(nodes => new Map(nodes.map(n => [n.id, n])));
  // merge links between the same pair of nodes
  const bands = new Map();
  segs.forEach(s => { const key = s.col + "|" + s.from + "|" + s.to; if (!bands.has(key)) bands.set(key, {col: s.col, from: s.from, to: s.to, n: 0, none: true}); const b = bands.get(key); b.n++; if (s.style !== "none") b.none = false; });
  const list = [...bands.values()].sort((a, b) => a.col - b.col || pos[a.col].get(a.from) - pos[b.col].get(b.from) || pos[a.col + 1].get(a.to) - pos[b.col + 1].get(b.to));
  const oOut = used.map(nodes => new Map(nodes.map(n => [n.id, n.y + Math.max(0, (n.h - n.outU * k) / 2)])));
  const oIn = used.map(nodes => new Map(nodes.map(n => [n.id, n.y + Math.max(0, (n.h - n.inU * k) / 2)])));
  // incoming bands are stacked in the order of their source so they don't cross at the node
  const inOrder = [...list].sort((a, b) => a.col - b.col || pos[a.col + 1].get(a.to) - pos[b.col + 1].get(b.to) || pos[a.col].get(a.from) - pos[b.col].get(b.from));
  const yIn = new Map(); inOrder.forEach(b => { const y = oIn[b.col + 1].get(b.to); yIn.set(b, y); oIn[b.col + 1].set(b.to, y + b.n * k); });
  let svg = "";
  list.forEach(b => {
    const t = b.n * k, y0 = oOut[b.col].get(b.from), y1 = yIn.get(b);
    oOut[b.col].set(b.from, y0 + t);
    const x0 = X[b.col] + nw, x1 = X[b.col + 1], cx = (x0 + x1) / 2;
    const color = b.none ? "var(--none)" : nodeBy[b.col].get(b.from).color;
    const d = `M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1} L${x1},${y1 + t} C${cx},${y1 + t} ${cx},${y0 + t} ${x0},${y0 + t} Z`;
    svg += `<path class="lk" d="${d}" fill="${color}" fill-opacity="${b.none ? ".28" : ".42"}" data-col="${b.col}" data-from="${esc(b.from)}" data-to="${esc(b.to)}"><title>${esc(nodeBy[b.col].get(b.from).label)} → ${esc(nodeBy[b.col + 1].get(b.to).label)}: ${b.n}</title></path>`;
  });
  const fit = (t, px) => { const m = Math.floor(px / 6.2); return t.length > m ? t.slice(0, m - 1) + "…" : t; };
  used.forEach((nodes, ci) => nodes.forEach(n => {
    const last = ci === used.length - 1, first = ci === 0;
    const tx = first ? X[ci] - 7 : X[ci] + nw + 7, anchor = first ? "end" : "start";
    const room = first ? X[ci] - 14 : (last ? W - X[ci] - 26 : X[ci + 1] - X[ci] - 34);
    const ty = n.y + Math.min(n.h / 2, 12) + 4;
    svg += `<g class="nd" data-colnode="${ci}" data-id="${esc(n.id)}"><rect x="${X[ci]}" y="${n.y}" width="${nw}" height="${n.h}" rx="3" fill="${n.color}"></rect><text x="${tx}" y="${ty}" text-anchor="${anchor}" style="font-size:12px;paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round">${esc(fit(n.label, room))}</text><title>${esc(n.label)}</title></g>`;
  }));
  box.innerHTML = `<svg viewBox="0 0 ${W} ${bottom + 12}" width="${W}" height="${bottom + 12}" role="img" aria-label="${esc(heads.join(" to "))}">${heads.map((h, i) => `<text class="colh" x="${i === 0 ? X[i] + nw : X[i]}" y="16" text-anchor="${i === 0 ? "end" : "start"}">${esc(h)}</text>`).join("")}${svg}</svg>`;
  const selectFor = el => {
    if (el.dataset.colnode != null){ const ci = +el.dataset.colnode, id = el.dataset.id; return {sel: segs.filter(s => (s.col === ci && s.from === id) || (s.col === ci - 1 && s.to === id)), title: nodeBy[ci].get(id).label}; }
    const ci = +el.dataset.col; return {sel: segs.filter(s => s.col === ci && s.from === el.dataset.from && s.to === el.dataset.to), title: `${nodeBy[ci].get(el.dataset.from).label} → ${nodeBy[ci + 1].get(el.dataset.to).label}`};
  };
  const highlight = sel => {
    const cs = new Set(sel.map(s => s.c));
    const on = new Set(segs.filter(s => cs.has(s.c)).map(s => s.col + "|" + s.from + "|" + s.to));
    box.classList.add("has-sel");
    box.querySelectorAll(".lk").forEach(p => p.classList.toggle("on", on.has(p.dataset.col + "|" + p.dataset.from + "|" + p.dataset.to)));
    const nodesOn = new Set(); segs.filter(s => cs.has(s.c)).forEach(s => { nodesOn.add(s.col + ":" + s.from); nodesOn.add((s.col + 1) + ":" + s.to); });
    box.querySelectorAll(".nd").forEach(g => g.style.opacity = nodesOn.has(g.dataset.colnode + ":" + g.dataset.id) ? "1" : ".35");
  };
  const clear = () => { box.classList.remove("has-sel"); box.querySelectorAll(".lk").forEach(p => p.classList.remove("on")); box.querySelectorAll(".nd").forEach(g => g.style.opacity = ""); };
  let pinned = null;
  box.onmouseover = e => { const el = e.target.closest(".nd,.lk"); if (el && !pinned) highlight(selectFor(el).sel); };
  box.onmouseout = e => { if (!pinned && !e.relatedTarget?.closest?.(".nd,.lk")) clear(); };
  box.onclick = e => {
    const el = e.target.closest("[data-colnode],[data-col]");
    if (!el){ pinned = null; clear(); return; }
    const r = selectFor(el); pinned = r; highlight(r.sel); onSelect(r.sel, r.title);
  };
}

function drawFbFlow(){
  const box = $("#fbflow"); if (!box || !FB) return;
  const units = [];
  for (const c of FB.compiled){
    const ms = c.meetings.length ? c.meetings : ["__nomeet"];
    ms.forEach(m => units.push({l: m, m: c.id, r: null, style: "stated"}));
    const rp = respPlans(c); let any = false;
    rp.forEach((how, k) => {
      if (FBS.basis === "tagged" && how === "proposed") return;
      if (FBS.basis === "proposed" && how !== "proposed" && !strongProps(c).some(p => p.plan === k)) return;
      const style = (FBS.basis === "proposed") ? "proposed" : (how === "proposed" ? "proposed" : "stated");
      units.push({l: null, m: c.id, r: k, style}); any = true;
    });
    if (!any) units.push({l: null, m: c.id, r: "__none", style: "none"});
  }
  const L = [...FB.meetings.map(m => ({id: m.key, label: MEET_SHORT[m.key]})), ...(units.some(u => u.l === "__nomeet") ? [{id: "__nomeet", label: "Session not recorded"}] : [])];
  const M = FB.compiled.map(c => ({id: c.id, label: c.summary.replace(/\s*\n\s*/g, " ")}));
  const R = [...PLAN_ORDER.map(k => ({id: k, label: FB.planNames[k], color: `var(--${k.toLowerCase()})`})), {id: "__none", label: FBS.basis === "tagged" ? "No plan tag" : "No clear match", color: "var(--none)"}];
  const cnt = (arr, key) => { const m = new Map(); units.forEach(u => { if (u[key] != null) m.set(u[key], (m.get(u[key]) || 0) + 1); }); arr.forEach(n => n.u = m.get(n.id) || 0); };
  cnt(L, "l"); cnt(R, "r");
  M.forEach(n => { n.inU = units.filter(u => u.m === n.id && u.l != null).length; n.outU = units.filter(u => u.m === n.id && u.r != null).length; });
  const Rv = R.filter(n => n.u);
  const W = Math.max(1100, box.clientWidth - 2), gap = 4, padT = 30, minH = 12;
  const cols = [Math.round(W * 0.15), Math.round(W * 0.45), Math.round(W * 0.70)], nw = 10;
  const H = Math.max(600, M.length * 22 + 60);
  const tot = Math.max(L.reduce((a, n) => a + n.u, 0), M.reduce((a, n) => a + Math.max(n.inU, n.outU), 0), Rv.reduce((a, n) => a + n.u, 0));
  const k = Math.max(1.2, (H - padT - M.length * (gap + minH)) / tot);
  const place = (arr, hf, g) => { let y = padT; arr.forEach(n => { n.h = Math.max(minH, hf(n) * k); n.y = y; y += n.h + g; }); return y; };
  const yL = place(L, n => n.u, 14), yM = place(M, n => Math.max(n.inU, n.outU), gap), yR = place(Rv, n => n.u, 14);
  const totalH = Math.max(yL, yM, yR) + 12;
  const offL = new Map(L.map(n => [n.id, n.y])), offMi = new Map(M.map(n => [n.id, n.y])), offMo = new Map(M.map(n => [n.id, n.y])), offR = new Map(Rv.map(n => [n.id, n.y]));
  const Mi = new Map(M.map(n => [n.id, n])), Li = new Map(L.map(n => [n.id, n])), Ri = new Map(Rv.map(n => [n.id, n]));
  const band = (x0, y0, x1, y1, t, color, style, attrs, tip) => {
    const cx = (x0 + x1) / 2, th = Math.max(t, 1);
    const d = `M${x0},${y0} C${cx},${y0} ${cx},${y1} ${x1},${y1} L${x1},${y1 + th} C${cx},${y1 + th} ${cx},${y0 + th} ${x0},${y0 + th} Z`;
    const st = style === "proposed" ? `fill="${color}" fill-opacity=".12" stroke="${color}" stroke-dasharray="3 3" stroke-width=".8"` : `fill="${color}" fill-opacity="${style === "none" ? ".3" : ".4"}"`;
    return `<path class="lk" d="${d}" ${st} ${attrs}><title>${esc(tip)}</title></path>`;
  };
  let svg = "";
  units.filter(u => u.l != null).sort((a, b) => L.findIndex(n => n.id === a.l) - L.findIndex(n => n.id === b.l) || M.findIndex(n => n.id === a.m) - M.findIndex(n => n.id === b.m)).forEach(u => {
    const y0 = offL.get(u.l), y1 = offMi.get(u.m); offL.set(u.l, y0 + k); offMi.set(u.m, y1 + k);
    svg += band(cols[0] + nw, y0, cols[1], y1, k, "var(--ink-3)", "stated", `data-l="${u.l}" data-m="${u.m}"`, `${Li.get(u.l).label} → ${Mi.get(u.m).label}`);
  });
  units.filter(u => u.r != null).sort((a, b) => M.findIndex(n => n.id === a.m) - M.findIndex(n => n.id === b.m) || Rv.findIndex(n => n.id === a.r) - Rv.findIndex(n => n.id === b.r)).forEach(u => {
    const y0 = offMo.get(u.m), y1 = offR.get(u.r); offMo.set(u.m, y0 + k); offR.set(u.r, y1 + k);
    svg += band(cols[1] + nw, y0, cols[2], y1, k, Ri.get(u.r).color, u.style, `data-m="${u.m}" data-r="${u.r}"`, `${Mi.get(u.m).label} → ${Ri.get(u.r).label}${u.style === "proposed" ? " (proposed)" : ""}`);
  });
  const fit = (s, px) => { const max = Math.floor(px / 6.1); return s.length > max ? s.slice(0, max - 1) + "…" : s; };
  L.forEach(n => svg += `<g class="nd" data-l="${n.id}"><rect x="${cols[0]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="var(--accent)"></rect><text x="${cols[0] - 6}" y="${n.y + Math.min(n.h / 2, 12) + 4}" text-anchor="end">${esc(n.label)}</text><text class="sub" x="${cols[0] - 6}" y="${n.y + Math.min(n.h / 2, 12) + 18}" text-anchor="end">${n.u} issues</text></g>`);
  M.forEach(n => svg += `<g class="nd" data-m="${n.id}"><rect x="${cols[1]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="var(--ink-2)"></rect><text x="${cols[1] + nw + 5}" y="${n.y + n.h / 2 + 4}" style="font-size:11px">${esc(fit(n.label, cols[2] - cols[1] - 30))}</text><title>${esc(n.label)}</title></g>`);
  Rv.forEach(n => svg += `<g class="nd" data-r="${n.id}"><rect x="${cols[2]}" y="${n.y}" width="${nw}" height="${n.h}" rx="2" fill="${n.color}"></rect><text x="${cols[2] + nw + 8}" y="${n.y + Math.min(n.h / 2, 12) + 4}">${esc(fit(n.label, W - cols[2] - 30))}</text><text class="sub" x="${cols[2] + nw + 8}" y="${n.y + Math.min(n.h / 2, 12) + 18}">${n.u} issue${n.u === 1 ? "" : "s"}</text></g>`);
  box.innerHTML = `<svg viewBox="0 0 ${W} ${totalH}" width="${W}" height="${totalH}" role="img" aria-label="Engagement sessions to collated issues to plans">
    <text class="colh" x="${cols[0] + nw}" y="16" text-anchor="end">SESSIONS</text><text class="colh" x="${cols[1]}" y="16">COLLATED ISSUES (${M.length})</text><text class="colh" x="${cols[2]}" y="16">PLANS</text>${svg}</svg>`;
  box.classList.remove("has-sel");
  box.onclick = e => {
    const el = e.target.closest("[data-l],[data-m],[data-r]"); if (!el) return;
    const {l, m, r} = el.dataset;
    if (m && !l && !r && el.classList.contains("nd")) return fbOpen(m);
    box.classList.add("has-sel");
    let ids;
    if (l) ids = units.filter(u => u.l === l && (!m || u.m === m)).map(u => u.m);
    else if (r) ids = units.filter(u => u.r === r && (!m || u.m === m)).map(u => u.m);
    else ids = [m];
    ids = [...new Set(ids)];
    box.querySelectorAll(".lk").forEach(x => x.classList.toggle("on", ids.includes(x.dataset.m)));
    const title = [l && Li.get(l).label, r && Ri.get(r).label].filter(Boolean).join(" · ") || Mi.get(m).label;
    $("#fbflowlist").innerHTML = `<div class="flow-list"><h3>${esc(title)} <span class="muted">· ${ids.length} collated issue${ids.length === 1 ? "" : "s"}</span></h3><ol>${ids.map(id => { const c = FBI.get(id); const how = r ? respPlans(c).get(r) : null;
      const pr = r ? strongProps(c).filter(p => p.plan === r) : [];
      return `<li><button data-fbopen="${id}">${esc(c.summary)}</button> ${how === "tagged" ? `<span class="basis b-tagged">Plan tag on notes</span>` : how === "trace" ? `<span class="basis b-action">Documented trace</span>` : how === "proposed" ? `<span class="basis b-proposed">Proposed</span>` : ""}${pr.length ? `<div class="muted" style="font-size:.8rem">${pr.map(p => { const n = N.get(p.target); return n ? esc((n.code ? n.code + " " : "") + trunc(n.title || n.text, 70)) : ""; }).join(" · ")}</div>` : ""}</li>`; }).join("")}</ol></div>`;
  };
}

/* ---------- Public issues browser ---------- */
function vPublic(){
  if (!FB) return `<div class="loading">Loading the engagement records…</div>`;
  const tabs = `<div class="seg" role="group" aria-label="View"><button data-fbtab="issues" aria-pressed="${FBS.tab === "issues"}">Collated issues (${FB.compiled.length})</button><button data-fbtab="notes" aria-pressed="${FBS.tab === "notes"}">All session notes (${fmt(FB.raw.length)})</button></div>`;
  if (FBS.tab === "notes") return `<div class="toolbar">${tabs}</div>${notesHTML()}`;
  const mchips = FB.meetings.map(m => `<button class="chip" data-fbm="${m.key}" aria-pressed="${FBS.meetings.includes(m.key)}" style="${FBS.meetings.includes(m.key) ? "background:var(--accent);color:var(--accent-ink)" : ""}">${esc(MEET_SHORT[m.key])}</button>`).join("");
  return `<div class="toolbar">${tabs}</div>
  <div><h2 style="font-size:1.4rem">How the public's issues were collated</h2><p class="muted" style="max-width:85ch;margin:4px 0 0">Each collated issue lists the sessions it came from. Open one to see the session notes it was built from and the plan responses it can be compared with.</p></div>
  <div class="fb-wrap">
    <div class="pane" style="position:sticky"><div class="ph"><input class="input" id="fbq" type="search" placeholder="Filter collated issues" value="${esc(FBS.q)}">
      <div class="chips">${mchips}</div>
      <select class="input" id="fbplan"><option value="">Any plan</option>${PLAN_ORDER.map(k => `<option value="${k}" ${FBS.plan === k ? "selected" : ""}>${esc(FB.planNames[k])}</option>`).join("")}<option value="__none" ${FBS.plan === "__none" ? "selected" : ""}>No clear match in any plan</option></select></div>
      <div class="pb" id="fblist"></div></div>
    <div class="pane" style="position:static;max-height:none"><div id="fbdetail"></div></div>
  </div>`;
}
function drawFbList(){
  const el = $("#fblist"); if (!el) return;
  const q = FBS.q.toLowerCase().trim();
  const list = FB.compiled.filter(c => {
    if (q && !(c.summary + " " + c.details + " " + c.solution).toLowerCase().includes(q)) return false;
    if (FBS.meetings.length && !FBS.meetings.some(m => c.meetings.includes(m))) return false;
    const rp = respPlans(c);
    if (FBS.plan === "__none" && rp.size) return false;
    if (FBS.plan && FBS.plan !== "__none" && !rp.has(FBS.plan)) return false;
    return true;
  });
  const row = c => { const nc = comments.filter(x => x.target === "FB:" + c.id).length;
    return `<button class="row" data-fbsel="${c.id}" aria-selected="${FBS.sel === c.id}"><span class="n" style="min-width:22px">${esc(c.n)}</span><span class="t">${esc(c.summary)}<br><span class="muted" style="font-size:.76rem">${c.meetings.length ? c.meetings.map(m => MEET_SHORT[m]).join(" · ") : "Session not recorded"}</span></span>${nc ? `<span class="n">💬${nc}</span>` : ""}</button>`; };
  if (!FB.grouping){ el.innerHTML = list.map(row).join("") || `<div class="empty">No collated issues match.</div>`; return; }
  const keep = new Set(list.filter(c => !FBS.sub || c.group.sub === FBS.sub).map(c => c.id));
  let html = FBS.sub ? `<div class="toolbar" style="padding:8px 14px"><span class="mchip">${esc(SUBS[FBS.sub].name)}</span><button class="linkbtn" data-fbsub="">Show all groups</button></div>` : "";
  FB.grouping.groups.forEach(g => {
    const subs = g.subs.filter(sb => sb.issues.some(id => keep.has(id)));
    if (!subs.length) return;
    html += `<div class="ghead" style="--gc:${GCOL(g)}">${esc(g.name)}</div>`;
    subs.forEach(sb => { html += `<div class="shead">${esc(sb.name)}</div>` + sb.issues.filter(id => keep.has(id)).map(id => row(FBI.get(id))).join(""); });
  });
  el.innerHTML = html || `<div class="empty">No collated issues match.</div>`;
}
function drawFbDetail(){
  const el = $("#fbdetail"); if (!el) return;
  const c = FBI.get(FBS.sel);
  if (!c){ el.innerHTML = `<div class="empty">Pick a collated issue to see where it came from and how the plans compare.</div>`; return; }
  const notes = c.rawMatches.map(m => ({r: FBI.get(m.raw), shared: m.shared}));
  const otherNotes = FB.raw.filter(r => c.meetings.includes(r.meeting) && !c.rawMatches.some(m => m.raw === r.id));
  const byPlan = {};
  strongProps(c).forEach(p => (byPlan[p.plan] ||= []).push(p));
  const tagSet = new Set(c.taggedPlans);
  el.innerHTML = `<div class="fb-detail">
    <div class="toolbar"><span class="eyebrow">Collated issue ${esc(c.n)}</span>${c.type ? `<span class="kind">${esc(c.type)}</span>` : ""}</div>
    <h3>${esc(c.summary)}</h3>
    ${c.details ? `<ul class="fb-lines">${fbLines(c.details).map(l => `<li>${esc(l)}</li>`).join("")}</ul>` : ""}
    ${c.solution ? `<div class="fb-sec"><h4>Solutions proposed by stakeholders</h4><ul class="fb-lines">${fbLines(c.solution).map(l => `<li>${esc(l)}</li>`).join("")}</ul></div>` : ""}
    ${c.group ? (() => { const sb = SUBS[c.group.sub], g = sb._g, th = Object.entries(c.group.noteThemes);
      return `<div class="fb-sec"><h4>Workshop group</h4><div style="font-size:.92rem"><span class="mchip" style="border-left:4px solid ${GCOL(g)}">${esc(g.name)}</span> › <button class="linkbtn" data-fbsub="${sb.key}">${esc(sb.name)}</button></div>
        <div class="muted" style="font-size:.78rem">Placed by the tool for the workshop. ${th.length ? `Session themes on its notes: ${th.map(([t, n]) => `${esc(t)} (${n})`).join(", ")}${c.group.agrees ? " (matches the group)." : " (differs from the group; check this placement)."}` : "Its notes carry no session theme."}</div></div>`; })() : ""}
    <div class="fb-sec"><h4>Sessions</h4><div class="chips">${c.meetings.length ? c.meetings.map(m => `<span class="mchip">${esc(MEET_SHORT[m])} · ${esc(FBM[m].date.split(",")[0])}</span>`).join("") : `<span class="muted">Not recorded in the workbook</span>`}</div>${c.meetingCell ? `<div class="muted" style="font-size:.78rem">Recorded as: “${esc(c.meetingCell.replace(/\n/g, " "))}”</div>` : ""}</div>
    <div class="fb-sec"><h4>Built from these session notes · ${notes.length}</h4>
      ${notes.length ? notes.map(({r, shared}) => noteCard(r, shared)).join("") : `<div class="muted">No session note shares this issue's wording.</div>`}
      ${otherNotes.length ? `<details class="more"><summary>Other notes from the same sessions (${otherNotes.length})</summary><div class="fb-sec" style="margin-top:6px">${otherNotes.map(r => noteCard(r)).join("")}</div></details>` : ""}</div>
    <div class="fb-sec"><h4>Compared with the plans</h4>
      ${c.taggedPlans.length ? `<div style="font-size:.88rem"><span class="basis b-tagged">Plan tags on its notes</span> ${c.taggedPlans.map(k => esc(FB.planNames[k])).join(", ")}</div>` : `<div class="muted" style="font-size:.88rem">Its notes carry no plan tags.</div>`}
      ${(c.traces || []).map(t => { const pi = N.get(t.planIssue); return pi ? `<div class="resp-row" style="--tc:var(--${t.plan.toLowerCase()})"><div><span class="basis b-action">Documented trace</span> ${esc(FB.planNames[t.plan])} lists “${esc(pi.title)}” (${esc(pi.loc)})</div>${pi.links.length ? `<div>${pi.links.map(l => { const n = N.get(l); return n ? `<button class="linkbtn" data-open-any="${esc(l)}">${esc((n.code ? n.code + " " : "") + (n.title || n.text))}</button>` : ""; }).join(" · ")}</div>` : ""}</div>` : ""; }).join("")}
      ${Object.keys(byPlan).length ? PLAN_ORDER.filter(k => byPlan[k]).map(k => byPlan[k].map(p => { const n = N.get(p.target); if (!n) return "";
        return `<div class="resp-row prop" style="--tc:var(--${k.toLowerCase()})"><div class="toolbar"><span class="pchip" data-p="${k}">${esc(SHORT[k])}</span><span class="basis b-proposed">Proposed · ${p.conf} match</span>${tagSet.has(k) ? `<span class="basis b-tagged">Plan tagged on notes</span>` : ""}</div>
          <div class="crumb">${crumbHTML(n)}</div><button class="linkbtn" data-open-any="${esc(n.id)}" style="color:var(--ink);font-size:.9rem;text-align:left"><span class="code">${esc(n.code)}</span>${esc(n.title || n.text)}</button>
          <div class="evid"><b>Shared words:</b> ${p.issueWords.map((w, i) => w.toLowerCase() === (p.targetWords[i] || "").toLowerCase() ? esc(w) : `${esc(w)} / ${esc(p.targetWords[i] || "")}`).join(", ")}</div></div>`; }).join("")).join("")
        : `<div class="note-why">No plan response shares this issue's headline words${FBS.weak ? "" : " (weak matches hidden)"}. This may be a gap.</div>`}
      ${(c.related || []).length ? `<div class="fb-sec" style="margin-top:6px"><h4>Related content in the plans</h4>${c.related.map(x => { const n = N.get(x.target); if (!n) return "";
        return `<div class="resp-row" style="--tc:var(--${x.plan.toLowerCase()})"><div class="toolbar"><span class="pchip" data-p="${x.plan}">${esc(SHORT[x.plan])}</span><span class="basis" style="color:var(--c4)">Related content</span>${c.taggedPlans.includes(x.plan) ? `<span class="basis b-tagged">Plan tagged on notes</span>` : ""}</div>
          <div class="crumb">${crumbHTML(n)}</div><button class="linkbtn" data-open-any="${esc(n.id)}" style="color:var(--ink);font-size:.9rem;text-align:left"><span class="code">${esc(n.code)}</span>${esc(n.title || n.text)}</button>
          <div class="evid"><b>Related words:</b> ${window.relatedEvidence ? relatedEvidence(x) : ""}</div></div>`; }).join("")}</div>` : ""}
      <div class="muted" style="font-size:.78rem">Proposed matches share words with the plan text; related content is found in a response's detail through groups of related words (listed under About this information). Neither is stated in any document; both need checking by the plan teams.</div></div>
    ${fbCommentBox("FB:" + c.id)}
  </div>`;
  wireFbComment(el, "FB:" + c.id);
}
function noteCard(r, shared){
  const used = (NOTE_USED.get(r.id) || []).filter(id => id !== FBS.sel);
  let sum = esc(r.summary), det = esc(r.details);
  (shared || []).forEach(s => { const e = esc(s); sum = sum.split(e).join(`<mark>${e}</mark>`); det = det.split(e).join(`<mark>${e}</mark>`); });
  return `<div class="note-card"><div class="meta"><span class="mchip">${esc(MEET_SHORT[r.meeting])}</span><span>${esc(r.sheet)} sheet, row ${r.row}</span>${r.type ? `<span class="kind">${esc(r.type)}</span>` : ""}${r.tags.length ? `<span>Tagged: ${esc(r.tags.join(", "))}</span>` : ""}${r.theme ? `<span>Theme: ${esc(r.theme)}</span>` : ""}</div>
    <div style="white-space:pre-line"><b>${sum}</b>${r.details ? `<br>${det}` : ""}</div>${r.solution ? `<div class="muted" style="white-space:pre-line">Suggested: ${esc(r.solution)}</div>` : ""}
    ${used.length ? `<div class="muted" style="font-size:.76rem">Also used in: ${used.map(id => `<button class="linkbtn" data-fbopen="${id}">${esc(FBI.get(id).summary)}</button>`).join(", ")}</div>` : ""}</div>`;
}
function notesHTML(){
  const q = FBS.nq.toLowerCase().trim();
  const list = FB.raw.filter(r => (!FBS.nmeet || r.meeting === FBS.nmeet) && (!FBS.nplan || (FBS.nplan === "__untagged" ? !r.tags.length : r.plans.includes(FBS.nplan))) && (!q || (r.summary + " " + r.details + " " + r.solution).toLowerCase().includes(q)));
  return `<div><h2 style="font-size:1.4rem">Every note recorded at the sessions</h2><p class="muted" style="margin:4px 0 0">As recorded in each session's sheet of the workbook, with the plan tags and themes the team gave them.</p></div>
  <div class="toolbar"><input class="input" id="nq" type="search" placeholder="Search notes" value="${esc(FBS.nq)}" style="max-width:320px">
    <select class="input" id="nmeet" style="width:auto"><option value="">All sessions</option>${FB.meetings.map(m => `<option value="${m.key}" ${FBS.nmeet === m.key ? "selected" : ""}>${esc(MEET_SHORT[m.key])}</option>`).join("")}</select>
    <select class="input" id="nplan" style="width:auto"><option value="">Any plan tag</option>${PLAN_ORDER.map(k => `<option value="${k}" ${FBS.nplan === k ? "selected" : ""}>${esc(FB.planNames[k])}</option>`).join("")}<option value="__untagged" ${FBS.nplan === "__untagged" ? "selected" : ""}>No plan tag</option></select>
    <span class="muted">${list.length} notes</span></div>
  <div class="tbl-wrap"><table class="ctable ntable"><thead><tr><th>Session</th><th>Note</th><th>Plan tags / theme</th><th>Suggested solution</th><th>Used in collated issue</th></tr></thead><tbody>
  ${list.map(r => `<tr><td style="white-space:nowrap">${esc(MEET_SHORT[r.meeting])}<div class="muted" style="font-size:.74rem">row ${r.row}</div></td><td style="min-width:260px;white-space:pre-line"><b>${esc(r.summary)}</b>${r.details ? `\n${esc(r.details)}` : ""}</td><td style="min-width:140px">${esc(r.tags.join(", "))}${r.theme ? `<div class="muted">${esc(r.theme)}</div>` : ""}</td><td style="min-width:200px;white-space:pre-line">${esc(r.solution)}</td><td style="min-width:160px">${(NOTE_USED.get(r.id) || []).map(id => `<button class="linkbtn" data-fbopen="${id}">${esc(FBI.get(id).summary)}</button>`).join("<br>") || `<span class="muted">–</span>`}</td></tr>`).join("")}
  </tbody></table></div>`;
}

/* ---------- comments on collated issues ---------- */
function fbCommentBox(target){
  const list = comments.filter(c => c.target === target).sort((a, b) => a.createdAt < b.createdAt ? -1 : 1);
  const body = list.map(cmtHTML).join("");
  if (!db) return `<div class="cbox"><h4>Comments</h4>${body}<div class="note-why">${window.claude && !window.claude.__web ? "Commenting needs you to open this page signed in to claude.ai." : "Commenting isn't switched on for this version yet."}</div></div>`;
  return `<div class="cbox"><h4>Comments ${list.length ? `<span class="muted">· ${list.length}</span>` : ""}</h4>${body}
    <label class="eyebrow" for="fbkind">Type of comment</label><select class="input" id="fbkind">${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("")}</select>
    <label class="eyebrow" for="fbtext">Your comment</label><textarea class="input" id="fbtext" placeholder="Is this issue captured correctly? Is a plan missing a response?"></textarea>
    <div class="toolbar"><button class="btn" id="fbsend" disabled>Post comment</button></div></div>`;
}
function wireFbComment(root, target){
  const ta = $("#fbtext", root), send = $("#fbsend", root); if (!ta) return;
  ta.addEventListener("input", () => send.disabled = ta.value.trim().length < 3);
  send.addEventListener("click", async () => {
    send.disabled = true;
    try { await db.collection("comments").add({target, plan: "FB", targetKind: "feedback", kind: $("#fbkind", root).value, text: ta.value.trim(), author: myId, createdAt: new Date().toISOString(), status: "open", matches: []}); ta.value = ""; toast("Comment posted"); }
    catch (e){ toast("Couldn't post the comment"); send.disabled = false; }
  });
}
window.fbTargetHTML = id => { const c = FB && FBI.get(String(id).replace(/^FB:/, "")); return c ? `<span class="mchip">Engagement</span> <button class="linkbtn" data-fbopen="${c.id}">${esc(c.summary)}</button><div class="muted" style="font-size:.76rem">Collated issue</div>` : esc(id); };

/* ---------- source check addition ---------- */
window.fbSourcesHTML = () => !FB ? "" : `${FB.relatedGroups ? `<div class="panel"><h3 style="font-size:1rem">Related words used to find related content</h3><p class="muted" style="font-size:.88rem;margin:4px 0 8px">${esc(FB.relatedNote)}</p>
  <dl class="kv">${Object.entries(FB.relatedGroups).map(([g, ws]) => `<dt>${esc(g)}</dt><dd>${esc(ws.join(", "))}</dd>`).join("")}</dl></div>` : ""}<div class="panel"><h3 style="font-size:1rem">Engagement records: things found while reading them (${FB.notes.length})</h3>
  <p class="muted" style="font-size:.88rem;margin:4px 0 8px">From <span class="mono">${esc(FB.sources.workbook)}</span> and <span class="mono">${esc(FB.sources.analysis)}</span>.</p>
  ${FB.notes.map(n => `<div class="inote"><span class="muted mono">•</span><div>${esc(n.note)}</div></div>`).join("")}</div>`;

/* ---------- navigation ---------- */
function fbOpen(id){ FBS.sel = id; FBS.tab = "issues"; if (S.view !== "public-issues") go("public-issues"); else render(); }
EXTRA_VIEWS.engagement = vEngagement;
EXTRA_VIEWS["public-issues"] = vPublic;
after.engagement = () => { drawGroupFlow(); drawFbFlow(); $("#fbweak")?.addEventListener("change", e => { FBS.weak = e.target.checked; drawFbFlow(); }); };
after["public-issues"] = () => {
  if (FBS.tab === "notes"){
    $("#nq")?.addEventListener("input", e => { FBS.nq = e.target.value; const y = scrollY; render(); scrollTo(0, y); $("#nq").focus(); $("#nq").setSelectionRange(FBS.nq.length, FBS.nq.length); });
    ["nmeet", "nplan"].forEach(id => $("#" + id)?.addEventListener("change", e => { FBS[id] = e.target.value; render(); }));
    return;
  }
  drawFbList(); drawFbDetail();
  $("#fbq")?.addEventListener("input", e => { FBS.q = e.target.value; drawFbList(); });
  $("#fbplan")?.addEventListener("change", e => { FBS.plan = e.target.value; drawFbList(); });
};
document.addEventListener("click", e => {
  const t = e.target.closest("button"); if (!t) return;
  const d = t.dataset;
  if (d.fbopen){ fbOpen(d.fbopen); }
  else if (d.fbsel){ FBS.sel = d.fbsel; document.querySelectorAll("#fblist .row").forEach(r => r.setAttribute("aria-selected", r.dataset.fbsel === FBS.sel)); drawFbDetail(); if (matchMedia("(max-width:860px)").matches) $("#fbdetail")?.scrollIntoView(); }
  else if (d.fbm){ FBS.meetings = FBS.meetings.includes(d.fbm) ? FBS.meetings.filter(x => x !== d.fbm) : [...FBS.meetings, d.fbm]; render(); }
  else if (d.fbtab){ FBS.tab = d.fbtab; render(); }
  else if (d.fbsub != null){ FBS.sub = d.fbsub; FBS.tab = "issues"; if (S.view !== "public-issues") go("public-issues"); else drawFbList(); }
  else if (d.fbbasis){ FBS.basis = d.fbbasis; document.querySelectorAll("[data-fbbasis]").forEach(b => b.setAttribute("aria-pressed", b.dataset.fbbasis === FBS.basis)); drawFbFlow(); }
  else if (d.fbmeet){ FBS.tab = "notes"; FBS.nmeet = d.fbmeet; go("public-issues"); }
});
const _fbRefresh = refreshComments;
refreshComments = function(){ _fbRefresh(); if (S.view === "public-issues" && FBS.tab === "issues" && document.activeElement?.id !== "fbtext"){ drawFbList(); drawFbDetail(); } };
