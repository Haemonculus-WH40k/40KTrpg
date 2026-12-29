"""Restore Faith and Coin chapter IV tables flattened into paragraphs.

Indices refer to the original translated HTML before any replacements.
Printed pages are from RT15 Faith and Coin, one below the PDF sheet index.
"""

import re

from rt_tables import element, make, note, replace, text


def _link(cell, target):
    label = cell.text
    cell.text = None
    cell.append(element("a", label, href="#" + target))


def _roll_table(number, title, header, data, sides=10):
    # Test every interval, including the open-ended 10+ outcome in Vermin.
    total = 0
    for key, value in data:
        interval = re.findall(r"\d+", key)
        assert int(interval[0]) == total + 1 and value, (number, key)
        total = int(interval[-1])
    assert total == sides, (number, total)
    table = make(f"表 4-{number}：{title}", [[f"1d{sides} 骰点", header]] + data)
    table.find("table").set("id", f"rt-table-4-{number}")
    return table


def _passage(blocks, lines):
    # Printed p.119. The source ends one paragraph in the middle of the
    # reference, and entirely omits the four-row passage-time table.
    assert lines[91].endswith("表 4–1：") and lines[92].startswith("通往坟墓的道路。")
    passage = make("表 4-1：通往坟墓的道路", [
        ["出发港", "亚空间航行时间"],
        ["Port Wander", "50–60 天（含通过 Maw 的时间）"],
        ["Footfall", "30–40 天"],
        ["SR-651", "20–30 天"],
        ["Iniquity", "25–35 天"],
    ])
    ports = passage.xpath(".//tbody/tr/td[1]")
    _link(ports[0], "topic004-h0103")
    _link(ports[1], "topic004-h0102")
    replace(blocks[91], blocks[92],
            element("p", lines[91] + lines[92]),
            passage, note("原译缺表，据《信仰与钱币》英文版第 119 页表 4-1 补译。"))


def _search(blocks, lines):
    # Printed p.120. Retain the existing TOC link of the former h2.
    assert lines[16] == "表 4-2：找到圣心"
    data = [["搜索方法", "所需检定", "所需时间"]]
    methods = ["传感器扫描", "Psychic Augury", "战斗机任务", "侦察舰任务", "扣除", "Wild Guess"]
    for line, name in zip(lines[18:24], methods):
        match = re.fullmatch(re.escape(name) + r"\s*(.+?) (\d+ 小时)", line)
        assert match, line
        data.append([name, *match.groups()])
    data[5][0] = "推理（Deduction）"
    grid = make(lines[16], data)
    grid.set("id", blocks[16].attrib.pop("id"))
    replace(blocks[16], blocks[23], grid,
            note("据英文版第 120 页恢复表头。第五项原译“扣除”，依原文 Deduction 校为“推理”。"))


def _checks(blocks, lines):
    # Printed p.122. Each skill's description and anchor must stay outside
    # the adjacent results table. 4-3 merged both headers with the first row.
    for number, start, end in [(3, 45, 49), (4, 52, 57), (5, 60, 65), (6, 68, 73)]:
        assert lines[start].replace("–", "-").startswith(f"表 4-{number}：")
        first = lines[end - 3]
        prefix = "成功程度 Result Success " if number == 3 else "成功"
        assert first.startswith(prefix), first
        data = [["成功度", "结果"], ["成功", first[len(prefix):].strip()]]
        for i, key in enumerate(("1", "2", "3+"), end - 2):
            match = re.fullmatch(re.escape(key) + r" 成功程?度\s*(.+)", lines[i])
            assert match, lines[i]
            data.append([key + " 成功度", match[1]])
        replace(blocks[start], blocks[end], make(lines[start], data, kind="rt-effects"))


def _hazards(blocks, lines):
    # Printed p.131. The translator read 'Table' as 'Ability' and separated
    # roll 8 from its text. Keep both independent dice in that result.
    assert "4–7" in lines[196] and lines[209] == "8个"
    table = _roll_table(7, "坟墓的危险", "位置", [
        ["1", lines[198][2:] + lines[199]],
        ["2", lines[200][2:]],
        ["3", lines[201][2:]],
        ["4", lines[202][2:]],
        ["5", "黑暗（见第 132 页），并在本表上掷 1d5+5，同时应用新结果。"],
        ["6", lines[205][2:] + lines[206]],
        ["7", lines[207][2:] + lines[208]],
        ["8", lines[210] + "并在本表上掷 1d5，同时应用新结果。"],
        ["9", lines[213][2:]],
        ["10", "在本表上掷两次 1d10，应用两个结果。"],
    ])
    replace(blocks[196], blocks[215], table,
            note("据英文版第 131 页校正表题和断行。第 5、8 项要再掷一次，第 10 项要应用两次掷骰的结果。"))

    # Printed p.133. Roll 7 includes its second paragraph. Roll 8–10
    # begins with an illegible duplicate in the source text layer.
    assert lines[245].startswith("表 4-8：") and lines[252].startswith("8–10 ")
    unstable = [s.split(" ", 1) for s in lines[246:251]]
    unstable[-1][1] += lines[251]
    unstable.append(["8–10", "突如其来的震颤使整段甲板坍塌。最初的探索者坠落下去，"
                     "5 米内其他未通过困难（–20）敏捷检定的人也一同坠落。"
                     "这些角色跌落 2d10 米，掉进下方的空间。GM 可以自行决定其类型，"
                     "或掷表 4-10：新位置（见第 135 页）随机确定。"])
    replace(blocks[245], blocks[252],
            _roll_table(8, "不稳定结构", "进一步的后果", unstable),
            note("原译 8–10 项有乱码和缺字，据英文版第 133 页补译。"))

    # Printed p.134. '10 or higher' was split into two standalone blocks.
    assert lines[268] == "表 4–9：害虫"
    vermin = [s.split(" ", 1) for s in lines[270:275]]
    vermin += [[lines[275], lines[276]], [lines[277] + lines[278], lines[279]]]
    replace(blocks[268], blocks[279], _roll_table(9, "害虫", "栖居的野兽", vermin))


def _locations(blocks, lines):
    # Printed p.135. The 86–90 cell was extracted twice in superimposed
    # fragments. The dagger is a footnote, not part of the room name.
    assert lines[292] == "表 4–10：新位置" and "沉思核心" in lines[305]
    locations = []
    for i in range(294, 308):
        value = "86–90 沉思核心†（参见第 129 页）" if i == 305 else lines[i]
        locations.append(value.replace("†", "*").split(" ", 1))
    assert [key for key, name in locations if "*" in name] == [key for key, _ in locations[7:]]
    table = _roll_table(10, "新位置", "位置", locations, sides=100)
    # Match the actual chapter headings, including alternative translations
    # of the same location. The reliquary sidebar is not a location roll.
    targets = (129, 130, 131, 132, 133, 135, 136, 139, 140, 141, 142, 143, 144, 145)
    for cell, n in zip(table.xpath(".//tbody/tr/td[2]"), targets):
        _link(cell, f"topic004-h{n:04}")
    replace(blocks[292], blocks[311], table,
            note("* 这些独特地点通常只能遇到一次。再次掷到时应重掷，除非探险者特意折返补给或躲避敌人。"),
            note("据英文版第 135 页合并重复的 86–90 项并修复脚注。下文随机探索第 3 步将“新位置”误标为表 4-9，应查表 4-10。"))


def repair(stem, d):
    if stem not in ("topic004-h0101", "topic004-h0119"):
        return
    blocks = d.xpath("//body/*")
    lines = list(map(text, blocks))
    if stem == "topic004-h0101":
        _passage(blocks, lines)
    else:
        _search(blocks, lines)
        _checks(blocks, lines)
        _hazards(blocks, lines)
        _locations(blocks, lines)
