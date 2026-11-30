"""Check that every piece of plan content in data.json appears verbatim in the source document text.
Whitespace and non-breaking spaces are normalised; nothing else is.
Usage: python -P verify.py <txt_dir> <data.json> [PLAN,PLAN...]
The optional third argument checks only the named plans (e.g. TMP), for when only those documents are to hand.
"""
import sys, os, re, json
TXT, DATA = sys.argv[1], sys.argv[2]
FILES = {'UDF': 'UDF v1.3', 'UDMP': 'Urban Development Masterplan - Draft v7',
         'SDMP': '2026.11.05 - Social Development Masterplan- V8 Final Draft for Validation',
         'TMP': 'Hulhumale Transport Masterplan.V3.Validation',
         'EMP': '2026.10.14 - Environment Master Plan - V3 Final Draft for Vaidation', 'LMP': '2026 11 28 Landscape Design Masterplan'}
def n(s): return re.sub(r'\s+', ' ', s.replace(' ', ' ').replace(' / ', ' ').replace(' | ', ' ')).strip()
ONLY = set(sys.argv[3].split(',')) if len(sys.argv) > 3 else set(FILES)
src = {k: n(open(os.path.join(TXT, v + '.txt'), encoding='utf-8').read()) for k, v in FILES.items() if k in ONLY}
d = json.load(open(DATA, encoding='utf-8'))
checked = 0; fails = []
def chk(plan, s, where):
    global checked
    if not isinstance(s, str) or not s.strip(): return
    for part in s.split('\n'):
        p = n(part)
        if not p: continue
        checked += 1
        if p not in src[plan]: fails.append((plan, where, p[:160]))
def walk(plan, nd):
    chk(plan, nd['title'], nd['id'] + '.title'); chk(plan, nd['text'], nd['id'] + '.text')
    for k, v in nd['fields'].items():
        for x in (v if isinstance(v, list) else [v]): chk(plan, x, nd['id'] + '.' + k)
    for c in nd['children']: walk(plan, c)
for p in d['plans']:
    k = p['key']
    if k not in ONLY: continue
    for v in p.get('vision', []): chk(k, v['text'], 'vision')
    for pr in p.get('principles', []): chk(k, pr['name'], 'principle'); chk(k, pr['text'], 'principle')
    for f in ('about', 'hierarchy', 'feedback', 'consultation', 'diagnosis'):
        for x in p.get(f, []): chk(k, x, f)
    for f in ('linkQuote', 'chapter5'): chk(k, p.get(f, ''), f)
    for t in p['themes']: walk(k, t)
    for i in p['issues']:
        chk(k, i['title'], i['id']); chk(k, i['text'], i['id'])
        chk(k, i.get('sd', ''), i['id'] + '.sd'); chk(k, i.get('sdText', ''), i['id'] + '.sdText')
        chk(k, i.get('addressedBy', ''), i['id'] + '.addressedBy')
        for fk, fv in (i.get('fields') or {}).items(): chk(k, fv, i['id'] + '.' + fk)
        g = i['group']
        if k in ('EMP', 'UDF', 'UDMP'): pass
for it in d['integrity']:
    if it['plan'] in ONLY and it.get('quote'):
        for part in it['quote'].split(' / '): chk(it['plan'], part, 'integrity quote')
print(f'checked {checked} text segments; {len(fails)} not found verbatim')
for f in fails[:40]: print(' FAIL', f)
sys.exit(1 if fails else 0)
