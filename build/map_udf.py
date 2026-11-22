"""Propose how each master-plan response (objective, strategy, strategic direction or action) supports the
Urban Development Framework, by shared distinctive words with the UDF's strategic objectives and policy
directions. No document states these links; they are proposals for the plan teams to confirm.
Usage: python map_udf.py <data.json> <feedback.json in/out>"""
import sys, re, json, math
from collections import Counter
DATA, FB = sys.argv[1], sys.argv[2]
d = json.load(open(DATA, encoding="utf-8")); fb = json.load(open(FB, encoding="utf-8"))
P = {p["key"]: p for p in d["plans"]}
STOP = set("""the and for with that this from are was were been have has had not but all any can our their there which into such than then
them they its also more most other some what when where who will would should could about over under very much many each per via upon onto
out off own same both few how why only just being does did done doing your you we us it is be to of in on at by or as an a no so if do up
need needs limited lack poor inadequate insufficient across within between through including improve strengthen ensure enhance develop
establish promote support city hulhumale hulhumalé urban public provide key new existing future current increase reduce create plan planning
management manage areas area well level levels based use make approach framework development developments hdc hdcs mandate under should
policy policies directions direction strategic objective objectives action actions strategy strategies""".split())
def stem(w):
    for suf in ("ities", "ity", "ies", "ing", "ed", "es", "s", "al"):
        if w.endswith(suf) and len(w) - len(suf) > 3: return w[:-len(suf)]
    return w
def bag(s):
    out = {}
    for w in re.findall(r"[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ\-]{2,}", s or ""):
        for part in w.lower().split("-"):
            if len(part) >= 3 and part not in STOP: out.setdefault(stem(part), w)
    return out
def text_of(n, depth):
    t = (n.get("title") or "") + " " + (n.get("text") or "")
    if depth > 0:
        for c in n["children"]: t += " " + text_of(c, depth - 1)
    return t
udf_objs = [o for t in P["UDF"]["themes"] for o in t["children"]]
pillar_of = {o["id"]: t["id"] for t in P["UDF"]["themes"] for o in t["children"]}
def resp_nodes(key):
    out = []
    def w(n):
        if (key == "EMP" and n["kind"] == "action") or (key in ("SDMP", "LMP", "TMP") and n["kind"] == "objective") or (key == "UDMP" and n["kind"] == "strategy"):
            out.append(n)
        for c in n["children"]: w(c)
    for t in P[key]["themes"]: w(t)
    return out
DEPTH = {"EMP": 0, "SDMP": 1, "LMP": 1, "UDMP": 1, "TMP": 1}
resps = {k: resp_nodes(k) for k in ("SDMP", "LMP", "TMP", "EMP", "UDMP")}
DF = Counter(); ND = 0
for o in udf_objs: ND += 1; DF.update(set(bag(text_of(o, 1)).keys()))
for k, lst in resps.items():
    for n in lst: ND += 1; DF.update(set(bag(text_of(n, DEPTH[k])).keys()))
idf = lambda s: math.log(1 + ND / (1 + DF[s]))
links = {}
for k, lst in resps.items():
    for n in lst:
        rb_head = bag(n.get("title") or n.get("text") or ""); rb = bag(text_of(n, DEPTH[k]))
        best = []
        for o in udf_objs:
            oh, ob = bag(o["title"]), bag(text_of(o, 1))
            sh = [s for s in rb_head if s in oh]                     # response headline words in the UDF objective title
            sb = [s for s in rb_head if s in ob and s not in sh]     # response headline words in the UDF objective text
            sd = [s for s in rb if s in ob and s not in sh and s not in sb]
            if not sh and not sb: continue
            score = 3 * sum(idf(s) for s in sh) + 2 * sum(idf(s) for s in sb) + 0.5 * sum(idf(s) for s in sd)
            if score >= 6: best.append((score, o, sh + sb, [ob.get(s) or oh.get(s) for s in sh + sb]))
        best.sort(key=lambda x: -x[0])
        if best:
            score, o, iw, tw = best[0]
            conf = "high" if (score >= 16 and len(iw) >= 2) else "medium" if score >= 10 else "low"
            links[n["id"]] = {"udf": o["id"], "pillar": pillar_of[o["id"]], "conf": conf, "score": round(score, 1),
                             "words": [rb_head.get(s) for s in [x for x in rb_head if rb_head[x] in iw]][:6], "udfWords": tw[:6]}
fb["udfLinks"] = links
fb["udfNote"] = "No document links individual master-plan objectives, strategies or actions to the Urban Development Framework. These links are proposed by shared words between each plan response and the UDF's strategic objectives and policy directions, for the plan teams to confirm."
json.dump(fb, open(FB, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
tot = sum(len(v) for v in resps.values())
print(f"responses: {tot}; with a proposed UDF link: {len(links)}")
print(Counter(v["conf"] for v in links.values()))
print("by pillar:", Counter(next(t["title"] for t in P["UDF"]["themes"] if t["id"] == v["pillar"]) for v in links.values()))
N = {}
def idx(n):
    N[n["id"]] = n
    for c in n["children"]: idx(c)
for p in d["plans"]:
    for t in p["themes"]: idx(t)
import random; random.seed(3)
for rid in random.sample(list(links), 14):
    v = links[rid]; n = N[rid]; o = N[v["udf"]]
    print(f"  {rid[:4]} {v['conf']:6} {(n['code']+' '+(n['title'] or n['text']))[:55]:55} -> {o['code']} {o['title'][:50]} | {', '.join(v['udfWords'][:4])}")
