"""Reassemble the tables in the Tau Character Guide using the printed English pages.

The Chinese source interleaves prose with the two halves of some tables.
Only remove the matching continuation, leaving intervening anchors and prose intact.
"""
import re

from rt_tables import make, note, replace, rows, text


def _captioned(wrapper, data, correction="", title=""):
    heading = wrapper.getprevious()
    assert heading.tag == "h2" or (heading.tag == "p" and text(heading).startswith("表1-"))
    table = make(title or text(heading), data)
    replace(heading, wrapper, table, *([note(correction)] if correction else []))


def _warrior(wrappers, matrices):
    # Printed pp. 13–17. Several blank prerequisite cells were omitted during
    # extraction and the remaining items shifted by one or two rows.
    assert [len(m)-1 for m in matrices] == [9, 22, 22, 22, 20, 23, 22, 22, 15]
    _captioned(wrappers[0], matrices[0])
    for rank, data in enumerate(matrices[1:], 1):
        by_name = {r[0]: r for r in data[1:]}
        assert len(by_name) == len(data)-1
        msg = ""
        if rank == 4:
            by_name["皮糙肉厚"][3] = ""
            by_name["傲慢护甲"][3] = "意志40"
            msg = "据英文版第 15 页，将意志40归回「傲慢护甲」。"
        elif rank == 5:
            by_name["跟踪"][3] = ""
            by_name["命硬"][3] = ""
            by_name["快速反应"][3] = "敏捷40"
            by_name["神射手"][3] = "弹道技能40，死眼神射"
            by_name["一敲就好"][3] = "智力30"
            by_name["空育门徒"][3] = "团结之刃仪式"
            by_name["双重射击"][3] = "敏捷40，双持客"
            by_name["无私典范"][3] = "团结之刃仪式，指挥+10"
            msg = "据英文版第 15 页，重新对齐「跟踪」至「无私典范」的前置条件。"
        elif rank == 6:
            assert by_name["洞察+20"][1] == "200" and by_name["安保+20"][1] == "300"
            by_name["洞察+20"][:] = ["警觉+20", "200", "技能", "警觉+10"]
            by_name["安保+20"][:] = ["洞察+20", "300", "技能", "洞察+10"]
            msg = "据英文版第 16 页，200 点和 300 点两项分别为警觉+20（Awareness）和洞察+20（Scrutiny）。"
        elif rank == 7:
            by_name["蒙特卡门徒"][3] = "敏捷40，静默行动+10"
            by_name["能手飞行员"][3] = "敏捷40，飞控（任意）"
            msg = "据英文版第 16 页补全「蒙特卡门徒」的敏捷要求，并将「能手飞行员」的 Pilot 统一译为飞控。"
        elif rank == 8:
            by_name["领主和指挥官"][3] = "智力35，社交35"
            by_name["外科专家"][3] = "医护+10"
            by_name["皮糙肉厚"][3] = ""
            by_name["铜墙铁壁"][3] = "武器技能40，招架"
            by_name["甚于总和"][3] = "社交45，全新盟友"
            by_name["最后生还者"][3] = "钢铁神经"
            by_name["团结破敌"][3] = "弹道技能45，狂怒齐射，指挥+20"
            msg = "据英文版第 17 页重排前置条件。「铜墙铁壁」按本表原文列出武器技能40和招架。"
        for row in data[1:]:
            if row[3] == "—":
                row[3] = ""
        _captioned(wrappers[rank], data, msg, f"等阶 {rank} 火战士提升")


def _pilot(wrappers, matrices):
    left, right = matrices
    assert len(left) == 20 and len(right) == 18
    assert left[0][-1] == right[0][0] == "类型"
    # p. 25. The right half spuriously repeats the skills on lines 1, 2 and
    # 4, and omits the two empty requirements on lines 9 and 14 altogether.
    assert right[1][1] == left[1][0] and right[4][1] == left[4][0]
    requirements = [row[1] for row in right]
    requirements[1] = ""
    requirements[2] = left[1][0]
    requirements[4] = left[2][0]
    requirements.insert(9, "")
    requirements.insert(14, "")
    assert left[15][0] == "能手飞行员" and requirements[15] == "敏捷40，驾驶（任意）"
    requirements[15] = "敏捷40，飞控（任意）"
    assert len(left) == len(requirements)
    data = [row + [req] for row, req in zip(left, requirements)]
    _captioned(wrappers[0], data, "据英文版第 25 页还原前置条件。飞控（个人）本身无需前置技能，+10、+20 分别要求上一级技能。")
    replace(wrappers[1], wrappers[1])


def _weapons(wrappers, matrices):
    left, right = matrices
    assert len(left) == len(right) == 9 and left[0][-1] == right[0][0] == "伤害"
    # The first copy of Damage was clipped on the right. Keep the complete one.
    assert all(b[0].startswith(a[-1]) for a, b in zip(left, right))
    data = [a[:-1] + b for a, b in zip(left, right)]
    for row in data[1:]:
        if row[3].startswith("S-"):
            row[3] = "S/" + row[3][1:]
    assert data[-1][0] == "钛族光子手雷" and data[-1][8] == "爆炸(12)"
    data[-1][2] = "力量加值×3米"
    data[-1][4:8] = ["—"] * 4
    _captioned(wrappers[0], data, "据英文版第 28 页还原射速和光子手雷数据。爆炸（12）是特性，致盲效果见下文。")
    replace(wrappers[1].getprevious(), wrappers[1])


# Table 1–7, printed p. 36. Retain translated names, classifications, damage,
# special qualities, mass and availability. RoF and numeric fields were merged
# or lost in the Chinese extraction, with the damage suffix duplicated as Pen.
_SYSTEMS = {
    # name: range, rate of fire, penetration, clip, reload
    "空爆榴弹发射器": ("60米", "S/-/-", "3", "12", "2完整"),
    "脉冲速射炮": ("60米", "-/3/6", "4", "40", "2完整"),
    "重型脉冲速射炮": ("80米", "-/6/12", "6", "120", "4完整"),
    "循环离子炮": ("50米", "S/3/6", "6", "100", "2完整"),
    "相位离子炮": ("40米", "S/4/8", "4", "150", "2完整"),
    "离子加速器": ("200米", "S/3/6", "10", "90", "2完整"),
    "融合炮": ("20米", "S/-/-", "12", "8", "2完整"),
    "融合喷射炮": ("16米", "-/3/6", "12", "16", "2完整"),
    "融合之刃": ("—", "—", "12", "—", "—"),
    "集束导弹仓": ("200米", "S/-/6", "6", "72", "2完整"),
    "导弹仓": ("200米", "S/-/3", "6", "36", "2完整"),
    "电浆步枪": ("90米", "S/2/4", "10", "16", "完整"),
    "重型磁轨步枪": ("300米", "S/-/-", "12", "12", "2完整"),
    "重弩拳套": ("—", "—", "10", "—", "—"),
    "智能导弹系统": ("150米", "S/-/6", "4", "48", "2完整"),
}


def _systems(wrapper, source):
    assert [row[0] for row in source[1:]] == list(_SYSTEMS)
    data = [["名称", "分类", "射程", "射速", "伤害", "穿甲", "弹容", "装填", "特性", "重量", "稀有度"]]
    for name, category, _, damage, misplaced, _, quality, weight, rarity in source[1:]:
        distance, rate, pen, clip, reload = _SYSTEMS[name]
        if name == "重弩拳套":
            assert misplaced == "力场，笨重，震击"
            quality = misplaced
        data.append([name, category, distance, rate, damage, pen, clip, reload, quality, weight+"kg", rarity])
    _captioned(wrapper, data, "据英文版第 36 页逐行核对射程、射速、穿甲、弹容和装填。重弩拳套的力场、笨重和震击归入特性。")


def _critical(wrapper, data):
    # The final sentence of result 01–30 appeared above the table and could be
    # mistaken for an unconditional modifier.
    fragment = wrapper.getprevious()
    instructions = fragment.getprevious()
    assert "+10" in text(fragment) and text(instructions).startswith("移除战斗服致命伤")
    assert data[1][0] == "01-30" and data[5][0] == "81-95"
    instructions.text = ("移除战斗服致命伤效果需要至少一小时，并通过一次困难（-20）的科技使用或生计（军械士）检定。"
                         "成功时，技师可移除一项自选的战斗服致命伤效果，每有一级成功度再移除一项。")
    data[1][1] = "这一击击穿了战斗服，撕碎了装甲。在修复战斗服之前，后续在此表上的掷骰结果额外+10。"
    data[5][1] = data[5][1].replace("困难难度(-2的", "困难（-20）的")
    replace(fragment, wrapper, make("表 1-5：战斗服致命伤效果", data),
            note("据英文版第 31 页补全修复耗时和检定难度。额外+10只在掷出 01-30 后生效。"))


def repair(stem, d):
    """Repair just the Tau topics in the supplied CHM or website DOM."""
    match = re.fullmatch(r"topic002-tau([0-9]{4})(?:[.]html)?", stem)
    if not match:
        return
    tables = d.xpath("//table")
    if not tables or all(t.find("thead") is not None for t in tables):
        return
    n = int(match[1])
    wrappers = [t.getparent() for t in tables]
    matrices = [rows(t) for t in tables]
    w, data = wrappers[0], matrices[0]
    if n == 4:
        assert [r[1] for r in data[1:]] == ["0", "25", "30", "25", "30", "20", "25", "30", "25"]
        data[1][1], data[3][1], data[6][1], data[8][1] = "20", "20", "30", "25"
        _captioned(w, data, "据英文版第 9 页表 1-1，武器技能、力量、智力、意志的基础值依次为 20、20、30、25。")
    elif n == 7:
        _warrior(wrappers, matrices)
    elif n == 12:
        _captioned(w, data)
    elif n == 13:
        assert data[14] == ["技术大师", "300", "技能", ""]
        data[14][2:] = ["天赋", "学术知识（钛帝国），基础知识（战争）"]
        foot = w.getnext()
        assert "赐福枪械" in text(foot)
        foot.set("class", "rt-table-note")
        _captioned(w, data)
        foot.addnext(note("据英文版第 23 页，将「技术大师」列为天赋，并补全两项前置知识。"))
    elif n == 14:
        _pilot(wrappers, matrices)
    elif n == 16:
        left, gear, right = matrices
        assert len(left) == len(right) == 3 and right[0] == ["重量", "稀有度"]
        _captioned(w, [a+b for a, b in zip(left, right)])
        _captioned(wrappers[1], gear)
        replace(wrappers[2].getprevious(), wrappers[2])
    elif n == 18:
        _weapons(wrappers, matrices)
    elif n == 19:
        _captioned(w, data, title="兵蜂属性")
    elif n == 22:
        _critical(w, data)
    elif n == 23:
        instructions = w.getprevious()
        assert "(-3)科技使用" in text(instructions)
        instructions.text = ("当受力场保护的角色被攻击命中时，掷 1d100。结果小于或等于力场的防护等级时，力场偏转这次攻击，角色不受影响。"
                             "用同一次掷骰的结果查表 1-6。若结果小于或等于对应的过载骰点上限，力场会在偏转这次攻击后过载并停止工作。"
                             "要为力场充能或修复力场，需要通过一次极难（-30）的科技使用检定、使用线圈充能天赋，或采取其他合适的行动。")
        replace(w, w, make("表 1-6：力场工艺", data), note("据英文版第 34 页补全过载后修复力场的科技使用检定难度（-30）。"))
    elif n == 24:
        _systems(w, data)
    else:
        raise ValueError(f"Unexpected Tau table in {stem}")
