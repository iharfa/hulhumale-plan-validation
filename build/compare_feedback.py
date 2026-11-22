"""Compare the collated engagement issues with the master plans.
1. Documented traces: feedback wording that appears word for word in a plan's own issue list
   (e.g. EMP Appendix G), followed through to the responses that plan states for that issue.
2. Proposed matches: shared distinctive words between a collated issue and a plan response
   (objective, strategy, strategic direction or action). Labelled as proposals, never as plan content.
Usage: python compare_feedback.py <plans_data.json> <feedback.json> <out_feedback.json>
"""
import sys, re, json, math
from collections import Counter

PLANS, FB, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
d = json.load(open(PLANS, encoding="utf-8")); fb = json.load(open(FB, encoding="utf-8"))
P = {p["key"]: p for p in d["plans"] if p["key"] != "UDF"}
N = {}
def idx(n, parents):
    n["_parents"] = parents; N[n["id"]] = n
    for c in n["children"]: idx(c, parents + [n])
for p in P.values():
    for t in p["themes"]: idx(t, [])
ISS = {i["id"]: i for p in P.values() for i in p["issues"]}

def norm(s): return re.sub(r"\s+", " ", (s or "").lower()).strip(" .;:/")
STOP = set("""the and for with that this from are was were been have has had not but all any can our their there which into such than then
them they its also more most other some what when where who will would should could about over under very much many each per via upon onto
out off own same both few how why only just being does did done doing your you we us it is be to of in on at by or as an a no so if do up
need needs limited lack poor inadequate insufficient across within between through including improve strengthen ensure enhance develop
establish promote support city hulhumale hulhumalé urban public provide key new existing future current increase reduce create plan planning
management manage areas area well level levels based use make approach framework especially often etc lot lots issue issues some phase""".split())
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

# ---------- 1. documented traces: identical wording in a plan issue list ----------
issue_texts = [(iid, norm(i["title"])) for iid, i in ISS.items() if len(norm(i["title"])) >= 12]
def traces_for(texts):
    found = {}
    for t in texts:
        nt = norm(t)
        for iid, it in issue_texts:
            if it and (it == nt or (len(it) >= 25 and re.search(r"(^|\W)" + re.escape(it) + r"(\W|$)", nt))):
                found[iid] = t
    return found
for c in fb["compiled"]:
    texts = [c["summary"]] + [f.strip() for f in re.split(r"[;\n]| / ", c["details"]) if f.strip()]
    for m in c["rawMatches"]:
        r = next(x for x in fb["raw"] if x["id"] == m["raw"]); texts += [r["summary"], r["details"]]
    tr = traces_for(texts)
    c["traces"] = [{"planIssue": iid, "plan": ISS[iid]["id"].split(":")[0], "basis": ISS[iid]["basis"], "links": ISS[iid]["links"],
                    "matchedText": t} for iid, t in tr.items()]

# ---------- 2. proposed matches to plan responses ----------
def resp_nodes(key):
    p = P[key]; out = []
    def w(n):
        if key == "EMP" and n["kind"] == "action": out.append(n)
        elif key in ("SDMP", "LMP") and n["kind"] == "objective": out.append(n)
        elif key == "UDMP" and n["kind"] == "strategy": out.append(n)
        elif key == "TMP" and n["kind"] == "objective": out.append(n)
        for c in n["children"]: w(c)
    for t in p["themes"]: w(t)
    return out
def text_of(n, depth):
    t = (n.get("title") or "") + " " + (n.get("text") or "")
    if depth > 0:
        for c in n["children"]: t += " " + text_of(c, depth - 1)
    return t
DEPTH = {"EMP": 0, "SDMP": 1, "LMP": 2, "UDMP": 1, "TMP": 1}
HEAD = {k: (lambda n: n["title"] or n["text"]) for k in P}
DF = Counter(); ND = 0
cands = {k: resp_nodes(k) for k in P}
for k, lst in cands.items():
    for n in lst: ND += 1; DF.update(set(bag(text_of(n, DEPTH[k])).keys()))
for c in fb["compiled"]: ND += 1; DF.update(set(bag(c["summary"] + " " + c["details"]).keys()))
idf = lambda s: math.log(1 + ND / (1 + DF[s]))

for c in fb["compiled"]:
    ib_title = bag(c["summary"]); ib = bag(c["summary"] + " " + c["details"])
    tagged = sorted({pl for m in c["rawMatches"] for pl in next(x for x in fb["raw"] if x["id"] == m["raw"])["plans"]})
    c["taggedPlans"] = tagged
    props = []
    for k, lst in cands.items():
        scored = []
        for n in lst:
            hb, bb = bag(HEAD[k](n)), bag(text_of(n, DEPTH[k]))
            sh = [s for s in ib_title if s in hb]                    # headline words in the response title
            sbt = [s for s in ib_title if s in bb and s not in sh]   # headline words in the response text
            sd = [s for s in ib if s in bb and s not in sh and s not in sbt]  # detail words in the response text
            if not sh and not (sbt and len(sd) >= 2): continue       # must share the issue's headline words
            score = sum(3 * idf(s) for s in sh) + sum(2 * idf(s) for s in sbt) + sum(idf(s) for s in sd)
            if score >= 7: scored.append((score, n, sh, sbt + sd, hb, bb))
        scored.sort(key=lambda x: -x[0])
        for rank, (score, n, sh, sb, hb, bb) in enumerate(scored[:2]):
            if rank and score < 0.85 * scored[0][0]: break
            conf = "high" if (rank == 0 and len(sh) >= 2 and score >= 14) else "medium" if (sh and score >= 9) else "low"
            props.append({"plan": k, "target": n["id"], "conf": conf, "score": round(score, 1),
                          "issueWords": [ib[s] for s in sh + sb], "targetWords": [hb.get(s) or bb.get(s) for s in sh + sb],
                          "headline": [ib[s] for s in sh], "tagged": k in tagged})
    props.sort(key=lambda x: -x["score"])
    c["proposals"] = props

fb["planNames"] = {k: P[k]["name"] for k in P}
json.dump(fb, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
tr = [c for c in fb["compiled"] if c["traces"]]
print("collated issues with documented traces into a plan issue list:", len(tr))
for c in tr: print("  ", c["summary"][:45], "->", [(t["planIssue"], t["matchedText"][:40]) for t in c["traces"]][:3])
print("collated issues with proposals:", sum(1 for c in fb["compiled"] if c["proposals"]), "of", len(fb["compiled"]))
print("no match in any plan:", [c["summary"] for c in fb["compiled"] if not c["proposals"] and not c["traces"]])
print(Counter(p["conf"] for c in fb["compiled"] for p in c["proposals"]))
