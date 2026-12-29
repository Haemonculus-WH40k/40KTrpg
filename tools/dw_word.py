"""Build the supplied Deathwatch Chinese Word supplements as CHM HTML fragments.

Run from the workspace containing 死亡守望, or pass --source and --out.
Requires python-docx 1.2 and lxml. This is a source-specific importer. Paragraph
offsets below are zero based, include empty paragraphs and exclude table cells.
No values are filled from other editions, other books or guessed translations.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import struct
from collections import Counter
from html import escape
from pathlib import Path
from zipfile import ZipFile

import docx
from docx.table import Table
from lxml import html


def clean(value):
    return value.strip().replace("**", "").strip()


def norm(text):
    return re.sub(r"\s+", "", text.replace("<strong>", "").replace("</strong>", ""))


def par(text, *, bold=False, italic=False, labels=True):
    s = clean(text)
    if not s:
        return ""
    if s.startswith(("· ", "- ")):
        s = s[:2] + clean(s[2:])
    t = escape(s, quote=False)
    t = t.replace("&lt;strong&gt;", "<strong>").replace("&lt;/strong&gt;", "</strong>")
    if bold:
        t = "<strong>" + t + "</strong>"
    elif italic:
        t = "<em>" + t + "</em>"
    elif labels:
        m = re.match(r"^([^。，！？；、“”\n:：]{1,48}[：:])", t)
        if m and not re.search(r"(?:《|学识：|按表|章表|见规则书)", m[1]) and (
                len(m[1]) < 14 or re.search(r"[a-zA-Z(（]", m[1])):
            t = "<strong>" + m[1] + "</strong>" + t[m.end():]
        elif t.startswith("· ") or t.startswith("“恶魔威压”"):
            t = re.sub(r"^([^。:：]{1,65}[：:])", r"<strong>\1</strong>", t)
    return "<p>" + t + "</p>"


def field_html(text):
    # Put translated and abbreviated characteristic names on separate lines.
    label = escape(text)
    bilingual = re.fullmatch(r"([a-zA-Z一-龥]+) ?([（(][a-zA-Z一-龥]+[）)])", label)
    if bilingual:
        label = bilingual[1] + "<br>" + bilingual[2]
    return '<th scope="col">' + label + "</th>"


def panel(caption, fields, rows, kind="rules", anchor=None):
    assert caption and fields and rows
    attrs = ' class="' + kind + '"'
    if anchor:
        attrs += ' id="' + anchor + '"'
    body = [f"<table{attrs}>", "<caption>" + escape(caption) + "</caption>",
            "<thead><tr>" + "".join(field_html(f) for f in fields)
            + "</tr></thead>", "<tbody>"]
    for row in rows:
        assert len(row) == len(fields), (caption, fields, row)
        body.append("<tr>" + "".join("<td>" + escape(v) + "</td>" for v in row) + "</tr>")
    body.extend(("</tbody>", "</table>"))
    return "\n".join(body)


def profile(caption, fields, values):
    assert len(fields) == len(values) == 9, (caption, fields, values)
    return panel(caption, fields, [values], "profile")


def stat_values(data, suffix=False):
    expr = r"(?:\d\d|—)(?:\s*\(\d+\))?" if suffix else r"(?:\(\d+\)\s*)?(?:\d\d|—)"
    result = re.findall(expr, data)
    assert norm("".join(result)) == norm(data), data
    return result


class Book:
    """Validate every input character against the generated pages and retain an audit trail."""

    def __init__(self, source, book, credit=""):
        self.source, self.book, self.credit = source, book, credit
        self.pages = {}
        self.expected, self.notes = [], []
        self.file = ""
        self.excluded, self.page_ranges = {}, {}
        self.anchors = set()
        self.cell_values = {}
        self.reordered = {}

    def start(self, stem, title, short=None):
        self.file = stem + ".html"
        assert self.file not in self.pages
        self.pages[self.file] = (short or title, [])
        self.heading(1, 0, title)

    def add(self, fragment):
        if fragment:
            self.pages[self.file][1].append(fragment)

    def heading(self, depth, i, text):
        stem = self.file[:-5]
        identifier = f"{stem}-p{i}"
        assert identifier not in self.anchors
        self.anchors.add(identifier)
        self.add(f'<h{depth} id="{identifier}">{escape(clean(text))}</h{depth}>')

    def finish(self, out, manifest, audit):
        stats, rendered = [], []
        for file, (title, parts) in self.pages.items():
            markup = "\n".join(parts) + "\n"
            root = html.fragment_fromstring(markup, create_parent="div")
            assert len(root.findall("h1")) == 1 and root[0].tag == "h1"
            level = 0
            for h in root.xpath("//h1|//h2|//h3|//h4"):
                assert len(h.text_content()) < 128 and not re.fullmatch(r"[\d —()]+", h.text_content())
                assert 1 <= int(h.tag[1]) <= level + 1, (h.text_content(), level)
                level = int(h.tag[1])
            for link in root.iter("a"):
                target, _, anchor = link.get("href").partition("#")
                assert not target or target in self.pages
                if anchor:
                    assert anchor in self.anchors and f'id="{anchor}"' in "\n".join(self.pages[target or file][1])
            tables = []
            for t in root.iter("table"):
                width = len(t.findall("./thead/tr/th"))
                rows = t.findall("./tbody/tr")
                assert t.find("caption") is not None and width >= 2 and rows
                assert all(len(r.findall("./td")) == width for r in rows)
                tables.append(dict(title=t.findtext("caption"), columns=width, rows=len(rows)))
            txt = root.text_content()
            assert not re.search(r"[\x00-\x08\x0B-\x1F\uFFFD]|\*\*|</?strong>", txt)
            rendered.append(txt)
            # Every source paragraph and nonempty table cell must survive on its own page.
            # A few OCR rows require the numeric cells to be repositioned; validate these
            # against complete, recombined label-value pairs instead of the broken order.
            a, b = self.page_ranges[file]
            content = norm(txt)
            lookup = []
            for table in root.iter("table"):
                headers = table.xpath("./thead/tr/th")
                for row in table.xpath("./tbody/tr"):
                    values = row.xpath("./td")
                    lookup.extend(norm(k.text_content()+v.text_content()) for k, v in zip(headers, values))
                    lookup.append(norm(row.text_content()))
            checked = []
            for idx in range(a, b+1):
                text = norm(self.expected[idx])
                if not text:
                    continue
                if idx in self.reordered:
                    assert all(norm(t) in lookup or norm(t) in content for t in self.reordered[idx]), (file, idx)
                else:
                    assert text in content, (file, idx, text[:32])
                checked.append(idx)
            cells = self.cell_values.get(file, [])
            assert all(norm(c) in content for c in cells)
            stats.append(dict(file=file, chars=len(content), tables=tables,
                              matched_paragraphs=len(checked), matched_cells=len(cells),
                              recombined_rows=[idx for idx in self.reordered if a <= idx <= b],
                              headings=len(root.xpath("//h1|//h2|//h3|//h4"))))
            (out / file).write_text(markup, encoding="utf-8")
            manifest.append(dict(file=file, title=title, book=self.book, source=self.source.name,
                                 credit=self.credit))

        want = norm("".join(self.expected))
        got = norm("".join(rendered))
        assert Counter(want) == Counter(got), (
            self.source.name, "missing", Counter(want) - Counter(got),
            "extra", Counter(got) - Counter(want))
        audit.append(dict(source=self.source.name, sha256=hashlib.sha256(self.source.read_bytes()).hexdigest(),
                          characters=len(want), character_inventory_match=True, pages=stats,
                          source_offsets=self.page_ranges, removed_layout_labels=self.excluded,
                          review=self.notes))


def read_doc(path):
    """Read only the single-run, contiguous Unicode Word files in this collection."""
    data = path.read_bytes()
    if data[:8] != bytes.fromhex("d0cf11e0a1b11ae1") or data[512:514] != b"\xec\xa5":
        raise ValueError(f"Unrecognised DOC format {path.name}")
    start = struct.unpack_from("<I", data, 512 + 24)[0]
    nchars = struct.unpack_from("<I", data, 512 + 76)[0]
    text = data[512 + start:512 + start + 2*nchars].decode("utf-16-le")
    assert text.endswith("\r") and not re.search(r"[\x00-\x0c\x0e-\x1f]", text)
    return [s.strip() for s in text.split("\r")]


# Source file, catalogue entry, title offset, heading depths and original print artefacts.
SHORT = [
    ("帝国之拳初创战团", "帝国之拳初创战团", None,
     {2: 2, 4: 3, 16: 2, 18: 3, 25: 3, 34: 2}, set()),
    ("芬里格狼", "芬里斯狼与随从规则", None,
     {2: 2, 8: 2, 31: 2}, set()),
    ("恐虐大魔", "嗜血者（恐虐）", 7,
     {50: 2, 58: 2, 61: 2, 72: 2}, {5}),
    ("奸奇大魔", "万变魔君（奸奇）", 8,
     {38: 2, 48: 2, 78: 2}, set()),
    ("AI翻译的纳垢大魔", "大不净者（纳垢）", 4,
     {27: 2, 50: 2, 55: 2, 63: 2}, {0, 30}),
    ("色孽大魔", "守秘者（色孽）", 6,
     {42: 2, 51: 2, 55: 2, 58: 2}, {4, 27, 49}),
    ("湮灭者", "湮灭者", 6,
     {41: 2, 53: 2, 58: 2, 61: 2, 64: 2, 69: 2}, {4, 27, 56, 67}),
]


def short_doc(source, ordinal, name, label, title, headings, skip):
    path = source / (name + ".doc")
    group = "战团与随从" if ordinal <= 2 else "混沌势力"
    book = Book(path, group, "AI 翻译" if name.startswith("AI") else "")
    lines = read_doc(path)
    for i, s in enumerate(lines):
        if i in skip or s == "---":
            book.excluded[i] = s
            lines[i] = ""
        elif re.match(r"^第[一二]页：", s):
            book.excluded[i] = s[:4]
            lines[i] = s[4:]
    h1 = lines[title] if title is not None else label
    book.start(f"dw-w{ordinal:02}", h1, label)
    book.expected = [clean(v) for v in lines] + ([h1] if title is None else [])
    book.page_ranges[book.file] = [0, len(lines)-1]
    order = list(range(len(lines)))
    special = {}
    if name == "AI翻译的纳垢大魔":
        pairs = [s[2:].split(" ", 1) for s in lines[32:41]]
        special[29] = profile(lines[29], [a for a, b in pairs], [b for a, b in pairs])
        skip = skip | set(range(32, 41))
        for i in range(32, 41):
            book.expected[i] = book.expected[i][2:]
            book.reordered[i] = [book.expected[i]]
    elif name == "恐虐大魔":
        pairs = [s.strip().rsplit(" ", 1) for s in lines[40][2:].split("|")]
        special[38] = profile(lines[38], [a for a, b in pairs], [b for a, b in pairs])
        book.expected[40] = book.expected[40][2:].replace("|", "")
        book.reordered[40] = [s.strip() for s in lines[40][2:].split("|")]
        skip = skip | {40}
        order = order[:58] + order[64:67] + order[58:64] + order[67:]
        book.notes.append("原稿第 64–66 段为特殊规则的续文，接回冒险种子侧栏之前。")
    elif name != "帝国之拳初创战团":
        i = {"奸奇大魔": 60, "芬里格狼": 12}.get(name, 29)
        fields = re.findall(r"[A-Za-z一-龥]+ ?\([^)]+\)", lines[i+2])
        values = stat_values(lines[i+3], suffix=name in {"色孽大魔", "湮灭者"})
        special[i] = profile(lines[i], fields, values)
        skip = skip | {i+2, i+3}
        if name == "奸奇大魔":
            order = order[:38] + order[60:] + order[38:60]
            book.notes.append("属性档案与特殊规则移到冒险种子和泰隆附录前，与其余大魔条目保持一致。")
        elif name == "芬里格狼":
            # Duplicate English label in original. Keep one copy, preserve the value.
            book.expected[17] = book.expected[17].replace("wounds（ wounds）", "wounds")
            a, b = book.expected[17].split("wounds")
            special[17] = par(a) + par("wounds" + b)
            book.notes.append("文件名为芬里格狼，依正文使用芬里斯狼。第 17 段重复的 wounds 标签合并，数值依原稿。")
        elif name == "色孽大魔":
            book.expected[34] = lines[34].replace("|", "")
            special[34] = "".join(par(s) for s in lines[34].split("|"))
        elif name == "湮灭者":
            book.notes.append("稿内标注原书第 119–120 页。")
    for i in order:
        s = lines[i]
        if i in skip or i == title or not s:
            continue
        if i in special:
            book.add(special[i])
        elif i in headings:
            book.heading(headings[i], i, s)
        else:
            book.add(par(s, italic=s.startswith("——")))
    return book


def open_docx(path, paragraph_count, table_count):
    with ZipFile(path) as archive:
        assert not any(p.startswith("word/media/") for p in archive.namelist())
    doc = docx.Document(path)
    assert len(doc.paragraphs) == paragraph_count and len(doc.tables) == table_count
    return doc


def first_run(p):
    return next((r for r in p.runs if r.text.strip()), None)


def acheros(source):
    path = next(source.glob("DW-阿基*.docx"))
    doc = open_docx(path, 325, 26)
    book = Book(path, "阿基里斯远征 · 阿克戎斯突出部")
    ps = [p.text.strip() for p in doc.paragraphs]
    book.expected = ps.copy()
    starts = [0, 15, 88, 145, 245, 289]
    stems = {i: f"dw-w08-{n:02}" for n, i in enumerate(starts, 1)}
    explicit_tables = {58, 65, 77, 84, 262}
    for start, stop in zip(starts, starts[1:] + [len(ps)]):
        book.page_ranges[stems[start] + ".html"] = [start, stop-1]
    book.notes += [
        "保留中文稿内明确标注的英文规则原文，原有 5 张九栏属性表按原单元格导入。",
        "第 72、143、275、306 段在九项属性前列出加值，基础值仅 7 或 8 项，无法确定缺值位置。"
        "保留原字段与数列，不猜测列位。",
        "21 个单格表是规则、报告和旁注，转为可检索侧栏。",
    ]
    for i in (72, 143, 275, 306):
        book.notes.append(f"{i}: {ps[i]}")
    i = -1
    caption = ""
    count = 0
    for item in doc.iter_inner_content():
        if isinstance(item, Table):
            cells = [[cell.text.strip() for cell in row.cells] for row in item.rows]
            book.expected.extend(s for row in cells for s in row)
            book.cell_values.setdefault(book.file, []).extend(c for row in cells for c in row if c)
            if len(cells[0]) == 9:
                assert caption and len(cells) == 2
                book.add(profile(caption, *cells))
                caption = ""
                count += 1
            else:
                assert len(cells) == len(cells[0]) == 1
                box = ['<div class="box">']
                en = cells[0][0].startswith("▣")
                for k, p in enumerate(item.cell(0, 0).paragraphs):
                    t = p.text.strip()
                    if t.startswith("Movement:"):
                        box.extend(par(q) for q in re.split(r"\s+(?=Wounds:)", t))
                    else:
                        box.append(par(t, bold=k == 0 or (k == 1 and en)))
                book.add("\n".join(box + ["</div>"]))
            continue
        i += 1
        s = ps[i]
        if not s:
            continue
        r = first_run(item)
        if i in starts:
            book.start(stems[i], s, s.split("（")[0])
        elif 4 <= i <= 9:
            ref = "dw-w08-01.html#dw-w08-01-p11" if i == 4 else stems[starts[i-4]] + ".html"
            book.add(f'<p><a href="{ref}">{escape(s)}</a></p>')
        elif i in explicit_tables:
            caption = s
        elif i in (72, 143, 275, 306):
            book.add('<div class="box">' + par(s) + "</div>")
        elif r.bold:
            depth = 2
            if i in {127, 133, 140, 217, 219, 221, 233, 237, 240, 242, 271, 278, 281, 285,
                     305, 308, 311, 314, 317, 320}:
                depth = 3
            elif i in {71, 142, 274}:
                depth = 3 if i == 71 else 4
            elif i in {223, 225, 227}:
                depth = 4
            book.heading(depth, i, s)
        else:
            book.add(par(s, italic=r.italic, labels=i != 1))
    assert count == 5 and not caption
    return book



def ark_rules(ps, book):
    """Recover just the eight tables for which this translation supplies the cells."""
    special, skip = {}, set()
    anchors = {}

    def table(first, last, heading, fields, rows, tail=""):
        num = re.match(r"表\s*(\d)[–−-](\d+)", heading)
        key = "dw-ark-" + "-".join(num.groups())
        anchors["-".join(num.groups())] = key
        special[first] = panel(heading, fields, rows, anchor=key)
        if tail:
            special[last] = par(tail)
            if first in (1190, 1248):
                book.reordered[last] = [ps[last].removesuffix(tail), tail]
        skip.update(range(first+1, last if tail else last+1))

    caption = "表 0–1：受限资料"
    cols = ["信息", "使用的技能", "难度", "特定专精技能测试加值"]
    items, footer = "".join(ps[41:44]).split("†")
    items = items.removeprefix(caption + "".join(cols))
    rows = re.findall(r"(.*?)(学识：.*?）)((?:极难|困难)（–\d+）)(死亡守望\S+? \+\d+)?", items)
    assert len(rows) == 5 and "".join("".join(r) for r in rows) == items
    table(41, 43, caption, cols, rows, "†" + footer)

    cols = ["技能测试结果", "获得的信息"]
    rows = []
    for line in ps[316:322]:
        m = re.fullmatch(r"(失败|.+?净成功)(.+)", line.removeprefix("".join(cols)))
        rows.append(m.groups())
    table(315, 321, ps[315], cols, rows)

    rows = []
    for i, line in enumerate(ps[1037:1042], 1):
        s = line.removeprefix("成功程结果度")
        number = re.search(r"\d+\+?", s)
        assert number[0] == (str(i) if i != 5 else "5+")
        rows.append((number[0], s[:number.start()] + s[number.end():]))
        book.reordered[1036+i] = ["".join(rows[-1])]
    table(1036, 1041, ps[1036], ["成功程度", "结果"], rows)
    special[1036] += par(ps[1035] + ps[1042])
    skip.update([1035, 1042])

    cols = ["事迹", "获得的经验值"]
    rows = re.findall(r"(.+?)([0-9]+ XP)", ps[1065].removeprefix("".join(cols)))
    assert len(rows) == 7
    table(1064, 1065, ps[1064], cols, rows)

    cols = ["主要目标难度", "规模", "威胁等级"]
    rows = re.findall(r"(新手|熟练|老兵)(\d+(?:–\d+|\+))(.+?)(?=新手|熟练|老兵|$)", ps[1099])
    assert len(rows) == 3
    table(1098, 1099, ps[1098], cols, rows)

    cols = ["掷骰", "最低", "较低", "较高", "极高", "极限"]
    for n in (1190, 1206):
        text, rows = ps[n+1].removeprefix("".join(cols)), []
        for j in range(5):
            m = re.match(r"(\d+–\d+)((?:(?:次要|标准|重大)..){5})", text)
            assert m[1] == f"{j*20+1:02}–{(j+1)*20}"
            rows.append([m[1]] + re.findall(r".{4}", m[2]))
            text = text[m.end():]
        table(n, n+1, ps[n], cols, rows, text)

    cols = ["情况", "修正"]
    text, tail = ps[1249].removeprefix("".join(cols)).split("钛族帝国")
    names = [f"威胁等级{level}" for level in ("最低", "较低", "较高", "极高", "极限")] + [
        "规模 5 或以下", "规模 11 或以上", "船体类型为异形船只：兽人", "船体类型为异形船只：灵族",
        "船体类型为受污染构造或亚空间孕育的造物",
    ]
    rows = []
    for j, name in enumerate(names):
        assert text.startswith(name)
        end = text.index(names[j+1]) if j+1 < len(names) else len(text)
        rows.append((name, text[len(name):end]))
        text = text[end:]
    table(1248, 1249, ps[1248], cols, rows, "钛族帝国" + tail)
    return special, skip, anchors


def ark_profiles(ps, special, skip):
    count = 0
    for i, s in enumerate(ps):
        if "武器技能射击技能" not in s:
            continue
        header = re.match(r"(.+?)武器技能射击技能力量韧性敏捷智力感知意志(恐惧|魅力)", s)
        fields = ["武器技能", "射击技能", "力量", "韧性", "敏捷", "智力", "感知", "意志", header[2]]
        if header.end() == len(s):
            nums, movement = ps[i+1], ps[i+2]
            skip.update((i+1, i+2))
        else:
            nums, movement = s[header.end():].split("移动：")
            movement = "移动：" + movement
        rows = re.split(r"(?=伤势：|护甲：|技能：)", movement)
        assert len(rows) == 3 and rows[0].startswith("移动：") and rows[1].startswith("伤势：")
        special[i] = profile(header[1], fields, stat_values(nums)) + "".join(par(t) for t in rows)
        count += 1
    assert count == 28


def ark_format(ps, special, skip):
    # Page breaks in mid-sentence, including around two displaced sidebars.
    joins = (16, 286, 392, 546, 673, 746, 931, 1029, 1182, 1423,
             1621, 1647, 1765, 1804, 1823, 1889, 1901, 1907)
    for n in joins:
        special[n] = par(ps[n] + ps[n+1], bold=n in (1901, 1907))
        skip.add(n+1)
    special[499] = par(ps[499] + ps[502])
    skip.add(502)
    s, title = ps[1829].split("。")
    special[1828] = par(ps[1828] + s + "。")
    ps[1829] = title
    for n in (413, 656, 1069):
        pre, text = ps[n].split("奖励：")
        xp, renown = text.split("声望")
        main, secondary = re.split(r"(?<=300 XP)(?=每完成)|(?<=300 经验值)(?=完成每项)", xp[3:])
        special[n] = (par(pre + "奖励：") + par(xp[:3], bold=True) + par(main)
                      + par(secondary) + par("声望", bold=True) + par(renown))
    special[128] = "".join(par(s) for s in re.split(r"(?=主要目标：)", ps[128]))
    special[1068] = par(ps[1068], bold=True)
    special[1898] = par(ps[1898], bold=True)
    special[4] = par(ps[4], italic=True)
    special[6] = par(ps[6], italic=True)
    for n, key in {497: "宣誓", 510: "任务复杂状况", 588: "运用军医杜恩"}.items():
        assert ps[n].startswith(key)
        special[n] = f"<p><strong>{key}</strong> {escape(ps[n][len(key):])}</p>"
    # Extract the existing step labels into a clickable index.
    parts = re.split(r"(?=步骤 \d+：)", "".join(ps[1081:1085]))
    destinations = [i for i, text in enumerate(ps) if i >= 1085 and re.match(r"步骤 \d+：", text)]
    assert len(destinations) == len(parts)-1 == 11
    special[1081] = par(parts[0]) + '<div class="box">' + "\n".join(
        f'<p><a href="#dw-w09-05-p{i}">{escape(t)}</a></p>' for i, t in zip(destinations, parts[1:])
    ) + "</div>"
    skip.update((1082, 1083, 1084))
    ps[662] += " " + ps[663]
    skip.add(663)


def ark_heading(i, run, s):
    if i in (1719, 1776) or re.match(r"步骤 \d+：", s):
        return 2
    if not run.bold:
        return None
    if run.font.size.pt >= 14:
        return 2
    children = [(21, 31), (61, 78), (145, 160), (166, 179), (187, 191), (256, 263),
                (329, 343), (349, 377), (427, 438), (729, 744), (751, 774), (824, 837),
                (841, 865), (920, 937), (941, 960)]
    return 4 if any(lo <= i <= hi for lo, hi in children) else 3


def ark(source):
    path = next(source.glob("DW-失落*.docx"))
    doc = open_docx(path, 1910, 0)
    book = Book(path, "失落灵魂之舟")
    paragraphs = doc.paragraphs
    ps = [p.text.strip() for p in paragraphs]
    book.expected = ps.copy()
    book.notes += [
        "8 张规则表和 28 张九栏属性表从正文重建。表 0–1 两处无加值的格子按稿留空。",
        "原稿仅引用未列数据的表为 1–2、4–5、4–6、4–8、4–9、4–10、4–11、4–12。"
        "表 4–2 同样未见。另有对核心规则书表格的引用。",
        "第 1037–1041 段的表头与判定数值插在正文中，已拆回各自的列，并接续表两端第 1035、1042 段。",
        "附录前四份资料末列为魅力，其余 24 份末列为恐惧，依中文稿原样保留。",
        "第 871、978、1136、1895、1899 段有错漏或残句，按中文稿保留，未猜补。",
        "第 500–501 段为插入的侧栏，移至第 510 段后。卷末广告与封底文字单独收录。",
        "表 3–2、4-3、4-4、4-7 回归各自引述段之后，原本与表粘连的后文仍留在对应子条目。",
    ]
    special, skip, anchors = ark_rules(ps, book)
    book.anchors.update(anchors.values())
    ark_profiles(ps, special, skip)
    ark_format(ps, special, skip)
    starts = [0, 105, 417, 659, 1072, 1499, 1896]
    titles = [5, 105, 417, 659, 1072, 1499, 1900]
    for j, (start, stop, title) in enumerate(zip(starts, starts[1:] + [len(ps)], titles), 1):
        book.start(f"dw-w09-{j:02}", ps[title], ps[title].split("（")[0])
        book.page_ranges[book.file] = [start, stop-1]
        order = list(range(start, stop))
        if j == 3:
            order = list(range(start, 500)) + list(range(502, 511)) + [500, 501] + list(range(511, stop))
        if j == 4:
            order.remove(1064)
            order.insert(order.index(1068), 1064)
        if j == 5:
            # Attach each common table to its introduction, leaving the paragraph after
            # the merged cells in its original subsection.
            for table, following in ((1190, 1170), (1206, 1201), (1248, 1239)):
                order.remove(table)
                order.insert(order.index(following), table)
        if j == 7:
            order = list(range(1900, stop)) + list(range(start, 1900))
        for i in order:
            text = ps[i]
            if i == title or i in skip or not text:
                continue
            if i in special:
                book.add(special[i])
                continue
            if i == 1715:
                # The first section in this group starts mid-entry in the supplied translation.
                name = "维克托里品系基因窃取者"
                assert name in text
                book.heading(2, i, name)
                book.expected.append(name)
            if i == 1896:
                name = "太空废船：死亡天使——卡牌游戏"
                assert name in text
                book.heading(2, i, name)
                book.expected.append(name)
            topics = {513: "威胁等级与规模", 514: "遭遇", 516: "灾变", 517: "船体类型",
                      518: "建筑与技术", 519: "生命形态", 520: "环境", 522: "亚空间效应",
                      524: "发现", 526: "访客"}
            if i in topics:
                key = topics[i]
                assert text.startswith(key)
                book.heading(4, i, key)
                book.add(par(text[len(key):]))
                continue
            depth = ark_heading(i, first_run(paragraphs[i]), text)
            if depth:
                book.heading(depth, i, text)
                continue
            p = par(text, italic=text.startswith("——"))
            # Only link references for which the supplied chapter has actual rows.
            def link(m):
                ref = "-".join(m.groups())
                if ref not in anchors:
                    return m[0]
                return f'<a href="#{anchors[ref]}">{m[0]}</a>'
            book.add(re.sub(r"表\s*(\d)[–−-](\d+)", link, p))
    return book


def build(source, out):
    out.mkdir(parents=True, exist_ok=True)
    manifest, audit = [], []
    books = [short_doc(source, i, *row) for i, row in enumerate(SHORT, 1)]
    books += [acheros(source), ark(source)]
    for book in books:
        book.finish(out, manifest, audit)
    (out / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    (out.parent / "word-audit.json").write_text(json.dumps(audit, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{len(books)} sources, {len(manifest)} pages, "
          f"{sum(len(p['tables']) for a in audit for p in a['pages'])} tables.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=Path("死亡守望"))
    parser.add_argument("--out", type=Path, default=Path("tmp/dw63/word"))
    args = parser.parse_args()
    build(args.source, args.out)
