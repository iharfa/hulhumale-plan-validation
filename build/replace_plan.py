"""Re-extract ONE plan from a new version of its Word document and swap it into data.json,
leaving the other plans exactly as they are. Use when only one document has changed and the
others are not to hand.

Usage: python build/replace_plan.py <KEY> <txt_dir> <docx_dir> <new_file_stem> <data.json>
  e.g. python build/replace_plan.py TMP txt docx "Hulhumale Transport Masterplan.V3.Validation" data.json

It runs the same extractor as extract_explorer.py (do_<key>), with FILES[<KEY>] pointed at the new
file, then replaces that plan and its integrity notes in data.json. Run build/verify.py afterwards.
"""
import sys, os, json

KEY, TXT, DOCX, STEM, DATA = sys.argv[1:6]
here = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(here, 'extract_explorer.py'), encoding='utf-8').read()
body = src[:src.index('for f in (do_udf, do_udmp')]   # definitions only; skip the run-everything tail

ns = {'__name__': 'extract_explorer_partial'}
sys.argv = ['extract_explorer.py', TXT, DOCX, os.devnull]
exec(compile(body, 'extract_explorer.py', 'exec'), ns)
ns['FILES'][KEY] = STEM
ns['do_' + KEY.lower()]()
new_plan = next(p for p in ns['plans'] if p['key'] == KEY)
new_notes = [n for n in ns['integrity'] if n['plan'] == KEY]

data = json.load(open(DATA, encoding='utf-8'))
i = next(i for i, p in enumerate(data['plans']) if p['key'] == KEY)
old = data['plans'][i]
data['plans'][i] = new_plan
data['integrity'] = [n for n in data['integrity'] if n['plan'] != KEY] + new_notes
json.dump(data, open(DATA, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)

def count(n, k): return (1 if n['kind'] == k else 0) + sum(count(c, k) for c in n['children'])
for label, p in (('before', old), ('after', new_plan)):
    cnt = {k: sum(count(t, k) for t in p['themes']) for k in ('objective', 'strategy', 'action', 'subaction')}
    print(label, p['file'], '| themes', len(p['themes']), cnt, '| issues', len(p['issues']), 'linked', sum(1 for x in p['issues'] if x['links']))
print('integrity notes for', KEY, ':', len(new_notes))
for n in new_notes: print(' -', n['note'][:160])
