"""Rebuild the three combat indexes from the corresponding local CHM exports.

Run python tables/build.py with lxml. Every entry below names a source page and
a specific table. Only add IDs for checks a GM actually resolves during combat.
"""
import json
import re
from functools import lru_cache
from pathlib import Path

from lxml import html

TARGET = Path(__file__).resolve().parent
DW = "topic038-h000"
RT = "core-bookmark"
LABEL = re.compile(r"^((?:表|图)?\s*\d+\s*[-.–—]\s*\d+)\s*[:：]?\s*")
LIMBS = {"手臂":"手臂", "头":"头部", "头部":"头部", "腿":"腿部", "身体":"躯干", "躯干":"躯干", "腿部":"腿部"}


def clean(text):
    return re.sub(r"\s+", " ", text).strip()


def values(row):
    return [s for cell in row if (s := clean(" ".join(cell.itertext())))]


def paragraphs(doc):
    return [clean(p.text_content()) for p in doc.xpath("//p[not(ancestor::table)]")]


def segmented(paras):
    """Read d100 entries preserved as paragraphs, keeping wrapped text together."""
    out = []
    for text in paras:
        match = re.match(r"^(\d+(?:-\d+|\+)?)\s+(.+)", text)
        if match:
            out.append(list(match.groups()))
        else:
            out[-1][1] += text
    return out


class Index:
    def __init__(self, system):
        self.system = system
        self.root = TARGET.parent / system / "content"
        self.entries = []

    @lru_cache(None)
    def doc(self, page):
        path = self.root / (page + ".html")
        if self.system == "darkheresy":
            path = self.root / "pages" / path.name
        return html.fromstring(path.read_text("utf-8"))

    def table(self, page, n):
        return self.doc(page).xpath("//table[not(ancestor::table)]")[n-1]

    def rows(self, page, *numbers):
        return [cells for n in numbers for row in self.table(page,n).xpath(".//tr")
                if (cells := values(row))]

    def add(self, page, n, key, title="", *, rows=None, origin=None, note=""):
        # n is part of the public URL. origin names the original fragment when
        # a single source table contains multiple logical reference tables.
        doc = self.doc(page)
        table = self.table(page, origin or n)
        if not title:
            title = clean(table.xpath("string(caption)") or table.xpath("string(preceding::p[1])"))
            assert LABEL.match(title), (page, n, title)
        number = LABEL.match(title)
        title = LABEL.sub("",title)
        if rows is None:
            rows = self.rows(page,n)
        assert len(rows)>1 and len(rows[0])>1 and all(len(r)==len(rows[0]) or
            (key=="actions" and len(r)==1) for r in rows), (page, n, title)
        chapter = clean(doc.xpath("string(//title)"))
        fragment = table.xpath("string(preceding::*[@id][1]/@id)")
        url = page+".html"+("#"+fragment if fragment else "")
        if self.system=="darkheresy":
            url = "pages/"+url
            source = "黑暗异端 1E 核心规则书"
        else:
            source = clean(doc.xpath("string(//*[contains(@class,'source-note')])")).removeprefix("来源：")
            source = re.sub(r"\.(?:docx?|xlsx?|pdf)$","",source,flags=re.I)
        entry = dict(id=f"{page}-{n}", key=key, title=title, number=re.sub(r"\s*–\s*","-",number[1]) if number else "",
                     chapter=chapter, source=source, url=url, rows=rows, note=note)
        if key=="critical":
            damage = title[:2]
            limb = LIMBS[re.split(r"[—·]", title)[-1].strip()]
            assert damage in ("能量","冲击","爆炸","劈刺","撕裂")
            assert len(rows)==11 and rows[1][0]=="1" and rows[-1][0].startswith("10")
            entry.update(damage=damage, limb=limb, title=damage+"致命伤 · "+limb)
        self.entries.append(entry)

    def write(self):
        common = ["location","multiple","actions","cover","modifiers","size","phenomena",
                  "perils","test","fear","shock","move","terrain","zero"]
        assert [e["key"] for e in self.entries[:len(common)]]==common
        assert len(self.entries)==len({e["id"] for e in self.entries})
        assert sum(e["key"]=="critical" for e in self.entries)==16
        payload = json.dumps(self.entries,ensure_ascii=False,separators=(",",":"))
        (TARGET / (self.system+".js")).write_text("window.tableLibrary="+payload+";\n",encoding="utf-8")
        print(self.system,len(self.entries),"combat tables")


def darkheresy():
    book = Index("darkheresy")
    add = book.add
    add("b01_0226",1,"location")
    add("b01_0218",2,"multiple")
    add("b01_0218",1,"actions")
    add("b01_0230",3,"cover")
    add("b01_0230",1,"modifiers")
    add("b01_0230",2,"size")
    # Use the same 1e reference and resolved dice ranges as the combat terminal.
    pad = (TARGET.parent/"forthefalsegod.html").read_text("utf-8")
    for n, field, key, title, note in [
        (1, "psy", "phenomena", "灵能现象",
         "1e 英文核心书第 162 页表 6-2 原印 3–5、5–56。此处与审判庭数据板一致，按相邻区间取 4–5、54–56，属编排推定。"),
        (2, "warp", "perils", "亚空间的危险",
         "每次引发亚空间危险，灵能者还会获得 1 点堕落。见 1e 英文核心书第 163 页表 6-3。")
    ]:
        marker = '"'+field+'":'
        raw, _ = json.JSONDecoder().raw_decode(pad, pad.index(marker+'[[')+len(marker))
        assert len(raw)==(26 if n==1 else 18)
        add("b01_0188",n,key,title,rows=[["D100","结果","效果"]]+[r[1:4] for r in raw],note=note)
        book.entries[-1].update(source="黑暗异端 1E 核心规则书 · 审判庭数据板",supplement=True)
    add("b01_0213",1,"test")
    add("b01_0262",1,"fear")
    add("b01_0262",2,"shock",clean(book.table("b01_0262",2).xpath("string(preceding::p[2])")))
    movement = [["AB","部分移动","完整移动","冲锋","奔跑"],["0","1/2","1","2","3"]]
    movement.extend([[str(ab*m) for m in (1,1,2,3,6)] for ab in range(1,11)])
    add("b01_0245","move","move","表 7-28 战斗移动距离（米）",rows=movement,origin=1,
        note="按核心书「移动」及 1e 英文核心书第 212 页表 7-28 整理。AB 为敏捷加值，另计特性修正。")
    add("b01_0245",2,"terrain")
    add("b01_0234",1,"zero","属性降至 0 的效果")
    add("b01_0226",2,"scatter",note="投 1D10 确定方向，再投 1D5 确定偏离的米数。")
    add("b01_0152",1,"overheat")
    add("b01_0243",1,"fall")
    for i in range(2,18):  # Core tables 7.9–7.24
        add("b01_0234",i,"critical")
    book.write()


def deathwatch():
    book = Index("deathwatch")
    add, rows = book.add, book.rows
    combat, checks, gm, psy = DW+"8", DW+"7", DW+"9", DW+"6"
    hit = rows(combat,5,6)
    add(combat,5,"location",hit[0][0],rows=hit[1:])
    header = clean(book.table(combat,4).xpath("string(preceding::p[1])")).split(maxsplit=5)
    header[-1] = header[-1].replace(" ","")
    add(combat,4,"multiple","多次命中",rows=[header]+rows(combat,4))
    actions, end = rows(combat,1,2), rows(combat,3)
    actions[-1][-1] += end.pop(0)[0]
    add(combat,1,"actions",actions[0][0],rows=actions[1:]+end)
    for n,key in [(8,"cover"),(7,"modifiers")]:
        matrix = rows(combat,n)
        add(combat,n,key,matrix[0][0],rows=matrix[1:])
    add(DW+"4",6,"size","体型调整")
    ps = paragraphs(book.doc(psy))
    for title,suffix,key,stop,overlap in [("亚空间现象","phenomena","phenomena","75+","71"),
                                          ("亚空间事故","perils","perils","100","72")]:
        start = next(i for i,s in enumerate(ps) if s==title and ps[i+1].startswith("D100"))
        end = next(i for i in range(start+2,len(ps)) if ps[i].startswith(stop))
        matrix = [ps[start+1].split()]+segmented(ps[start+2:end+1])
        add(psy,suffix,key,title,rows=matrix,origin=1,note=f"原表的 {overlap} 点同时属于两个区间，请 GM 裁决。")
    add(checks,3,"test","检定难度")
    fear = rows(gm,6)
    fear.extend([[r[0]+r[1],r[2]] for r in rows(gm,7)])
    add(gm,6,"fear",fear[0][0],rows=fear[1:],note="战斗兄弟有单人模式与小队模式的特殊恐惧规则，详见原文「他们将无所畏惧」。")
    ps = paragraphs(book.doc(gm))
    start = ps.index("9-7：震惊表")
    end = ps.index("震惊和脱离恐惧",start)
    shock = [ps[start+1].split()]+segmented(ps[start+2:end])
    continuation = rows(gm,8)
    shock[-1][-1] += continuation.pop(0)[0]
    add(gm,8,"shock",ps[start],rows=shock+continuation)
    move = book.table(checks,4)
    header = clean(move.xpath("string(preceding::p[1])")).split()
    add(checks,4,"move","战斗移动距离（米）",rows=[header]+rows(checks,4))
    for page,numbers,key in [(checks,[6],"terrain"),(combat,[9,10],"zero"),("topic038-h0012",[1,2],"horde")]:
        matrix = rows(page,*numbers)
        add(page,numbers[0],key,matrix[0][0],rows=matrix[1:])
    for i in range(1,5):
        t = book.table("topic036",i)
        damage = t.xpath("string(preceding::h2[1])")
        matrix = [[clean(c.text_content()) for c in r] for r in t.xpath(".//tr")]
        for j,col in enumerate((0,3,6,9),1):
            add("topic036",f"{i}-{j}","critical",damage+" · "+matrix[0][col],
                rows=[r[col:col+2] for r in matrix[1:]],origin=i)
    book.write()


def split_rt(book,page,numbers):
    """Rogue Trader embeds captions inside rows and wraps entries between tables."""
    groups = []
    for i in numbers:
        t = book.table(page,i)
        caption = clean(t.xpath("string(caption)"))
        if caption:
            groups.append((caption,[],i))
        for row in book.rows(page,i):
            if len(row)>1:
                groups[-1][1].append(row)
            elif LABEL.match(row[0]):
                groups.append((row[0],[],i))
            elif groups[-1][1] and not (i==3 and page==RT+"106"):
                groups[-1][1][-1][-1] += row[0]
    return groups


def rt_reference(book, key):
    # Three gaps or damaged columns in this translation. The English RT core
    # (updated with errata v1.4) supplies the reference, not another game.
    refs = {
        "phenomena": ("45", 1, 1, "6-2", "灵能现象", 160),
        "perils": ("45", 2, 5, "6-3", "亚空间事故", 161),
        "critical": ("111", 0, 1, "9-11", "能量致命伤效果——手臂", 252),
    }
    page, ident, origin, number, title, printed = refs[key]
    matrix = json.loads((TARGET/"rt-supplement.json").read_text("utf-8"))[number]
    if key != "critical":
        dice = []
        for row in matrix[1:]:
            bounds = [100 if n=="00" else int(n) for n in row[0].rstrip("+").split("–")]
            dice.extend(range(bounds[0], (100 if row[0].endswith("+") else bounds[-1])+1))
        assert dice == list(range(1,101))
    note = "中文整合本缺此表。" if key=="critical" else "中文整合本此处有错列或缺项。"
    book.add(RT+page,ident,key,"表 "+number+"："+title,rows=matrix,origin=origin,
             note=note+f"此处按《行商浪人》英文核心书（含 1.4 勘误）第 {printed} 页表 {number} 整理。")
    book.entries[-1].update(source="Rogue Trader · Core Rulebook (Errata 1.4)",
                            chapter=f"p.{printed}", supplement=True)


def roguetrader():
    book = Index("roguetrader")
    add,rows = book.add,book.rows
    add(RT+"103",1,"location")
    add(RT+"86",1,"multiple")
    add(RT+"84",1,"actions",rows=rows(RT+"84",1,2,3))
    for i,(title,matrix,n) in enumerate(split_rt(book,RT+"106",[1,2,3]),1):
        add(RT+"106",i,("cover","modifiers","size")[i-1],title,rows=matrix,origin=n)
    rt_reference(book, "phenomena")
    rt_reference(book, "perils")
    add(RT+"80",1,"test")
    add(RT+"137",1,"fear")
    shock,cont = rows(RT+"137",2),rows(RT+"137",3)
    shock[-1][-1] += cont.pop(0)[0]
    add(RT+"137",2,"shock",rows=shock[1:]+cont)
    add(RT+"114",1,"move",rows=rows(RT+"114",1)[:-1])
    terrain = rows(RT+"115",1,2)
    start = next(i for i,r in enumerate(terrain) if r[0].startswith("表 9-32"))
    add(RT+"115",2,"terrain",terrain[start][0],rows=terrain[start+1:])
    add(RT+"111",16,"zero",rows=rows(RT+"111",15,16),origin=15)
    rt_reference(book, "critical")
    for i,(title,matrix,n) in enumerate(split_rt(book,RT+"111",range(1,15)),1):
        assert f"9-{i+11}" in title
        add(RT+"111",i,"critical",title,rows=matrix,origin=n)
    book.write()


if __name__=="__main__":
    darkheresy()
    deathwatch()
    roguetrader()
