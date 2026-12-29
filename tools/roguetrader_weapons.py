"""Reassemble the fragmented equipment rows in the v2.0 Rogue Trader export.

Checked against the layouts of English core tables 5-4, 5-6, 5-7 and 5-8
(pp. 118–119, 127–128, 131). Keep the translation's stats and footnotes.
"""
from collections import Counter
from html import escape
import re

from lxml import html


WEAPON_CSS = """
.rt-armory{width:100%;font-size:14px;line-height:1.55;margin:16px 0 22px}
.rt-armory caption{color:#752537;text-align:left;font-size:17px;font-weight:bold;padding:6px 0}
.rt-armory th,.rt-armory td{padding:6px 5px;border:1px solid #c9c4bf;vertical-align:middle;text-align:center}
.rt-armory thead th{background:#eee4df;color:#54212b}
.rt-armory tbody th{background:#f8f3ee;text-align:left;font-weight:normal}
.rt-armory tr:hover td,.rt-armory tr:hover th[scope=row]{background:#fff4cf}
.rt-armory-note{color:#643645;font-size:14px}
@media screen and (max-width:920px){
 table.rt-armory-wide,.rt-armory-wide caption,.rt-armory-wide tbody,.rt-armory-wide tr,.rt-armory-wide tbody th{display:block}
 .rt-armory-wide thead{display:none}
 .rt-armory-wide tr{margin-bottom:10px;border:1px solid #c9c4bf}
 .rt-armory-wide tbody th{color:#582030;font-size:15px;font-weight:bold;padding:6px 9px;border:0}
 .rt-armory-wide td{display:inline-block;width:33.3%;box-sizing:border-box;vertical-align:top;padding:4px 8px;text-align:left;border:0;word-wrap:break-word}
 .rt-armory-wide tr:nth-child(even) td{background:#fff}
 .rt-armory-wide td:before{content:attr(data-field);color:#715548;margin-right:6px}
}
@media screen and (max-width:620px){
 .rt-armory-wide td{width:50%}
}
@media screen and (max-width:400px){
 .rt-armory-wide td{padding:4px 5px}
 .rt-armory-wide td:before{margin-right:4px}
}
"""


def compact(value):
    return re.sub(r"\s+", "", value)


def table(title, fields, rows):
    css = "rt-armory rt-armory-wide" if len(fields) > 5 else "rt-armory"
    parts = [f'<table class="{css}"><caption>{escape(title)}</caption><thead><tr>']
    parts.extend(f'<th scope="col">{escape(f)}</th>' for f in fields)
    parts.append("</tr></thead><tbody>")
    for row in rows:
        assert len(row) == len(fields) and row[0], (title, fields, row)
        parts.append(f'<tr><th scope="row">{escape(compact(row[0]))}</th>')
        for label, value in zip(fields[1:], row[1:]):
            text = compact(value)
            if label == "伤害":
                text = re.sub(r"(?<=\d)([EIXR])$", r" \1", text)
            if label == "稀有度" and text.count("(") > text.count(")"):
                text += ")"
            parts.append(f'<td data-field="{escape(label)}">{escape(text)}</td>')
        parts.append("</tr>")
    parts.append("</tbody></table>")
    return "".join(parts)


def repair_weapons(s: str) -> str:
    """Use v2.0 block and cell boundaries. Fail on an unfamiliar source."""
    nodes = html.fromstring(s).xpath("//body/*")
    spans = list(re.finditer(r"<(div|nav|span|p|figure|h[1-6])\b[^>]*>.*?</\1>", s, re.S))
    assert len(nodes) == len(spans) == 703
    assert all(n.tag == span[1] for n, span in zip(nodes, spans))
    old = [n.find("table") for n in nodes if n.get("class") == "table-scroll"]
    assert len(old) == 26
    t = [[[c.text_content().strip() for c in row] for row in b.xpath(".//tr")] for b in old]
    text = [n.text_content().strip() for n in nodes]

    def loose(i, sizes):
        # How many consecutive paragraphs form each column. Zero is a source
        # blank, e.g. the empty Special cell for the man-portable lascannon.
        result = []
        for size in map(int, sizes):
            result.append("".join(text[i:i+size]))
            i += size
        return result

    def rows(i, a=0, b=None):
        # Drop only the genuinely empty OCR gutter columns.
        off = int(i in (10, 11, 18, 21))
        end = None if i in (12, 23, 24) else -1
        result = []
        for row in t[i][a:b]:
            assert (not off or not row[0]) and (end is None or not row[-1])
            result.append(row[off:end])
        return result

    def note(i, j):
        return '<p class="rt-armory-note">'+escape(t[i][j][0])+'</p>'

    replacements = []

    def replace(first, last, body):
        # Every original non-space character must survive in order. The v2.0
        # grenade table lost the closing brackets of several rarity modifiers.
        before = compact("".join(text[first:last+1]))
        after = compact(html.fragment_fromstring(body, create_parent=True).text_content())
        if first == 90:  # Only the split Ursid name and rarity change order.
            before = before.replace(compact(text[149]+"".join(t[4][0])), compact("".join(ursid)))
        if first == 367:
            assert Counter(after) - Counter(before) == Counter(")" * 7)
            before, after = before.replace(")", ""), after.replace(")", "")
        assert before == after, (first, last)
        replacements.append((spans[first].start(), spans[last].end(), body))

    head = rows(0)[0]
    # Heavy stubber (Ursid) straddles a table boundary.
    ursid = [x+y for x, y in zip(rows(3)[0], rows(4, 0, 1)[0])]
    ranged = [
        (text[90], [loose(92, "31111111212"), loose(107, "31111111112")]
         + rows(1) + [loose(122, "31111111012")]),
        (t[2][0][0], rows(2, 2) + [loose(136, "31111111111"), ursid] + rows(4, 1, 8)),
        (t[4][8][0], rows(4, 10) + [loose(151, "31111111112")]),
        (t[5][0][0], rows(5, 2) + rows(6, 0, 3)),
        (t[6][3][0], rows(6, 5) + [loose(167, "31111111112"), loose(181, "21111111312")]),
        (t[7][0][0], [loose(197, "31111111111")] + rows(8, 0, 2)),
        (t[8][2][0], rows(8, 4) + rows(9) + [loose(i, "11111111311") for i in (212, 225)]
         + rows(10, 0, 1)),
        (t[10][1][0], [loose(239, "31111111111")] + rows(11, 0, 3)),
    ]
    assert [len(r) for _, r in ranged] == [10, 12, 4, 5, 3, 3, 7, 4]
    body = "".join(table(title, head, data) for title, data in ranged) + note(11, 3)
    heading, intro = [x.text_content() for x in old[11].xpath(".//tr[last()]//p")]
    body += f'<h2>{escape(heading)}</h2><p class="prose">{escape(intro+text[253])}</p>'
    replace(90, 253, body)
    replace(367, 369, table(text[367], text[368].split(), rows(12)))
    exotic = rows(15, 1) + rows(16) + [loose(i, "11111111311") for i in (447, 460)] + rows(17)
    replace(445, 473, table(old[15].findtext("caption"), head, exotic))

    melee = rows(18, 1, 2)[0]
    body = '<p class="rt-armory-note"><strong>'+escape(old[18].findtext("caption"))+'</strong></p>'
    body += table(t[18][0][0], melee, rows(18, 2, 4))
    body += table(t[18][4][0], melee, [loose(503, "31111211")] + rows(19) + rows(20, 0, 2))
    body += note(20, 2) + table(t[20][3][0], melee, rows(20, 5, 9))
    body += note(20, 9) + table(t[20][10][0], melee, rows(20, 12, 15))
    body += table(t[20][15][0], melee, rows(20, 17) + rows(21, 0, 6)) + note(21, 6)
    replace(502, 516, body)
    replace(580, 581, table(old[22].findtext("caption"), rows(22)[0], rows(22, 1)+rows(23)))
    replace(630, 631, "<p>"+escape(text[630]+t[24][0][0])+"</p>"+table(t[24][1][0], t[24][2], rows(24, 3)))
    for start, end, replacement in reversed(replacements):
        s = s[:start] + replacement + s[end:]
    return s

# Trident keeps the original table columns even if a TD is display:block.
# Use a name column and a fluid row of labelled values in the CHM instead.
def native_armory(page):
    def regroup(match):
        def row(m):
            tag = m[1]
            labels = re.findall(r'<th scope="col">(.*?)</th>', m[2])
            if labels:
                values = "".join(f"<span>{text}</span>" for text in labels[1:])
                return f'{tag}<th scope="col">{labels[0]}</th><th>{values}</th></tr>'
            title, cells = m[2].split("</th>",1)
            data = cells.replace("<td ", "<span ").replace("</td>", "</span>")
            return f'{tag}{title}</th><td>{data}</td></tr>'

        table_html = re.sub(r'(<tr[^>]*>)(.*?)</tr>', row, match[0])
        return table_html.replace('rt-armory-wide', 'rt-armory-native')

    result = re.sub(r'<table class="rt-armory rt-armory-wide">.*?</table>',regroup,page)
    assert compact(html.fromstring(result).text_content()) == compact(html.fromstring(page).text_content())
    return result


WEAPON_CSS += """
.rt-armory-native{table-layout:fixed;word-wrap:break-word}
.rt-armory-native th:first-child{width:18%}
.rt-armory-native td,.rt-armory-native thead th+th{padding:0;text-align:left}
.rt-armory-native span{box-sizing:border-box;display:inline-block;vertical-align:middle;padding:5px 3px;text-align:center;width:10%;word-break:break-all}
@media (min-width:1051px){
 .rt-armory-native span:first-child:nth-last-child(7),.rt-armory-native span:first-child:nth-last-child(7)~span{width:14.28%}
 .rt-armory-native span:first-child:nth-last-child(8),.rt-armory-native span:first-child:nth-last-child(8)~span{width:12.5%}
}
@media screen and (max-width:1050px){
 .rt-armory-native thead{display:none}
 .rt-armory-native th:first-child{width:21%;font-weight:bold;color:#582030}
 .rt-armory-native span{width:33.3%;text-align:left;padding:4px;vertical-align:top}
 .rt-armory-native span:before{content:attr(data-field);color:#715548;margin-right:5px}
}
@media screen and (max-width:705px){
 .rt-armory-native span{width:50%}
}
@media screen and (max-width:450px){
 .rt-armory-native span{width:100%;padding:2px 7px}
 .rt-armory-native span:before{display:inline-block;width:52px}
 .rt-armory-native th:first-child{width:24%;vertical-align:top}
}
"""
