"""Repair the original RT core chapters VI–VIII, before CHM and web styling.

The input is the translated DOCX conversion used in v6.3. Keep references to
the *original* blocks while splicing across page breaks. Check each caption
and table width so a layout change cannot silently shift subsequent tables.
"""
import re

from lxml import html


def _text(node):
    value = ' '.join(node.text_content().split())
    value = re.sub(r'(?<=[一-龥]) +(?=[一-龥])', '', value)
    value = re.sub(r'([+–-]) +(?=[0-9])', r'\1', value)
    return re.sub(r' +(?=[，。；、：）])|(?<=[（，(]) +', '', value)


def _node(tag, text):
    el = html.Element(tag)
    el.text = text
    return el


def _note(text):
    p = _node('p', text)
    p.set('class', 'rt-table-note')
    return p


def _restore(cell, value):
    # Keep the text searchable across missing characters. Highlight restored
    # words subtly and retain explicit brackets around dice and longer gaps.
    parts = re.split(r'〔(.*?)〕', value)
    cell.text = parts[0]
    for addition, tail in zip(parts[1::2], parts[2::2]):
        if len(addition) > 4 or re.search(r'\d', addition):
            addition = f'〔{addition}〕'
        span = _node('span', addition)
        span.set('class', 'rt-restored')
        span.set('title', '据英文核心规则书补足')
        span.tail = tail
        cell.append(span)


def _continued(first, second):
    # Page break within the last cell of a row.
    (suffix,) = second[0]
    first[-1][-1] += suffix
    return first + second[1:]


def _table(expected, title, data):
    match = re.fullmatch(r'(?:图)?表\s*(\d+)\s*[-–]\s*(\d+)\s*[:：]\s*(.+)', title)
    if not match or '-'.join(match.groups()[:2]) != expected:
        raise ValueError(f'Expected RT {expected}, found {title!r}')
    box = html.Element('div', {'class': 'table-scroll'})
    tbl = html.Element('table', {'class': 'core-data-table'})
    box.append(tbl)
    tbl.append(_node('caption', f'表 {expected}：{match[3]}'))
    head, body = html.Element('thead'), html.Element('tbody')
    tbl.extend([head, body])
    width = len(data[0])
    for i, row in enumerate(data):
        tr = html.Element('tr')
        (body if i else head).append(tr)
        if len(row) == 1 and i and expected in ('8-3', '8-4', '8-5'):
            th = _node('th', row[0])
            th.set('scope', 'rowgroup')
            th.set('colspan', str(width))
            tr.append(th)
        elif len(row) == width and width >= 2:
            for value in row:
                cell = _node('td' if i else 'th', value)
                if '〔' in value and expected in ('6-2', '6-3', '7-2'):
                    _restore(cell, value)
                if not i:
                    cell.set('scope', 'col')
                tr.append(cell)
        else:
            raise ValueError(f'RT {expected}: malformed row {i}: {row}')
    return box


def _components(rows):
    # Names shared between two hull classes on pp. 201 and 204.
    # Repeat the name for each class so both records work independently.
    for i, row in enumerate(rows):
        if len(row) == 4:
            if not i or len(rows[i - 1]) != 5:
                raise ValueError(f'Missing component name at {row!r}')
            row.insert(0, rows[i - 1][0])
        if len(row) == 5:
            row[0] = re.sub('十$', '*', row[0])
    return rows


def repair(number: int, doc: html.HtmlElement):
    blocks = doc.xpath('//body/*')
    if not blocks:
        return

    def rows(i):
        # The source uses empty first and last cells as page margins.
        return [[value for cell in tr if (value := _text(cell))]
                for tr in blocks[i].xpath('.//tr')]

    def text(i):
        return _text(blocks[i])

    def table(name, i, data=None):
        return _table(name, _text(blocks[i].find('.//caption')),
                      rows(i) if data is None else data)

    def replace(start, end, *nodes):
        first = blocks[start]
        parent = first.getparent()
        at = parent.index(first)
        original = blocks[start:end + 1]
        if any(el.xpath('descendant-or-self::*[@id or @name or @href]') for el in original):
            raise ValueError(f'Check anchor at RT bookmark {number}, block {start}')
        parent[at:at + len(original)] = list(nodes)

    if number == 42:
        replace(14, 15, _node('p', text(14) + text(15)))
        replace(16, 16, table('6-1', 16))
        replace(23, 24, _node('p', text(23) + text(24)))
    elif number == 45:
        # The original table was flattened into prose, extra columns and
        # even a figure caption. The picture itself is an empty table frame.
        # The older CHM lacks the cross-reference block added in v6.3.
        first = next(i for i, block in enumerate(blocks) if block.find('table') is not None)
        figure = blocks[first + 83]
        if figure.tag != 'figure' or _text(figure) != '87-90':
            raise ValueError('Unexpected RT 6-3 figure')
        if blocks[5].get('class') == 'rt-crossref':
            blocks[5].text = '另见按英文原书整理的速查表　'
        replace(first, first + 90,
                _note('校注　下表沿用原译，错列内容已归位。虚线下划线标出据英文核心规则书第 160–161 页补足的文字，补入的数值及较长片段另加〔〕。表 6-2 的 27-29 整项为补译。'),
                table('6-2', first, _effects(rows(first)[0], _PHENOMENA)),
                _table('6-3', rows(first + 20)[1][0], _effects(rows(first + 20)[2], _PERILS)))
    elif number == 46:
        signal = rows(23)
        signal[0][2:] = ['所需灵能等级*', '基础难度**']
        replace(23, 26, table('6-5', 23, signal),
                _note('* ' + text(24).removeprefix('十')),
                _note('** ' + text(25).removeprefix('十十').strip() + text(26)))
        replace(47, 47, table('6-4', 47))
        probe = [['阶段', '效果']] + _continued(rows(69), rows(70))
        replace(69, 70, table('6-6', 69, probe))
        part = rows(126)
        replace(125, 126, table('6-7', 125, rows(125) + part[:4]),
                _table('6-8', part[4][0], part[5:]))
        part = rows(170)
        replace(169, 170, _table('6-10', text(169), part[:5]),
                _node('h2', part[5][0]), _table('6-9', part[6][0], part[7:]))
        for i, name in [(177, '6-11'), (190, '6-12'), (210, '6-13'), (240, '6-15')]:
            replace(i, i, table(name, i))
        part = rows(221)
        replace(220, 221, _node('p', text(220) + part[0][0]),
                _table('6-14', part[1][0], part[2:]))
    elif number == 53:
        start, end = rows(14), rows(15)
        data = _continued(start[1:], end[:-1])
        data[0][0] = data[0][0].replace('十', '*')
        data[1][0] = data[1][0].removesuffix('t')
        replace(14, 15, _table('7-1', start[0][0], data),
                _note('* ' + end[-1][0].removeprefix('十')))
    elif number == 54:
        # The last 4 characters of each line became a third column. The
        # missing fifth character is restored from Example Voyages, p.184.
        voyage = rows(33)
        for row, anchor, extra in zip(voyage[1:5],
                                      ('航道', '旅行', '的帝国星区', '只避开'),
                                      ('〔间〕', '〔行〕', '〔整〕', '')):
            time, clause, fragment = row
            left, right = clause.split(anchor)
            row[:] = [time, left + fragment + extra + anchor + right]
        replace(33, 33, table('7-2', 33, voyage),
                _note('校注　虚线下划线标出据英文核心规则书第 184 页补足的文字。'))
        replace(38, 38, table('7-3', 38))
        replace(56, 57, table('7-4', 56, _continued(rows(56), rows(57))))
    elif number == 62:
        mid = rows(10)
        traits = _continued(_continued(rows(8), rows(9)), mid[:2])
        history = mid[3:] + _continued(rows(11), rows(12))
        replace(8, 12, table('8-1', 8, traits), _table('8-2', mid[2][0], history))
    elif number == 66:
        replace(11, 13, _table('8-3', text(11), _components(rows(12) + rows(13))))
    elif number == 68:
        replace(20, 20, table('8-4', 20))
        end = rows(63)
        data = _components(rows(61) + rows(62) + end[:-1])
        replace(61, 63, table('8-5', 61, data),
                _note('* ' + end[-1][0].removeprefix('十')))
    elif number in (69, 70):
        replace(6, 6, table('8-6' if number == 69 else '8-7', 6))
    elif number == 71:
        replace(11, 12, table('8-8', 11, rows(11) + rows(12)))
    elif number == 76:
        replace(28, 29, table('8-10', 28, rows(28) + rows(29)))
        replace(55, 55, table('8-9', 55))
        replace(86, 87, table('8-11', 86, rows(86) + rows(87)))
        critical = _continued(rows(162), rows(163)) + rows(164)
        replace(162, 164, table('8-12', 162, critical))
        last = rows(191)
        replace(190, 191, table('8-13', 190, rows(190) + last[:6]),
                _table('8-14', last[6][0], last[7:]))


def _effects(header, text):
    return [header] + [line.split(' ', 1) for line in text.strip().splitlines()]


# A manual collation of the v6.3 translation with RT Core pp.160–161.
# Fragments at the ends of lines in the source are not independent cells.
# Bracket restorations rather than silently attributing them to the translator.
_PHENOMENA = """
01-03 黑暗预兆：一阵微弱的风吹过了灵能者与他身边的〔人〕，而他们每个人都能感到在银河系的某个地方，刚刚〔发〕生了不幸的事情。
04-05 亚空间回响：在几秒钟内，所有的噪音都会引起回〔响〕，不管其周围环境如何。
06-08 渎圣恶臭：灵能者周围的空气中弥漫着一种奇怪的〔恶〕臭。
09-11 心灵扭曲：灵能者承受 1 点错乱点，因为他自己固〔有〕的恐惧、怀疑和憎恨在一波负面情绪中涌向他的思〔维〕表层。
12-14 白霜：温度瞬间骤降，一层薄薄的冰霜覆盖了 3d10〔米〕内的一切。
15-17 玷污之气：所有在其 1d100 米范围内的动物都会受〔到〕惊吓和刺激；具有灵能感知技能的角色可以确定灵〔能〕者的影响是其原因。
18-20 记忆蠕虫：所有在灵能者视线范围内的人都会忘记〔一〕些微不足道的事情。
21-23 腐烂：5d10 米的范围内的食物和饮料全部腐败变质。
24-26 微风萦绕：在灵能者周围刮起了几秒钟的风，把轻飘〔飘〕的物体吹得乱七八糟〔，还吹得 3d10 米内的火焰摇曳欲熄〕。
27-29 〔黑暗帷幕：灵能者周围 3d10 米内的区域瞬间陷入黑暗，持续片刻（至本轮结束）。〕
30-32 镜面扭曲：半径 5d10 米内的镜子和其他反射面会扭〔曲〕或破碎。
33-35 呼吸水蛭：每个人（包括施法者）在一回合内变得〔呼〕吸短促，不能进行任何奔跑或冲锋动作。
36-38 恶魔面具：在一个转瞬即逝的时刻，灵能者会获得〔恶〕魔般的外表，并在本轮的剩余时间内获得 1 级恐惧〔等〕级。然而，他也会受到 1 点腐化点的影响。
39-41 非自然腐朽：在灵能者周围 3d10 米内的所有植物都枯萎死亡。
42-44 鬼魅狂风：灵能者周围爆发出呼啸的狂风，要求他〔和〕4d10 米内的任何人进行一次简单难度的（+30）敏捷〔或〕力量检定以避免被击倒在地。
45-47 血泪：血液从灵能者周围 3d10 米内的石头和木头上〔流〕下。如果这个区域内有任何人的图片或雕像，他们〔都〕会流出血泪。
48-50 地动山摇：地面突然震动，在灵能者 5d10 米范围内〔的〕所有人（包括灵能者自己）必须进行一次普通难度〔的〕（+10）敏捷检定，否则就会被击倒。
51-53 灵能电场：灵能者 5D10 米内的空气中充斥着静电，使得周围所有毛发树立起来，并且使得无保护电气〔设〕施短路。灵能者周身照耀着骇人的光芒。
54-56 亚空间幽灵：鬼魂们充斥在灵能者 3D10m 内，他们〔四〕处飞舞，痛苦嚎叫。在这个范围内的所有人（除了〔灵〕能者本人）必须进行抵抗恐惧（1）检定。
57-59 向上坠落：灵能者 2D10 米内的所有东西（包括灵能〔者〕自己）都因为短暂的重力消失而上升 1D10 米。在〔1 至〕2 秒之后，所有东西都坠落回地面。
60-62 女妖嚎叫：一道刺耳的恸哭响彻整个区域，震碎所〔有〕玻璃，并迫使每个能听到这声嚎叫的凡人（包括灵〔能〕者自己）进行一次挑战（+0）的坚韧检定，否则将陷入 1D10 轮的耳聋状态。
63-65 狂怒冲击：灵能者被看不见的恐怖所袭击。他被打〔倒〕在地上，并受到 1D5 点伤害（坚韧可以保护自己免〔受〕伤害，但盔甲不行，除非受到了辟邪护佑）。灵能〔者〕必须进行一次检定以抵抗恐惧（2）。
66-68 亚空间阴影：在转瞬之间，世界的面貌发生了变化，所有在灵能者 1D100 米内的人，对亚空间阴影有了〔一〕个幸运而又短暂的一瞥。所有该范围内的人（包括〔灵〕能者）必须进行一次艰难难度的（-10）意志检定，〔否〕则将获得 1D5 错乱点。
69-71 机魂震怒：机魂拒绝被灵能者这种极度不自然的存〔在〕使用。在灵能者 5D10 米内的所有未受护佑的技术设〔备〕在一瞬间故障，在此区域内的所有远程武器卡壳〔（见〕第九章：进行游戏）。所有使用赛博植入物的人必〔须〕进行一次普通难度的（+10）坚韧检定，否则将受到〔1D5〕点伤害。
72-74 亚空间疯狂：一道强烈的腐化的不谐波浪使得灵能〔者〕2D10 米范围内的所有生物（除了灵能者）陷入狂暴〔状〕态 1 轮。他们必须通过一个艰难难度的（-10）意志〔检〕定，否则将获得 1D5 点腐化点。
75+ 亚空间事故：亚空间在能量的漩涡中被打开。在表 6〔-3：〕亚空间事故（第 161 页）上进行掷骰以得到相应的〔结〕果。
"""

_PERILS = """
01-05 胡言乱语：当不受控制的亚空间能量〔在〕他毫无保护的〔大〕脑中汹涌之时，灵能者痛苦地尖叫着。他必须进行〔一〕次挑战难度的（+0）意志检定，否则将获得〔1D5+1〕〔点疯〕狂点，并且被眩晕 1D5 轮。
06-09 亚空间灼烧：一股来自亚空间的强悍能量猛烈地冲〔击〕着灵能者的精神，让他感到天旋地转。他承受 1D5〔点〕伤害并且眩晕 1D5 轮。
10-13 灵能震荡：伴随着一道能量裂隙，灵能者被击晕〔1D5〕轮。每一个在灵能者 3D10 米范围内的人必须进行一〔次〕普通难度的（+10）意志检定，否则将被眩晕 1 轮。
14-18 灵能爆炸：一股爆炸性的力量将灵能者抛到 1D10 米〔高〕的空中，然后坠落到地面上（见第 261 页坠落伤害〔规〕则）。
19-24 灵魂之灼：亚空间能量奔流过灵能者的身躯，灼烧〔他〕的灵魂。灵能者在 1 小时内不能使用任何力量，并获得 5 点腐化点。
25-30 思维闭锁：一股力量将灵能者的思维关在一个虚无〔的〕监狱之中。灵能者将陷入高度紧张并倒在地上。此〔后〕的每一轮，他都必须花费一个完整动作进行意志检〔定〕。一旦成功，他的思维将会得到解放，并且重新掌管〔身〕体。
31-38 时光紊乱：时间在灵能者周围扭曲。他瞬间消失在〔现〕实世界中，并将在 1d10 轮后（或者是 1 分钟叙事时〔间〕）重新出现。灵能者将获得 1D5 错乱点和 1D5 点永久〔坚〕韧损伤。
39-46 灵能反射：灵能者的能力又反射回他的身上。这次〔反〕射具有正常的效果，但释放目标是灵能者自己。如〔果〕这次灵能是具有增益效果的，那么它将反而造〔成〕1D10+5 点能量伤害，且这次增益效果取消。这次伤〔害〕无法被盔甲所豁免，除非它收到加护。
47-55 亚空间低语：恶魔的话语充斥在灵能者周围 4D10 米〔的〕空间里，低语着令人胆寒的秘密和令人震惊的真相。该地区内的每一个人（包括灵能者自身）都必须进〔行〕一次困难难度的（-20）意志检定，否则将获得〔1D10〕点腐化点。
56-58 灵魂互换：灵能者的思维被剥离出他的身体，并被〔送〕进另一个附近的生物或者人之中。灵能者和一个在范围内 50 米的随机人或者生物（注意，该生物不可〔以〕是恶魔，不可接触者或者其他“无魂者”）将交换意〔识〕1D10 轮。受到此效果影响的可能是盟友，也有可能〔是〕敌人。在此次交换中，每个人都保留了武器技能，〔弹〕道技能，智力，感知，意志和社交，但其他的所有〔属〕性将与新的身体保持一致。如果任何一方有人被杀，那么该次效果将立刻结束。经历该效果的两个人将〔因〕此经历一同获得 1D5 疯狂点。如果在范围内没有任〔何〕的生物，那么灵能者必须进行一次意志检定，否则〔因〕为他的思维在亚空间内徘徊，导致他在 1D5 轮内陷〔入〕紧张之中。在经历本次效果之后，灵能者获得 2D10〔错〕乱点。
59-67 黑暗召唤：一个亚空间掠食者（见第十四章：对手〔与〕外星人）在灵能者的 3d10 米范围内撕入现实空间，〔持〕续存在 1d10 回合或直到它被杀死。它憎恨施法者，将其攻击指向不知不觉中召唤了它的傻瓜。
68-72 撕破面纱：空气中回荡着恶魔肆意大笑的景象，千〔变〕万化却又充满腐化之景的亚空间真容变得清晰可见。在灵能者 1D100 米内的所有有知觉生物（包括灵能〔者〕）必须进行一次检定以对抗恐惧（3）〔亚空间冲击〕。此效果持续〔1D5〕轮。
73-78 血雨：灵能风暴如狂风呼啸般爆发，一阵血雨覆盖〔灵〕能者 5D10 米范围内的区域。任何在此区域的人必须〔通〕过一个挑战难度的（+0）力量检定，否则将被击倒〔在〕地。并且，由于呼啸的狂风和天空中的血雨，任何〔在〕这个区域内释放灵能的人，将自动触发亚空间事故〔检〕定。该风暴持续 1D5 轮。
79-82 灾变爆炸：灵能者的能力产生过载，在巨大的亚空〔间〕能量中产生电弧。灵能者的 1D10 米范围内所有人〔（包〕括灵能者）受到 1D10+5 点能量伤害，同时这名灵能〔者〕的所有衣物和装备都会爆炸，使他赤裸冒烟的倒在〔地〕上。在此效果之后，灵能者将在 1D5 小时内不能使〔用〕任何能力。
83-86 群体附身：恶魔们蹂躏着 1d100 米内所有生物的思〔维〕。该区域内的每个角色都必须像受到傀儡大师能力的〔攻〕击一样进行抵抗（见第 166 页；攻击者的智力、社〔交〕和意志都等于 60）。这种附身如果成功，将持〔续〕2d10 回合。
87-90 现实震荡：现实试图压垮灵能者，在灵能者 3D10 米范围内的区域被粉碎。所有实体物品交替腐烂、燃〔烧〕和冻结，区域内的所有人和所有物品受到 2D10 点撕〔裂〕伤害。受加护的对象和不可接触者遭受〔一〕半伤害。
91-99 迷失亚空间：灵能者必须马上进行一次极难难度〔的〕（-30）意志检定。如果他失败了，他会立马被一名〔恶〕魔出于未知的目的拖入亚空间之中。在 1D10 周后，灵能者将出现在一个有人居住的世界上，此时他拥〔有〕着他着魔时曾经历的模糊而又恐怖的记忆。他获〔得〕4D10 腐化点，并承担他被附体时做出的行动所带来〔的任〕何其他可能后果，包括一次潜在的审判庭访问。从〔现〕在起，由于他的身体成为了亵渎力量的管道，他的〔所〕有亚空间事故结果检定+10。
00 湮灭：灵能者会立即且无法改变地被消灭。他要么〔被〕吸入亚空间之中，没有人再看到过他，又或者是被〔地〕狱之火所吞噬。在 50%的几率下，一只恶魔实体将会〔出〕现在灵能者的位置。
"""
