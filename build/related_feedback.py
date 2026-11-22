"""Find related content in the plans for collated issues that have no matching response in a plan they are
tagged to (and for issues with no response in any plan). Uses the published word groups in related_terms.json:
a response is related when a word group present in the issue's headline also appears anywhere in the response,
including its sub-actions, KPIs and outputs. Evidence (the words on both sides, and where they occur) is kept.
Usage: python related_feedback.py <data.json> <related_terms.json> <feedback.json in/out>"""
import sys, re, json
DATA, TERMS, FB = sys.argv[1:4]
d = json.load(open(DATA, encoding="utf-8")); T = json.load(open(TERMS, encoding="utf-8")); fb = json.load(open(FB, encoding="utf-8"))
P = {p["key"]: p for p in d["plans"]}
GROUPS = T["groups"]
def words_in(text, terms):
    low = " " + re.sub(r"[^a-z0-9 ]+", " ", (text or "").lower()) + " "
    return [t for t in terms if f" {t} " in low]
def resp_nodes(key):
    out = []
    def w(n):
        if (key == "EMP" and n["kind"] == "action") or (key in ("SDMP", "LMP", "TMP") and n["kind"] == "objective") or (key == "UDMP" and n["kind"] == "strategy"):
            out.append(n)
        for c in n["children"]: w(c)
    for t in P[key]["themes"]: w(t)
    return out
def parts(n, top=True):
    """(where, text) pieces of a response: its own title/text, its fields, and every descendant."""
    out = [("title" if top else (n.get("code") or "detail"), (n.get("title") or "") + " " + (n.get("text") or ""))]
    for k, v in (n.get("fields") or {}).items():
        out.append((k, " ".join(v) if isinstance(v, list) else str(v)))
    for c in n["children"]: out += parts(c, False)
    return out
RESP = {k: resp_nodes(k) for k in ("SDMP", "LMP", "TMP", "EMP", "UDMP")}
def strong(c, k):
    if any(t["plan"] == k for t in c.get("traces", [])): return True
    return any(p["plan"] == k and p["conf"] != "low" for p in c["proposals"])
added = 0; fixed = []
for c in fb["compiled"]:
    head = c["summary"]; full = c["summary"] + " " + c["details"]
    head_groups = {g: words_in(head, ts) for g, ts in GROUPS.items()}
    head_groups = {g: w for g, w in head_groups.items() if w}
    if not head_groups:   # fall back to the details when the headline carries no group word
        head_groups = {g: w for g, w in ((g, words_in(full, ts)) for g, ts in GROUPS.items()) if w}
    any_strong = any(strong(c, k) for k in RESP)
    targets = [k for k in RESP if k in c["taggedPlans"] and not strong(c, k)] if (any_strong or c["taggedPlans"]) else [k for k in RESP if not strong(c, k)]
    rel = []
    for k in targets:
        scored = []
        for n in RESP[k]:
            hits, score = [], 0
            for g, iw in head_groups.items():
                found, in_title, exact = set(), False, False
                for where, txt in parts(n):
                    pw = words_in(txt, GROUPS[g])
                    if pw:
                        found |= set(pw)
                        if where == "title": in_title = True
                        if set(pw) & set(iw): exact = True
                        if not any(h["group"] == g for h in hits): hits.append({"group": g, "issueWords": iw, "planWords": [], "where": where})
                if found:
                    h = next(h for h in hits if h["group"] == g); h["planWords"] = sorted(found)[:5]
                    if in_title: h["where"] = "title"
                    score += len(found) + (3 if exact else 0) + (2 if in_title else 0)
            if hits: scored.append((score, n, hits))
        scored.sort(key=lambda x: -x[0])
        if scored:
            top = scored[0][0]
            for score, n, hits in scored[:3]:
                if score < 4 or score < 0.6 * top: continue
                rel.append({"plan": k, "target": n["id"], "score": score, "groups": hits})
    if rel:
        c["related"] = rel; added += len(rel)
        fixed.append((c["summary"][:40], sorted({r["plan"] for r in rel})))
    else:
        c["related"] = []
fb["relatedNote"] = T["note"]; fb["relatedGroups"] = GROUPS
json.dump(fb, open(FB, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print("related links added:", added, "for", len(fixed), "issues")
N = {}
def idx(n):
    N[n["id"]] = n
    for ch in n["children"]: idx(ch)
for p in d["plans"]:
    for t in p["themes"]: idx(t)
for c in fb["compiled"]:
    if c["summary"].startswith(("Urban heat", "Evacuation", "Telecom", "Homeowner", "Lack of greenery", "Noise")):
        print("##", c["summary"])
        for r in c["related"]:
            n = N[r["target"]]
            print("   ", r["plan"], (n["code"] + " " + (n["title"] or n["text"]))[:60], "|", "; ".join(f'{h["group"]}: {"/".join(h["issueWords"])} ~ {"/".join(h["planWords"])} ({h["where"]})' for h in r["groups"])[:150])
