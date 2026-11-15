import sys, os, docx
from docx.table import Table
from docx.text.paragraph import Paragraph
src, out = sys.argv[1], sys.argv[2]
for f in os.listdir(src):
    if not f.endswith('.docx'): continue
    d = docx.Document(os.path.join(src,f))
    lines=[]; ti=0
    for el in d.element.body.iterchildren():
        tag = el.tag.split('}')[1]
        if tag=='p':
            p=Paragraph(el,d); t=p.text.strip()
            if t:
                st=p.style.name if p.style is not None else ''
                pre = '#'*int(st.split()[-1])+' ' if st.startswith('Heading') and st.split()[-1].isdigit() else ''
                if 'List' in st: pre='- '
                lines.append(pre+t)
        elif tag=='tbl':
            ti+=1; tb=Table(el,d); lines.append(f'[TABLE {ti}]')
            for r in tb.rows:
                cells=[]; prev=None
                for c in r.cells:
                    if c._tc is prev: continue
                    prev=c._tc; cells.append(c.text.strip().replace('\n',' / '))
                lines.append(' | '.join(cells))
            lines.append('[/TABLE]')
    open(os.path.join(out,f[:-5]+'.txt'),'w',encoding='utf-8').write('\n'.join(lines))
    print(f, len(lines), ti)
