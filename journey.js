/* Public walkthrough: Home → What you told us → How it was grouped → How the plans respond (→ UDF) → Have your say.
   Issue and plan text is quoted from the source documents. Issue→response and response→UDF links are either
   documented or labelled as proposed. Loaded last; shares globals with the main script, engagement.js and
   engagement-flow.js. */
"use strict";
S.flowSrc = "plan";   // the detailed Issues → responses tab now shows each plan's own issue lists; public issues live in "How the plans respond"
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
  .hier{display:grid;grid-template-columns:minmax(0,1fr);gap:8px}
  .hier .lvl{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--pc);border-radius:var(--r);padding:10px 14px}
  .hier .lvl h4{margin:0;font-family:var(--f-display);font-size:1rem}
  .hier .lvl p{margin:4px 0 0;font-size:.86rem;color:var(--ink-2)}
  .hier .row4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
  .hier .arrow{text-align:center;color:var(--ink-3);font-size:.82rem}
  .subnav{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px}
  .subnav a{font-size:.84rem;font-weight:600;padding:4px 10px;border-radius:99px;border:1px solid var(--line);color:var(--ink-2);text-decoration:none;background:var(--surface)}
  .subnav a[aria-current="page"]{background:var(--ink);color:var(--bg);border-color:var(--ink)}
  .subnav span{font-size:.78rem;color:var(--ink-3);margin-right:4px}
  .lede{max-width:72ch;color:var(--ink-2);margin:6px 0 0}
  .callout{background:var(--accent-soft);border-radius:var(--r);padding:10px 14px;font-size:.9rem}
  @media (max-width:760px){ .hier .row4{grid-template-columns:repeat(2,minmax(0,1fr))} }`;
  const st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
})();

/* ---------- section sub-navigation ---------- */
const SECTIONS = {
  grouped: [["grouped", "How the issues were grouped"], ["public-issues", "Every issue and session note"]],
  "public-issues": "grouped",
  overview: [["overview", "Vision & hierarchy"], ["browse", "Browse a plan"], ["search", "Search all plans"], ["flow", "Each plan's own issue lists"]],
  browse: "overview", search: "overview", flow: "overview",
  say: [["say", "How to take part"], ["comments", "All comments"]],
  comments: "say",
};
const PARENT = {"public-issues": "grouped", browse: "overview", search: "overview", flow: "overview", comments: "say", engagement: "told"};
function subnavHTML(view){
  let items = SECTIONS[view]; if (typeof items === "string") items = SECTIONS[items];
  if (!items) return "";
  return `<nav class="subnav" aria-label="In this section">${items.map(([k, l]) => `<a href="#${k}" aria-current="${k === view ? "page" : "false"}">${esc(l)}</a>`).join("")}</nav>`;
}
const _baseRender = render;
render = function(){
  _baseRender();
  const sec = document.querySelector("#app > section.view");
  const sn = subnavHTML(S.view);
  if (sec && sn) sec.insertAdjacentHTML("afterbegin", sn);
  const top = PARENT[S.view] || S.view;
  document.querySelectorAll("nav.tabs a").forEach(a => a.setAttribute("aria-current", a.getAttribute("href") === "#" + top ? "page" : "false"));
};

/* ---------- link helpers ---------- */
const udfLink = rid => { const l = FB?.udfLinks?.[rid]; return l && (RS.weak || l.conf !== "low") ? l : null; };
const props = c => c.proposals.filter(p => RS.weak || p.conf !== "low");
function issueResponses(c){  // [{r, plan, style}]
  const out = [];
  (c.traces || []).forEach(t => t.links.forEach(l => { if (N.get(l)) out.push({r: l, plan: t.plan, style: "stated"}); }));
  props(c).forEach(p => { if (N.get(p.target) && !out.some(o => o.r === p.target)) out.push({r: p.target, plan: p.plan, style: "proposed", conf: p.conf, words: p.issueWords}); });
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
  const nUdf = Object.values(FB.udfLinks).filter(l => l.conf !== "low").length;
  const udf = P.UDF, udmp = P.UDMP;
  return `
  <div class="intro">
    <div>
      <div class="eyebrow">Validation workshop · Hulhumalé master plans</div>
      <h2>Your voice in Hulhumalé's plans</h2>
      <p>In October 2025, ${esc(FB.analysis.totalParticipants.replace("TOTAL PARTICIPANTS REACHED - ", ""))} people from HDC, government institutions, NGOs, students and the public told us what needs to change in Hulhumalé. This site shows how those issues were grouped, how five master plans respond to them, and how those plans support the Urban Development Framework that governs them.</p>
      <p>Everything quoted from the plans and the engagement records is shown exactly as written. Where a link between an issue and a plan is suggested by this site rather than stated in a document, it is marked <span class="basis b-proposed">Proposed</span>.</p>
    </div>
    <div class="hier" aria-label="How the plans fit together">
      <div class="lvl" style="--pc:var(--udf)"><h4>Urban Development Framework</h4><p>${esc(trunc(udf.vision[0].text, 150))}</p></div>
      <div class="arrow">guides ↓ · supported by ↑</div>
      <div class="lvl" style="--pc:var(--udmp)"><h4>Urban Development Masterplan</h4><p>${esc(trunc(udmp.vision[0].text, 140))}</p></div>
      <div class="arrow">coordinates ↓</div>
      <div class="row4">${["SDMP", "TMP", "EMP", "LMP"].map(k => `<div class="lvl" style="--pc:var(--${k.toLowerCase()})"><h4 style="font-size:.88rem">${esc(P[k].name)}</h4></div>`).join("")}</div>
    </div>
  </div>
  <div class="steps">
    <div class="step"><h3>What you told us</h3><b class="big">${fmt(FB.raw.length)}</b><p>notes recorded across ${FB.meetings.length} sessions with ${esc(FB.analysis.totalParticipants.replace("TOTAL PARTICIPANTS REACHED - ", ""))} participants.</p><a class="btn ghost" href="#told">See the sessions</a></div>
    <div class="step"><h3>How it was grouped</h3><b class="big">${FB.compiled.length} → ${FB.grouping.groups.length}</b><p>${FB.compiled.length} collated issues, arranged into ${FB.grouping.groups.length} groups and ${FB.grouping.groups.reduce((a, g) => a + g.subs.length, 0)} sub-groups.</p><a class="btn ghost" href="#grouped">See the groups</a></div>
    <div class="step"><h3>How the plans respond</h3><b class="big">${iss.size}</b><p>collated issues connect to ${resp.size} objectives, strategies and actions across the five master plans.</p><a class="btn" href="#respond">Follow the flow</a></div>
    <div class="step"><h3>How the plans support the framework</h3><b class="big">${nUdf}</b><p>plan objectives, strategies and actions line up with the UDF's eight policy pillars (proposed links).</p><a class="btn ghost" href="#respond-udf">See the framework links</a></div>
    <div class="step"><h3>Have your say</h3><b class="big">${fmt(FB.compiled.length)}</b><p>issues to check. Tell us if we grouped them right and whether the plans respond.</p><a class="btn ghost" href="#say">Take part</a></div>
  </div>`;
}

/* ---------- What you told us ---------- */
function vTold(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  const A = FB.analysis, maxc = Math.max(...A.byPlan.map(b => b.count));
  return `<div><div class="eyebrow">Step 1</div><h2 style="font-size:1.6rem">What you told us</h2>
    <p class="lede">Six sessions were held in October 2025 for the Social, Landscape, Transport and Environment plans. Every point raised was written down; the notes from each session are below, exactly as recorded.</p></div>
  <div class="meet-grid">${FB.meetings.map(m => { const n = FB.raw.filter(r => r.meeting === m.key).length;
    return `<div class="meet"><h4>${esc(MEET_SHORT[m.key])}</h4><div class="muted">${esc(m.date)}</div><div>${esc(m.participants)}</div><div class="muted">${n} notes recorded</div><button class="linkbtn" data-fbmeet="${m.key}">Read this session's notes</button></div>`; }).join("")}</div>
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
  <div class="toolbar"><a class="btn ghost" href="#public-issues">Browse every issue and session note</a><a class="btn" href="#respond">Next: how the plans respond →</a></div>`;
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
  $(target).innerHTML = `<div class="flow-list"><h3>${esc(title)} <span class="muted">· ${ids.length} collated issue${ids.length === 1 ? "" : "s"}</span></h3><ol>${ids.map(id => `<li><button data-fbopen="${id}">${esc(FBI.get(id).summary)}</button>${extra ? extra(id, sel.filter(s => s.c === id)) : ` <span class="muted" style="font-size:.8rem">${esc(SUBS[FBI.get(id).group.sub].name)}</span>`}</li>`).join("")}</ol></div>`;
}

/* ---------- How the plans respond ---------- */
function vRespond(){
  if (!FB) return `<div class="loading">Loading…</div>`;
  const btn = PLAN_ORDER.map(p => `<button data-p="${p}" style="--pc:var(--${p.toLowerCase()})" aria-pressed="${p === RS.plan}" data-rsplan="${p}">${SHORT[p]}</button>`).join("");
  return `<div><div class="eyebrow">Step 3</div><h2 style="font-size:1.6rem">How the plans respond, and how they support the framework</h2>
    <p class="lede">Follow each group of issues into the themes of the five master plans, and on to the Urban Development Framework pillar those plans serve. The UDF sits above the master plans: it is supported by them rather than linked to issues directly.</p></div>
  <div class="callout">No document maps the collated issues to plan objectives, or plan objectives to UDF pillars. Apart from three Environment issues whose wording the plan repeats, these links are <b>proposed</b> by shared words and need confirming by the plan teams; the list under each diagram marks every link as documented or proposed. Hover over any box to follow its chain; click it to list what's behind it. <label style="margin-left:8px"><input type="checkbox" id="rsweak" ${RS.weak ? "checked" : ""}> Include weak matches</label></div>
  <section class="tier"><div class="tier-label"><h3>All five plans</h3><span class="muted">groups → sub-groups → plan themes → UDF pillars</span></div>
    <div class="flow-box" id="masterflow"></div>
    <div class="legend"><span><b>Band width</b> = issue–response links.</span><span>Each band takes the colour of the box it leaves, so you can follow a group across, then a plan into the UDF.</span><span>Grey = no matching response, or no clear framework link.</span></div>
    <div id="masterlist"></div></section>
  <section class="tier"><div class="tier-label"><h3>One plan in detail</h3><span class="muted">sub-groups → themes → objectives, strategies or actions → UDF pillars</span></div>
    <div class="seg" role="group" aria-label="Choose a plan">${btn}</div>
    <div id="plansummary" class="muted" style="font-size:.9rem"></div>
    <div class="flow-box" id="planflow"></div><div id="planlist"></div></section>
  <section class="tier" id="respond-udf-anchor"><div class="tier-label"><h3>How the plans support the Urban Development Framework</h3><span class="muted">every objective, strategy and action, whether or not an issue points to it</span></div>
    <p class="lede" style="margin-top:0">${esc(FB.udfNote)}</p>
    <div class="flow-box" id="udfflow"></div><div id="udflist"></div></section>
  <div class="toolbar"><a class="btn" href="#say">Next: have your say →</a></div>`;
}
function drawMaster(){
  const box = $("#masterflow"); if (!box) return;
  const segs = [];
  FB.compiled.forEach(c => {
    const sb = SUBS[c.group.sub], g = sb._g, rs = issueResponses(c);
    if (!rs.length){ segs.push({col: 0, from: g.key, to: sb.key, style: "stated", c: c.id}, {col: 1, from: sb.key, to: "__noresp", style: "none", c: c.id}); return; }
    rs.forEach(x => {
      const th = N.get(x.r)._theme.id, ul = udfLink(x.r);
      segs.push({col: 0, from: g.key, to: sb.key, style: "stated", c: c.id, r: x.r});
      segs.push({col: 1, from: sb.key, to: th, style: x.style, c: c.id, r: x.r});
      segs.push({col: 2, from: th, to: ul ? ul.pillar : "__noudf", style: ul ? "proposed" : "none", c: c.id, r: x.r});
    });
  });
  const cols = [
    FB.grouping.groups.map(g => ({id: g.key, label: g.name, color: GCOL(g)})),
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
    [...planThemes(), {id: "__noresp", label: "No matching response in any plan", color: "var(--none)"}],
    [...pillars(), NOUDF],
  ];
  drawSankeyN(box, cols, segs, ["ISSUE GROUPS", "SUB-GROUPS", "MASTER PLAN THEMES", "UDF POLICY PILLARS"], [0.14, 0.35, 0.57, 0.78],
    (sel, title) => listIssues("#masterlist", sel, title, (id, ss) => responseLines(ss)));
}
function responseLines(ss){
  const rs = [...new Map(ss.filter(s => s.r).map(s => [s.r, s])).values()];
  if (!rs.length) return `<div style="font-size:.82rem"><span class="basis b-none">No matching response in any plan</span></div>`;
  return rs.map(s => { const n = N.get(s.r), ul = udfLink(s.r), u = ul && N.get(ul.udf);
    return `<div style="font-size:.82rem;margin-top:2px"><span class="pchip" data-p="${n._p}">${SHORT[n._p]}</span> <button class="linkbtn" data-open-any="${esc(s.r)}">${esc((n.code ? n.code + " " : "") + trunc(n.title || n.text, 80))}</button>${u ? ` → <span class="basis b-proposed">UDF ${esc(u.code)}</span> <span class="muted">${esc(trunc(u.title, 60))}</span>` : ""}</div>`; }).join("");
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
      const n = N.get(x.r), ul = udfLink(x.r);
      segs.push({col: 0, from: sb.key, to: n._theme.id, style: x.style, c: c.id, r: x.r});
      segs.push({col: 1, from: n._theme.id, to: x.r, style: x.style, c: c.id, r: x.r});
      segs.push({col: 2, from: x.r, to: ul ? ul.pillar : "__noudf", style: ul ? "proposed" : "none", c: c.id, r: x.r});
    });
  });
  $("#plansummary").textContent = `${FB.planNames[k]}: ${nIss} collated issues connect to its responses. ${nGap} more were tagged to this plan by the engagement team, but nothing in the plan matches them.`;
  const resp = [...new Set(segs.filter(s => s.col === 1).map(s => s.to))].map(id => { const n = N.get(id); return {id, label: `${n.code ? n.code + " " : ""}${n.title || n.text}`, color: tcolor(n), th: n._theme._ci}; }).sort((a, b) => a.th - b.th || a.label.localeCompare(b.label, undefined, {numeric: true}));
  const cols = [
    FB.grouping.groups.flatMap(g => g.subs.map(sb => ({id: sb.key, label: sb.name, color: GCOL(g)}))),
    [...P[k].themes.map(t => ({id: t.id, label: `${t.code} ${t.title}`, color: tcolor(t)})), {id: "__gap", label: "Tagged to this plan, no matching response", color: "var(--none)"}],
    resp, [...pillars(), NOUDF],
  ];
  if (!segs.length){ box.innerHTML = `<div class="empty">No collated issue connects to this plan.</div>`; return; }
  const respHead = {EMP: "ACTIONS", SDMP: "OBJECTIVES", LMP: "OBJECTIVES", UDMP: "STRATEGIES", TMP: "STRATEGIC DIRECTIONS"}[k];
  drawSankeyN(box, cols, segs, ["ISSUE SUB-GROUPS", `${label(k, "theme").toUpperCase()}S`, respHead, "UDF POLICY PILLARS"], [0.18, 0.34, 0.54, 0.78],
    (sel, title) => listIssues("#planlist", sel, title, (id, ss) => responseLines(ss)));
}
function drawUdf(){
  const box = $("#udfflow"); if (!box) return;
  const segs = [];
  PLAN_ORDER.forEach(k => {
    const walk = n => {
      const isResp = (k === "EMP" && n.kind === "action") || (["SDMP", "LMP", "TMP"].includes(k) && n.kind === "objective") || (k === "UDMP" && n.kind === "strategy");
      if (isResp){ const ul = udfLink(n.id); segs.push({col: 0, from: k, to: n._theme.id, style: "stated", c: n.id}, {col: 1, from: n._theme.id, to: ul ? ul.pillar : "__noudf", style: ul ? "proposed" : "none", c: n.id}); return; }
      n.children.forEach(walk);
    };
    P[k].themes.forEach(walk);
  });
  const cols = [PLAN_ORDER.map(k => ({id: k, label: P[k].name, color: `var(--${k.toLowerCase()})`})), planThemes(), [...pillars(), NOUDF]];
  drawSankeyN(box, cols, segs, ["MASTER PLANS", "THEMES", "UDF POLICY PILLARS"], [0.2, 0.5, 0.8], (sel, title) => {
    const rs = [...new Set(sel.map(s => s.c))];
    $("#udflist").innerHTML = `<div class="flow-list"><h3>${esc(title)} <span class="muted">· ${rs.length} objective${rs.length === 1 ? "" : "s"}, strateg${rs.length === 1 ? "y" : "ies"} or action${rs.length === 1 ? "" : "s"}</span></h3><ol>${rs.map(id => { const n = N.get(id), ul = udfLink(id), u = ul && N.get(ul.udf);
      return `<li><span class="pchip" data-p="${n._p}">${SHORT[n._p]}</span> <button data-open-any="${esc(id)}">${esc((n.code ? n.code + " " : "") + trunc(n.title || n.text, 90))}</button>${u ? `<div class="muted" style="font-size:.8rem"><span class="basis b-proposed">Proposed · ${ul.conf}</span> UDF ${esc(u.code)} ${esc(u.title)} · shared: ${esc(ul.udfWords.join(", "))}</div>` : `<div class="muted" style="font-size:.8rem">No clear framework link found</div>`}</li>`; }).join("")}</ol></div>`;
  });
}

/* ---------- Have your say ---------- */
function vSay(){
  return `<div><div class="eyebrow">Step 4</div><h2 style="font-size:1.6rem">Have your say</h2>
    <p class="lede">This workshop is to check two things: whether the issues you raised were captured and grouped correctly, and whether the master plans respond to them.</p></div>
  <div class="steps">
    <div class="step"><h3>Rate the plans, card by card</h3><p>One card for each theme or issue category in the plans. Answer one question per card on your phone: Yes, Partly, No or Not sure.</p><a class="btn" href="cards/">Open the validation cards</a></div>
    <div class="step"><h3>Comment on a specific issue</h3><p>Open any collated issue and use the comment box under it. Say if it was captured wrongly or if a plan is missing a response.</p><a class="btn ghost" href="#public-issues">Find an issue</a></div>
    <div class="step"><h3>Comment on a plan objective or action</h3><p>Browse any plan and comment on an objective, strategy or action directly.</p><a class="btn ghost" href="#browse">Browse a plan</a></div>
    <div class="step"><h3>See what others said</h3><p>All comments in one list, with the issue or plan item each one is about.</p><a class="btn ghost" href="#comments">All comments</a></div>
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
after.respond = () => { drawMaster(); drawPlan(); drawUdf(); $("#rsweak")?.addEventListener("change", e => { RS.weak = e.target.checked; drawMaster(); drawPlan(); drawUdf(); });
  if (S._scrollUdf){ S._scrollUdf = false; setTimeout(() => document.getElementById("respond-udf-anchor")?.scrollIntoView(), 50); } };
after.engagement = () => {};
document.addEventListener("click", e => {
  const t = e.target.closest("[data-rsplan]"); if (!t) return;
  RS.plan = t.dataset.rsplan; document.querySelectorAll("[data-rsplan]").forEach(b => b.setAttribute("aria-pressed", b.dataset.rsplan === RS.plan)); drawPlan();
});
window.addEventListener("hashchange", () => { if (location.hash === "#respond-udf"){ S._scrollUdf = true; history.replaceState(null, "", "#respond"); route(); } }, true);
if (location.hash === "#respond-udf"){ S._scrollUdf = true; history.replaceState(null, "", "#respond"); }
// re-render once the engagement data arrives
(function waitFB(){ if (FB && ["home", "told", "grouped", "respond"].includes(S.view)) render(); else if (!FB) setTimeout(waitFB, 150); })();
