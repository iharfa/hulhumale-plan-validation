"""Read the stakeholder engagement workbook and the feedback-analysis PDF text, verbatim.
No text is written by this script; it only copies cells and PDF lines, and records which
grouping each item came from. Staff working notes in unlabelled columns are left out.
Usage: python extract_feedback.py <workbook.xlsx> <analysis_pdf_text.txt> <out.json>
"""
import sys, re, json
import openpyxl

XLSX, PDFTXT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
wb = openpyxl.load_workbook(XLSX, data_only=True)

MEETINGS = [  # key, sheet, PDF label (page 2)
    ("HDC", "HDC Internal", "HDC internal"),
    ("INST", "Institutions", "Institutions"),
    ("NGO", "NGOs, CBOs & Associations", "NGO’s & Associations"),
    ("STU", "Students", "Students"),
    ("PUB1", "Public session 1", "Public, Group 1"),
    ("PUB2", "Public session 2", "Public, Group 2"),
]
FIELD = {  # header text -> field name
    "#": "n", "Issues": "summary", "Comment Summary": "summary", "Comment Details": "details", "Type": "type",
    "From Which Meeting": "meetingCell", "Related to Plan(s)": "plansCell", "Related Plan(s) / Theme": "plansCell",
    "Related theme": "theme", "Proposed Solution by stakeholder": "solution", "Proposed Solution by Stakeholder": "solution",
    "Included solutions in the plan": "included",
}
notes = []
def clean(v):
    if v is None: return ""
    s = str(v).replace("\r", "").replace(" ", " ").strip()
    return "" if s == "-" else s

def read_sheet(name):
    ws = wb[name]
    rows = list(ws.iter_rows(values_only=True))
    hdr = [clean(h) for h in rows[0]]
    cols = {i: FIELD[h] for i, h in enumerate(hdr) if h in FIELD}
    dropped = [i for i, h in enumerate(hdr) if h not in FIELD]
    out = []
    for r_i, r in enumerate(rows[1:], 2):
        rec = {"row": r_i}
        for i, f in cols.items():
            rec[f] = clean(r[i]) if i < len(r) else ""
        extra = [clean(r[i]) for i in dropped if i < len(r) and clean(r[i])]
        if not (rec.get("summary") or rec.get("details") or rec.get("solution")):
            continue
        if extra: rec["_droppedCells"] = len(extra)
        out.append(rec)
    return out

PLAN_TAG = {"social": "SDMP", "socia": "SDMP", "landscape": "LMP", "transport": "TMP", "environment": "EMP",
            "urban planning": "UDMP", "urban": "UDMP"}
def plan_tags(cell):
    tags = [t.strip() for t in re.split(r"[\n/,]", cell or "") if t.strip()]
    return tags, sorted({PLAN_TAG[t.lower()] for t in tags if t.lower() in PLAN_TAG})

raw = []
for key, sheet, label in MEETINGS:
    recs = read_sheet(sheet)
    dropped = sum(1 for r in recs if r.get("_droppedCells"))
    if dropped:
        notes.append({"src": "workbook", "note": f'Sheet "{sheet}": {dropped} row(s) have text in unlabelled columns (staff working notes or stray plan lists). These are left out of the tool.'})
    for k, r in enumerate(recs, 1):
        tags, plans = plan_tags(r.get("plansCell", ""))
        raw.append({"id": f"R-{key}-{k}", "meeting": key, "sheet": sheet, "row": r["row"], "n": r.get("n", ""),
                    "summary": r.get("summary", ""), "details": r.get("details", ""), "type": r.get("type", ""),
                    "meetingCell": r.get("meetingCell", ""), "plansCell": r.get("plansCell", ""), "tags": tags, "plans": plans,
                    "theme": r.get("theme", ""), "solution": r.get("solution", ""), "included": r.get("included", "")})

MKEY = {"ngos": "NGO", "students": "STU", "public session 1": "PUB1", "public session 2": "PUB2", "hdc internal": "HDC",
        "institutions": "INST", "insitutions": "INST"}
def norm(s): return re.sub(r"\s+", " ", (s or "").lower()).strip(" .;:/")
raw_text = {r["id"]: norm(" ".join([r["summary"], r["details"], r["solution"]])) for r in raw}
compiled = []
for k, r in enumerate(read_sheet("COMPILED"), 1):
    toks = [t.strip() for t in re.split(r"[,/\n]", r.get("meetingCell", "")) if t.strip()]
    meetings = [MKEY[t.lower()] for t in toks if t.lower() in MKEY]
    unknown = [t for t in toks if t.lower() not in MKEY]
    if unknown: notes.append({"src": "workbook", "note": f'COMPILED row {r["row"]}: meeting name(s) not recognised: {", ".join(unknown)}'})
    frags = [f.strip() for f in re.split(r"[;\n]| / ", " / ".join([r.get("summary", ""), r.get("details", ""), r.get("solution", "")])) if len(f.strip()) >= 12]
    matches = {}
    for f in frags:
        nf = norm(f)
        if len(nf) < 12: continue
        for rid, t in raw_text.items():
            if nf in t:
                matches.setdefault(rid, []).append(f)
    compiled.append({"id": f"C-{k}", "row": r["row"], "n": r.get("n", ""), "summary": r.get("summary", ""), "details": r.get("details", ""),
                     "type": r.get("type", ""), "meetingCell": r.get("meetingCell", ""), "meetings": meetings,
                     "plansCell": r.get("plansCell", ""), "solution": r.get("solution", ""),
                     "rawMatches": [{"raw": rid, "shared": fs[:3]} for rid, fs in matches.items()]})

# ---- PDF analysis (text lines quoted as extracted) ----
pdf = open(PDFTXT, encoding="utf-8").read()
pages = {int(m.group(1)): m.group(2).strip() for m in re.finditer(r"--- PAGE (\d+)\n(.*?)(?=\n--- PAGE |\Z)", pdf, re.S)}
p2 = [l.strip() for l in pages[2].split("\n") if l.strip()]
mtg = {}
for key, sheet, label in MEETINGS:
    i = p2.index(label)
    date = (p2[i + 1] + " " + p2[i + 2]).replace("  ", " ").strip()
    mtg[key] = {"key": key, "sheet": sheet, "label": label, "date": re.sub(r"\s+", " ", date), "participants": p2[i + 3]}
total_participants = next(l for l in p2 if l.startswith("TOTAL PARTICIPANTS"))
def section(page, plan):
    lines = [l.strip() for l in pages[page].split("\n") if l.strip()]
    tot = next((l for l in lines if l.startswith("TOTAL ISSUES")), "")
    pts, cur = [], None
    for l in lines[lines.index("Core repeated points raised") + 1:] if "Core repeated points raised" in lines else []:
        if l.startswith("o "): cur = l[2:].strip(); pts.append(cur)
        elif cur is not None and not re.match(r"^(TOTAL|Socio)", l): pts[-1] = pts[-1] + " " + l
        elif re.match(r"^(TOTAL|Socio)", l): cur = None
    return {"plan": plan, "page": page, "total": tot, "points": pts, "note": next((l for l in lines if l.startswith("*")), "")}
analysis = {
    "title": " ".join(pages[1].split("\n")[:3]).strip(),
    "subtitle": pages[1].split("\n")[2].strip() if len(pages[1].split("\n")) > 2 else "",
    "totalIssues": "TOTAL COUNT - 731" if "TOTAL COUNT - 731" in pages[3] else "",
    "crossCutting": next((l.strip() for l in pages[4].split("\n") if "CROSS CUTTING ISSUES" in l), ""),
    "byPlan": [  # page 3 chart labels: values listed in order Social, Environment, Landscape, Transport, Others
        {"label": lab, "count": int(v)} for lab, v in zip(["Social", "Environment", "Landscape", "Transport", "Others"],
                                                      re.findall(r"^\s*(\d+)\s*$", pages[3], re.M))],
    "sections": [section(5, "Social"), section(6, "Landscape"), section(7, "Transport"), section(8, "Environment"),
                 section(9, "Others"), section(10, "Cross-cutting")],
    "totalParticipants": total_participants,
}
notes += [
    {"src": "analysis", "note": "The analysis counts 731 issues; the coded list behind those counts is not in the workbook, which holds the meeting notes and the 60 collated issues."},
    {"src": "analysis", "note": "Landscape total differs within the analysis: 142 on pages 3–4, “TOTAL ISSUES - 141” on page 6, and 124 in the page 6 chart label."},
    {"src": "analysis", "note": "Sub-topic counts in the analysis charts (for example Road, Parking) appear only in chart images, so the tool does not show them."},
    {"src": "workbook", "note": "The COMPILED sheet's “Related Plan(s) / Theme” column is empty for every row, so the workbook does not say which plan responds to each collated issue."},
    {"src": "workbook", "note": f'{sum(1 for c in compiled if not c["meetings"])} collated issue(s) have no meeting listed in “From Which Meeting”.'},
    {"src": "workbook", "note": "Both public sessions record the meeting as “General Public”; the tool tells them apart by sheet (Public session 1 / Public session 2)."},
    {"src": "workbook", "note": "Plan tags in the meeting sheets include “Urban Planning”, “Urban”, “Infrastructure”, “Governance” and “Economy”. The tool treats “Urban Planning” / “Urban” as the Urban Development Masterplan and shows the others as written."},
]
out = {"meetings": [mtg[k] for k, _, _ in MEETINGS], "raw": raw, "compiled": compiled, "analysis": analysis, "notes": notes,
       "sources": {"workbook": "stakeholder engagement, compiled data.xlsx", "analysis": "2025.12.29 Engagement feedback analysis.pdf"}}
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
from collections import Counter
print("raw notes", len(raw), dict(Counter(r["meeting"] for r in raw)))
print("compiled", len(compiled), "with exact-wording links to raw notes:", sum(1 for c in compiled if c["rawMatches"]))
print("raw with plan tags", sum(1 for r in raw if r["plans"]))
lnk = [c for c in compiled if any(next(r for r in raw if r["id"] == m["raw"])["plans"] for m in c["rawMatches"])]
print("compiled reachable to a plan via tagged raw notes:", len(lnk))
print("analysis byPlan", analysis["byPlan"], analysis["crossCutting"])
for k in mtg.values(): print(k)
