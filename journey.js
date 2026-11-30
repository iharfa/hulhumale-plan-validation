/* Public walkthrough: Home → What you told us → How it was grouped → How the plans respond → Have your say.
   Issue and plan text is quoted from the source documents. Issue→response and response→UDF links are either
   documented or labelled as proposed. Loaded last; shares globals with the main script and engagement.js. */
"use strict";
const RS = {plan: "EMP", weak: false};

(function styles(){
  const css = `
  .steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:10px;counter-reset:step}
  .step{background:var(--surface);border:1px solid var(--line);border-radius:var(--r);padding:14px 16px;display:flex;flex-direction:column;gap:6px;position:relative}
  .step::before{counter-increment:step;content:counter(step);position:absolute;top:12px;right:14px;font-family:var(--f-mono);color:var(--ink-3);font-size:.8rem}
  .step h3{font-size:1.02rem;padding-right:20px}
  .step b.big{font-family:var(--f-display);font-size:1.7rem;line-height:1;font-variant-numeric:tabular-nums}
  .step p{margin:0;color:var(--ink-2);font-size:.88rem}
  .step .btn{align-self:flex-start;margin-top:auto}
  .hier{display:flex;flex-direction:column;align-items:center;gap:8px;padding:6px 0 2px}
  .hier .doc{background:var(--surface);border:1px solid var(--line-strong);border-radius:var(--r);padding:10px 20px;text-align:center;color:var(--ink);font:inherit}
  .hier .doc:hover{border-color:var(--pc,var(--accent))}
  .hier .doc:active{transform:translateY(1px)}
  .hier .doc b{display:block;font-family:var(--f-display);font-size:1rem}
  .hier .doc.udf{border-color:var(--udf)} .hier .doc.udf b{color:var(--udf)}
  .hier .doc small{display:block;margin-top:2px;font-family:var(--f-mono);font-size:.74rem;color:var(--ink-3)}
  .hier .rel{font-family:var(--f-mono);font-size:.72rem;letter-spacing:.08em;text-transform:uppercase;color:var(--ink-3)}
  .hier .row4{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
  .hier .row4 .doc{border-top:3px solid var(--pc);min-width:120px}
  .subnav{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px}
  .subnav a{font-size:.84rem;font-weight:600;padding:4px 10px;border-radius:99px;border:1px solid var(--line);color:var(--ink-2);text-decoration:none;background:var(--surface)}
  .subnav a[aria-current="page"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
  .subnav span{font-size:.78rem;color:var(--ink-3);margin-right:4px}
  .lede{max-width:72ch;color:var(--ink-2);margin:6px 0 0}
  .b-related{color:var(--c4)}
  .callout{background:var(--accent-soft);border-radius:var(--r);padding:10px 14px;font-size:.9rem}
  /* ---------- home: fits one screen on desktop ---------- */
  main:has(.home){padding-bottom:16px}
  .home{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.08fr);grid-template-rows:auto auto;align-content:center;column-gap:clamp(24px,4vw,64px);row-gap:clamp(18px,4vh,44px);min-height:calc(100dvh - var(--hdr,58px) - 38px);align-items:center}
  .home-hero{display:flex;flex-direction:column;gap:clamp(12px,2.2vh,22px);min-width:0}
  .home-title{font-size:clamp(2rem,min(3.7vw,6.9vh),4rem);line-height:1.02;letter-spacing:-.03em;font-weight:700;margin:0;overflow-wrap:anywhere}
  .home-title span{display:block;color:var(--accent)}
  .home-lede{margin:0;max-width:52ch;font-size:clamp(1rem,.55vw + 1.3vh,1.15rem);line-height:1.55;color:var(--ink-2)}
  .home-cta{display:flex;gap:10px;flex-wrap:wrap}
  .home-btn{padding:11px 22px;font-size:1rem;white-space:nowrap}
  .home-flow{margin:0;min-width:0;display:flex;flex-direction:column;gap:8px}
  .hf{width:100%;height:auto;max-height:calc(100dvh - var(--hdr,58px) - 270px);min-height:240px;display:block;overflow:visible}
  .hf text{font-family:var(--f-body);font-size:12.5px;fill:var(--ink);paint-order:stroke;stroke:var(--bg);stroke-width:3px;stroke-linejoin:round}
  .hf .hf-head{font-family:var(--f-mono);font-size:10px;letter-spacing:.08em;fill:var(--ink-3)}
  .hf-band{opacity:.42;transition:opacity 160ms var(--ease-out,ease-out)}
  .hf.dim .hf-band{opacity:.1} .hf.dim .hf-band.on{opacity:.78}
  .hf-plan{cursor:pointer;outline:none} .hf-plan:hover text,.hf-plan:focus-visible text{fill:var(--accent);text-decoration:underline}
  .hf-plan:focus-visible rect{stroke:var(--accent);stroke-width:2}
  .home-flow figcaption{font-size:.82rem;color:var(--ink-3);line-height:1.45}
  .home-flow figcaption .linkbtn{font-size:.82rem}
  .home-steps{grid-column:1 / -1;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
  .home-step{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:12px;align-items:baseline;padding:12px 16px;background:var(--surface);border:1px solid var(--line);border-radius:12px;color:var(--ink);text-decoration:none;transition:transform 160ms var(--ease-out,ease-out),border-color 160ms var(--ease-out,ease-out)}
  .home-step:hover{transform:translateY(-2px);border-color:var(--accent)}
  .home-step:active{transform:translateY(0)}
  .home-step .hs-n{grid-row:1 / 3;align-self:center;font-family:var(--f-mono);font-size:.8rem;color:var(--accent-ink);background:var(--accent);width:26px;height:26px;border-radius:999px;display:grid;place-items:center}
  .home-step .hs-t{font-weight:600;font-size:.92rem;min-width:0}
  .home-step b{grid-column:2;font-family:var(--f-display);font-size:clamp(1.3rem,2.6vh,1.7rem);line-height:1.1;font-variant-numeric:tabular-nums}
  .home-step .hs-d{grid-column:2;font-size:.8rem;color:var(--ink-3)}
  /* entrance: the headline settles, then the flow draws left to right */
  @keyframes hm-up{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
  @keyframes hm-draw{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
  @keyframes hm-fade{from{opacity:0}to{opacity:1}}
  .home-hero > *{animation:hm-up 520ms var(--ease-out,cubic-bezier(.2,.7,.2,1)) both}
  .home-hero > :nth-child(2){animation-delay:90ms} .home-hero > :nth-child(3){animation-delay:180ms}
  .hf-l0{animation:hm-draw 900ms var(--ease-out,cubic-bezier(.2,.7,.2,1)) 150ms both}
  .hf-l1{animation:hm-draw 900ms var(--ease-out,cubic-bezier(.2,.7,.2,1)) 650ms both}
  .hf-node{animation:hm-fade 400ms ease-out 100ms both}
  .home-step{animation:hm-up 480ms var(--ease-out,cubic-bezier(.2,.7,.2,1)) both}
  .home-step:nth-child(2){animation-delay:60ms} .home-step:nth-child(3){animation-delay:120ms} .home-step:nth-child(4){animation-delay:180ms}
  @media (prefers-reduced-motion: reduce){.home-hero > *,.hf-l0,.hf-l1,.hf-node,.home-step{animation:none}.home-step,.hf-band{transition:none}}
  @media (max-width:900px){
    .home{grid-template-columns:minmax(0,1fr);grid-template-rows:auto;min-height:0}
    .hf{max-height:none}
    .home-steps{grid-template-columns:repeat(2,minmax(0,1fr))}
  }
  @media (max-width:600px){.hf text{font-size:17px;stroke-width:4px} .hf .hf-head{font-size:13px} .hf-node[data-n^="1:"] text{display:none}}
  @media (max-width:520px){.home-steps{grid-template-columns:minmax(0,1fr)}}
  `;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- section sub-navigation ---------- */
const SECTIONS = {
  overview: [["overview", "Vision & hierarchy"], ["browse", "Browse a plan"], ["search", "Search all plans"]],
  browse: "overview", search: "overview",
  say: [["say", "How to take part"], ["comments", "All comments"]],
  comments: "say",
};
const PARENT = {browse: "overview", search: "overview", comments: "say", engagement: "told"};
function subnavHTML(view){
  let items = SECTIONS[view]; if (typeof items === "string") items = SECTIONS[items];
  if (items) items = items.filter(([k]) => k !== "comments" || canEdit);   // the full comment list is facilitator-only
  if (!items || items.length < 2) return "";
  return `<nav class="subnav" aria-label="In this section">${items.map(([k, l]) => `<a href="#${k}" aria-current="${k === view ? "page" : "false"}">${esc(l)}</a>`).join("")}</nav>`;
}
const _baseRender = render;
render = function(){
  _baseRender();
  const sec = document.querySelector("#app > section.view");
  const sn = subnavHTML(S.view);
  if (sec && sn) sec.insertAdjacentHTML("afterbegin", sn);
  window.markNav?.(S.view === "engagement" ? "told" : S.view);
};

/* ---------- link helpers ---------- */
window.relatedEvidence = r => r.groups.map(h => `${esc(h.group)}: ${esc(h.issueWords.join(", "))} ~ ${esc(h.planWords.join(", "))}${h.where === "title" ? "" : ` <span class="muted">(in ${esc(h.where)})</span>`}`).join("; ");

const udfLink = rid => { const l = FB?.udfLinks?.[rid]; return l && (RS.weak || l.conf !== "low") ? l : null; };
const props = c => c.proposals.filter(p => RS.weak || p.conf !== "low");
function issueResponses(c){  // [{r, plan, style}]
  const out = [];
  (c.traces || []).forEach(t => t.links.forEach(l => { if (N.get(l)) out.push({r: l, plan: t.plan, style: "stated"}); }));
  props(c).forEach(p => { if (N.get(p.target) && !out.some(o => o.r === p.target)) out.push({r: p.target, plan: p.plan, style: "proposed", conf: p.conf, words: p.issueWords}); });
  (c.related || []).forEach(x => { if (N.get(x.target) && !out.some(o => o.r === x.target)) out.push({r: x.target, plan: x.plan, style: "related", rel: x}); });
  return out;
}
const pillars = () => P.UDF.themes.map(t => ({id: t.id, label: `${t.code} · ${t.title}`, color: "var(--udf)"}));
const NOUDF = {id: "__noudf", label: "No clear framework link", color: "var(--none)"};
const planThemes = () => PLAN_ORDER.flatMap(k => P[k].themes.map(t => ({id: t.id, label: `${SHORT[k]} · ${t.code} ${t.title}`, color: `var(--${k.toLowerCase()})`, grp: k})));

/* ---------- Home ---------- */
function vHome(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  const resp = new Set(), iss = new Set();
  FB.compiled.forEach(c => { const rs = issueResponses(c); if (rs.length) iss.add(c.id); rs.forEach(x => resp.add(x.r)); });
  const people = esc(FB.analysis.totalParticipants.replace("TOTAL PARTICIPANTS REACHED - ", ""));
  const steps = [
    ["told", "What you told us", fmt(FB.raw.length), `notes from ${FB.meetings.length} sessions`],
    ["grouped", "How it was grouped", `${FB.compiled.length} → ${FB.grouping.groups.length}`, `issues into ${FB.grouping.groups.length} groups`],
    ["respond", "How the plans respond", fmt(iss.size), `issues linked to ${resp.size} responses`],
    ["say", "Have your say", fmt(FB.compiled.length), "issues to check"],
  ];
  return `<div class="home">
    <div class="home-hero">
      <h2 class="home-title">You told us what Hulhumalé needs. <span>Do the plans deliver?</span></h2>
      <p class="home-lede">In October 2025, ${people} people across ${FB.meetings.length} sessions raised ${fmt(FB.raw.length)} notes about the city. They were collated into ${FB.compiled.length} issues and traced into the master plans. This workshop checks whether each plan responds.</p>
      <div class="home-cta"><a class="btn home-btn" href="cards/">Rate the plans</a><a class="btn ghost home-btn" href="#respond">Follow the flow</a></div>
    </div>
    <figure class="home-flow" aria-label="From the engagement sessions, through the issue groups, into the master plans">${homeFlowSVG()}
      <figcaption>Every band is a real issue: from the session that raised it, through its group, into the plans that respond.</figcaption>
    </figure>
    <nav class="home-steps" aria-label="The steps of this workshop">${steps.map(([h, t, n, d], i) => `
      <a class="home-step" href="#${h}"><span class="hs-n">${i + 1}</span><span class="hs-t">${t}</span><b>${n}</b><span class="hs-d">${d}</span></a>`).join("")}
    </nav>
  </div>`;
}
// A compact sessions → groups → plans flow drawn from the engagement data, sized for the home page.
function homeFlowSVG(){
  const narrow = matchMedia("(max-width:600px)").matches;   // shorter labels so they fit a phone screen
  const PLAN_LABEL = {UDMP: narrow ? "Urban Dev." : "Urban Development", SDMP: "Social", TMP: "Transport", EMP: "Environment", LMP: "Landscape"};
  const MEET_LABEL = k => narrow ? MEET_SHORT[k].replace(" & associations", "").replace(" internal", "") : MEET_SHORT[k];
  const PLANS = ["UDMP", "SDMP", "TMP", "EMP", "LMP"];
  const groups = FB.grouping.groups;
  const l01 = new Map(), l12 = new Map();
  FB.compiled.forEach(c => {
    const g = SUBS[c.group.sub]._g.key;
    c.meetings.forEach(m => l01.set(m + "|" + g, (l01.get(m + "|" + g) || 0) + 1));
    new Set(issueResponses(c).map(x => x.plan)).forEach(p => l12.set(g + "|" + p, (l12.get(g + "|" + p) || 0) + 1));
  });
  const gcol = Object.fromEntries(groups.map(g => [g.key, GCOL(g)]));
  const cols = [
    FB.meetings.map(m => ({id: m.key, label: MEET_LABEL(m.key), color: "var(--ink-3)"})),
    groups.map(g => ({id: g.key, label: g.name, color: gcol[g.key]})),
    PLANS.map(p => ({id: p, label: PLAN_LABEL[p], color: `var(--${p.toLowerCase()})`, plan: p})),
  ];
  const links = [[...l01].map(([k, v]) => { const [a, b] = k.split("|"); return {col: 0, a, b, v, color: gcol[b]}; }),
                 [...l12].map(([k, v]) => { const [a, b] = k.split("|"); return {col: 1, a, b, v, color: gcol[a]}; })];
  const W = 640, H = 400, top = 30, nw = 10, gap = 9, X = [134, 326, 516];
  const val = (ci, id) => Math.max(ci > 0 ? links[ci - 1].filter(l => l.b === id).reduce((s, l) => s + l.v, 0) : 0, ci < 2 ? links[ci].filter(l => l.a === id).reduce((s, l) => s + l.v, 0) : 0);
  cols.forEach((ns, ci) => ns.forEach(n => n.v = val(ci, n.id)));
  const k = Math.min(...cols.map(ns => (H - top - gap * (ns.length - 1)) / ns.reduce((s, n) => s + n.v, 0)));
  const pos = cols.map(ns => { const tot = ns.reduce((s, n) => s + n.v * k, 0) + gap * (ns.length - 1); let y = top + (H - top - tot) / 2; return new Map(ns.map(n => { const r = {y, h: n.v * k, out: y, in: y}; y += n.v * k + gap; return [n.id, r]; })); });
  const order = cols.map(ns => new Map(ns.map((n, i) => [n.id, i])));
  let bands = "";
  links.forEach((ls, ci) => {
    ls.sort((p, q) => order[ci].get(p.a) - order[ci].get(q.a) || order[ci + 1].get(p.b) - order[ci + 1].get(q.b));
    const yOut = new Map(ls.map(l => { const s = pos[ci].get(l.a), y = s.out; s.out += l.v * k; return [l, y]; }));
    [...ls].sort((p, q) => order[ci + 1].get(p.b) - order[ci + 1].get(q.b) || order[ci].get(p.a) - order[ci].get(q.a))
      .forEach(l => { const t = pos[ci + 1].get(l.b), y0 = yOut.get(l), y1 = t.in, h = l.v * k; t.in += h;
        const x0 = X[ci] + nw, x1 = X[ci + 1], cx = (x0 + x1) / 2;
        bands += `<path class="hf-band" data-a="${ci}:${l.a}" data-b="${ci + 1}:${l.b}" d="M${x0},${y0}C${cx},${y0} ${cx},${y1} ${x1},${y1}L${x1},${y1 + h}C${cx},${y1 + h} ${cx},${y0 + h} ${x0},${y0 + h}Z" fill="${l.color}"/>`; });
  });
  const nodes = cols.map((ns, ci) => ns.map(n => { const r = pos[ci].get(n.id), ty = r.y + r.h / 2 + 4;
    const tx = ci === 0 ? X[0] - 8 : X[ci] + nw + 7, anchor = ci === 0 ? "end" : "start", room = ci === 0 ? 21 : ci === 1 ? 24 : 18;
    const attrs = n.plan ? ` data-browse-plan="${n.plan}" role="link" tabindex="0" aria-label="Browse the ${esc(P[n.plan].name)}"` : "";
    return `<g class="hf-node${n.plan ? " hf-plan" : ""}" data-n="${ci}:${esc(n.id)}"${attrs}><rect x="${X[ci]}" y="${r.y}" width="${nw}" height="${Math.max(2, r.h)}" rx="3" fill="${n.color}"/>${svgLines(wrapLabel(n.label, room), tx, ty, anchor, "", 14)}</g>`; }).join("")).join("");
  const heads = ["SESSIONS", "ISSUE GROUPS", "MASTER PLANS"].map((h, i) => `<text class="hf-head" x="${i === 0 ? X[0] + nw : X[i]}" y="14" text-anchor="${i === 0 ? "end" : "start"}">${h}</text>`).join("");
  return `<svg class="hf" viewBox="0 0 ${W} ${H}" role="img" aria-label="Sessions to issue groups to master plans">${heads}<g class="hf-l0">${bands.split("</path>").filter(s => s.includes('data-a="0:')).map(s => s + "</path>").join("")}</g><g class="hf-l1">${bands.split("</path>").filter(s => s.includes('data-a="1:')).map(s => s + "</path>").join("")}</g>${nodes}</svg>`;
}
after.home = () => {
  // size the home page to the header's real height, so it fills exactly one screen on desktop
  const hdr = () => document.documentElement.style.setProperty("--hdr", (document.querySelector("header.top")?.offsetHeight || 58) + "px");
  hdr(); if (!after.home._r){ after.home._r = true; addEventListener("resize", hdr); }
  const svg = document.querySelector(".home .hf"); if (!svg) return;
  const on = id => { svg.classList.add("dim"); svg.querySelectorAll(".hf-band").forEach(b => b.classList.toggle("on", b.dataset.a === id || b.dataset.b === id)); };
  const off = () => { svg.classList.remove("dim"); svg.querySelectorAll(".hf-band.on").forEach(b => b.classList.remove("on")); };
  svg.querySelectorAll(".hf-node").forEach(g => { g.addEventListener("mouseenter", () => on(g.dataset.n)); g.addEventListener("mouseleave", off); g.addEventListener("focus", () => on(g.dataset.n)); g.addEventListener("blur", off); });
  const open = g => { S.plan = g.dataset.browsePlan; S.bmode = "issues"; S.issue = S.node = null; go("browse"); };
  svg.querySelectorAll(".hf-plan").forEach(g => { g.addEventListener("click", () => open(g)); g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " "){ e.preventDefault(); open(g); } }); });
};
/* ---------- What you told us ---------- */
function vTold(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  const A = FB.analysis, maxc = Math.max(...A.byPlan.map(b => b.count));
  return `<div><div class="eyebrow">Step 1</div><h2 style="font-size:1.6rem">What you told us</h2>
    <p class="lede">Six sessions were held in October 2025 for the Social, Landscape, Transport and Environment plans. The notes taken at each session are below, exactly as recorded.</p></div>
  <div class="meet-grid">${FB.meetings.map(m => { const n = FB.raw.filter(r => r.meeting === m.key).length;
    return `<div class="meet"><h4>${esc(MEET_SHORT[m.key])}</h4><div class="muted">${esc(m.date)}</div><div>${esc(m.participants)}</div><div class="muted">${n} notes recorded</div></div>`; }).join("")}</div>
  <section class="tier"><div class="tier-label"><h3>What the analysis found</h3><span class="muted">${esc(FB.sources.analysis)}</span></div>
    <div class="ana"><div class="panel"><h4 style="margin:0 0 10px;font-family:var(--f-display)">${esc(A.totalIssues)} · by plan</h4><div class="bars">${A.byPlan.map(b => `<div class="barrow"><span>${esc(b.label)}</span><div class="track"><span style="width:${b.count / maxc * 100}%"></span></div><b>${b.count}</b></div>`).join("")}</div>
      <p class="muted" style="font-size:.8rem;margin:10px 0 0">${esc(A.crossCutting)}. “Others” are issues the analysis says cannot be tackled within the four plans.</p></div>
    <div class="points">${A.sections.map(s => `<div class="panel"><h4>${esc(s.plan)}</h4><div class="muted" style="font-size:.78rem">${esc(s.total || "")}</div><ul>${s.points.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div>`).join("")}</div></div></section>
  <div class="toolbar"><a class="btn" href="#grouped">Next: how the issues were grouped →</a></div>`;
}

/* ---------- How it was grouped ---------- */
function vGrouped(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  return `<div><div class="eyebrow">Step 2</div><h2 style="font-size:1.6rem">How the issues were grouped</h2>
    <p class="lede">The planning team collated the ${fmt(FB.raw.length)} session notes into ${FB.compiled.length} issues, each listing the sessions it came from. For this workshop the ${FB.compiled.length} issues are arranged into ${FB.grouping.groups.length} groups and ${FB.grouping.groups.reduce((a, g) => a + g.subs.length, 0)} sub-groups.</p></div>
  <div class="flow-box" id="gsflow"></div>
  <div class="legend"><span>Sessions → groups → sub-groups. Band width = number of times a session raised an issue in that group.</span><span>Click a box or band to list the issues.</span></div>
  <div id="gsflowlist"></div>
  ${groupingSection(false)}
  <div class="toolbar"><a class="btn" href="#respond">Next: how the plans respond →</a></div>`;
}
function drawGroupedFlow(){
  const box = $("#gsflow"); if (!box) return;
  const segs = [];
  FB.compiled.forEach(c => {
    const sb = SUBS[c.group.sub], g = sb._g;
    (c.meetings.length ? c.meetings : ["__nomeet"]).forEach(m => {
      segs.push({col: 0, from: m, to: g.key, style: "stated", c: c.id});
      segs.push({col: 1, from: g.key, to: sb.key, style: "stated", c: c.id});
    });
  });
  const cols = [
    [...FB.meetings.map(m => ({id: m.key, label: MEET_SHORT[m.key], color: "var(--accent)"})), {id: "__nomeet", label: "Session not recorded", color: "var(--none)"}],
    FB.grouping.groups.map(g => ({id: g.key, label: g.name, color: GCOL(g)})),
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
  ];
  drawSankeyN(box, cols, segs, ["SESSIONS", "GROUPS", "SUB-GROUPS"], [0.16, 0.42, 0.66], (sel, title) => listIssues("#gsflowlist", sel, title));
}
function listIssues(target, sel, title, extra){
  const ids = [...new Set(sel.map(s => s.c))];
  $(target).innerHTML = `<div class="flow-list"><h3>${esc(title)} <span class="muted">· ${ids.length} collated issue${ids.length === 1 ? "" : "s"}</span></h3><ol>${ids.map(id => `<li><span class="iss-name">${esc(FBI.get(id).summary)}</span>${extra ? extra(id, sel.filter(s => s.c === id)) : ` <span class="muted" style="font-size:.8rem">${esc(SUBS[FBI.get(id).group.sub].name)}</span>`}</li>`).join("")}</ol></div>`;
}

/* ---------- How the plans respond ---------- */
function vRespond(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  const btn = PLAN_ORDER.map(p => `<button data-p="${p}" style="--pc:var(--${p.toLowerCase()})" aria-pressed="${p === RS.plan}" data-rsplan="${p}">${SHORT[p]}</button>`).join("");
  return `<div><div class="eyebrow">Step 3</div><h2 style="font-size:1.6rem">How the plans respond</h2>
    <p class="lede">Follow each group of issues into the themes of the five master plans, and then into the objectives, strategies or actions that respond to them.</p></div>
  <section class="tier"><div class="tier-label"><h3>All five plans</h3><span class="muted">groups → sub-groups → master plan themes</span></div>
    <div class="flow-box" id="masterflow"></div>
    <div class="legend"><span>Band width = issue–response links.</span><span>Each band takes the colour of the box it leaves, so you can follow a group into its sub-groups and on into the plans.</span></div>
    <div id="masterlist"></div></section>
  <section class="tier"><div class="tier-label"><h3>One plan in detail</h3><span class="muted">sub-groups → themes → objectives, strategies or actions</span></div>
    <div class="seg" role="group" aria-label="Choose a plan">${btn}</div>
    <div id="plansummary" class="muted" style="font-size:.9rem"></div>
    <div class="flow-box" id="planflow"></div><div id="planlist"></div></section>
  <div class="toolbar"><a class="btn" href="#say">Next: have your say →</a></div>`;
}
function drawMaster(){
  const box = $("#masterflow"); if (!box) return;
  const segs = [];
  FB.compiled.forEach(c => {
    const sb = SUBS[c.group.sub], g = sb._g, rs = issueResponses(c);
    if (!rs.length){ segs.push({col: 0, from: g.key, to: sb.key, style: "stated", c: c.id}, {col: 1, from: sb.key, to: "__noresp", style: "none", c: c.id}); return; }
    rs.forEach(x => {
      const th = N.get(x.r)._theme.id;
      segs.push({col: 0, from: g.key, to: sb.key, style: "stated", c: c.id, r: x.r});
      segs.push({col: 1, from: sb.key, to: th, style: x.style, c: c.id, r: x.r});
    });
  });
  const cols = [
    FB.grouping.groups.map(g => ({id: g.key, label: g.name, color: GCOL(g)})),
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
    [...planThemes(), {id: "__noresp", label: "No matching response in any plan", color: "var(--none)"}],
  ];
  drawSankeyN(box, cols, segs, ["ISSUE GROUPS", "SUB-GROUPS", "MASTER PLAN THEMES"], [0.19, 0.42, 0.6],
    (sel, title) => listIssues("#masterlist", sel, title, (id, ss) => responseLines(ss)));
}
function responseLines(ss){
  const rs = [...new Map(ss.filter(s => s.r).map(s => [s.r, s])).values()];
  if (!rs.length) return `<div style="font-size:.82rem"><span class="basis b-none">No matching response in any plan</span></div>`;
  return rs.map(s => { const n = N.get(s.r);
    const rel = s.style === "related" ? (FBI.get(s.c)?.related || []).find(x => x.target === s.r) : null;
    return `<div style="font-size:.82rem;margin-top:2px"><span class="pchip" data-p="${n._p}">${SHORT[n._p]}</span> ${s.style === "stated" ? `<span class="basis b-action">Documented</span>` : s.style === "related" ? `<span class="basis b-related">Related content</span>` : `<span class="basis b-proposed">Proposed</span>`} <button class="linkbtn" data-open-any="${esc(s.r)}">${esc((n.code ? n.code + " " : "") + trunc(n.title || n.text, 90))}</button>${rel ? `<div class="muted" style="font-size:.76rem;margin-left:4px">${relatedEvidence(rel)}</div>` : ""}</div>`; }).join("");
}
function drawPlan(){
  const box = $("#planflow"); if (!box) return;
  const k = RS.plan, segs = [];
  let nIss = 0, nGap = 0;
  FB.compiled.forEach(c => {
    const sb = SUBS[c.group.sub], rs = issueResponses(c).filter(x => x.plan === k);
    if (!rs.length){ if (c.taggedPlans.includes(k)){ segs.push({col: 0, from: sb.key, to: "__gap", style: "none", c: c.id}); nGap++; } return; }
    nIss++;
    rs.forEach(x => {
      const n = N.get(x.r);
      segs.push({col: 0, from: sb.key, to: n._theme.id, style: x.style, c: c.id, r: x.r});
      segs.push({col: 1, from: n._theme.id, to: x.r, style: x.style, c: c.id, r: x.r});
    });
  });
  $("#plansummary").textContent = `${FB.planNames[k]}: ${nIss} collated issue${nIss === 1 ? "" : "s"} connect${nIss === 1 ? "s" : ""} to its responses.`;
  const resp = [...new Set(segs.filter(s => s.col === 1).map(s => s.to))].map(id => { const n = N.get(id); return {id, label: `${n.code ? n.code + " " : ""}${n.title || n.text}`, color: tcolor(n), th: n._theme._ci}; }).sort((a, b) => a.th - b.th || a.label.localeCompare(b.label, undefined, {numeric: true}));
  const cols = [
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
    [...P[k].themes.map(t => ({id: t.id, label: `${t.code} ${t.title}`, color: tcolor(t)})), {id: "__gap", label: "Tagged to this plan, no matching response", color: "var(--none)"}],
    resp,
  ];
  if (!segs.length){ box.innerHTML = `<div class="empty">No collated issue connects to this plan.</div>`; return; }
  const respHead = {EMP: "ACTIONS", SDMP: "OBJECTIVES", LMP: "OBJECTIVES", UDMP: "STRATEGIES", TMP: "STRATEGIC DIRECTIONS"}[k];
  drawSankeyN(box, cols, segs, ["ISSUE SUB-GROUPS", `${label(k, "theme").toUpperCase()}S`, respHead], [0.22, 0.42, 0.6],
    (sel, title) => listIssues("#planlist", sel, title, (id, ss) => responseLines(ss)));
}
/* ---------- Have your say ---------- */
function vSay(){
  return `<div><div class="eyebrow">Step 4</div><h2 style="font-size:1.6rem">Have your say</h2>
    <p class="lede">This workshop is to check two things: whether the issues you raised were captured and grouped correctly, and whether the master plans respond to them.</p></div>
  <div class="steps">
    <div class="step"><h3>Rate the plans, card by card</h3><p>One card for each theme or issue category in the plans. Answer one question per card on your phone: Yes, Partly, No or Not sure.</p><a class="btn" href="cards/">Open the validation cards</a></div>
    <div class="step"><h3>Comment on a plan objective or action</h3><p>Browse any plan and comment on an objective, strategy or action directly.</p><a class="btn ghost" href="#browse">Browse a plan</a></div>
    ${canEdit ? `<div class="step"><h3>See what others said</h3><p>All comments in one list, with the issue or plan item each one is about.</p><a class="btn ghost" href="#comments">All comments</a></div>` : ""}
  </div>`;
}

/* ---------- registration ---------- */
EXTRA_VIEWS.home = vHome;
EXTRA_VIEWS.told = vTold;
EXTRA_VIEWS.grouped = vGrouped;
EXTRA_VIEWS.respond = vRespond;
EXTRA_VIEWS.say = vSay;
EXTRA_VIEWS.engagement = vTold;
after.grouped = () => drawGroupedFlow();
after.respond = () => { drawMaster(); drawPlan(); $("#rsweak")?.addEventListener("change", e => { RS.weak = e.target.checked; drawMaster(); drawPlan(); }); };
after.engagement = () => {};
document.addEventListener("click", e => {
  const t = e.target.closest("[data-rsplan]"); if (!t) return;
  RS.plan = t.dataset.rsplan; document.querySelectorAll("[data-rsplan]").forEach(b => b.setAttribute("aria-pressed", b.dataset.rsplan === RS.plan)); drawPlan();
});
// re-render once the engagement data arrives
(function waitFB(){ if (FB && ["home", "told", "grouped", "respond"].includes(S.view)) render(); else if (!FB) setTimeout(waitFB, 150); })();
