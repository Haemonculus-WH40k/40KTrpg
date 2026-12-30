"""The seven Chinese Black Crusade supplements and two stand-alone Word sources.

Build with PyMuPDF 1.26.5 and python-docx 1.2. The document outline is the
authority for section boundaries. Layout-based line joining is separate from
the grid extraction. All positions in the audit data are physical PDF pages.
"""
from __future__ import annotations
from collections import Counter, defaultdict
from html import escape, unescape
import json
from pathlib import Path
import re
import sys

BASE = Path(__file__).resolve().parents[2]
SRC, TMP = BASE/'黑色远征', BASE/'tmp/bcsupp'
DEPS = BASE/'黑暗异端/chm-work/stable-deps'
if DEPS.is_dir():
    sys.path.insert(0, str(DEPS))
import fitz
import docx

BOOKS = [
    ('命运之书1.0', '命运之书', '呆瓜', 146),
    ('鲜血之书1.0', '鲜血之书', '呆瓜', 141),
    ('纵欲之书1.0', '纵欲之书', '呆瓜', 147),
    ('腐烂之书_1.1', '腐烂之书', '疯狂周博士', 88),
    ('破碎的锁链', '破碎的锁链', '呆瓜', 1),
    ('荣耀之敌（附加模组）', '荣耀之敌', '疯狂周博士', 1),
    ('*Contacts_translated_DeepSeek', '束缚契约', 'DeepSeek 机翻', 1),
]
MAPS = {(2, 154): ('s_map1.jpg', '普塞达诺的领地'), (5, 10): ('s_map2.jpg', '哭泣大厅')}
# Page splits that divide a single table, and the two boxes on one page.
CONT = {0: {42, 98, 142}, 1: {39, 45, 56, 60, 118, 138, 149},
        2: {36, 38, 42, 44, 65, 73, 85, 86}, 3: {18, 24, 33, 38, 56, 63}}
SPLIT_ROW = {(1, 138), (1, 149), (3, 56)}
SPLIT_STAT = {(2, 51), (2, 108), (2, 114)}
FIELD = re.compile(r'^([†*• ]*[\u3400-\u9fffA-Za-z0-9（）()‘’、\u00b7＋+ −\-]{1,24}[：:])')
e = escape

def plain(s):
    return re.sub(r'[\s\u00ad]+', '', s)

def safe(s):
    return re.sub(r'[\x00-\x1f\ufffd]+', ' ', s).strip()

def label(s):
    s = s.strip()
    m = FIELD.match(s)
    return '<b>'+e(m[0])+'</b>'+e(s[m.end():]) if m else e(s)

def join(a, b):
    if not a or not b:
        return a or b
    gap = re.match('[a-zA-Z]', b) and re.search('[a-zA-Z,]$', a)
    return a + (' ' if gap else '') + b

def nice(s):
    return re.sub(r'(?<=[\u3400-\u9fff）])(?=[A-Z])', ' ', re.sub(r'\s+', ' ', s)).strip()

def emit(pages, book, source, credit, a, b, title, body, gm=False, info=''):
    if not body:
        return
    if book=='腐烂之书' and title.startswith('被附身的异端'):
        title+=' · 起源' if a==36 else ' · 能力与控制'
    pages.append(dict(group='GM 工具及资料' if gm else '扩展规则', book=book,
                      title=nice(title), file=f's{len(pages)+1:03}.html',
                      html='\n'.join(body), source=source, credit=credit,
                      pages=str(a) if a==b else f'{a}–{b}', info=info))

def raw_lines(page):
    out=[]
    for k,block in enumerate(page.get_text('dict', flags=0)['blocks']):
        for l in block['lines']:
            spans = [s for s in l['spans'] if s['text'].strip()]
            if not spans:
                continue
            txt = safe(''.join(s['text'] for s in l['spans']))
            if not txt:
                continue
            s=spans[0]
            out.append(dict(t=txt, x=l['bbox'][0], w=l['bbox'][2], y=l['bbox'][1],
                            z=s['origin'][1], b=k, bold=any('Bold' in s['font'] for s in spans),
                            sz=round(max(s['size'] for s in spans),1), cn=s['font']))
    return out

def grid(i, n, p):
    """Use drawn borders as cell boundaries. Rejoin actual word-wrapped cells."""
    if not p.get_drawings():
        return []
    result=[]
    for t in p.find_tables(strategy='lines').tables:
        x,y,w,h=t.bbox
        if w-x<120 or (t.col_count==3 and t.row_count==3 and i==0):
            continue   # decorative text box, or glyph stroke misread as a cell
        rows=[[safe((c or '').replace('\n', '')) if c is not None else None
               for c in r] for r in t.extract()]
        if (i,n)==(2,131) and len(rows)==4:
            # The last line of prose shares the top border.
            rows=[r[:10] for r in rows[1:]]
            y=t.rows[1].cells[0][1]
        if (i,n)==(0,46) and len(rows[0])==30:
            rows=[[v for v in r if v] for r in rows]
        result.append(dict(y=y,h=h,rows=rows))
    return sorted(result,key=lambda t:t['y'])

def source(i, f, doc):
    # PDF line and graphic analysis is expensive, especially on the fourth volume.
    m=f.stat()
    cache=TMP/f'cache{i}.json'
    key=[f.name,m.st_size,m.st_mtime_ns,fitz.VersionBind,3]
    if cache.exists():
        old=json.loads(cache.read_text(encoding='utf8'))
        if old['key']==key:
            return old['pages']
    pp=[(raw_lines(p),grid(i,n,p) if i<6 else []) for n,p in enumerate(doc,1)]
    cache.write_text(json.dumps(dict(key=key,pages=pp),ensure_ascii=False),encoding='utf8')
    return pp

def stats(c):
    if re.fullmatch(r'\d{3,4}', c):
        return '<sup>'+e(c[:-2])+'</sup>'+e(c[-2:])
    return e(c)

def simple(rows, cap='', stat=False):
    """Retain horizontal merges. Compress wide grid by repeating each pair of fields."""
    if not rows:
        return ''
    n=max(map(len,rows))
    if n>=7 and not stat and len(rows)>1:
        head=[cell for cell in rows[0] if cell is not None]
        if all(len([v for v in r if v is not None])==len(head) for r in rows[1:]):
            # One-column profile, one record per row. Preserve the original
            # name-column label when folding the grid for a narrow CHM pane.
            s=['<table><caption>'+e(cap)+'</caption>'] if cap else ['<table>']
            for row in rows[1:]:
                vals=[c for c in row if c is not None]
                s.append('<tr><th colspan="2">'+e(head[0])+'　'+e(vals[0])+'</th></tr>')
                s.append('<tr><td colspan="2">'+'　'.join('<b>'+e(a)+'</b> '+e(b or '—')
                            for a,b in zip(head[1:], vals[1:]))+'</td></tr>')
            return ''.join(s)+'</table>'
    if stat:
        # A separate five-column band for each half keeps three-digit bonus values legible.
        s=['<table><caption>'+e(cap)+'</caption>']
        for j in (0,5):
            for r,tag in zip(rows,('th','td')):
                s.append('<tr>'+''.join(f'<{tag}>'+stats(c or '')+f'</{tag}>' for c in r[j:j+5])+'</tr>')
        return ''.join(s)+'</table>'
    s=['<table>']
    if cap:
        s.append('<caption>'+e(cap)+'</caption>')
    for j,r in enumerate(rows):
        tag='th' if j==0 else 'td'
        s.append('<tr>')
        for pos,v in enumerate(r):
            if v is None:
                continue
            k=pos+1
            while k<len(r) and r[k] is None:
                k+=1
            attr=f' colspan="{k-pos}"' if k-pos>1 else ''
            s.append(f'<{tag}{attr}>'+e(v)+f'</{tag}>')
        s.append('</tr>')
    return ''.join(s)+'</table>'

# These differences are visible in the actual original profile strips;
# preserve the printed Chinese values and give a separate reading for play.
PROFILE_CONFLICTS={
    'Korvaskan Mutant (Troop)': '英文版的 BS 为 31，敏捷加值为 8。中文译本的 BS 为 41。',
    'Necron Lord (Master)': '英文版从 WS 到 Inf 依次为 55、50、55、55、35、50、35、60、35、—，力量和坚韧加值均为 11。中文译本从敏捷栏起有错位。',
    'Weirdboy (Elite)': '英文版力量为 35，力量加值 5，坚韧加值 7。中文译本力量为 34。',
    'Ravenous Maw (Troop)': '英文版意志为 15，中文译本意志为 35。',
    '巨型青蝇群（基础）': '英文版的力量为 05，中文译本力量为 01。',
    '大虱（基础）': '英文原卡将上标 8 印在力量栏，中文译本列在坚韧栏。原卡的坚韧加值及特质另见正文，建议由 GM 综合裁定。'
}

def compare_profiles(i,title,doc,nodes):
    """Restore omitted *printed* superscripts, never computed ones, after
    matching all ten stats in the English profile. Report disagreements."""
    if i>3:
        return []
    cache=TMP/f'english{i}.json'
    f=next(SRC.glob(f'BC0{i+4}*.pdf'),None)
    if not f:
        return []
    key=[f.name,f.stat().st_size,f.stat().st_mtime_ns,fitz.VersionBind]
    data=json.loads(cache.read_text(encoding='utf8')) if cache.exists() else {}
    if data.get('key')!=key:
        profiles=[]
        with fitz.open(f) as original:
            for n,p in enumerate(original,1):
                arr=raw_lines(p)
                for h in [l for l in arr if l['t']=='WS']:
                    vals=[l for l in arr if h['x']-5<=l['x']<=h['x']+212 and
                          10<=l['z']-h['z']<=27 and re.fullmatch('[0-9–—_ -]+',l['t']) and l['sz']>8]
                    digits=''.join(plain(l['t']) for l in sorted(vals,key=lambda l:l['x'])).replace('–','-').replace('—','-')
                    # The glyph baseline of a bonus is ten points above that of the statistic.
                    additions={}
                    for l in arr:
                        if (h['x']-8<=l['x']<h['x']+220 and 1<=l['z']-h['z']<=19 and
                                l['sz']<=8 and l['t'].strip('()').isdigit()):
                            col=round((l['x']-h['x']+2)/21.3)
                            if 0<=col<10:
                                additions[str(col)]=l['t'].strip('()')
                    profiles.append([n,digits,additions])
        data={'key':key,'profiles':profiles}
        cache.write_text(json.dumps(data,ensure_ascii=False),encoding='utf8')
    decisions=[]
    for node in nodes:
        rows=node.get('rows',[])
        if not (len(rows)==3 and len(rows[1])==10 and rows[1][0].upper()=='WS'):
            continue
        name=rows[0][0]
        stats=rows[2]
        code=''.join(z[-2:] if z[-2:].isdigit() else '--' for z in stats)
        matches=[(n,vals) for n,digits,vals in data['profiles'] if digits==code]
        if name in PROFILE_CONFLICTS:
            node['annotation']=PROFILE_CONFLICTS[name]
            continue
        if not matches or len({str(b) for n,b in matches})>1:
            continue
        n,adds=matches[0]
        for key,bonus in adds.items():
            j=int(key)
            if len(stats[j])==2 and stats[j].isdigit():
                stats[j]=bonus+stats[j]
                decisions.append([title,node['n'],name,n,ATTR[j],bonus])
    return decisions

def grid_html(rows):
    r=[row[:] for row in rows]
    if len(r)==3 and len(r[1])==10 and r[1][0].upper()=='WS':
        return simple(r[1:],r[0][0],stat=True)
    if r[0][0]=='Table 2–9: 真名要素表':
        cap=r[0][0]+' · '+r[1][2]
        return ''.join(simple([[r[2][0]]+r[2][j:j+5]]+[[row[1]]+row[j:j+5] for row in r[3:]],cap)
                       for j in [2,7])
    parts=[];group=[];cap=''
    for row in r:
        filled=[v for v in row if v is not None]
        if len(filled)==1:
            if group:
                parts.append(simple(group,cap))
                group=[];cap=''
            if filled[0].startswith(('†','*','穿越危险区域')):
                parts.append('<p>'+e(filled[0])+'</p>')
            else:
                cap=(cap+' · ' if cap else '')+filled[0]
        elif row[0] in ('名称','1D10 Roll') and group:
            parts.append(simple(group,cap))
            cap='';group=[row]
        else:
            group.append(row)
    if group:
        parts.append(simple(group,cap))
    elif cap:
        parts.append('<p>'+e(cap)+'</p>')
    return ''.join(parts)


def layout(i,n,ls,tables):
    """Put floating sidebars at their printed height before paragraph detection."""
    out=[]
    for tb in tables:
        inside=[l for l in ls if tb['y']-1<=l['y']+l['sz']/2<=tb['h']+.5]
        a=Counter(plain(''.join(x['t'] for x in inside)))
        b=Counter(plain(''.join(c or '' for row in tb['rows'] for c in row)))
        if a!=b:
            raise ValueError(('table mismatch',i,n,a-b,b-a))
        ls=[l for l in ls if l not in inside]
        out.append(dict(y=tb['y'], z=tb['y'], rows=tb['rows'],t='',n=n))
    # Most blocks are single-column, even when the text stream places short
    # sidebar lines at the end of the page. Merge adjacent runs on a baseline.
    lines=[]
    for l in sorted(ls,key=lambda l:l['z']):
        if lines and abs(l['z']-lines[-1][0]['z'])<3.5:
            lines[-1].append(l)
        else:
            lines.append([l])
    for run in lines:
        run.sort(key=lambda l:l['x'])
        item=run[0].copy()
        for l in run[1:]:
            delim='　' if l['x']-item['w']>=20 else ' '
            item.update(t=item['t']+delim+l['t'],w=l['w'],sz=max(item['sz'],l['sz']),
                        bold=item['bold'] or l['bold'])
        item['n']=n
        out.append(item)
    if (i,n) in MAPS:
        out.append(dict(y=0,z=0,t='',n=n,img=MAPS[i,n]))
    return sorted(out,key=lambda l:l['z'])

def pdf_nodes(i,doc,pp):
    toc=defaultdict(list)
    for lev,t,n in doc.get_toc():
        toc[n].append(t)
    allnodes=[]
    for n,(ls,tables) in enumerate(pp,1):
        nodes=layout(i,n,ls,tables)
        if n in CONT.get(i,()):
            last=next(node for node in reversed(allnodes) if 'rows' in node)
            other=next(node for node in nodes if 'rows' in node)
            nodes.remove(other)
            last['end']=n
            if (i,n) in SPLIT_ROW:
                last['rows'][-1][-1]+=other['rows'].pop(0)[-1]
            last['rows'].extend(other['rows'])
        if (i,n) in SPLIT_STAT:
            caption=allnodes.pop()
            assert caption['t']
            nodes[0]['rows'].insert(0,[caption['t']])
        if (i,n)==(0,87) and allnodes[-1]['t'].startswith('表3-2'):
            nodes[0]['rows'].insert(0,[allnodes.pop()['t']])
        while nodes:
            l=nodes.pop(0)
            if l.get('sz',0)>=15:
                if l['sz']==42 or (i,n)==(3,1):
                    continue
                title=toc[n].pop(0)
                while plain(l['t'])!=plain(title):
                    l['t']+=' '+nodes.pop(0)['t']
                l.update(t=title,level=1)
            allnodes.append(l)
        if toc[n]:
            raise ValueError(('missing bookmark',n,toc[n]))
    return allnodes

def heading(i,l):
    if 'level' in l:
        return l['level']
    s=l['t']
    if not s or re.match(r'^[\d•†★◆“—「「\*]',s) or s.endswith(('：',':','。','……')) or len(s)>96:
        return 0
    if s.startswith(('玩家角色武器训练与武器伤害','NPC 的恶名','NPC 武器训练','启用太空死灵','使用太空死灵物品','一直都是他们！',
                     '符文武器Rune','符文武器规则Rune','制造符文武器Creating','逃离钢铁牢笼','创建新坐骑Creating','冒险的开始Beginning',
                     '第一阶段的战斗Combat','第二阶段的战斗Combat','第三阶段的战斗Combat','梅西亚的白昼变异体','梅西亚的暗夜变异体',
                     '梅西亚钻探游牧民Messian','诅咒之石The','卡利克斯大屠杀The','宏炮甲板Gun','船员的命运The Fate','底舱鼠Bilge',
                     '你知道我是谁吗？Do you','号召武装Call to')):
        return 2
    if i==2 and l['n']==48 and '：' in s or i==0 and s in ('Malleus','Acting Governor'):
        return 0
    if l['sz']>=11.9 and '。' not in s and not ('：' in s and len(s)>45):
        return 2
    if l['bold'] and len(s)<68 and re.search(r'[A-Za-z]{3,}',s) and \
            not re.search(r'[:：。！？]|[，、；;]|[0-9]d[0-9]',s) and s[0] not in '《（(':
        return 3
    return 0

def hierarchy(i,title,subhead,x,kind):
    """Most headings in Blood have identical font size regardless of
    nesting. Keep peers together according to the actual section subject."""
    name=x['t']
    if i==0:
        if title.startswith('命运之器'):
            return 2 if name.startswith(('远程武器','近战武器','特殊弹药','盔甲Armour','力场','战备与装备')) else 3
        if title.startswith('扩展仪式'):
            return 2 if name.startswith('新的仪式') else 3
        if title.startswith('命运之主的仆从'):
            return 2 if name.startswith(('恶魔Daemon','凡人Mortal')) else 3
        if x['n']==25:
            return 3 if name.startswith(('混沌星际战士','人类Humans')) else 2
    if i==1:
        if title.startswith('屠杀的仆人'):
            return 2 if name.startswith(('恶魔Daemon','凡人Mortal')) else 3
        if title.startswith(('恶魔武器','铠甲与铠甲','力场','战争装备','恐虐信徒','扩展仪式','第二章：黎明')):
            return 2
        if title.startswith('骑兵'):
            return 2 if name.startswith(('向荣耀骑行','战斗Com','坐骑的新特','坐骑简介','创建新坐骑')) else 3
        if title.startswith('传承武器'):
            if name.startswith(('传承武器','起始传承','提升传承','遗产武器的所有权','遗产武器与双武器','摧毁遗产')):
                return 2
        if title.startswith('进阶集群'):
            return 2 if name.startswith(('集群与人类','额外的集群','战斗行动','集群特质')) else 3
        if title.startswith('大规模战斗'):
            return 2 if name.startswith(('进行大规模','叙述方法','编队方法','胜利与失败','关键事件','胜利点','战斗与契约')) else 3
        if title.startswith(('熔炉魔域','弗里亚','库尔斯','梅西亚','祖尔特','塔拉克斯的战月')):
            return 3 if subhead.startswith(('恶魔引擎D','熔炉魔域的')) else 2
        if title.startswith('第四章'):
            return 3 if name.startswith('致力于') else 2
        if title.startswith('第一章：漫'):
            return 2 if name.startswith(('进入荒地','开阔的荒地','乔格斯特恩','矿石兵团','轻蔑之众')) else 3
        if title.startswith('第三章：曙'):
            return 2 if name.startswith(('血色黎明第','卡哈-','钻探贵族','选择','结局','后果')) else 3
        if title.startswith('NPC'):
            return 3 if subhead.startswith('本土生命') else 2
    if i==2:
        if title.startswith('纵欲的军械库'):
            return 2 if name.startswith(('远程武器','音波武器','近战武器','特种弹药','护甲与武器','作战装备与','药品与消耗','活坐骑','坐骑档案')) else 3
        if title.startswith('扩展的仪式'):
            return 2 if name.startswith(('新的仪式','扩展仪式与','神圣数字','真名')) else 3
    return kind

def line_merge(a,b):
    if a is None or b['n']>a['n']+1 or a.get('kind')!='p':
        return False
    if b['n']==a['n'] and b['z']-a['z']>24.1:
        return False
    if re.match(r'^(?:先决条件|类型|子类型|别名|持续(?:时间)?|范围|灵能聚焦|描述|动作|效果|价值|要求|代价|失败的代价|移动|护甲|承伤|技能|天赋|特性|武器|装备|初始.{0,5})[:：]',b['t']) or b['t'].startswith(('•','†','◆','★','*')):
        return False
    if a['t'].endswith(('：',':','！','？','。','”','）”','……','。」','……」')):
        return False
    if a['t'].startswith(('——','“','—')) and not a['t'].endswith(('，','、')):
        return False
    return a['w']>=474 or a['w']-a['x']>=355

def render(i,f,pages,doc,nodes):
    _,book,credit,gm=BOOKS[i]
    current=None
    level=1;pending=None
    for j,x in enumerate(nodes):
        kind=heading(i,x)
        if 'rows' in x:
            item=grid_html(x['rows'])
            if 'annotation' in x:
                item+='<p class="alert"><b>原版对照</b>　'+e(x['annotation'])+'</p>'
        elif 'img' in x:
            file,alt=x['img']
            item=f'<p class="map"><a href="{file}"><img src="{file}" alt="{alt}，点击查看原尺寸" style="max-width:100%;height:auto"></a></p>'
        elif kind==1:
            if current and not current['body']:
                # A chapter may initially contain only headings. Keep both
                # source titles at the beginning of the first substantive page.
                current['t']+=' · '+x['t']
                continue
            if current:
                emit(pages,book,f.name,credit,current['n'],current['end'],current['t'],
                     current['body'],current['gm'],current['info'])
            current=dict(t=x['t'],n=x['n'],end=x['n'],body=[],gm=x['n']>=gm,
                         info='章、节按中文 PDF 书签定位。表格按坐标及跨页关系重建，已核对表内字符。')
            if i==3 and x['n']==2:
                current['n']=1
                current['body'].append('<p class="alert">中文 v1.1 由译者序进入第二章，第一章未收录。属性表中的上标为加值。</p>')
            if i<3 and x['n']==1:
                current['body'].append('<p class="alert">人物属性表中，原译表缺少的上标加值按英文原卡补入。属性有出入的条目在表后单列原版对照。</p>')
            level=1
            subhead=''
            pending=None
            continue
        elif kind:
            level=min(hierarchy(i,current['t'],subhead,x,kind),level+1)
            if level==2:
                subhead=x['t']
            title=nice(x['t'])
            item=f'<h{level} id="s{j}">{e(title)}</h{level}>'
        else:
            x['kind']='p'
            if line_merge(pending,x):
                x['t']=join(pending['t'], x['t'])
                current['body'].pop()
            item='<p>'+label(x['t'])+'</p>'
        pending=x
        current['body'].append(item)
        current['end']=x.get('end',x['n'])
    if current:
        emit(pages,book,f.name,credit,current['n'],current['end'],current['t'],
             current['body'],current['gm'],current['info'])

def pdf_books(out,pages):
    notes=[]
    for i,(pat,book,credit,gm) in enumerate(BOOKS[:6]):
        f=next(SRC.rglob(pat+'.pdf'))
        with fitz.open(f) as d:
            for (slot,n),(name,alt) in MAPS.items():
                if slot==i:
                    pic=d.extract_image(d[n-1].get_images()[0][0])
                    if pic['ext']=='jpeg':
                        (out/name).write_bytes(pic['image'])
                    else:
                        fitz.Pixmap(pic['image']).save(out/name)
            pp=source(i,f,d)
            nodes=pdf_nodes(i,d,pp)
            notes.extend(compare_profiles(i,book,d,nodes))
            render(i,f,pages,d,nodes)
    (TMP/'supplement-bonuses.json').write_text(json.dumps(notes,ensure_ascii=False,indent=2),encoding='utf8')


def word_books(pages):
    """Use paragraph ids in these editions. Some embedded subheads share a paragraph."""
    for k,f in enumerate((SRC/'扩展仪式.docx', SRC/'bc如何和其他书互动1.0.docx')):
        d=docx.Document(f)
        book=['扩展仪式','使用黑色远征和其他游戏'][k]
        credit=['原稿未列译者（文档作者为戴眼镜的机智胖子）','原稿未列译者'][k]
        heads=[{0:1,38:1,81:1,104:1,13:3,161:3,163:3,165:3,167:3},
               {0:1,4:2,14:2,19:2,20:3,30:3,40:2,46:2,49:2,55:2,58:2,59:3,61:2}][k]
        if not k:
            heads.update({j:2 for j in (3,9,17,23,30,41,48,54,61,67,72,85,91,97,110,115,120,130,137,144,156,160,169)})
        fields={70:0,74:1,78:2,82:3} if k else {}
        breaks={15:'代价（Cost）',40:'新的仪式和祭祀（New Rites and Rituals）',
                106:'窒息黑暗（Choking Darkness）（诅咒）',156:'黑暗庇护'} if not k else {}
        items=[]
        for j,p in enumerate(d.paragraphs):
            s=p.text.strip()
            if not s:
                continue
            if j in fields:
                t=d.tables[fields[j]]
                items.append((j,-1,simple([[c.text.strip() for c in r.cells] for r in t.rows],s)))
                continue
            lev=heads.get(j,0)
            if not k and j in (48,54,61,67,85,156,160):
                end=s.index(' ' if j in (156,160) else '）')+1
                items.append((j,lev,s[:end].strip()))
                s=s[end:].strip()
                lev=0
            if j in breaks:
                before,sep,s=s.partition(breaks[j])
                assert sep
                items.append((j,0,before.strip()))
                if j==15:
                    s=sep+s
                else:
                    items.append((j,2,sep))
            if s:
                items.append((j,lev,s))
        title='';body=[];serial=0;start=0
        def flush(stop):
            if not body:
                return
            emit(pages,book,f.name,credit,f'段 {start+1}',stop,title,body,
                 info='保留 Word 中各段落、表格及原稿的不同译法。段号按含空行的原稿计算。')
        for j,lev,s in items:
            if lev==1:
                flush(j)
                body=[];title=s+{81:' · 附身与绑定',104:' · 诅咒与真名'}.get(j,'');start=j
            elif lev==-1:
                body.append(s)
            elif lev:
                serial+=1
                body.append(f'<h{lev} id="d{serial}">{e(s)}</h{lev}>')
            else:
                for part in re.split(r'\s+(?=•)',s):
                    body.append('<p>'+('• ' if d.paragraphs[j].style.name=='List Paragraph' else '')+
                                label(part)+'</p>')
        flush(len(d.paragraphs))
        text=plain(unescape(re.sub(r'<[^>]*>','',''.join(x['title']+x['html'] for x in pages if x['source']==f.name))))
        for s in [p.text for p in d.paragraphs]+[c.text for t in d.tables for r in t.rows for c in r.cells]:
            assert plain(s).replace('•','') in text.replace('•',''),s[:30]


# Unlike the six typeset translations, PBC08 is a pair of overlapping
# machine-translation layers. Use the column order and original headings,
# repair displaced drop capitals, and keep table data separate from prose.
PBC_HEAD={
    (3,8):'束缚契约 Binding Contracts',(3,13):'Shedding Light',(3,16):'Salvaging Solace',
    (5,13):'卡斯特斯征召兵 The Castus Levy',(7,2):'旋前线 The Spinward Front',
    (8,16):'千眼者，混沌神谕 The Many-Eyed, Oracle of Chaos',
    (9,13):'会见当地人 Meeting Locals',(10,3):'Grens Scadegung',(10,11):'Lericet Slaus',
    (11,7):'Vorrenius Corosz',(12,10):'撞击 The Impact',(12,12):'发生了什么？ What Just Happened?!',
    (13,2):'沿途 Along the Way',(17,9):'新特质与武器特性',(17,10):'本能行为 Instinctive Behaviour',
    (17,12):'亚空间阴影 Shadow in the Warp',(17,14):'节点生物 Synapse Creature',
    (17,16):'泰伦虫族 Tyranid',(17,18):'活体弹药 Living Ammunition',
    (18,10):'使用泰伦武士 Using Tyranid Warriors',
}
PBC_FIXED={
    (3,5):'',(3,6):'',(4,14):'许多个纪元前，',(5,4):'早在安杰文远征结束之前，殖民者',
    (5,5):'',(8,4):'当',(8,5):'',(9,4):'这',(9,5):'',(12,4):'',(12,5):'',
    (15,11):'他们也能尝试为黑暗诸神在这个破碎的世界上建立永久的据点。',
    (16,4):'',(16,5):'',(16,7):'角色成功应对本次冒险中的挑战即可获得经验点。请根据异端如何克服或回避以下各项挑战来酌情授予经验值。',
    (16,13):'角色为毁灭之力效命时，其行为也会积累恶名。每完成一项新任务，其奉献与邪恶事迹的传闻便会散播开来。',
    (16,15):'• 掌控了涅柔斯的仪式（作为团队一员）：+1d5 恶名\n• 独自掌控了涅柔斯的仪式：+2d10 恶名',
    (16,16):'每位成功从涅柔斯手中夺取仪式并幸存下来的异端，都将获得毁灭诸神赐予的以下混沌黑暗恩赐之一。由游戏主持人决定这份礼物是在战场上找到、从涅柔斯的尸体上掠夺，还是由穿过传送门的恶魔亲手赐予。'
}
PBC_REWARD=[
    ['名称','类别','射程','射速','伤害','穿透','弹匣','装填','特殊','重量','可用性'],
    ['符文战斧','近战／投掷','—／8m','—','2d10','0','—','—','毁灭性（4）、污秽','16kg','独特'],
    ['痘毒喷射枪','手枪','35m','S/–/3','1d10+2','0','10','完整','Felling (7)、污秽','7kg','独特'],
    ['扭曲野心之刃','近战','—','—','1d5+1','6','—','—','致残（6）、污秽','3kg','独特'],
    ['不可言说之名卷轴','—','—','—','—','—','—','—','—','0.9kg','独特']
]
ATTR=['WS','BS','S','T','Ag','Int','Per','WP','Fel','Inf']
PBC_NOTE='DeepSeek 机译。原译稿部分段首和表格错位。特殊奖励、泰伦虫族属性、预设角色卡参照英文 PBC08 重排。'
def pbc(out,pages):
    pat,book,credit,_=BOOKS[6]
    f=next(SRC.glob(pat+'.pdf'))
    with fitz.open(f) as d:
        pp=source(6,f,d)
    for a,b,title in [(1,2,'制作人员'),(3,3,'Solace 的陷落'),(4,4,'束缚契约'),(5,7,'星区概览 · Solace'),
                      (8,8,'占卜'),(9,11,'渗透'),(12,13,'飞升'),(14,15,'完成'),(16,16,'总结'),(17,18,'NPC 敌人')]:
        body=[]
        if a==1:
            body.append('<p>'+e(pp[0][0][0]['t'])+'</p><p><b>译稿说明</b>　'+PBC_NOTE+'</p>')
        for n in range(max(a,2),b+1):
            ls=pp[n-1][0]
            blocks=defaultdict(list)
            for l in ls:
                k=l['b']
                if k==0 or l['t']==str(n) and l['y']>700:
                    continue
                if (n==16 and k>=24) or (n==17 and k>=20) or (n==18 and k in range(6,10)):
                    continue
                blocks[k].append(l)
            for k,lines in blocks.items():
                key=n,k
                if n==2 and k==43 or n==a and a>2 and k==1 or n==3 and k==2:
                    continue
                if n==17 and k==6:
                    body.append(simple([ATTR,'30 33 32 30 40 10 40 30 01 —'.split()],'枪虫（部队）',True))
                    body.append('<p><b>移动</b> 4/8/12/16　<b>创伤</b> 9</p><p><b>护甲</b> 几丁质甲壳（全身 3）　<b>总创伤减免</b> 6</p>')
                    continue
                if n==18 and k==3:
                    body.append(simple([ATTR,'55 30 1160 50 44 20 35 50 01 —'.split()],'泰伦武士（精英）',True))
                    body.append('<p><b>移动</b> 6/12/18/36　<b>创伤</b> 48</p><p><b>护甲</b> 几丁质甲壳（全身 8）　<b>总坚韧加值</b> 18</p>')
                    continue
                if n==18 and k==4:
                    continue
                if key==(17,10):
                    body.append('<p>'+e(lines[0]['t'])+'</p>')
                    lines=lines[1:]
                if key in PBC_HEAD or lines[0]['sz']>=13:
                    head=PBC_HEAD.get(key,lines[0]['t'])
                    level=3 if (n==17 and k>=10) or key in ((8,16),(10,3),(10,11),(11,7)) else 2
                    body.append(f'<h{level} id="m{n}_{k}">{e(head)}</h{level}>')
                    lines=lines[1:]
                txt=''.join(('\n' if l['t'].startswith('•') else '')+l['t'] for l in lines).strip()
                if key in PBC_FIXED:
                    repl=PBC_FIXED[key]
                    txt=repl+txt[2:] if key==(4,14) else repl
                elif key==(4,13):
                    txt=txt.replace('eons','')
                elif key==(16,8):
                    txt=txt[txt.index('•'):]
                elif key==(16,14):
                    txt=txt[txt.index('•'):txt.rindex('•')]
                elif key==(16,17):
                    txt=txt[txt.index('•'):]
                elif key==(18,5):
                    txt=txt[txt.index('技能：'):]
                if txt:
                    body.append('<p>'+('</p>\n<p>'.join(label(s) for s in txt.split('\n') if s.strip()))+'</p>')
        if a==16:
            body.append(simple(PBC_REWARD,'表 1-1　特殊奖励'))
        s='\n'.join(body)
        for x,y in [('John</p>\n<p>Frenc</p>\n<p>h','John French'),('Ga</p>\n<p>mes','Games'),
                    ('当</p>\n<p>冒险','当冒险'),('这</p>\n<p>次遭遇','这次遭遇'),('，殖民者</p>\n<p>就开始','，殖民者就开始'),
                    ('，</p>\n<p>他们也能','，他们也能'),('力量hadOW','Shadow'),('使用p的角色档案','使用下述角色档案')]:
            s=s.replace(x,y)
        if 5<=a<=14:
            s=re.sub(r'(?<!神谕)(?<!2:37–38)(?<!1:14)(?<!2:19)(?<!3:4–6)(?<=[A-Za-z一-龥，])</p>\s*<p>(?!<b>|[•“–])', '', s)
        emit(pages,book,f.name,credit,a,b,title,[s],True,PBC_NOTE)
    pregen(f,pages)


# Bilingual labels follow the local Chinese core, chapters II–III.
ARCHETYPE={'Forsaken':'放逐者','Renegade':'变节者','Chosen':'神选','Heretek':'技术异端','Psyker':'灵能者'}
SKILLS={'Athletics':'运动','Awareness':'警觉','Charm':'魅力','Command':'指挥','Commerce':'商业',
        'Deceive':'欺诈','Dodge':'闪避','Forbidden Lore':'禁忌知识（亚空间）','Inquiry':'调查',
        'Intimidate':'恐吓','Logic':'逻辑','Medicae':'医疗','Operate':'操作（航天）','Parry':'格挡',
        'Psyniscience':'灵能感知','Scholastic Lore':'学术知识（帝国战术）','Scrutiny':'察言观色',
        'Security':'安保','Stealth':'潜行','Tech-Use':'技术应用'}

def pregen(f,pages):
    """Repair the overlapping translated fillable character sheets using
    their English source. The X marks belong to separate text objects."""
    _,book,credit,_=BOOKS[-1]
    original=next(SRC.glob('*Contacts.pdf'))
    cn=['宿命者阿斯罗德','妮娜·布莱克','西罗','赫法斯提乌斯·博尔','巴巴罗斯','疤面卡斯塔拉']
    with fitz.open(original) as d:
        for n,name in zip(range(19,31,2),cn):
            front,back=raw_lines(d[n-1]),raw_lines(d[n])
            top=sorted([l for l in front if 'Bradley' in l['cn'] and l['y']<98],key=lambda l:(round(l['y']),l['x']))
            en,arch,pride,failure,motivation=[l['t'] for l in top[:5]]
            title='预设角色 · '+name+' '+en
            body=['<p><b>校注</b>　机翻卡存在叠字、错行。属性、勾选项和装备依英文原卡重排，保留英文说明。属性左上角的小数字为对应加值。</p>',
                  '<p><b>原型</b> '+ARCHETYPE[arch]+' '+e(arch)+'　<b>骄傲</b> '+e(pride)+'　<b>缺陷</b> '+e(failure)+'　<b>动机</b> '+e(motivation)+'</p>',
                  '<p>'+e(' '.join(l['t'] for l in top[5:]))+'</p>']
            nums=[l for l in front if 160<l['y']<195 and plain(l['t']).isdigit()]
            values=sorted([l for l in nums if l['y']>=171],key=lambda l:l['x'])
            assert len(values)==10
            for bonus in (l for l in nums if l['y']<171):
                target=min(values,key=lambda l:abs(l['x']-bonus['x']))
                target['t']=bonus['t']+target['t']
            hand=[l for l in back if 'Bradley' in l['cn']]
            body.append(simple([ATTR,[plain(l['t']) for l in values]],'属性',True))
            def at(x,y):
                return min(hand,key=lambda l:abs(l['x']-x)+abs(l['y']-y))['t']
            ap=[l['t'] for l in back if l['x']>300 and 145<l['y']<306 and l['t'].isdigit()]
            assert len(ap)==6 and len(set(ap))==1
            move='/'.join(at(x,y) for x,y in [(196,509),(196,519),(253,510),(253,521)])
            body.append(f'<p><b>护甲</b> 全身 {ap[0]}　<b>移动</b> {move}　<b>承伤</b> {at(477,418)}　<b>恶名点</b> {at(484,549)}　<b>腐化</b> {at(484,577)}</p>')
            skills={}
            for mark in [l for l in front if l['t']=='X']:
                left=mark['x']<250
                labels=[l for l in front if 255<l['y']<580 and abs(l['x']-(39 if left else 222))<15
                        and re.search('[A-Za-z]{2,}',l['t']) and '_' not in l['t']]
                key=min(labels,key=lambda l:abs(mark['y']-l['y']))['t']
                key={'The Warp':'Forbidden Lore (The Warp)', 'Tactica Imperialis':'Scholastic Lore (Tactica Imperialis)'}.get(key,key)
                bonus=round((mark['x']-(157 if left else 340))/13.7)*10
                skills[key]=max(bonus,skills.get(key,0))
            body.append('<h2 id="skills">受训技能</h2><p>'+e('、'.join(SKILLS[k.split(' (')[0]]+' '+k+(f' +{v}' if v else '') for k,v in skills.items()))+'</p>')
            traits=' '.join(l['t'] for l in front if l['x']>410 and 'Bradley' in l['cn'] and 238<l['y']<578)
            traits=traits.replace('[see p. 132))','[see p. 132])').replace('Initiative ([see','Initiative [see')
            body.append('<h2 id="traits">天赋和特质</h2><p>'+e(traits).replace(']) ','])</p><p>')+'</p>')
            weaponrows=[]
            for j in range(4):
                parts=[l for l in hand if l['x']<290 and 155+j*88<=l['y']<241+j*88]
                if parts:
                    description=' '.join(re.sub(r'\s{2,}','　',l['t']) for l in parts[1:])
                    weaponrows.append([parts[0]['t'],description])
            body.append('<h2 id="gear">武器和装备</h2>'+simple([['武器','类型 · 伤害 · 穿甲 · 射程 · 射速 · 弹匣 · 装填 · 特殊']]+weaponrows))
            for title2,ls in [('装备',[l for l in hand if 315<l['y']<460 and l['x']>288 and not l['t'].isdigit()]),
                              ('灵能（灵能等级 4）',[l for l in hand if l['y']>550 and l['x']<282 and not l['t'].isdigit()]),
                              ('众神之赐',[l for l in hand if l['x']>295 and l['y']>581])]:
                if ls:
                    body.append('<p><b>'+title2+'</b>　'+e(('、' if title2=='装备' else ' ').join(l['t'] for l in ls))+'</p>')
            body.append('<h2 id="abilities">原型与种族能力</h2>')
            special=sorted((l for l in front if 590<l['y']<735 and not l['t'].startswith('〔')),
                           key=lambda l:(int(l['x']>286),l['y']))
            paras=[]
            for l in special:
                if not paras or ':' in l['t']:
                    paras.append(l['t'])
                else:
                    paras[-1]+=' '+l['t']
            body.extend('<p>'+label(line)+'</p>' for line in paras)
            emit(pages,book,f.name,credit,n,n+1,title,body,True,PBC_NOTE)

def build(out:Path):
    TMP.mkdir(exist_ok=True,parents=True)
    out=Path(out)
    out.mkdir(exist_ok=True,parents=True)
    pages=[]
    pdf_books(out,pages)
    word_books(pages)
    pbc(out,pages)
    (out/'pages.json').write_text(json.dumps(pages,ensure_ascii=False,indent=2),encoding='utf8')
    return pages

if __name__=='__main__':
    pages=build(Path(sys.argv[1]) if len(sys.argv)>1 else TMP)
    for source in dict.fromkeys(p['source'] for p in pages):
        items=[p for p in pages if p['source']==source]
        print(source,len(items),sum(p['html'].count('<table>') for p in items))
