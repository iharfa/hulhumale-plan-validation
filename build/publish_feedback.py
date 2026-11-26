"""Write the public copy of the engagement data that the website loads.

feedback.json (full: every session note with its text, details and proposed solutions) stays in the
repository for the build scripts and is not deployed (see .vercelignore). The website loads
feedback.public.json, which keeps only what the public pages show:
  - sessions (name, date, participants) and the analysis counts
  - each session note as an ID and its session only (for the note counts), no text
  - each collated issue's summary, sessions, group and its links to the plans (with their evidence)

Usage: python build/publish_feedback.py feedback.json feedback.public.json
"""
import sys, json

src, out = sys.argv[1], sys.argv[2]
fb = json.load(open(src, encoding="utf-8"))

KEEP_ISSUE = ("id", "summary", "meetings", "group", "taggedPlans", "traces", "proposals", "related")
pub = {
    "meetings": fb["meetings"],
    "raw": [{"id": r["id"], "meeting": r["meeting"]} for r in fb["raw"]],
    "compiled": [dict({k: c[k] for k in KEEP_ISSUE if k in c}, rawMatches=[{"raw": m["raw"]} for m in c.get("rawMatches", [])])
                 for c in fb["compiled"]],
}
for k in ("analysis", "sources", "planNames", "grouping", "udfLinks", "udfNote", "relatedNote", "relatedGroups"):
    if k in fb: pub[k] = fb[k]

json.dump(pub, open(out, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
full, slim = len(json.dumps(fb, ensure_ascii=False)), len(json.dumps(pub, ensure_ascii=False))
print(f"{out}: {len(pub['raw'])} note IDs (no text), {len(pub['compiled'])} collated issues; {slim // 1024} KB (full file {full // 1024} KB)")
