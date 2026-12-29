"""Run python tables/build.py (requires lxml) after updating a handbook."""
import json
import re
from pathlib import Path

from lxml import html

TARGET = Path(__file__).resolve().parent
SYSTEMS = ("darkheresy", "deathwatch", "roguetrader")
DW = "topic038-h000"
RT = "core-bookmark"
COMBAT = DW + "8"
WEAPONS = DW + "5"
PSY = DW + "6"
HITS = "连续命中 多发命中 多次命中 额外命中 附加命中 多重命中"
COMMON = {
    "b01_0226-1": (0, "命中部位 命中位置 命中区域"),
    COMBAT+"-5": (0, "命中部位 命中位置 命中区域"),
    RT+"103-1": (0, "命中部位 命中位置 命中区域"),
    "b01_0218-2": (1, HITS), COMBAT+"-4": (1, HITS), RT+"86-1": (1, HITS),
    "b01_0218-1": (2, "战斗行动"), COMBAT+"-1": (2, "战斗行动"), RT+"84-1": (2, "战斗行动"),
    "b01_0230-3": (3, "掩体 掩蔽"), COMBAT+"-8": (3, "掩体 掩蔽"), RT+"106-1": (3, "掩体 掩蔽"),
    "b01_0230-1": (4, "战斗修正"), COMBAT+"-7": (4, "战斗修正"), RT+"106-2": (4, "战斗修正"),
    "b01_0230-2": (5, ""), DW+"4-6": (5, ""), RT+"106-3": (5, ""),
    "b01_0188-1": (6, "灵能现象"), PSY+"-phenomena": (6, "灵能现象"), RT+"45-1": (6, "灵能现象"),
    "b01_0188-2": (7, "亚空间事故 灵能事故"), PSY+"-perils": (7, "亚空间事故 灵能事故"), RT+"45-2": (7, "亚空间事故 灵能事故"),
    "b01_0213-1": (8, ""), "b01_0262-1": (9, ""), RT+"137-1": (9, ""),
}
# Explicit continuation pages. The numbers refer to the source order in each file.
JOIN = {
    COMBAT: {1:3, 5:6, 9:10}, WEAPONS: {4:5, 9:10, 17:18},
    PSY: {1:2, 6:7, 8:9, 12:13, 14:15},
    "topic038-h0012": {1:2, 19:20, 28:29, 32:33},
    RT+"84": {1:3}, RT+"35": {1:12, 14:15, 16:18, 19:22, 23:24}, RT+"71": {1:2},
}
TITLES = {
    "b01_0188": {1:"灵能现象"},
    COMBAT: {4:"多次命中", 5:"命中部位表"},
    DW+"4": {1:"天赋与先决条件", 5:"特性", 6:"体型调整"},
    WEAPONS: dict(enumerate(["稀有度和征用点","声望等级","工艺升级","缠绕力场效果",None,
        "射击武器表","手雷和导弹","特殊射击武器","格斗武器",None,"武器升级","弹药","特殊用途弹药",
        "护甲","动力单元致命伤效果","力场","修会圣物",None,"装备","药物","工具"],1)),
    PSY: {1:"传心系灵能",6:"占卜系灵能",16:"圣典系灵能",17:"圣血天使灵能",18:"暗黑天使灵能",19:"太空野狼灵能",20:"风暴守卫灵能",21:"极限战士灵能"},
    RT+"35": {1:"射击武器",13:"表 5-6: 手榴弹和导弹"},
}
LABEL = re.compile(r"^(?:表格?|图)\s*\d+\s*[-.–—]\s*\d+\s*[:：]?\s*")
RANGE = re.compile(r"^\d{1,3}(?:\s*[-–—]\s*\d{1,3}|\+)?$")
def clean(s):
    return re.sub(r"\s+", " ", s).strip()

def rows(table):
    out, spanning = [], {}
    for n, tr in enumerate(table.xpath("./tr|./thead/tr|./tbody/tr|./tfoot/tr")):
        row = []
        for c in tr.xpath("./td|./th"):
            while (n,len(row)) in spanning:
                row.append(spanning[n,len(row)])
            value = clean(" ".join(c.itertext()))
            for off in range(1,int(c.get("rowspan",1))):
                spanning[n+off,len(row)] = value
            row.append(value)
        if any(row):
            out.append(row)
    return out

def trim(matrix):
    used = {i for row in matrix for i,item in enumerate(row) if item}
    return [[v for i,v in enumerate(row) if i in used] for row in matrix]

def category(key,title,chapter,rows):
    if key in COMMON:
        return "灵能" if COMMON[key][0] in (6,7) else "战斗"
    where = title + " " + chapter
    if re.search("致命伤|致命效果|零属性|属性伤害|受伤|坠落伤害|治疗|疾病|创伤",where):
        return "伤害"
    if re.search("灵能|亚空间事故|巫术|神术|占卜|传心",where):
        return "灵能"
    if re.search("星舰|舰船|舰队|船舰|载具|飞行器|航行|战舰|星际旅行|舰桥|战机|船体|航海",where):
        return "舰船载具"
    if re.search("武器|射击|护甲|装备|弹药|军械|防具|弹夹|物品|甲胄|手雷|导弹|爆弹|力场|盔甲|枪械|装甲|破甲|射程|征用点|服务|价格|武装|改造|军备|弹容|格斗|兵器|臂铠",where+" ".join(rows[0])) or key.startswith(("b12_","b19_")):
        return "装备"
    if re.search("战斗|难度|恐惧|攻击|检定|失心|腐化|错乱|移动|掩护|命中|抛掷|惊惧|技能修正|集群|行动|震愕",where):
        return "战斗"
    if re.search("敌人|怪物|异形|敌手|资料|生物|NPC|敌对势力|宿敌",where,re.I) or key.startswith(("b16_","b17_","b18_")):
        return "敌手"
    if re.search("天赋|技能|职业|属性|背景|进阶|等阶|特性|角色|特长|经验|人物|战团|特质|起源|等级|晋升",where+" ".join(rows[0])) or key.startswith(("b03_","b04_","b05_","b11_")):
        return "角色"
    return "其他"

def build(system):
    base = TARGET.parent / system / "content"
    books = {p.stem:html.fromstring(p.read_text("utf-8")).xpath("string(//title)") for p in base.glob("b*.html")}
    records = []
    for path in sorted(base.rglob("*.html")):
        raw = path.read_text("utf-8")
        if "<table" not in raw:
            continue
        doc = html.fromstring(raw)
        page = path.stem
        chapter = clean(doc.xpath("string(//title)"))
        volume = books.get(page.split("_")[0]) or clean(doc.xpath("string(//*[contains(@class,'source-note')])")).removeprefix("来源：")
        volume = re.sub(r"\.(?:docx?|xlsx?|pdf)$","",volume,flags=re.I)
        tables = doc.xpath("//table[not(ancestor::table)]")
        def save(i,title,matrix,anchor=None,note="",has_header=True):
            matrix = trim(matrix)
            if not matrix:
                return
            key = f"{page}-{i}"
            number = LABEL.match(title)
            name = LABEL.sub("",title).strip() or chapter
            section = category(key,name,chapter,matrix)
            rank,aliases = COMMON.get(key,(20 if section=="伤害" and "致命" in name else 50,""))
            if "致命" in name:
                aliases += " 致命伤 暴击 重伤"
                if "劈刺" in name or "撕裂" in name:
                    aliases += " 劈刺 撕裂"
                if "身体" in name or "躯干" in name:
                    aliases += " 身体 躯干"
                if "头" in name: aliases += " 头部"
                if "腿" in name: aliases += " 腿部"
            t = tables[(anchor or (i if isinstance(i,int) else 1))-1]
            fragment = t.xpath("string(preceding::*[@id][1]/@id)")
            url = path.relative_to(base).as_posix() + ("#"+fragment if fragment else "")
            records.append(dict(id=key,title=name,number=number[0].rstrip(" :：") if number else "",section=section,
                       chapter=chapter,source=volume,url=url,rows=matrix,header=has_header,rank=rank,alias=aliases,note=note))

        if system=="deathwatch" and page=="topic036":
            for i,t in enumerate(tables,1):
                m = rows(t)
                h = t.xpath("string(preceding::h2[1])")
                for col in (0,3,6,9):
                    save(f"{i}-{col//3+1}",h+" · "+m[0][col],[r[col:col+2] for r in m[1:]],i)
            continue
        if page==PSY:
            ps = [clean(p.text_content()) for p in doc.xpath("//p[not(ancestor::table)]")]
            for title,suffix in [("亚空间现象","phenomena"),("亚空间事故","perils")]:
                start = next(i for i,s in enumerate(ps) if s==title and ps[i+1].startswith("D100"))
                m = [["D100","效果"]]
                for s in ps[start+2:]:
                    mo = re.match(r"^(\d+(?:-\d+|\+)?)\s+(.+)",s)
                    if mo: m.append(list(mo.groups()))
                    else: m[-1][-1] += s
                    if m[-1][0] in ("75+","100"): break
                save(suffix,title,m,1,"原文存在相邻骰点区间重叠，交界点由 GM 裁决。")
        if page==RT+"45":
            # The exported source alternates tables and ordinary paragraphs.
            groups = []
            for el in doc.xpath("//table/caption|//tr|//p[not(ancestor::table)]"):
                vals = [clean(c.text_content()) for c in el] if el.tag=="tr" else [clean(el.text_content())]
                vals = [v for v in vals if v]
                if not vals: continue
                if LABEL.match(vals[0]): groups.append((vals[0],[["投点","效果"]]))
                elif groups and RANGE.fullmatch(vals[0]): groups[-1][1].append([vals[0]," ".join(vals[1:])])
                elif groups and len(groups[-1][1])>1: groups[-1][1][-1][1] += " "+" ".join(vals)
            for i,(title,m) in enumerate(groups,1):
                save(i,title,m,1 if i==1 else 5,"本章原网页有缺行与文字错列。保留可识别的原始区间，缺漏处请核对原书。")
            continue
        if re.fullmatch(r"core-bookmark(?:1[4-9]|2[01])",page):
            groups=[]
            for i,t in enumerate(tables,1):
                for row in trim(rows(t)):
                    if row[0]=="": row=row[1:]
                    v=[x for x in row if x]
                    if len(v)==1 and re.match(r"^(?:等阶|.*属性提升)",v[0]):
                        groups.append([v[0],[],i])
                    elif len(v)==1 and v[0]=="升":
                        groups[-1][0] += v[0]
                    elif groups:
                        groups[-1][1].append(row)
            for n,(title,m,i) in enumerate(groups,1):
                save(n,title,m,i)
            continue
        if page in (RT+"111",RT+"106",RT+"124"):
            groups = []
            for i,t in enumerate(tables,1):
                caption = clean(t.xpath("string(caption)"))
                if caption: groups.append((caption,[],i))
                for row in trim(rows(t)):
                    vals = [c for c in row if c]
                    if len(vals)==1 and LABEL.match(vals[0]): groups.append((vals[0],[],i))
                    elif page==RT+"124" and i==4: groups[-1][1].append(vals)
                    elif len(vals)==1 and groups[-1][1]:
                        if not (i==3 and page==RT+"106"): groups[-1][1][-1][-1] += vals[0]
                    else: groups[-1][1].append(vals)
            for n,(title,m,i) in enumerate(groups,1):
                note = "本版 CHM 缺表 9-11「能量致命伤效果——手臂」，其余部位按原表列出。" if page==RT+"111" and "能量" in title else ""
                save(n,title,m,i,note=note)
            continue
        joins = JOIN.get(page,{})
        for i,t in enumerate(tables,1):
            if any(lo<i<=hi for lo,hi in joins.items()): continue
            m = trim(rows(t))
            if not m: continue
            for nxt in tables[i:joins.get(i,i)]:
                more = trim(rows(nxt))
                if page==COMBAT and i==1 and len(more[0])==1:
                    m[-1][-1] += more.pop(0)[0]
                m += more
            m = trim(m)
            heading = clean(t.xpath("string(preceding::*[self::h2 or self::h3 or self::h4 or self::h5][1])"))
            prev = clean(t.xpath("string(preceding::p[not(ancestor::table)][1])"))
            caption = clean(t.xpath("string(caption)"))
            if page==RT+"35":
                if i==13: m.insert(0,prev.split())
                if i==19: m.insert(0,m.pop(1))
                if i in (1,16,19,23,25,26): m = [r[1:] if r[0]=="" else r for r in m]
                if i==25: caption=m[1][0]; m=m[2:]+m[:1]
            first = [c for c in m[0] if c]
            title = TITLES.get(page,{}).get(i) or caption
            if page=="topic030" and heading=="181-182" and m[0][0]=="名称":
                title = "无畏武器 · "+m[1][0]
            if not title and len(prev)<=55 and (LABEL.match(prev) or prev.endswith("表")): title=prev
            if len(first)==1 and len(first[0])<=40 and len(m)>1 and (not title or first[0]==title):
                title=first[0]
                m.pop(0)
            if page==COMBAT and i==4:
                m.insert(0,["一次命中","两次命中","三次命中","四次命中","五次命中","其余命中"])
            has_header = len(m)>1 and not RANGE.match(m[0][0]) and (bool(t.xpath(".//th")) or max(map(len,m[0]))<=18)
            if not title:
                title = heading or chapter
                if title == chapter and has_header and len(tables)>1:
                    title += " · "+" / ".join([x for x in m[0] if x][:2])[:28]
            note = "CHM 此处缺少 54。英文核心表 6-2 印作 5–56，审判庭数据板暂按 54–56 处理，由 GM 裁定。" if page=="b01_0188" and i==1 and any(r[0]=="55–56" for r in m) else ""
            save(i,title,m,note=note,has_header=has_header)
    assert records and len(records)==len({r["id"] for r in records})
    records.sort(key=lambda r:r["rank"])
    (TARGET/(system+".js")).write_text("window.tableLibrary="+json.dumps(records,ensure_ascii=False,separators=(",",":"))+";\n", encoding="utf-8")
    print(system,len(records),"tables")

if __name__=="__main__":
    for system in SYSTEMS:
        build(system)
