"""Apply the workshop grouping (build/grouping.json) to feedback.json and check it.
Checks: every collated issue is placed exactly once; group names appear verbatim in the workbook;
sub-group labels are all from the transcribed analysis-chart label list.
Usage: python group_feedback.py <grouping.json> <workbook.xlsx> <feedback.json in> <feedback.json out>"""
import sys, json, re
from collections import Counter
import openpyxl
G, X, FIN, FOUT = sys.argv[1:5]
g = json.load(open(G, encoding="utf-8")); f = json.load(open(FIN, encoding="utf-8"))
cells = set()
for ws in openpyxl.load_workbook(X, data_only=True).worksheets:
    for row in ws.iter_rows(values_only=True):
        cells |= {str(v).strip() for v in row if v is not None}
labels = {l: src for src, ls in g["pdfLabels"].items() for l in ls}
byN = {c["n"]: c for c in f["compiled"]}
R = {r["id"]: r for r in f["raw"]}
seen = Counter()
def join(ls): return ls[0] if len(ls) == 1 else ", ".join(ls[:-1]) + " and " + ls[-1]
out_groups = []
for gi, grp in enumerate(g["groups"]):
    assert grp["name"] in cells, f'group name not in workbook: {grp["name"]}'
    subs = []
    for si, s in enumerate(grp["subs"]):
        for l in s["labels"]: assert l in labels, f"label not in transcribed chart list: {l}"
        key = f'{grp["key"]}-{si + 1}'
        ids = []
        for n in s["issues"]:
            c = byN[str(n)]; seen[str(n)] += 1
            themes = Counter(R[m["raw"]]["theme"].replace("Aesthetics", "Aesthetic") for m in c["rawMatches"] if R[m["raw"]]["theme"])
            c["group"] = {"group": grp["key"], "sub": key, "noteThemes": dict(themes), "agrees": grp["name"] in themes}
            ids.append(c["id"])
        subs.append({"key": key, "name": join(s["labels"]), "labels": [{"label": l, "chart": labels[l]} for l in s["labels"]], "issues": ids})
    out_groups.append({"key": grp["key"], "name": grp["name"], "subs": subs})
missing = [c["n"] for c in f["compiled"] if seen[c["n"]] == 0]
dupes = [n for n, k in seen.items() if k > 1]
assert not missing and not dupes, (missing, dupes)
f["grouping"] = {"note": g["note"], "groups": out_groups}
f["notes"].append({"src": "grouping", "note": "Sub-group names are the sub-topic labels in the analysis charts on pages 5–9, read from the chart images. Abbreviated labels the analysis does not explain (UDS, SM, HR, HR/SM, SIA, RTL) are not used."})
json.dump(f, open(FOUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
agree = sum(1 for c in f["compiled"] if c["group"]["agrees"]); with_t = sum(1 for c in f["compiled"] if c["group"]["noteThemes"])
print(f'{len(out_groups)} groups, {sum(len(x["subs"]) for x in out_groups)} sub-groups, all {len(f["compiled"])} collated issues placed once.')
print(f'{with_t} issues have session themes on their notes; the group matches one of those themes for {agree}.')
for x in out_groups: print(" ", x["name"], [ (s["name"], len(s["issues"])) for s in x["subs"] ])
