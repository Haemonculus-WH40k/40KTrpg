"""Restore the Rogue Trader 6.3 core chapters IX–X from their translated page fragments.

The original Word conversion spread logical tables over unrelated fragments,
sometimes using a whole row for a caption, a continued sentence, or a paragraph.
Keep the translated cells as the source of truth for CHM, web and quick reference.
"""

import re

from lxml import html

_CAPTION = re.compile(r"^表\s*(\d+)\s*[-–]\s*(\d+)\s*[:：]\s*(.+)$")


def _text(node):
    s = " ".join(node.text_content().split())
    s = re.sub(r"(?<=[一-鿿]) +(?=[一-鿿])", "", s)
    s = re.sub(r"(?<=[0-9]) *[–-] *(?=[0-9])", "-", s)
    s = re.sub(r"([+–-]) +(?=[0-9])", r"\1", s)
    return re.sub(r"([（(]) +(?=[+–-]\d)", r"\1", s)


def _matrix(box):
    # The Word gutter is on either or both sides. There are no intentional
    # empty fields in chapters IX and X. Check the resulting widths in _table.
    return [[s for c in row if (s := _text(c))] for row in box.xpath(".//tr")]


def _node(tag, text=None, **attrs):
    el = html.Element(tag, attrs)
    el.text = text
    el.tail = "\n"
    return el


def _table(caption, rows, sections=()):
    m = _CAPTION.fullmatch(caption)
    if not m or len(rows) < 2 or len(rows[0]) < 2:
        raise ValueError(f"Invalid table or caption {caption!r}")
    chapter, index, title = m.groups()
    key = f"{chapter}-{index}"
    wrapper = _node("div", **{"class": "table-scroll"})
    table = _node("table", id=f"rt-table-{key}", **{"class": "core-data-table"})
    wrapper.append(table)
    table.append(_node("caption", f"表 {key}：{title}"))
    width = len(rows[0])
    for i, fields in enumerate(rows):
        header = i == 0 or i in sections
        if i == 0:
            group = _node("thead")
            table.append(group)
        elif i == 1 or i in sections:
            group = _node("tbody")
            table.append(group)
        tr = _node("tr")
        group.append(tr)
        # Last rows of insanity & corruption tracks span their remaining fields.
        span = int(key in ("10-5", "10-7") and i == len(rows) - 1)
        if len(fields) + span != width:
            raise ValueError(f"{key} row {i} has {len(fields)} fields, expected {width - span}")
        for value in fields:
            tr.append(_node("th", value, scope="col") if header else _node("td", value))
        if span:
            tr[-1].set("colspan", "2")
    return wrapper


def _replace(old, *new):
    first = old[0]
    parent = first.getparent()
    for el in new:
        first.addprevious(el)
    for el in old:
        parent.remove(el)


def _note(text):
    return _node("p", text, **{"class": "rt-table-note"})


def _join(left, right):
    """At a page break, only the final description cell continues on the next page."""
    if len(right[0]) != 1:
        raise ValueError("Expected a continued line")
    left[-1][-1] += right[0][0]
    return left + right[1:]


def _critical(boxes):
    # The supplement link to 9-11 is outside this run and must stay intact.
    groups = {}
    group = None
    for box in boxes:
        caption = box.findtext("table/caption")
        if caption:
            group = groups[caption] = []
        for row in _matrix(box):
            if len(row) == 1 and _CAPTION.fullmatch(row[0]):
                group = groups[row[0]] = []
            elif group is None:
                raise ValueError("Missing critical effects caption")
            elif len(row) == 1:
                group[-1][-1] += row[0]
            else:
                group.append(row)
    if len(groups) != 15:
        raise ValueError("Missing critical effects table")
    result = []
    for i, (caption, data) in enumerate(groups.items(), 12):
        expected = [str(n) for n in range(1, 10)] + ["10+"]
        if int(_CAPTION.fullmatch(caption)[2]) != i or [r[0] for r in data[1:]] != expected:
            raise ValueError(f"Critical effect sequence broken in {caption}")
        result.append(_table(caption, data))
    return result


# Missing from the source translation. Printed p. 264, Table 9-29.
def _hasty_investigation():
    return _table("表 9-29：仓促收集的信息的可靠性", [
        ["复杂性", "1 小时", "6 小时", "24 小时", "72 小时"],
        ["繁重", "10% 可靠", "25% 可靠", "50% 可靠", "100% 可靠"],
        ["艰辛", "无结果", "10% 可靠", "25% 可靠", "50% 可靠"],
        ["复杂", "无结果", "无结果", "10% 可靠", "25% 可靠"],
        ["迷途", "无结果", "无结果", "无结果", "10% 可靠"],
    ])


def _misfortunes():
    # Printed p. 284, Table 9-42. An empty page decoration was all the
    # original conversion retained at this position.
    events = [
        "内政部的什一税官蜂拥而至，奉上级之命评估税额，准备以神皇的名义从行商浪人身上多榨些油水。",
        "军务部官员声称掌握了行商浪人从漫游港仓库私吞军需品的证据，正援引帝国法律严加追究。证据全是伪造的，幕后究竟有何动机？",
        "金库账目出了差错，一笔王座币不翼而飞。这是疏忽，还是有人暗中侵吞？",
        "可怕的瘟疫正在蔓延。仅仅是染疫的威胁便引发了隔离与恐慌。即使未受感染的地区，也受到遥远世界上那场浩劫的波及。",
        "一场事故折损了许多熟练雇员，关键岗位上掌握某种罕见技艺的人手所剩无几。那真是意外吗？",
        "腐化侵入了行商浪人的一处产业。黑暗诸神的信徒、误入歧途的帝国教派，或是桀骜不驯的船员兄弟会正在制造麻烦。",
        "产业中的狂热信徒煽动工人前往德鲁斯边区的圣地世界朝圣。生产日渐迟缓，仆从纷纷出走，或群起请求行商浪人准许朝圣。",
        "一位野心勃勃的贤者要求重订技术仪式和祷告契约，新条款将使机械神教的金库更加充盈。",
        "一位大贤者召集了欧姆弥赛亚恩典大会。效忠行商浪人的技术教士纷纷离岗，机械神教也疏于履行贤者们眼中那些对契约和帝国同胞无足轻重的义务。",
        "次星区的贸易市场又陷入一轮危机。亏损和恐慌接踵而至，商人家族蒙受损失，被迫提前终止行动。",
        "来自斯金蒂拉的新商法敕令在德鲁斯边区引发剧烈动荡。许多重要的行会成员破产或被迫改行，众多契约沦为废纸。",
        "来自罪业星的海盗曾被认为已遭击溃，如今却卷土重来，袭击行商浪人的舰船，劫掠资源世界。",
        "可憎的兽人现身科罗诺斯扩张区，劫掠并摧毁行商浪人的产业。",
        "某个庞大帝国机构在卡利西斯的领袖突然对行商浪人们大失敬意。若不制止，这种态度将自上而下蔓延，波及更广泛的帝国阶层。",
        "有人认定行商浪人信奉落脚点某个不体面的帝国教派。漫游港和德鲁斯边区的帝国上流社会因此将他排斥在外。",
        "一名有影响力的贵族或位高权重的帝国要员出言贬低行商浪人，众多谄媚之徒纷纷效仿。若不制止，这种轻慢将自上而下蔓延至更广泛的帝国阶层。",
        "行商浪人身亡的谣言四起。内政部的官员开始按法定程序注销他的行商许可，进程缓慢却难以阻止。",
        "帝国法务部发现或收到证据，指行商浪人的雇员正在酝酿叛乱。一个被认为无法管束领地的领主，会在同侪眼中失去威望。",
        "一名劲敌对行商浪人的仇恨已人尽皆知，许多小人物不愿与任何一方打交道。如今，这名劲敌开始公开打击行商浪人的产业。",
        "审判庭高层出人意料地造访行商浪人，来意不明。消息一旦传开，他的前途必将受损。",
    ]
    return _table("表 9-42：不幸的细节", [["1d100", "不幸的细节"]] + [
        [f"{5 * n - 4:02d}-{5 * n:02d}", event] for n, event in enumerate(events, 1)
    ])


def repair(number: int, doc: html.HtmlElement):
    """Replace fragments on a translated core chapter page in place."""
    if not 78 <= number <= 139:
        return
    boxes = doc.xpath('//div[contains(concat(" ",normalize-space(@class)," ")," table-scroll ")][table]')
    if not boxes or doc.xpath('//table[starts-with(@id,"rt-table-")]'):
        return
    captions = [b.findtext("table/caption") for b in boxes]
    rows = [_matrix(b) for b in boxes]
    first = rows[0]
    if number in (78, 80, 86, 103, 126, 134):
        for box, cap, data in zip(boxes, captions, rows):
            _replace([box], _table(cap, data))
    elif number == 84:
        actions = sum(rows, [])
        by_name = {r[0]: r for r in actions[1:]}
        by_name["佯攻"][1] = by_name["准备"][1] = "部分"
        by_name["谨慎打击"][2] = "攻击, 专注, 近战"
        by_name["坚守射击"][3] = by_name["坚守射击"][3].replace("武器技能", "弹道技能")
        _replace(boxes, _table(captions[0], actions),
                 _note("校注：据英文核心书第 237 页表 9-4，佯攻和准备均为部分动作（原译为完整动作），"
                       "谨慎打击不含原译多出的“移动”子类型，坚守射击的 -20 修正适用于弹道技能（原译为武器技能）。"),
                 _note("勘误 1.4 第 7 页：佯攻和引调均不属于攻击动作。全自动射击和半自动点射的总命中数不得超过武器对应模式的射速。"))
    elif number == 119:
        _replace(boxes, _table(captions[0], sum(rows, [])))
    elif number == 106:
        _replace(boxes[:2], _table(captions[0], first[:6]),
                 _table(first[6][0], _join(first[7:], rows[1])))
        label, body = boxes[2].xpath(".//tr[1]//p")
        _replace(boxes[2:], _node("h2", _text(label)), _node("p", _text(body)),
                 _table(rows[2][1][0], rows[2][2:]))
    elif number == 111:
        _replace(boxes[:14], *_critical(boxes[:14]))
        _replace(boxes[14:], _table(captions[14], rows[14] + rows[15]))
    elif number == 113:
        _replace(boxes, _table(captions[0], first[:-1]), _table(first[-1][0], rows[1]))
        last = doc.xpath('//p[contains(.,"表 9-29") or contains(.,"表9-29")]')[-1]
        last.addnext(_hasty_investigation())
        last.addnext(_note("表 9-29 据英文核心书第 264 页补译。"))
    elif number == 114:
        _replace(boxes, _table(captions[0], first[:-1]), _node("h2", first[-1][0]))
    elif number == 115:
        first[0][-1] = first[0][-1].replace("每天十", "每天*")
        if first[8][0] != "7":
            raise ValueError("Unexpected narrative movement row")
        first[8][-1] = "100km"
        _replace(boxes, _table(captions[0], first[:12]),
                 _note(first[12][0].replace("十", "*", 1)),
                 _note("校注：表 9-31 中 AB 为 7 时每天可走 100 公里，原译为 110 公里，据英文核心书第 265 页校正。"),
                 _table(first[13][0], first[14:] + rows[1]))
    elif number == 123:
        para = boxes[0].getprevious()
        if len(para):
            para[-1].tail = (para[-1].tail or "") + first[0][0]
        else:
            para.text = (para.text or "") + first[0][0]
        _replace(boxes, _table(first[1][0], first[2:]))
    elif number == 124:
        label, body = boxes[1].xpath(".//tr[last()]//p")
        continuation = boxes[1].getnext()
        _replace(boxes[:2] + [continuation],
                 _table(captions[0], first + rows[1][:-1], sections=(12, 20)),
                 _node("h2", _text(label)), _node("p", _text(body) + _text(continuation)))
        rows[2][-1][0] = rows[2][-1][0].replace(")十", ")*")
        _replace(boxes[2:4], _table(captions[2], rows[2]),
                 _note(rows[3][0][0].replace("十", "*", 1)))
        _replace(boxes[4:], _table(captions[4], rows[4][:5]),
                 _table(rows[4][5][0], _join(rows[4][6:], rows[5])))
    elif number == 128:
        first.append(["90-00", "灾难性的不幸", "1d5"])
        decoration = boxes[0].getnext()
        remove = boxes[:]
        if decoration is not None and decoration.xpath('.//img[contains(@src,"image7.png")]'):
            remove.append(decoration)
        _replace(remove, _table(captions[0], first),
                 _note("表 9-41 末行和表 9-42 据英文核心书第 284 页补译。原书两个区间均含 90，掷出 90 时由 GM 裁定。"),
                 _misfortunes())
    elif number == 136:
        label = boxes[0].getprevious()
        caption = label.getprevious()
        _replace([caption, label] + boxes, _table(_text(caption) + " " + _text(label), first))
    elif number == 137:
        _replace(boxes[:1], _table(captions[0], first))
        _replace(boxes[1:], _node("p", rows[1][0][0]),
                 _table(captions[1], _join(rows[1][1:], rows[2])))
    elif number == 138:
        rows[1][-1][0] = "171+"
        _replace(boxes[:2], _node("p", first[0][0]), _table(captions[0], first[1:] + rows[1]),
                 _note("校注：表 10-6 末行原译作 170+，英文核心书第 297 页为 171+。"))
        _replace(boxes[2:], _table(captions[2], rows[2]))
    elif number == 139:
        caption = boxes[0].getprevious()
        _replace([caption, boxes[0]], _table(_text(caption), first),
                 _note("校注：表 10-7 末行总腐化点在英文核心书第 298 页也印作 0，请 GM 裁定。"))
        malignancies = sum(rows[1:], [])
        sick, = (r for r in malignancies if r[-1].startswith("病态"))
        sick[0] = "26-30"
        _replace(boxes[1:], _table(captions[1], malignancies),
                 _note("校注：表 10-8 的“病态”原译作 36-30，英文核心书第 300 页为 26-30。"))
    else:
        raise ValueError(f"Unexpected table on core-bookmark{number}")
