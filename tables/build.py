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
        fragment = table.get("id") if self.system == "roguetrader" else table.xpath("string(preceding::*[@id][1]/@id)")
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
    """Resolve printed pages against actual anchors after splitting the core.

    Public IDs use the pre-6.3 names so bookmarks and favourites survive a
    rebuild. URLs point at the current translation, even for those legacy IDs.
    """
    book = Index("deathwatch")
    source = "《死亡守望》核心规则 · 短人工匠译"
    combat, checks, gm, psy = DW+"8", DW+"7", DW+"9", DW+"6"
    anchors = {}
    for path in sorted(book.root.glob("topic038-h*.html")):
        tables = book.doc(path.stem).xpath("//table[not(ancestor::table)]")
        for index, table in enumerate(tables, 1):
            anchor = table.get("id", "")
            if not anchor.startswith("dw-t"):
                continue
            assert anchor not in anchors, (anchor, path)
            anchors[anchor] = path.stem, index, table

    def lookup(page, part=1):
        return anchors[f"dw-t{page}-{part}"]

    def chapter(filename):
        names = dict.fromkeys((filename.split("-s", 1)[0], filename))
        return " · ".join(clean(book.doc(name).xpath("string(//h1[1])")) for name in names)

    def matrix(page, part=1):
        _, _, table = lookup(page, part)
        # Italics hold descriptive prose in the injury and shock tables.
        # Keep the mechanical effect first and leave the prose in the book.
        return [[clean(" ".join(c.xpath(".//text()[not(ancestor::i)]")))
                 for c in tr.xpath("./th|./td")] for tr in table.xpath(".//tr")]

    def add(page, key, title, ident=None, *, part=1, rows=None, note="", last=None):
        filename, origin, table = lookup(page, part)
        marker = table.get("id")
        book.add(filename, origin, key, title, rows=rows if rows is not None else matrix(page, part),
                 note=note)
        pages = f"{page}–{last}" if last else str(page)
        entry = book.entries[-1]
        entry.update(id=ident or marker, url=filename+".html#"+marker, chapter=chapter(filename),
                     source=source+" · 第 "+pages+" 页")
        if key in ("phenomena", "perils", "location", "critical"):
            # A missing roll would silently fail the interactive lookup.
            expected = 10 if key == "critical" else 100
            rolls = []
            for label, *_ in entry["rows"][1:]:
                lo, hi = (label.replace("+", f"-{expected}").split("-")+[None])[:2]
                hi = 100 if hi == "00" else int(hi or lo)
                rolls.extend(range(int(lo), hi+1))
            assert rolls == list(range(1, expected+1)), (key, marker, rolls)

    add(533, "location", "命中部位", combat+"-5",
        note="将命中骰的十位和个位对调后查表，例如掷出 14 时查 41，命中躯干。00 按 100 处理。见英文核心规则第 244 页表 8–3。")
    add(519, "multiple", "多次命中", combat+"-4",
        note="对同一目标造成多次命中时，按首次命中的部位选择一行，从左到右依次查表。第 6 击及以后均取最后一列。见英文核心规则第 239 页表 8–2。")
    actions = matrix(511)
    # Table 8-1 (p. 237) and the action descriptions agree on these costs.
    costs = {"All Out Attack": "全", "Stand/Mount": "半", "Standard Attack": "半"}
    for row in actions[1:]:
        row[0] = row[0].replace("WeAP值on", "Weapon").replace("GrAP值ple", "Grapple").replace("LeAP值", "Leap")
        for name, cost in costs.items():
            if f"({name})" in row[0]:
                row[1] = cost
    add(511, "actions", "战斗动作", combat+"-1", rows=actions,
        note="按英文核心第 237 页表 8–1 和中文分项说明修正第 511 页的耗时。全力攻击为全动作，标准攻击和站立／骑乘为半动作。")
    # The replacement core discusses cover on p.537 but does not tabulate AP.
    # Keep the sole table unique to the previous CHM, with explicit attribution.
    cover_path = "topic038-h0008-s04"
    cover_anchor = "dw-combat-conditions"
    assert book.doc(cover_path).xpath("//*[@id=$id]", id=cover_anchor)
    book.entries.append(dict(
        id=combat+"-8", key="cover", title="掩体实例表", number="", supplement=True,
        chapter=chapter(cover_path), source="旧版《DeathWatch核心规则书》中文 CHM · 掩体实例表",
        url=cover_path+".html#"+cover_anchor,
        note="护甲值取自旧版中文 CHM 的掩体实例表。新版第 537 页说明掩体及破坏掩体规则，未列完整实例表。",
        rows=[["掩体类型", "护甲值"], ["防弹玻璃，发电机管道，薄金属", "4"],
              ["复合板，储物箱，沙袋，冰", "8"], ["沉思者池，静滞舱", "12"],
              ["岩板，地板，厚铁，石头", "16"], ["混合纤维，塑钢", "32"]]))
    mods = matrix(538)
    mods.append(["艰巨级（旧表）", "-30", "在深雪中攻击或闪避。射击没有支撑的重武器、微小目标、超远距离目标或完全隐蔽目标。在黑暗中射击。"])
    add(538, "modifiers", "战斗难度与修正", combat+"-7", rows=mods,
        note="第 538 页汇总表止于 −20。−30 这一行补自旧版中文 CHM 第 VIII 章「战斗难度概述表」，具体情况请查战斗环境。")
    add(245, "size", "体型调整", DW+"4-6")
    add(382, "phenomena", "灵能现象", psy+"-phenomena", last=383)
    perils = matrix(384)
    # The translated table skips 83. Restore the printed English range (p. 188).
    next(r for r in perils if r[0] in ("84-86", "83-86"))[0] = "83-86"
    add(384, "perils", "亚空间险象（亚空间危险）", psy+"-perils", rows=perils, last=385,
        note="中文本第 385 页漏列 83。按英文核心规则第 188 页，83–86 均为「迷失亚空间」。")
    add(430, "test", "检定难度", checks+"-3")
    add(606, "fear", "恐惧检定难度", gm+"-6",
        note="战斗兄弟每轮只取最高恐惧等级 X，引发恐惧的集群等级再加 1。单人模式下，面对该敌人时意志力检定 −10×X，聚焦灵能检定除外。小队模式由领袖按本表进行意志力检定，失败则损失 X 点凝聚力，通常每场遭遇中同一恐惧源只造成一次损失。见英文核心规则第 277 页及勘误 v1.1 第 6 页。")
    add(608, "shock", "休克检定（震惊）", gm+"-8",
        note="战斗兄弟请先按第 606 页的个人／小队模式特殊规则判定。")
    add(433, "move", "战斗移动距离（米）", checks+"-4", note="假定战场相对开阔。")
    add(436, "terrain", "危险环境与移动", checks+"-6")
    add(563, "zero", "属性降至 0 的效果", combat+"-9")
    add(765, "horde", "集群规模与命中调整", "topic038-h0012-1")
    add(543, "size", "远程攻击体型示例")
    add(607, "fear", "恐惧等级示例")

    def options(page, key, title, labels):
        rows = [["动作", "检定结果", "效果"]]
        for part, label in enumerate(labels, 1):
            rows.extend([label, *r] for r in matrix(page, part)[1:])
        add(page, key, title, rows=rows)

    options(516, "dodge", "闪避判定", ["闪避", "闪避区域攻击", "闪避连续射击"])
    options(520, "grapple", "擒抱方动作", ["伤害对手", "摔倒在地", "推挤对手"])
    options(521, "grapple", "擒抱站立与被擒抱方动作", ["擒抱方站立", "挣脱", "滑脱", "反扑"])
    add(523, "knockdown", "击倒判定")
    add(525, "parry", "格挡判定")
    add(544, "jam", "排除卡壳")
    add(568, "injury", "肢体失能",
        note="根据致命伤效果进行挑战级（+0）坚韧检定。若有具备医疗技能的角色在场协助，检定 +20。")
    add(569, "vacuum", "逐渐暴露于真空",
        note="可无伤存活的回合数为坚韧加值的两倍。之后若没有氧气来源，每回合结束时进行坚韧检定，累计 −10。突然暴露另见第 568 页。")
    cohesion = matrix(449)
    footnote, = cohesion.pop()
    add(449, "cohesion", "小队领袖与凝聚力", rows=cohesion, note=footnote)
    add(453, "support", "小队支援范围")
    add(454, "squad", "快速进入小队模式", part=2,
        note="支援范围内须有至少一名小队成员，且小队凝聚力至少为 1。通常耗费全动作，下个轮次生效。快速切换时进行凝聚力挑战，按表判定。")
    add(457, "solo", "个人模式 · 圣典能力", part=2)
    add(461, "solo", "个人模式 · 战团能力")
    for page, title in [(470, "圣典攻击"), (474, "战团攻击"), (478, "圣典防御"), (482, "战团防御")]:
        add(page, "squad", "小队模式 · "+title+"型能力")
    for i, damage in enumerate(("能量", "爆炸", "冲击", "撕裂"), 1):
        # The first quartet places head before torso. Preserve legacy IDs by
        # limb, independent of the source page order.
        for j, limb in enumerate(("手臂", "躯干", "头部", "腿部"), 1):
            page = 547+(i-1)*4+(([0, 2, 1, 3][j-1]) if i == 1 else j-1)
            note = ""
            rows = matrix(page)
            if page == 562:
                note = "第 562 页原题为「冲击致命伤害效果-腿部」，第 558 页已有同名表。此处按相邻三张撕裂表及本页内容归为撕裂腿部，供 GM 核对。"
            elif page == 554:
                level = next(r for r in rows if r[0] == "4")
                level[1] = level[1].replace("1dD米", "1D5米")
                note = "中文本第 554 页第 4 级的击飞距离原印为「1dD 米」，按英文核心规则第 255 页修正为 1D5 米。"
            add(page, "critical", damage+" · "+limb, f"topic036-{i}-{j}", rows=rows, note=note)
    book.write()


def rt_reference(book, key):
    # Three gaps or damaged columns in this translation. The English RT core
    # (updated with errata v1.4) supplies the reference, not another game.
    refs = {
        "phenomena": ("45", 1, 1, "6-2", "灵能现象", 160),
        "perils": ("45", 2, 2, "6-3", "亚空间事故", 161),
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
    note = "原中文底稿缺此表。" if key=="critical" else "原中文底稿有错列或缺项。"
    book.add(RT+page,ident,key,"表 "+number+"："+title,rows=matrix,origin=origin,
             note=note+f"此处按《行商浪人》英文核心书（含 1.4 勘误）第 {printed} 页表 {number} 整理。")
    book.entries[-1].update(source="Rogue Trader · Core Rulebook (Errata 1.4)",
                            chapter=f"p.{printed}", supplement=True)



def roguetrader():
    book = Index("roguetrader")

    def add(page, ident, key, number):
        # Stable public IDs predate correction of split and merged tables.
        # Find the logical table by its printed number, never its old offset.
        page=RT+str(page)
        tables=book.doc(page).xpath("//table")
        table, = [t for t in tables if t.get("id")=="rt-table-"+number]
        origin=tables.index(table)+1
        note=""
        if key=="actions":
            note=" ".join(clean(p.text_content()) for p in table.getparent().xpath(
                'following-sibling::p[@class="rt-table-note"][position()<=2]'))
        elif key=="shock":
            note=clean(table.getparent().getprevious().text_content())
        matrix=[[clean(c.text_content()) for c in tr] for tr in table.xpath(".//tr")]
        book.add(page,ident,key,rows=matrix,origin=origin,note=note)

    add(103,1,"location","9-6")
    add(86,1,"multiple","9-5")
    add(84,1,"actions","9-4")
    for i,key in enumerate(("cover","modifiers","size"),1):
        add(106,i,key,f"9-{i+6}")
    rt_reference(book, "phenomena")
    rt_reference(book, "perils")
    add(80,1,"test","9-3")
    add(137,1,"fear","10-3")
    add(137,2,"shock","10-4")
    add(114,1,"move","9-30")
    add(115,2,"terrain","9-32")
    add(111,16,"zero","9-10")
    rt_reference(book, "critical")
    for i in range(1,16):
        add(111,i,"critical",f"9-{i+11}")
    book.write()


if __name__=="__main__":
    darkheresy()
    deathwatch()
    roguetrader()
