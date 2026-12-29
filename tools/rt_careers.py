"""Rebuild the eight Chinese career chapters using RT Core, pp. 41–71.

Within these eight chapters a physical page break has no bearing on the rank.
Only the printed '等阶 N ... 提升' rows and characteristic captions delimit tables.
"""
import re

from lxml import html
from lxml.etree import SubElement

# English Core Rulebook with v1.4 errata, printed pp. 47 and 51. The supplied
# translation ends both careers after rank 7. Use the neighbouring Chinese
# tables' terminology. Preserve rank-specific costs even for shared talents.
_RANK_EIGHT = {
    15: [
        ("柔术 +20", "200", "技能", "柔术 +10"),
        ("搜索 +20", "200", "技能", "搜索 +10"),
        ("静默行动 +20", "200", "技能", "静默行动 +10"),
        ("求生 +20", "200", "技能", "求生 +10"),
        ("驯兽 +10", "200", "技能", "驯兽"),
        ("断裂打击", "200", "天赋", "WS 50"),
        ("异种武器训练 (择一)", "200", "天赋", ""),
        ("刚毅线圈", "200", "天赋", ""),
        ("皮糙肉厚 (x2)", "200", "天赋", ""),
        ("剑术大师", "500", "天赋", "WS 30, 近战武器训练（任意）"),
        ("反戈一击", "500", "天赋", "WS 40"),
        ("黑暗灵魂", "500", "天赋", ""),
        ("双重打击", "500", "天赋", "Ag 40, 双持客（近战）"),
        ("无所畏惧", "500", "天赋", ""),
        ("有口皆碑 (帝国卫队)", "500", "天赋", "Fel 50, 平等待遇 (帝国卫队)"),
        ("赴汤蹈火", "500", "天赋", "纪律严明"),
        ("迅捷攻击", "500", "天赋", "WS 35"),
        ("徒手大师", "500", "天赋", "WS 45, Ag 40, 徒手战士"),
        ("虚空战术家", "500", "天赋", "Int 35"),
        ("铜墙铁壁", "500", "天赋", "Ag 35"),
    ],
    16: [
        ("啰哩叭嗦 +20", "200", "技能", "啰哩叭嗦 +10"),
        ("化学使用 +10", "200", "技能", "化学使用"),
        ("指挥 +20", "200", "技能", "指挥 +10"),
        ("恐吓 +20", "200", "技能", "恐吓 +10"),
        ("学术知识 (传说) +10", "200", "技能", "学术知识 (传说)"),
        ("有口皆碑 (帝国卫队)", "200", "天赋", "Fel 50, 平等待遇 (帝国卫队)"),
        ("有口皆碑 (帝国海军)", "200", "天赋", "Fel 50, 平等待遇 (帝国海军)"),
        ("致命射击", "500", "天赋", "BS 40"),
        ("至死方休", "500", "天赋", "WP 45"),
        ("无所畏惧", "500", "天赋", ""),
        ("难以瞄准", "500", "天赋", "Ag 40"),
        ("纪律严明", "500", "天赋", "WP 30, 指挥"),
        ("闪电反射", "500", "天赋", ""),
        ("仇恨连祷", "500", "天赋", "宿敌"),
        ("精密打击", "500", "天赋", "WS 40, 准确打击"),
        ("灵能等级 8", "500", "天赋", "灵能等级 7"),
        ("灵能能力 (x2)", "500", "天赋", ""),
        ("冲刺", "500", "天赋", ""),
        ("迅捷攻击", "500", "天赋", "WS 35"),
        ("双持客（弹道）", "500", "天赋", "BS 35, Ag 35"),
    ],
}

# Number of advances at each rank, independently counted by printed column.
_COUNTS = {
    14: (20, 21, 20, 20, 20, 20, 20, 20),
    15: (20, 19, 20, 20, 20, 21, 20, 20),
    16: (20, 19, 20, 20, 20, 20, 20, 20),
    17: (21, 20, 20, 20, 20, 20, 20, 20),
    18: (21, 20, 20, 21, 20, 18, 19, 20),
    19: (20, 20, 20, 20, 20, 20, 20, 20),
    20: (20, 20, 20, 20, 20, 20, 20, 20),
    21: (20, 19, 20, 20, 20, 20, 21, 20),
}
_STAT_HEADER = ["属性", "青涩", "中级", "受训", "专家"]
_RANK_HEADER = ["提升", "花费", "类型", "前置条件"]


def _text(node):
    value = " ".join(node.text_content().split())
    # Remove justification spaces without joining abbreviations and numbers.
    return re.sub(r"(?<=[\u3400-\u9fff(（]) (?=[\u3400-\u9fff)）])", "", value)


def _rows(number, wrappers):
    # Physical gutters vary by page. The Chinese edition has no internal
    # blanks in these tables except for the final prerequisite field.
    rows = [[text for cell in row if (text := _text(cell))]
            for wrapper in wrappers for row in wrapper.xpath(".//tr")]
    if number == 16:
        i = rows.index(["等阶 4 超然星语者提"])
        assert rows[i+1] == ["升"]
        rows[i][0] += rows.pop(i+1)[0]
    if number == 17:
        i = rows.index(["+10"])
        assert rows[i-1] == ["学术知识 (帝国战术)", "200", "技能", "学术知识 (帝国战术)"]
        rows[i-1][0] += " " + rows.pop(i)[0]  # printed p. 55, rank 6
    if number == 21:
        i = rows.index(["张区)"])
        assert rows[i-1][0] == "基础知识 (科罗诺斯扩"
        rows[i-1][0] += rows.pop(i)[0]
        tail = wrappers[-1].getnext()
        assert tail.tag == "p" and _text(tail) == "士" and rows[-1][-1].endswith("徒手战")
        rows[-1][-1] += _text(tail)
        tail.getparent().remove(tail)
    return rows


def _tables(number, career, rows):
    groups = []
    for row in rows:
        if len(row) == 1:
            rank = len(groups)
            title = f"等阶 {rank} {career}提升" if rank else career+"属性提升"
            assert row == [title], (number, rank, row)
            groups.append((title, []))
            continue
        matrix = groups[-1][1]
        if not matrix:
            assert row == (_STAT_HEADER if len(groups) == 1 else _RANK_HEADER)
        elif len(groups) == 1:
            assert len(row) == 5 and all(x.replace(",", "").isdigit() for x in row[1:])
        else:
            assert len(row) in (3, 4) and row[1].isdigit() and row[2] in ("技能", "天赋")
            if len(row) == 3:
                row.append("")
        matrix.append(row)
    if number in _RANK_EIGHT:
        assert len(groups) == 8
        groups.append((f"等阶 8 {career}提升", [_RANK_HEADER, *_RANK_EIGHT[number]]))
    if number == 20:
        rank_one = groups[1][1]
        assert len(rank_one) == 19 and rank_one[1][0] == "以物易物"
        rank_one.insert(1, ["警觉", "100", "技能", ""])
        rank_one.insert(3, ["商业", "100", "技能", ""])
    assert tuple(len(data)-1 for _, data in groups) == (9, *_COUNTS[number])
    return groups


def repair(number: int, doc: html.HtmlElement):
    """Replace only the consecutive career table fragments in the supplied DOM."""
    if number not in _COUNTS:
        return
    career = doc.findtext("body/h1")
    wrappers = doc.xpath('//body/div[@class="table-scroll"]')
    assert wrappers and all(a.getnext() is b for a, b in zip(wrappers, wrappers[1:]))
    assert not any(w.xpath(".//*[@id] | .//a | .//img") for w in wrappers)
    groups = _tables(number, career, _rows(number, wrappers))
    nav = html.Element("div", {"class":"rt-crossref"})
    wrappers[0].addprevious(nav)
    for rank, (title, data) in enumerate(groups):
        target = f"career-{rank}"
        link = SubElement(nav, "a", href="#"+target)
        link.text = f"等阶 {rank}" if rank else "属性提升"
        link.tail = "　" if rank < 8 else ""
        wrap = html.Element("div", {"class":"table-scroll", "id":target})
        wrappers[0].addprevious(wrap)
        table = SubElement(wrap, "table", {"class":"core-data-table"})
        caption = SubElement(table, "caption")
        caption.text = title
        if rank == 8 and number in _RANK_EIGHT:
            page = 47 if number == 15 else 51
            caption.text += f"（据英文核心书第 {page} 页补表）"
        if rank == 1 and number == 20:
            caption.text += "（警觉、商业据英文核心书第 65 页补入）"
        # Reserve enough room for costs and skill/talent labels on narrow screens.
        columns = SubElement(table, "colgroup")
        widths = (36, 13, 13, 38) if rank else (28, 18, 18, 18, 18)
        for width in widths:
            SubElement(columns, "col", style=f"width:{width}%")
        header = SubElement(SubElement(table, "thead"), "tr")
        for label in data[0]:
            SubElement(header, "th", scope="col").text = label
        body = SubElement(table, "tbody")
        for values in data[1:]:
            tr = SubElement(body, "tr")
            for value in values:
                SubElement(tr, "td").text = value
    for old in wrappers:
        old.getparent().remove(old)
