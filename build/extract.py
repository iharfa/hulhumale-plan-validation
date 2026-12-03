"""Extract plan content VERBATIM from the text dumps of the six Word documents.
Nothing here writes plan content: every string placed in the data comes from a source line.
Usage: python -P extract.py <txt_dir> <docx_dir> <out.json>
"""
import sys, os, re, json
import docx

TXT, DOCX, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
NL = '\n'
FILES = {
    'UDF': 'UDF v1.3',
    'UDMP': 'Urban Development Masterplan - Draft v7',
    'SDMP': '2026.11.05 - Social Development Masterplan- V8 Final Draft for Validation',
    'TMP': 'Hulhumale Transport Masterplan.V3.Validation',
    'EMP': '2026.10.14 - Environment Master Plan - V3 Final Draft for Vaidation',
    'LMP': '2026 11 28 Landscape Design Masterplan',
}

def lines_of(k):
    t = open(os.path.join(TXT, FILES[k] + '.txt'), encoding='utf-8').read().replace(' ', ' ')
    out = []
    for l in t.split('\n'):
        if ' | ' in l: out.append(l)   # table row: keep empty-cell spacing intact
        else: out.append(re.sub(r' {2,}', ' ', l).rstrip())
    return out

def norm(s):
    return re.sub(r'\s+', ' ', s.replace(' ', ' ')).strip().lower().rstrip('.').strip()

def strip_bullet(s):
    return s[2:] if s.startswith('- ') else s

def strip_head(s):
    return re.sub(r'^#+ ', '', s)

def cells(line):
    return [c.strip() for c in line.split(' | ')]

integrity = []  # (plan, note, quote)
def note(plan, text, quote=None):
    integrity.append({'plan': plan, 'note': text, 'quote': quote})

def node(id, kind, code='', title='', text='', fields=None, children=None, loc=''):
    return {'id': id, 'kind': kind, 'code': code, 'title': title, 'text': text,
            'fields': fields or {}, 'children': children or [], 'loc': loc}

plans = []

# ---------------------------------------------------------------- UDF
def do_udf():
    L = lines_of('UDF')
    toc = {}
    for l in L[:80]:
        m = re.match(r'^([\d.]+)\.\t(.+)\t\d+$', l)
        if m: toc[m.group(1)] = m.group(2).strip()
    body_start = [i for i, l in enumerate(L) if l == 'Definitions and abbreviations'][-1]
    B = L[body_start:]
    def idx(s, start=0):
        for i in range(start, len(B)):
            if B[i] == s: return i
        raise KeyError(s)
    # challenges
    ch_names = [toc[f'3.2.{i}'] for i in range(1, 7)]
    i0 = idx('Key Urban Challenges'); iend = idx('Strategic Framework', i0)
    issues = []; cur = None
    for l in B[i0 + 1:iend]:
        if l in ch_names:
            cur = {'id': f'UDF:c{len(issues)+1}', 'group': 'Key Urban Challenges (Section 3.2)', 'title': l,
                   'text': '', 'links': [], 'basis': 'none', 'loc': 'Section 3.2 Key Urban Challenges'}
            issues.append(cur)
        elif cur is not None:
            cur['text'] = (cur['text'] + '\n' + l).strip()
    vis = B[idx('Vision', iend) + 1]
    goal = B[idx('Goal', iend) + 1]
    ip = idx('Guiding Principles', iend); ipp = idx('Policy Pillars', ip)
    pl = [strip_bullet(l) for l in B[ip + 1:ipp]]
    principles = [{'name': pl[j], 'text': pl[j + 1]} for j in range(0, len(pl) - 1, 2)]
    pillar_names = [toc[f'4.4.{i}'] for i in range(1, 9)]
    obj_names = {}
    for k, v in toc.items():
        m = re.match(r'^4\.4\.(\d)\.(\d)$', k)
        if m: obj_names[norm(v)] = (int(m.group(1)), int(m.group(2)), v)
    themes = []; th = None; ob = None
    iimp = idx('Implementation and Monitoring', ipp)
    for l in B[ipp + 1:iimp]:
        if l.startswith('- ') and l[2:] in pillar_names: continue
        if l in pillar_names:
            n = pillar_names.index(l) + 1
            th = node(f'UDF:p{n}', 'theme', f'Pillar {n}', l, '', loc=f'Section 4.4.{n}')
            themes.append(th); ob = None; continue
        if norm(l) in obj_names and not l.startswith('- '):
            a, b, _ = obj_names[norm(l)]
            ob = node(f'UDF:o{a}.{b}', 'objective', f'4.4.{a}.{b}', l, '', loc=f'Section 4.4.{a}.{b}')
            th['children'].append(ob); continue
        if ob is None:
            th['text'] = (th['text'] + '\n' + l).strip()
        elif l.startswith('- '):
            if not ob['text']:
                ob['text'] = l[2:]
            else:
                k = len(ob['children']) + 1
                ob['children'].append(node(f"{ob['id']}.d{k}", 'action', '', '', l[2:], loc=ob['loc']))
    # hierarchy & feedback quotes
    rel_i = idx('Relationship with Other Planning Instruments', iimp)
    rel = [l for l in B[rel_i + 1:] if l]
    fb = [l for l in B if l.startswith('Findings from monitoring and periodic reviews')]
    purpose = [strip_bullet(l) for l in B[idx('Framework Structure and Approach') + 1: idx('Framework Structure and Approach') + 7]]
    plans.append({
        'key': 'UDF', 'name': 'Urban Development Framework', 'file': FILES['UDF'] + '.docx', 'level': 0,
        'labels': {'theme': 'Policy pillar', 'objective': 'Strategic objective', 'action': 'Policy direction'},
        'vision': [{'label': 'Vision', 'text': vis, 'loc': 'Section 4.2'}, {'label': 'Goal', 'text': goal, 'loc': 'Section 4.1'}],
        'principles': principles,
        'about': purpose,
        'hierarchy': rel, 'feedback': fb,
        'themes': themes, 'issues': [],
        'linkMode': 'none',
        'linkNote': 'The UDF is the strategic framework at the top of the hierarchy. Issues are traced in the masterplans below it.',
    })
    if len(issues) != 6: note('UDF', f'Expected 6 challenges, parsed {len(issues)}')

# ---------------------------------------------------------------- UDMP
def do_udmp():
    L = lines_of('UDMP')
    def idx(s, start=0, starts=False):
        for i in range(start, len(L)):
            if (L[i].startswith(s) if starts else L[i] == s): return i
        raise KeyError(s)
    iv = idx('## Vision'); ie = idx('# Methodology', iv)
    vl = [l for l in L[iv + 1:ie] if l]
    vision = [{'label': 'Vision', 'text': vl[0], 'loc': 'Introduction > Vision'}]
    for l in vl[1:]:
        lab = 'Live' if l.startswith('Live ') else 'Work' if l.startswith('Work ') else 'Play' if l.startswith('Play ') else 'Vision'
        vision.append({'label': lab, 'text': l, 'loc': 'Introduction > Vision'})
    im = idx('Major Issues'); ic = idx('To provide a structured framework', im, True)
    issues = [{'id': f'UDMP:i{n+1}', 'group': 'Major Issues (Diagnosis chapter)', 'title': l, 'text': '', 'links': [],
               'basis': 'none', 'loc': 'Planning Opportunities, Constraints and Key Issues (Diagnosis)'}
              for n, l in enumerate(L[im + 1:ic])]
    consolidation = L[ic]
    diag_intro = [L[im - 2], L[im - 1]]
    hier = [l for l in L[idx('## Planning Hierarchy') + 1: idx('[TABLE 1]')] if l]
    themes = []
    i = idx('# Planning Themes and Objectives')
    theme_intro = [L[i + 1], L[i + 2]]
    iend = idx('# Planning Principles', i)
    th = None; intable = False; objs = {}; strs = {}
    for l in L[i + 3:iend]:
        m = re.match(r'^## UDM THEME 0(\d) – (.+)$', l)
        if m:
            n = int(m.group(1))
            th = node(f'UDMP:t{n}', 'theme', f'Theme {n}', m.group(2), '', loc=f'Planning Themes and Objectives > UDM Theme 0{n}')
            themes.append(th); objs = {}; strs = {}; continue
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': intable = False; continue
        if intable:
            c = cells(l)
            if c[0] == 'Objective': continue
            o, s, a = c[0], c[1], c[2]
            oc = re.match(r'^(UDM \d+\.\d+)\s+(.*)$', o); sc = re.match(r'^(UDM \d+\.\d+\.\d+)\s+(.*)$', s)
            if oc.group(1) not in objs:
                ob = node(f'UDMP:{oc.group(1)}', 'objective', oc.group(1), oc.group(2), '', loc=th['loc'] + ' table')
                th['children'].append(ob); objs[oc.group(1)] = ob
            if sc.group(1) not in strs:
                st = node(f'UDMP:{sc.group(1)}', 'strategy', sc.group(1), sc.group(2), '', loc=th['loc'] + ' table')
                objs[oc.group(1)]['children'].append(st); strs[sc.group(1)] = st
            st = strs[sc.group(1)]
            k = len(st['children'])
            st['children'].append(node(f"{st['id']}.{chr(97+k)}", 'action', chr(97 + k) + ')', '', a, loc=th['loc'] + ' table'))
        elif th is not None and l:
            th['text'] = (th['text'] + '\n' + l).strip()
    # implementation table
    allact = {}
    for t in themes:
        for o in t['children']:
            for s in o['children']:
                for a in s['children']:
                    allact[a['id']] = a
    it = idx('[TABLE 10]'); itend = idx('[/TABLE]', it)
    shifted = 0; mism = []; codemis = set(); spellmis = 0
    def spell(x):
        x = norm(x)
        for a_, b_ in (('neighbour', 'neighbor'), ('centre', 'center')): x = x.replace(a_, b_)
        return x
    for l in L[it + 2:itend]:
        c = cells(l)
        if not any(c): continue
        if len(c) < 8: c += [''] * (8 - len(c))
        oc, s, a, sub, meas, lead, sup, tim = c[:8]
        if meas == '' and tim and not re.search(r'term|ongoing|continuous', tim, re.I):
            meas, lead, sup, tim = lead, sup, tim, ''
            shifted += 1
        scode = re.match(r'^(UDM \d+\.\d+\.\d+)', s).group(1)
        am = re.match(r'^([a-z])\)\s*(.*)$', a)
        aid = f'UDMP:{scode}.{am.group(1)}'
        act = allact.get(aid)
        if act is None or spell(act['text']) != spell(am.group(2)):
            cand = [x for x in allact.values() if spell(x['text']) == spell(am.group(2))]
            if len(cand) == 1:
                if act is None or act is not cand[0]: codemis.add(f"{scode} {a[:2]} (Implementation Framework) = {cand[0]['id'][5:]} (theme table)")
                act = cand[0]
            else:
                mism.append(aid + ' | ' + a)
                if act is None: continue
        elif norm(act['text']) != norm(am.group(2)):
            spellmis += 1
        if norm(act['text']) != norm(am.group(2)): spellmis += 0
        aid = act['id']
        f = {}
        if meas: f['Key implementation measures'] = meas
        if lead: f['Lead'] = lead
        if sup: f['Supporting'] = sup
        if tim: f['Timing'] = tim
        sm = re.match(r'^([a-z]\.\d+)\s+(.*)$', sub)
        act['children'].append(node(f"{aid}.{sm.group(1)}", 'subaction', sm.group(1), '', sm.group(2), f, loc='Implementation Framework table'))
    if shifted:
        note('UDMP', f'{shifted} rows of the Implementation Framework table have an empty "Key implementation measures" cell with the remaining values shifted one column to the right; the tool reads them in their intended columns and leaves Timing blank for those rows.')
    if codemis:
        note('UDMP', 'The Implementation Framework table numbers some strategies differently from the theme tables; sub-actions are attached by matching the action wording. ' + '; '.join(sorted(codemis)))
    note('UDMP', 'The theme tables use US spelling (neighborhood, center) while the Implementation Framework table uses UK spelling (neighbourhood, centre) for the same actions. The tool shows the theme-table wording for actions and the Implementation Framework wording for sub-actions.')
    for m in mism:
        note('UDMP', 'Implementation Framework row whose action text differs from the theme table (shown as written in the theme table): ' + m)
    # numbering gaps
    for t in themes:
        codes = [int(o['code'].split('.')[1]) for o in t['children']]
        if codes != list(range(1, len(codes) + 1)):
            note('UDMP', f"Objective numbering in {t['code']} skips a number: " + ', '.join(o['code'] for o in t['children']))
    plans.append({
        'key': 'UDMP', 'name': 'Urban Development Masterplan', 'file': FILES['UDMP'] + '.docx', 'level': 1,
        'labels': {'theme': 'Planning theme', 'objective': 'Objective', 'strategy': 'Strategy', 'action': 'Action', 'subaction': 'Sub-action'},
        'vision': vision, 'about': theme_intro, 'hierarchy': hier, 'diagnosis': diag_intro + [consolidation],
        'themes': themes, 'issues': issues, 'linkMode': 'none',
        'linkNote': 'The Masterplan lists 16 Major Issues and states they were consolidated into seven planning themes, but does not say which issue went to which theme.',
        'linkQuote': consolidation,
    })

# ---------------------------------------------------------------- SDMP
def sdmp_priority_codes():
    d = docx.Document(os.path.join(DOCX, FILES['SDMP'] + '.docx'))
    ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
    pri = set(); fills = {}
    for t in d.tables:
        for r in t.rows:
            first = r.cells[0].text.strip()
            m = re.match(r'^Action (\d+\.\d+)', first)
            if not m: continue
            xml = r._tr
            f = set()
            for shd in xml.iter(ns + 'shd'):
                v = shd.get(ns + 'fill')
                if v and v.lower() not in ('auto', 'ffffff'): f.add(v.upper())
            for hl in xml.iter(ns + 'highlight'):
                f.add('HL:' + hl.get(ns + 'val'))
            fills[m.group(1)] = f
    return fills

def do_sdmp():
    L = lines_of('SDMP')
    fills = sdmp_priority_codes()
    yellowish = lambda f: any(x.startswith('HL:yellow') or x in ('FFFF00', 'FFF2CC', 'FFE599', 'FFD966', 'FFFF99', 'FFFFCC', 'FEF2CB', 'FFF2CC') for x in f)
    def idx(s, start=0, starts=False):
        for i in range(start, len(L)):
            if (L[i].startswith(s) if starts else L[i] == s): return i
        raise KeyError(s)
    consult = [L[idx('## Stakeholder Consultations & Identification of Key Social Issues') + k] for k in (1, 3, 4)]
    devthemes = L[idx('## Development of Themes and Objectives') + 1]
    rel = L[idx('# Relationship to Other Plans') + 1]
    themes = []; issues = []
    i = idx('# Chapter 4: The Themes of SDMP'); iend = idx('# Chapter 7: Monitoring')
    th = None; sec = None; iss = None; intable = False; ob = None; pending_desc = False
    for l in L[i + 1:iend]:
        m = re.match(r'^## Themes? (\d)\s*[–-]\s*(.+)$', l)
        if m:
            n = int(m.group(1))
            th = node(f'SDMP:t{n}', 'theme', f'Theme {n}', m.group(2).strip(), '', loc=f'Chapter 4 > Theme {n}')
            th['fields'] = {}
            themes.append(th); sec = 'intro'; continue
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': intable = False; continue
        if intable:
            c = cells(l)
            if c[0] == '#': continue
            mo = re.match(r'^Objective (\d+)$', c[0])
            ma = re.match(r'^Action (\d+\.\d+)$', c[0])
            if mo and (ob is None or ob['code'] != f'Objective {mo.group(1)}'):
                ob = node(f'SDMP:o{mo.group(1)}', 'objective', f'Objective {mo.group(1)}', c[1], '', loc=th['loc'] + ' > Objectives & Actions table')
                th['children'].append(ob); pending_desc = True; continue
            if ma:
                code = ma.group(1)
                f = {}
                if yellowish(fills.get(code, set())): f['Priority'] = 'Priority actions for 2027–2029, marked with - Yellow'
                ob['children'].append(node(f'SDMP:a{code}', 'action', f'Action {code}', '', c[1], f, loc=ob['loc']))
                pending_desc = False; continue
            txt = ' '.join(x for x in c if x)
            if mo: txt = c[1]
            if txt and pending_desc and not ob['text']:
                ob['text'] = txt
            continue
        if l.startswith('### '):
            h = l[4:]
            sec = {'By 2040': 'vision', 'Current Thematic Context': 'context', 'Objectives & Actions': 'oa',
                   'Relevant authorities and organizations': 'auth', 'Outputs': 'out'}.get(h, 'relevance' if 'Relevance' in h else h)
            iss = None; continue
        if l.startswith('#### ') and sec == 'context':
            iss = {'id': f'SDMP:i{len(issues)+1}', 'group': f"Theme {th['code'][6:]} – {th['title']}", 'title': l[5:], 'text': '',
                   'links': [th['id']], 'basis': 'theme', 'loc': th['loc'] + ' > Current Thematic Context'}
            issues.append(iss); continue
        if not l or l.startswith('Priority actions for'):
            if l: th['fields']['Priority key'] = l
            continue
        if sec == 'vision': th['fields']['By 2040'] = (th['fields'].get('By 2040', '') + '\n' + l).strip()
        elif sec == 'intro' or sec == 'relevance': th['text'] = (th['text'] + '\n' + l).strip()
        elif sec == 'context' and iss: iss['text'] = (iss['text'] + '\n' + l).strip()
        elif sec == 'auth': th['fields'].setdefault('Relevant authorities and organizations', []).append(strip_bullet(l))
        elif sec == 'out': th['fields'].setdefault('Outputs', []).append(strip_bullet(l))
    npri = sum(1 for t in themes for o in t['children'] for a in o['children'] if 'Priority' in a['fields'])
    fill_seen = sorted({x for f in fills.values() for x in f})
    if npri == 0:
        note('SDMP', 'The tables say priority actions for 2027–2029 are "marked with - Yellow", but no yellow marking could be read from the action rows, so priority is not shown. Colours found: ' + (', '.join(fill_seen) or 'none'))
    for t in themes:
        for o in t['children']:
            for a in o['children']:
                if re.match(r'^\d+\.\d+\.\d+ ', a['text']):
                    note('SDMP', f"{a['code']} text begins with a different number ({a['text'].split(' ')[0]}), likely left over from an earlier draft.", a['text'][:80])
            if not o['text']:
                note('SDMP', f"{o['code']} has no description row in the table.")
    plans.append({
        'key': 'SDMP', 'name': 'Social Development Masterplan', 'file': FILES['SDMP'] + '.docx', 'level': 2,
        'labels': {'theme': 'Theme', 'objective': 'Objective', 'action': 'Action'},
        'vision': [{'label': 'By 2040 – ' + t['title'], 'text': t['fields'].get('By 2040', ''), 'loc': t['loc'] + ' > By 2040'} for t in themes],
        'about': [devthemes], 'consultation': consult, 'hierarchy': [rel],
        'themes': themes, 'issues': issues, 'linkMode': 'theme',
        'linkNote': 'Issues are the "Current Thematic Context" topics in each theme chapter. The plan places objectives in the same theme but does not link individual issues to individual actions.',
    })
    note('SDMP', 'The plan refers to "the vision and mission" (Chapter 1), but no plan-level vision or mission text was found in the document text; it may be in a figure. The tool shows the theme-level "By 2040" statements instead.')
    note('SDMP', 'The "Links" column in every Objectives & Actions table is empty.')

# ---------------------------------------------------------------- TMP
# Transport Master Plan V3 (Validation). Chapter 3A lists 33 numbered issues (I-01 to I-33) in seven
# categories; Chapter 6 numbers every action (e.g. 1.1a) under a focus area and strategic direction;
# Annex 01 maps each issue to the actions that address it. Issues link to those named actions.
def tmp_codes(spec):
    """Expand an 'Addressed by' cell such as '2.6a, 2.6f, 2.6i–l' into action numbers."""
    out = []
    for part in re.split(r'\s*,\s*', spec.strip()):
        if not part: continue
        m = re.match(r'^(\d+\.\d+)([a-z])\s*[–-]\s*([a-z])$', part)
        if m:
            out += [m.group(1) + chr(c) for c in range(ord(m.group(2)), ord(m.group(3)) + 1)]
        else:
            out.append(part)
    return out

def do_tmp():
    L = lines_of('TMP')
    def idx(s, start=0, starts=False):
        for i in range(start, len(L)):
            if (L[i].startswith(s) if starts else L[i] == s): return i
        raise KeyError(s)
    loose = lambda x: re.sub(r'[^a-z0-9]', '', x.lower())

    # Chapter 6: themes > strategic directions (with their focus area) > numbered actions
    i6 = idx('# Chapter 6: Strategic Actions'); iA1 = idx('# Annex 01', starts=True)
    try: i6a = idx('# Chapter 6A', i6, starts=True)
    except KeyError: i6a = iA1
    themes = []; th = None; sds = {}; acts = {}; ch6_issues = {}
    intable = False
    for l in L[i6 + 1:i6a]:
        m = re.match(r'^## Theme (\d): (.+)$', l)
        if m:
            n = int(m.group(1)); th = node(f'TMP:t{n}', 'theme', f'Theme {n}', m.group(2), '', loc=f'Chapter 6 > Theme {n}')
            themes.append(th); continue
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': intable = False; continue
        if not intable: continue
        c = cells(l)
        if c[0] == 'Focus Area': continue
        if len(c) < 5 or not re.match(r'^\d+\.\d+[a-z]$', c[2]):
            note('TMP', 'Unparsed Chapter 6 table row', l[:120]); continue
        focus, sd, no, act, addressed = c[:5]
        key = (th['id'], focus, norm(sd))
        if key not in sds:
            k = len([x for x in sds if x[0] == th['id']]) + 1
            o = node(f"{th['id']}.s{k}", 'objective', focus.split(' – ')[0], sd, '', {'Focus area': focus}, loc=f"Chapter 6 > {th['code']} > {focus}")
            th['children'].append(o); sds[key] = o
        o = sds[key]
        f = {'Addressed issues': addressed} if addressed else {}
        a = node(f'TMP:{no}', 'action', no, '', act, f, loc=o['loc'])
        if a['id'] in acts: note('TMP', f'Action number {no} appears more than once in Chapter 6.')
        o['children'].append(a); acts[a['id']] = a
        for code in re.findall(r'I-\d\d', addressed):
            ch6_issues.setdefault(code, set()).add(no)

    # Chapter 6A: the time frame of each action (short, medium or long term)
    if i6a < iA1:
        intable = False; header = None
        for l in L[i6a + 1:iA1]:
            if l.startswith('[TABLE'): intable = True; header = None; continue
            if l == '[/TABLE]': intable = False; continue
            if not intable: continue
            c = cells(l)
            if c[0] == 'Time frame':
                header = 'bands'; continue
            if header == 'bands': continue   # the time-band definitions table
            if c[0] == 'Focus Area': continue
            if len(c) < 5 or not re.match(r'^\d+\.\d+[a-z]$', c[2]):
                note('TMP', 'Unparsed Chapter 6A table row', l[:120]); continue
            a = acts.get(f'TMP:{c[2]}')
            if not a: note('TMP', f'Chapter 6A gives a time frame for {c[2]}, which is not in Chapter 6.'); continue
            if norm(a['text']) != norm(c[3]): note('TMP', f'Action {c[2]} is worded differently in Chapter 6 and Chapter 6A. The tool follows Chapter 6.')
            if c[4]: a['fields']['Time frame'] = c[4]
        for a in acts.values():
            if 'Time frame' not in a['fields']: note('TMP', f'Action {a["code"]} has no time frame in Chapter 6A.')

    # Chapter 5: theme introductions and the description of each strategic direction
    i5 = idx('# Chapter 5: Strategic Themes')
    ch5_intro = L[i5 + 1]
    theme_ids = {t['code']: t for t in themes}
    cth = None; cfo = None
    for k in range(i5 + 1, i6):
        m = re.match(r'^## Theme (\d): (.+)$', L[k])
        if m:
            cth = theme_ids.get(f'Theme {m.group(1)}'); cfo = None
            if cth is None: continue
            cth['fields'].setdefault('Chapter 5 title', m.group(2))
            j = k + 1
            while j < i6 and L[j] != 'Focus Areas' and not L[j].startswith('#'):
                if L[j]: cth['text'] = (cth['text'] + NL + L[j]).strip()
                j += 1
            continue
        mf = re.match(r'^### (Focus \d+) [–-] (.+)$', L[k])   # some headings use a hyphen instead of an en dash
        if mf: cfo = f'{mf.group(1)} – {mf.group(2)}'; continue
        if cth is None or cfo is None or not L[k]: continue
        name = strip_bullet(L[k]) if L[k].startswith('- ') else L[k]
        match = [o for o in cth['children'] if loose(o['title']) == loose(name) and o['code'] == cfo.split(' – ')[0]]
        if not match: continue
        desc = []
        for l in L[k + 1:i6]:
            if not l: continue
            if l.startswith('- ') or l.startswith('#') or l.startswith('Issues addressed:') or l.startswith('[TABLE'): break
            desc.append(l)
        if desc and not match[0]['text']: match[0]['text'] = NL.join(desc)
        for j in range(k + 1, min(k + 12, i6)):
            if L[j] == 'Lead Agency | Supporting Partners':
                c = cells(L[j + 1])
                match[0]['fields']['Lead agency'] = c[0]
                if len(c) > 1: match[0]['fields']['Supporting partners'] = c[1]
                break
            if j > k + 1 and (L[j].startswith('- ') or L[j].startswith('#')): break

    # Chapter 3A: the 33 issues, grouped by category
    i3 = idx('# Chapter 3A: Key Issues and Findings'); i4 = idx('# Chapter 4', i3, starts=True)
    issues = []; cat = None; by_code = {}
    for l in L[i3 + 1:i4]:
        m = re.match(r'^## 3A\.\d+ (.+)$', l)
        if m: cat = m.group(1); continue
        mi = re.match(r'^- (I-\d\d): ', l)
        if mi and cat:
            i = {'id': f'TMP:{mi.group(1)}', 'group': cat, 'title': strip_bullet(l), 'text': '', 'links': [], 'basis': 'none',
                 'loc': f'Chapter 3A > {cat}'}
            issues.append(i); by_code[mi.group(1)] = i

    # Annex 01: the actions that address each issue
    annex_intro = L[iA1 + 1]
    intable = False; seen = set()
    for l in L[iA1 + 1:]:
        if l.startswith('#'): break
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': break
        if not intable: continue
        c = cells(l)
        if c[0] == 'Code' or len(c) < 4: continue
        code, _, _, spec = c[:4]
        i = by_code.get(code)
        if not i: note('TMP', f'Annex 01 lists {code}, which is not in Chapter 3A.'); continue
        seen.add(code)
        nos = tmp_codes(spec)
        missing = [x for x in nos if f'TMP:{x}' not in acts]
        if missing: note('TMP', f'Annex 01 says {code} is addressed by {", ".join(missing)}, but Chapter 6 has no action with that number.')
        i['links'] = [f'TMP:{x}' for x in nos if f'TMP:{x}' in acts]
        i['basis'] = 'action' if i['links'] else 'none'
        i['addressedBy'] = spec
        i['loc'] = f'Chapter 3A > {i["group"]}; Annex 01'
        ch6 = ch6_issues.get(code, set())
        only_annex = sorted(set(nos) - ch6); only_ch6 = sorted(ch6 - set(nos))
        if only_annex or only_ch6:
            note('TMP', f'{code}: Annex 01 and the "Addressed Issues" column of Chapter 6 differ.'
                 + (f' Only in Annex 01: {", ".join(only_annex)}.' if only_annex else '')
                 + (f' Only in Chapter 6: {", ".join(only_ch6)}.' if only_ch6 else '')
                 + ' The tool follows Annex 01.')
    for code in by_code:
        if code not in seen: note('TMP', f'{code} is listed in Chapter 3A but not in Annex 01.')

    # Vision and goals (Chapter 2A)
    i2a = idx('# Chapter 2A: Vision and Goals'); i3m = idx('# Chapter 3: Methodology')
    vision = []
    iv = idx('Vision', i2a)
    vision.append({'label': 'Vision', 'text': L[iv + 1], 'loc': 'Chapter 2A'})
    intable = False
    for l in L[iv + 2:i3m]:
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': break
        if not intable: continue
        c = cells(l)
        if c[0] == 'Goal' or len(c) < 2: continue
        vision.append({'label': 'Goal ' + c[0], 'text': c[1], 'loc': 'Chapter 2A > Goals'})

    ex = L[idx('# Chapter 1: Executive Summary') + 1: idx('# Chapter 2: Introduction to the Transport Master Plan')]
    if any(l.startswith('High-level overview') for l in ex):
        note('TMP', 'Chapter 1 Executive Summary contains placeholder notes only.', ' / '.join(ex))
    intro = [l for l in L[idx('# Chapter 2: Introduction to the Transport Master Plan') + 1: i2a] if l]
    consult = [l for l in L[idx('### 3.2.2 Stakeholder Consultation Sessions') + 1: idx('## 3.3 Development of Themes')] if l.startswith('Stakeholder consultation sessions were held')]
    plans.append({
        'key': 'TMP', 'name': 'Transport Master Plan', 'file': FILES['TMP'] + '.docx', 'level': 2,
        'labels': {'theme': 'Theme', 'objective': 'Strategic direction', 'action': 'Action'},
        'vision': vision,
        'about': [l for l in intro if l.startswith('The Dhathuru Rihla Transport Master Plan')] or intro[-1:],
        'consultation': consult, 'chapter5': ch5_intro,
        'themes': themes, 'issues': issues, 'linkMode': 'action', 'linkQuote': annex_intro,
        'linkNote': 'Annex 01 maps each of the 33 issues in Chapter 3A to the numbered Chapter 6 actions that address it.',
    })

# ---------------------------------------------------------------- EMP
def do_emp():
    L = lines_of('EMP')
    def idx(s, start=0, starts=False):
        for i in range(start, len(L)):
            if (L[i].startswith(s) if starts else L[i] == s): return i
        raise KeyError(s)
    vision = L[idx('## 3.2 Vision') + 2]
    core = L[idx('## 3.3 Core Objective') + 1]
    principle = L[idx('## 3.4 Core Principle: Open Environmental Governance') + 1]
    it = idx('## 3.6 Guiding Principles')
    principles = []
    j = it + 3
    while L[j] != '[/TABLE]':
        c = cells(L[j]); principles.append({'name': c[0], 'text': c[1]}); j += 1
    outcomes = {}
    j = idx('## 3.7 Revised Core Themes') + 3
    while L[j] != '[/TABLE]':
        c = cells(L[j]); outcomes[int(c[0].split('.')[0])] = c[1]; j += 1
    themes = []; th = None; sec = None; intable = False; header = None
    i5 = idx('# 5. Strategic Themes, Actions, Subactions and KPIs'); i6 = idx('# 6. Spatial Layer', i5, True)
    for l in L[i5 + 1:i6]:
        m = re.match(r'^# Theme (\d): (.+)$', l)
        if m:
            n = int(m.group(1))
            th = node(f'EMP:t{n}', 'theme', f'Theme {n}', m.group(2), '', {'Primary outcomes': outcomes.get(n, '')}, loc=f'Section 5 > Theme {n}')
            themes.append(th); sec = None; continue
        if th is None: continue
        if l.startswith('[TABLE'): intable = True; header = None; continue
        if l == '[/TABLE]': intable = False; continue
        if intable:
            c = cells(l)
            if c[0].startswith('Purpose / '): th['fields']['Purpose'] = c[0][len('Purpose / '):]; continue
            if c[0] == 'Lead': header = 'lead'; continue
            if header == 'lead': th['fields']['Lead'] = c[0]; th['fields']['Supporting teams and partners'] = c[1]; continue
            if c[0] == 'Action': header = c; continue
            ma = re.match(r'^(\d+\.\d+)\s*(.*)$', c[0])
            if ma and header:
                f = {}
                for hname, v in zip(header[1:], c[1:]):
                    if v: f[hname] = v
                th['children'].append(node(f'EMP:{ma.group(1)}', 'action', ma.group(1), ma.group(2), '', f, loc=f"Section 5 > {th['code']} > Actions table"))
            continue
        if l.startswith('## '): sec = l[3:]; continue
        if sec == 'Context' and l: th['text'] = (th['text'] + '\n' + l).strip()
        elif sec == 'Focus Areas' and l: th['fields'].setdefault('Focus areas', []).append(strip_bullet(l))
    acts = {a['code']: a for t in themes for a in t['children']}
    # RACI
    d = docx.Document(os.path.join(DOCX, FILES['EMP'] + '.docx'))
    raci = 0
    for t in d.tables:
        hdr = [c.text.strip() for c in t.rows[0].cells]
        if 'Action' in hdr and any(h.startswith('Responsible') for h in hdr):
            for r in t.rows[1:]:
                vals = [c.text.strip() for c in r.cells]
                m = re.match(r'^(\d+\.\d+)', vals[hdr.index('Action')])
                if m and m.group(1) in acts:
                    for h, v in zip(hdr, vals):
                        if h != 'Action' and v and h.split(' ')[0] in ('Responsible', 'Accountable', 'Consulted', 'Informed'):
                            acts[m.group(1)]['fields'][h] = v; raci += 1
    if raci == 0: note('EMP', 'No RACI table with Action / Responsible columns was found; responsibilities not shown.')
    # Appendix G
    ig = idx('# Appendix G. Public Consultation Issues and Theme Coverage')
    gintro = L[ig + 1]
    issues = []
    j = ig + 4
    while L[j] != '[/TABLE]':
        c = cells(L[j]); cat, iss, by = c[0], c[1], c[2]
        codes = re.findall(r'\d+\.\d+', by) if by.startswith('Action') else []
        links = []
        for cd in codes:
            if cd in acts: links.append(acts[cd]['id'])
            else: note('EMP', f'Appendix G refers to Action {cd}, which is not in Section 5.', L[j])
        item = {'id': f'EMP:i{len(issues)+1}', 'group': cat, 'title': iss, 'text': '', 'links': links,
                'basis': 'action' if links else 'none', 'loc': 'Appendix G. Public Consultation Issues and Theme Coverage', 'addressedBy': by}
        if not iss:
            item['missing'] = True
            note('EMP', f'Appendix G row in category "{cat}" has no issue text; only "{by}" is filled in.')
        if not links and by: item['resolved'] = by
        issues.append(item); j += 1
    # Section 2.6 Key Environmental Pressures (no action numbers given; response described in words)
    ip = idx('## 2.6 Key Environmental Pressures')
    j = ip + 3
    while L[j] != '[/TABLE]':
        c = cells(L[j])
        issues.append({'id': f'EMP:p{j - ip - 2}', 'group': 'Key Environmental Pressures (Section 2.6)', 'title': c[0], 'text': c[1],
                       'links': [], 'basis': 'none', 'fields': {'EMP response': c[2]},
                       'loc': 'Section 2.6 Key Environmental Pressures'})
        j += 1
    plans.append({
        'key': 'EMP', 'name': 'Environment Master Plan', 'file': FILES['EMP'] + '.docx', 'level': 2,
        'labels': {'theme': 'Theme', 'action': 'Action'},
        'vision': [{'label': 'Vision', 'text': vision, 'loc': 'Section 3.2'}, {'label': 'Core objective', 'text': core, 'loc': 'Section 3.3'},
                   {'label': 'Core principle', 'text': principle, 'loc': 'Section 3.4'}],
        'principles': principles, 'about': [gintro],
        'themes': themes, 'issues': issues, 'linkMode': 'action',
        'linkNote': 'Appendix G maps each consultation issue to the action numbers that address it. The Section 2.6 pressures describe the EMP response in words but give no action numbers.',
        'linkQuote': gintro,
    })

# ---------------------------------------------------------------- LMP
# Landscape Design Masterplan (28 November 2026). Chapter 5 tables the major issues with their impacts;
# Chapters 6 to 9 are the four themes, each with an overview, Key Issues, objectives (e.g. 6.3.1) with
# titled actions (e.g. 6.3.1.1), and an implementation table (lead and supporting teams). Chapter 8 is
# written without heading styles, so headings are matched by their text, with or without "#".
def do_lmp():
    L = lines_of('LMP')
    def idx(s, start=0, starts=False):
        for i in range(start, len(L)):
            if (L[i].startswith(s) if starts else L[i] == s): return i
        raise KeyError(s)
    plain = lambda l: re.sub(r'^#+ ', '', l)

    # Vision and mission (Chapter 3)
    i3 = idx('# Chapter 3 Introduction', 0, True)
    iv = idx('Vision', i3); im = idx('Mission', i3)
    vision = [{'label': 'Vision', 'text': L[iv + 1], 'loc': 'Chapter 3'}]
    if im > iv + 2: vision.append({'label': 'Vision', 'text': L[iv + 2], 'loc': 'Chapter 3'})
    vision.append({'label': 'Mission', 'text': L[im + 1], 'loc': 'Chapter 3'})

    # Major issues and their impacts (Chapter 5, section 5.4 table)
    i54 = idx('5.4 Major issues', 0, True)
    issues = []; j = i54 + 1; intable = False
    while j < len(L):
        l = L[j]; j += 1
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': break
        if not intable: continue
        c = cells(l)
        if c[0] == 'Key Issue' or len(c) < 2 or not c[0]: continue
        title = re.sub(r'\s+', ' ', re.sub(r'\s+/\s+', ' ', c[0])).strip()
        impact = '\n'.join(x.strip() for x in c[1].split(' / ') if x.strip())
        issues.append({'id': f'LMP:m{len(issues)+1}', 'group': 'Major issues (Chapter 5)', 'title': title, 'text': impact, 'links': [], 'basis': 'none',
                       'loc': 'Chapter 5 > 5.4 Major issues Identified from Existing Landscape'})
    while j < len(L) and not L[j]: j += 1
    consolidation = L[j]

    # Themes (Chapters 6 to 9)
    themes = []; th = None; sec = None; ob = None; act = None; intable = False
    for l in L[j + 1:]:
        p = plain(l)
        if re.match(r'^(?:Chapter|CHAPTER) \d+ (?:CONCLUSION|Conclusion)', p): break
        m = re.match(r'^(?:Chapter|CHAPTER) (\d+) THEME (\d) – (.+)$', p)
        if m:
            ch, n = int(m.group(1)), int(m.group(2))
            th = node(f'LMP:t{n}', 'theme', f'Theme {n}', m.group(3), '', loc=f'Chapter {ch} Theme {n}')
            themes.append(th); sec = 'overview'; ob = None; act = None; continue
        if th is None: continue
        if l.startswith('[TABLE'): intable = True; continue
        if l == '[/TABLE]': intable = False; continue
        if intable:
            c = cells(l)
            if c[0] == 'Lead': continue
            if len(c) >= 2:
                th['fields']['Lead'] = c[0]; th['fields']['Internal supporting teams'] = c[1]
            continue
        mo = re.match(r'^Objective (\d+\.\d+\.\d+) (.+)$', p)
        if mo:
            ob = node(f'LMP:o{mo.group(1)}', 'objective', f'Objective {mo.group(1)}', mo.group(2), '', loc=f"{th['loc']} > Objective {mo.group(1)}")
            th['children'].append(ob); act = None; sec = 'objectives'; continue
        ma = re.match(r'^Action (\d+\.\d+\.\d+\.\d+) (.+)$', p)
        if ma and ob is not None:
            act = node(f'LMP:a{ma.group(1)}', 'action', f'Action {ma.group(1)}', ma.group(2), '', loc=f"{th['loc']} > Action {ma.group(1)}")
            ob['children'].append(act); continue
        mh = re.match(r'^\d+\.\d+ (.+)$', p)
        if mh:
            h = mh.group(1).lower()
            sec = 'overview' if 'overview' in h else 'issues' if 'key issues' in h else 'objectives' if h == 'objectives' else 'matrix' if 'implementation' in h else h
            ob = None; act = None; continue
        if not l: continue
        if sec == 'overview': th['text'] = (th['text'] + '\n' + l).strip()
        elif sec == 'issues':
            if l.startswith('The preparation of the Landscape Masterplan identified'):
                th['fields']['Key issues introduction'] = l; continue
            issues.append({'id': f'LMP:i{len(issues)+1}', 'group': f"{th['code']} – {th['title']}", 'title': l, 'text': '', 'links': [th['id']],
                           'basis': 'theme', 'loc': f"{th['loc']} > Key Issues"})
        elif sec == 'objectives':
            if act is not None: act['text'] = (act['text'] + '\n' + l).strip()
            elif ob is not None: ob['text'] = (ob['text'] + '\n' + l).strip()
        elif sec == 'matrix': th['fields']['Implementation'] = (th['fields'].get('Implementation', '') + '\n' + l).strip()

    # Executive summary themes table, as written
    ie = idx('# Chapter 1 Executive Summary'); i2 = idx('# Chapter 2 Structure of the report')
    exec_rows = [cells(l) for l in L[ie:i2] if ' | ' in l]
    exec_names = [c[0] for c in exec_rows]
    for n, t in enumerate(themes):
        if n < len(exec_names) and exec_names[n].lower() != t['title'].lower():
            note('LMP', f'The Executive Summary names {t["code"]} "{exec_names[n]}", while its chapter heading names it "{t["title"]}".')
    for t in themes:
        if not any(i['links'] == [t['id']] for i in issues): note('LMP', f'{t["code"]} lists no Key Issues.')
        for o in t['children']:
            if not o['children']: note('LMP', f'{o["code"]} ({t["code"]}) has no actions.')
    empty = [L[k] for k in range(idx('# Chapter 5', 0, True) + 1, i54) if re.match(r'^5\.\d ', L[k]) and (k + 1 >= len(L) or re.match(r'^5\.\d ', L[k + 1]))]
    if empty: note('LMP', 'Chapter 5 has section headings with no text under them: ' + '; '.join(empty) + '.')
    nums = [L[k].split(' ')[0] for k in range(i54) if re.match(r'^5\.\d ', L[k])]
    dup = sorted({x for x in nums if nums.count(x) > 1})
    if dup: note('LMP', f'Chapter 5 uses the section number {", ".join(dup)} twice.')
    ith = idx('Themes', i3)
    if ith + 1 < len(L) and L[ith + 1].startswith('#'): note('LMP', 'Chapter 3 has a "Themes" heading with no text under it.')

    plans.append({
        'key': 'LMP', 'name': 'Landscape Masterplan', 'file': FILES['LMP'] + '.docx', 'level': 2,
        'labels': {'theme': 'Theme', 'objective': 'Objective', 'action': 'Action'},
        'vision': vision,
        'about': [l for l in L[ie + 1:i2] if l.startswith('The Garden Island – Hulhumalé Landscape Masterplan provides')][:1],
        'consultation': [l for l in L[idx('# Chapter 4 Methodology'):idx('# Chapter 5', 0, True)] if l.startswith('Stakeholder engagement undertaken')][:1],
        'themes': themes, 'issues': issues, 'linkMode': 'theme', 'linkQuote': consolidation,
        'linkNote': 'Each theme chapter lists its Key Issues followed by the objectives and actions for that theme. Issues link to the theme as a whole, not to individual actions.',
    })


for f in (do_udf, do_udmp, do_sdmp, do_tmp, do_emp, do_lmp):
    f()

data = {'plans': plans, 'integrity': integrity}
json.dump(data, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for p in plans:
    def count(n, k): return (1 if n['kind'] == k else 0) + sum(count(c, k) for c in n['children'])
    cnt = {k: sum(count(t, k) for t in p['themes']) for k in ('objective', 'strategy', 'action', 'subaction')}
    print(p['key'], 'themes', len(p['themes']), cnt, 'issues', len(p['issues']), 'linked', sum(1 for i in p['issues'] if i['links']))
print('integrity notes', len(integrity))
