"""Reconstruct the Chinese DW core by physical coordinates, preserving semantic outlines."""
from dw_extract import *
from collections import defaultdict,Counter
from html import escape as E
from dw_fragments import dividers,cy
from statistics import median
CONT={175,176,177,178,234,259,297,317,383,385,407}
END_TITLE={'p0079-04','p0367-02','p0506-02','p0506-04','p0741-02'}
LETTERS={695,1428,14120,14490,14504,14529,14681,14691,15006,15057,15062,15494}
FIGS={154:'圣典战团组织图',12147:'偏移方向图',14761:'耶利哥边区星图',16805:'坦塔洛斯任务地图',16996:'设施平面图'}
def inside(s,b):
    return b[0]-1<=(s[0]+s[2])/2<=b[2]+1 and b[1]<=cy(s)<b[3]
def join(s,t):
    if s and t and s[-1].isascii() and t[0].isascii() and s[-1].isalpha() and t[0].isalpha():return s+' '+t
    return s+t
def fix(id,t):
    if t=='4':return '“'
    if t=='Ⅱ':return '。'
    t=re.sub(r'[1IL]以','以',t).replace('技I巧','技巧')
    edits={'p0041-04':('惧：','惧。'),'p0329-09':('异形厂','异形尸'),'p0522-05':('一失败','——失败'),'p0545-03':('：他身','。他身'),'p0651-04':('〗','》'),'p0751-09':('一囚把','——囚犯'),'p0772-04':('蛮战士：','蛮战士。'),'p0841-05':('烁：','烁。')}
    if id in edits:t=t.replace(*edits[id])
    return t
def stream():
    marks=read('marks.json');tables=read('tables.json');strips=read('strips.json');pieces=read('pieces.json')
    mm=defaultdict(list);ss=defaultdict(list);tt=defaultdict(list)
    for k,(d,t,n,x,y)in enumerate(marks,1):
        if d==3 and re.match('第.+节 ',t):d=2
        if (n,t) in [(544,'生命值'),(545,'伤害')]:d=3
        if 545<=n<=563 and d==5:d=4
        mm[n].append((y,d,t,'dw-combat-conditions' if t=='战斗环境' and n==537 else 'm%04d'%k))
    for a in strips:ss[a['page']].append(a)
    proof=json.loads(Path(__file__).with_name('dw_proof.json').read_text('utf8'))
    prev=None
    for t in tables:
        n=t['page'];tt[n].append(t);t['id']='dw-t%d-%d'%(n,len(tt[n]))
        if n in CONT and len(tt[n])==1:
            assert prev and prev['cols']==t['cols'] and not t['header']
            prev['html']=prev['html'].replace('</tbody></table>',t['html'].split('<tbody>')[1])
            t['continued']=True
        else:prev=t
    counts=Counter();audit=[];seq=[]
    for p in read('pages.json'):
        n=p['n'];base=141.75 if n%2 or n==760 else 36
        if n<=2 or n in dividers:continue
        events=[];lines=[];extras=[];ms=mm[n]
        if n==376:ms.append((340,4,'第一步·选择能量强度','first-strength'))
        if n==692:ms.append((60,3,'【异形教义问答】','catechism'))
        if n==724:ms.append((48,3,'人类神皇麾下部众于阿基琉斯远征伊始之部署概览','muster'))
        def table(s):return next((t for t in tt[n] if inside(s,t['bbox'])),None)
        def mark(s):return next((m for m in ms if 0<cy(s)-m[0]<27),None)
        for y,d,title,key in ms:
            t=table([base,y,base+50,y+30])
            if t and title in t['html'] and 291<=n<=297:continue
            events.append((y,'heading',(d,title,key)))
        for t in tt[n]:
            if not t.get('continued'):
                events.append((t['bbox'][1],'table',t['html'].replace('<table>',f'<table id="{t["id"]}">')))
        for s in p['text']:
            if not s[4].strip():continue
            if table(s):counts['native-table']+=1;continue
            if n==190 and s[5]==9:extras.append(s[4]);continue
            if mark(s) or (n==79 and s[4]=='!' and cy(s)<220):counts['native-heading']+=1;continue
            # The expedition muster is set in two columns, read down each.
            shift=800 if n==724 and s[1]>105 and s[0]>275 else 0
            lines.append((cy(s)+shift,s[0],s[2],s[4],0))
            counts['native-body']+=1
        for a in ss[n]:
            b=a['bbox'];key=a['id']
            if table(b) or mark(b) or key in END_TITLE:continue
            if a['height']==226:raise ValueError(a)
            for j,(x,X,text,score) in enumerate(pieces[key]):
                if key in proof:assert len(proof[key])==len(pieces[key])
                value=proof[key][j] if key in proof else fix(key,text)
                lines.append((cy(b),x,X,value,a['height']))
        if extras:events.append((560,'aside',''.join(extras)))
        rows=[]
        for s in sorted(lines):
            if not rows or s[0]-rows[-1][0][0]>5.8:rows.append([])
            rows[-1].append(s)
        for row in rows:
            row.sort(key=lambda s:s[1]);x=row[0][1];X=max(s[2]for s in row);y=median(s[0]for s in row)
            text=''.join(s[3] for s in row).strip()
            h=max(s[4]for s in row)
            if not text: continue
            in_box=any(b[1]-1<=y<=b[3]+1 for b in p['boxes'])
            kind='example' if text=='示例' and h else 'box' if in_box else 'quote' if h else 'normal'
            if h==240 and x>base+60 and text.startswith('一') and not text.startswith('一切'):text='——'+text[1:]
            if kind=='quote' and text.startswith('一') and x>base+85:text='——'+text[1:]
            if text.endswith('。“') and h==240:text=text[:-1]+'”'
            if n==692:kind='verse'
            if n==724:
                if text.startswith('已知'):
                    events.append((y,'heading',(4,text,'muster-'+str(round(y)))))
                    continue
                kind='muster'
            if n==112 or (n==668 and y>421) or (n==740 and y>350):
                if text in ('星际战士与国教','隔离世界','塞比亚斯科·埃本格雷夫，大指挥官','第14 莫特雷桑高地人团'):
                    events.append((y,'heading',(3,text,'sidebar-%d-%d'%(n,round(y)))))
                    continue
                kind='sidebar'
            if n==442 and y<181:kind='carry'
            events.append((y,'line',(kind,text,round(x-base,1),round(X-base,1))))
        for a in p['images']:
            ref=a[4]
            if ref not in LETTERS and ref not in FIGS:continue
            events.append((a[1]+2,'image',(ref,round(a[2]-a[0]))))
        for y,k,v in sorted(events,key=lambda a:a[0]):
            seq.append((n,k,v))
        audit.append((n,len(p['text']),len(ss[n]),len(tt[n]),len(ms),len(rows)))
    write('stream.json',seq);write('physical.json',dict(spans=counts,pages=audit))
    print('input',counts,len(seq))
    return seq
def paras(seq):
    current=None;images=[]
    for n,k,data in seq:
        if k=='image':
            if current:images.append((n,k,data))
            else:yield n,k,data
            continue
        if k=='line':
            kind,text,x,X=data
            if current:
                page,tag,(mode,old,L,R)=current
                threshold=32 if kind=='box' else 17
                wrapped=x<threshold and (R>415 or not re.search(r'[.。！？?!:：；”]$',old))
                if x>50 and kind in ('normal','quote','box'):
                    wrapped=R>415 and not re.search(r'[.。！？?!：；”]$',old) and not text.startswith(('先决条件','特殊规则','动作耗费：','凝聚力耗费：','维持：'))
                # The PDF sometimes changes face in the middle of a full-width
                # sentence. A right-aligned quotation credit can wrap too.
                if {kind,mode}=={'normal','quote'} and x<threshold and R>415 and not re.search(r'[.。！？?!：；”]$',old):
                    mode=kind='normal'
                if mode==kind=='quote' and old.startswith('——') and abs(R-X)<1 and not text.startswith('——'):
                    wrapped=True
                if mode==kind=='normal' and page!=n and old.endswith('，'):
                    wrapped=True
                if kind=='sidebar':wrapped=not old.endswith('。')
                if kind=='carry':wrapped=text.startswith(('枪/','有军械库'))
                if kind=='muster':wrapped=text.startswith(('等战团亦','作为远征','个侦察小队','员失踪','当于3 '))
                new_item=re.match(r'^(?:[•◆●■▶➢]|[一二三四五六七八九十]+、|[0-9]{1,2}[、）])',text)
                if old.endswith('、') and re.match(r'^\d+、',text):new_item=False
                if kind==mode and kind not in ('example','verse') and wrapped and not new_item:
                    current=(page,'line',(mode,join(old,text),L,X));continue
        if current:yield current;current=None
        yield from images;images=[]
        if k=='line':current=(n,k,data)
        else:yield n,k,data
    if current:yield current
    yield from images
def make():
    folder=out/'core';folder.mkdir(exist_ok=True)
    letters=json.loads(Path(__file__).with_name('dw_letters.json').read_text(encoding='utf8'))
    records=[];ch=0;sect=0;current=None
    def add(title,file,level,n,key):
        return dict(file=file+'.html',title=title,level=level,start=n,end=n,key=key,body=[],parts=[])
    freq=Counter(a[1] for a in read('marks.json'))
    def fields(t):
        txt=E(t)
        return re.sub(r'^([^，；。:：]{1,16}[：:])',r'<strong>\1</strong>',txt)
    labels={'机制','特殊说明','说明','效果','特殊','先决条件','前提条件','武器','装备','技能','天赋','特质','属性','目标','背景','描述','示例','属性加值','规则','附注','基本信息','类型','伤害','等级'}
    for n,k,v in paras(stream()):
        if k=='heading':
            d,t,key=v
            if n<19:
                if not current:
                    current=add('序篇 · 星际战士','topic038-h0000',1,3,'preface');records.append(current);last=1
                d+=1
            if d<=2:
                if d==1:ch+=1;sect=0
                else:sect+=1
                filename='topic038-h%04d'%ch+('-s%02d'%sect if sect else '')
                current=add(t,filename,d,n,key);records.append(current);last=1
                continue
            d=d-current['level']+1
            is_label=(t in labels or freq[t]>7) and d>=3
            level=min(last+1,4,d)
            if is_label or (d>4 and level>=4):
                txt=f'<p class="field" id="{key}"><strong>{E(t)}</strong></p>'
            else:
                last=level
                txt=f'<h{level} id="{key}">{E(t)}</h{level}>'
                if (level==2 or (level==3 and freq[t]<4)) and len(t)<36:current['parts'].append([level,t,key,n])
            current['last']=t
        elif k=='table':txt=v
        elif k=='aside':txt='<blockquote>'+E(v)+'</blockquote>'
        elif k=='image':
            ref,w=v
            if ref in LETTERS:
                fig='dw-fig%d.jpg'%ref
                if str(ref)in letters:
                    txt='<div class="dispatch">'+letters[str(ref)]+f'<p class="proof"><a href="{fig}">查看原函</a></p></div>'
                else:txt=f'<p class="figure"><img src="{fig}" alt="卷宗插页"></p>'
            else:
                alt=FIGS[ref]
                w=300 if ref==12147 else 920
                fig='dw-fig%d.jpg'%ref
                txt=f'<p class="figure map"><a href="{fig}"><img src="{fig}" width="{w}" alt="{E(alt)}"></a></p>'
        else:
            kind,text,x,X=v
            if kind=='example':txt='<p class="example"><strong>示例</strong></p>'
            elif kind=='verse':txt='<p class="verse">'+fields(text)+'</p>'
            elif kind in ('quote','box','sidebar'):
                if kind=='sidebar':kind='box'
                cl=' attribution' if text.startswith(('——','—')) else ''
                txt=f'<p class="{kind}{cl}">'+fields(text)+'</p>'
            else:txt='<p>'+fields(text)+'</p>'
        current['end']=n;current['body'].append(txt)
    for rec in records:
        rec.pop('last',None)
        body='\n'.join(rec.pop('body'))
        (folder/rec['file']).write_text('<h1>'+E(rec['title'])+'</h1>\n'+body,encoding='utf8')
    write('core/manifest.json',records)
    print('core',len(records),sum(len(r['parts'])for r in records),'entries',sum(not r['parts']for r in records),'short')
if __name__=='__main__':make()
