"""Rebuild Rites of Battle topics from the two WPS PDF translations.

Invoke using Python 3.11+ with pymupdf from the workspace containing 死亡守望/.
Text present only as glyph bitmaps uses the transcription at the end of this file.
The page-specific geometry applies only to these printings.
"""
from pathlib import Path
import re
import json
import sys
from collections import defaultdict
from html import escape
from bisect import bisect
from hashlib import sha256

sys.path.append(str(Path('黑暗异端/chm-work/stable-deps')))
import pymupdf as fitz

src = Path('死亡守望')
dest = Path('tmp/dw63/rites')
files = [src / f'战斗仪式-{a}章.pdf' for a in ('战争召唤','扩展武备')]
# Shaded cell coordinates describe the column grid. The vertical borders
# are segmented at every row, even when several entries span 2-6 lines.
table_pages = {'A': [10,68,76,83,89,92,93,102,106,113,116,125,131],
               'B': [17,18,19,20,21,25,34,41,42,43,45,46,47,48,61,62]}
illustrations = [66,72,78,86,96,104,108,115,120,128]


def get_grids(p, key):
    if p.number+1 not in table_pages[key[0]]:
        return []
    borders = [d['rect'] for d in p.get_drawings()]
    left = min(r.x0 for r in borders if r.width < 5 and r.height > 9)
    segments = sorted((r.y0,r.y1) for r in borders if abs(r.x0-left)<1 and r.width<5 and r.height>9)
    groups = []
    for a,b in segments:
        if not groups or abs(groups[-1][-1]-a)>4:
            groups.append([a])
        groups[-1].append(b)
    grids = []
    for ys in groups:
        cells = defaultdict(list)
        for r in borders:
            if ys[0]<=r.y0<ys[-1] and r.width>10 and r.height>10:
                cells[round(r.y0)].append(r.x0)
        cols = {n:sorted(xs)[1:] for xs in cells.values() for n in [len(xs)]}
        if key=='B46' and not cols:
            cols = {2:[202]}
        if key=='B43':
            cols = {1:[]}
        grids.append({'rows':ys,'cols':cols,'data':[]})
    return grids


def normalize(t):
    t = re.sub(r' +',' ',t.strip())
    return re.sub(r'(?<![a-zA-Z]) | (?![a-zA-Z])','',t)


def scan_page(p, key, headings, raster):
    lines = []
    def get_line(y):
        for l in lines:
            if abs(l['y']-y)<4.5:
                return l
        l = {'y':round(y,1),'chars':[],'key':key,'kind':'text','size':0}
        lines.append(l)
        return l
    for y, (x,z,h,text,*_) in raster[key].items():
        l = get_line(y+h/40)
        l['size'] = h
        l['raster'] = f'{key}-{y}'
        l['chars'].append((x,z,text))
    for b in p.get_text('rawdict',flags=fitz.TEXTFLAGS_TEXT)['blocks']:
        for line in b['lines']:
            if line['dir'][0]<.99 or line['bbox'][1]>800:
                continue
            for s in line['spans']:
                a,b,c,d = s['bbox']
                l = get_line((b+d)/2)
                for char in s['chars']:
                    x,_,z,_ = char['bbox']
                    if 'raster' in l:
                        lo,hi,_ = l['chars'][0]
                        if lo < (x+z)/2 < hi:
                            l.setdefault('covered','')
                            l['covered'] += char['c']
                            continue
                    l['chars'].append((round(x,2),round(z,2),char['c']))
    lines.sort(key=lambda l:l['y'])
    for l in lines:
        l['chars'].sort()
        l['x'] = round(l['chars'][0][0],1)
        l['to'] = round(l['chars'][-1][1],1)
        l['text'] = normalize(''.join(s[2] for s in l['chars']))
    for n,t,y in headings:
        l = min(lines,key=lambda l:abs(l['y']-y-14))
        if 'heading' in l or abs(l['y']-y-14)>14:
            raise ValueError((key,n,t,round(y),l['text'],l['y']))
        l['heading'], l['level'] = t.strip(), n
        l['kind'] = 'head'
    tables = get_grids(p,key)
    for i,t in enumerate(tables):
        ys = t['rows']
        t['notes'] = defaultdict(list)
        t['titles'] = {}
        remaining = []
        for row,(a,b) in enumerate(zip(ys,ys[1:])):
            cols = t['cols']
            xs = cols[max(cols)]
            if key=='B41' and a>410:
                xs = cols[7]
            if key=='B34' and a>255 and a<305:
                xs = cols[5]
            cells = ['']*(len(xs)+1)
            remaining = []
            for l in lines:
                if a<l['y']<b:
                    if 'heading' in l:
                        t['titles'][row] = l['heading']
                    elif ((key=='B41' and row in (10,20))
                          or (key in ('B19','B21') and row==len(ys)-2)):
                        notes = t['notes'][row]
                        if notes and not l['text'].startswith(('†','*')):
                            notes[-1] += l['text']
                        else:
                            notes.append(l['text'])
                    else:
                        for x,z,s in l['chars']:
                            j = bisect(xs,(x+z)/2)
                            cells[j] += s
                        if (key=='A10' or key in ('B45','B46','B47','B48')) and l['size']==226:
                            cells[-1] += '\n'
                else:
                    remaining.append(l)
            lines = remaining
            if key=='B41' and row==4:
                assert cells[2]=='9/9/10/96/6/6/6'
                cells[2]='9/9/10/9\n6/6/6/6'
            t['data'].append([normalize(c) for c in cells])
        lines.append({'kind':'table','text':key+'.'+str(i+1),'key':key,'y':ys[0],'table':t})
    if key[0]=='A' and p.number+1 in illustrations:
        [img] = [i for i in p.get_images() if i[3]>900 and i[0] not in (8,10,39,108)]
        ref = img[0]
        y = next(i['bbox'][1] for i,n in zip(p.get_image_info(),re.findall(br'/IM(\d+) Do',p.read_contents())) if int(n)==ref)
        data = p.parent.extract_image(ref)
        assert data['ext']=='jpeg'
        name = f'dw-r-fig{p.number+1}.jpg'
        (dest/name).write_bytes(data['image'])
        lines.append({'kind':'img','text':name,'key':key,'y':y})
    for l in lines:
        l.pop('chars',None)
    return sorted(lines,key=lambda l:l['y'])


def scan(ocr):
    rasters = defaultdict(dict)
    for k,v in ocr.items():
        key,y = k.split('-')
        rasters[key][int(y)] = v
    result = []
    for letter,source in zip('AB',files):
        with fitz.open(source) as doc:
            toc = defaultdict(list)
            for n,t,no,d in doc.get_toc(False):
                toc[no].append((n,t,d['to'].y))
            for p in doc:
                key = letter+str(p.number+1)
                result.extend(scan_page(p,key,toc[p.number+1],rasters))
    return result


def marked(s):
    m = re.match(r'^(战团|战区|要求|成本|花费|先决条件|效果|规则|前提|条件|专精|'
                 r'领域|焦点检定|反应|使用|经验值|行动|属性|技能|天赋|特性|特质|'
                 r'武器|出身|类型|目标|距离|影响范围|持续|持续时间|范围|射程|时长|'
                 r'动作耗费|动作类型|动作|测试|检定|维持|子类型|灵能等级|触发|'
                 r'限制|替换|替代|装备|注意|注|例|申请|原因|附加效果|加值|'
                 r'规则效果|适用武器|所需卓越标志|耗费动作|对抗检定|持续性|可升级武器|疯狂点|'
                 r'右臂|左臂|幼神第五神殿|常春藤之海|安德罗尼库斯之痕|量身定制|30倍瞄准镜|'
                 r'抑制器|高度精准|涡轮化学针|阿斯塔特武器|弹匣包|医疗包|通讯包|手雷包|'
                 r'刀鞘|霰弹包|手枪套|杂物包|集中|广角|喷射|专属|注意事项|难度|申请点|适用|威力|适用于|附加|目标数量|'
                 r'支持范围|描述|起始装备|示例|战斗兄弟|战斗姿态|防御姿态|'
                 r'支援范围|小队模式|影响区域|施放时间|过载|延伸|维持时间|'
                 r'可维持|灵能强度|灵能专注检定|灵能专注)([：:])',s)
    if m:
        return '<strong>'+escape(m.group())+'</strong>'+escape(s[m.end():])
    return escape(s)


def entitle(txt):
    return re.sub(r'^([^：]{1,15}：)',r'<strong>\1</strong>',escape(txt))


def cell(s):
    if '\n' in s:
        story, effect = s.rsplit('\n',1)
        return entitle(story.replace('\n',''))+'<br>'+escape(effect)
    return escape(s)


def table_html(anchor,caption,header,rows,shared=False):
    assert rows and (shared or all(len(row)==len(header) for row in rows)),caption
    parts=[f'<table id="{anchor}"><caption>{escape(caption)}</caption>']
    widths=None
    if len(header)==3 and header[0] in ('名称','型号'):
        widths=[48,26,26] if header[1]=='申请点' else [21,37,42]
    if len(header)==4 and header[0]=='升级':
        widths=[34,14,17,35] if header[1]=='类型' else [34,17,14,35]
    if len(header)==2 and header[0].startswith('D'):
        widths=[16,84]
    if widths:
        parts.append('<colgroup>'+''.join(f'<col style="width:{w}%">' for w in widths)+'</colgroup>')
    parts.append('<thead><tr>')
    if shared:
        parts.append(f'<th colspan="{len(rows[0])}">{escape(header[0])}</th>')
    else:
        parts.extend(f'<th scope="col">{escape(c)}</th>' for c in header)
    parts.append('</tr></thead><tbody>')
    for row in rows:
        if row==['机械部件','','']:
            parts.append('<tr><th colspan="3">机械部件</th></tr>')
            continue
        parts.append('<tr>'+''.join(f'<td>{s}</td>' for s in row)+'</tr>')
    parts.append('</tbody></table>')
    return '\n'.join(parts)


def wide(anchor,caption,header,body,labels,split):
    """Keep the first column and label each original cell of a wide table."""
    assert all(len(r)==len(header) for r in body)
    rows=[]
    for row in body:
        def fields(a,b):
            return ' '.join('<span style="display:inline-block;max-width:100%"><strong>'
                            +escape(k)+'：</strong>'+cell(v or '—')+'</span>'
                            for k,v in zip(header[a:b],row[a:b]))
        rows.append([escape(row[0]),fields(1,split),fields(split,None)])
    return table_html(anchor,caption,[header[0]]+labels,rows)


def format_table(l,anchor):
    ref,t=l['text'],l['table']
    data=t['data']
    caption=l.get('caption')
    notes=t.get('notes',{})
    def print_notes(i):
        return ''.join('<p class="note">'+escape(s)+'</p>' for s in notes.get(i,[]))
    if ref in ('A92.1','A93.1'):
        return table_html(anchor,caption,['可用升级' if ref=='A92.1' else '可用天赋'],
                          [[cell(s) for s in row] for row in data],True)
    if ref=='B34.1':
        rows=[[escape(k),escape(v)] for h,r in [(data[0],data[1]),(data[2],data[3])] for k,v in zip(h,r)]
        return table_html(anchor,caption,['属性与移动','数值'],rows)
    if ref=='B43.1':
        return '<ul>'+''.join('<li>'+cell(r[0])+'</li>' for r in data)+'</ul>'
    if ref=='B41.1':
        # The second part of the same grid switches to seven columns.
        assert data[18][0]=='“天鹰型'
        data[18][0]='天鹰型'
        return '\n'.join([
            wide(anchor,caption,data[0],data[1:10],['覆盖、护甲与重量','力量、感官与维生系统'],4),
            print_notes(10),
            wide(anchor+'b',caption+'（续）',data[11],data[12:20],['通讯、靴底与营养','后坐力、灵活性与历史'],4),
            print_notes(20)])
    if ref=='B17.1':
        return wide(anchor,caption,data[0],data[1:],['声望与武器参数','弹容、特性与使用限制'],6)
    if t.get('titles'):
        starts=list(t['titles'])+[min(notes,default=len(data))]
        chunks=[]
        for start,end in zip(starts,starts[1:]):
            name=t['titles'][start]
            heading=data[start+1]
            assert len(heading)==12 and heading[0]=='名称', (ref,heading)
            chunks.append(wide(anchor+'-'+str(start),name,heading,data[start+2:end],
                               ['类别、射程与伤害','弹容、特性与申请'],6))
        chunks.append(print_notes(starts[-1]))
        return '\n'.join(chunks)
    if ref=='B45.1':
        data[1][1]=data[1][1].rstrip('_')
    return table_html(anchor,caption,data[0],[[cell(s) for s in row] for row in data[1:]])


def blocks(lines):
    """Bind captions and table continuations before assigning page boundaries."""
    out=[]
    for l in lines:
        ref = l['text']
        if l['key']=='A123' and ref=='CONTROL)':
            continue  # The complete bilingual title is in its bookmark.
        if l['kind']=='table':
            if ref in ('B46.1','B47.1','B48.1'):
                previous=out[-1]
                assert previous['text']=={'B46.1':'B45.2','B47.1':'B46.2','B48.1':'B47.2'}[ref]
                previous['table']['data'].extend(l['table']['data'])
                previous['continued']=l['key']
                continue
            if ref=='B25.1':
                l['caption']='工具、装备与升级申请'
            elif ref!='B43.1' and not l['table']['titles']:
                cap=out.pop()
                caption=cap.get('heading',cap['text'])
                assert cap['kind']=='head' or re.match('表格?[23]-',caption)
                if ref=='A68.1':
                    out.append(dict(cap,kind='text',text='成本：免费',size=0))
                    caption='黑盾专属升级'
                l['caption']=caption
        elif l['key']=='A105' and ref.startswith(('远程武器','近战武器')) and l['x']>100:
            if ref.startswith('近战武器'):
                cap=out.pop()
                out.append({'kind':'table','key':l['key'],'text':'A105.'+str(round(l['y'])),
                            'y':cap['y'],'caption':cap['text'].rstrip('：'),
                            'table':{'data':[['武器类别','武器特性']]}})
            out[-1]['table']['data'].append([ref[:4],ref[4:]])
            continue
        elif ref.startswith('1×'):
            l['kind']='gear'
            l['text']='、'.join('1×'+s for s in ref.split('1×') if s)
            if out[-1]['kind']=='gear':
                out[-1]['text']+='、'+l['text']
                continue
        elif ref=='韦罗努斯协定' and l['key']=='A2':
            l.update(kind='head',level=2,heading=ref)
        elif ref=='示例' and l['kind']=='text':
            l['kind']='example'
        elif l['kind']=='head' and l['heading'] in ['效果','先决条件']:
            l['kind']='label'
        out.append(l)
    return out



def paginate(ordered):
    # Place shared tables at their group level. Keep all chapter/section
    # boundaries of the previous handbook, including the repeated 第四节.
    pages=[]
    transfer=[]
    for l in ordered:
        key,no=l['key'][0],int(l['key'][1:])
        h=l.get('heading') if l['kind']=='head' else None
        n=l.get('level',0)
        if l['text']=='B25.1' or (l['key']=='B25' and l['text'].startswith('*')):
            transfer.append(l)
            continue
        if l['text']=='B34.2':
            next(p for p in pages if p['title']=='护甲')['items'].append(l)
            pages.append({'title':'工具、装备与升级申请','items':transfer,'base':3,'letter':'B'})
            transfer=[]
            continue
        if l['text'] in ('B17.1','B61.1'):
            pages.append({'title':'武器与弹药数据' if no==17 else '圣物数据',
                          'items':[],'base':3,'letter':'B'})
        if h:
            new_page=(n<3 and h!='韦罗努斯协定' or h=='卓越标志' or
                      key=='B' and (n==3 and (no<35 or h in ('战团圣物','死亡守望圣物','动力盔甲历史'))
                                  or n==4 and (no<8 or h in ('机械植入体','灵能伙伴'))))
            if new_page:
                pages.append({'title':h,'items':[l],'base':n,'letter':key})
                l['depth']=1
                continue
            if key=='A' and no>=56 and pages[-1]['title']=='卓越标志':
                n+=1
            if key=='B' and pages[-1]['title'] in ('机械植入体','灵能伙伴') and n==4:
                n+=1
            if key=='B' and h=='游戏中的古老盔甲':
                n+=1
            if key=='A' and no==118 and h.startswith('在《黑暗异端》'):
                n=3
            l['depth']=n-pages[-1]['base']+1
            assert 2<=l['depth']<=4,(pages[-1]['title'],h,l['depth'])
        pages[-1]['items'].append(l)
    assert not transfer
    return pages


def paragraphs(items):
    out=[]
    for l in items:
        if l.get('depth')==1:
            continue
        if l['kind']=='img':
            # The source photograph floats within a paragraph. Move it to
            # the nearest paragraph boundary, preserving text reading order.
            j=len(out)
            if j and out[-1]['kind']=='p':
                j-=1
            out.insert(j,l)
            continue
        if l['kind']!='text':
            out.append(l)
            continue
        s=l['text']
        page=int(l['key'][1:])
        dx=l['x']-(141.7 if page%2==0 else 36)
        kind='quote' if l['size']==240 else 'p'
        if s.startswith(('*','†','‡')):
            kind='note'
        if out and out[-1]['kind']=='note' and dx<16:
            kind='note'
        indent=16<=dx<=50 or (dx>100 and (kind=='quote' or l['key'] in ('A96','A108')))
        if (out and not indent and out[-1]['kind']==kind
            and not s.startswith(('†','*','‡'))):
            out[-1]['text']+=s
            out[-1]['end']=l['key']
            continue
        out.append(dict(l,kind=kind))
    merged=[]
    for index,l in enumerate(out):
        # Keep short fields inline. Multi-paragraph effects retain their
        # standalone label when it applies to multiple independent rules.
        if l['kind']=='p' and merged and (merged[-1]['kind']=='label' and merged[-1]['text']=='效果'
                                              or merged[-1]['text']=='效果：'):
            if index+1==len(out) or out[index+1]['kind']!='p':
                merged.pop()
                l['text']='效果：'+l['text']
        merged.append(l)
    return merged


def make_topics(ordered):
    manifest=[]
    audits=[]
    for no,page in enumerate(paginate(blocks(ordered)),1):
        slug=f'dw-r{no:02d}'
        title=page['title']
        fname=f'{slug}.html'
        source=files[0 if page['letter']=='A' else 1]
        manifest.append({'file':fname,'title':title,'book':'战斗仪式',
                         'source':source.name,'credit':'SQUAT工匠翻译'})
        sections=[f'<h1 id="{slug}">{escape(title)}</h1>']
        audit={'file':fname,'title':title,'headings':[],'tables':[],'images':[],
               'pages':sorted({int(i[1:]) for l in page['items']
                               for i in (l['key'],l.get('continued',l['key']))})}
        stack=[title]
        audit['paragraphs']=0
        pars=paragraphs(page['items'])
        for index,l in enumerate(pars,1):
            kind,s=l['kind'],l['text']
            anchor=slug+'-'+str(index)
            if kind=='head':
                n,h=l['depth'],l['heading']
                assert n<=len(stack)+1,(fname,h,n)
                stack=stack[:n-1]
                audit['headings'].append([n,h,stack[-1],l['key'],round(l['y']),anchor])
                stack.append(h)
                sections.append(f'<h{n} id="{anchor}">{escape(h)}</h{n}>')
            elif kind=='table':
                sections.append(format_table(l,anchor))
                audit['tables'].append([s,l.get('caption') or list(l['table'].get('titles',{}).values()),
                                        len(l['table']['data']),l.get('continued','')])
            elif kind=='img':
                alt=title.split(' ')[-1]
                sections.append(f'<p class="figure"><img width="280" src="{s}" alt="{escape(alt)}"></p>')
                audit['images'].append(s)
            elif kind in ('label','example'):
                sections.append('<p><strong>'+escape(l.get('heading',s))+'</strong></p>')
            else:
                audit['paragraphs']+=1
                css=' class="'+kind+'"' if kind in ('quote','note') else ''
                txt=marked(s)
                if s=='帝皇之怒战斧':
                    txt='<strong>'+txt+'</strong>'
                if kind=='quote':
                    txt='<em>'+txt+'</em>'
                sections.append(f'<p{css}>{txt}</p>')
        html='\n'.join(sections)+'\n'
        assert html.count('<h1 ')==1 and '\ufffd' not in html
        (dest/fname).write_text(html,encoding='utf8')
        audits.append(audit)
    for book,size in zip('AB',[133,62]):
        assert set(range(1,size+1))=={p for a,m in zip(audits,manifest)
                                    if m['source']==files['AB'.index(book)].name for p in a['pages']}
    link_tables(manifest,audits)
    return manifest,audits


def write_files(records):
    dest.mkdir(parents=True,exist_ok=True)
    ordered=scan(records)
    report={
        'sources':[{'name':p.name,'sha256':sha256(p.read_bytes()).hexdigest(),
                    'pages':n,'printed_start':start} for p,n,start in zip(files,(133,62),(114,220))],
        'raster_lines':len(records),
        'physical_grids':sum(x['kind']=='table' for x in ordered),
        'procedure':'PDF 字层、字形图像转录、书签与表格坐标联合重建。跨页合并、表头和单位检查，正文按缩进接续。人工抽查部分页面，未逐字人工校完。',
        'notes':[
            '保留原文两节连续编号第四节。成本与黑盾专属升级分开。恢复第十六节双语能力全名。',
            '宽表依名称分组，保留原字段含义、脚注和数值。原表空白单元格以长横线表示。',
            '扩展武备第25页装备申请表、34页护甲表归入对应主题。45–48页三张跨页历史表按骰值连续合并。',
            '扩展武备第41页游侠型自动感官印为+10-，第47页拼凑而成举例印为11，保留译本原值。第61–62页部分圣物特性与声望重复，按原表保留。',
            '图像化叙事文字经过识别、字数对齐和部分字形抽查，个别专名、标点仍可能有误。'
        ],
    }
    manifest,report['topics']=make_topics(ordered)
    (dest/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
    (dest.parent/'rites-audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(f'Rebuilt {len(manifest)} topics from {len(records)} raster lines and both source text layers.')

def link_tables(manifest,audits):
    """Use the actual item headings as anchors for equipment tables."""
    names={}
    for m,topic in zip(manifest,audits):
        if m['source']!=files[1].name:
            continue
        for n,h,parent,key,y,anchor in topic['headings']:
            if n!=2:
                continue
            name=h.split('(')[0]
            names[name]=m['file']+'#'+anchor
            if h.startswith('Mk'):
                names[h.split('“')[1].split('”')[0]]=m['file']+'#'+anchor
    aliases={
        '舱壁剪':'舱壁剪切器',
        'Mk.IX极限型神射手步枪':'“极限型”Mk.IX狙击步枪',
        '阿斯塔特反植物手雷':'阿斯塔特反植被手雷与导弹',
        '阿斯塔特反植物导弹':'阿斯塔特反植被手雷与导弹',
        '震荡手雷':'震荡手雷与导弹',
        '震荡导弹':'震荡手雷与导弹',
        '雷霆型(无腿)':'雷霆型',
        '雷霆型(完整)':'雷霆型',
    }
    def link(m):
        label=m.group(1)
        href=names.get(aliases.get(label,label))
        if not href:
            return m.group(0)
        return f'<tr><td><a href="{href}">{label}</a></td>'
    for m,a in zip(manifest,audits):
        if m['source']!=files[1].name:
            continue
        f=dest/m['file']
        src=f.read_text(encoding='utf8')
        result=re.sub(r'<tr><td>([^<]+)</td>',link,src)
        a['table_links']=result.count('<a href=')
        if result!=src:
            f.write_text(result,encoding='utf8')


# Transcription of bitmap-only lines in print order.
TRANSCRIPTION = {
    'A1-63': [68.0, 212.6, 345, '你战役中的联合行动'],
    'A3-54': [153.6, 378.5, 605, '第二章：战争召唤'],
    'A3-95': [58.0, 496.0, 240, '“战争召唤我们。战争挑战我们挺身应对，以烈焰与鲜血扫清敌寇。战争召唤我们所有人，'],
    'A3-120': [36.0, 190.1, 240, '我的兄弟们。你们会回应吗？”'],
    'A3-145': [309.0, 496.1, 240, '——白色疤痕战团，科萨罗·可汗连长'],
    'A3-265': [36.0, 157.4, 475, '第一节功绩'],
    'A3-300': [58.0, 496.0, 240, '“一万多年来，我们的内外之敌皆已倒下，而帝国屹立不倒。那些希望它覆灭者已经失败，'],
    'A3-325': [36.0, 496.1, 240, '并且只要吾等——帝皇的选民——恪守职责，他们将继续失败。唯有保护人类，我们才能真正致'],
    'A3-350': [36.0, 245.0, 240, '敬祂伟大功绩最骄傲的丰碑。为了帝皇！”'],
    'A3-375': [342.0, 496.0, 240, '——帝国之拳原体，罗格·多恩'],
    'A4-63': [141.7, 214.0, 389, '使用功绩'],
    'A4-414': [150.4, 186.5, 389, '示例'],
    'A4-443': [178.4, 593.2, 304, '艾德正在创建一个太空野狼角色，并想用一个功绩来扩展他的角色背'],
    'A4-468': [150.4, 593.2, 304, '景。查看了选项后，他决定选择一个基于角色在战团内经历的功绩。艾德'],
    'A4-493': [150.4, 593.2, 304, '选择了“仪式决斗战士”功绩，以描述他的角色曾与一名黑暗天使突击士'],
    'A4-518': [150.4, 593.2, 304, '发生宿敌的事件。他将功绩记录在角色卡上，从起始经验值中扣除300点，'],
    'A4-543': [150.4, 332.4, 304, '然后正常花费剩余的经验值。'],
    'A4-565': [141.7, 307.3, 475, '第二节战团功绩'],
    'A5-63': [36.0, 162.5, 389, '刀锋盛宴参与者'],
    'A5-93': [64.0, 493.0, 304, '每隔100年，帝国之拳及其子团会派遣代表参加刀锋盛宴。盛宴是一场'],
    'A5-118': [36.0, 496.1, 304, '军事集会，十二个战团在该相聚，以找出他们之中谁最有资格宣称是多恩最'],
    'A5-143': [36.0, 496.1, 304, '值得称道的子嗣。虽然每个战团以独特的方式选拔其冠军，但无人质疑赢得'],
    'A5-168': [36.0, 496.1, 304, '该荣誉所需的勇气、决心与技艺。许多战团长在他们年轻时曾在该战斗，所'],
    'A5-193': [36.0, 288.0, 304, '有人都体现了成为多恩真正之子的意义。'],
    'A5-218': [64.0, 492.2, 304, '在M41的第749年，第812届刀锋盛宴在太平星域的加纳思星球举行。'],
    'A5-243': [36.0, 496.1, 304, '所有十二个参与战团都到场比武，而你的技艺足以成为总冠军的竞争者。在'],
    'A5-268': [36.0, 496.1, 304, '整个盛宴过程中，你需要与其他所有战团的冠军战斗。虽然你轻松击败了最'],
    'A5-293': [36.0, 496.1, 304, '初的对手，但你后来遭遇了一位强大的竞争者。尽管你的对手比你年长且更'],
    'A5-318': [36.0, 496.0, 304, '富经验，但你证明了自己是值得一战的对手，拒绝退缩，并充分展现了你的'],
    'A5-343': [36.0, 496.1, 304, '武艺。比赛结束后，你的对手将你带到一旁进行了一些个人训练，以提升你'],
    'A5-368': [36.0, 470.0, 304, '本已令人印象深刻的技艺。他传授给你的东西自该一直让你受益匪浅。'],
    'A5-451': [68.0, 100.2, 345, '效果'],
    'A6-63': [141.7, 268.2, 389, '巴尔突击战老兵'],
    'A6-93': [169.8, 601.8, 304, '巴尔是一片荒凉贫瘠的不毛之地，只有最坚韧者才能生存。辐射肆虐的'],
    'A6-118': [141.7, 601.8, 304, '沙漠夺去的生命不亚于栖息其中的火蝎。这里也是一支最优秀的星际战士战'],
    'A6-143': [141.7, 601.8, 304, '团——圣血天使——的家园。以其侵略性战术和无畏的近身厮杀而闻名的圣'],
    'A6-168': [141.7, 435.7, 304, '吉列斯之子，在履行对帝国的职责时从未动摇。'],
    'A6-193': [169.8, 598.4, 304, '在M41的798年，当Waaaaagh! Big Skorcha抵达星系并威胁巴尔及其两颗'],
    'A6-218': [141.7, 601.8, 304, '卫星时，圣血天使最初发现自己处于守势。从不喜欢被动挨打，战团通过在'],
    'A6-243': [141.7, 601.8, 304, '轨道上突击太空废船作为回应。尽管围绕该事件的许多讨论都集中在可敬的'],
    'A6-268': [141.7, 601.8, 304, '狂怒无畏阿斯特拉梅尔和战团的无畏机甲在后来被称为战团要塞的“钢铁之'],
    'A6-293': [141.7, 601.8, 304, '战”中的表现，但摧毁两艘较大太空废船的打击小队的努力才是真正的传奇。'],
    'A6-318': [169.8, 601.8, 304, '六个连被召来直接突击太空废船，而另外四个连则去保卫巴尔的卫星。'],
    'A6-343': [141.7, 601.8, 304, '当打击巡洋舰从外部轰击舰船时，战斗兄弟们利用登舰鱼雷自行登上太空废'],
    'A6-368': [141.7, 601.8, 304, '船，一路杀向弱点处，安置爆破炸药以帮助将太空废船炸成碎片。近距离战'],
    'A6-393': [141.7, 615.8, 304, '斗将星际战士的生存意识和近战技艺磨练至刀刃般锋利。他们很少遭到伏击，'],
    'A6-418': [141.7, 601.8, 304, '圣血天使成功地在遭遇兽人的任何地方清剿了它们。摧毁太空废船的满足感'],
    'A6-443': [141.7, 601.8, 304, '是短暂的，因为打击巡洋舰立即被召回以协助防守战团修道院。尽管在阿斯'],
    'A6-468': [141.7, 595.1, 304, '特拉梅尔完成后已所剩无几，但在轨道上与Waaagh!战斗的星际战士获得了'],
    'A6-493': [141.7, 449.8, 304, '宝贵的经验，并成为了战团中最优秀的近战老兵。'],
    'A6-576': [173.8, 205.9, 345, '效果'],
    'A7-63': [36.0, 126.4, 389, '秘密初识者'],
    'A7-93': [64.0, 484.1, 304, '当帝皇离开泰拉寻找原体时，他找到的第一个便是黑暗天使的原体莱'],
    'A7-118': [36.0, 496.0, 304, '恩·艾尔庄森。自那天起，黑暗天使在帝国历史和声名显赫的星际战士行列'],
    'A7-143': [36.0, 496.1, 304, '中占据了一个神圣的位置。尽管许多人不信任该战团的秘密作风，但无人质'],
    'A7-168': [36.0, 259.9, 304, '疑黑暗天使与帝皇之敌战斗的能力。'],
    'A7-193': [64.0, 496.1, 304, '很少有黑暗天使知晓他们战团黑暗秘密的真相。被选入黑暗天使精英第'],
    'A7-218': [36.0, 496.0, 304, '二连的战斗兄弟被称为鸦翼，他们被授予对战团神秘过去的有限了解。被选'],
    'A7-243': [36.0, 496.1, 304, '入鸦翼是一项巨大的荣誉，因为只有心智坚韧、备受信任的黑暗天使才能加'],
    'A7-268': [36.0, 496.1, 304, '入他们的行列。偶尔，鸦翼的成员会被选调加入死亡守望。通常，这样做是'],
    'A7-293': [36.0, 496.0, 304, '特意为了扩大对堕天使的搜索范围，或许是为了回应急于在特定监视要塞或'],
    'A7-318': [36.0, 302.0, 304, '守望站附近区域存在堕天使的谣言或线索。'],
    'A7-343': [64.0, 496.1, 304, '那些被托付这些秘密并被安排进死亡守望杀戮小队的黑暗天使，必须平'],
    'A7-368': [36.0, 496.1, 304, '衡他们对死亡守望的庄严誓言与对战团的特殊职责。不止一次，有黑暗天使'],
    'A7-393': [36.0, 496.0, 304, '在神秘情况下离开了他的杀戮小队。其中一些黑暗天使再也没有回来，而其'],
    'A7-418': [36.0, 428.0, 304, '他返回死亡守望的则对他们所发现的事情保持沉默并深受困扰。'],
    'A7-501': [68.0, 100.2, 345, '效果'],
    'A8-61': [141.7, 250.1, 389, '痛苦手套精通'],
    'A8-91': [169.8, 601.8, 304, '有充分记载表明，罗格·多恩的原始子嗣是最高尚、最凶猛的星际战士'],
    'A8-116': [141.7, 601.8, 304, '之一。他们数千年不懈的服务为帝国军事史带来了许多最伟大的胜利。帝国'],
    'A8-141': [141.7, 601.8, 304, '之拳对个人完美的不断追求为他们带来了巨大的荣光。然而，鲜为人知的是'],
    'A8-166': [141.7, 393.7, 304, '帝国之拳星际战士处理个人过错的方式。'],
    'A8-191': [169.8, 601.8, 304, '痛苦手套是一种能同时刺激身体所有痛觉神经元的装置。帝国之拳通常'],
    'A8-216': [141.7, 601.8, 304, '诉诸痛苦手套作为纠正任何形式失败的手段。对于帝国之拳最经验丰富的老'],
    'A8-241': [141.7, 615.8, 304, '兵来说，在痛苦手套中度过的时间能将战斗兄弟的意志锤炼到新的抵抗高度。'],
    'A8-266': [141.7, 615.7, 304, '战团一些最受尊敬英雄也将其用作冥想工具，寻求从多恩本人那里获得启示。'],
    'A8-291': [169.8, 601.8, 304, '坚守多恩的训诫意味着任何形式的失败都是不可原谅的，必须以某种形'],
    'A8-316': [141.7, 601.8, 304, '式赎罪。虽然偶尔战斗兄弟能在战场上弥补错误，但许多人发现痛苦手套能'],
    'A8-341': [141.7, 601.8, 304, '让他们获得心智的清明，以消除任何自我怀疑，因为他们努力成为真正的多'],
    'A8-366': [141.7, 601.8, 304, '恩之子。在相对和平的时期，使用它的人发现这是一种令人慰藉的日常仪式，'],
    'A8-391': [141.7, 323.8, 304, '即使是战斗也无法完全替代。'],
    'A8-474': [173.8, 205.9, 345, '效果'],
    'A9-63': [36.0, 126.4, 389, '仪式决斗士'],
    'A9-93': [64.0, 496.0, 304, '对许多星际战士战团而言，荣誉的突破等同于宣战。在大多数情况下，'],
    'A9-118': [36.0, 488.3, 304, '这仅适用于战团的荣誉受到阿斯塔特修会之外的人冒犯时……在大多数情况'],
    'A9-143': [36.0, 496.0, 304, '下，但并非全部。已知帝国之拳的几个子团曾与其他星际战士战团发生争执，'],
    'A9-168': [36.0, 496.1, 304, '但这些通常都能无事解决。然而，黎曼·鲁斯和莱恩·艾尔庄森的基因子嗣'],
    'A9-193': [36.0, 218.0, 304, '看待问题的方式则截然不同。'],
    'A9-219': [64.0, 120.0, 304, '与解决分'],
    'A9-218': [134.0, 496.0, 304, '的非武力方式不同，当太空野狼和黑暗天使的成员相遇时，'],
    'A9-243': [36.0, 496.0, 304, '双方必须各出一人以决斗解决两个战团之间的荣誉之争。每当这两个战团在'],
    'A9-268': [36.0, 496.1, 304, '特定区域或战区首次相遇时，该类决斗很常见。通常，每个战团选出的决斗'],
    'A9-293': [36.0, 414.0, 304, '者更倾向于徒手战斗，更贴近地呼应两位原体传说中的对决。'],
    'A9-318': [64.0, 496.1, 304, '你曾与一名黑暗天使或太空野狼的成员进行过这样一场决斗。你的战斗'],
    'A9-343': [36.0, 414.0, 304, '使用了传统规则，你被要求与他们中最优秀的战士之一对决。'],
    'A9-426': [68.0, 100.2, 345, '效果'],
    'A10-109': [201.7, 596.3, 226, '你被彻底击败。对战团荣誉的损失现在是你必须承担的负担，直到你能在战斗中挽回自'],
    'A10-128': [201.7, 222.7, 226, '己。'],
    'A10-186': [201.7, 596.3, 226, '虽然是一场势均力敌的较量，但你的对手最终获胜。有人说其中有犯规行为，但你知道'],
    'A10-205': [201.7, 596.3, 226, '那天他更强。虽然对你没有不满，但你的战斗兄弟们保留你的纪念品，直到你提供救赎'],
    'A10-225': [201.7, 243.7, 226, '的证明。'],
    'A10-263': [201.7, 596.3, 226, '经过数小时战斗，显然双方都无法击败对方。仿佛是原体们通过你们重演了他们的战斗。'],
    'A10-302': [201.7, 506.1, 226, '你的对手几乎将你逼入绝境，但你设法突然扭转局面并制服了他。'],
    'A10-341': [201.7, 443.2, 226, '当决斗开始时，你冲锋你的对手并在瞬间击倒了他。'],
    'A11-63': [36.0, 144.5, 389, '肃清警戒星者'],
    'A11-93': [64.0, 496.0, 304, '肃清警戒星是风暴守卫战团中一个关于成功的事迹。它既证明了他们在'],
    'A11-118': [36.0, 496.1, 304, '净化星球表面、清除被称为蠕虫人的污秽异形种族时的决心和能力，也提醒'],
    'A11-143': [36.0, 496.0, 304, '着当他们未能遵循战斗教条时会发生什么。许多风暴守卫的战斗兄弟在这颗'],
    'A11-168': [36.0, 510.0, 304, '死亡世界地表下的一系列血腥战斗中丧生，尽管大多数是无军衔的战斗兄弟，'],
    'A11-193': [36.0, 496.0, 304, '但也损失了许多老兵。那些幸存者，在战团历史上经历过的一些最激烈的近'],
    'A11-218': [36.0, 496.0, 304, '距离战斗后，崛起并接替了他们的位置。这些老兵中的许多人身上留有伤痕，'],
    'A11-243': [36.0, 496.1, 304, '有故事与新兵分享，他们通常被尊为战团的“长者”，因在那次事件中幸存'],
    'A11-268': [36.0, 106.0, 304, '而受祝福。'],
    'A11-293': [64.0, 496.0, 304, '那些在警戒星肃清行动中幸存下来的人，身上带着蠕虫人造成的伤疤。'],
    'A11-318': [36.0, 496.1, 304, '从蠕虫人尸体中渗出的酸性液体对他们的身体和盔甲都造成了损害，尽管在'],
    'A11-343': [36.0, 496.0, 304, '大多数情况下，星际战士和机魂都因该变得更强。这些幸存者对蠕虫人的任'],
    'A11-368': [36.0, 496.1, 304, '何迹象都保持着高度警惕，并知道如何最好地与它们战斗。他们从遭遇中获'],
    'A11-393': [36.0, 496.1, 304, '取的知识一直受到死亡守望的积极寻求，而他们盔甲的机魂也寻求为所受的'],
    'A11-418': [36.0, 134.0, 304, '损害进行报复。'],
    'A11-501': [68.0, 100.2, 345, '效果'],
    'A12-63': [141.7, 232.1, 389, '道途守护者'],
    'A12-93': [169.8, 601.8, 304, '在荷鲁斯叛乱结束时，帝国在其短暂的历史中经历了最血腥的战斗，四'],
    'A12-118': [141.7, 601.8, 304, '分五裂。从叛乱的灰烬中，诞生了现今形式的帝国雏形及星际战士军团的改'],
    'A12-143': [141.7, 601.8, 304, '革。为了防止异端叛乱那毁灭性的事件重演，罗伯特·基里曼向帝国和剩余'],
    'A12-168': [141.7, 601.8, 304, '的原体提出了阿斯塔特圣典，将原本庞大的军团规模转变为更易于管理的战'],
    'A12-193': [141.7, 601.8, 304, '团。尽管像罗格·多恩这样的人最初拒绝了这种高度教条化(在他看来，有些'],
    'A12-218': [141.7, 412.7, 304, '僵化)的学说，但它们最终被所有军团接受。'],
    'A12-243': [169.8, 601.8, 304, '圣典为星际战士提供了战术基础，并在很大程度上影响了帝国其他军事'],
    'A12-268': [141.7, 601.8, 304, '力量。阿斯塔特圣典一万年来一直是星际战士战术的基石，虽然并非所有战'],
    'A12-293': [141.7, 491.8, 304, '团都严格遵循圣典，但它们都承认其中包含的合理原则。'],
    'A12-318': [169.8, 601.8, 304, '作为基里曼基因种子的继承者，圣典在极限战士心中产生了只有他们及'],
    'A12-343': [141.7, 601.8, 304, '其子嗣才能理解的共鸣。圣典如同他们呼吸的空气或穿戴的盔甲一样，是他'],
    'A12-368': [141.7, 601.8, 304, '们日常存在的一部分。无论身处何种境况，他们都能找到圣典的应用，帮助'],
    'A12-393': [141.7, 601.8, 304, '他们克服困难并取得胜利。然而，值得注意的是，当使用其他战团的方法时，'],
    'A12-418': [141.7, 505.7, 304, '基里曼的基因子嗣们往往不愿放弃他们原体作品的完美性。'],
    'A12-501': [173.8, 205.9, 345, '效果'],
    'A13-60': [36.0, 201.6, 475, '第三节战役功绩'],
    'A13-193': [36.0, 126.4, 389, '远征军增援'],
    'A13-223': [64.0, 496.1, 304, '在耶利哥边区，战斗永无止境。帝国卫队以惊人的速度消耗着，即使是'],
    'A13-248': [36.0, 496.0, 304, '星际战士也感到了对增援和新鲜血肉的需求。当新部队抵达时，先前驻扎的'],
    'A13-273': [36.0, 496.1, 304, '部队会得到喘息之机，有机会进行任务汇报，并将他们获得的知识传递给上'],
    'A13-298': [36.0, 496.0, 304, '级。在某些情况下，特别博学的个人会被赋予特殊任务，以帮助推进他们所'],
    'A13-323': [36.0, 148.0, 304, '在突出部的进展。'],
    'A13-348': [64.0, 496.1, 304, '即使前线最需要兵力的时候，知识也是远征军最重要的武器。随着钛族'],
    'A13-373': [36.0, 496.1, 304, '扩张、海德斯异常的恶魔世界及日益增长的虫巢舰队达贡的威胁，耶利哥边'],
    'A13-398': [36.0, 496.0, 304, '区没有一个地方被认为是安全的。至关重要的是，关于这些威胁的重要信息'],
    'A13-423': [36.0, 496.0, 304, '必须持续传达到远征军的作战指挥官那里。然而，他们并非唯一需要这些信'],
    'A13-448': [36.0, 92.0, 304, '息的人。'],
    'A13-473': [64.0, 496.0, 304, '在耶利哥边区的多个星球上战斗了数月之后，一些分遣队被轮换回来进'],
    'A13-498': [36.0, 496.0, 304, '行任务汇报。由于他们对耶利哥边区主要威胁之一的广泛了解，死亡守望已'],
    'A13-523': [36.0, 302.0, 304, '要求将其中的一些人借调到他们的指挥下。'],
    'A13-581': [68.0, 100.2, 345, '效果'],
    'A14-63': [141.7, 358.6, 389, '阿切罗斯突出部：虚荣幽灵'],
    'A14-93': [169.8, 601.8, 304, '尽管在卡尼斯突出部有异形活动，但阿切罗斯突出部已被证明是远征军'],
    'A14-118': [141.7, 601.8, 304, '努力的瓶颈。烙印者的力量和海德斯异常持续存在的威胁，阻止了帝国部队'],
    'A14-143': [141.7, 601.8, 304, '的推进，并阻碍了整个远征。在铁领之外，很明显阿切罗斯突出部的每一颗'],
    'A14-168': [141.7, 601.8, 304, '星球都将成为激烈争夺的战场。夹在毁灭之力的军队和迫在眉睫的泰伦虫族'],
    'A14-193': [141.7, 601.8, 304, '威胁之间，许多帝国海军和帝国卫队成员认为他们被消灭只是时间问题。但'],
    'A14-218': [141.7, 561.7, 304, '这并非星际战士的行事方式，即使是在受战争摧残最严重的星球上。'],
    'A14-243': [169.8, 601.8, 304, '在虚荣星球上，变种人、烙印者的异端巫术集会及混沌星际战士军团的'],
    'A14-268': [141.7, 601.8, 304, '联合力量，已被证明是难以从星球表面清除的组合。由于只有星际战士的部'],
    'A14-293': [141.7, 601.8, 304, '队集结在地表，战斗异常艰难。在较为平静的时刻，曾有报告称听到阵亡战'],
    'A14-318': [141.7, 601.8, 304, '斗兄弟的私语对生者低语，及前科鲁塞姆居民在战场上徘征、试图收集更多'],
    'A14-343': [141.7, 601.8, 304, '灵魂的目击事件。尽管对帝皇的信仰从未动摇，但在虚荣星上的存在让那些'],
    'A14-368': [141.7, 435.7, 304, '曾在那里服役的人比他们最初登陆时更加不安。'],
    'A14-426': [173.8, 205.9, 345, '效果'],
    'A15-63': [36.0, 234.7, 389, '卡尼斯突出部：隐秘行动'],
    'A15-93': [64.0, 496.1, 304, '远征军核心侧翼的钛族扩张之势尚未显露疲态。显而易见，其领导者—'],
    'A15-118': [36.0, 496.0, 304, '—即被称为上上善道者——乃是暴露其本质怯懦的关键。为加速远征进程，'],
    'A15-143': [36.0, 496.1, 304, '来自多个战团的数支战斗兄弟小队受命铲除这些指挥节点。凭借新兵与部分'],
    'A15-168': [36.0, 496.0, 304, '侦察兵的协同，数个星际战士战团在削弱钛族小型战斗群效能方面取得了有'],
    'A15-193': [36.0, 92.0, 304, '限成功。'],
    'A15-218': [64.0, 496.1, 304, '你曾隶属这样一支部队，作为一名新兵，你磨练了渗透的技艺，并在晋'],
    'A15-243': [36.0, 496.1, 304, '升为正式战斗兄弟后依旧精进该道。你在隐秘行动领域的专精已成为你所在'],
    'A15-268': [36.0, 496.0, 304, '战团行动的典范，你鲜少被分派其他任务。这种高度专精使你在执行相关任'],
    'A15-293': [36.0, 496.1, 304, '务时能收获远为丰硕的成果，但在更为高调或直接的战斗情境中，转换角色'],
    'A15-318': [36.0, 496.1, 304, '则变得极为困难。这也使你疏离了与盟军的协调工作，因该在日常协同中面'],
    'A15-343': [36.0, 120.0, 304, '临不少挑战。'],
    'A15-401': [68.0, 100.2, 345, '效果'],
    'A16-63': [141.7, 340.4, 389, '俄耳甫斯突出部：幽灵船'],
    'A16-93': [169.8, 601.8, 304, '阿尔戈战斗群在俄耳甫斯突出部的损失极大地改变了整个远征的格局。'],
    'A16-118': [141.7, 615.8, 304, '随着舰队残部争先恐后地重组，及虫巢舰队达贡无情的进军深入耶利哥边区，'],
    'A16-143': [141.7, 601.8, 304, '帝国军力捉襟见肘，士气低落也在情理之中。当阿尔戈战斗群与虫巢舰队遭'],
    'A16-168': [141.7, 601.8, 304, '遇的残骸出现时，帝国海军被严令不得与这些飞船交战，除非存在迫在眉睫'],
    'A16-193': [141.7, 601.8, 304, '的威胁，并应呼叫最近的星际战士战团援助。标准协议是保持距离，并用所'],
    'A16-218': [141.7, 361.6, 304, '有可用武器锁定该舰(或多艘舰船)。'],
    'A16-243': [169.8, 601.8, 304, '在突出部星系巡逻时，探测到三艘来自失踪的阿尔戈战斗群的舰船，均'],
    'A16-268': [141.7, 601.8, 304, '未受损但发出求救信号。作为可用的最近舰船，打击巡洋舰“蔑视净化者”'],
    'A16-293': [141.7, 601.8, 304, '号被派去调查。向每艘船派遣了两支星际战士登舰小队，在派出的二十人中，'],
    'A16-318': [141.7, 601.8, 304, '仅有一半生还。遍布全船的基因盗取者伏击迫使他们采取了游击战术，正是'],
    'A16-343': [141.7, 601.8, 304, '这一点拯救了他们。除了收集战斗群与虫巢舰队交战的数据外，对舰船的进'],
    'A16-368': [141.7, 601.8, 304, '一步调查显示了一个“培育室”，内藏似乎有数百个较小生物体。所有其他'],
    'A16-393': [141.7, 601.8, 304, '小队在其他舰船上报告了类似的发现。打击巡洋舰指挥官在数据回收和样本'],
    'A16-418': [141.7, 601.8, 304, '采集后，做出了摧毁所有三艘舰船的命令决定。每支小队设置燃烧炸药并撤'],
    'A16-443': [141.7, 601.8, 304, '离舰船，同时打击巡洋舰向这些舰船齐射。希望打捞舰船的帝国海军分遣队'],
    'A16-468': [141.7, 601.8, 304, '勃然大怒，要求打击巡洋舰停火，甚至用武器锁定了它。提供给他们的关于'],
    'A16-493': [141.7, 491.8, 304, '船上情况的数据平息了叫喊，但并未平息其背后的愤怒。'],
    'A16-518': [169.8, 601.8, 304, '由于收集并传递了数据，随后发现的其他阿尔戈战斗群舰船被发现，并'],
    'A16-543': [141.7, 601.8, 304, '因该减少了伤亡。近年来，没有一艘舰船干净到足以打捞。他们突袭中收集'],
    'A16-568': [141.7, 601.8, 304, '的标本引起了死亡守望的注意，他们希望研究这些标本，以了解虫巢舰队达'],
    'A16-593': [141.7, 601.8, 304, '贡是如何适应的。因该，那些曾登上舰船的人被要求携带他们的样本，并代'],
    'A16-618': [141.7, 337.7, 304, '表他们的战团在死亡守望服役。'],
    'A17-63': [68.0, 100.2, 345, '效果'],
    'A17-199': [36.0, 72.1, 389, '战伤'],
    'A17-229': [64.0, 496.0, 304, '持续的维修和改装对所有星际战士都是必要的。然而，有些时候，盔甲'],
    'A17-254': [36.0, 496.0, 304, '和其他装备会损坏到无法修复。这些时候，战团会不情愿地被迫使用一些他'],
    'A17-279': [36.0, 134.0, 304, '们较旧的盔甲。'],
    'A17-304': [64.0, 496.1, 304, '在一次敌军猛烈攻击后，你的盔甲几乎被一阵敌军齐射摧毁。虽然你最'],
    'A17-329': [36.0, 496.1, 304, '终获胜，但被迫寻找你战团的铸炉之主并要求一套新的动力盔甲。铸炉之主'],
    'A17-354': [36.0, 496.1, 304, '与战团剩余动力盔甲储备的战魂沟通，你被配备了一套非常适合你特定长处'],
    'A17-379': [36.0, 92.0, 304, '的盔甲。'],
    'A17-437': [68.0, 100.2, 345, '效果'],
    'A18-63': [141.7, 214.0, 389, '重返守望'],
    'A18-93': [169.8, 601.8, 304, '被召入死亡守望行列，在星际战士的一生中皆是罕有之事；而被要求延'],
    'A18-118': [141.7, 601.8, 304, '长服役，超越初始任期，则更为罕见。然而，不言而喻，有些战斗兄弟在死'],
    'A18-143': [141.7, 596.8, 304, '亡守望中寻得了他们的“天职”，能异常出色地应对多种异形威胁，并在必要'],
    'A18-168': [141.7, 601.8, 304, '时将其战团的才能发挥至极致。该等老兵无论行至何处皆能赢得尊敬，且对'],
    'A18-193': [141.7, 295.7, 304, '异形威胁知识极为渊博。'],
    'A18-218': [169.8, 601.8, 304, '部分星际战士，例如报应之锤战团的阿加托尔兄弟士官，在被要求返回'],
    'A18-243': [141.7, 601.8, 304, '其战团一段时间后，复被征召重返死亡守望。这些老兵携带着对该星区当前'],
    'A18-268': [141.7, 601.8, 304, '威胁的实际经验回归守望，并与战斗兄弟们分享其先前受训所得。他们乃是'],
    'A18-293': [141.7, 589.7, 304, '母团与死亡守望之间的最佳纽带，代表着帝国对抗异形威胁能力的巅峰。'],
    'A18-318': [169.8, 601.8, 304, '鉴于虫巢舰队达贡当前构成的威胁，尤其是在发现通往卡利西斯星区的'],
    'A18-343': [141.7, 601.8, 304, '亚空间门之后，守望指挥官莫迪盖尔更频繁地请求那些曾服役过的人返回厄'],
    'A18-368': [141.7, 323.8, 304, '里奥克监视要塞的长夜守望。'],
    'A18-426': [173.8, 205.9, 345, '效果'],
    'A19-63': [36.0, 126.4, 389, '胜利的代价'],
    'A19-93': [64.0, 496.1, 304, '在履行星际战士职责的过程中，于战斗中频繁受伤在所难免。轻武器火'],
    'A19-118': [36.0, 496.0, 304, '力、破片及大口径武器均能造成伤害，即便是对战斗兄弟的超人体魄亦然。'],
    'A19-143': [36.0, 496.0, 304, '当星际战士负伤时，药剂师的职责便是处理伤势，令其兄弟恢复完整。阿斯'],
    'A19-168': [36.0, 496.1, 304, '塔特修会成员的恢复能力堪称强悍，骨骼能以惊人速度愈合，开放伤口亦可'],
    'A19-193': [36.0, 428.0, 304, '快速闭合。然而，他们无法再生在战斗中彻底丧失的躯体部分。'],
    'A19-218': [64.0, 496.1, 304, '当一位战斗兄弟失去肢体或某种官能时，便需由药剂师与技术军士为该'],
    'A19-243': [36.0, 496.1, 304, '寻得解决之道。对于伤势最重者，一位受敬重的星际战士唯一的选择便是被'],
    'A19-268': [36.0, 496.1, 304, '安置于无畏机甲的石棺内。而对于那些未受致命伤者，战团备有用于替换感'],
    'A19-293': [36.0, 496.1, 304, '官器官与肢体的机械义体。该类装置虽属标准配置，却足以让星际战士重返'],
    'A19-318': [36.0, 218.0, 304, '战场，与帝国之敌继续作战。'],
    'A19-376': [68.0, 100.2, 345, '效果'],
    'A19-484': [36.0, 201.6, 475, '第四节英勇功绩'],
    'A20-63': [141.7, 214.0, 389, '副指挥官'],
    'A20-93': [169.8, 601.8, 304, '战争之中，战士难免阵亡。当子弹横飞、刀剑出鞘时，领袖与普通士兵'],
    'A20-118': [141.7, 601.8, 304, '皆为目标。即使是超凡的星际战士亦不免于该，战争从不区分那些为战而生'],
    'A20-143': [141.7, 601.8, 304, '者与追随者。当领袖从队伍中被夺走，指挥链暂时中断，往往会造成混乱与'],
    'A20-168': [141.7, 601.8, 304, '犹豫的时刻。值该关头，战斗的胜负常在该一举，或成或败，皆系于使命。'],
    'A20-193': [141.7, 601.8, 304, '尽管帝国所有部队都时常操练，但没有什么能真正让士兵为目睹或听闻指挥'],
    'A20-218': [141.7, 449.8, 304, '官阵亡或身受致命生命值时那切肤之痛做好准备。'],
    'A20-243': [169.8, 601.8, 304, '在一次对关键任务整体成功至关重要的坚固阵地突击中，你的士官被袭'],
    'A20-268': [141.7, 601.8, 304, '来的重武器火力撕碎。在那个混乱时刻，你立即重整小队其余成员，并向阵'],
    'A20-293': [141.7, 601.8, 304, '地发起了猛攻。尽管战斗血腥而艰苦，但你和小队将敌人的炮口转向了其他'],
    'A20-318': [141.7, 601.8, 304, '阵地，为后续部队扫清了道路，使其得以巩固阵地并迈向胜利。因你在胜利'],
    'A20-343': [141.7, 463.7, 304, '中的贡献，你被晋升为士官，并赢得了战团的认可。'],
    'A20-401': [173.8, 205.9, 345, '效果'],
    'A21-63': [36.0, 108.2, 389, '防御天才'],
    'A21-93': [64.0, 496.1, 304, '所有星际战士都精通战争艺术。从武器训练到基本小队战术，再到营级'],
    'A21-118': [36.0, 496.0, 304, '及大规模冲突，每位战斗兄弟都被训练成战士、战术家和领袖。虽然许多人'],
    'A21-143': [36.0, 496.1, 304, '力求在应用阿斯塔特圣典时尽可能平衡，但有些人发现自己对其某一方面有'],
    'A21-168': [36.0, 496.1, 304, '特殊天赋。这一点甚至在原体身上也有所体现，例如罗格·多恩以其筑垒与'],
    'A21-193': [36.0, 469.9, 304, '破垒的知识而闻名，而察合台·可汗则以其广泛运用的袭扰战术著称。'],
    'A21-218': [64.0, 496.1, 304, '专精者能为特定任务目标带来更高层次的技能，并常被指派执行与其专'],
    'A21-243': [36.0, 496.1, 304, '精相符的先锋行动。你就是这样一名星际战士，精通基于小队的防御战术与'],
    'A21-268': [36.0, 496.1, 304, '方法。阿斯塔特圣典的防御措施已铭刻在你的脑海中，你能在战场上迅速实'],
    'A21-293': [36.0, 496.1, 304, '施。你还善于学习新的防御手段，并能学以致用。你的专精使你参与了战团'],
    'A21-318': [36.0, 386.0, 304, '中一些最艰苦的先锋与后卫行动，并总能助你赢得胜利。'],
    'A21-343': [64.0, 510.1, 304, '在耶利哥边区的死亡守望中，因击退敌军猛攻的英勇而闻名的战斗兄弟，'],
    'A21-368': [36.0, 490.3, 304, '其盔甲上常刻有数字“XV”。该标记旨在纪念米达尔十五勇士，他们为保'],
    'A21-393': [36.0, 386.0, 304, '护守望站免受一支混沌星际战士战帮的进攻而全部牺牲。'],
    'A21-451': [68.0, 100.2, 345, '效果'],
    'A22-63': [141.7, 232.1, 389, '打击队专家'],
    'A22-93': [169.8, 601.8, 304, '星际战士是死亡天使，精通全面的战争之道。星际战士战团以在帝国进'],
    'A22-118': [141.7, 601.8, 304, '攻矛头发动快速、有力的突击而闻名。许多星际战士战团特别擅长该类行动，'],
    'A22-143': [141.7, 379.8, 304, '包括圣血天使、白色疤痕等众多战团。'],
    'A22-168': [169.8, 601.8, 304, '作为精通基于小队的突击战术与方法的专家，你已掌握阿斯塔特圣典的'],
    'A22-193': [141.7, 601.8, 304, '进攻策略，并能于战场上迅速实施。无论你是通过正面强攻、登舰行动还是'],
    'A22-218': [141.7, 601.8, 304, '轨道空降与敌交战，你都有足够的知识确保你的战斗兄弟们取得胜利。你还'],
    'A22-243': [141.7, 601.8, 304, '擅长吸收新的攻击敌人的方法，并能学以致用。你的专精使你参与了战团近'],
    'A22-268': [141.7, 601.8, 304, '代史上一些最血腥的突击与登舰行动，你成功的记录赢得了许多指挥官的赞'],
    'A22-293': [141.7, 169.7, 304, '誉。'],
    'A22-351': [173.8, 205.9, 345, '效果'],
    'A23-63': [36.0, 108.2, 389, '近身搏杀'],
    'A23-93': [64.0, 496.1, 304, '据说星际战士“不知恐惧”，虽然这不完全准确，但他们尽管认识到威'],
    'A23-118': [36.0, 496.1, 304, '胁仍能果断行动的能力，堪称超凡。他们应召对抗威胁帝国的一切敌人，从'],
    'A23-143': [36.0, 496.1, 304, '不逃避职责，也不会让任务半途而废，除非所需的牺牲超出了所能获得的收'],
    'A23-168': [36.0, 496.1, 304, '益。一些最伟大的星际战士英雄都有与泰伦虫族怪物、可怖的恶魔实体或科'],
    'A23-193': [36.0, 496.0, 304, '技强敌进行个人搏杀的故事。这些壮举并非在毫无恐惧时完成，而是直面恐'],
    'A23-218': [36.0, 64.0, 304, '惧。'],
    'A23-243': [64.0, 496.1, 304, '在虫巢舰队达贡于耶利哥边区出现的早期，你战团的两个小队在一次泰'],
    'A23-268': [36.0, 496.0, 304, '伦虫族主攻防线后方执行侦察任务。你们所处的位置使你们得以突击控制着'],
    'A23-293': [36.0, 496.1, 304, '大部分部队的虫巢暴君。你们与它的护卫交战，你和你的战斗兄弟们与之奋'],
    'A23-318': [36.0, 496.1, 304, '战，伤亡惨重。直到你们小队最后两名成员击倒最后两只泰伦武士，通往虫'],
    'A23-343': [36.0, 190.0, 304, '巢暴君的道路才被打开。'],
    'A23-368': [64.0, 496.0, 304, '你是战场上那两支小队中唯一幸存的星际战士。虫巢暴君转身面对你，'],
    'A23-393': [36.0, 496.1, 304, '你战团的战吼响彻战场。意识到自己是扭转该战的最后希望，你抓起附近的'],
    'A23-418': [36.0, 496.1, 304, '一把链锯剑，向虫巢暴君猛扑过去。利齿与利爪刺穿了你的盔甲，而你则从'],
    'A23-443': [36.0, 496.0, 304, '这头野兽身上撕下大块几丁质甲壳。尽管它竭力抵抗，却无法阻止你的逼近，'],
    'A23-468': [36.0, 496.0, 304, '当它举起双爪欲刺穿你时，你将链锯剑向上刺入它的下颚，结束了它的生命。'],
    'A23-493': [36.0, 496.0, 304, '由该产生的灵能反冲使泰伦虫族部队在你们战斗兄弟们无情的火力下崩溃。'],
    'A23-518': [36.0, 442.0, 304, '你因伤势过重倒下，在药剂圣殿中醒来，得知胜利之日已然到来。'],
    'A23-576': [68.0, 100.2, 345, '效果'],
    'A24-63': [141.7, 214.0, 389, '绝不留情'],
    'A24-93': [169.8, 601.8, 304, '据说，欲求精进，必寻强者以砺己。对星际战士而言，这无疑是项重大'],
    'A24-118': [141.7, 601.7, 304, '挑战，因为除了自己的战斗兄弟，鲜有人能匹敌阿斯塔特修会的武艺。然而，'],
    'A24-143': [141.7, 601.8, 304, '与自家兄弟对练总有失真的成分，因该唯有在真正的战斗中，星际战士的潜'],
    'A24-168': [141.7, 253.7, 304, '能方能完全展现。'],
    'A24-193': [169.8, 601.8, 304, '在耶利哥边区，如同银河其他战区一样，存在着大量能与星际战士匹敌'],
    'A24-218': [141.7, 601.8, 304, '的敌人。泰伦虫族不屈信念的武士虫、钛族强大的战斗服及叛变军团，都拥'],
    'A24-243': [141.7, 601.8, 304, '有足以在一对一战斗中考验任何战斗兄弟的技巧与能力。然而，当小队遭遇'],
    'A24-268': [141.7, 601.8, 304, '小队，随之而来的混战往往是漫长血腥的较量，将各方参战者的技巧与耐力'],
    'A24-293': [141.7, 211.7, 304, '推向极限。'],
    'A24-351': [173.8, 205.9, 345, '效果'],
    'A24-434': [141.7, 307.3, 475, '第四节专精功绩'],
    'A25-63': [36.0, 126.4, 389, '战团守护者'],
    'A25-93': [64.0, 496.0, 304, '基因种子从战团传递给新兵是一项重大投资。基因种子是战团最珍贵的'],
    'A25-118': [36.0, 496.0, 304, '馈赠，并受到持续审查以确保其纯净无瑕。即使是从战场回收的基因种子，'],
    'A25-143': [36.0, 496.1, 304, '星际战士的药剂师也会进行多次检定，以确保它们仍然是可用于传递给下一'],
    'A25-168': [36.0, 496.0, 304, '代新兵的可存活基因种子。大多数药剂师通常只处理单一战团的基因种子，'],
    'A25-193': [36.0, 496.1, 304, '并能对大量基因种子进行检定。然而，那些成为死亡守望一员的药剂师，则'],
    'A25-218': [36.0, 470.0, 304, '必须不断开发新的检定方法，筛查在他们自己战团中不会发现的异常。'],
    'A25-243': [64.0, 491.6, 304, '死亡守望的规程规定，每次任务和/或接触异形种族或受混沌污染的生'],
    'A25-268': [36.0, 496.1, 304, '物后，药剂师必须取样并确定他的战斗兄弟是否适合继续执行任务。保护基'],
    'A25-293': [36.0, 470.0, 304, '因种子和确保任务成功皆是至高无上的职责，这两者有时会直接冲突。'],
    'A25-318': [64.0, 496.1, 304, '药剂师心甘情愿地承担这双重负担，因为基因种子的神圣性与存续至关'],
    'A25-343': [36.0, 496.1, 304, '重要。尽管处境艰难，他们已接受了战斗兄弟们对其持续检定的某种程度上'],
    'A25-368': [36.0, 496.0, 304, '的不悦。然而他们知道，当他们在战场上或手术台上需要医疗援助时，他们'],
    'A25-393': [36.0, 260.0, 304, '最希望见到为其操刀的，别无他人。'],
    'A25-476': [68.0, 100.2, 345, '效果'],
    'A26-63': [141.7, 214.0, 389, '精准驰援'],
    'A26-93': [169.8, 601.8, 304, '阿斯塔特修会被称为帝皇的右手，是向帝国之敌施以正义与惩戒之手。'],
    'A26-118': [141.7, 601.8, 304, '突击士是这一形象的缩影：手持剑与爆矢手枪自天而降，降下帝皇的怒火。'],
    'A26-143': [141.7, 505.8, 304, '利用阿斯塔特跳跃背包，突击士是最顶尖的快速反应部队。'],
    'A26-168': [169.8, 601.8, 304, '作为一名突击士，你已成为驾驶跳跃背包的专家，并懂得如何彰显你的'],
    'A26-193': [141.7, 601.8, 304, '存在。你已培养出利用出其不意的优势，突然出现在敌军部队侧翼，并提供'],
    'A26-218': [141.7, 601.8, 304, '一种“震慑”效果，常常能击溃你无法直接消灭的部队。在你看来，与敌人'],
    'A26-243': [141.7, 601.8, 304, '正面交锋是伸张帝皇正义最荣光的方式。虽然通常由一队突击士兄弟伴随，'],
    'A26-268': [141.7, 601.8, 304, '但你明白，在适当支援下，一名部署得当的单独行动者能有多么高效。当你'],
    'A26-293': [141.7, 601.8, 304, '的战团响应长夜守望的增援召唤时，你毫不犹豫地挺身而出，以维护战团的'],
    'A26-318': [141.7, 183.7, 304, '荣誉。'],
    'A26-401': [173.8, 205.9, 345, '效果'],
    'A27-63': [36.0, 108.2, 389, '精准点杀'],
    'A27-93': [64.0, 496.1, 304, '帝国使用的大多数重型武器并非以精准著称。重型爆矢枪、多管热熔和'],
    'A27-118': [36.0, 496.1, 304, '激光炮是大规模毁灭性武器，能够摧毁装甲阵地或扫倒整队士兵。然而，在'],
    'A27-143': [36.0, 510.1, 304, '歼灭者手中，大多数重型武器都能变成可精准切除特定异形威胁的“手术刀”。'],
    'A27-168': [64.0, 496.1, 304, '根据阿斯塔特圣典和帝国战术大全，重型武器操作员的攻击目标优先级'],
    'A27-193': [36.0, 496.0, 304, '应为：装甲载具、运输工具、阵地，及(如果能识别且不属前三类)敌方首领。'],
    'A27-218': [36.0, 496.1, 304, '毁灭者们践行该排序系统，快速定位目标并按圣典予以清除。经验丰富的毁'],
    'A27-243': [36.0, 484.0, 304, '灭者常能练就其选定武器的独到心得——一种寻找载具装甲最薄弱点并用'],
    'A27-268': [36.0, 496.1, 304, '单发摧毁的诀窍。虽然火焰喷射器射程过短且杀伤范围难以控制，但已知大'],
    'A27-293': [36.0, 274.0, 304, '多数其他重型武器都能以该方式使用。'],
    'A27-318': [64.0, 496.0, 304, '一些星际战士已发展出定位载具与装甲弱点的方法。无论是通过调整自'],
    'A27-343': [36.0, 496.1, 304, '身射击方式还是安抚机魂，他们都有能力利用敌方防护的固有缺陷，并以无'],
    'A27-368': [36.0, 496.0, 304, '情的精准度猎杀它们。鉴于阿基琉斯远征的停滞，这些天赋在包括死亡守望'],
    'A27-393': [36.0, 344.0, 304, '作战的更隐秘战线在内的每个前线都已成为必需。'],
    'A27-476': [68.0, 100.2, 345, '效果'],
    'A28-63': [141.7, 250.2, 389, '我们同为一体'],
    'A28-93': [169.8, 601.8, 304, '作为帝国公认的一些最强大的灵能者，星际战士智库在战团中占有独特'],
    'A28-118': [141.7, 601.8, 304, '地位。作为战士，他们体现了全副武装、手持剑与爆矢枪的成熟战斗兄弟与'],
    'A28-143': [141.7, 601.8, 304, '运用灵能致命力量造成毁灭性效果的战斗灵能者的双重能力。当不与敌人积'],
    'A28-168': [141.7, 601.8, 304, '极交战时，他们也是其战团长最受尊敬的顾问之一，常能从亚空间中窥探未'],
    'A28-193': [141.7, 601.8, 304, '来的信息。诸如瓦罗·提古里乌斯和墨菲斯顿等名字，代表了智库在战斗与'],
    'A28-218': [141.7, 309.7, 304, '相对和平时期能力的顶峰。'],
    'A28-243': [169.8, 601.8, 304, '在许多战团中，智库很少被召来领导小队或小型打击部队，因为相较于'],
    'A28-268': [141.7, 601.8, 304, '战团中其他领导者，他们人数稀少。智库非常适合辅助另一位领导者，提供'],
    'A28-293': [141.7, 601.8, 304, '建议并增强其指挥杀戮小队的才能。尽管他们完全有能力自行领导，但耶利'],
    'A28-318': [141.7, 601.8, 304, '哥边区的死亡守望发现，将这一资源更多地用作备用方案或副指挥官选项，'],
    'A28-343': [141.7, 323.8, 304, '在战场上能产生更好的效果。'],
    'A28-426': [173.8, 205.9, 345, '效果'],
    'A29-63': [36.0, 198.6, 389, '工善其事，必利其'],
    'A29-93': [64.0, 496.0, 304, '战术士是每个战团的骨干。他们构成了部队的主体，精通各种形式的战'],
    'A29-118': [36.0, 496.1, 304, '斗，确保在需要火力的地方，他们就在那里。传统上装备爆矢枪、手榴弹和'],
    'A29-143': [36.0, 428.0, 304, '战斗刀，这些战士坚守战线，确保专家们能专注于他们的目标。'],
    'A29-168': [64.0, 496.0, 304, '在大多数战团中，战术士为小队中的专家提供支援，而死亡守望的战术'],
    'A29-193': [36.0, 496.1, 304, '士则常被授予特殊装备以增强其多功能角色。死亡守望中的许多爆矢枪都配'],
    'A29-218': [36.0, 456.0, 304, '有火力选择器，配备针对特定威胁的弹药，有时还配有特殊瞄准镜。'],
    'A29-243': [64.0, 496.1, 304, '作为你战团中的一名战术士，你发现自己在特定武器或战争装备方面有'],
    'A29-268': [36.0, 106.0, 304, '特殊天赋。'],
    'A29-351': [68.0, 100.2, 345, '效果'],
    'A30-63': [141.7, 268.2, 389, '万机之神的召唤'],
    'A30-93': [169.8, 601.8, 304, '由于机械修会与阿斯塔特修会之间的古老协定，拥有技术天赋的星际战'],
    'A30-118': [141.7, 601.8, 304, '士被允许前往火星，在万机之神教派门下受训。这是一段漫长的旅程，经过'],
    'A30-143': [141.7, 533.8, 304, '多年训练返回战团后，技术军士在同伴眼中的形象已截然不同。'],
    'A30-168': [169.8, 601.8, 304, '在火星上，战斗兄弟学习如何与机魂协作，并与万机之神沟通。这种从'],
    'A30-193': [141.7, 601.8, 304, '战团战士到机械神教士的主要角色转变，使技术军士处于两个世界之间的奇'],
    'A30-218': [141.7, 601.8, 304, '特位置，并不真正属于其中任何一个。然而，技术军士是星际战士能够进行'],
    'A30-243': [141.7, 601.8, 304, '战争的唯一机制。没有他们的知识，战团将无法制造他们穿戴的动力盔甲、'],
    'A30-268': [141.7, 601.8, 304, '乘坐投入战斗的犀牛运兵车，或是发射的爆矢。没有技术军士的存在，一个'],
    'A30-293': [141.7, 281.8, 304, '战团将丧失作战能力。'],
    'A30-376': [173.8, 205.9, 345, '效果'],
    'A30-459': [141.7, 307.3, 475, '第五节个人功绩'],
    'A31-63': [36.0, 126.4, 389, '唯一幸存者'],
    'A31-93': [64.0, 496.1, 304, '星际战士极少接受失败。作为帝国的精英战士，阿斯塔特修会被训练在'],
    'A31-118': [36.0, 496.1, 304, '常人只看到失败之处发现选择。他们的战斗记录中充斥着数百次看似败局转'],
    'A31-143': [36.0, 162.0, 304, '为帝国胜利的故事。'],
    'A31-168': [64.0, 496.0, 304, '然而，在那些令人崩溃的时刻，即使是星际战士备受赞誉的力量也无法'],
    'A31-193': [36.0, 496.1, 304, '扭转战局，任何幸存者都将背负给战团带来耻辱的沉重负担。损失常因战斗'],
    'A31-218': [36.0, 496.1, 304, '兄弟的阵亡而加剧，在极其严峻的情况下，还会损失可存活的基因种子。该'],
    'A31-243': [36.0, 330.0, 304, '类事件被视为不可饶恕，必须尽可能予以纠正。'],
    'A31-301': [68.0, 100.2, 345, '效果'],
    'A32-63': [141.7, 250.2, 389, '基因种子异常'],
    'A32-93': [169.8, 601.8, 304, '自初创战团以来，星际战士一直是人类理想的闪亮典范。帝皇赐予他们'],
    'A32-118': [141.7, 601.8, 304, '的纯净基因种子馈赠，使他们得以因其惊人的美德而备受瞩目，并将人类提'],
    'A32-143': [141.7, 239.8, 304, '升至这一标准。'],
    'A32-168': [169.8, 601.8, 304, '在荷鲁斯叛乱之后过去的一万年里，一些战团的基因种子中开始出现微'],
    'A32-193': [141.7, 599.5, 304, '妙的变化。虽然有些变化是细微的(例如帝国之拳的贝彻尔腺体缺失)，而另'],
    'A32-218': [141.7, 599.5, 304, '一些则可能具有毁灭性(例如圣血天使的红色饥渴)，但大多数变化最初并非'],
    'A32-243': [141.7, 601.8, 304, '整个战团都会经历。大多数变化会逐渐渗入基因种子基质。尽管药剂师竭力'],
    'A32-268': [141.7, 577.0, 304, '保持种子的纯净，但在宿主间传递时保持其100%纯净是一场必败之战。'],
    'A32-293': [169.8, 601.8, 304, '在与变节者和异形势力进行特别残酷的交战后，战团药剂师会对参与的'],
    'A32-318': [141.7, 601.8, 304, '所有战斗兄弟进行常规筛查，以确保其基因种子持续可用。当发现突变或变'],
    'A32-343': [141.7, 601.8, 304, '异时，战团通常会为该星际战士提供机会，协助药剂圣殿研究如何逆转该过'],
    'A32-368': [141.7, 295.7, 304, '程，或至少阻止其进展。'],
    'A32-393': [169.8, 601.8, 304, '只要该星际战士留在其战团内，他的秘密就是安全的。但如果突变的消'],
    'A32-418': [141.7, 449.8, 304, '息在战团外为人所知，整个战团都可能受到审查。'],
    'A32-476': [173.8, 205.9, 345, '效果'],
    'A33-60': [36.0, 201.6, 475, '第六节卓越功绩'],
    'A33-95': [58.0, 496.1, 240, '“我们不似凡人以低微标准评判自身。对我们而言，面对强敌时无所畏惧、不退缩、不屈服'],
    'A33-120': [36.0, 496.0, 240, '仅是基本要求。胜利亦被视为吾等之权利；乃是踏足战场应得的奖赏。战斗兄弟欲在阿斯塔特修'],
    'A33-145': [36.0, 388.1, 240, '会内赢得卓越，必先超越指挥官与战团长之期许，使己身配得上帝皇。”'],
    'A33-170': [353.0, 496.1, 240, '——新星展示战团智库汉卡恩'],
    'A34-63': [141.7, 268.2, 389, '何为卓越功绩？'],
    'A34-268': [141.7, 268.2, 389, '卓越功绩与荣誉'],
    'A35-63': [36.0, 144.5, 389, '获得卓越功绩'],
    'A35-339': [44.6, 80.8, 389, '示例'],
    'A35-368': [72.6, 478.6, 304, '戴米安的角色帕拉里乌斯及其杀戮小队刚刚从全面泰伦虫族入侵的'],
    'A35-393': [44.6, 487.3, 304, '初现触须中拯救了阿瓦洛斯世界，为他们赢得了辉煌的胜利。鉴于其成就'],
    'A35-418': [44.6, 487.4, 304, '的规模，GM创建了“阿瓦洛斯英雄”卓越功绩(结合“战役英雄”和“名'],
    'A35-443': [44.6, 483.6, 304, '垂青史”卓越标志)。如果愿意，戴米安及其团队中的其他玩家可以购买'],
    'A35-468': [44.6, 450.7, 304, '该卓越功绩，以纪念他们学到的技能及其任务为他们带来的青睐。'],
    'A35-514': [44.6, 80.8, 389, '示例'],
    'A35-543': [72.6, 483.5, 304, '通过角色扮演和积累巨大荣光与名望，吉姆的角色西拉恩(黑暗天使'],
    'A35-568': [44.6, 483.7, 304, '战团的一名战斗兄弟)刚刚被引入死翼。作为这一成就——进入黑暗天使'],
    'A35-593': [44.6, 481.2, 304, '内部圈子的奖赏，GM允许他现在获取“死翼”卓越功绩(结合“秘密大'],
    'A35-618': [44.6, 343.7, 304, '师”、“战团之选”和“禁忌学识”卓越标志)。'],
    'A36-63': [141.7, 268.2, 389, '卓越功绩与天赋'],
    'A36-218': [141.7, 250.2, 389, '创建卓越功绩'],
    'A36-344': [150.4, 186.5, 389, '示例'],
    'A36-373': [204.1, 593.2, 304, '想为安德鲁的角色塔图斯创建一个卓越功绩，作为其在单挑中斩'],
    'A36-398': [150.4, 593.2, 304, '杀一名卑鄙的色孽大魔的奖赏。该卓越功绩必须至少包含一个卓越标志，'],
    'A36-423': [150.4, 547.7, 304, '最多可包含三个。他选择了“死亡天使”(1000XP)和“名垂青史”'],
    'A36-448': [150.4, 593.2, 304, '这两个卓越标志。将它们组合后，他创建了一个新的卓越功绩，他称之为'],
    'A36-473': [150.4, 543.6, 304, '“恶魔杀手”，成本为1500XP，安德鲁随后可以为其角色购买。'],
    'A37-63': [36.0, 126.4, 389, '圣物的创造'],
    'A37-364': [44.6, 80.8, 389, '示例'],
    'A37-393': [72.6, 487.4, 304, '艾德想为其角色创建一个已遗失的战团圣物。他设想这把战斧曾受帝'],
    'A37-418': [44.6, 487.4, 304, '皇祝福，后来在死亡守望成立时赠予了它。肖恩认为，根据这些概念，“神'],
    'A37-443': [44.6, 422.6, 304, '圣”、“精工”和“不稳定”这些特性会很合适。结果如下：'],
    'A37-468': [72.6, 156.6, 304, '帝皇之怒战斧'],
    'A37-493': [72.6, 487.3, 304, '一千多年前，帝国之拳将一件至高工艺的武器托付给死亡守望：帝皇'],
    'A37-518': [44.6, 487.3, 304, '之怒战斧。由镜面般光亮的精金锻造而成，这是一件拥有传奇血统的圣物，'],
    'A37-543': [44.6, 296.6, 304, '授予死亡守望军械库是一项重大的荣誉。'],
    'A37-568': [72.6, 487.3, 304, '帝皇之怒战斧是一把精工动力斧，具有圣化特性。对抗恶魔时，它能'],
    'A37-593': [44.6, 170.6, 304, '自动触发正义狂怒。'],
    'A37-618': [72.6, 240.6, 304, '特性：精工、圣化、不稳定'],
    'A38-63': [141.7, 214.0, 389, '卓越标志'],
    'A39-63': [68.0, 148.3, 345, '领导类标志'],
    'A39-176': [64.0, 120.1, 304, '领导光环'],
    'A39-202': [64.0, 496.1, 304, '通过训练或天赋使然，一些战斗兄弟培养出了领导他人的诀窍。他们身'],
    'A39-227': [36.0, 496.1, 304, '边之人能感受到其强大个人魅力的感召，其话语中的权威能激励他人不计代'],
    'A39-252': [36.0, 120.0, 304, '价履行职责。'],
    'A40-65': [169.8, 226.0, 304, '战团之选'],
    'A40-91': [169.8, 601.8, 304, '在星际战士战团中，有些人将脱颖而出，晋身权位，即使在战团长严苛'],
    'A40-116': [141.7, 601.8, 304, '的标准与残酷的期望之下依然熠熠生辉。这些晋升高位的战斗兄弟获得的不'],
    'A40-141': [141.7, 601.8, 304, '仅仅是军事指挥权或地位，其同袍(即使是来自不同战团者)也会以不同眼光'],
    'A40-166': [141.7, 379.7, 304, '看待他们，并在领导事务上给予尊重。'],
    'A40-393': [169.8, 226.0, 304, '无尽恩宠'],
    'A40-419': [169.8, 601.8, 304, '有无数世界对阿斯塔特修会欠下巨债，无数民众与组织若非其干预将不'],
    'A40-444': [141.7, 601.8, 304, '复存在。然而，有时这种债务会被公开承认并正式确立，例如当帝国卫队军'],
    'A40-469': [141.7, 601.8, 304, '团因阿斯塔特修会的行动免于覆灭，或是行星总督被从必死之境解救之时。'],
    'A40-494': [141.7, 505.8, 304, '该后，战斗兄弟总能依赖这种纽带及其所代表的未偿之债。'],
    'A41-65': [64.0, 120.1, 304, '名垂青史'],
    'A41-91': [64.0, 496.1, 304, '所有战斗兄弟都希望其事迹能在死后流传，在其化为尘土后被战团长久'],
    'A41-116': [36.0, 496.0, 304, '传颂。鲜有人能达至该等个人荣光，而能于在世时窥其一丝光辉者更是凤毛'],
    'A41-141': [36.0, 496.1, 304, '麟角。然而，偶尔会有战斗兄弟的事迹接近该等纪念水平，使其脱颖而出成'],
    'A41-166': [36.0, 470.0, 304, '为阿斯塔特修会的英雄，仅凭其存在就能令敌人迟疑，赐予盟友勇气。'],
    'A41-318': [64.0, 120.1, 304, '同济之首'],
    'A41-344': [64.0, 510.1, 304, '死亡守望内部的等级体系与其他战团不同，在衡量战斗兄弟与其同侪时，'],
    'A41-369': [36.0, 496.1, 304, '个人杀戮小队的荣光与地位至关重要。然而，有时通过伟大的事迹和战斗中'],
    'A41-394': [36.0, 496.1, 304, '无与伦比的表现，战斗兄弟会在指挥官眼中为其杀戮小队赢得名声，并在死'],
    'A41-419': [36.0, 218.0, 304, '亡守望序列中获得特殊地位。'],
    'A42-65': [169.8, 226.0, 304, '至高权威'],
    'A42-91': [169.8, 601.8, 304, '死亡守望与审判庭密不可分，在帝国内有着共同目标。有时，战斗兄弟'],
    'A42-116': [141.7, 601.8, 304, '会与一名审判官长期紧密合作，并与审判庭建立特殊关系，必要时可调用该'],
    'A42-141': [141.7, 183.7, 304, '关系。'],
    'A42-343': [169.8, 226.0, 304, '领域之主'],
    'A42-369': [169.8, 601.8, 304, '星际战士不以国王或行星总督的方式统治世界或人民，如果其战团势力'],
    'A42-394': [141.7, 601.8, 304, '未及，他们也不会监管这些地方。然而，有时，战斗兄弟若拯救了一个世界'],
    'A42-419': [141.7, 547.7, 304, '或帮助了某个族群，会获得荣誉头衔，赋予他独特的权利和特权。'],
    'A43-65': [64.0, 120.1, 304, '显赫血统'],
    'A43-91': [64.0, 496.1, 304, '大多数战斗兄弟可通过其基因种子，将其血统追溯到其战团及其基因原'],
    'A43-116': [36.0, 496.0, 304, '体创建的数个世纪之前。然而，对某些人而言，这种联系变得更为个人化，'],
    'A43-141': [36.0, 496.1, 304, '他们承载着本战团已逝伟大英雄（如今已成传奇）的基因种子。对这些战斗兄'],
    'A43-166': [36.0, 496.1, 304, '弟而言，人们期望其成就伟大，他们被视为天生的领导者，是阿斯塔特修会'],
    'A43-191': [36.0, 162.0, 304, '纯净与荣光的象征。'],
    'A43-343': [64.0, 120.1, 304, '举世闻名'],
    'A43-369': [64.0, 496.0, 304, '有时，战斗兄弟会完成一项如该伟大的功绩，以至于在他所处的时代即'],
    'A43-394': [36.0, 496.0, 304, '成为传奇，跨越帝国疆域，传至数光年之外的人们耳中。考虑到银河的广袤，'],
    'A43-419': [36.0, 484.1, 304, '及在无尽战争与冲突中被铭记所需的非凡程度，该等功绩必须确实伟大。'],
    'A44-63': [173.8, 254.0, 345, '战斗类标志'],
    'A44-201': [169.8, 226.0, 304, '死亡天使'],
    'A44-227': [169.8, 601.8, 304, '每一代星际战士中，仅有少数几次能涌现出真正强大的冠军。受帝皇祝'],
    'A44-252': [141.7, 601.8, 304, '福的该类战士，体现了星际战士的传奇，并携带着其基因原体的影子守护着'],
    'A44-277': [141.7, 601.8, 304, '他们的伟大。拥有该卓越标志的战斗兄弟，即使是按照阿斯塔特修会那不可'],
    'A44-302': [141.7, 575.8, 304, '思议的高标准衡量，也是真正的杀戮机器，是所有遭遇者的死亡化身。'],
    'A45-65': [64.0, 120.1, 304, '血脉兄弟'],
    'A45-91': [64.0, 484.0, 304, '所有战斗兄弟都因血脉传承及他们必须共同面对的危险而共享一种特'],
    'A45-116': [36.0, 496.1, 304, '殊纽带。然而，有时这种纽带会更深，杀戮小队内或同战团的战斗兄弟会彼'],
    'A45-141': [36.0, 496.1, 304, '该建立牢不可破的联盟，即使在最极端的情况下也能维系。拥有该卓越标志'],
    'A45-166': [36.0, 496.1, 304, '的战斗兄弟在小队模式下领导同袍星际战士时会发现更加得心应手，能凭本'],
    'A45-191': [36.0, 330.0, 304, '能指挥他们组成战术队形并引导他们攻击敌人。'],
    'A46-65': [169.8, 226.0, 304, '战役英雄'],
    'A46-91': [169.8, 601.8, 304, '阿斯塔特修会奋战在所有战线，对抗所有敌人，在无尽的战争中捍卫帝'],
    'A46-116': [141.7, 601.8, 304, '国免受其敌侵害。在死亡守望服役期间，战斗兄弟将面对无数的对手，踏足'],
    'A46-141': [141.7, 601.8, 304, '无数的世界。有时，在这些众多艰苦卓绝的战役中，战斗兄弟会因对抗特定'],
    'A46-166': [141.7, 547.7, 304, '敌人或在特定战场上表现出色，获得对其危险与陷阱的持久熟悉。'],
    'A47-65': [64.0, 148.3, 304, '死亡世界老兵'],
    'A47-91': [64.0, 496.1, 304, '星际战士接受过应对各种行星环境和战场条件的训练，包括帝国已知的'],
    'A47-116': [36.0, 496.1, 304, '一些最不适宜居住之地。事实上，许多阿斯塔特修会的候选者正是来自该类'],
    'A47-141': [36.0, 496.1, 304, '地狱般的死亡世界，甚至在加入帝皇最精锐部队之前就为生存而战。有些战'],
    'A47-166': [36.0, 496.0, 304, '斗兄弟在漫长的战役中习得这些生存技能，变得如同与环境和当地的掠食者'],
    'A47-191': [36.0, 106.0, 304, '融为一体。'],
    'A48-65': [169.8, 226.0, 304, '宿敌克星'],
    'A48-91': [169.8, 601.8, 304, '战斗兄弟精通各种杀戮方式，并学习如何放倒即使是最强大的敌人。然'],
    'A48-116': [141.7, 601.8, 304, '而，反复接触某些敌人能磨练星际战士的技能，他学会如何——通过一发怡'],
    'A48-141': [141.7, 561.8, 304, '到好处的爆矢或动力剑的凶狠下劈——尽可能迅速地杀死该类敌人。'],
    'A49-65': [64.0, 120.1, 304, '武器大师'],
    'A49-91': [64.0, 496.1, 304, '爆矢枪在星际战士的训练和生活中扮演着神圣的角色，仅次于其动力盔'],
    'A49-116': [36.0, 496.1, 304, '甲，是他所携带的最重要的装备，对他而言，与对兄弟的忠诚和对帝皇的信'],
    'A49-141': [36.0, 493.3, 304, '仰同等重要。“武器大师”已在使用爆矢枪及许多其他常见阿斯塔特武器方面'],
    'A49-166': [36.0, 496.0, 304, '达到了传奇技艺；能够将它们发挥到极限，并以普通士兵无法想象的方式挖'],
    'A49-191': [36.0, 134.0, 304, '掘其杀戮潜能。'],
    'A50-65': [169.8, 226.0, 304, '刀锋大师'],
    'A50-91': [169.8, 615.8, 304, '星际战士是天生的战士，在远程和近战等各种形式的战斗中均出类拔萃，'],
    'A50-116': [141.7, 601.8, 304, '但即使在他们的精英行列中，也有人的能力令人叹为观止，近乎超凡。“剑术'],
    'A50-141': [141.7, 601.8, 304, '大师”便是如该之人，他们通过无数近战功绩为自己赢得了巨大的声望。他们'],
    'A50-166': [141.7, 435.7, 304, '能以刀、斧或钝器施展出少有人敢企及的技艺。'],
    'A50-418': [169.8, 226.0, 304, '无匹战士'],
    'A50-444': [169.8, 601.8, 304, '星际战士在帝国众多最强大的武器上不懈训练，成为爆矢枪、动力剑和'],
    'A50-469': [141.7, 601.8, 304, '动力盔甲等方面的大师，仅举几例。他们能命中目标或击中远处目标的能力'],
    'A50-494': [141.7, 601.8, 304, '源于这些年的训练和战场经验，而对某些战斗兄弟而言，发射爆矢枪或挥舞'],
    'A50-519': [141.7, 309.7, 304, '链锯剑变得如呼吸般自然。'],
    'A51-65': [64.0, 120.1, 304, '化弱为强'],
    'A51-374': [68.0, 148.3, 345, '意志类标志'],
    'A51-512': [64.0, 120.1, 304, '禁忌学识'],
    'A51-538': [64.0, 496.1, 304, '战斗兄弟远不止是战士，那些在帝国无尽的征服战争中长期幸存者，会'],
    'A51-563': [36.0, 496.1, 304, '研究敌人的方式与过去的秘密，以增强其战斗能力。战团中亦有人肩负着学'],
    'A51-588': [36.0, 496.0, 304, '习学识：禁忌和秘密的负担，以便阿斯塔特修会永不遗忘潜伏在群星间的真'],
    'A51-613': [36.0, 496.1, 304, '正危险。赢得了学习该类知识权利的战斗兄弟，将其理解扩展到帝国绝大多'],
    'A51-638': [36.0, 510.1, 304, '数权威机构安全接受的范围之外，并在需要重大之时将其用于改善同袍处境。'],
    'A52-65': [169.8, 226.0, 304, '智计之颚'],
    'A52-91': [169.8, 601.8, 304, '成为一名优秀战士的部分要义在于比敌人更聪明，寻找击败他们的新方'],
    'A52-116': [141.7, 601.8, 304, '法，并对其弱点有新的理解。尤其机敏的星际战士能轻易将心思转向该类任'],
    'A52-141': [141.7, 601.8, 304, '务，并运用其智慧解决其蛮力无法克服的问题。该战斗兄弟培养了在战场上'],
    'A52-166': [141.7, 601.8, 304, '横向思考的诀窍，这通常通过巧妙的计划或精心协调的攻击证明了自己，因'],
    'A52-191': [141.7, 477.7, 304, '该他能将智力应用于通常仅由肌肉和反射支配的任务。'],
    'A52-368': [169.8, 226.0, 304, '秘密大师'],
    'A52-394': [169.8, 601.8, 304, '帝国充满了秘密阴谋与隐秘知识，层层谎言与虚假之下隐匿着迷雾笼罩'],
    'A52-419': [141.7, 601.8, 304, '的真相。阿斯塔特修会的各战团在这方面与帝国其他地方并无不同，他们将'],
    'A52-444': [141.7, 601.8, 304, '秘密深藏于心——对外界隐藏，甚至常常对自己战团的战士也守口如瓶。作'],
    'A52-469': [141.7, 601.8, 304, '为尊重与荣誉的象征，战斗兄弟已被引入其战团内部的信任核心圈子，并被'],
    'A52-494': [141.7, 505.7, 304, '赋予了某些古老知识或仅少数人选知晓的禁忌秘密的负担。'],
    'A53-65': [64.0, 120.1, 304, '心智升华'],
    'A53-91': [64.0, 496.0, 304, '星际战士不仅不断训练其身体和战争技艺，也磨砺其心智与智力。然而，'],
    'A53-116': [36.0, 496.1, 304, '对某些战斗兄弟而言，这种心智训练更进一步，提升了他们的思维，扩展了'],
    'A53-141': [36.0, 496.1, 304, '他们对其宇宙乃至现实本质的把握。智库们尤其不断寻求该类升华；但已知'],
    'A53-166': [36.0, 496.0, 304, '所有专精的阿斯塔特战士都可能如该磨砺其感知。该战斗兄弟对其周围环境'],
    'A53-191': [36.0, 442.0, 304, '及万物互动获得了增强的理解，使其能考虑无数的视角和可能性。'],
    'A53-343': [64.0, 148.3, 304, '理性与意志力'],
    'A53-369': [64.0, 496.1, 304, '决心与意志是成为一名优秀士兵的一部分，忍受不可忍受之物的能力将'],
    'A53-394': [36.0, 496.1, 304, '战斗兄弟与几乎其所有敌人区分开来。获得该卓越标志者已证明其能受到巨'],
    'A53-419': [36.0, 414.0, 304, '大的精神磨难，即使在绝望与无助弥漫四周时仍能坚持前进。'],
    'A54-65': [169.8, 226.0, 304, '他人之秘'],
    'A54-91': [169.8, 601.8, 304, '在执行众多任务和关于深入敌区行动期间，战斗兄弟有时可能会接触到'],
    'A54-116': [141.7, 601.8, 304, '潜在的秘密，无论是其敌人还是其盟友。这一条强大的信息若运用得当，其'],
    'A54-141': [141.7, 589.7, 304, '致命性不亚于任何武器，并能改变获悉该秘密的战斗兄弟的视角和地位。'],
    'A54-443': [169.8, 226.0, 304, '战术经验'],
    'A54-469': [169.8, 589.8, 304, '虽然死亡守望内部的大多数战斗兄弟仅作为杀戮小队的一部分体验战'],
    'A54-494': [141.7, 601.8, 304, '斗，但有时需要更大型的作战战术知识。那些在这些领域出类拔萃者获得了'],
    'A54-519': [141.7, 601.8, 304, '更丰富的经验，并形成了对战争浪潮及军队如何在战场上调动和战斗的直觉'],
    'A54-544': [141.7, 601.8, 304, '理解。该战斗兄弟已证明自己不仅是一位能干的指挥官，而且对指挥和控制'],
    'A54-569': [141.7, 435.7, 304, '战斗队形及运用合成兵种战术有着本能的把握。'],
    'A55-65': [64.0, 120.1, 304, '坚不可摧'],
    'A55-91': [64.0, 496.0, 304, '恐惧在很大程度上对阿斯塔特修会而言是一种陌生的情感，是低等种族'],
    'A55-116': [36.0, 496.0, 304, '的弱点，必须用他们所谓的勇气和决心来掩盖。对星际战士而言，唯有职责，'],
    'A55-141': [36.0, 496.1, 304, '战斗的危险或战场的恐怖不过是试图对抗其炽热光芒的阴影。然而，银河中'],
    'A55-166': [36.0, 496.0, 304, '的某些恐怖存在，甚至有能力扭曲阿斯塔特修会的心智，其受诅咒的亚空间'],
    'A55-191': [36.0, 496.0, 304, '造物形态撕裂现实，冲击着所有凡间生物的理智。面对这些令人疯狂的敌人，'],
    'A55-216': [36.0, 442.0, 304, '战斗兄弟有时能摆脱甚至这些非自然的恐惧，变得真正坚不可摧。'],
    'A55-343': [64.0, 106.1, 304, '洞察者'],
    'A55-369': [64.0, 496.1, 304, '训练有素的战斗兄弟总能感知周围环境，不错过任何可能在战斗中带来'],
    'A55-394': [36.0, 496.1, 304, '优势或预示即将来临危险的迹象。然而，有些人天赋异禀，他们处理和理解'],
    'A55-419': [36.0, 496.0, 304, '周围环境的能力确实惊人。这不仅仅是简单的感官(如太空野狼所拥有的增强'],
    'A55-444': [36.0, 496.1, 304, '视觉和嗅觉)，该卓越标志反映了战斗兄弟不仅能感知危险，还能迅速解读并'],
    'A55-469': [36.0, 218.0, 304, '理解其含义，领先于周围之人'],
    'A56-63': [141.7, 286.3, 389, '创造新的卓越标志'],
    'A56-318': [141.7, 250.2, 389, '卓越功绩示例'],
    'A57-63': [68.0, 132.2, 345, '虫战老兵'],
    'A57-432': [68.0, 132.2, 345, '圣血卫队'],
    'A58-63': [173.8, 238.0, 345, '帝皇冠军'],
    'A58-332': [173.8, 205.9, 345, '死翼'],
    'A59-63': [68.0, 132.2, 345, '风暴之'],
    'A60-63': [141.7, 214.0, 389, '多线作战'],
    'A62-60': [141.7, 307.3, 475, '第七节高级专精'],
    'A62-95': [163.8, 601.8, 240, '“在死亡守望内部，每位战斗兄弟都有神圣的职责和独特的角色要扮演；唯有当这些角色融'],
    'A62-120': [141.7, 427.8, 240, '合为一部意志统一的战斗机器时，我们的职责方告完成。”'],
    'A62-145': [403.8, 601.8, 240, '——埃里奥克守望要塞，守望连长霍迪安'],
    'A63-63': [36.0, 144.4, 389, '使用高级专精'],
    'A63-293': [36.0, 162.5, 389, '重复技能与天赋'],
    'A63-473': [36.0, 144.5, 389, '高级特殊能力'],
    'A64-60': [141.7, 351.5, 475, '第八节死亡守望黑盾'],
    'A64-95': [163.8, 471.7, 240, '“背弃誓言者，祸哉，看那，在其亵渎之举中，他受三重诅咒：'],
    'A64-120': [163.8, 372.8, 240, '其一，其兄弟将唾弃他，不再容忍其存在。'],
    'A64-145': [163.8, 416.8, 240, '其二，基因原体之祝福拒其于外，其战团将不认他。'],
    'A64-170': [163.8, 416.8, 240, '其三，不朽神皇将背其面，他将永为不可宽恕者。”'],
    'A64-195': [398.2, 597.8, 240, '——摘自【门修斯之谴责】，M36(经删节'],
    'A68-63': [141.7, 214.0, 389, '先决条件'],
    'A68-118': [141.7, 340.4, 389, '成本：免费黑盾专属升级'],
    'A69-63': [36.0, 144.5, 389, '黑盾特殊能力'],
    'A69-101': [68.0, 132.2, 345, '无名战士'],
    'A69-408': [44.6, 80.8, 389, '示例'],
    'A69-437': [72.6, 487.3, 304, '麦克正在创建艾多西安兄弟，一名黑盾星际战士。麦克选择了神圣复'],
    'A69-462': [44.6, 479.3, 304, '仇攻击模式(通常仅限黑色圣堂战团的星际战士)和群狼战术防御姿态(通'],
    'A69-487': [44.6, 483.6, 304, '常仅限太空野狼战团的星际战士)。麦克随后必须为这些能力想出一个合'],
    'A69-512': [44.6, 394.7, 304, '适的新名字和描述，尽管它们在游戏中的功能完全相同。'],
    'A69-545': [68.0, 132.2, 345, '救赎对价'],
    'A70-65': [169.8, 226.0, 304, '鲁莽强袭'],
    'A70-143': [169.8, 254.2, 304, '唯死职责方尽'],
    'A70-221': [169.8, 226.0, 304, '无知之力'],
    'A70-297': [141.7, 214.0, 389, '成为黑盾'],
    'A71-63': [68.0, 180.5, 345, '无名战士的战团'],
    'A72-60': [141.7, 351.5, 475, '第九节死亡守望冠军'],
    'A72-95': [163.8, 394.7, 240, '“赞美帝皇的选民，祂的冠军在需要之时降临。'],
    'A72-120': [163.8, 350.8, 240, '细察其降临的征兆，赐予他一切所求。'],
    'A72-145': [163.8, 328.8, 240, '紧随其踵，步入战场，杀戮伊始。'],
    'A72-170': [163.8, 438.8, 240, '当其使命完成，哀悼其逝，并以正义怒火为其陨落复仇。'],
    'A72-195': [163.8, 427.8, 240, '因他是我们的晨星，是黑暗中新黎明的第一缕微光。”'],
    'A72-220': [447.8, 601.8, 240, '——摘自【纪元伪经】第十八节'],
    'A74-288': [141.7, 214.0, 389, '先决条件'],
    'A74-368': [141.7, 394.7, 389, '死亡守望冠军标准配发武器装备'],
    'A74-427': [141.7, 250.2, 389, '冠军特殊能力'],
    'A74-465': [173.8, 238.0, 345, '异形灾星'],
    'A74-500': [169.8, 601.8, 304, '死亡守望冠军擅长杀戮异形，是运用精准打击与粉碎打击在近战中消灭'],
    'A74-525': [141.7, 601.8, 304, '它们的大师。由于这种可怕的军事造诣，冠军有能力通过一次精确打击直接'],
    'A74-550': [141.7, 211.7, 304, '杀死异形。'],
    'A75-63': [68.0, 228.6, 345, '威吓新特殊应用：分心'],
    'A75-99': [64.0, 496.1, 304, '死亡守望冠军擅长在战斗中激怒敌人，引诱其进行鲁莽攻击，可以尝试'],
    'A75-124': [36.0, 246.0, 304, '分心任何能看到并听到他的敌人。'],
    'A76-63': [141.7, 322.4, 389, '死亡守望冠军专属升级'],
    'A77-60': [36.0, 245.8, 475, '第十节死亡守望牧师'],
    'A77-95': [58.0, 267.0, 240, '“光耀逝者；以自豪之心念诵其往生祷文。'],
    'A77-120': [58.0, 145.9, 240, '敬重亡者之战具。'],
    'A77-145': [58.0, 211.9, 240, '以洪亮清晰之声赞扬生者之勇。'],
    'A77-170': [58.0, 322.0, 240, '最重要者，光耀帝皇与基因原体，因其赐予吾等胜利。'],
    'A77-195': [58.0, 377.0, 240, '吾誓于战后履行该责，纵然疲惫不堪、伤痕累累，亦必心怀敬畏。'],
    'A77-220': [58.0, 212.0, 240, '该乃吾之重负，亦吾之慰藉。”'],
    'A77-245': [265.1, 496.1, 240, '——法洛十字大屠杀时的死亡守望牧师安提乌斯'],
    'A81-63': [36.0, 108.2, 389, '先决条件'],
    'A81-168': [36.0, 289.0, 389, '死亡守望牧师标准配发武器装备'],
    'A81-250': [36.0, 216.7, 389, '死亡守望牧师特殊能力'],
    'A81-288': [68.0, 132.2, 345, '恐惧气场'],
    'A81-324': [64.0, 496.1, 304, '牧师是战场上令人生畏的景象，其骷髅面盔宣告着他们的阶级，并在敌'],
    'A81-349': [36.0, 496.0, 304, '人心中灌输恐惧。在许多方面，牧师代表了战团的核心与灵魂，并随身携带'],
    'A81-374': [36.0, 496.0, 304, '着阿斯塔特修会不屈的意志，以便他能增强其战斗兄弟的决心，同时瓦解敌'],
    'A81-399': [36.0, 106.0, 304, '人的士气。'],
    'A81-499': [36.0, 180.6, 389, '新誓言：战斗颂文'],
    'A81-529': [64.0, 496.1, 304, '牧师是荣誉的化身，当战争召唤时，他对帝国之敌的正义怒火激励着他'],
    'A81-554': [36.0, 120.0, 304, '的战斗兄弟。'],
    'A81-655': [36.0, 180.6, 389, '新天赋：职责圣像'],
    'A81-684': [64.0, 496.0, 304, '牧师是战团的精神导师，同时也是其士气的负责者。虽然他们不像国教'],
    'A81-709': [36.0, 496.0, 304, '的芸芸众生那样崇拜帝皇，但他们是阿斯塔特修会最接近信仰者的人物——'],
    'A81-734': [36.0, 496.1, 304, '尽管他们的焦点更多在于战团的精神，而非帝国信条。职责圣像允许牧师利'],
    'A82-63': [141.7, 601.8, 304, '用这种战斗精神来提升周围战斗兄弟的意志，激励他们走向胜利，并提醒他'],
    'A82-88': [141.7, 351.7, 304, '们在保卫人类帝国中的神圣地位。'],
    'A82-171': [173.8, 238.0, 345, '意志刚毅'],
    'A82-240': [173.8, 238.0, 345, '恐惧突击'],
    'A82-359': [173.8, 238.0, 345, '极度偏见'],
    'A83-63': [36.0, 216.6, 389, '死亡守望牧师专属升级'],
    'A84-63': [141.7, 232.1, 389, '银辉圣殿'],
    'A84-201': [173.8, 238.0, 345, '霍村旌旗'],
    'A84-320': [173.8, 238.0, 345, '破碎肩甲'],
    'A84-439': [173.8, 238.0, 345, '闪电核心'],
    'A85-60': [36.0, 312.0, 475, '第十一节死亡守望无畏机甲'],
    'A85-95': [58.0, 223.0, 240, '“蒙福者，将被赐予铁壁与钢肢。'],
    'A85-120': [58.0, 277.9, 240, '铭记其来与往；仅在必要时呼唤其神圣之力。'],
    'A85-145': [58.0, 234.0, 240, '尊崇祖先之智慧，赞美机械之战怒。'],
    'A85-170': [58.0, 278.0, 240, '以悲伤铭记其半生之逝，因彼类将不复现。”'],
    'A85-195': [353.0, 496.0, 240, '——摘自【军备之书】第九节'],
    'A88-438': [141.7, 214.0, 389, '先决条件'],
    'A89-63': [36.0, 252.8, 389, '死亡守望无畏机甲专属升级'],
    'A90-63': [141.7, 250.2, 389, '成为无畏机甲'],
    'A90-401': [173.8, 270.1, 345, '抛弃你的凡躯'],
    'A91-63': [68.0, 212.6, 345, '无畏机甲装甲与武器'],
    'A91-349': [36.0, 180.6, 389, '新特质：岁月之重'],
    'A91-379': [64.0, 496.0, 304, '无畏机甲既是，又不再是他们曾经的战斗兄弟。成为无畏机甲的过程，'],
    'A91-404': [36.0, 493.8, 304, '加上长时间的不活动期(当无畏机甲在战斗之间处于休眠状态时)，削弱了角'],
    'A91-429': [36.0, 330.0, 304, '色的心智，磨灭了记忆，并混淆了事实与时间。'],
    'A92-63': [141.7, 286.3, 389, '新特质：战争引擎'],
    'A92-526': [173.8, 404.9, 345, '表2-6：无畏机甲可用的通用升级'],
    'A93-63': [36.0, 234.7, 389, '无畏机甲可用的通用天赋'],
    'A94-63': [141.7, 250.2, 389, '扮演无畏机甲'],
    'A95-60': [36.0, 289.9, 475, '第十二节死亡守望典籍官'],
    'A95-95': [58.0, 496.1, 240, '“我曾凝望伊能恩的冰封平原，目睹古老文明的幽魂复苏，展示其昔日景象：他们的战争机'],
    'A95-120': [36.0, 496.1, 240, '器，他们的行军阵列，他们锯齿嶙峋的丑陋城市。如今，这一切皆成沙尘，早在帝皇之光降临那'],
    'A95-145': [36.0, 410.0, 240, '片蒙昧之地前便已陨落。然，纵是尘埃，亦曾为山。它们绝不可再度崛起。”'],
    'A95-170': [254.0, 496.0, 240, '——白色疤痕战团，死亡守望典籍官，佐山·火手'],
    'A98-263': [141.7, 322.4, 389, '典籍官德玛鲁斯之警言'],
    'A99-63': [36.0, 108.2, 389, '先决条件'],
    'A99-143': [36.0, 234.7, 389, '典籍官标准配发武器装备'],
    'A99-202': [36.0, 271.0, 389, '典籍官特殊能力：异形心理学'],
    'A99-231': [64.0, 496.0, 304, '死亡守望的智库擅长反制和对抗异形灵能者与外星巫师，颠覆其力量，'],
    'A99-256': [36.0, 496.1, 304, '并以一念之间击溃其意志。当一名战斗兄弟晋升至典籍官阶级时，他已成长'],
    'A99-281': [36.0, 496.1, 304, '为灵能战争的真正大师，并熟谙异形心智的优势与弱点，及如何最好地利用'],
    'A99-306': [36.0, 496.0, 304, '它们。该能力使战斗兄弟在使用灵能对抗异形敌人时，无论是受诅咒的灵族、'],
    'A99-331': [36.0, 302.0, 304, '嗜血的兽人还是可憎的钛族，都占得先机。'],
    'A100-63': [141.7, 232.1, 389, '新灵能能力'],
    'A100-151': [173.8, 238.0, 345, '异形心智'],
    'A100-187': [169.8, 615.8, 304, '通过解读附近异形的情绪和表层思想，智库能预见其行动并洞察其意图。'],
    'A101-63': [68.0, 132.2, 345, '兄弟盟约'],
    'A101-99': [64.0, 496.0, 304, '然而典籍官将心智聚焦于自身与杀戮小队中战友兄弟之间的联系，以胜'],
    'A101-124': [36.0, 496.0, 304, '利景象和共同经历的险境激励他们，也可在会议中或影响其他阿斯塔特修会'],
    'A101-149': [36.0, 316.0, 304, '战团时，以该灵能微妙地支持其论点的分量。'],
    'A102-63': [141.7, 340.4, 389, '死亡守望典籍官专属升级'],
    'A103-60': [36.0, 312.0, 475, '第十三节死亡守望铸炉之主'],
    'A103-95': [58.0, 496.0, 240, '“以该物作为你工作时的祝福。她难道不美吗？她已被净化了污染，重新打磨，以比侍奉其'],
    'A103-120': [36.0, 496.0, 240, '旧主时更好地为阿斯塔特修会效力。现在带上她，并铭记我们最神圣的誓言：勿容异形苟活。”'],
    'A103-145': [177.0, 496.1, 240, '——铸炉之主埃库曼将链锯剑“泣血”授予守望连长卡马尔时所言'],
    'A105-63': [36.0, 108.2, 389, '先决条件'],
    'A105-143': [36.0, 234.7, 389, '铸炉之主准配发武器装备'],
    'A105-226': [36.0, 271.0, 389, '铸炉之主特殊能力：装甲大师'],
    'A106-213': [141.7, 328.6, 389, '新技能：技艺(铸炉之主)'],
    'A107-60': [36.0, 289.9, 475, '第十四节死亡守望看守者'],
    'A107-95': [58.0, 145.9, 240, '“——你侍奉谁？'],
    'A107-120': [58.0, 289.0, 240, '我侍奉人类的救主，蒙受神圣死亡守望的庇佑。'],
    'A107-145': [58.0, 135.0, 240, '——你侍奉谁？'],
    'A107-170': [58.0, 267.0, 240, '我侍奉王座。不朽的帝皇是我唯一的主宰！'],
    'A107-195': [58.0, 135.0, 240, '——你侍奉谁？'],
    'A107-220': [58.0, 343.9, 240, '我侍奉那在古泰拉上永恒统治的存在！你的质询毫无意义！'],
    'A107-245': [58.0, 311.0, 240, '——然而，你的思想却流露出犹疑。现在说出真相：'],
    'A107-270': [58.0, 124.1, 240, '你侍奉谁？”'],
    'A107-295': [144.0, 496.1, 240, '——摘自守望指挥官雷金·瓦奥在提升一名请愿者为看守者前的质询记录'],
    'A111-63': [36.0, 108.2, 389, '先决条件'],
    'A111-143': [36.0, 307.0, 389, '死亡守望看守者标准配发武器装备'],
    'A111-202': [36.0, 252.8, 389, '看守者特殊能力：誓缚之身'],
    'A111-231': [64.0, 510.0, 304, '看守者在死亡守望序列中占有特殊地位，直接掌控着其最有价值的资产，'],
    'A111-256': [36.0, 496.1, 304, '并能接触其最敏感的秘密。在被考虑担任该角色之前，战斗兄弟必须已为自'],
    'A111-281': [36.0, 496.1, 304, '己赢得显赫名声，并证明其对战团的坚定不移的忠诚。他还必须经过广泛的'],
    'A111-306': [36.0, 496.1, 304, '宣誓和考验过程，以确保他即使在非自愿的情况下也永远不会背叛死亡守望'],
    'A111-331': [36.0, 92.0, 304, '的秘密。'],
    'A111-390': [68.0, 132.2, 345, '禁闭之书'],
    'A111-509': [68.0, 132.2, 345, '异形巫术'],
    'A111-603': [68.0, 132.2, 345, '无可指摘'],
    'A112-63': [141.7, 304.3, 389, '新天赋：钦定代言人'],
    'A112-93': [169.8, 601.8, 304, '角色在其与他人的交往中代表其战团、死亡守望或阿斯塔特修会，并被'],
    'A112-118': [141.7, 601.8, 304, '视为其组织的“门面”。虽然所有战斗兄弟都被视为星际战士的代表，但该'],
    'A112-143': [141.7, 601.8, 304, '天赋带来了尊重的分量和帝国战争机器的力量。当角色与其他帝国派系打交'],
    'A112-168': [141.7, 477.7, 304, '道时，他获得为其组织发言并代表其进行交涉的权利。'],
    'A113-63': [36.0, 234.7, 389, '死亡守望看守者专属升级'],
    'A114-60': [141.7, 395.6, 475, '第十五节死亡守望杀士'],
    'A114-95': [163.8, 601.8, 240, '“我理解你们请求派遣一个阿斯塔特修会连队、帝国卫队兵团、泰坦军团和舰队支援。然而，'],
    'A114-120': [141.7, 601.8, 240, '你们的异形问题并不需要一支军队来解决。你们需要的，仅仅是在恰当的时间出现在恰当的地点'],
    'A114-145': [141.7, 218.8, 240, '的一名战士。”'],
    'A114-170': [414.8, 601.8, 240, '——杀戮士雅库斯向奎尔姆辛迪加报告'],
    'A116-63': [141.7, 214.0, 389, '先决条件'],
    'A116-143': [141.7, 340.4, 389, '死亡守望杀士专属升级'],
    'A117-63': [36.0, 252.8, 389, '杀羲士特殊能力：一人成军('],
    'A117-93': [64.0, 496.0, 304, '杀戮士的生活鲜少与自己的战斗兄弟并肩作战。他通常独自行动，或是'],
    'A117-118': [36.0, 496.1, 304, '与审判官、行商浪人或机械贤者等帝国强大人物为伴。由于长期缺乏战斗兄'],
    'A117-143': [36.0, 496.0, 304, '弟的支援，杀戮士学会了更足智多谋，发展出自己的战斗技巧，并以一人之'],
    'A117-168': [36.0, 204.0, 304, '力如一支杀戮小队般战斗。'],
    'A117-318': [36.0, 180.6, 389, '新天赋：同济之网'],
    'A117-348': [64.0, 496.0, 304, '在其旅途中，杀戮士曾接触过来自帝国各地的数十个不同组织和个人。'],
    'A117-373': [36.0, 488.8, 304, '凭借如该威严的气场和令人难忘的外表(很少有人会忘记遇见一位阿斯塔特'],
    'A117-398': [36.0, 405.0, 304, '修会成员)，有可能在见到他之前就已听说过这位战斗兄弟。'],
    'A118-63': [173.8, 479.0, 345, '在【黑暗异端】和【行商浪人】中的杀士'],
    'A118-299': [141.7, 286.3, 389, '贝尔西托的救世主'],
    'A119-60': [36.0, 312.0, 475, '第十六节死亡守望守望连长'],
    'A119-95': [58.0, 300.0, 240, '“荣光将归于你。在胜利中他们将呼唤你的名号。'],
    'A119-120': [58.0, 300.0, 240, '重担将落于你肩。在败退中他们将向你哭喊求援。'],
    'A119-145': [58.0, 277.9, 240, '百位兄弟将成为你手中利剑，诛杀帝皇之敌。'],
    'A119-170': [58.0, 310.9, 240, '以荣光引领他们前行。无愧于托付给你的神圣使命。'],
    'A119-195': [58.0, 245.0, 240, '将祂的怒焰降于敌手，抵御一切诱惑。'],
    'A119-220': [58.0, 399.0, 240, '如该，当你在审判之日亲临王座前，方可昂首宣告‘我无惧引领。’”'],
    'A119-245': [342.0, 496.1, 240, '——【纪元秘典】第三诗节摘录'],
    'A123-63': [36.0, 108.2, 389, '先决条件'],
    'A123-168': [36.0, 325.1, 389, '死亡守望守望连长标准配发武器装备'],
    'A123-227': [36.0, 348.0, 389, '死亡守望连长特殊能力：指挥与控制'],
    'A123-284': [64.0, 496.0, 304, '星际战士是卓越的突击部队；训练有素且组织严密。当然，这种组织性'],
    'A123-309': [36.0, 496.1, 304, '很大程度上归功于其指挥官，如死亡守望连长，他们运用战争知识和对后勤'],
    'A123-334': [36.0, 302.0, 304, '的精明理解，确保任务迅速且成功地完成。'],
    'A123-418': [68.0, 132.2, 345, '精进战术'],
    'A123-453': [64.0, 496.0, 304, '角色花时间审查杀戮小队目标的数据，以便战斗兄弟能洞察敌人意图。'],
    'A123-587': [68.0, 132.2, 345, '增拨资源'],
    'A123-622': [64.0, 484.0, 304, '死亡守望连长为其任务申请更多资源，向指挥高层强调其至关重要。'],
    'A124-63': [173.8, 238.0, 345, '提升声望'],
    'A124-99': [169.8, 601.8, 304, '死亡守望连长运用其后勤智慧，从战团军需官处获取难以寻得的资源或'],
    'A124-124': [141.7, 211.7, 304, '稀有装备。'],
    'A124-207': [173.8, 238.0, 345, '辅助支援'],
    'A124-243': [169.8, 601.8, 304, '死亡守望连长调集额外单位协助杀戮小队任务，通过攻击另一邻近目标'],
    'A124-268': [141.7, 449.8, 304, '或在另一地点攻击敌人，减轻战斗兄弟们的压力。'],
    'A124-326': [173.8, 238.0, 345, '鼓舞士气'],
    'A124-362': [169.8, 601.8, 304, '在关键时刻，死亡守望连长可以其天生的指挥气场提振部下士气，激励'],
    'A124-387': [141.7, 239.8, 304, '他们加倍努力。'],
    'A125-63': [36.0, 252.8, 389, '死亡守望守望连长专属升级'],
    'A126-63': [141.7, 286.3, 389, '新天赋：指挥气场'],
    'A126-93': [169.8, 615.8, 304, '有些星际战士生而不凡，如同领导力与力量的灯塔闪耀于战斗兄弟之中。'],
    'A126-118': [141.7, 601.8, 304, '这些强大而富有魅力的个体无一例外会晋升阶级，最终在战斗中指挥众多战'],
    'A126-143': [141.7, 601.8, 304, '士，使其天赋才能得以最大发挥，并能以帝皇之名赢取荣光。拥有该天赋的'],
    'A126-168': [141.7, 575.8, 304, '战斗兄弟兼具指挥才能和天生令人敬畏的气场，令人敬畏并要求尊重。'],
    'A126-268': [141.7, 250.1, 389, '成为守望连长'],
    'A127-60': [36.0, 223.7, 475, '第十七节一连老兵'],
    'A127-95': [58.0, 496.1, 240, '“以最后一息光耀战团，让该日成为永世传颂的传奇之日！勇往直前，知悉战斗兄弟的祈祷'],
    'A127-120': [36.0, 496.0, 240, '与你同在，他们的目光注视着你的一举一动。当吾等皆化为尘埃，愿该战果载入战团史册，为人'],
    'A127-145': [36.0, 496.1, 240, '铭记。我等乃一连，帝皇死亡天使之精锐。纵使敌手致命，我等更甚。敌寇见我之来而战栗，知'],
    'A127-170': [36.0, 113.0, 240, '其末日将至。”'],
    'A127-195': [221.0, 496.1, 240, '——雷维拉尔战团资深士官莫兰特，于第三次围攻坎库尔'],
    'A131-63': [36.0, 108.2, 389, '先决条件'],
    'A131-143': [36.0, 180.6, 389, '一连老兵专属升级'],
    'A132-63': [141.7, 376.6, 389, '一连老兵特殊能力：身经百战'],
    'A132-251': [173.8, 238.0, 345, '司空见惯'],
    'A132-287': [169.8, 601.8, 304, '老兵凭借其饱经世故的天性和坚韧不拔的决心完成任务，无论有何等恐'],
    'A132-312': [141.7, 253.7, 304, '怖试图使其分心。'],
    'A132-395': [173.8, 238.0, 345, '熟悉之敌'],
    'A132-431': [169.8, 601.8, 304, '任务使老兵遭遇其曾面对过的敌人，他回忆起击败他们的最佳方式，正'],
    'A132-456': [141.7, 267.7, 304, '如他以往多次所为。'],
    'A132-539': [173.8, 238.0, 345, '旧日伤疤'],
    'A132-575': [169.8, 601.8, 304, '一连老兵无数次负伤，其身躯是伤痕与印记交织的罗网。有时这些旧伤'],
    'A132-600': [141.7, 547.7, 304, '复发，非但未削弱战斗兄弟，反使其对痛苦与伤害的抵抗力更强。'],
    'A133-63': [68.0, 132.2, 345, '往事闪回'],
    'A133-99': [64.0, 496.0, 304, '老兵曾经历过该地，在其他世界的某个任务中做过完全相同之事，并深'],
    'A133-124': [36.0, 176.0, 304, '知如何最佳达成目标。'],
    'A133-207': [68.0, 100.2, 345, '老友'],
    'A133-243': [64.0, 496.0, 304, '老兵的武器是其最古老、最信赖的战友，他将其保持在最佳状态。有时，'],
    'A133-268': [36.0, 496.1, 304, '若他感觉在即将到来的战斗中需要它们提供卓越服务，会对它们格外精心照'],
    'A133-293': [36.0, 64.0, 304, '料。'],
    'A133-418': [36.0, 162.5, 389, '新天赋：幸存者'],
    'A133-448': [64.0, 496.0, 304, '战斗兄弟曾遭遇无数异形恐怖及其他致命危险，并幸存下来继续战斗。'],
    'A133-473': [36.0, 414.0, 304, '该生存壮举意味着他更擅长应对某些曾遭遇过的敌人和危险。'],
    'B1-54': [153.6, 378.4, 605, '第三章：扩展武备'],
    'B1-95': [58.0, 496.1, 240, '“我曾目睹泰坦巨像在战场阔步。我曾见证整个装甲师团与兽人部落鏖战。我曾亲见轨道光'],
    'B1-120': [36.0, 443.0, 240, '矛打击的火力。然而，于该种种之间，无有能及阿斯塔特修会于战争中之效力者。”'],
    'B1-145': [419.0, 496.0, 240, '——政委霍尔特'],
    'B1-165': [36.0, 201.6, 475, '第一节 扩展武备'],
    'B1-448': [36.0, 108.2, 389, '远程武器'],
    'B1-480': [58.0, 496.1, 240, '“我的爆矢枪见证的世界几乎与我一样多。它曾令原始战士敬畏，成打地击溃弱小敌人，并'],
    'B1-505': [36.0, 267.0, 240, '常被我的敌手所低估。它一直为我尽心效力。”'],
    'B1-530': [265.1, 496.1, 240, '——太空野狼战团，战斗兄弟雷夫·“造寡者”'],
    'B1-636': [68.0, 132.2, 345, '爆矢武器'],
    'B2-65': [169.8, 254.0, 304, '赫什型爆矢枪'],
    'B2-293': [169.8, 268.2, 304, '守卫者爆矢手枪'],
    'B2-552': [173.8, 254.0, 345, '等离子武器'],
    'B3-65': [64.0, 148.3, 304, '弹幕等离子枪'],
    'B3-243': [64.0, 162.4, 304, '弹幕等离子手枪'],
    'B3-352': [68.0, 132.2, 345, '热熔武器'],
    'B3-440': [64.0, 148.3, 304, '楚化型热熔枪'],
    'B3-593': [64.0, 162.4, 304, '焚灭型地狱手枪'],
    'B4-65': [169.8, 268.2, 304, '火暴型多管热熔'],
    'B4-274': [173.8, 238.0, 345, '火焰武器'],
    'B4-362': [169.8, 226.0, 304, '楚化步枪'],
    'B4-590': [169.8, 240.1, 304, '灾厄喷火器'],
    'B5-63': [68.0, 164.4, 345, '实弹投射武器'],
    'B5-126': [64.0, 190.4, 304, '阿斯塔特突击霰弹枪'],
    'B5-285': [68.0, 164.4, 345, '手雷与爆炸物'],
    'B5-373': [64.0, 232.6, 304, '阿斯塔特反植被手雷与导弹'],
    'B6-65': [169.8, 268.2, 304, '震荡手雷与导弹'],
    'B6-193': [169.8, 226.0, 304, '低温手雷'],
    'B6-446': [169.8, 240.1, 304, '吸入式手雷'],
    'B7-65': [64.0, 92.0, 304, '跳雷'],
    'B7-243': [64.0, 120.1, 304, '热熔炸弹'],
    'B7-546': [64.0, 120.1, 304, '单丝球雷'],
    'B8-63': [141.7, 196.0, 389, '发射器'],
    'B8-101': [173.8, 302.2, 345, '破甲者导弹发射器'],
    'B8-387': [141.7, 214.0, 389, '异种武器'],
    'B8-500': [173.8, 286.2, 345, '阿斯塔特捕网枪'],
    'B9-63': [68.0, 148.3, 345, '原子粉碎炮'],
    'B10-63': [173.8, 286.2, 345, '死亡守望重力炮'],
    'B11-63': [68.0, 196.6, 345, '地震级增幅起爆器'],
    'B11-407': [68.0, 148.3, 345, '技术驱魔枪'],
    'B12-63': [173.8, 363.6, 345, '“极限型”Mk.IX 狙击步枪'],
    'B13-63': [36.0, 108.2, 389, '近战武器'],
    'B13-201': [68.0, 180.5, 345, '阿斯塔特行刑斧'],
    'B13-320': [68.0, 196.6, 345, '阿斯塔特动力弯刀'],
    'B13-489': [68.0, 212.5, 345, '阿斯塔特动力双手剑'],
    'B13-583': [68.0, 180.5, 345, '阿斯塔特动力矛'],
    'B14-63': [173.8, 238.0, 345, '破障探钻'],
    'B14-332': [173.8, 254.0, 345, '舱壁剪切器'],
    'B15-63': [68.0, 132.2, 345, '秘仪牧杖'],
    'B15-299': [36.0, 144.5, 389, '特殊配发弹药'],
    'B15-387': [68.0, 116.3, 345, '破门弹'],
    'B15-423': [64.0, 496.1, 304, '这些弹壳内填充微小爆炸弹丸，用于快速突入时破坏门和舱口。当射向'],
    'B15-448': [36.0, 367.8, 304, '集群敌人时，也是良好(尽管射程较短)的反人员弹药。'],
    'B15-531': [68.0, 116.3, 345, '钜素弹'],
    'B15-567': [64.0, 496.0, 304, '填充粘性化学物质，接触目标时爆燃。这些弹药将武器变为临时喷火器。'],
    'B16-63': [173.8, 222.0, 345, '穿透弹'],
    'B16-182': [173.8, 222.0, 345, '剃刀网'],
    'B16-426': [173.8, 222.0, 345, '碎裂弹'],
    'B16-545': [173.8, 222.0, 345, '独头弹'],
    'B17-399': [237.8, 294.1, 304, '爆矢武器'],
    'B17-554': [230.9, 301.2, 304, '等离子武器'],
    'B18-63': [343.7, 399.8, 304, '热熔武器'],
    'B18-257': [343.7, 399.8, 304, '火焰武器'],
    'B18-374': [343.7, 399.8, 304, '实弹武器'],
    'B18-471': [350.6, 392.8, 304, '发射器'],
    'B19-63': [237.8, 294.1, 304, '异种武器'],
    'B20-63': [343.7, 399.8, 304, '近战武器'],
    'B21-63': [209.8, 322.2, 304, '地雷、手雷与导弹'],
    'B21-634': [36.0, 72.1, 389, '护甲'],
    'B22-63': [173.8, 318.4, 345, '死亡守望侦察兵护甲'],
    'B23-65': [64.0, 106.1, 304, '陶钢板'],
    'B23-118': [64.0, 106.1, 304, '紧身衣'],
    'B23-144': [64.0, 496.1, 304, '穿在渗透者陶钢板下的紧身衣提供相当可观的装甲防护，并能在保护穿'],
    'B23-169': [36.0, 274.0, 304, '戴者免受恶劣环境影响方面表现不俗。'],
    'B23-246': [64.0, 120.1, 304, '匿踪祝圣'],
    'B23-272': [64.0, 496.1, 304, '融入护甲硬板和紧身衣的神圣药膏与特殊涂层，使其极难通过科技手段'],
    'B23-297': [36.0, 78.0, 304, '探测。'],
    'B23-374': [64.0, 148.3, 304, '侦察兵通讯器'],
    'B23-400': [64.0, 496.1, 304, '每套渗透者护甲都配备一套远程、加密、多波段的通讯器系统，使穿戴'],
    'B23-425': [36.0, 496.0, 304, '者能与其单位保持持续联系。发射器位于护甲背部安装的存储单元内，并经'],
    'B23-450': [36.0, 232.0, 304, '过高度防震和防损坏绝缘处理。'],
    'B23-577': [64.0, 148.3, 304, '敌我识别信标'],
    'B23-603': [64.0, 484.0, 304, '渗透者护甲的敌我识别信标有助于向所有并肩作战的友军标识穿戴者'],
    'B23-628': [36.0, 493.0, 304, '为盟友，它以10公里射程、窄频、高加密频率广播，不仅标识穿戴者为星'],
    'B23-653': [36.0, 496.1, 304, '际战士，还能在其被困或丧失行动能力时充当紧急求救信标。每个战团都有'],
    'B23-678': [36.0, 496.0, 304, '其所有信标广播的独特频率，并且出于安全考虑，该频率会由战团的技术神'],
    'B23-703': [36.0, 120.0, 304, '甫定期更改。'],
    'B24-65': [169.8, 254.2, 304, '自动注射腕带'],
    'B24-91': [169.8, 601.8, 304, '佩戴在渗透者护甲的其中一只装甲护手下，自动注射腕带是标准阿斯塔'],
    'B24-116': [141.7, 589.7, 304, '特动力盔甲上同类物品的缩小版。它由数个小瓶和一个由小型沉思者阵列'],
    'B24-141': [141.7, 601.8, 304, '（内置生物监测器）运行的自动注射系统组成。与动力盔甲单元类似，当生物'],
    'B24-166': [141.7, 601.8, 304, '监测器检测到穿戴者生命体征异常时，沉思者会立即注射合适的药物来对抗'],
    'B24-191': [141.7, 309.7, 304, '影响星际战士的任何问题。'],
    'B24-374': [173.8, 286.2, 345, '芬里斯型狼首盔'],
    'B25-63': [68.0, 132.2, 345, '髅头盔'],
    'B26-63': [173.8, 238.0, 345, '力场护盾'],
    'B26-132': [173.8, 238.0, 345, '玫瑰念珠'],
    'B26-393': [141.7, 214.0, 389, '武器升级'],
    'B26-481': [173.8, 222.0, 345, '三脚架'],
    'B27-63': [68.0, 132.2, 345, '语音操作'],
    'B27-249': [36.0, 126.4, 389, '工具与装备'],
    'B27-362': [68.0, 212.6, 345, '阿斯塔特战斗携行具'],
    'B28-196': [173.8, 286.2, 345, '阿斯塔特抓钩枪'],
    'B28-365': [173.8, 286.2, 345, '阿斯塔特重力伞'],
    'B29-63': [68.0, 180.5, 345, '自动感应护目镜'],
    'B29-332': [68.0, 132.2, 345, '迷彩斗篷'],
    'B29-476': [68.0, 132.2, 345, '迷彩帆布'],
    'B30-63': [173.8, 238.0, 345, '“密钥”'],
    'B30-457': [173.8, 222.0, 345, '诊断仪'],
    'B31-63': [68.0, 148.3, 345, '渗透素涂层'],
    'B31-632': [68.0, 148.3, 345, '重力照明弹'],
    'B32-63': [173.8, 254.0, 345, '照明弹胶囊'],
    'B32-232': [173.8, 254.0, 345, '攻城鸟卜仪'],
    'B32-426': [173.8, 270.0, 345, '隐匿者照明弹'],
    'B33-63': [68.0, 132.2, 345, '解剖探针'],
    'B33-332': [68.0, 148.3, 345, '机械植入体'],
    'B33-401': [68.0, 116.2, 345, '机械手'],
    'B33-545': [68.0, 132.2, 345, '灵能伙伴'],
    'B34-63': [173.8, 238.0, 345, '灵能渡鸦'],
    'B34-201': [169.8, 254.2, 304, '灵能渡鸦属性'],
    'B35-60': [36.0, 201.6, 475, '第二节动力盔甲'],
    'B35-95': [58.0, 465.0, 240, '“炮弹、刀刃、火焰或利爪——无一能阻挡身着动力盔甲的星际战士前进的步伐。”'],
    'B35-120': [386.0, 496.0, 240, '——【阿斯塔特圣典】'],
    'B35-393': [66.0, 192.5, 389, '1“雷霆型”装甲'],
    'B36-63': [204.5, 236.6, 345, '规则'],
    'B36-274': [174.0, 300.4, 389, '2“远征型”装甲'],
    'B36-562': [206.4, 238.6, 345, '规则'],
    'B37-63': [68.6, 195.1, 389, '3“钢铁型”装甲'],
    'B37-251': [101.0, 133.2, 345, '规则'],
    'B37-412': [69.0, 195.5, 389, '4“极限型”装甲'],
    'B37-575': [101.3, 133.4, 345, '规则'],
    'B38-63': [174.1, 300.6, 389, '“叛乱型”装甲'],
    'B38-276': [206.5, 238.7, 345, '规则'],
    'B38-412': [175.4, 301.9, 389, '“渡鸦型”装甲'],
    'B38-550': [207.7, 239.9, 345, '规则'],
    'B39-63': [68.3, 194.8, 389, '“天鹰型”装甲'],
    'B39-226': [100.7, 132.8, 345, '规则'],
    'B39-287': [69.0, 195.5, 389, '8“游侠型”装甲'],
    'B39-475': [101.4, 133.6, 345, '规则'],
    'B40-63': [141.7, 268.2, 389, '不同型号的使用'],
    'B41-63': [36.0, 222.8, 389, '表格3-7：动力盔甲型号'],
    'B42-63': [141.7, 286.3, 389, '选择你的动力盔甲'],
    'B42-301': [173.8, 404.6, 345, '表格3-9：标准配发动力盔甲型号'],
    'B43-63': [36.0, 144.5, 389, '不戴头盔作战'],
    'B44-63': [141.7, 250.2, 389, '动力盔甲历史'],
    'B45-63': [68.0, 238.9, 345, '表格3-10：选择历史表格'],
    'B45-232': [68.0, 204.6, 345, '表格3-11：战斗伤痕'],
    'B45-289': [147.1, 490.4, 226, '在很久以前的一场战斗中，这套盔甲被鲜血浸透，因为其穿戴者曾劈开层层'],
    'B45-308': [96.0, 490.6, 226, '敌阵。尽管多次尝试清洗，血迹似乎拒不褪去，在装甲板上留下深色条纹和溅痕。任何'],
    'B45-327': [96.0, 316.4, 226, '目睹这些痕迹的敌人都对自己的命运确信无疑。'],
    'B45-366': [156.8, 490.4, 226, '在某场可怕的战斗中，这套盔甲的穿戴者与一只爪子足以切开装甲板的异'],
    'B45-385': [96.0, 490.4, 226, '形作战。或许是结合陶钢证明了其价值，又或许那些利爪刺入了穿戴者的血肉。无论如'],
    'B45-405': [96.0, 490.6, 226, '何，爪子被折断或砍下，至今仍嵌在装甲中。当面对同一类异形时，机魂似乎格外专注'],
    'B45-424': [96.0, 137.9, 226, '和坚定。'],
    'B45-463': [147.1, 490.4, 226, '一名战友的血沾在这套动力盔甲上。它的穿戴者曾与战友并肩而立，却未能'],
    'B45-482': [96.0, 490.4, 226, '拯救他。也许当时无能为力，也许是穿戴者因战斗狂热而疏忽大意。无论真相如何，这'],
    'B45-501': [96.0, 285.0, 226, '套盔甲及其最新穿戴者竭尽全力去弥补。'],
    'B45-540': [147.1, 490.6, 226, '这套盔甲的内表面永远沾染着前任穿戴者的血迹。出于某种原因，形成了一'],
    'B45-560': [96.0, 490.4, 226, '种传统：当这套盔甲的穿戴者被杀时，溅出的生命体液不应被清理干净。相反，它们被'],
    'B45-579': [96.0, 490.6, 226, '留下作为对星际战士终极职责的严酷而深刻的提醒，使其内心对死亡的威胁变得坚强。'],
    'B45-618': [147.5, 490.6, 226, '显而易见，这套盔甲经历过无数战区，其表面布满弹痕、能量爆炸造成的损'],
    'B45-637': [96.0, 490.6, 226, '伤以及敌人攻击留下的凹痕。没有一个部件是光滑或无划痕的。任何目睹此盔甲的人都'],
    'B45-656': [96.0, 232.4, 226, '毫不怀疑它是一件战争兵器。'],
    'B46-64': [252.8, 596.3, 226, '这套盔甲闪闪发光，未被战争的严酷所玷污。它由穿戴者和勤勉的技术军士'],
    'B46-83': [201.7, 596.3, 226, '精心维修和保养，机魂似乎在盔甲的完美中茁壮成长，一旦这种完美被破坏就会变得好'],
    'B46-103': [201.7, 264.7, 226, '斗和不合作。'],
    'B46-196': [173.8, 312.2, 345, '表格3-12：战争传说'],
    'B46-253': [263.4, 596.3, 226, '在其历史上的某个时刻，这套盔甲暴露于亚空间的原始物质。也许其穿戴'],
    'B46-272': [201.7, 596.3, 226, '者曾在亚空间裂隙作战，在塞德克斯异象内完成任务，或是在某次事故中登上了一艘穿'],
    'B46-291': [201.7, 516.7, 226, '越非物质界的舰船。无论如何，这一事件对盔甲产生了奇怪的影响。'],
    'B46-330': [252.8, 596.3, 226, '在这套盔甲的历史中，它曾被一位强大的连长穿着，他带领自己的连队参加'],
    'B46-349': [201.7, 596.3, 226, '了一场关键战役。然而，出于某种原因，连长未能履行职责，导致战役失败，许多星际'],
    'B46-369': [201.7, 579.7, 226, '战士兄弟丧生。后来的穿戴者努力证明这只是个例，但没有人成为伟大的领导者。'],
    'B46-407': [249.8, 596.3, 226, '这套盔甲的穿戴者一次又一次地闪耀出阿斯塔特修会的卓越典范——坚守突'],
    'B46-427': [201.7, 527.1, 226, '破口，拯救指挥官免于必死之局，消灭敌方领袖以独自赢得辉煌胜利。'],
    'B46-465': [252.0, 596.3, 226, '通过一系列不可思议的幸运事件、反复无常的命运之手以及当然还有大量的'],
    'B46-485': [201.7, 596.3, 226, '艰苦战斗，这套盔甲的前任穿戴者从未遭受过重大失败。因此，他们大胆无畏，甚至有'],
    'B46-504': [201.7, 264.7, 226, '些过于自信。'],
    'B46-562': [262.6, 596.3, 226, '这套盔甲的一位前任穿戴者卷入了一场可怕的战斗，该小队其他所有成员'],
    'B46-582': [201.7, 596.3, 226, '都被消灭。也许他杀出一条血路，也许他被认为已死，或者只是纯粹的好运。无论如何，'],
    'B46-601': [201.7, 506.1, 226, '命运在那一天发挥了作用，并且继续眷顾这套盔甲的后继穿戴者。'],
    'B46-659': [252.8, 596.3, 226, '这套盔甲曾由一位极具传奇色彩的星际战士英雄穿着。在他最终倒下后，他'],
    'B46-678': [201.7, 596.3, 226, '的英勇之魂似乎有一部分留在了盔甲内。据说它会引导后来穿戴者的手臂，偶尔似乎会'],
    'B46-698': [201.7, 411.7, 226, '接管控制——穿戴者声称自己处于恍惚状态。'],
    'B47-64': [148.7, 490.6, 226, '关于这套盔甲历史的所有记录都已丢失，其穿戴者的荣誉或过失是一个谜。'],
    'B47-83': [96.0, 285.0, 226, '事实上，机魂似乎每次任务表现都不同。'],
    'B47-158': [68.0, 206.9, 345, '表格3-13：工匠技艺'],
    'B47-214': [158.3, 490.4, 226, '这套盔甲（连同其穿戴者）被敌方军火完全炸碎，但破碎的、沾满血迹的'],
    'B47-233': [96.0, 490.4, 226, '碎片被收集并送回战团锻造厂。在那里，圣器匠师们精心重新组装，最终重新制成一套'],
    'B47-253': [96.0, 474.0, 226, '功能完整的盔甲。这套重建的盔甲在某些区域有弱点，但在其他区域实际上更强。'],
    'B47-311': [146.3, 490.6, 226, '这套盔甲是由来自各种不同来源的部件和零件制作而成，融合了不止一种型'],
    'B47-330': [96.0, 284.9, 226, '号的动力盔甲部件，巧妙地整合为一套。'],
    'B47-407': [149.4, 489.0, 226, '这套盔甲的某个部分已被替换为来自一套稀有的Mk8“游侠型”盔甲的部'],
    'B47-427': [96.0, 117.0, 226, '件。'],
    'B47-504': [149.0, 488.5, 226, '这套盔甲的某个部分曾在某个时候被替换为来自一套Mk7“天鹰型”盔甲'],
    'B47-524': [96.0, 138.0, 226, '的部件。'],
    'B47-562': [149.9, 478.8, 226, '这套盔甲的某个部分已被替换为来自一套Mk6“渡鸦型”盔甲的部件。'],
    'B47-620': [149.0, 488.6, 226, '这套盔甲的某个部分曾在某个时候被替换为来自Mk5“叛乱型”盔甲的部'],
    'B47-640': [96.0, 117.0, 226, '件。'],
    'B48-64': [275.3, 596.3, 226, '这套盔甲的装甲手套已被一对独特的Mk4手套取代，据说它们曾由一'],
    'B48-83': [201.7, 493.4, 226, '位星际战士穿着，他所在的军队在历史上作战距离泰拉最远——'],
    'B48-84': [493.4, 596.3, 226, '帝国的终极边疆，现已'],
    'B48-103': [201.7, 596.3, 226, '长期失落于异形和亚空间风暴。阿斯塔特修会内部对于哪个军团实际拥有这项荣誉存在'],
    'B48-123': [201.7, 233.2, 226, '一些分'],
    'B48-122': [243.7, 596.3, 226, '，但大多出于善意。无论如何，穿戴者充满了帝国极盛期的全部潜力和勇气。'],
    'B48-180': [254.4, 596.3, 226, '这套动力盔甲的肩甲已被移除，取而代之的是来自一套Mk4盔甲的肩甲。'],
    'B48-200': [201.7, 590.1, 226, '虽然它们的构造不如后期型号有效，但它们似乎赋予穿戴者正义之火和手臂的巨大力'],
    'B48-219': [201.7, 222.7, 226, '量。'],
    'B48-258': [243.7, 596.3, 226, '一对特别沉重的古老Mk3护胫已被加工进这套盔甲的腿部装甲中。它们无疑'],
    'B48-277': [201.7, 596.3, 226, '见证了大远征中最艰苦的一些战斗，因为古代金属上仍然可见爆炸冲击的痕迹。给动力'],
    'B48-296': [201.7, 485.1, 226, '盔甲穿戴者的感觉是如同不可撼动的壁垒，坚固如磐石雕像。'],
    'B48-354': [275.4, 596.3, 226, '这套盔甲经过了改装，增加了一个罕见的Mk2头盔，其历史可追溯到'],
    'B48-374': [201.7, 596.3, 226, '大远征的最初时期。它的机魂确实是一位老兵。这样一件珍贵的圣物在阿斯塔特修会中'],
    'B48-393': [201.7, 327.7, 226, '赢得了极大的尊重和权威。'],
    'B49-63': [36.0, 180.5, 389, '游戏中的古老盔甲'],
    'B49-465': [36.0, 157.4, 475, '第三节圣物'],
    'B49-500': [58.0, 300.0, 240, '“若你承载过往的荣光与辉煌，亦须担其职责。”'],
    'B49-525': [309.0, 496.0, 240, '——丹纳斯·莱桑德，帝国之拳战团长'],
    'B49-598': [36.0, 108.2, 389, '战团圣物'],
    'B50-63': [173.8, 291.6, 345, '虔信链(黑色圣堂)'],
    'B50-99': [169.8, 601.8, 304, '绝大多数黑色圣堂成员会在战前夜用“虔信链”将武器绑缚在拳中，唯'],
    'B50-124': [141.7, 601.8, 304, '有取胜后才将其取下。但虔信链绝非此类临时信物：它以永久焊点固定在武'],
    'B50-149': [141.7, 601.8, 304, '器与盔甲上，只要星际战士仍在服役便不会脱落。此外，带着链子摘动力手'],
    'B50-174': [141.7, 601.8, 304, '套是耻辱之举，会蒙受极大污名，因此虔信链的佩戴者余生每时每刻都必须'],
    'B50-199': [141.7, 309.7, 304, '身着动力手套、手持武器。'],
    'B50-332': [173.8, 275.5, 345, '诛巫(黑色圣堂)'],
    'B50-368': [169.8, 601.8, 304, '黑色圣堂兄弟军士纳夫雷尔曾携带这把链锯剑，在伊克萨尼德星区的斯'],
    'B50-393': [141.7, 601.8, 304, '考斯世界与灵族海盗作战。起初只是小规模摩擦，直到战场后方山脊开启了'],
    'B50-418': [141.7, 601.8, 304, '一道网道传送门，一名身披黑袍的灵族先知踏出，身后跟着源源不断的灵族'],
    'B50-443': [141.7, 601.8, 304, '援军。纳夫雷尔率三个小队前去清除新威胁。噼啪的焚灭枪火与切割用的星'],
    'B50-468': [141.7, 601.8, 304, '镖屠戮了他的部下，但纳夫雷尔一路杀到先知面前将其斩落。传送门轰然闭'],
    'B50-493': [141.7, 601.8, 304, '合，当日纳夫雷尔的链锯剑又斩杀了更多灵族。正是此功令纳夫雷尔被选调'],
    'B50-518': [141.7, 519.7, 304, '至死亡守望，他将这把如今命名为「诛巫」的武器一同带往。'],
    'B51-63': [68.0, 266.2, 345, '奥克塔维奥的负担(圣血天使)'],
    'B51-99': [64.0, 496.0, 304, '兄弟奥克塔维奥长期为困扰诸多圣血天使的「红渴」所扰，直到战团的'],
    'B51-124': [36.0, 496.1, 304, '一名牧师在他的爆矢枪上镌刻了【无尽侍奉颂诗】。奥克塔维奥随即被部署'],
    'B51-149': [36.0, 496.0, 304, '出战，此后只要他每日都用这把武器诛杀一名帝皇之敌，心神便清明无扰。'],
    'B51-174': [36.0, 372.0, 304, '记载显示从那以后，他一生中每日都要经历一场战斗。'],
    'B51-382': [68.0, 234.0, 345, '萨罗纳斯之翼(圣血天使)'],
    'B51-418': [64.0, 496.0, 304, '圣血卫萨罗纳斯是圣血天使内部的传奇人物，却在阿德兰蒂斯星云的巴'],
    'B51-443': [36.0, 496.1, 304, '拉斯派恩世界上，被不明异形攻击者击倒。当人们发现他的遗体时，已干癌'],
    'B51-468': [36.0, 496.0, 304, '为枯壳，金色盔甲碎为午百片。唯有他搭载的翼型跳跃背包尚可抢救，战团'],
    'B51-493': [36.0, 496.1, 304, '的技术军士与圣器匠师们怀着敬意将其修复。这双翅膀被赠予死亡守望，以'],
    'B51-518': [36.0, 330.0, 304, '换取后者誓言追猎萨罗纳斯的凶手并施以复仇。'],
    'B52-63': [173.8, 307.7, 345, '狂怒复仇(黑暗天使)'],
    'B52-99': [169.8, 601.8, 304, '这把古老的爆矢枪是荷鲁斯之乱结束后仅数个世纪，在巨石要塞由大师'],
    'B52-124': [141.7, 601.8, 304, '级匠师打造的。虽无铭文，却以针对叛徒的恐怖复仇与惩戒誓言祝圣。数千'],
    'B52-149': [141.7, 601.8, 304, '年来，它已斩倒数百名出卖帝皇与兄弟、向混沌出卖灵魂的受诅咒星际战士。'],
    'B52-174': [141.7, 575.8, 304, '其斩获的受害者中不乏堕落的黑暗天使，不过此事仅有战团内环知晓。'],
    'B52-232': [173.8, 307.7, 345, '职责终章(帝国之拳)'],
    'B52-268': [169.8, 598.7, 304, '军士长阿尔托与他的小队驻守深割IX世界的矿场殖民地，防范兽人劫'],
    'B52-293': [141.7, 601.8, 304, '掠者进攻。尽管百余名矿工保证会提供协助，但他们的工头却说服众人逃入'],
    'B52-318': [141.7, 601.8, 304, '隧道深处躲藏。十名星际战士只能独自防守矿场入口，对抗近千名兽人组成'],
    'B52-343': [141.7, 601.8, 304, '的集群。矿入口是绝佳的防守点位，但兽人的数量终究压倒了帝国之拳。阿'],
    'B52-368': [141.7, 601.8, 304, '尔托最后一个倒下：他挥砍着绿皮，巨大的风暴盾上嵌满了无数独头弹的弹'],
    'B52-393': [141.7, 323.8, 304, '痕，直到最后一刻仍未退却。'],
    'B52-451': [173.8, 388.0, 345, '阿莱罗克斯的重击者(帝国之拳)'],
    'B52-487': [169.8, 601.8, 304, '清理格雷奇巢都期间，阿莱罗克斯连长曾佩戴这副重型手套。当时巢都'],
    'B52-512': [141.7, 601.8, 304, '被恶魔侵染，近半数工人被杀，阿莱罗克斯本人掐死了主导这场血腥屠戮的'],
    'B52-537': [141.7, 211.7, 304, '恐虐先驱。'],
    'B53-63': [68.0, 202.0, 345, '暴雪之齿(太空野狼)'],
    'B53-99': [64.0, 496.0, 304, '太空野狼部署阻击虫巢舰队贝希摩斯的分支部队时，由大狼罗根·格里'],
    'B53-124': [36.0, 496.0, 304, '姆纳尔亲自率领的前锋小队遭了伏：数百只贪食的生物兵器从他们身后的地'],
    'B53-149': [36.0, 496.1, 304, '面破土而出，将小队团团围住。狼卫们为护卫主君奋战不休，一名叫拉拉夫'],
    'B53-174': [36.0, 496.1, 304, '的狼卫跃上一头庞大的特里贡挖掘虫后背，用霜刃割开了它的喉咙。拉拉夫'],
    'B53-199': [36.0, 344.0, 304, '伤重不治，但他的行动让援军及时赶到大狼身边。'],
    'B53-282': [68.0, 202.0, 345, '黑雪护符(太空野狼)'],
    'B53-318': [64.0, 496.0, 304, '当一支兽人Waaagh!劫掠殖民密集的冰世界乔特时，是太空野狼扭转了'],
    'B53-343': [36.0, 496.1, 304, '战局。据说当时数千辆燃烧的兽人载具冒出的煤灰与污烟将雪地本身染成了'],
    'B53-368': [36.0, 496.0, 304, '黑色。黑雪护符中封存了几粒那日被染黑的冰晶，常年保持冻结温度，作为'],
    'B53-393': [36.0, 148.0, 304, '那场大胜的纪念。'],
    'B53-451': [68.0, 169.8, 345, '天击(风暴守卫)'],
    'B53-487': [64.0, 496.1, 304, '天击是一把独特的动力武器，被打造为重矛形态。风暴守卫母星的原住'],
    'B53-512': [36.0, 496.1, 304, '民部落首选萨克里斯双刃大剑，但大规模会战中常配盾使用长矛，这把圣物'],
    'B53-537': [36.0, 496.0, 304, '是为湿墨西斯事件前的一位受人敬仰的战团长打造的，其名现已失传。他的'],
    'B53-562': [36.0, 372.0, 304, '武器留存至今，是技艺精湛的战士可持有的醒目象征。'],
    'B54-63': [173.8, 339.8, 345, '乌里安的厄运(极限战士)'],
    'B54-99': [169.8, 601.8, 304, '虫巢舰队贝希摩斯入侵奥特拉玛时，乌里安是极限战士第一连的荣誉成'],
    'B54-124': [141.7, 601.8, 304, '员，驻守马库拉格防御战的北极要塞。他在外城墙作战直到城墙被突破，风'],
    'B54-149': [141.7, 601.8, 304, '暴爆矢枪在泰伦虫群中收割了惨重战果；他死守发射井大门直到被突破，又'],
    'B54-174': [141.7, 601.8, 304, '摆倒了无数生物兵器；幸存防御者不断向后撤入地下墓穴，他仍在其中奋战。'],
    'B54-199': [141.7, 601.8, 304, '他一轮接一轮地射击，每一发都精准命中，直到弹药耗尽，才冲入近战被围'],
    'B54-224': [141.7, 169.7, 304, '歼。'],
    'B54-307': [173.8, 323.8, 345, '血查恩之颚(极限战士)'],
    'B54-343': [169.8, 589.8, 304, '血查恩之颚是战术小队军士库里尔在安戈次星区一场争夺关键农业世'],
    'B54-368': [141.7, 601.8, 304, '界的战争中使用的链锯剑。身着暗色盔甲的混沌星际战士发动突袭，刺杀了'],
    'B54-393': [141.7, 601.8, 304, '库里尔的连长，库里尔挺身接替指挥突击部队。随着冲突升级，库里尔与来'],
    'B54-418': [141.7, 601.8, 304, '自赤狼、奥拉尔之子战团的盟友协同作战，展现出了杰出的领导力。他随后'],
    'B54-443': [141.7, 601.8, 304, '被擢升入第一连，原本要晋升连长，却因志愿加入死亡守望而作罢。他的武'],
    'B54-468': [141.7, 323.8, 304, '器是一位伟大指挥官的印记。'],
    'B55-63': [36.0, 144.5, 389, '死亡守望圣物'],
    'B55-151': [68.0, 148.3, 345, '凶兆占仪'],
    'B55-187': [64.0, 496.1, 304, '凶兆占卜仪由灰骑士战团的技术先知打造。这是一台经过大幅改造的鸟'],
    'B55-212': [36.0, 496.1, 304, '卜仪扫描仪，几乎认不出原设备的模样。上面添加了奇怪的附件，进行了细'],
    'B55-237': [36.0, 496.1, 304, '微的改动，并举行了七次侦测仪式来祝圣该占卜仪。其结果是一件能够以相'],
    'B55-262': [36.0, 496.1, 304, '当高的精度探测附近恶魔的恶意灵光的设备，甚至在极少数情况下，还能预'],
    'B55-287': [36.0, 496.1, 304, '测即将到来的亚空间裂隙。然而，这件占卜仪出现在死亡守望的金库中并非'],
    'B55-312': [36.0, 496.1, 304, '得到灰骑士的祝福，因为他们完全不知道死亡守望拥有它。相反，他们认为'],
    'B55-337': [36.0, 496.0, 304, '它落入了怀言者混沌星际战士的肮脏之手，多年来一直在积极寻找回收它。'],
    'B55-362': [36.0, 456.0, 304, '如果该物品的真实位置被揭露，将对战团间的关系造成极大的损害。'],
    'B56-63': [173.8, 238.0, 345, '腐蚀弯刀'],
    'B56-99': [169.8, 601.8, 304, '这把华丽的弧形刀刃是一件备受尊崇的圣物，已在死亡守望服役了无数'],
    'B56-124': [141.7, 601.8, 304, '个世纪。然而，大约五十年前，它被用来对抗虫巢舰队达贡逼近的虫群，并'],
    'B56-149': [141.7, 601.8, 304, '被刺入了一只毒烟虫的剧毒血肉中。战斗之后，人们发现泰伦虫族生物的酸'],
    'B56-174': [141.7, 601.8, 304, '血正在侵蚀刀刃，削弱其结构。所有清洁弯刀并阻止腐蚀的尝试都失败了，'],
    'B56-199': [141.7, 601.8, 304, '因为酸液已经渗透到了分子层面。于是战团的圣器匠师制作了一个刀鞘，只'],
    'B56-224': [141.7, 449.8, 304, '要刀刃留在鞘内未拔出，就能使其保持静止状态。'],
    'B56-249': [169.8, 601.8, 304, '此后在极少数场合，这把弯刀曾被用于战斗，而嵌入的生化酸液对其受'],
    'B56-274': [141.7, 601.8, 304, '害者造成了迅速而恐怖的伤害。然而，即使离开静止刀鞘几分钟，也会使刀'],
    'B56-299': [141.7, 323.8, 304, '刃不可避免的崩解更近一步。'],
    'B56-407': [173.8, 270.1, 345, '德拉戈斯之拳'],
    'B56-443': [169.8, 601.8, 304, '兄弟德拉戈斯在与兽人、灵族乃至星际战士叛军的战斗中取得了巨大成'],
    'B56-468': [141.7, 601.8, 304, '功，他总是寻找装甲最厚的目标，用自己的组合热熔枪和强大的动力拳套亲'],
    'B56-493': [141.7, 601.8, 304, '自摧毁它们。战斗马车、重力坦克甚至无畏机甲都成为了他的战绩。然而，'],
    'B56-518': [141.7, 601.8, 304, '德拉戈斯从不满足于他的武备性能。每次交战之后，他都会回到战团的锻炉，'],
    'B56-543': [141.7, 601.8, 304, '恳求技术军士进行调整和改装。技术军士抗议说这样的摆弄会冒犯机魂，但'],
    'B56-568': [141.7, 601.8, 304, '鉴于德拉戈斯在战场上的胜利，他的愿望通常得到了满足。他的痴迷终于在'],
    'B56-593': [141.7, 601.8, 304, '他攻击一台兽人无畏机甲时，过载的热熔枪在他手中爆炸而告终。他的动力'],
    'B56-618': [141.7, 407.8, 304, '拳套连同他被炸烂的尸体一起被完整回收。'],
    'B57-63': [68.0, 212.6, 345, '克里克斯链锯长柄刀'],
    'B57-99': [64.0, 496.1, 304, '克里克斯链锯长柄刀将一把长长的、弯曲的双手刀刃的威力与链锯武器'],
    'B57-124': [36.0, 493.1, 304, '切割边缘上的撕裂齿相结合。该设计是在凯弗兰IX技术分裂期间，由克里'],
    'B57-149': [36.0, 496.1, 304, '克斯星系中一个未经批准的锻炉综合体秘密生产的。模板随后被宣布为不安'],
    'B57-174': [36.0, 442.0, 304, '全，并被移入机械教的静止金库。据信这是现存最后的实际成品。'],
    'B57-232': [93.5, 173.8, 345, '号等离子枪'],
    'B57-268': [64.0, 496.0, 304, '在死亡守望军械库金库中标号为438的武器是一把古老的、大叛乱前设'],
    'B57-293': [36.0, 496.0, 304, '计的等离子枪。它的枪口外壳明显不同于后来的型号，并且冷却管道外露。'],
    'B57-318': [36.0, 496.0, 304, '虽然这把枪无疑是一种强大的武器，但其来源完全未知。因此，许多死亡守'],
    'B57-343': [36.0, 470.0, 304, '望成员拒绝考虑使用它，担心它曾落入叛徒之手，沾染了兄弟的鲜血。'],
    'B57-426': [68.0, 164.4, 345, '普莱西安典籍'],
    'B57-462': [64.0, 496.0, 304, '普莱西安典籍由机械教的一位高级技术牧师创造，作为某些档案、模板'],
    'B57-487': [36.0, 496.0, 304, '和古代知识的便携源泉。即使对于训练有素的眼睛来说，这些信息也是一堆'],
    'B57-512': [36.0, 496.1, 304, '看似随机的集合，没有简单的导航方式，因此需要大量研究才能获取与特定'],
    'B57-537': [36.0, 496.1, 304, '任务相关的任何内容。事实上，只有那些对机魂和引擎知识有广泛了解的人'],
    'B57-562': [36.0, 496.1, 304, '才有希望理解其中包含的信息。然而，有耐心和适当技能的人可以在数据核'],
    'B57-587': [36.0, 204.0, 304, '心中找到非常有用的秘密。'],
    'B58-63': [173.8, 286.2, 345, '圣苏莱赫的救赎'],
    'B58-99': [169.8, 589.8, 304, '一支驻扎在偏远的圣苏莱赫殖民地的死亡守望杀戮小队在一次兽人劫'],
    'B58-124': [141.7, 601.8, 304, '掠部队攻击时卷入了战斗。星际战士们推迟了撤离和完成任务的时间，选择'],
    'B58-149': [141.7, 601.8, 304, '加入防御。来自帝国之拳战团的毁灭者兄弟弗罗修斯，在他钟爱的重型爆矢'],
    'B58-174': [141.7, 601.8, 304, '枪的伴随下，部署在帝国圣殿的最高塔楼上，而其他人则留在下面。由于塔'],
    'B58-199': [141.7, 601.8, 304, '楼上精准火力的毁灭性扫射，兽人被击败了，但杀戮小队的其他成员却全部'],
    'B58-224': [141.7, 601.8, 304, '阵亡。返回埃里奥克后，弗罗修斯因留守战斗的决定受到了严厉训斥。时至'],
    'B58-249': [141.7, 575.8, 304, '今日，他的重型爆矢枪仍然是荣誉的象征，但也代表着对命令的漠视。'],
    'B58-332': [173.8, 222.0, 345, '纪念盾'],
    'B58-368': [169.8, 601.8, 304, '大约四百年前，死亡守望参与了针对方舟世界乌斯维的灵族的行动。这'],
    'B58-393': [141.7, 601.8, 304, '些异形一直在斯林纳暗流星团发动突袭，然后在军事力量动员之前消失。然'],
    'B58-418': [141.7, 601.8, 304, '而，当一支杀戮小队获得了关于即将到来的攻击的情报后，战团得以设下陷'],
    'B58-443': [141.7, 601.8, 304, '阱。下一次灵族突袭遇到的不是混乱的卫队士兵，而是一支由黑甲星际战士'],
    'B58-468': [141.7, 601.8, 304, '组成的大部队。大多数袭击者被斩杀，少数幸存者消失回了他们的网道传送'],
    'B58-493': [141.7, 601.8, 304, '门。为了纪念这场压倒性的胜利，一面战斗盾被制作出来，上面镶嵌了许多'],
    'B58-518': [141.7, 601.8, 304, '从倒下的异形身上缴获的、颜色深邃的大颗宝石。这面盾牌必定极大地冒犯'],
    'B58-543': [141.7, 601.8, 304, '了乌斯维的灵族，因为在随后的岁月里，发生了多次攻击，显然旨在夺取盾'],
    'B58-568': [141.7, 491.8, 304, '牌并杀死持有者。到目前为止，所有这些尝试都失败了。'],
    'B59-63': [68.0, 180.5, 345, '科雷乌斯的救赎'],
    'B59-99': [64.0, 496.1, 304, '死亡守望兄弟科雷乌斯正在搜寻关于一名被称为“马利斯女士”的高级'],
    'B59-124': [36.0, 496.0, 304, '黑暗灵族的信息时被捕，他的任务因一个假线索而失败。在一位海蒙库鲁斯'],
    'B59-149': [36.0, 496.1, 304, '大师的地牢中遭受了数周骇人听闻的酷刑之后，折磨者将科雷乌斯绑在一艘'],
    'B59-174': [36.0, 496.1, 304, '重力飞船上，强迫他观看一次对一支星际战士部队发起的、可怕而毁灭性的'],
    'B59-199': [36.0, 496.0, 304, '突然袭击。当另一位战斗兄弟被拖上飞船(昏迷不醒)时，科雷乌斯挣断了束'],
    'B59-224': [36.0, 496.1, 304, '缚，抓起新受害者的战斗刀。他将刀刃深深刺入海蒙库鲁斯的心脏，然后跳'],
    'B59-249': [36.0, 496.1, 304, '到了地上。数小时后，他被星际战士侦察兵发现，仍然紧握着那把武器，最'],
    'B59-274': [36.0, 496.1, 304, '终回到了埃里奥克。与此同时，那把战斗刀被黑暗灵族血管中流淌的任何邪'],
    'B59-299': [36.0, 496.1, 304, '恶混合物所玷污。现在，哪怕是最轻微的划伤也会引起噩梦般的幻象和极度'],
    'B59-324': [36.0, 78.0, 304, '痛苦。'],
    'B59-382': [68.0, 148.3, 345, '布兰托颅骨'],
    'B59-418': [64.0, 496.0, 304, '这个伺服头骨与众不同之处在于它是围绕一名星际战士的头骨建造的，'],
    'B59-443': [36.0, 496.0, 304, '三个服役钉清晰嵌入额头。兄弟布兰托是一名技艺高超的追踪者和神射手，'],
    'B59-468': [36.0, 496.1, 304, '他现在的状态使他能够继续为死亡守望服务。该头骨配备了一个低噪音反重'],
    'B59-493': [36.0, 496.0, 304, '力单元和各种瞄准镜及战术传感器。因此，它在秘密侦察中被证明极为有用，'],
    'B59-518': [36.0, 204.0, 304, '经常被申领用于野外任务。'],
    'B60-63': [173.8, 238.0, 345, '三焰腕甲'],
    'B60-99': [169.8, 589.8, 304, '这只腕甲是由一位曾在现今俄耳甫斯突出部服役的技术军士锻造并首'],
    'B60-124': [141.7, 601.8, 304, '次穿戴的。死亡守望长期以来一直使用射击选择器来应对异形层出不穷的怪'],
    'B60-149': [141.7, 601.8, 304, '异设计。这款前臂安装的喷火器体现了同样的理念：将二氢钷素的可变供给'],
    'B60-174': [141.7, 561.7, 304, '送入一个三叉点火腔，从而实现了这种稀有燃料消耗方式的多样性。'],
    'B61-63': [237.8, 294.1, 304, '战团圣物'],
    'B62-63': [329.5, 413.9, 304, '死亡守望圣物'],
}

# The WPS exporter stores some italic text and headings only as image
# fragments. These lines retain PDF keys (chapter + page + y), left/right
# edges in points, and bitmap height to allow independent visual review.
# When a bookmark supplies the complete bilingual title it takes precedence.
if __name__=='__main__':
    write_files(TRANSCRIPTION)
