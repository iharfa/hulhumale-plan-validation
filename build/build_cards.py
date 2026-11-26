"""Build workshop 'cards' from the verified data.json. Copies text only; adds no plan content.
Only links the documents state are used (no proposed links).
Usage: python -P build_cards.py <data.json> <cards.json>
"""
import sys, json
d = json.load(open(sys.argv[1], encoding='utf-8'))
P = {p['key']: p for p in d['plans']}
N = {}
def idx(n):
    N[n['id']] = n
    for c in n['children']: idx(c)
for p in d['plans']:
    for t in p['themes']: idx(t)

cards = []
def add(**c): cards.append(c)
def nt(n): return n['title'] or n['text']
def prop(n, kids=True, kidkind=None):
    out = {'code': n['code'], 't': nt(n), 'k': n['kind']}
    if kids:
        ch = [c for c in n['children'] if kidkind is None or c['kind'] == kidkind]
        if ch: out['kids'] = [{'code': c['code'], 't': nt(c)} for c in ch]
    return out

# UDF: vision + pillars
p = P['UDF']
add(id='UDF-vision', plan='UDF', q='vision', title='Vision and goal', said=[], saidLabel='',
    props=[{'code': v['label'], 't': v['text']} for v in p['vision']], propLabel='The UDF sets out',
    src=p['file'] + ' · Sections 4.1–4.2')
add(id='UDF-pillars', plan='UDF', q='direction', title='Policy pillars', said=[], saidLabel='',
    props=[{'code': t['code'], 't': t['title'], 'kids': [{'code': o['code'], 't': o['title']} for o in t['children']]} for t in p['themes']],
    propLabel='Pillars and their strategic objectives', src=p['file'] + ' · Section 4.4')

# UDMP
p = P['UDMP']
add(id='UDMP-vision', plan='UDMP', q='vision', title='Vision: Live, Work, Play', said=[], saidLabel='',
    props=[{'code': v['label'], 't': v['text']} for v in p['vision']], propLabel='The Masterplan sets out', src=p['file'] + ' · Introduction > Vision')
add(id='UDMP-issues', plan='UDMP', q='issues', title='Major issues identified', props=[], propLabel='',
    said=[{'t': i['title']} for i in p['issues']], saidLabel='Major issues (Diagnosis chapter)',
    note='The Masterplan says these were consolidated into seven planning themes but does not say which issue went to which theme.',
    src=p['file'] + ' · Planning Opportunities, Constraints and Key Issues')
for t in p['themes']:
    add(id='UDMP-' + t['id'].split(':')[1], plan='UDMP', q='direction', title=f"{t['code']} – {t['title']}", said=[], saidLabel='',
        props=[{'code': o['code'], 't': o['title'], 'kids': [{'code': s['code'], 't': s['title']} for s in o['children']]} for o in t['children']],
        propLabel='Objectives and strategies', src=p['file'] + ' · ' + t['loc'])

# SDMP
p = P['SDMP']
add(id='SDMP-vision', plan='SDMP', q='vision', title='By 2040', said=[], saidLabel='',
    props=[{'code': v['label'].replace('By 2040 – ', ''), 't': v['text']} for v in p['vision']], propLabel='Theme statements “By 2040”',
    src=p['file'] + ' · Chapter 4, each theme', note='No plan-level vision text was found in this document; these are the theme-level statements.')
for t in p['themes']:
    add(id='SDMP-' + t['id'].split(':')[1], plan='SDMP', q='address', title=f"{t['code']} – {t['title']}",
        said=[{'t': i['title'], 'd': i['text']} for i in p['issues'] if i['links'] == [t['id']]], saidLabel='Current thematic context',
        props=[prop(o) for o in t['children']], propLabel='Objectives and actions',
        note='The plan places these issues and objectives in the same theme; it does not link individual issues to individual actions.',
        src=p['file'] + ' · ' + t['loc'])

# LMP
p = P['LMP']
add(id='LMP-vision', plan='LMP', q='vision', title='Vision and mission', said=[], saidLabel='',
    props=[{'code': v['label'], 't': v['text']} for v in p['vision']], propLabel='The Landscape Masterplan sets out', src=p['file'] + ' · Chapter 3')
add(id='LMP-issues', plan='LMP', q='issues', title='Major issues identified', props=[], propLabel='',
    said=[{'t': i['title']} for i in p['issues'] if not i['links']], saidLabel='Major issues (Chapter 5)',
    src=p['file'] + ' · Chapter 5')
for t in p['themes']:
    add(id='LMP-' + t['id'].split(':')[1], plan='LMP', q='address', title=f"{t['code']} – {t['title']}",
        said=[{'t': i['title']} for i in p['issues'] if i['links'] == [t['id']]], saidLabel='Key issues',
        props=[prop(o) for o in t['children']], propLabel='Objectives and actions',
        note='Issues and objectives are listed in the same theme chapter; the plan does not link individual issues to individual actions.',
        src=p['file'] + ' · ' + t['loc'])

# EMP
p = P['EMP']
add(id='EMP-vision', plan='EMP', q='vision', title='Vision', said=[], saidLabel='',
    props=[{'code': v['label'], 't': v['text']} for v in p['vision']], propLabel='The Environment Master Plan sets out', src=p['file'] + ' · Sections 3.2–3.4')
cats = []
for i in p['issues']:
    if i['group'] not in cats and 'fields' not in i: cats.append(i['group'])
for k, cat in enumerate(cats, 1):
    iss = [i for i in p['issues'] if i['group'] == cat]
    acts = []
    for i in iss:
        for l in i['links']:
            if l not in acts: acts.append(l)
    add(id=f'EMP-g{k}', plan='EMP', q='address', title=cat,
        said=[{'t': i['title'], 'missing': bool(i.get('missing')), 'resolved': i.get('resolved', ''), 'by': i.get('addressedBy', '')} for i in iss],
        saidLabel='Raised in the public and stakeholder consultation (Appendix G)',
        props=[prop(N[a], kids=False) for a in acts], propLabel='Actions the plan names for these issues',
        src=p['file'] + ' · Appendix G and Section 5')
pres = [i for i in p['issues'] if 'fields' in i]
add(id='EMP-pressures', plan='EMP', q='address', title='Key environmental pressures', said=[], saidLabel='', props=[], propLabel='',
    pairs=[{'a': i['title'], 'ad': i['text'], 'b': i['fields']['EMP response']} for i in pres],
    pairsLabel=['Pressure and context', 'EMP response'], src=p['file'] + ' · Section 2.6')

# TMP: vision and goals, then one card per focus area. Issues are those Annex 01 says the focus area's actions address.
p = P['TMP']
if p['vision']:
    add(id='TMP-vision', plan='TMP', q='vision', title='Vision and goals', said=[], saidLabel='',
        props=[{'code': v['label'], 't': v['text']} for v in p['vision']], propLabel='The Transport Master Plan sets out',
        src=p['file'] + ' · Chapter 2A')
for t in p['themes']:
    focus = []
    for o in t['children']:
        f = o['fields']['Focus area']
        if f not in focus: focus.append(f)
    for f in focus:
        sds = [o for o in t['children'] if o['fields']['Focus area'] == f]
        ids = {o['id'] for o in sds} | {a['id'] for o in sds for a in o['children']}
        iss = [i for i in p['issues'] if set(i['links']) & ids]
        add(id=f"TMP-{t['id'].split(':')[1]}-{f.split(' – ')[0].replace(' ', '')}", plan='TMP', q='address',
            title=f, theme=f"{t['code']}: {t['title']}",
            said=[{'t': i['title'], 'g': i['group']} for i in iss], saidLabel='Issues these actions address (Chapter 3A, as mapped in Annex 01)',
            props=[prop(o) for o in sds], propLabel='Strategic directions and actions (Chapter 6)',
            src=p['file'] + ' · Chapters 3A and 6, Annex 01')

out = {'cards': cards, 'plans': {k: {'name': P[k]['name'], 'file': P[k]['file']} for k in P}, 'verification': d.get('verification')}
json.dump(out, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
from collections import Counter
print(len(cards), 'cards', dict(Counter(c['plan'] for c in cards)))
