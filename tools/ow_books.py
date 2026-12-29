"""Build the Chinese Only War offline handbook from the four supplied translations.
Run before export_chm_web.py. Source indices address non-empty Word body blocks.
Never publish input files, local proofs or the HTML Help project.
"""
from __future__ import annotations
from collections import Counter
from dataclasses import dataclass, field
from html import escape as esc
from pathlib import Path
from lxml import etree as E, html
import hashlib
import json
import re
import subprocess
import zipfile

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent / '唯有战争'
TITLE = '唯有战争整合v6.3'
PROJECT = SOURCE / (TITLE + '源工程')
OUT = ROOT / 'onlywar' / 'downloads' / (TITLE + '.chm')
WORK = ROOT.parent / 'tmp' / 'owbooks'
FILES = {
    1: ('《唯有战争》中文核心规则v0.9.docx', '中文核心规则 v0.9'),
    2: ('《唯有战争》人类之盾-中文v0.75.docx', '人类之盾 v0.75'),
    3: ('OW的NPCs（玩家勿看）.docx', '【GM】非玩家角色'),
    4: ('ow绿皮兽人（玩家勿看）.docx', '【GM】绿皮兽人'),
}
NS = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'


def items(e, tag):
    return e.iter(NS + tag)


def words(e):
    return ''.join(t.text or '' for t in items(e, 't')).strip()


def prop(e, tag):
    t = e.find('.//' + NS + tag)
    return t.get(NS + 'val', '1') if t is not None else ''


def table(e):
    return e.tag == NS + 'tbl'


def read(k):
    with zipfile.ZipFile(SOURCE / FILES[k][0]) as z:
        xml = E.fromstring(z.read('word/document.xml'))
        blocks = [e for e in xml.find(NS + 'body') if words(e)]
        count = {1: 3542, 2: 1019, 3: 101, 4: 217}[k]
        if len(blocks) != count:
            raise ValueError('译本段落数已变，请复核章节位置。')
        return blocks


def layout(k, blocks):
    """Word heading styles are only reliable in the core. Attach depth to each page."""
    pages = {0: 0}
    if k == 1:
        for i, block in enumerate(blocks):
            style = prop(block, 'pStyle')
            if i != 10 and not table(block) and style in ['2', '3', '4', '5']:
                pages[i] = min(3, int(style) - 1)
        pages.update(dict.fromkeys([2430, 2443, 2459, 2473, 2545, 2624, 2631, 2638,
                                    2646, 2654, 2662, 2669, 2676, 2683, 2691, 2698, 2704, 2709], 3))
        pages.update(dict.fromkeys(range(3431, 3438), 2))
    elif k == 2:
        pages.update(dict.fromkeys([40, 101, 267, 470, 974], 1))
        pages.update(dict.fromkeys([41, 58, 80, 102, 157, 188, 220, 245, 268, 282, 296,
                                    314, 332, 346, 360, 378, 392, 410, 424, 438, 452,
                                    471, 653, 803, 860, 975, 984], 2))
        pages.update(dict.fromkeys([861, 913, 922, 951, 967], 3))
    elif k == 3:
        pages.update(dict.fromkeys([4, 22, 34, 49, 65, 81], 1))
    else:
        pages.update(dict.fromkeys([2, 47, 55, 68, 79, 91, 101, 113, 125, 161], 1))
    return dict(sorted(pages.items()))


def url(k, i):
    return f'pages/b{k:02}_{i:04}.html'


def tablelinks():
    blocks = read(1)
    keys = list(layout(1, blocks))
    return [url(1, max(x for x in keys if x <= i)) + f'#a{i}' for i, e in enumerate(blocks) if table(e)]


def headings(k, blocks):
    levels = {}
    def level(d, *ids):
        levels.update(dict.fromkeys(ids, d))

    if k == 1:
        level(2, 31, 38, 43, 45, 51, 59, 62, 70, 75, 91, 100, 114, 140, 151, 181, 187, 199,
              516, 803, 806, 823, 835, 845, 855, 869, 872, 874, 879, 903, 908,
              1841, 1843, 1846, 1848, 1983, 2003, 2011, 2014, 2549, 2578, 2591, 2613,
              2720, 2722, 2724, 3139, 3438, 3446, 3485, 3502, 3511, 3527, 3536, 3540)
        level(3, 79, 84, 87, 101, 105, 109, 116, 125, 130, 135, 147, 154, 157, 163,
              169, 173, 200, 204, 208, 811, 857, 865, 867, 883, 888, 890, 893,
              921, 929, 937, 947, 954, 981, 1028, 1035, 1054, 1060, 1066, 1076,
              1109, 1119, 1125, 1134, 1146, 1148, 1150, 1152, 1156,
              2551, 2555, 2559, 2565, 2570, 2574, 2593, 2595, 2599, 2602,
              2604, 2607, 2611, 2616, 3194, 3215, 3223, 3305, 3307, 3310, 3313, 3316,
              3512, 3515, 3518, 3521, 3524)
    elif k == 2:
        level(2, 804, 810, 814, 985, 1002)
    elif k == 4:
        level(2, 36, 44, 140, 164, 175, 189, 202)
        level(3, 38, 40, 42, 142, 148, 154)
    for i, e in enumerate(blocks[:-1]):
        if table(e):
            continue
        t = words(e)
        b = prop(e, 'b') == '1'
        if (k == 1 and 224 <= i < 368) or (k == 2 and 41 <= i < 101):
            if t in ['兵团创建：', '兵团规则：']:
                level(2, i)
        if (k == 1 and 572 <= i < 800) or (k == 2 and 268 <= i < 470):
            if words(blocks[i + 1]).startswith('类型：'):
                level(2, i)
        if k == 1:
            if 2430 < i < 2545 and re.match('（[一二三四五六七八九十]+）', t):
                level(2, i)
            if b and not t.startswith('-') and i not in (1921, 2210, 3283):
                if 371 <= i < 513 or 917 <= i < 1839 or 1876 <= i < 2429 or 2726 <= i < 3430:
                    level(3 if 2212 <= i <= 2224 or 3382 <= i <= 3416 else 2, i)
            if prop(e, 'numId') in ['5', '6', '7', '8']:
                level(3, i)
        if k == 2 and b:
            if 103 <= i < 267 or 472 <= i < 985:
                if i not in (894,):
                    sub = (656 < i < 803 and i not in (677, 698, 719, 741)
                           or 814 < i < 860 or i in [870, 888] or 895 <= i <= 910
                           or 923 < i <= 949 and i not in (933, 941))
                    level(3 if sub else 2, i)
    return levels


def label(k, i, e):
    if table(e):
        return words(next(items(e, 'tc')))
    t = words(e)
    if k == 2 and i in [41, 58, 80]:
        return {41: '塞浦路斯猎手', 58: '奥坎碎石者', 80: '猩红卫队'}[i]
    if k == 1:
        if 428 <= i <= 470:
            return t.partition('：')[0] + '：'
        if i == 1054:
            return t.partition('：')[0] + '：'
        if i == 1969:
            return '风暴STORM'
    return t


def numbering(k, blocks):
    seq = Counter()
    numbers = {}
    for i, e in enumerate(blocks):
        group = prop(e, 'numId')
        if group not in ('', '0'):
            seq[group] += 1
            n = seq[group]
            if k == 1:
                numbers[i] = f'（{n}）' if group in ('3', '4', '9') else f'{n}. '
            else:
                numbers[i] = '• '
    return numbers


def span(text):
    # A profile line can carry multiple fields, such as type, speed and manoeuvrability.
    m = re.match(r'^([^。；，、！？：:]{1,23}[：:])', text)
    if not m:
        return esc(text)
    rest = re.sub(r'(\s+|。)(战术速度|巡航速度|机动修正|机动性|体型|装甲值|总 TB|总TB|'
                  r'坚韧加值合计|承伤|创伤|防护值|穿甲|弹容|装填|破甲|伤害)([：:])',
                  r'\1<strong>\2\3</strong>', esc(text[m.end():]))
    return '<strong>' + esc(m[1]) + '</strong>' + rest


def para(e):
    # Preserve internal hard breaks and tab stops, including those in bilingual glossaries.
    t = ''.join((x.text or '') if x.tag == NS + 't' else '\n' if x.tag in [NS + 'br', NS + 'cr']
                else '　' if x.tag == NS + 'tab' else '' for x in e.iter()).strip()
    return '<br>'.join(span(line) for line in t.splitlines())


@dataclass
class Cell:
    c: int
    text: str
    body: str
    width: int = 1
    height: int = 1


def rows_of(e):
    rows = []
    n = len(list(items(e, 'gridCol')))
    above = {}
    for tr in items(e, 'tr'):
        row = []
        c = 0
        for tc in items(tr, 'tc'):
            w = int(prop(tc, 'gridSpan') or 1)
            m = prop(tc, 'vMerge')
            if m in ('continue', '1'):
                assert not words(tc) and above[c].width == w
                above[c].height += 1
            else:
                body = '<br>'.join(para(p) for p in items(tc, 'p') if words(p))
                cell = Cell(c, words(tc), body, w)
                row.append(cell)
                above[c] = cell
            c += w
        assert c == n
        rows.append(row)
    return n, rows


def percentages(i, n):
    if i in [3432, 3433, 3434, 3435]:
        return [14, 12, 74]
    if i in [887, 1912, 2760, 2761]:
        return [15, 20, 65]
    if i in [1856, 1909, 2548, 2705, 2706, 2707, 2708, 3346, 3380, 3436, 160]:
        return [19, 81]
    if i in [2710, 1854]:
        return [30, 70]
    if i in [3350, 2127, 2171, 2211, 2332, 967]:
        return [65, 35]
    if n == 11:
        return [15, 7, 8, 8, 11, 6, 6, 8, 16, 7, 8]
    if n == 10:
        return [15, 7, 8, 8, 12, 6, 6, 21, 8, 9]
    if n == 8:
        return [19, 10, 9, 13, 8, 21, 10, 10] if i in [2015, 913] else [18, 11, 10, 15, 7, 7, 9, 23]
    if i == 922:
        return [17, 17, 10, 31, 12, 13]
    return []


@dataclass
class Node:
    name: str
    local: str
    children: list = field(default_factory=list)


keywords = set()
stats = Counter()


def grid(i, n, rows, path, title='', suffix=''):
    # Many vehicle tables place the first armament group above the one shared header.
    if i == 1856:
        head = [Cell(0, '结果值', '结果值'), Cell(1, '随机装备', '随机装备')]
    else:
        j = next(j for j, row in enumerate(rows) if len(row) == n)
        head = rows.pop(j)
    classes = 'wide' if n in [8, 10, 11] or i == 922 else 'stats' if n == 9 else ''
    if n in [4, 5, 6] and not classes:
        classes = 'medium'
    parts = [f'<table class="{classes}">']
    if title:
        parts.append('<caption>' + esc(title) + '</caption>')
    widths = percentages(i, n)
    if widths:
        assert sum(widths) == 100 and len(widths) == n, (i, widths, n)
        parts.append('<colgroup>' + ''.join(f'<col style="width:{x}%">' for x in widths) + '</colgroup>')
    parts.append('<thead><tr>' + ''.join(f'<th scope="col">{x.body}</th>' for x in head) + '</tr></thead><tbody>')
    for j, row in enumerate(rows):
        anchor = f'r{i}{suffix}_{j}'
        parts.append(f'<tr id="{anchor}">')
        if (classes == 'wide' or i in [2026, 2127, 2171, 2211, 2242, 2245, 2251, 2259, 2279, 2309, 2343, 951, 967]) and len(row) == n:
            keys = row[0].text
            if 0 < len(keys) < 48:
                keywords.add((keys, path + '#' + anchor))
        for cell in row:
            extra = ''
            if cell.width > 1:
                extra += f' colspan="{cell.width}"'
            if cell.height > 1:
                extra += f' rowspan="{cell.height}"'
            group = cell.width == n and n != 9
            if group:
                parts.append(f'<th class="group" scope="rowgroup"{extra}>{cell.body}</th>')
            else:
                if classes in ('wide', 'medium'):
                    extra += ' data-head="' + esc(head[cell.c].text) + '"'
                parts.append(f'<td{extra}>{cell.body}</td>')
        parts.append('</tr>')
    stats['tables'] += 1
    return ''.join(parts) + '</tbody></table>'


def render_table(k, i, e, path, as_page):
    n, rows = rows_of(e)
    stats['tables_in'] += 1
    caption = rows.pop(0)[0].text if rows[0][0].width == n else ''
    correction = '<p class="alert">校注　英文核心表 6-2、6-3（第 163、165 页）中，停火 Ceasefire 均为 +30。下表保留原译数值，结算按 +30。</p>' if k==1 and i in (1845,1852) else ''
    if k == 1 and i == 1845:
        # Two independent vertical lists share the same Word grid. Keep each pair together.
        out = correction + grid(i, n, rows[:13], path, caption)
        for start, end, col in [(13, 19, 0), (13, 20, 2), (19, 25, 0)]:
            sub = [[Cell(c.c - col, c.text, c.body) for c in row[col:col + 2]] for row in rows[start:end]]
            out += grid(i, 2, sub, path, suffix=f'_{start}_{col}')
        return out
    return correction + grid(i, n, rows, path, '' if as_page else caption)


# Manual jumps link translated passages to tables that were placed in appendices.
JUMPS = {
    34: [("检定难度", "0034#a56")],
    569: [("生成角色战友", "0898"), ("战斗中的战友", "../errata.html#comrades")],
    898: [("战斗中的战友", "../errata.html#comrades"), ("战友指令扩展", "b02_0653.html")],
    1839: [("后勤勘误", "../errata.html#changes"), ("战斗中的载具", "2545")],
    1875: [("武器数据", "1982"), ("散射勘误", "../errata.html#changes")],
    2429: [("载具数据", "2622"), ("命中与维修", "../errata.html#vehicle"), ("载具致命伤", "2704")],
    2545: [("命中与维修", "../errata.html#vehicle"), ("载具致命伤", "2704"), ("维修难度", "2709")],
    2622: [("战斗中的载具", "2545"), ("载具命中部位", "../errata.html#vehicle")],
    2704: [("载具命中部位", "../errata.html#vehicle"), ("损伤与修复", "2545#a2613")],
    2709: [("载具命中部位", "../errata.html#vehicle"), ("维修流程", "../errata.html#repairs")],
    2719: [("灵能现象", "2757#a2760"), ("亚空间危险", "2757#a2761")],
    3111: [("战斗中的战友", "../errata.html#comrades"), ("战斗中的载具", "2545"),
           ("命中部位", "3302#a3312"), ("多次命中", "3431"), ("致命伤与震慑", "3430")],
    3141: [("作战修正", "3344"), ("攻击", "3302"), ("多次命中", "3431")],
    3302: [("命中部位", "3302#a3312"), ("多次命中", "3431"), ("致命伤与震慑", "3430")],
    3367: [("能量", "3432"), ("爆炸", "3433"), ("冲击", "3434"), ("撕裂", "3435"), ("疗伤", "3420")],
}


def jumps(start):
    links = []
    for name, loc in JUMPS.get(start, []):
        if loc[0].isdigit():
            loc = 'b01_' + loc[:4] + '.html' + loc[4:]
        links.append(f'<a href="{loc}">{name}</a>')
    return '<div class="jump">参见　' + '　'.join(links) + '</div>' if links else ''


def emit(path, text):
    (PROJECT / path).write_bytes(text.replace('\r\n', '\n').replace('\n', '\r\n').encode('gbk', 'xmlcharrefreplace'))


def short(title):
    return title.strip().rstrip('：:')


def link(node, prefix=''):
    return f'<a href="{esc(prefix + node.local)}">{esc(node.name)}</a>'


def toc(nodes, prefix=''):
    if not nodes:
        return ''
    return '<div class="links">' + ''.join(link(n, prefix) for n in nodes) + '</div>'


def introduction():
    return (f'<p class="page-label">ONLY WAR　／　帝国卫队</p><h1>{TITLE}</h1>'
            '<p>中文核心规则与扩展译稿合编。选一册开始阅读，或输入中文、英文名称查找对应条目。</p>'
            '<div class="links"><a href="search.html">全文检索</a><a href="about.html">整合说明与署名</a>'
            '<a href="errata.html">勘误与补遗</a></div>'
            '<h2>规则书</h2><p><a href="pages/b01_0000.html">中文核心规则 v0.9</a>　第一至八章、附录与中英文译名速查。</p>'
            '<p><a href="pages/b02_0000.html">人类之盾 v0.75</a>　兵团选项、进阶专长、天赋、指令、战友和军械。</p>'
            '<h2>临场查阅</h2>' +
            toc([Node(name, path) for name, path in [
                ('战斗流程', url(1, 3117)), ('战斗动作', url(1, 3141)), ('命中部位', url(1, 3302)+'#a3312'),
                ('多次命中', url(1, 3431)), ('致命伤与震慑', url(1, 3430)), ('作战修正', url(1, 3344)),
                ('战友与协同', 'errata.html#comrades'), ('扩展指令', url(2, 653)), ('后勤检定', url(1, 1840)),
                ('武器词条', url(1, 1875)), ('载具战斗', url(1, 2545)), ('载具命中', 'errata.html#vehicle'),
                ('载具致命伤', url(1, 2704)), ('载具档案', url(1, 2622)), ('灵能现象与亚空间危险', url(1, 2757))]]) +
            '<h2>主持人资料</h2><p class="box">以下两册含敌方资料，玩家请止步。'
            '书内检索默认跳过这两册，CHM 原生索引和搜索仍覆盖全书。</p>' +
            toc([Node(FILES[k][1], url(k, 0)) for k in (3, 4)]))


def about():
    desc = [
        '第一至八章概括性译稿，附录收录战斗表与译名。军械库由萝卜、守御の魔法师翻译，赋予角色生命、创建战友由守御の魔法师翻译，其余部分翻译及整合排版为耶利米。',
        '收录兵团、专长、指令、战友、武器等扩展。新增武器装备由岩石贸易商（卡利西斯秘会秘教徒）翻译，新增自创兵团创建扩展由萝卜翻译，其他内容译者及全篇修改整合为耶利米。原译本未附新增载具和载具强化。',
        '仅供主持人。收录帝国卫队等非玩家角色资料，文件内未见译者署名。',
        '仅供主持人。收录绿皮兽人、怪异小子灵能与兽人载具，文件内未见译者署名。']
    rows = ''.join(f'<tr><td><a href="{url(k, 0)}">{esc(FILES[k][0])}</a></td><td>{desc[k-1]}</td></tr>' for k in FILES)
    return (f'<h1>整合说明与署名</h1><p>{TITLE}　·　提示词与中文译稿收集由耶利米提供。'
            '版本号为手册整合版本，原译稿各有独立版本。各卷卷首保留原译稿说明。</p>'
            '<table><thead><tr><th>中文来源</th><th>收录范围与译者</th></tr></thead><tbody>' + rows + '</tbody></table>'
            '<h2>使用范围</h2><p>本册收录以上四份中文文档，英文原书的背景、主持人章节与模组等未全译。'
            '中文核心把载具规则移入军械库，附录中的载具部位命中与改装只留有标题。'
            '<a href="errata.html">勘误与补遗</a>单独列出常用官方修订，并补充战友协同、载具命中与基础维修速记。'
            '各补录条目均与原译文分开。</p><p>原稿中的表头、空值及译注按原文保留。'
            '例如<a href="pages/b01_0800.html#a850">天赋进阶费用表</a>原稿重复的阶数标题，另附英文表 3-18 的校订说明。'
            '检索页可按多个词同时查询，空格分隔。原来的静态目录已换成可点击的分级目录。</p>')


def regular(node, path, k, blocks, start, end, levels, nums):
    gm = k > 2
    parts = []
    if gm:
        parts.append('<div class="alert">仅限 GM　·　玩家请止步</div>')
    if start == 0:
        parts.append(f'<h1>{esc(node.name)}</h1>')
        if not gm:
            parts.append('<div class="box">')
    if k == 1 and start == 3437:
        parts.append('<h1>中英文译名速查</h1>')
    stack = {1: node}
    outline = []
    for i in range(start, end):
        if (k == 1 and i == 10) or (k == 2 and 8 <= i < 40):
            continue
        e = blocks[i]
        raw = words(e)
        title = label(k, i, e)
        head = start == i and i != 0 and (k, i) != (1, 3437)
        depth = 1 if head else levels.get(i)
        if k == 3 and i == 8:
            parts.append('<div class="box">')
        if k == 3 and i == 12:
            parts.append('</div>')
        if k == 1 and i == 1921:
            parts.append('<div class="diagram"><img src="../scatter.png" alt="曲射随机偏移方向"></div>')
        if k == 1 and i == 2711:
            parts.append('<p class="box">编者注　下列两项在原译稿中仅列标题。'
                         '<a href="../errata.html#vehicle">查看载具命中部位补表</a></p>')
        prefix = nums.get(i, '')
        if prefix:
            prefix = f'<span class="num">{prefix}</span>'
        attrs = f'id="a{i}" data-source="{i}"'
        if depth:
            if k == 1 and 1985 <= i <= 2023 and '：' in raw and i not in (2003, 2014):
                title = raw.partition('：')[0] + '：'
            heading_title = short(title).lstrip('-')
            if depth > 1:
                child = Node(heading_title, path + f'#a{i}')
                parent = stack[depth - 1]
                parent.children.append(child)
                stack[depth] = child
                keywords.add((heading_title, child.local))
                for en in re.findall(r"[A-Za-z][A-Za-z0-9 \-'’!]{2,}", heading_title):
                    if len(en.strip()) > 3:
                        keywords.add((en.strip(), child.local))
                if name := re.match(r'^[一-龥·]{2,}', heading_title):
                    keywords.add((name[0], child.local))
            content = f'<h{depth} {attrs}>{prefix}{esc(title)}</h{depth}>'
            if table(e):
                content += f'<div data-source="{i}">' + render_table(k, i, e, path, True) + '</div>'
            elif raw != title:
                assert raw.startswith(title)
                content += f'<p data-source="{i}">{span(raw[len(title):])}</p>'
            if depth == 1 and k == 1:
                content += jumps(start)
            outline.append((i, depth, heading_title))
        elif table(e):
            content = f'<div {attrs}>' + render_table(k, i, e, path, False) + '</div>'
            if (k, i) not in [(1, 1856)] and len(title) < 55 and len(list(items(next(items(e, 'tr')), 'tc'))) == 1:
                keywords.add((title, path + f'#a{i}'))
        else:
            classes = ''
            if k == 1 and i in (886, 1855, 1921, 2210) or k == 3 and i == 8:
                classes = ' class="caption"'
            elif raw.startswith(('•', '-', '·')) or k == 1 and 517 <= i <= 562:
                classes = ' class="bullet"'
            # The Ork document wraps three sentences across Word paragraph boundaries.
            if k == 4 and i in (18, 20, 107):
                content = f'<p><span {attrs}>{para(e)}</span>'
            elif k == 4 and i in (19, 21, 108):
                parts[-1] += f'<span {attrs}>{para(e)}</span></p>'
                continue
            else:
                content = f'<p {attrs}{classes}>{prefix}{para(e)}</p>'
        if k == 1 and i == 850:
            content += ('<p class="box">校订说明　原译稿三列均作“第一阶”。据英文核心书表 3-18，'
                        '三列从左到右依次为<strong>第一阶、第二阶、第三阶</strong>。</p>')
        parts.append(content)
    if start == 0 and not gm:
        parts.append('</div>')
    if k == 1 and start == 2709:
        # This section also contains two title stubs. Do not invent text under either.
        assert '部位命中表' in ''.join(parts)
    return parts, outline


def search():
    return """<h1>全文检索</h1>
<p>可同时输入多个词，用空格分隔。支持中文、英文与规则数值。</p>
<form action="search.html" onsubmit="return queryBook()">
<div class="lookup"><input id="q" type="text" aria-label="检索词" autofocus><button type="submit">检索</button></div>
<label><input id="gm" type="checkbox" onchange="queryBook()"> 包含 GM 资料（玩家慎选）</label></form>
<div class="links"><a href="#q" onclick="return look('协同')">协同</a><a href="#q" onclick="return look('火力压制')">火力压制</a><a href="#q" onclick="return look('载具 致命')">载具 致命</a><a href="#q" onclick="return look('战友 指令')">战友 指令</a></div>
<p id="summary" role="status"></p><div id="result"></div>
<noscript>脚本已禁用。请从 CHM 的搜索或索引选项卡查找。</noscript>
<script src="search-data.js"></script><script src="search.js"></script>"""


def document(name, body, prefix, crumb='', foot=''):
    return ('<!doctype html>\n<html lang="zh-CN"><head><meta http-equiv="X-UA-Compatible" content="IE=edge">'
            '<meta charset="gb2312"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>{esc(name)} · 唯有战争</title><link rel="stylesheet" href="{prefix}style.css"></head>\n'
            f'<body><div class="crumb"><a href="{prefix}index.html">唯有战争</a>　'
            f'<a href="{prefix}search.html">检索</a>　<a href="{prefix}errata.html">勘误与补遗</a>'
            f'{crumb}</div>\n{body}\n{foot}</body></html>\n')


def sitemap(nodes):
    out = ['<UL>']
    for n in nodes:
        out.append('<LI><OBJECT type="text/sitemap">'
                   f'<param name="Name" value="{esc(n.name)}">'
                   f'<param name="Local" value="{esc(n.local)}"></OBJECT>')
        if n.children:
            out.append(sitemap(n.children))
    return '\n'.join(out + ['</UL>'])


def clean(s):
    return re.sub(r'\s+', '', s)


def check_body(path, blocks, start, end, k):
    doc = html.fromstring((PROJECT / path).read_text('gbk'))
    original = {}
    for e in doc.xpath('//*[@data-source]'):
        key = int(e.get('data-source'))
        for n in e.xpath('.//span[@class="num"]'):
            n.drop_tree()
        original.setdefault(key, []).append(e)
    for i in range(start, end):
        if k == 1 and i == 10 or k == 2 and 8 <= i < 40:
            continue
        e = blocks[i]
        parsed = ''.join(x.text_content() for x in original[i])
        if table(e):
            expected = Counter(clean(words(x)) for x in items(e, 'tc') if words(x))
            actual = Counter(clean(a.text_content()) for el in original[i] for a in
                             ([el] if el.tag == 'h1' else el.xpath('.//th|.//td|.//caption')) if clean(a.text_content()))
            if i == 1856:
                actual.subtract(['结果值', '随机装备'])
            assert actual == expected, (path, i, actual - expected, expected - actual)
            stats['cells'] += sum(expected.values())
        else:
            assert clean(parsed) == clean(words(e)), (path, i, parsed[:120], words(e)[:120])
            stats['paragraphs'] += 1


def docs_for(path, chapter, body, book):
    fragments = re.split(r'(?=<h[23] )', body)
    for n, fragment in enumerate(fragments):
        doc = html.fragment_fromstring(fragment, create_parent='div')
        text = ' '.join(doc.itertext())
        h = doc.find('.//h2')
        if h is None:
            h = doc.find('.//h3')
        if h is not None and h.get('id'):
            yield [path + '#' + h.get('id'), chapter + ' · ' + short(h.text_content()), book, text]
        elif text.strip():
            yield [path, chapter, book, text]


def extra():
    text = Path(__file__).with_name('ow_books_extra.html').read_text('utf-8-sig')
    tables = {}
    for line in (ROOT / 'tables' / 'onlywar.js').read_text('utf-8-sig').splitlines():
        if line.lstrip().startswith('{') and '"id":"vehicle-' in line:
            info = json.loads(line.rstrip(','))
            tables[info['id']] = info
    for key in ('vehicle-29', 'vehicle-31'):
        t = tables[key]
        rows = t['rows']
        text += f'<table><caption>{esc(t["number"])}　{esc(t["title"])}</caption><thead><tr>'
        text += ''.join(f'<th>{esc(x)}</th>' for x in rows[0]) + '</tr></thead><tbody>'
        text += ''.join('<tr>' + ''.join(f'<td>{esc(x)}</td>' for x in r) + '</tr>' for r in rows[1:])
        text += '</tbody></table><p>' + esc(t['note']) + '</p>'
    return '<h1>勘误与补遗</h1>' + text


def check_layout(tree, paths):
    pages = {}
    refs = []
    for path in paths:
        d = html.fromstring((PROJECT / path).read_text('gbk'))
        assert len(d.xpath('//h1')) == 1, path
        ids = d.xpath('//@id')
        assert len(set(ids)) == len(ids), path
        pages[path] = set(ids)
        prev = 0
        for h in d.xpath('//h1|//h2|//h3|//h4'):
            assert int(h.tag[1]) <= prev + 1, (path, h.text_content())
            prev = int(h.tag[1])
        for loc in d.xpath('//@href|//@src'):
            if loc.startswith('https://'):
                continue
            dest, _, anchor = loc.partition('#')
            file = ((PROJECT / path).parent / dest).resolve() if dest else PROJECT / path
            assert file.is_file(), (path, loc)
            if file.suffix == '.html':
                refs.append((file.relative_to(PROJECT).as_posix(), anchor))
    def recurse(nodes):
        for x in nodes:
            refs.append((x.local.partition('#')[0], x.local.partition('#')[2]))
            keywords.add((x.name, x.local))
            recurse(x.children)
    recurse(tree)
    refs += [(loc.partition('#')[0], loc.partition('#')[2]) for _, loc in keywords]
    for p, anchor in refs:
        assert p in pages and (not anchor or anchor in pages[p]), (p, anchor)
    stats['internal_links'] = len(refs)


def build():
    WORK.mkdir(exist_ok=True, parents=True)
    (PROJECT / 'pages').mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(exist_ok=True, parents=True)
    paths = []
    docs = []
    tree = []
    all_outline = []
    for name in ['style.css', 'search.js']:
        asset = Path(__file__).with_name('ow_books.' + name.split('.')[-1])
        emit(name, asset.read_text('utf-8-sig'))
    with zipfile.ZipFile(SOURCE / FILES[1][0]) as z:
        (PROJECT / 'scatter.png').write_bytes(z.read('word/media/image1.png'))
    for name, path, body in [('全文检索', 'search.html', search()), ('资料首页', 'index.html', introduction()),
                             ('勘误与补遗', 'errata.html', extra()), ('整合说明与署名', 'about.html', about())]:
        paths.append(path)
        node = Node(name, path)
        if path == 'errata.html':
            for h in html.fromstring(body).xpath('//h2[@id]'):
                node.children.append(Node(h.text_content(), path + '#' + h.get('id')))
        tree.append(node)
        emit(path, document(name, body, ''))
        if path not in ['index.html', 'search.html']:
            docs.extend(docs_for(path, name, body, '编者说明'))
    about_page = tree.pop()
    for k, (filename, book) in FILES.items():
        blocks = read(k)
        levels = headings(k, blocks)
        nums = numbering(k, blocks)
        pages = layout(k, blocks)
        stack = {}
        records = []
        limits = list(pages)[1:] + [len(blocks)]
        for (start, depth), end in zip(pages.items(), limits):
            path = url(k, start)
            name = short(label(k, start, blocks[start])) if start else book
            if (k, start) == (1, 3437):
                name = "中英文译名速查"
            if k == 1 and start in (370, 425, 427, 565, 569, 800, 851, 898, 2704, 2709):
                name = nums[start] + name
            if k == 1 and start == 3436:
                name = '震慑表'
            node = Node(name, path)
            (tree if depth == 0 else stack[depth - 1].children).append(node)
            stack[depth] = node
            records.append((node, list(stack[x] for x in range(depth)), start, end))
        for pos, (node, ancestors, start, end) in enumerate(records):
            path = node.local
            parts, outline = regular(node, path, k, blocks, start, end, levels, nums)
            local_links = [x for x in node.children if '#' in x.local]
            chapter_links = [x for x in node.children if '#' not in x.local]
            body = '\n'.join(parts)
            docs.extend(docs_for(path, node.name, body, book))
            if len(local_links) >= 4:
                # Limit the height of the jump menu on very long lists, such as talents.
                jumps_list = toc(local_links, '../')
                if len(local_links) > 8:
                    jumps_list = '<details><summary>本页条目（' + str(len(local_links)) + '）</summary>' + jumps_list + '</details>'
                body = body.replace('</h1>', '</h1>\n' + jumps_list, 1)
            if chapter_links:
                body += toc(chapter_links, '../')
            crumb = ''.join('　/　' + link(a, '../') for a in ancestors)
            nav = []
            for j, text in [(pos-1, '上一页'), (pos+1, '下一页')]:
                if 0 <= j < len(records):
                    n = records[j][0]
                    nav.append('<span>' + text + ' ' + link(n, '../') + '</span>')
            footer = '<div class="turn">' + ' '.join(nav) + '</div>'
            emit(path, document(node.name, body, '../', crumb, footer))
            check_body(path, blocks, start, end, k)
            paths.append(path)
            all_outline.append((filename, path, node.name, start, end-1, outline))
    tree.append(about_page)
    emit('search-data.js', 'var SEARCH_DOCS=' + json.dumps(docs, ensure_ascii=True, separators=(',', ':')) + ';\n')
    check_layout(tree, paths)
    for ext, nodes in [('hhc', tree), ('hhk', [Node(t, p) for t, p in sorted(keywords)])]:
        emit('onlywar.' + ext, '<!DOCTYPE HTML PUBLIC "-//IETF//DTD HTML//EN">\n<HTML><HEAD>'
             '<meta http-equiv="Content-Type" content="text/html; charset=gb2312"></HEAD><BODY>\n'
             + sitemap(nodes) + '\n</BODY></HTML>\n')
    manifest = paths + ['style.css', 'scatter.png', 'search.js', 'search-data.js']
    emit('onlywar.hhp', f"""[OPTIONS]
Compatibility=1.1 or later
Compiled file=onlywar63.chm
Contents file=onlywar.hhc
Index file=onlywar.hhk
Default Window=onlywar_v63
Default topic=index.html
Display compile progress=No
Full-text search=Yes
Language=0x804 Chinese (Simplified)
Title={TITLE}

[WINDOWS]
onlywar_v63="{TITLE}","onlywar.hhc","onlywar.hhk","index.html","index.html",,,,,0x63520,,0x304e,[90,70,1280,850],0x0,,,,,,0

[FILES]
""" + '\n'.join(p.replace('/', '\\') for p in manifest) + '\n')
    stats.update({'pages': len(paths), 'search': len(docs), 'keys': len(keywords)})
    for key, data in [('outline', all_outline), ('checks', stats), ('manifest', manifest)]:
        (WORK / (key + '.json')).write_text(json.dumps(data, ensure_ascii=False, indent=1), 'utf8')
    print(stats)
    return manifest


def compile_help(manifest):
    import shutil
    import tempfile
    hhc = ROOT.parent / '黑暗异端' / 'chm-work' / 'installer' / 'hhc.exe'
    result = subprocess.run([str(hhc), 'onlywar.hhp'], cwd=PROJECT, capture_output=True)
    log = (result.stdout + result.stderr).decode('gbk', 'replace')
    print(log[-1600:])
    (WORK / 'hhc.log').write_text(log, 'utf-8')
    assert result.returncode == 1 and not re.search(r'(HHC\d{4}:|Error:)', log, re.I)
    built = PROJECT / 'onlywar63.chm'
    data = built.read_bytes()
    assert data.startswith(b'ITSF') and b'$FIftiMain' in data
    restored = Path(tempfile.mkdtemp(prefix='check-', dir=WORK))
    subprocess.run(['hh.exe', '-decompile', str(restored), str(built)], cwd=WORK, check=True, timeout=90)
    for name in manifest + ['onlywar.hhc', 'onlywar.hhk']:
        assert (restored / name).read_bytes() == (PROJECT / name).read_bytes(), name
    shutil.copyfile(built, OUT)
    print('Verified', OUT, len(data), hashlib.sha256(data).hexdigest())


if __name__ == '__main__':
    compile_help(build())
