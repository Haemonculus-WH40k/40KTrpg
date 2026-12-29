"""Rebuild Rogue Trader 6.3 from an extracted v2.0 and the supplied Chinese Dark Kin PDF.

Requires PyMuPDF 1.26.5 and lxml. The output directory is a standalone, GBK
HTML Help Workshop project. Pass --site to update only the affected web pages.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import shutil
from pathlib import Path

import fitz
from lxml import html as dom

from export_chm_web import parse_hhc, viewer
from rt_tables import native_wide, rebuild_tables
from roguetrader_weapons import WEAPON_CSS, repair_weapons, native_armory

ROOT = Path(__file__).resolve().parents[1]
TITLE = "行商浪人整合v6.3"
BOOK = "黑暗亲族 · The Dark Kin"
VOLUME = "RT黑暗亲族（黑豆职业扩）"
SUBJECTS = {
    "kin": BOOK, "kin-wych": "巫灵", "kin-sky": "空中恐怖（滑板）",
    "kin-flesh": "血肉工匠学徒（血伶人）", "kin-incubus": "梦魇学徒",
    "kin-arms": "梦魇异种武器",
}
NAMES = ["巫灵属性"] + [f"等级{i} 巫灵晋升" for i in range(1, 9)] + [
    "空中恐怖晋升", "血肉工匠学徒晋升", "梦魇异种武器", "梦魇学徒晋升"]
LENGTHS = [9, 16, 19, 23, 23, 21, 22, 22, 23, 23, 26, 4, 23]
for level in range(1, 9):
    SUBJECTS[f"kin-rank{level}"] = NAMES[level]
esc = html.escape


def read(path):
    return path.read_text(encoding="gbk")


def write(path, text):
    path.write_bytes(text.replace("\r\n", "\n").replace("\n", "\r\n").encode("gbk", "xmlcharrefreplace"))


def link(target, text):
    return f'<a href="{esc(target)}">{esc(text)}</a>'


def normalize(s):
    return re.sub(r"\s+", "", s)


def extract(source):
    """Physical line ranges below refer to this PDF's original drawing order."""
    pdf = fitz.open(source)
    assert len(pdf) == 19
    lines, tables = {}, {}
    for page in pdf:
        n = page.number + 1
        lines[n] = [
            txt for block in page.get_text("dict", flags=fitz.TEXTFLAGS_TEXT)["blocks"]
            for row in block["lines"]
            if (txt := "".join(span["text"] for span in row["spans"]).strip())
        ]
        assert lines[n][:3] == ["The Dark Kin", "译者：耶利米", str(n)]
        for t in page.find_tables().tables:
            rows = [[(x or "").replace("\n", "").strip() for x in r] for r in t.extract()]
            name = {"名称": NAMES[11], "属性": NAMES[0]}.get(rows[0][0], rows[0][0])
            if name == NAMES[11]:
                rows[-1] = [rows[-1][0]]
                for r in rows[1:-1]:
                    for col, unit in [(2, "m"), (4, "E"), (9, "kg")]:
                        r[col] = re.sub(r"(?<=\d) *" + unit + "$", " " + unit, r[col])
            if name in tables:
                assert rows[0] == tables[name][0]
                tables[name].extend(rows[1:])
            else:
                tables[name] = rows
    assert list(tables) == NAMES
    assert [len(tables[name])-1-(i == 11) for i, name in enumerate(NAMES)] == LENGTHS
    return lines, list(tables.values())


def build_topics(lines, tables):
    result, keywords, tree = {}, [], []
    # Track all text by source line, including quotes, attribution and notes.
    taken = {n: set() for n in lines}

    def take(page, start, stop=None):
        end = stop if stop is not None else start+1
        ids = set(range(start, end))
        assert ids.isdisjoint(taken[page]) and end <= len(lines[page])
        taken[page].update(ids)
        return "".join(lines[page][start:end])

    def paragraph(page, start, stop=None, field=False):
        s = take(page, start, stop)
        if field:
            title, split, value = s.partition("：")
            assert split and len(title) < 10
            return '<p class="kin-field"><strong>' + esc(title+split) + '</strong>' + esc(value) + '</p>'
        return "<p>" + esc(s) + "</p>"

    def paragraphs(page, *starts):
        return "".join(paragraph(page, a, b) for a, b in zip(starts, starts[1:]))

    def quotation(n, end):
        return ('<blockquote><p>' + esc(take(n, 4, end)) + '</p><p class="kin-credit">' +
                esc(take(n, end)) + '</p></blockquote>')

    def data_table(i):
        rows = tables[i]
        foot = ""
        if i == 6:
            foot = take(8, 98)
        if i == 11:
            foot = rows[-1][0]
            # Eleven fields become eleven rows; keep every dagger, unit and dash.
            rows = list(zip(*rows[:-1]))
        widths = [20]*5 if i in (0, 11) else [36, 14, 14, 36]
        # Table-only topics already have this label as their H1.
        caption = f"<caption>{esc(NAMES[i])}</caption>" if i == 0 else ""
        table_class = "kin-table kin-stats" if i in (0,11) else "kin-table"
        out = [f'<table class="{table_class}" aria-label="{esc(NAMES[i])}">{caption}<colgroup>']
        out += [f'<col style="width:{width}%">' for width in widths]
        out.append('</colgroup><thead><tr>')
        for cell in rows[0]:
            out.append('<th scope="col">'+esc(cell)+'</th>')
        out.append('</tr></thead><tbody>')
        for j, row in enumerate(rows[1:], 1):
            target = f"r{i}-{j}"
            if i != 11:
                keywords.append((row[0] + " · " + NAMES[i], target, i))
            out.append(f'<tr id="{target}">')
            for col, cell in enumerate(row):
                # Add typographic space between Chinese names and English glosses.
                text = esc(re.sub(r"(?<=[\u4e00-\u9fff）])(?=[a-zA-Z])", " ", cell))
                if not col:
                    out.append('<th scope="row">' + text + '</th>')
                else:
                    out.append("<td>" + text + "</td>")
            out.append("</tr>")
        out.append("</tbody></table>")
        if foot:
            out.append('<p class="kin-foot">'+esc(foot)+'</p>')
        return "".join(out)

    def section(key, label, anchor):
        tree.append((2, label, key+".html#"+anchor))
        return f'<h2 id="{anchor}">{esc(label)}</h2>'

    def add(key, body):
        result[key] = body

    def career(key, page, author, breaks):
        label = take(page, 3)
        assert label == SUBJECTS[key]
        tree.append((1, label, key+".html"))
        return quotation(page, author) + paragraphs(page, *breaks)

    def talent(key, page, start, block, anchor):
        title = take(page, start).replace("）", "） ")
        return (section(key, title, anchor) + paragraph(page, start+1, field=True)
                + paragraphs(page, *block))

    tree.append((0, VOLUME, "kin.html"))
    assert take(2, 3) == "黑暗亲族"
    body = '<p class="kin-byline">' + esc(lines[1][1]) + '</p><ol class="kin-list">'
    for i, k in enumerate(("kin-wych", "kin-sky", "kin-flesh", "kin-incubus"), 3):
        label = take(1, i).split(".")[0]
        assert label == SUBJECTS[k]
        body += "<li>" + link(k+".html", label) + "</li>"
    body += '</ol><div class="kin-note"><strong>' + esc(take(1, 7)) + '</strong>'
    body += paragraphs(1, 8, 10, 11, 12, 14) + "</div>"
    body += quotation(2, 7) + paragraphs(2, 8, 11, 14, 18)
    add("kin", body)

    key = "kin-wych"
    body = career(key, 3, 5, [6, 10, 13, 15, 18, 20])
    for start, end in [(20,21), (21,23), (23,25), (25,26), (26,29)]:
        body += paragraph(3, start, end, field=True)
    tree.append((2, NAMES[0], key+".html#stats"))
    body += '<div id="stats">' + data_table(0) + "</div>"
    ranks = []
    for i in range(1, 9):
        rk = f"kin-rank{i}"
        tree.append((2, NAMES[i], rk+".html"))
        ranks.append(link(rk+".html", f"等级 {i}"))
        add(rk, data_table(i))
    add(key, body + '<div class="kin-links"><strong>巫灵晋升</strong>　' + "　".join(ranks) + "</div>")

    key = "kin-sky"
    body = career(key, 11, 6, [7,11,17,21,24,29,34])
    body += "".join(paragraph(11, j, field=True) for j in range(34,37))
    body += paragraph(12, 3, 6, field=True)
    body += talent(key, 12, 6, [8,10,14], "slash")
    body += talent(key, 12, 14, [16,18,20], "arterial")
    add(key, body + section(key, NAMES[9], "advances") + data_table(9))

    key = "kin-flesh"
    body = career(key, 14, 6, [7,12,15,20,24,29])
    body += "".join(paragraph(14, j, field=True) for j in range(29,32))
    body += paragraph(14, 32, 34, field=True)
    body += talent(key, 15, 3, [5,6,8,10], "inspiration")
    body += talent(key, 15, 10, [12,15,18], "physique")
    add(key, body + section(key, NAMES[10], "advances") + data_table(10))

    key = "kin-incubus"
    body = career(key, 17, 6, [7,11,15,19,23,26,28])
    body += "".join(paragraph(17, j, field=True) for j in range(28,31))
    body += paragraph(17, 31, 33, field=True)
    body += talent(key, 18, 3, [5,7,10], "duellist")
    body += talent(key, 18, 10, [12,14,17], "onslaught")
    assert take(18, 17) == NAMES[11]
    tree.append((2, NAMES[11], "kin-arms.html"))
    add("kin-arms", data_table(11))
    body += '<div class="kin-links">' + link("kin-arms.html", NAMES[11]) + '</div>'
    add(key, body + section(key, NAMES[12], "advances") + data_table(12))

    for page, end in {1:14, 2:18, 3:29, 11:37, 12:20, 14:34, 15:18, 17:33, 18:18}.items():
        assert taken[page] == set(range(3, end)), page
    assert taken[8] == {98}
    owners = ["kin-wych"] + [f"kin-rank{i}" for i in range(1,9)] + [
        "kin-sky", "kin-flesh", "kin-arms", "kin-incubus"]
    terms = [(name, owners[i]+".html#"+anchor) for name, anchor, i in keywords]
    terms.extend((r[0].strip("†"), "kin-arms.html") for r in tables[11][1:-1])
    terms.extend([("黑豆职业扩", "kin.html"), ("The Dark Kin", "kin.html"), ("黑暗亲族", "kin.html")])
    for _, title, url in tree:
        if "） " in title:
            zh, en = title.split("） ")
            terms += [(zh.split("（")[0], url), (en, url)]
    return result, tree, terms


def sitemap(label, url):
    return ('<LI><OBJECT type="text/sitemap"><param name="Name" value="' +
            esc(label) + '"><param name="Local" value="' + esc(url) + '"></OBJECT>')


def navigation(key):
    topic = link("kin.html", "黑暗亲族")
    top = [link("index.html", "行商浪人"), topic] if key != "kin" else [link("index.html", "行商浪人")]
    bottom = [link("topic007-h0001.html", "黑暗灵族角色卡创建"),
              link("topic007-h0007.html", "特性与能力"), link("topic007-h0015.html", "新天赋"),
              link("topic007-h0031.html", "黑暗灵族军械库")]
    if key.startswith("kin-rank"):
        n = int(key[-1])
        top.append(link("kin-wych.html", "巫灵"))
        top_links = [link(f"kin-rank{i}.html", str(i)) if i != n else f"<strong>{i}</strong>" for i in range(1,9)]
        top.append("等级 " + "　".join(top_links))
        bottom = [link("kin-wych.html#stats", "巫灵属性")]
        if n > 1:
            bottom.append(link(f"kin-rank{n-1}.html", f"上一等级（{n-1}）"))
        if n < 8:
            bottom.append(link(f"kin-rank{n+1}.html", f"下一等级（{n+1}）"))
    if key == "kin-arms":
        top.append(link("kin-incubus.html", "梦魇学徒"))
        bottom.insert(0, link("kin-incubus.html#advances", "梦魇学徒晋升"))
    return ('<div class="kin-trail">' + '　/　'.join(top) + '</div>',
            '<div class="kin-nav">' + "　·　".join(bottom) + '</div>')


def publish_topic(key, fragment, dest):
    name = SUBJECTS[key]
    before, after = navigation(key)
    if key in ("kin-wych", "kin-sky", "kin-flesh", "kin-incubus"):
        jumps = [link("#"+id_, html.unescape(text).split("（")[0])
                 for id_, text in re.findall(r'<h2 id="([^"]+)">([^<]+)</h2>', fragment)]
        if key == "kin-wych":
            jumps = [link("#stats", "巫灵属性"), link("kin-rank1.html", "等级 1 巫灵晋升")]
        if key == "kin-incubus":
            jumps.insert(-1, link("kin-arms.html", NAMES[11]))
        before += '<div class="kin-trail">' + "　·　".join(jumps) + "</div>"
    title = BOOK if key == "kin" else "黑暗亲族 · " + name
    template = ('<!doctype html><html lang="zh-CN"><head><meta charset="gb2312">'
                '<meta http-equiv="X-UA-Compatible" content="IE=9">'
                '<meta name="viewport" content="width=device-width,initial-scale=1">'
                f'<title>{esc(title)}</title><link rel="stylesheet" href="style.css"></head>'
                f'<body class="kin">{before}<h1>{esc(name)}</h1>{fragment}{after}</body></html>')
    write(dest / (key+".html"), template)
    plain = ' '.join(dom.fragment_fromstring(fragment, create_parent=True).itertext())
    return {"title": title, "url": key+".html", "text": VOLUME + " " + name + " " + plain}


def fix_outline(base, dest):
    plan = json.loads((ROOT/"tools"/"roguetrader_headings.json").read_text(encoding="utf-8"))
    for filename, rule in plan.items():
        original = read(base/filename)
        levels = iter(zip(rule["before"], rule["after"], strict=True))

        def patch(m):
            before, after = next(levels)
            assert m[1] == before, filename
            if before == "1":
                assert " ".join(dom.fromstring(m[0]).text_content().split()) == rule["heading"]
            return f"<h{after}{m[2]}>{m[3]}</h{after}>"

        text = re.sub(r"<h([1-4])(\b[^>]*)>(.*?)</h\1>", patch, original, flags=re.I|re.S)
        assert next(levels, None) is None
        write(dest/filename, text)
    return list(plan)


# The original Chinese chapters remain accessible in full. Place the three
# editorial supplements in the corresponding chapters, separately credited.
SUPPLEMENTS = [
    ("6-2", 45, "灵能现象", 160),
    ("6-3", 45, "亚空间危险", 161),
    ("9-11", 111, "能量致命伤 · 手臂", 252),
]


def add_references(dest, hhc, terms):
    data = json.loads((ROOT/"tables"/"rt-supplement.json").read_text(encoding="utf-8"))
    groups, docs, changed = {}, [], []
    for number, chapter, label, page in SUPPLEMENTS:
        title = "表 " + number + "　" + label
        key = "ref-" + number + ".html"
        url = f"core-bookmark{chapter}.html#bookmark{chapter}"
        groups.setdefault(url, []).append((title, key))
        terms += [(title, key), (label+"（英文核心书补表）", key)]
        header, *rows = data[number]
        assert len(rows) == {"6-2":26, "6-3":18, "9-11":10}[number]
        links = "　·　".join(link("ref-"+n+".html", name) for n, _, name, _ in SUPPLEMENTS if n != number)
        source = f"据《行商浪人》英文核心书（含 1.4 勘误）第 {page} 页整理。"
        reason = "中文底稿缺表。" if chapter == 111 else "中文底稿有错列或缺项。"
        out = ['<!doctype html><html lang="zh-CN"><head><meta charset="gb2312">',
               '<meta http-equiv="X-UA-Compatible" content="IE=9">',
               '<meta name="viewport" content="width=device-width,initial-scale=1">',
               f'<title>{title}</title><link rel="stylesheet" href="style.css"></head>',
               '<body class="kin rt-ref"><div class="kin-trail">',
               link("index.html", "行商浪人"), "　/　",link(url,"受伤" if chapter==111 else "灵能现象"),
               "　/　核心书补表</div>", f"<h1>{title}</h1>",
               f'<p class="rt-credit">{reason}{source}</p><div class="kin-trail">{links}</div>',
               f'<table class="kin-table" aria-label="{title}"><colgroup><col style="width:19%"><col></colgroup>',
               '<thead><tr>', *[f'<th scope="col">{esc(cell)}</th>' for cell in header], '</tr></thead><tbody>']
        for roll, effect in rows:
            text = esc(effect)
            if chapter==45:
                name, sep, rest = text.partition("。")
                if sep:
                    text = f"<strong>{name}</strong>{sep}{rest}"
            if roll == "75+":
                text = text.replace("表 6-3「亚空间危险」",link("ref-6-3.html","表 6-3「亚空间危险」"))
            out.append(f'<tr><th scope="row">{roll}</th><td>{text}</td></tr>')
        out.extend(['</tbody></table><div class="kin-nav">', link(url,"返回中文原章"), "　·　", links, '</div></body></html>'])
        write(dest/key, "".join(out))
        changed.append(key)
        docs.append(dict(url=key,title=title+"（补表）",text=source+" "+" ".join(" ".join(r) for r in rows)))

    for url, items in groups.items():
        name, anchor = url.split("#")
        path = dest/name
        intro = f'<span id="{anchor}" class="anchor"></span>'
        original = read(path)
        assert original.count(intro)==1
        note = "本章原译表格有错列，请查阅" if anchor=="bookmark45" else "本章原译缺表，请查阅"
        box = '<div class="rt-crossref">'+note+"　"+"　·　".join(link(u,t) for t,u in items)+'</div>'
        write(path,original.replace(intro, intro+box))
        changed.append(name)
        end = hhc.index("</OBJECT>",hhc.index('value="'+url+'"')) + len("</OBJECT>")
        sub = "\n<UL>\n"+"\n".join(sitemap(t+"（补表）",u) for t,u in items)+"\n</UL>"
        hhc = hhc[:end]+sub+hhc[end:]
    return hhc, changed, docs


def front_page(base, pdf):
    old = read(base/"index.html")
    volumes = old[old.index("<ol>"):old.index("</ol>")+5]
    volumes = volumes.replace('<li><a href="topic008.html">', '<li>'+link("kin.html", VOLUME)+'</li><li><a href="topic008.html">')
    assert volumes.count("<li>")==9
    paths = "　·　".join(link(k+".html",SUBJECTS[k]) for k in ("kin-wych","kin-sky","kin-flesh","kin-incubus"))
    tables = "　·　".join(link("ref-"+n+".html",name) for n,_,name,_ in SUPPLEMENTS)
    return f"""<!doctype html><html lang="zh-CN"><head><meta charset="gb2312">
<meta http-equiv="X-UA-Compatible" content="IE=9"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{TITLE}</title><link rel="stylesheet" href="style.css"></head><body class="rt-front">
<div class="rt-mast"><div class="rt-kicker">ROGUE TRADER　 /　 VOLUME I–IX</div>
<h1>行商浪人<span>整合v6.3</span></h1>
<div class="rt-front-nav">{link("search.html","全文搜索")}　　{link("topic001.html","核心规则书")}　　{link("core-bookmark84.html","战斗动作")}</div></div>
<div class="rt-arrival"><div class="rt-kicker">新增译本　 /　 耶利米 译</div>
<h2>{link("kin.html",BOOK)}</h2><p>{paths}</p></div>
<h2>分卷目录</h2>{volumes}
<h2>核心书补表</h2><p>{tables}</p>
<h2>整合说明</h2><p>本版以《行商浪人整合v2.0》为底稿，新增《{esc(pdf.name)}》。各卷保留原有译者与来源。三张补表依据《行商浪人》英文核心书（含 1.4 勘误）整理，中文原章可供对照。</p>
</body></html>"""


def index_weapons(dest, terms):
    path = dest/"core-bookmark35.html"
    page = repair_weapons(read(path))
    tree = dom.fromstring(page)
    groups = tree.xpath('//table[contains(@class,"rt-armory")]')
    assert len(groups)==17
    for i, group in enumerate(groups,1):
        for j, tr in enumerate(group.xpath(".//tbody/tr"),1):
            title = tr.findtext("th")
            anchor = f"arm-{i}-{j}"
            terms.append((title + " · " + group.findtext("caption"),path.name+"#"+anchor))
    counter = iter(t[1].split("#")[1] for t in terms if t[1].startswith(path.name+"#arm-"))
    def patch_table(m):
        return re.sub(
            '<tr><th scope="row">',lambda _:f'<tr id="{next(counter)}"><th scope="row">',m[0])
    page = re.sub(r'<table class="rt-armory[^"]*">.*?</table>', patch_table, page,flags=re.S)
    assert next(counter, None) is None and page.count('id="arm-')==137
    links = [link(f"#arm-{number}-1", label) for number,label in
             [(1,"远程武器"),(9,"手榴弹和导弹"),(10,"异种武器"),(11,"近战武器"),(16,"武器升级"),(17,"弹药")]]
    marker = '<span id="bookmark35" class="anchor"></span>'
    assert page.count(marker)==1
    page = page.replace(marker,marker+'<div class="rt-crossref">'+"　·　".join(links)+'</div>')
    write(path, page)
    return " ".join(" ".join(tree.itertext()).split())


def rebuild(base, dest, pdf):
    assert base != dest and base not in dest.parents and dest not in base.parents
    assert "<title>行商浪人整合v2.0</title>" in read(base/"index.html")
    assert len(list(base.glob("*.html"))) == 519
    lines, tables = extract(pdf)
    topics, tree, terms = build_topics(lines, tables)
    shutil.copytree(base, dest, dirs_exist_ok=True)
    css = (ROOT/"tools"/"roguetrader_v63.css").read_text(encoding="utf-8-sig")
    grids = (ROOT/"tools"/"roguetrader_tables.css").read_text(encoding="utf-8-sig")
    write(dest/"style.css", read(base/"style.css").rstrip()+"\n"+css+WEAPON_CSS+grids)
    write(dest/"index.html", front_page(base, pdf))
    revised = fix_outline(base, dest)
    hhc, related, references = add_references(dest, read(base/"roguetrader.hhc"), terms)
    revised += related
    index_weapons(dest, terms)
    grids = rebuild_tables(dest, read, write, terms)
    revised.extend(grids)
    listing, level = [], 0
    for depth, title, url in tree:
        listing.extend((["<UL>"]*(depth-level)) if depth > level else (["</UL>"]*(level-depth)))
        listing.append(sitemap(title, url))
        level = depth
    listing.extend(["</UL>"]*level)
    pos = hhc.rindex("<LI>", 0, hhc.index('value="topic008.html"'))
    write(dest/"roguetrader.hhc", hhc[:pos]+"\n".join(listing)+"\n"+hhc[pos:])
    hhk = read(base/"roguetrader.hhk")
    entries = [(label, url) for _, label, url in tree] + terms
    pos = hhk.rindex("</UL>")
    write(dest/"roguetrader.hhk", hhk[:pos]+"\n".join(sitemap(*t) for t in entries)+"\n"+hhk[pos:])

    data = read(base/"search-data.js").rstrip()
    docs = [publish_topic(key, fragment, dest) for key, fragment in topics.items()]
    assert data.endswith("];") and len(docs) == 14
    prefix, payload = data.split("=",1)
    existing = json.loads(payload[:-1])
    for entry in existing:
        name = entry["url"].split("#")[0]
        if name in grids:
            entry["text"] = grids[name]
    added = json.dumps(existing + docs + references, ensure_ascii=False, separators=(",", ":"))
    # Characters such as † must stay JS characters, never HTML entities.
    added = ''.join(c if c.encode("gbk", "ignore") else ("\\u%04x" % ord(c)) for c in added)
    write(dest/"search-data.js", prefix+"="+added+";")
    return revised + ["index.html","search-data.js","style.css"] + [k+".html" for k in topics]


def project(dest):
    included = sorted(str(p.relative_to(dest)).replace("/", "\\") for p in dest.rglob("*")
                      if p.is_file() and p.suffix.lower() in (".html",".js",".css",".jpg",".jpeg",".png",".gif"))
    assert len(included) == 536 + 2 + 158
    hhp = f"""[OPTIONS]
Compatibility=1.1 or later
Compiled file=roguetrader63.chm
Contents file=roguetrader.hhc
Index file=roguetrader.hhk
Default Window=roguetrader_v63
Default topic=index.html
Display compile progress=No
Full-text search=Yes
Language=0x804 Chinese (Simplified)
Title={TITLE}

[WINDOWS]
roguetrader_v63="{TITLE}","roguetrader.hhc","roguetrader.hhk","index.html","index.html",,,,,0x63520,,0x304e,[90,70,1280,850],0x0,,,,,,0

[FILES]
"""
    write(dest/"roguetrader.hhp", hhp + "\n".join(included) + "\n")


def export(dest, changed):
    target = ROOT/"roguetrader"
    for name in changed:
        data = read(dest/name).replace('charset="gb2312"', 'charset="utf-8"')
        data = data.replace("(排版略优化)", "")
        if name.endswith(".html"):
            data = re.sub(r"(?m)^[ \t]+$", "", data)
        (target/"content"/name).write_text(data, encoding="utf-8")
    tree = parse_hhc(dest/"roguetrader.hhc")
    html_doc = viewer(TITLE, tree, "roguetrader").replace("(排版略优化)", "")
    (target/"index.html").write_text(html_doc, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("base", type=Path, help="Decompiled v2.0 directory")
    parser.add_argument("pdf", type=Path)
    parser.add_argument("dest", type=Path, help="New or previously generated v6.3 project directory")
    parser.add_argument("--site", action="store_true")
    args = parser.parse_args()
    dest = args.dest.resolve()
    if dest.exists() and any(dest.iterdir()) and not (dest/"kin.html").is_file():
        parser.error("Choose an empty folder for the v6.3 project")
    changed = rebuild(args.base.resolve(), dest, args.pdf)
    if args.site:
        export(dest, changed)
    weapons = dest/"core-bookmark35.html"
    write(weapons, native_armory(read(weapons)))
    for name in sorted(set(changed)):
        if name.endswith(".html"):
            path=dest/name
            content=read(path)
            if 'rt-wide' in content:
                write(path,native_wide(content))
    project(dest)
    print(TITLE, "·", len(list(dest.glob("*.html"))), "HTML ·", sum(LENGTHS), "new rows")


if __name__ == "__main__":
    main()
