"""黑色远征 v6.3. Preserve the Chinese InDesign semantic structure and check the rendered glyphs.
Run from a Windows checkout with the supplied Chinese PDF, workbooks and Microsoft HTML Help Workshop.
Requires pypdf, pdfminer.six, pymupdf, openpyxl, lxml. See bc_supp.py for the other translations.
"""
from __future__ import annotations
import re, json, collections, sys, subprocess, shutil, hashlib, logging, argparse
from pathlib import Path
from html import escape as esc
from lxml import html as lx
ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT.parent / "黑色远征"
PDF = next(SRC.rglob('黑色远征v*.pdf'))
WORK = ROOT.parent / "tmp" / "bcbooks"
WORK.mkdir(exist_ok=True, parents=True)
PROJECT = SRC / "黑色远征整合v6.3源工程"
TITLE = "黑色远征整合v6.3"
OUT = ROOT / "blackcrusade" / "downloads" / (TITLE + ".chm")
sys.path.append(str(ROOT.parent / "黑暗异端" / "chm-work" / "stable-deps"))
import fitz

def dump(path, data):
    (WORK / path).write_text(json.dumps(data,ensure_ascii=False), encoding="utf-8")

def load(path):
    return json.loads((WORK / path).read_text('utf-8-sig'))

def marked_text():
    """Extract each MCID in reading order without flattening a paragraph's multiple font runs."""
    from pdfminer.pdfdevice import PDFTextDevice
    from pdfminer.pdfinterp import PDFResourceManager, PDFPageInterpreter
    from pdfminer.pdfpage import PDFPage
    from pdfminer.pdffont import PDFUnicodeNotDefined
    from pdfminer.pdftypes import resolve1
    logging.getLogger('pdfminer').setLevel(logging.ERROR)
    class Device(PDFTextDevice):
        def begin_tag(self,tag,props=None):
            props=resolve1(props)
            self.stack.append(props.get("MCID") if isinstance(props,dict) else None)
        def end_tag(self):
            if self.stack: self.stack.pop()
        def render_char(self,matrix,font,fontsize,scaling,rise,cid,ncs,graphicstate):
            try:
                c=font.to_unichr(cid)
            except PDFUnicodeNotDefined: c='\ufffd'
            m=next((k for k in reversed(self.stack) if k is not None),-1)
            if m not in self.parts: self.parts[m]=[round(matrix[4],2),round(792-matrix[5],2),round(abs(matrix[0]*fontsize),2),[],[]]
            self.parts[m][3].append(c)
            self.parts[m][4].extend([round(matrix[4],1)]*len(c))
            return font.char_width(cid)*fontsize*scaling
    res=PDFResourceManager()
    dev=Device(res)
    interpreter=PDFPageInterpreter(res,dev)
    results={}
    with PDF.open("rb") as f:
        for i,p in enumerate(PDFPage.get_pages(f),1):
            dev.stack=[]
            dev.parts={}
            interpreter.process_page(p)
            results[i]={m:[x,y,sz,xs,''.join(v)] for m,(x,y,sz,v,xs) in dev.parts.items()}
            if i%100==0: print("text", i,flush=True)
    dump("xy.json",results)

def roles():
    from pypdf import PdfReader
    pdf=PdfReader(PDF)
    pages={p.indirect_reference.idnum:i for i,p in enumerate(pdf.pages,1)}
    def convert(e,pg=0):
        if hasattr(e,'get_object'): e=e.get_object()
        if isinstance(e,list): return [convert(c,pg) for c in e]
        if isinstance(e,int): return [pg,int(e)]
        if '/Pg' in e: pg=pages[e.raw_get('/Pg').idnum]
        if '/MCID' in e: return [pg,int(e['/MCID'])]
        if '/S' not in e: return []
        attrs=e.get('/A',{})
        if hasattr(attrs,'get_object'): attrs=attrs.get_object()
        if not isinstance(attrs,list): attrs=[attrs]
        attrs={k:int(v) for a in attrs for k,v in (a.get_object() if hasattr(a,'get_object') else a).items() if k in ('/ColSpan','/RowSpan')}
        k=e.get('/K',[])
        if hasattr(k,'get_object'): k=k.get_object()
        return {'tag':str(e['/S'])[1:], 'attrs':attrs, 'items':convert(k if isinstance(k,list) else [k],pg)}
    dump('roles.json',convert(pdf.trailer['/Root']['/StructTreeRoot']['/K']))
    with fitz.open(PDF) as f:
        dump('toc.json',f.get_toc())
        dump('lines.json',[[[round(l['bbox'][0]),round(l['bbox'][1]),''.join(a['text'] for a in l['spans'])] for b in p.get_text('dict',flags=0)['blocks'] for l in b.get('lines',[])] for p in f])


def cores():
    g = load('xy.json')
    missing={(int(p),int(m)) for p,v in g.items() for m in v if m!='-1'}
    blocks=[]
    def get_items(n):
        if isinstance(n,list):
            if n and (a:=g[str(n[0])].get(str(n[1]))):
                missing.discard(tuple(n))
                yield [n[0],*a]
            return
        for item in n['items']:
            yield from get_items(item)
    def scan(n):
        if isinstance(n,list):return
        tag=n['tag']
        nested=next((x for x in n['items'] if isinstance(x,dict) and x['tag']=='Table'),None)
        if nested:
            scan(nested)
            return
        if tag in ('Document','Article','Story','L','Sect'):
            for child in n['items']:scan(child)
            return
        pieces=[]
        seen=set()
        for p,x,y,z,xs,s in get_items(n):
            key=(p,round(x,1),round(y,1),s)
            if key in seen:continue
            seen.add(key)
            pieces.append((p,x,y,z,xs,s))
        if not pieces:return
        if tag in ('Figure','TOC','TOCI'):return
        t=''.join(v[-1] for v in pieces).strip()
        if not t:return
        p=pieces[0][0]
        if tag=='Table':
            grid=[]
            for row in n['items']:
                grid.append([''.join(v[-1] for v in get_items(cell)).strip() for cell in row['items']])
            extra={'grid':grid}
        else:extra={}
        blocks.append(dict(p=p,end=pieces[-1][0],tag=tag,t=t,a=pieces,**extra))
    scan(load("roles.json"))
    print('MCID without tags',len(missing),list(missing)[:8])
    for i,n in enumerate(blocks): n["id"]=i
    dump("blocks.json",blocks)


CHAPTERS = [(p,t.replace("\u2003","")) for level,t,p in load("toc.json") if level==1] if (WORK/'toc.json').exists() else []
def tidy(t):
    return re.sub(r'\s+', ' ', t.replace('\xad','').replace('\u200b','')).strip()

def cname(s):
    return re.sub(r'(?<=[\u4e00-\u9fff：]) +(?=[\u4e00-\u9fff])','',tidy(s))

def classify(p):
    if p>=650:return "勘误、FAQ 与附录"
    return next(t for pg,t in reversed(CHAPTERS) if pg<=p)

def locate():
    global CHAPTERS
    CHAPTERS=[(p,t.replace("\u2003","")) for level,t,p in load("toc.json") if level==1]
    b=load("blocks.json")
    # Tagged secondary stories are placed after the entire main story, even across chapters.
    # Keep their reading order on each physical leaf. Table rows are grouped before this merge.
    sections=[]; entry=[]
    for n in sorted([n for n in b if n['p']<654 and n['p']!=4 and n['tag'] not in ('章节标题','章节展示')],key=lambda n:n['p']):
        p,tag,t,i=n["p"],n["tag"],n["t"],n["id"]
        if i==3678:
            n["tail"]=t[len('动力镰刀 Power Scythe '):]
            n["t"]=t='动力镰刀 Power Scythe'
        if i==19:n["tag"]=tag="标题1"
        if i in (1843,1858,1873,1888,1903,1917):n['tag']=tag='标题3'
        if i in (2177,2186,2192,2196,2206,2214,2218,2235,2242,2258,2264,2272,2278,2282,2290):
            n['tag']=tag='标题3'
        if i in (2179,2182,2184,2188,2190,2194,2198,2202,2208,2210,2216,2237,2240,2244,2246,2251,2253,2274,
                 2280,2284,2286,2288,2292,2294,3328,3330,3332,3334,3336,3338,4224,4452,4454,4456,4458):
            n['tag']=tag='标题4' if i!=4224 else '标题3'
        if i in (3325,4450):n["tag"]=tag="标题3"
        if i in (2150,):n["tag"]=tag="标题2"
        if i in (2152,2157,2160):n["tag"]=tag="标题3"
        if i in (1134,1143,1151,1159,1164,1172,1178,1183,1192,1201,1207,1217,1223,1232,1238,1248):n["tag"]=tag="标题2"
        if i in (1141,1157,1170,1190,1199,1215,1230,1246):n["tag"]=tag="标题3"
        if i==6363:n["tag"]=tag="白文标题1"
        # Avoid splitting short subsections into pages. Split substantial rules and gear on their real parent.
        if tag=='标题1' or tag=='标题2' and (i in (3397,2988,5968,6126,6189,6266) or
             3496<=i<4126 or 4720<=i<5651 or 7800<=i<8651 or 8800<=i<9147):
            f=f'c{i:04d}.html'
            node=dict(title=cname(t),file=f,book=classify(p),blocks=[],parent=tag=="标题1",start=p,end=p)
            sections.append(node)
            entry.append([p,cname(t),f])
            continue
        node['blocks'].append(n)
        node["end"]=max(node["end"],n["end"])
        if tag.startswith(('标题','白文标题','扫描标题','表题')) or tag=='角色名':
            entry.append([p,cname(t),f+'#h'+str(i)])
    # Special-use boxes are secondary InDesign stories. Reattach them to their skill,
    # even if two or more skills share a printed leaf.
    skills=next(d for d in sections if d["file"]=="c1557.html")
    local=skills['blocks']
    anchors=[(2177,1574),(2186,1590),(2192,1606),(2196,1637),(2206,1653),(2214,1698),
             (2218,1811),(2235,1826),(2242,1841),(2258,1903),(2264,1931),(2266,1959),
             (2272,2025),(2278,2055),(2282,2070),(2290,2085),(2297,None)]
    for (start,after),(end,_) in zip(anchors,anchors[1:]):
        box=sorted([v for v in local if start<=v["id"]<end],key=lambda v:v['id'])
        local[:]=[v for v in local if not start<=v["id"]<end]
        ix=next(i for i,n in enumerate(local) if n["id"]==after)
        local[ix:ix]=box
    dump('map.json',entry)
    return sections

def cols(n):
    """Read column starts from actual glyph baselines. Raw whitespace includes tabs inside cells."""
    tx=n['t']
    a=[(x,c) for *_,xs,t in n['a'] for x,c in zip(xs,t)]
    if tx=='修正值示例':
        return [a[0][0],a[0][0]+30],['修正值','示例']
    if n['id']==6384:
        return [a[0][0],a[2][0],a[-2][0]],['难度','技能修正值','例子']
    idx=[];head=[]
    for m in re.finditer(r'\S+',''.join(c for x,c in a)):
        x=a[m.start()][0]
        if idx and x<=idx[-1]+4:head[-1]+=m[0]
        else:idx.append(x);head.append(m[0])
    return idx,head

def parts(n,starts):
    from bisect import bisect_right
    row=['']*len(starts)
    last=0
    for p,x,y,z,xs,txt in n['a']:
        for x,c in zip(xs,txt):
            if not c.isspace(): last=max(0,bisect_right(starts,x+2)-1)
            row[last]+=c
    return list(map(tidy,row))

def tabulate():
    b=load('blocks.json')
    heads={}
    rows={}
    for n in b:
        tag,i,p=n["tag"],n["id"],n["p"]
        if p>=654: continue
        if tag=='表头':
            head=i
            starts,labels=cols(n)
            heads[head]=labels
            rows[head]=[]
        elif tag.startswith(('表白','表花')) and not 5799<=i<=5816:
            rows[head].append((i,parts(n,starts)))
    (WORK/'audit.tsv').write_text('\n'.join(str(i)+'\t'+'\t'.join(r) for k in rows for i,r in [(k,heads[k])]+rows[k]),'utf-8')
    return heads,rows


def norm(s):
    return re.sub(r'\s+','',s)

def split_row(n,head,cols,xrow):
    i,t=n['id'],n['t']
    if i in (4194,4292,4293,4294,4295):return [t]
    if head==3314:
        row=t.rsplit(' ',3)
    elif cols==['修正值','示例']:row=tidy(t).split(' ',1)
    elif head in (7624,7636,7643):
        m=re.fullmatch(r'(.+?) ([+-]\d+)(?: (.+))?',tidy(t))
        row=[m[1],m[2],m[3] or '']
    elif 4134<=head<=4297 or head==5780:
        row=re.sub(r'\t([ERIX])(?=\t)',r' \1',t).split('\t')
    elif len(t.split('\t'))==len(cols):row=t.split('\t')
    elif len(cols)==2 and cols[0] in ('投点','致命伤') and '\t' in t and re.fullmatch(r'[0-9+–-]+',t.split('\t')[0]):
        row=t.split('\t',1)
    else:row=xrow
    row=list(map(tidy,row))
    assert len(row)==len(cols) and norm(''.join(row))==norm(t), (head,i,t,row)
    return row

def rich(t):
    v=esc(t)
    return re.sub(r'^([^。；，：]{1,19}：)',r'<strong>\1</strong>',v)

def grid(head,rows,title='',anchor='',width=None):
    size=len(head)
    cl='wide' if size>4 else 'medium'
    if not width and size==2:
        width=[20,80] if head[0] in ('投点','致命伤','投D100','投掷D100','修正值','成功度','属性','CP等级','接触轮数') else [39,61]
        if head[0].startswith(('条件','服务')):width=[76,24]
    if size==4 and head[0]=='天赋名称':width=[18,27,41,14]
    if size==4 and head[0]=='动作':width=[19,15,23,43]
    out=[f'<table class="{cl}"'+(f' id="{anchor}"' if anchor else '')+'>']
    if title:out.append('<caption>'+esc(title)+'</caption>')
    if width:out.append('<colgroup>'+''.join(f'<col style="width:{x}%">' for x in width)+'</colgroup>')
    out.append('<thead><tr>'+''.join(f'<th scope="col">{esc(c)}</th>' for c in head)+'</tr></thead><tbody>')
    for row in rows:
        if len(row)==1 and size>1:
            out.append(f'<tr><th class="group" colspan="{size}">'+esc(row[0])+'</th></tr>')
        else:
            assert len(row)==size,(head,row)
            out.append('<tr>'+''.join(f'<td data-head="{esc(c)}">{rich(v)}</td>' for c,v in zip(head,row))+'</tr>')
    return '\n'.join(out+['</tbody></table>'])

def stats_block(labels,n):
    # Superscript represents a characteristic bonus, not a third tens digit.
    base=collections.Counter(y for _,_,y,_,_,s in n['a'] if s.strip()).most_common(1)[0][0]
    line=''.join(s for _,_,y,_,_,s in n['a'] if abs(y-base)<3)
    fields=re.split(r'\s+',line.strip())
    assert len(fields)==len(labels), (n["id"],fields)
    centers=[x for _,x,y,_,_,s in n['a'] if abs(y-base)<3 and s.strip()]
    vals=['']*len(labels)
    for _,x,y,_,_,s in n['a']:
        if abs(y-base)>3 and s.strip():
            vals[min(range(len(labels)),key=lambda i:abs(centers[0]+21.8*i-x))]+=s.strip()
    return grid(labels,[[v+(f'（加值 {b}）' if b else '') for v,b in zip(fields,vals)]])

def core_tables():
    b=load('blocks.json')
    h,raw=tabulate()
    skipped=set()
    htmls={}
    prev=last=None
    groups={}
    for k,head in h.items():
        cap=b[k-1] if b[k-1]['tag']=='表题' else None
        if k in [6957,7534,7545,7560]:cap=b[k-2]
        title=cap['t'] if cap else ''
        anchor='h'+str(cap['id']) if cap else ''
        if cap:skipped.add(cap['id'])
        if k==1565 or head==['修正值','示例']:title='修正值示例'
        if k==726:title='属性投掷示例'
        if k==4404:title='定制动力甲'
        if k in (7636,7643):title='获取检定修正值'
        if k in (4134,4245,4362) and b[k-2]['tag']=='表题':
            cap2=b[k-2]
            skipped.add(cap2['id'])
            htmls[cap2['id']]=f'<p class="caption" id="h{k-2}">{esc(cap2["t"])}</p>'
            skipped.discard(cap2['id'])
        data=[]
        for i,rx in raw[k]:
            if i in (2165,2168,2172):
                data.append([b[i-1]['t'].lstrip("¤ ")])
                skipped.add(i-1)
            skipped.add(i)
            row=split_row(b[i],k,head,rx)
            if k in (5760,5895,6384,7611) and not row[0 if k!=5760 else 1] and data:
                c=0 if k==5760 else len(row)-1
                data[-1][c]+=' / '+row[c]
                continue
            data.append(row)
        if prev and h[prev]==head and (not title or title==groups[last][0]) and (prev_end+1==k or prev_end+2==k and cap):
            if anchor:groups[last][3].append(anchor)
            groups[last][2].extend(data)
            skipped.add(k)
        else:
            last=k
            groups[last]=[title,anchor,data,[]]
        prev=k
        prev_end=raw[k][-1][0]
    for k,(title,anchor,data,extra) in groups.items():
        body=''.join(f'<span id="{x}"></span>' for x in extra)
        table=grid(h[k],data,title,anchor)
        if k in (6327,6372,6533,6384,6340,5818):
            note='<span class="caption-note"><a href="errata.html">校注</a>　'+{
                6327:'防御动作消耗半动作，守望仍为全动作。瞄准本身不指定部位。',
                6372:'本表保留译稿。英文核心第 241 页为 71–85 右腿，86–00 左腿，实际结算请采用该顺序。',
                6533:'冲击致命伤（身体）中普通（+10）坚韧检定失败将承受 1d5 级疲劳。',
                5818:'第六章两表请依名称查阅。先检定灵能现象，触发亚空间事故时再查事故表。'
            }.get(k,'战斗动作请参照勘误核对。')+'</span>'
            # Keep the correction in view when a link targets the table directly.
            table=table.replace('</caption>',note+'</caption>',1)
        htmls[k]=body+table
    for n in b:
        tag,i=n["tag"],n["id"]
        if tag=='Table' and n['p']<654:
            hdr,*data=n['grid']
            htmls[i]=grid(list(map(tidy,hdr)),[list(map(tidy,r)) for r in data],b[i-1]['t'],'h'+str(i-1))
            skipped.add(i-1)
        if tag=='属性名':
            htmls[i]=stats_block(n['t'].split(),b[i+1])
            skipped.add(i+1)
    htmls[5798]=grid(['类别与范例','使用强度和维持'],[[b[i]['t']+' · '+b[i+1]['t'],' / '.join(b[i+k]['t'] for k in range(2,6))] for i in (5799,5805,5811)],b[5798]['t'],'h5798',[26,74])
    skipped.update(range(5799,5817))
    return htmls,skipped


def core_pages():
    sections=locate()
    tables,skip=core_tables()
    records=[]
    reference={}
    by_page={}
    for pg,label,dest in load('map.json'):
        m=re.match(r'表格?([0-9]+[-–][0-9]+)',label)
        if m:reference.setdefault(m[1].replace("–","-"),dest)
        if pg>11:by_page.setdefault(pg-11,dest)
    def linked(m):
        label=m[0]
        if m[1]:
            dest=reference.get(m[1].replace('–','-'))
        else:
            p=int(m[2])
            dest=by_page.get(p)
        return link(dest,label) if dest else label
    src=PDF.name
    credit="疯狂周博士、摸鱼的收尾人、贴吧灵蜥，排版冰冰的大白兔。详细分工见译者序。"
    for section in sections:
        parts=[];levels={1:1}
        chap=section['book']
        gm=chap.startswith('第十二章')
        for n in section['blocks']:
            tag,t,i=n['tag'],tidy(n['t']),n['id']
            if i in skip:continue
            if i in tables:
                parts.append(tables[i])
                continue
            if tag in ('标题2','标题3','标题4'):
                k=int(tag[-1])
                levels={j:l for j,l in levels.items() if j<k}
                l=levels[k]=max(levels.values())+1
                parts.append(f'<h{l} id="h{i}">{esc(cname(t))}</h{l}>')
                if n.get('tail'):parts.append('<p>'+esc(n['tail'])+'</p>')
            elif tag.startswith(('白文标题','扫描标题','角色名','表题')):
                parts.append(f'<p class="caption" id="h{i}">{esc(t)}</p>')
            elif n['p'] in (521,522,539,540) and tag=='扫描线段':
                if not parts or not parts[-1].endswith('　'):
                    pg=n['p']
                    if pg in (521,539) and not any(f'map{pg}.jpg' in s for s in parts):
                        title='燃烧的银河' if pg==521 else '尖啸漩涡'
                        parts.append(f'<p class="map"><a href="map{pg}.jpg"><img src="map{pg}.jpg" alt="{title}星图，点击查看原尺寸"></a></p>')
                    parts.append('<p class="map-text">')
                parts.append(esc(t)+'　')
            elif tag in ('引言','人名','棕色正文','棕色说明','信件'):
                cl='quote' if tag in ('引言','人名','信件') else 'example'
                parts.append(f'<p class="{cl}">{rich(t)}</p>')
            elif tag.startswith(('黑框','扫描','冒号加粗首行向前白文')):
                parts.append('<p class="aside">'+rich(t)+'</p>')
            elif tag in ('LI',):
                parts.append('<p class="bullet">• '+rich(t.lstrip('¤ '))+'</p>')
            else:
                parts.append('<p>'+rich(t)+'</p>')
        body='\n'.join(parts)
        body=re.sub(r'<p class="map-text">([^<]+)',lambda m:'<p class="map-text">'+m[1].strip()+'</p>',body)
        body=re.sub(r'表格?([0-9]+[-–][0-9]+)|(?<![A-Za-z])P(\d{1,3})(?![0-9])',linked,body)
        # Captions should remain the targets, not links back to the same table.
        body=re.sub(r'(<caption>|<p class="caption" id="h\d+">)<a href="[^"]+">(表格?[^<]+)</a>',r'\1\2',body)
        if chap=='勘误、FAQ 与附录':
            section['title']='常见问题 FAQ'
        records.append(dict(file=section['file'],title=section['title'],html=body,group='核心规则书',gm=gm,source=src,
                            book=chap,credit=credit,pages=f"{section['start']}–{section['end']}",parent=section['parent']))
    return records

def diagrams():
    # Only the two rules-relevant galactic charts, joined across the two facing leaves.
    import io
    from PIL import Image
    with fitz.open(PDF) as d:
        for pg in (521,539):
            chart=Image.new('RGB',(2448,1584))
            for i in range(2):
                pix=d[pg-1+i].get_pixmap(matrix=fitz.Matrix(2,2),alpha=False)
                chart.paste(Image.open(io.BytesIO(pix.tobytes("png"))),(1224*i,0))
            chart.save(PROJECT/f'map{pg}.jpg',quality=90)

def npc_index():
    b=load("blocks.json")
    anchors={u.split('#')[-1]:u for p,t,u in load('map.json')}
    npcs=[]
    for n in b:
        if n['tag']!='角色名':continue
        i,p=n['id'],n['p']
        fields=b[i+1]['t'].split()
        root=lx.fromstring(stats_block(fields,b[i+2]))
        values=[cell.text_content() for cell in root.xpath('//td')]
        move,hp=tidy(b[i+3]['t']).replace('移动：','').split(' 承伤：')
        armor,tb=tidy(b[i+4]['t']).replace('护甲：','').split(' 总TB：')
        details=[]
        for sub in b[i+5:]:
            if sub['tag']!='技能':break
            details.append(tidy(sub['t']))
        npcs.append(dict(name=n['t'],page=p,url=anchors['h'+str(i)],stats=dict(zip(fields,values)),
                         move=move,wounds=hp,armor=armor,tb=tb,details=details,gm=p>620))
    dump('npc.json',npcs)
    for gm in (False,True):
        title='《伪先知》敌手速览' if gm else '核心敌手速览'
        out=['<p>点击名称可查完整属性、武器、天赋与特殊规则。数值按中文译稿登记，参见<a href="errata.html">勘误与补遗</a>。移动依次为部分、完整、冲锋、奔跑。</p>']
        sections=[(646,650,'模组角色')] if gm else [(583,596,'恶魔与亚空间实体'),(596,602,'黑暗诸神的信徒'),(602,610,'帝国势力'),(610,620,'异形')]
        for start,end,label in sections:
            data=[v for v in npcs if start<=v['page']<end]
            out.append(f'<h2 id="e{start}">{label}</h2>')
            table=grid(['敌手','WS','BS','承伤','总 TB','护甲','移动'],
                       [[v['name'],v['stats']['WS'],v['stats']['BS'],v['wounds'],v['tb'],v['armor'],v['move']]for v in data],
                       width=[22,7,7,10,8,26,20])
            for v in data:table=table.replace('>'+esc(v['name'])+'</td>','>'+link(v['url'],v['name'])+'</td>')
            out.append(table)
        if not gm:out.append('<p>'+link('npc-gm.html','GM 专用 · 《伪先知》敌手（含剧透）')+'</p>')
        yield dict(file='npc-gm.html' if gm else 'npc.html',title=title,group='核心规则书',
                   gm=gm,source=PDF.name,book='第十二章：伪先知' if gm else '第十一章：敌手',
                   credit='',pages='646–649' if gm else '583–619',parent=True,html='\n'.join(out))

def appendices():
    b=load('blocks.json')
    # Printed back index: replace the page-only references by links to the corresponding rules.
    grouped=collections.defaultdict(list)
    for p,t,u in load('map.json'):
        grouped[p].append((t,u))
    def target(t,p):
        labels=[(a,u)for x in (p,p-1,p+1) for a,u in grouped[x]]
        if not labels:
            labels=grouped[max(x for x in grouped if x<=p)]
        short=lambda s: re.sub(r'[\W_\d]+','',s).lower()
        score=lambda z:max((k for k in range(1,1+min(len(short(t)),len(short(z[0])))) if short(t)[:k]==short(z[0])[:k]),default=0)
        return max(labels,key=score)[1]
    out=[]
    for n in b[9241:10382]:
        t=tidy(n["t"]);i=n['id']
        if n['tag']=='标题2':out.append(f'<h2 id="h{i}">{esc(t)}</h2>')
        elif n['tag']=='段落样式1':out.append(f'<p class="caption">{esc(t)}</p>')
        elif (m:=re.match(r'(.+?)\s*(\d{1,3})$',t)) and int(m[2])>0:
            url=target(m[1],int(m[2])+11)
            out.append(f'<a class="idx" href="{url}">{esc(m[1])} <small>{m[2]}</small></a>')
        else:out.append('<span>'+esc(t)+'</span>')
    info=dict(group='核心规则书',source=PDF.name,book='勘误、FAQ 与附录',credit='',parent=True)
    yield dict(info,file='glossary.html',title='核心规则索引',pages='654–680',html='<p>依原索引顺序排列。数字为中文版原书页码，点击词条跳转至对应条目或邻近段落。</p>'+'\n'.join(out))
    chars=['<h2 id="identity">角色与技能</h2>']
    chars.append(grid(['项目','记录'],[[tidy(x),''] for r in b[10382]['grid'] for x in r if tidy(x)]))
    chars.append(grid(['技能','加值'],[[n['t'],'']for n in b[10384:10430] if n['t'].strip('_ \t')]))
    chars.append('<p>天赋和特质　____________________</p><h2 id="implants">混沌星际战士植入物</h2>')
    chars.extend('<p>'+rich(tidy(n['t']))+'</p>'for n in b[10456:10471])
    chars.append('<h2 id="arms">武器与盔甲</h2>')
    chars.append(grid(['部位','盔甲类型','护甲值'],[[tidy(b[k]['t']),'','']for k in (10473,10478,10477,10479,10485,10486)]))
    chars.append(grid(b[10475]['t'].split(),[['']*len(b[10475]['t'].split()) for j in range(4)]))
    chars.append(grid(['项目','记录'],[[x,''] for x in ('装备','承伤（总值／现值）','移动（部分／完整／冲锋／奔跑）','疲劳等级','致命伤','神经错乱','灵能与灵能等级','诸神的赠礼','恶名点（总值／现值）','堕落点（总值）')]))
    chars.append('<h2 id="exp">进阶和阵营</h2>')
    chars.extend('<p>'+esc(tidy(c))+'</p>' for r in b[10532]['grid'] for c in r if tidy(c))
    chars.append(grid(['进阶','花费','阵营'],[['','','']]*10))
    chars.append(grid(['阵营','总阵营进阶'],[[n['t'],''] for n in b[10571:]]))
    yield dict(info,file='sheet.html',title='核心角色记录表',html='\n'.join(chars),pages='681–683')

def sheets():
    import openpyxl
    for w,path in enumerate(sorted(SRC.rglob('Excel速查/*.xlsx')),1):
        for j,ws in enumerate(openpyxl.load_workbook(path,data_only=True),1):
            matrix=[[tidy(str(v)) if v is not None else '' for v in row]for row in ws.values]
            slices={'武器调整':[(0,2),(3,5),(6,9)],'盔甲和力场':[(0,5),(6,10)]}.get(ws.title)
            if '致命伤' in ws.title:slices=[(i,i+2)for i in (0,3,6,9)]
            out=[]
            for lo,hi in slices or [(0,ws.max_column)]:
                data=[r[lo:hi] for r in matrix if any(r[lo:hi])]
                title=''
                if not any(data[0][1:]):title=data.pop(0)[0]
                header=data.pop(0)
                rows=[]
                for r in data:
                    if r==header:continue
                    rows.append(r if any(r[1:]) else [r[0]])
                out.append(grid(header,rows,title))
            t=ws.title.strip()
            if t in ('一级','二级','三级'):t+='天赋'
            if t in ('战斗动作','冲击致命伤'):out.insert(0,'<p class="alert">保留速查原表，裁定前请一并查看<a href="errata.html">勘误与补遗</a>。</p>')
            yield dict(group='Excel 速查附录',book=path.stem,file=f'x{w}{j:02d}.html',title=t,source=path.name,
                       credit="随中文核心规则 v1.0 提供",pages='工作表 '+ws.title,html='\n'.join(out))


def search():
    return """<h1>全文检索</h1>
<p>可同时输入多个词，用空格分隔。支持中文、英文与规则数值。</p>
<form action="search.html" onsubmit="return queryBook()">
<div class="lookup"><input id="q" type="text" aria-label="检索词" autofocus><button type="submit">检索</button></div>
<label><input id="gm" type="checkbox" onchange="queryBook()"> 包含 GM 资料（玩家慎选）</label></form>
<div class="links"><a href="#q" onclick="return look('恶名')">恶名</a><a href="#q" onclick="return look('诸神的赠礼')">诸神的赠礼</a><a href="#q" onclick="return look('亚空间 事故')">亚空间 事故</a><a href="#q" onclick="return look('集群')">集群</a></div>
<p id="summary" role="status"></p><div id="result"></div>
<noscript>脚本已禁用。请从 CHM 的搜索或索引选项卡查找。</noscript>
<script src="search-data.js"></script><script src="search.js"></script>"""


def document(name, body, prefix, crumb='', foot=''):
    return ('<!doctype html>\n<html lang="zh-CN"><head><meta http-equiv="X-UA-Compatible" content="IE=edge">'
            '<meta charset="gb2312"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{esc(name)} · 黑色远征</title><link rel="stylesheet" href="{prefix}style.css"></head>\n'
            f'<body><div class="crumb"><a href="{prefix}index.html">黑色远征</a>　'
            f'<a href="{prefix}search.html">检索</a>　<a href="{prefix}errata.html">勘误与补遗</a>'
            f'{crumb}</div>\n{body}\n{foot}</body></html>\n')


def sitemap(nodes):
    out = ['<UL>']
    for n in nodes:
        out.append('<LI><OBJECT type="text/sitemap">'
                   f'<param name="Name" value="{esc(n.name)}">'
                   f'<param name="Local" value="{esc(n.local)}"></OBJECT>')
        if n.children:
            out.append(sitemap(n.children))
    return '\n'.join(out + ['</UL>'])


def compile_help(manifest):
    import shutil
    import tempfile
    hhc = ROOT.parent / '黑暗异端' / 'chm-work' / 'installer' / 'hhc.exe'
    result = subprocess.run([str(hhc), 'blackcrusade.hhp'], cwd=PROJECT, capture_output=True)
    log = (result.stdout + result.stderr).decode('gbk', 'replace')
    print(log[-1600:])
    (WORK / 'hhc.log').write_text(log, 'utf-8')
    assert result.returncode == 1 and not re.search(r'(HHC\d{4}:|Error:)', log, re.I)
    built = PROJECT / 'blackcrusade63.chm'
    data = built.read_bytes()
    assert data.startswith(b'ITSF') and b'$FIftiMain' in data
    restored = Path(tempfile.mkdtemp(prefix='check-', dir=WORK))
    subprocess.run(['hh.exe', '-decompile', str(restored), str(built)], cwd=WORK, check=True, timeout=90)
    for name in manifest + ['blackcrusade.hhc', 'blackcrusade.hhk']:
        assert (restored / name).read_bytes() == (PROJECT / name).read_bytes(), name
    shutil.copyfile(built, OUT)
    print('Verified', OUT, len(data), hashlib.sha256(data).hexdigest())



from dataclasses import dataclass,field
@dataclass
class Node:
    name:str
    local:str
    children:list=field(default_factory=list)

def emit(file,text):
    (PROJECT/file).write_bytes((re.sub(r'[ \t]+\n','\n',text.strip())+'\n').encode('gbk','xmlcharrefreplace'))

def link(url,txt):
    return f'<a href="{esc(url)}">{esc(txt)}</a>'

def intro(books):
    jumps=[('c5918.html','战斗流程'),('npc.html','敌手速览'),('c5968.html','动作'),('c6243.html','伤势'),('c8048.html','集群'),
           ('c2890.html','随从'),('c4926.html','灵能现象'),('c7401.html','恶名'),('c7062.html','诸神的赠礼'),
           ('c6752.html','契约'),('glossary.html','核心索引'),('errata.html','勘误与补遗')]
    out=[f'<p class="page-label">BLACK CRUSADE　／　黑色远征</p><h1>{TITLE}</h1>',
         '<div class="links">'+''.join(link(*x) for x in jumps)+'</div>']
    for group,G in books.items():
        out.append(f'<h2>{esc(group)}</h2>')
        out.append('<div class="links">'+''.join(link(v[0]['file'],k) for k,v in G.items())+'</div>')
    out.append('<p>译者、版本及收录范围详见 '+link('about.html','整合说明')+'。</p>')
    return '\n'.join(out)

def about(docs):
    first={}
    for d in docs:first.setdefault(d['source'],d)
    rows=[]
    for f,d in first.items():
        rows.append('<tr><td>'+link(d['file'],f)+'</td><td>'+esc(d['credit'])+'</td></tr>')
    return (f'<h1>整合说明与署名</h1><p>{TITLE}　·　提示词与中文译稿收集由耶利米提供。版本号为手册整合版本，原译稿各有独立版本。各卷卷首保留原译稿说明。</p>'
            '<p>《黑色远征》核心规则采用中文 v1.0，包含十二章、FAQ、索引与记录表。四部扩展、两份补充译文及三份冒险资料按所收稿本整理。《腐烂之书》中文稿的正文从第二章开始，未收录第一章。'
            '《束缚契约》为 DeepSeek 机译，预设卡参照英文版整理并保留部分英文说明，专名和部分译法请由主持人复核。四部扩展部分属性值与原版不同，原数值与对照说明并列。</p>'
            '<p>本版保留中文原稿的规则叙述与表格。战斗中遇到与英文原版、官方勘误不符的条文，请先阅读'+link('errata.html','勘误与补遗')+'。'
            '读者可用全文检索、书签和索引定位条目。GM 模组与《伪先知》默认从检索结果中隐藏，可自行勾选。</p>'
            '<table><thead><tr><th>中文来源</th><th>署名与说明</th></tr></thead><tbody>'+''.join(rows)+'</tbody></table>'
            '<p>电子角色卡的重复速查表取自同包独立工作簿。空白记录页按便于屏幕阅读的字段重排，未移植 Excel 运算、打印底纹或空白行数。</p>')

def errata():
    items=[
        ('冲锋 · 第 235 页','目标至少在四米外且在冲锋距离内，最后四米必须走直线。一次标准近战攻击总修正 +20，已含标准攻击的 +10。徒手可改为擒抱。'),
        ('防御动作、瞄准 · 第 236 页','Guarded Action 为半动作，可配合近战或远程，带专注子类型。守望 Overwatch 仍为全动作。指定部位使用精准射击，单纯瞄准不能指定部位。'),
        ('全自动射击 · 第 236 页','全自动射击掷出 94–00 时卡壳。缓冲后坐力升级（Recoil Baffling，第 170 页）将该范围改为 96–00。'),
        ('狂热憎恨 · 第 242 页','范例中激光手枪的伤害为 1d10+2。'),
        ('冲击致命伤 · 第 252 页','表 7-16 身体的普通（+10）坚韧检定失败会增加 1d5 级疲劳。'),
        ('闪电攻击 · 第 127 页','不平衡（Unbalanced）或笨重（Unwieldy）武器不能发动闪电攻击。'),
        ('天生护甲与动力甲 · 第 142、175 页','天生护甲可与穿戴护甲叠加。动力甲使力量 +20、体型上升一级。混沌星际战士的黑色甲壳防止敌人因体型增加而获得命中加值。'),
        ('随从 · 第 136–137 页','小型随从选四项一级技能。按小型、普通、大型顺序，超自然感官范围为 1–3、1–5、1–10，野蛮冲锋为 1–2、1–4、1–6。大型随从的恶魔特质为 1–4。'),
        ('引导 · 第 207 页','引导（Push）无论检定是否成功，均须投灵能现象表，依灵能者类别修正。'),
        ('诸神赐福 · 第 293、301、302 页','色孽欲魔之爪穿甲 2。纳垢灵侵扰产生的每只纳垢灵以 WS 30 攻击三米内一名敌人，伤害 1d10+1 R，穿甲 0，毒性（1）。恐虐印记赋予野蛮冲锋（4）。'),
        ('集群 · 第 349 页','异端与集群近战时，按照武器技能检定每两个成功度计算一次命中。')]
    return ('<h1>勘误与补遗</h1><p>据英文版 Black Crusade Core Rulebook 及 Fantasy Flight Games 于 2012 年 4 月 6 日更新的 '
            '<a href="https://images-cdn.fantasyflightgames.com/ffg_content/black-crusade/support/faq/BCP01_Black%20Crusade%20Errata_English_CS3.pdf">官方勘误 v1.0</a> 摘编。页码为英文核心印刷页，部分修订已反映在译稿中。</p>'
            '<h2 id="legs">命中部位校注</h2><p>中文版'+link('c6126.html#h6371','表 7-3')+'的两腿次序与英文第 241 页相反。英文原表和中文卷末角色卡均为下列顺序。</p>'
            +grid(['反转后的投点','命中部位'],[['01–10','头部'],['11–20','右臂'],['21–30','左臂'],['31–70','身体'],['71–85','右腿'],['86–00','左腿']])
            +'<h2 id="changes">战斗与能力修订选录</h2>'+grid(['条目','裁定要点'],items,width=[30,70]))


def helper_assets():
    searchjs=Path(__file__).with_name('ow_books.js').read_text('utf8').replace(r'/^pages\/b0[34]_/.test(d[0])','d[4]')
    emit('search.js',searchjs)
    css=Path(__file__).with_name('ow_books.css').read_text('utf8')
    css+="""
img{max-width:100%;height:auto}
h4{font-size:1.04em;margin:1.1em 0 .45em;color:#723331}
.caption-note{display:block;margin:.35em 0 .15em;padding:.3em .5em;font-size:.92em;color:#852721;background:#fbece3;border-left:3px solid #a34633}
p.caption{color:#572126;background:#f7eade;padding:7px 11px;margin:17px 0 4px;border-bottom:1px solid #b68d79}
.example,.aside{margin:0;padding:.38em .8em;border-left:3px solid #bc9785;background:#fbf1e8}
.example{background:#f5ead3;border-left-color:#9b7146}
.quote{font-family:KaiTi,serif;font-size:1.1em;color:#634833;margin:.5em 1em}
.map-text,.idx{font-size:.91em}
.idx{display:inline-block;max-width:100%;margin:2px 9px 2px 0}
.idx small{color:#82694f}
a:focus-visible{outline:2px solid #7b3323}
th,td,caption,body{overflow-wrap:anywhere;word-wrap:break-word}
.caption:target,h2:target,h3:target,h4:target{background:#f7da9e}
@media(max-width:520px){.medium td,.medium th{padding:.45em .25em}}
"""
    emit('style.css',css)
    extra=['style.css','search.js','search-data.js']
    if not (PROJECT/'map521.jpg').exists() or not (PROJECT/'map539.jpg').exists():diagrams()
    extra+=['map521.jpg','map539.jpg']
    for img in sorted((WORK/'supp').glob('s*.*')):
        if img.suffix not in ('.jpg','.png','.svg'):continue
        shutil.copyfile(img,PROJECT/img.name)
        extra.append(img.name)
    return extra

def brief(t):
    # Keep full bilingual names in page headings, with compact labels in narrow panes.
    return re.split(r'\s+(?=[A-Za-z][a-zA-Z])',t,maxsplit=1)[0].strip() or t

def manual(docs):
    books={}
    outline=[]
    for d in docs:
        books.setdefault(d['group'],{}).setdefault(d['book'],[]).append(d)
        d.setdefault('gm',d['group'].startswith('GM'))
    pages=[('index.html',TITLE,intro(books)),('search.html','全文检索',search()),('about.html','整合说明',about(docs)),('errata.html','勘误与补遗',errata())]
    tree=[Node('全文检索','search.html')]
    keywords=set();search_rows=[]
    for path,title,body in pages:
        emit(path,document(title,body,''))
        if path=='errata.html':
            search_rows.append([path,title,'检索与附录',tidy(lx.fromstring('<div>'+body+'</div>').text_content()),False])
    links=[];ids={}
    for group,bookshelf in books.items():
        group_node=Node(group,next(iter(bookshelf.values()))[0]['file'])
        tree.append(group_node)
        for book,items in bookshelf.items():
            book_node=Node(book,items[0]['file'])
            group_node.children.append(book_node)
            parent=book_node
            for pos,d in enumerate(items):
                title=d['title'];path=d['file'];gm=d['gm']
                page=Node(brief(title),path)
                if d.get("parent") or (group!='核心规则书' and re.match(r'^第.{1,4}章',title)):
                    parent=book_node
                    parent.children.append(page)
                    parent=page
                else:parent.children.append(page)
                keywords.add((title,path))
                crumb='　/　'+link(items[0]['file'],book)
                if gm:crumb+='　/　GM 资料'
                body=d['html'].strip()
                root=lx.fragment_fromstring(body,create_parent="div")
                stack=[(1,page)]
                heads=[]
                hierarchy=[]
                for e in root.xpath('.//h2|.//h3|.//h4|.//table[@id]|.//p[@id]'):
                    anchor=e.get('id')
                    if not anchor:continue
                    t=tidy(e.text_content() if e.tag!='table' else e.findtext("caption") or '')
                    if not t:continue
                    u=path+'#'+anchor
                    keywords.add((t,u))
                    title_node=Node(brief(t),u)
                    if e.tag in ('table','p'):
                        stack[-1][1].children.append(title_node)
                    else:
                        lev=int(e.tag[1])
                        while stack[-1][0]>=lev:stack.pop()
                        if lev>stack[-1][0]+1:hierarchy.append((lev,t))
                        stack[-1][1].children.append(title_node)
                        stack.append((lev,title_node))
                    heads.append((t,u))
                assert not hierarchy,(path,hierarchy[:2])
                outline.append([d['source'],str(d['pages']),path,title,heads])
                text=[];here=path;label=title
                def record():
                    if text:
                        search_rows.append([here,label,book,tidy(' '.join(text)),gm])
                        text.clear()
                for e in root:
                    if e.get('id') and e.tag in ('h2','h3','h4','table'):
                        record()
                        here=path+'#'+e.get("id")
                        label=title+' · '+tidy(e.text_content() if e.tag!='table' else e.findtext("caption") or '')
                    text.append(' '.join(e.itertext()))
                record()
                if not any(x[0]==path for x in search_rows[-len(heads)-2:]):search_rows.append([path,title,book,title,gm])
                jumps=''
                if len(heads)>4:
                    jumps='<details><summary>本页条目（'+str(len(heads))+'）</summary><div class="links">'+''.join(link(u,brief(t))for t,u in heads)+'</div></details>'
                if pos==0 and len(items)>1:
                    jumps='<details><summary>本卷目录（'+str(len(items))+'）</summary><div class="links">'+''.join(link(j['file'],brief(j['title'])) for j in items)+'</div></details>'+jumps
                foot='<div class="turn">'+''.join(f'<span>{direction} {link(items[k]["file"],brief(items[k]["title"]))}</span>'for direction,k in [('上一页',pos-1),('下一页',pos+1)]if 0<=k<len(items))+'</div>'
                emit(path,document(title,f'<h1>{esc(title)}</h1>\n'+jumps+'\n'+body,'',crumb,foot))
    tree.extend([Node('勘误与补遗','errata.html'),Node('CHM 整合说明','about.html')])
    emit('search-data.js','var SEARCH_DOCS='+json.dumps(search_rows,ensure_ascii=True,separators=(',',':'))+';')
    for ext,nodes in [('hhc',tree),('hhk',[Node(t,p) for t,p in sorted(keywords)])]:
        emit('blackcrusade.'+ext,'<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML//EN">\n<HTML><HEAD>'
             '<meta http-equiv="Content-Type" content="text/html; charset=gb2312"></HEAD><BODY>\n'
             + sitemap(nodes)+'\n</BODY></HTML>')
    manifest=[x[0] for x in pages]+[d['file'] for d in docs]+helper_assets()
    assert len(manifest)==len(set(manifest))
    for file in manifest:
        if not file.endswith('.html'):continue
        root=lx.fromstring((PROJECT/file).read_text('gbk'))
        assert len(root.xpath('//h1'))==1,file
        found=root.xpath('//*[@id]/@id')
        assert len(found)==len(set(found)),file
        ids[file]=set(found)
        for dest in root.xpath('//@href|//@src'):
            if not dest.startswith(('https:', 'http:')):links.append((file,dest))
    for file,ref in links+[('toc',p) for t,p in keywords]+[('map',u) for p,t,u in load('map.json')]:
        loc,_,mark=ref.partition('#')
        loc=loc or file
        assert loc in manifest and (not mark or mark in ids[loc]),(file,ref)
    emit('blackcrusade.hhp',f"""[OPTIONS]
Compatibility=1.1 or later
Compiled file=blackcrusade63.chm
Contents file=blackcrusade.hhc
Index file=blackcrusade.hhk
Default Window=blackcrusade_v63
Default topic=index.html
Display compile progress=No
Full-text search=Yes
Language=0x804 Chinese (Simplified)
Title={TITLE}

[WINDOWS]
blackcrusade_v63="{TITLE}","blackcrusade.hhc","blackcrusade.hhk","index.html","index.html",,,,,0x63520,,0x304e,[90,70,1280,850],0x0,,,,,,0

[FILES]
"""+'\n'.join(manifest))
    dump('manifest.json',manifest)
    dump('outline.json',outline)
    checks=dict(pages=len(docs)+4,source=len({d['source'] for d in docs}),tables=sum(d['html'].count('<table') for d in docs)+3,links=len(links),keys=len(keywords),search=len(search_rows))
    dump('checks.json',checks);print(checks)
    return manifest

def verify_core():
    """Check each original paragraph, nonblank workbook cell and core table row."""
    import openpyxl
    inventory=collections.Counter()
    outlines=[]
    for d in locate():
        root=lx.fromstring((PROJECT/d["file"]).read_text('gbk'))
        text=norm(root.text_content())
        for n in d["blocks"]:
            k,t,i=n['tag'],n['t'],n['id']
            inventory[k]+=1
            if k.startswith("标题"):
                outlines.append([d["file"],i,n["p"],n["end"],k,n["t"]])
            if k=='属性值':
                # Superscripts are now explicit characteristic bonuses.
                assert all(v in text for v in t.split()),(i,t)
                continue
            if i in (4413,4414,4415):
                target=norm(lx.fromstring((PROJECT/'c3854.html').read_text('gbk')).text_content())
            else:target=text
            if i in (5764,5768,5777):
                assert all(norm(v) in target for v in t.split('\t'))
            else:
                assert norm(t.strip('¤ ')) in target,(d['file'],i,t[:45])
    sheet_count=cell_count=0
    for w,path in enumerate(sorted(SRC.rglob('Excel速查/*.xlsx')),1):
        for j,ws in enumerate(openpyxl.load_workbook(path,data_only=True),1):
            sheet_count+=1
            text=norm(lx.fromstring((PROJECT/f'x{w}{j:02d}.html').read_text("gbk")).text_content())
            for row in ws.rows:
                for c in row:
                    if c.value is None:continue
                    cell_count+=1
                    assert norm(str(c.value)) in text,(path.name,ws.title,c.coordinate)
    badges=load('checks.json')
    dump('audit.json',dict(core=inventory,sheets=sheet_count,cells=cell_count,outlines=outlines))
    report=['# 黑色远征 v6.3 校对与重建说明','',
            '## 重建方式','',
            '在 Windows 中用 HTML Help Workshop 直接编译本目录的 blackcrusade.hhp，生成 blackcrusade63.chm。需要中文系统代码页，项目文本为 GBK，生僻字符使用数字字符实体。','',
            '完整重建需要在 40KTrpg 仓库同级保留「黑色远征」原稿目录。以仓库为工作目录，安装 pymupdf、pypdf、pdfminer.six、Pillow、openpyxl、lxml、python-docx，核对 tools/bc_books.py 的 hhc.exe 路径。','',
            '1. python tools/bc_books.py 按原始中文书籍、扩展和工作簿重建。--cache 仅供使用未变化的中间数据检查版式。',
            '2. node tools/bc_books_check.cjs 用本机 Chrome 与 Playwright 校验各主题的窄、中、宽窗及检索。结果在 tmp/bcbooks/viewport.json。',
            '3. python tools/export_chm_web.py --site blackcrusade --repo . 生成同源 UTF-8 网页。','',
            '## 处理与校对范围','',
            f'- 共 {badges["pages"]} 份 HTML，{badges["tables"]} 张表格，{badges["keys"]} 项索引，{badges["search"]} 条检索记录。已检查目录、索引、正文和锚点。',
            '- 中文核心共 684 个物理页，3 为译者序，4–11 目录以分层链接替换，12–652 为正文、十二章与 FAQ，654–680 原索引加链接，681–683 空白角色卡按字段重排。章节扉页仅列已收录的标题。纯装饰、封面、封底、空页与非规则插图不嵌入。跨页星图在 521–522、539–540，图名仍可检索。',
            '- 核心表 7-3 的腿部次序差异另列校注。2-10 与 4-1 的灵能力量阵营空白、军团战斗刀等特殊栏空白依原稿。表 7-16 已写明身体受创检定失败带来的疲劳。定制动力甲的跨页表合并到 293 页对应主题。页码以中文印刷页为准，跳转到该页标题或对应主题，原稿的交叉引用不保证全部精确到句。',
            '- 每个核心正文段落和表格行按去空白文本校验，按同一坐标消除描粗叠字，合并续表。43 份敌手属性上标基于字形基线另列加值。样式名及段落编号见 tmp/bcbooks/audit.json。章节、技能、天赋、装备、战斗表、敌手、恶名及地图另行抽查。',
            f'- 4 份独立速查工作簿共 {sheet_count} 张工作表、{cell_count} 个非空单元格，逐项核对。角色卡-电子版.xlsx 作为重复参考，公式和空白格式不移植。',
            '- 六份扩展及模组 PDF 按书签、字号、表格位置和续表恢复。四部扩展的属性加值上标参照英文 BC04 至 BC07 校验。PBC08 机译稿有错位，角色卡参照英文对照，未翻译的专名和说明仍有英文。',
            '- 英文原版用于校订，未翻译的英文书籍不在整合范围。优先参看勘误与补遗，官方勘误为 2012 年 4 月 6 日 v1.0。','',
            '## 各页主题及来源','']
    for src,pages,file,title,hs in load('outline.json'):
        report.append(f'- {file}　{title} ｜ {src} 原稿 {pages}')
        report.extend(f'  - {u}　{t}' for t,u in hs)
    (PROJECT/'校对说明.md').write_text('\n'.join(report)+'\n','utf-8-sig')

def build(fresh=False):
    PROJECT.mkdir(exist_ok=True,parents=True)
    OUT.parent.mkdir(exist_ok=True,parents=True)
    if fresh or not (WORK/'blocks.json').exists():
        marked_text();roles();cores();diagrams()
    if fresh or not (WORK/'supp/pages.json').exists():
        import bc_supp
        bc_supp.build(WORK/'supp')
    manifest=manual(core_pages()+list(npc_index())+list(appendices())+load('supp/pages.json')+list(sheets()))
    verify_core()
    return manifest

if __name__=='__main__':
    cli=argparse.ArgumentParser()
    cli.add_argument('--cache',action='store_true',help='Reuse the extracted source text while checking styles')
    cli.add_argument('--html',action='store_true',help='Write project files only')
    options=cli.parse_args()
    manifest=build(not options.cache)
    if not options.html:compile_help(manifest)
