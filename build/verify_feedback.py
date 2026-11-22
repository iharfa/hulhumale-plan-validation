"""Check every piece of engagement text in feedback.json against the workbook cells and the PDF text.
Usage: python verify_feedback.py <workbook.xlsx> <analysis_pdf_text.txt> <feedback.json>"""
import sys, re, json
import openpyxl
X, PT, FJ = sys.argv[1], sys.argv[2], sys.argv[3]
n = lambda s: re.sub(r"\s+", " ", str(s).replace(" ", " ")).strip()
cells = []
for ws in openpyxl.load_workbook(X, data_only=True).worksheets:
    for row in ws.iter_rows(values_only=True):
        cells += [n(v) for v in row if v is not None]
corpus = "\n".join(cells) + "\n" + n(open(PT, encoding="utf-8").read())
f = json.load(open(FJ, encoding="utf-8"))
checked, bad = 0, []
def chk(s, where):
    global checked
    if not s: return
    for part in re.split(r"\n", str(s)):
        p = n(part)
        if not p: continue
        checked += 1
        if p not in corpus: bad.append((where, p[:100]))
for r in f["raw"]:
    for k in ("summary", "details", "type", "meetingCell", "plansCell", "theme", "solution", "included"): chk(r[k], r["id"] + "." + k)
    for t in r["tags"]: chk(t, r["id"] + ".tag")
for c in f["compiled"]:
    for k in ("summary", "details", "type", "meetingCell", "solution"): chk(c[k], c["id"] + "." + k)
    for m in c["rawMatches"]:
        for s in m["shared"]: chk(s, c["id"] + ".shared")
for m in f["meetings"]:
    for k in ("date", "participants", "label"): chk(m[k], "meeting." + k)
A = f["analysis"]
for k in ("totalIssues", "crossCutting", "totalParticipants"): chk(A[k], "analysis." + k)
for s in A["sections"]:
    chk(s["total"], "section.total"); chk(s["note"], "section.note")
    for p in s["points"]: chk(p, "section.point " + s["plan"])
for b in A["byPlan"]: chk(str(b["count"]), "byPlan")
print(f"checked {checked} engagement text segments; {len(bad)} not found word for word")
for b in bad[:30]: print("  FAIL", b)
sys.exit(1 if bad else 0)
