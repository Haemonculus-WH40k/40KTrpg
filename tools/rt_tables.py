"""Reassemble Chinese Rogue Trader tables from the individual source blocks.

Each chapter below is tied to the supplied v2.0 source. Indices refer to its
original tables in reading order, before inserting or removing any of them.
"""
from __future__ import annotations

import re
import json
from pathlib import Path

from lxml import html as H
from lxml.etree import SubElement


def compact(text):
    return re.sub(r"\s+", "", text)


def text(node):
    # The old DOCX export used a paragraph per physical line inside many cells.
    value = re.sub(r"\s+", " ", node.text_content()).strip()
    return re.sub(r"(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])", "", value)


def rows(t):
    return [[text(c) for c in row] for row in t.xpath(".//tr")]


def caption(t):
    name = t.findtext("caption")
    return title(name) if name else ""


def title(value):
    return re.sub(r"^(表|图表)\s*(\d+)\s*[-–—]\s*(\d+)\s*[:：]\s*",r"\1 \2-\3：",value.strip())


def element(tag, value="", **attrs):
    x = H.Element(tag, **attrs)
    x.text = value
    return x


def note(value):
    return element("p",value,**{"class":"rt-table-note"})


def make(name, data, group="", kind=""):
    head, *body = data
    assert body and all(head), (name,head)
    count = len(head)
    wrap = H.Element("div", **{"class":"table-scroll"})
    t = SubElement(wrap,"table",{"class":("core-data-table "+kind).strip()})
    if name:
        SubElement(t,"caption").text = title(name)
    thead = SubElement(t,"thead")
    if group:
        upper=SubElement(thead,"tr")
        SubElement(upper,"th",rowspan="2",scope="col").text=head[0]
        SubElement(upper,"th",colspan=str(count-1),scope="colgroup").text=group
        head=head[1:]
    header = SubElement(thead,"tr")
    for value in head:
        SubElement(header,"th",scope="col").text=value
    tbody = SubElement(t,"tbody")
    for line in body:
        tr = SubElement(tbody,"tr")
        if len(line)==1:
            SubElement(tr,"th",scope="rowgroup",colspan=str(count)).text=line[0]
        else:
            assert len(line)==count or len(line)==2, (name,head,line)
            for j,value in enumerate(line):
                child=SubElement(tr,"td")
                if len(line)<count and j==1:
                    child.set("colspan",str(count-1))
                child.text=value
    return wrap


def replace(start, end, *pieces):
    parent=start.getparent()
    assert parent is end.getparent()
    a,b=parent.index(start),parent.index(end)
    assert a<=b
    deleted=parent[a:b+1]
    assert not any(n.xpath('.//*[@id or @href or @src]') or n.get("id") for n in deleted)
    parent[a:b+1]=list(pieces)


def cut(data,a,b):
    """Discard only known blank margins. Do not collapse optional blank fields."""
    result=[]
    for row in data:
        if len(row)==1:
            result.append(row)
        else:
            assert not any(row[:a]+row[b:]),row
            result.append(row[a:b])
    return result


def fix_core(n,d):
    t=d.xpath('//table')
    w=[x.getparent() for x in t]
    r=list(map(rows,t))
    if n==3:
        replace(*w,make("属性生成示例",cut(r[0]+r[1],0,4)))
    elif n==4:
        # The eight careers extend one position to each side of the six origins.
        # Those two *internal* blanks preserve the diagonal path on p.16.
        origin=r[0]
        grid=make(origin[0][0],[origin[-1][1:-1]]+[row[1:-1] for row in origin[1:]],kind="rt-path")
        table=grid.find('table')
        table.remove(table.find('thead'))
        for tr in table.xpath('tbody/tr'):
            tr[0].tag='th'
            tr[0].set('scope','row')
        replace(w[0],w[0],grid)
        replace(w[1],w[2],make(caption(t[1]),r[1]+r[2]))
        replace(w[3],w[3],make(caption(t[3]),r[3]))
    elif n==6:
        full=r[0]+r[1]
        pieces=[]
        for name, block in ((caption(t[0]),full[:17]),(full[17][0],full[18:])):
            body=cut(block[:-1],0,6)
            assert len(body)==16 and block[-1][0].startswith("91")
            body.append(["91–00",compact("".join(block[-1][1:]))])
            pieces.append(make(name,body,kind="rt-names"))
        replace(*w,*pieces)
    elif n==7:
        matrix=cut(r[0]+r[1],0,4)
        assert [row[1:3] for row in matrix[1:]]==[[str(i),str(90-i)]for i in range(60,10,-10)]
        replace(*w,make(caption(t[0]),matrix,kind="rt-profit"))
    elif n==11:
        prev=w[0].getprevious()
        replace(prev,w[0],make(text(prev),cut(r[0],0,5)))
        replace(w[1],w[1],make(caption(t[1]),cut(r[1][:-1],1,4)),element("h2",r[1][-1][0]))
        replace(w[2],w[2],make(caption(t[2]),r[2]))
    elif n==25:
        replace(*w,make(caption(t[0]),cut(r[0]+r[1],0,4)))
    elif n==26:
        for i,name in enumerate(["灵能感知检定","学术知识检定"]):
            matrix=[[a,b+c] for a,b,c in r[i]]
            if i==1:
                matrix[-2][1]+="〔道。〕"
                matrix[-1][1]="揭示了极其罕见的信息，只有该领域的真正专家才知道。"
            replace(w[i],w[i],make(name,matrix))
    elif n==28:
        prev=w[0].getprevious()
        matrix=cut(sum(r[:-1],[]),0,3)+r[-1][:-1]
        replace(prev,w[-1],make(text(prev),matrix,kind="rt-talents"),note(r[-1][-1][0]))
    elif n==29:
        matrix=[["难度","充能对象举例"]]+[[row[1],row[2]+row[3]] for row in r[0][2:]]
        replace(w[0],w[0],element("p",r[0][0][0]),make("充能难度",matrix),
                note("原译前三档均为普通（+10）。英文核心书第 101 页依次为普通（+10）、挑战（+0）、艰难（−10）。"))
    elif n==31:
        group=w[0].getprevious()
        name=group.getprevious()
        replace(name,w[0],make(text(name),cut(r[0],0,5),text(group),"rt-population"))
        matrix=cut(r[1][1:],1,7)
        assert len(matrix)==12 and len(matrix[0])==6
        matrix=[[compact(cell) for cell in row] for row in matrix]
        replace(w[1],w[1],make(caption(t[1]),matrix,r[1][0][0],"rt-population"))
    elif n==32:
        prose=w[0].getprevious()
        prose.append(element("span",r[0][0][0]))
        replace(w[0],w[0],make(r[0][1][0],r[0][2:]))
    elif n==35:
        fix_hallucinogen(d)
        replace(w[-1],w[-1],make(caption(t[-1]),r[-1]))
    elif n==36:
        matrix=cut(r[0]+r[1][:-1],1,6)
        replace(*w,make(caption(t[0]),matrix),element("h2",r[1][-1][0]))
    elif n==37:
        replace(w[0],w[1],make(caption(t[0]),cut(r[0],0,3)+cut(r[1][:-1],1,4)),note(r[1][-1][0]))
        replace(w[2],w[3],make(caption(t[2]),cut(r[2]+r[3],0,3)))
        replace(w[4],w[6],make(caption(t[4]),cut(r[4]+r[5]+r[6],0,3)))
    elif n==38:
        assert r[0][3]==r[0][4] and r[0][3][0]=="俄歇阵列"
        r[0][4][0]="强化感官（Augmented Senses）"
        replace(*w,element("p",r[0][0][0]),make(r[0][1][0],r[0][2:]+r[1][:-1]),
                note(r[1][-1][0]),note("原译第二项重复为俄歇阵列，按英文核心书第 152 页表 5-16 补为强化感官。"))
    elif n==173:
        prev=w[0].getprevious()
        replace(prev,w[1],make(text(prev),r[0]+cut(r[1],0,2)))
        flight=t[2].xpath('.//tr[last()]//p')
        replace(w[2],w[2],make("恐惧等级与惩罚",cut(r[2][:-1],1,4)),element('p',text(flight[0])),element('p',text(flight[1])))
        replace(w[3],w[3],make(caption(t[3]),cut(r[3][:-1],1,5)),element("p",r[3][-1][0]))
    elif n in (175,180):
        for i,block in enumerate(w):
            prev=block.getprevious()
            if n==175 and i==1:
                p,label=t[i].xpath('.//tr[1]//p')
                prev.append(element("span",text(p)))
                replace(block,block,make(text(label),cut(r[i][1:],1,10),kind="rt-profile"))
            else:
                matrix=cut(r[i],0,9)
                if text(prev).rstrip("。").endswith("数据") and len(text(prev))<40 and not prev.get('id'):
                    replace(prev,block,make(text(prev).rstrip("。"),matrix,kind="rt-profile"))
                else:
                    replace(block,block,make("",matrix,kind="rt-profile"))


def fix_hallucinogen(d):
    start,end=[x.getparent() for x in d.xpath('//table[not(contains(@class,"rt-armory"))]')][:2]
    body=d.find('body')
    after=body[body.index(end)+13]
    assert text(after)=="克拉克" and "5-5" in text(start)
    # Right-hand strips of the Chinese rows were emitted after several later
    # results. Bounds and missing words checked against Core p.126, table 5-5.
    effects=[
        "虫子虫子虫子！角色跌倒在地板上，一边拍打一边尖叫，试图抓掉想象中的昆虫。该角色算作被眩晕。",
        "我的手！这个人物认为他的手已经变成了黏滑的触角，或者是肉已经开始从骨头上剥离，变成了血淋淋的块状。无论具体情况如何，这个角色放下了所携带的一切，在整个过程中盯着他的双手尖叫。角色被算作眩晕。",
        "他们从墙里穿过来了！角色看到可怕的外星人从墙、天花板或地板中迸出来，并因此开火。每回合必须向视线内随机选择的一处地形射击。任何处于火线上的生物都会受到正常的攻击。每一回合，随机选择一个新的目标。",
        "没有人可以看到我！这个角色认为自己是隐形的，于是漫无目的地游荡，对周围的人做鬼脸。他每回合向随机的方向蹒跚而行，使用一个完整动作来进行移动。该角色保留了他的反应动作。",
        "我能飞！天空看起来那么大，那么诱人，这个人物拍扇着他的双臂试图模仿一只翼手目松鼠。他可能什么都不做，而只是在原地跳上跳下。如果他站在高于地面的地方，他可能会把自己扔向一个随机的方向，承受通常的摔落后果，最常见的是可怕的伤害或死亡。",
        "他们要谋害我！角色被偏执狂所征服，认为连自己的战友都要来对付他。在这个角色的回合中，必须移动到一个有掩护的位置，离开任何其他角色的视线。",
        "他们抓到我了，妈妈……这个角色相信气体是有毒的，于是倒在地上，就像他已经死了一样。他被视为陷入无助状态。其他看到他“死亡”的人必须通过智力检定，否则他们也会认为这个角色已经死亡。",
        "我要弄死你们！角色充满了汹涌的怒火和对暴力的渴望。角色进入狂暴状态（见第 98 页），并且攻击离他最近的对手。",
        "我只是个小家伙！这个角色认为他已经缩小到正常大小的一半，而其他的东西现在都是巨大的、可怕的。所有其他角色对该角色的恐惧等级都算作 3。",
        "大蠕虫！角色拼命地想把一条巨大而长着獠牙的蠕虫移走，他认为这条虫子正慢慢地缠绕在他的腿上。他用任何可用的武器攻击自己的一条腿（随机选择）。该攻击自动命中并造成正常伤害。",
    ]
    matrix=[["骰点","效果"]]+[[f"{i*10+1:02}–{(i+1)*10%100:02}",v] for i,v in enumerate(effects)]
    figure,=[child for child in body[body.index(start):body.index(after)] if child.tag=="figure"]
    assert text(figure)=="81-90"
    # Images 3–7 are blank printed grids. Preserve the prose following
    # image3 (its HTML tail) and the dice value in image4's caption.
    body.remove(figure)
    frame,=d.xpath('//img[@src="topic001.media/media/image3.png"]')
    frame.drop_tree()
    replace(start,after.getprevious(),make("表 5-5：致幻的影响",matrix,kind="rt-effects"),
            note("此表原译有跨行错位和缺字，已对照英文核心书第 126 页表 5-5 重排并补译。"))



def fix_extra(stem,d):
    tables = d.xpath("//table")
    wraps = [t.getparent() for t in tables]
    for i,table in enumerate(tables):
        w=wraps[i]
        data=rows(table)
        before=w.getprevious()
        start=end=w
        name={"topic011":"燃魂信徒提升","topic012":"猎人者提升","topic020":"黄昏见证者提升",
              "topic007-h0030":"阴谋团武士属性提升"}.get(stem,"")
        footer=[]
        if stem=="topic007-h0030" and i==1:
            ranks=[j for j,r in enumerate(data) if len(r)==1]
            assert len(ranks)==8
            parts=[]
            for a,b in zip(ranks,ranks[1:]+[len(data)]):
                part=make(data[a][0],data[a+1:b])
                part.find("table").set("id",f"rt-rank-{len(parts)+1}")
                parts.append(part)
            replace(w,w,*parts)
            continue
        if stem.startswith("topic007-") and re.match(r"表\s*\d",text(before)):
            start=before
            name=text(before)
            if len(data[0])==1:
                data[0],data[1]=data[1],data[0]
            if stem=="topic007-h0039":
                assert data[-2][0]=="灵族等离子手雷" and not any(data[-2][6:])
                data[-2][6:]=["—","—","爆炸（4），震击","0.5 kg","Common"]
                footer.append(note("手雷缺失的五项数据据《The Soul Reaver》第 109 页表 4-2 补齐。"))
        elif stem=="topic013":
            head=(["名称","阈值","质量","易得性"],["护盾品质","过载点数区间"])[i]
            assert compact(text(before))=="".join(head)
            start=before.getprevious()
            assert text(start).startswith("护盾表")
            name=("表 3-9：护盾","表 3-10：护盾工艺")[i]
            data.insert(0,head)
        elif stem=="topic014" and i in (1,2,3,6):
            name=text(before)
            start=before
        elif stem=="topic014" and i in (0,4,5,9,11):
            name={0:"兽人起始属性",4:"燃烧之刃",5:"次元震荡炮走火",9:"兽人投掷武器",11:"兽人武器升级"}[i]
        elif stem=="topic014" and i==8:
            continue
        elif stem=="topic014" and i==7:
            end=wraps[i+1]
            parent=w.getparent()
            mid=[text(x) for x in parent[parent.index(w)+1:parent.index(end)]]
            assert len(mid)==13 and mid[0].startswith("次元震荡炮")
            data.append(mid[:8]+["".join(mid[8:11])]+mid[11:])
            data+=rows(tables[i+1])
        if len(data[0])==1:
            name=data.pop(0)[0]
        if len(data[-1])==1 and data[-1][0].startswith("†"):
            footer.insert(0,note(data.pop()[0]))
        kind="rt-profile" if len(data[0])==9 and len(data)==2 else ""
        replace(start,end,make(name,data,kind=kind),*footer)


PROSE_TABLES={
    "topic003-h0002":(76,81,"表 2-8：干扰场强度","强度"),
    "topic003-h0036":(586,590,"涡旋手榴弹","涡旋效果"),
    "topic004-h0003":(91,94,"表 3-13：阿尔梅斯的最后征服的效果","效果"),
}


def prose_table(stem,d):
    b=d.find("body")
    first,last,name,label=PROSE_TABLES[stem]
    matrix=[["1d10",label]]
    expect=1
    for p in b[first:last]:
        m=re.fullmatch(r"(\d+)(?:-(\d+))?[：\s]+(.+)",text(p))
        assert m and int(m[1])==expect
        expect=int(m[2] or m[1])+1
        matrix.append([m[1]+("–"+m[2] if m[2] else ""),m[3]])
    assert expect==11
    if stem=="topic003-h0002":
        assert compact(text(b[first-1]))=="掷骰结果强度" and "卡流表" in text(b[first-2])
        first-=2
        name="卡流"+name
    if stem=="topic003-h0036":
        assert text(b[first-1]).endswith("现实中的裂")
        b[first-1].append(element("span","〔底稿在此中断，未说明后续掷骰时机。〕"))
    replace(b[first],b[last-1],make(name,matrix,kind="rt-effects"))


def tau_guard(d):
    b=d.find("body")
    assert text(b[39])=="钛族火战士" and compact(text(b[41]))=="253530302030353025"
    stats=make(text(b[39]),[list(compact(text(b[40]))),text(b[41]).split()],kind="rt-profile")
    assert compact(text(b[44]))=="移动力：24/6/12" and compact(text(b[47]))=="总坚韧加值：13"
    b[44].text="移动力：2/4/6/12"
    b[47].text="总坚韧加值：3"
    b[43].text=text(b[43]).replace("在 G 确定","在 GM 确定").replace("在G确定","在 GM 确定")
    replace(b[39],b[41],stats,note("据《Tau Character Guide》第 8 页核对下方荣誉护卫的移动力与总坚韧加值。原译分别为 24/6/12 和 13。"))


def arm_critical(d):
    # Keep the separate reference page for existing bookmarks, and allow the
    # reader to find all 16 critical effects in the natural reading order.
    file=Path(__file__).resolve().parents[1]/"tables"/"rt-supplement.json"
    matrix=json.loads(file.read_text(encoding="utf-8"))["9-11"]
    assert len(matrix)==11
    first=d.get_element_by_id("rt-table-9-12").getparent()
    table=make("表 9-11：能量致命伤效果——手臂",matrix)
    table.find("table").set("id","rt-table-9-11")
    first.addprevious(table)
    first.addprevious(note("原中文底稿缺表，按英文核心书第 252 页整理为中文摘要。"))
    d.xpath('//div[@class="rt-crossref"]')[0].text="另见独立速查页　"


def process(stem,d):
    if stem in PROSE_TABLES:
        return prose_table(stem,d)
    if stem=="topic002-tau0003":
        return tau_guard(d)
    if stem in ("topic004-h0101","topic004-h0119"):
        import rt_faith
        return rt_faith.repair(stem,d)
    key=re.fullmatch(r"core-bookmark(\d+)",stem)
    if key:
        n=int(key[1])
        if 14<=n<=21:
            import rt_careers
            rt_careers.repair(n,d)
        elif 42<=n<=76:
            import rt_ships
            rt_ships.repair(n,d)
        elif 78<=n<=139:
            import rt_combat_tables
            rt_combat_tables.repair(n,d)
            if n==111:
                arm_critical(d)
        else:
            fix_core(n,d)
    elif stem.startswith("topic002-tau"):
        import rt_tau
        rt_tau.repair(stem,d)
    elif stem.startswith("topic"):
        fix_extra(stem,d)



def check_grid(t, source):
    """Walk the actual grid, including both kinds of span. Fail on margins,
    side-by-side fragments, nested tables, or unlabelled headers."""
    key=(source,caption(t))
    assert not t.xpath(".//table"),key
    assert t.xpath("tbody/tr"),key
    if "rt-path" in t.classes:
        assert all(len(r)==9 and r[0].tag=="th" for r in t.xpath("tbody/tr")),key
        return
    head=t.xpath("thead/tr")
    assert head and all(c.tag=="th" and text(c) for tr in head for c in tr),key
    width=sum(int(c.get("colspan",1)) for c in head[0])
    assert width>1,key
    pending=[0]*width
    for r in t.xpath("thead/tr|tbody/tr"):
        i=0
        for c in r:
            while i<width and pending[i]:
                i+=1
            n=int(c.get("colspan",1))
            assert i+n<=width and not any(pending[i:i+n]),(key,rows(t).index([text(j) for j in r]))
            pending[i:i+n]=[int(c.get("rowspan",1))]*n
            i+=n
        assert all(pending) and text(r),(key,text(r)[:42])
        pending=[v-1 for v in pending]
    assert not any(pending),key


def decorate(t):
    if "rt-armory" in t.classes or "rt-path" in t.classes:
        return
    cols=t.xpath("thead/tr[1]/th")
    labels=[text(c) for c in cols]
    if len(labels)>=8 and "rt-profile" not in t.classes:
        if len(labels)==9 and len(t.xpath('tbody/tr'))==1:
            t.classes.add("rt-profile")
        else:
            t.classes.add("rt-wide")
            for row in t.xpath("tbody/tr"):
                if len(row)==1:
                    continue
                assert len(row)==len(labels), (caption(t),text(row))
                for c,label in zip(row[1:],labels[1:]):
                    c.set("data-field",label)
    if "rt-population" in t.classes or "rt-wide" in t.classes:
        return
    if len(labels)==2 and any(len(text(r))>38 for r in t.xpath('tbody/tr')):
        t.classes.add("rt-effects" if max(map(lambda r:len(text(r[0])),t.xpath("tbody/tr")))<13 else "rt-descriptions")
    if labels[:3]==["提升","花费","类型"] or labels[:3]==["晋升","花费","类型"]:
        t.classes.add("rt-advances")
    if len(labels)>2:
        for i,label in enumerate(labels):
            if re.search(r"^(?:花费|费用|经验值|重量|骰点|[dD]?\d+d?\d*|修正|点数|类型|(?:武器)?伤害|难度调整|稀有度|装填|穿甲|价格)$",label):
                for row in t.xpath("tbody/tr"):
                    if len(row)==len(labels):
                        row[i].classes.add("rt-center")


def rebuild_tables(dest, read, write, terms):
    pages={}
    for path in sorted(dest.glob('*.html')):
        if not path.stem.startswith(("core-bookmark","topic")):
            continue
        raw=read(path)
        if "<table" not in raw and path.stem not in PROSE_TABLES and path.stem not in (
            "topic002-tau0003","topic004-h0101","topic004-h0119"
        ):
            continue
        doc=H.fromstring(raw)
        ids=set(doc.xpath('//@id'))
        links=set(doc.xpath('//@href'))
        process(path.stem,doc)
        assert ids<=set(doc.xpath('//@id')) and links<=set(doc.xpath('//@href')),path.name
        for i,t in enumerate(doc.xpath('//table'),1):
            check_grid(t,path.name)
            decorate(t)
            name=caption(t)
            if not name or 'rt-armory' in t.classes:
                continue
            label=re.match(r"(?:图)?表\s*(\d+-\d+)",name)
            if not t.get("id"):
                t.set("id","rt-table-"+label[1] if label else f"rt-grid-{i}")
            anchor=t.get("id") or t.getparent().get("id")
            terms.append((name,path.name+"#"+anchor))
        ids=doc.xpath('//@id')
        assert len(ids)==len(set(ids)),path.name
        pages[path.name]=" ".join(" ".join(doc.find("body").itertext()).split())
        html=H.tostring(doc,encoding="unicode",method="html",doctype="<!doctype html>")
        html=re.sub(r"(?m)[ \t]+$","",html)
        write(path,html.rstrip()+"\n")
    return pages



def native_wide(page):
    # HTML Help's MSHTML ignores display:block on <td>. Keep a genuine name
    # column and group the remaining labelled values, just like core weapons.
    if 'rt-wide' not in page:
        return page
    doc=H.fromstring(page)
    before=compact(doc.text_content())
    for table in doc.xpath('//table[contains(@class,"rt-wide")]'):
        table.classes.remove("rt-wide")
        table.classes.add("rt-native")
        for row in table.xpath('thead/tr|tbody/tr'):
            if len(row)==1:
                row[0].set("colspan","2")
                continue
            values=list(row)[1:]
            assert len(values) in (7,8,9,10),len(values)
            cell=SubElement(row,values[0].tag,{"class":"rt-count-"+str(len(values))})
            for value in values:
                value.tag="span"
                value.attrib.pop("scope",None)
                value.tail=None
                cell.append(value)
    assert before==compact(doc.text_content())
    return H.tostring(doc,encoding="unicode",method="html",doctype="<!doctype html>")+"\n"
