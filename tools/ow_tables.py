"""Rebuild the Only War combat index from the same Word source as the CHM."""
import json
import re
from pathlib import Path
from docx import Document
from ow_books import FILES, layout, read, tablelinks, words, url

root = Path(__file__).resolve().parents[1]
doc = Document(root.parent / '唯有战争' / FILES[1][0])
t = [[[re.sub(r'\s+', ' ', c.text).strip() for c in row.cells] for row in table.rows] for table in doc.tables]
ps = [v.text.strip() for v in doc.paragraphs]
links = tablelinks()
assert len(links) == len(t) == 65
out = []

def add(key, title, rows, link, number='', page='', note='', **extra):
    if isinstance(link, int):
        link = links[link]
    item = dict(key=key, id=key, title=title, url=link, rows=rows,
                source='唯有战争 · 核心规则', number='表 '+number if number else '',
                chapter='英文核心第 '+str(page)+' 页' if page else '', note=note)
    item.update(extra)
    assert not any(i['id'] == item['id'] for i in out)
    assert all(len(r) == len(rows[0]) and all(isinstance(v, str) for v in r) for r in rows), key
    out.append(item)

add('location','命中部位',[['部位点数','命中部位'],*map(list,zip(*t[55][1:]))],55,'8-3',250,
    '命中后对调 D100 的十位与个位。例：攻击掷出 26，查 62，命中躯干。')
add('multiple','多次命中',t[59][1:],59,'8-2',246,'同一人形目标从第一击横向查。对载具请改查表 8-24。')
starts = [i for i in range(3767,3940) if ps[i+1].startswith('类型：')] + [3940]
actions = [['动作','耗时','子类型','结算']]
for i,j in zip(starts,starts[1:]):
    actions.append([ps[i].rstrip('：'),ps[i+1].split('：',1)[1],ps[i+2].split('：',1)[1],
                    '\n'.join(filter(None,ps[i+3:j]))])
assert len(actions)==32
add('actions','战斗动作',actions,'pages/b01_3141.html','8-1','243–249',
    '每回合一个全动作或两个不同的半动作。攻击、专注子类型各限一次。延迟的耗时按动作详述采用全动作，速览表与正文有出入。')
add('comrade','战友命令与受击',[
    ['时机','命令或状态','处理'],
    ['协同','保持队形','一般需相距不超过 5 米、彼此可达。角色移动时，战友花半动作跟随同样的移动，结束时仍须在队形内。分离时要独立移动。'],
    ['下令','可沟通','在角色回合以语言、手势或通讯下令，通常是自由动作，无需检定。战友立即花费自身动作，耗尽后不能继续执行。全体命令另按其规则处理。'],
    ['半动作','齐射 Ranged Volley','本回合角色所有射击技能检定 +5。战友无需独立攻击。'],
    ['半动作','近战协助 Close Quarters','选择一名正在交战的对手。即使人数不占优也能对该目标获得围攻收益。'],
    ['全动作','卧倒隐蔽 Take Cover!','须有可用掩体。接下来一轮对每次命中掷伤害，伤害不超过 3 + 掩体 AP 时战友不受伤。'],
    ['移动','分离或重聚','可移动（半或全）、撤离（全）、跑动（全）、起立或上骑（半）、战术推进（全）。分离后不能用半动作复制角色的移动。'],
    ['受击','成功且为对子','队形内攻击角色的成功骰为对子时，一击转给可被击中的战友。多次命中只转一次。角色可用自己的反应闪避或格挡。'],
    ['受击','区域与分离','爆炸和喷射覆盖战友时同样会命中。分离后敌人可直接指定战友。战友自己没有回避反应。'],
    ['受伤','健康 → 受伤 → 死亡','通常每次有效受击恶化一级。伤后 7 天复原，期间可作一次医疗 -10 检定，成功时按成功度缩短天数。回营可申请补员。'],
    ['多名战友','《帝皇之锤》勘误','每项专长命令每回合只能给一名战友。全体命令（Sweeping Orders）按各自限制执行。']
], 'errata.html#comrades',page='269–271',section='战友',supplement=True,aliases='战友 同伴 comrade')
# The card exports use different translations of some order names.
core,shield = read(1),read(2)
a,b = [[words(e).strip() for e in blocks] for blocks in (core,shield)]
core_pages = list(layout(1,core))
def target(i):
    return url(1,max(k for k in core_pages if k<=i)) + f'#a{i}'
orders = [['专长','命令或能力','类型','战斗效果']]
sources = []
for i in range(572,800):
    if not a[i].startswith('类型：'):
        continue
    start = max(k for k in core_pages if k<=i)
    effect=a[i+2].removeprefix('效果：') + (a[584] if i==581 else '')
    orders.append([a[start].split('（')[0],a[i-1].rstrip('：'),a[i][3:],effect])
    sources.append(target(i-1))
assert len(orders)==27
add('orders','专长命令与协助',orders,'pages/b01_0569.html',section='战友',rowLinks=sources,
    note='按角色已获得的能力查阅。可点命令名称打开原文。政委、风暴兵的专长能力不要求自带一名战友。')
orders = [['类别','战友指令','类型','效果']]
sources = []
for i in range(656,803):
    if i in (656,677,698,719,741):
        group=b[i].removesuffix('指令')
    if b[i].startswith('类型：'):
        orders.append([group,b[i-1].rstrip('：'),b[i][3:],b[i+3].removeprefix('效果：')+(b[735] if i==731 else '')])
        sources.append(f'pages/b02_0653.html#a{i-1}')
assert len(orders)==29
add('special-orders','扩展战友指令',orders,'pages/b02_0653.html',section='战友',rowLinks=sources,
    source='人类之盾 · 战友指令扩展',note='点击指令名称查看具体前置条件。机仆的专属命令只对相应型号生效。')
drives = [['驾驶动作','耗时','子类型','结算']]
starts=[2551,2555,2559,2565,2570,2574,2578]
for i,j in zip(starts,starts[1:]):
    drives.append([a[i].split('.',1)[1],a[i+1][3:].rstrip('；'),a[i+2][3:].rstrip('；'),'\n'.join(a[i+3:j])])
add('vehicle-actions','载具驾驶与机动',drives,target(2549),section='载具')
add('modifiers','战斗难度与修正',t[56][1:],56,'8-5',254)
add('cover','掩体与护甲',t[57][1:],57,'8-4',253,'仅覆盖命中部位的掩体提供 AP。一次攻击的伤害超过掩体 AP 后，该处掩体 AP 降低 1。')
add('move','移动、冲锋与跑动',[['敏捷加值','半程（米）','全程','冲锋','跑动'],['0','0.5','1','2','3']]+[
    [str(i*k) for k in (1,1,2,3,6)] for i in range(1,16)],target(91),
    note='表中为常规体型的基础距离。异常体型、负重、伤势等影响另计。')
add('size','体型调整',t[11][1:],11)
add('test','检定难度',t[0][1:],0)
add('fear','恐惧检定难度',[['恐惧等级','描述','意志力检定'],['1','扰人','+0'],['2','吓人','-10'],['3','可怕','-20'],['4','骇怖','-30']], target(1770),'9-6',305,
    '战斗中失败再查震慑表。根据勘误，战斗内外失败度至少为 3 均额外获得 1d5 疯狂点。',supplement=True)
add('shock','恐惧失败与震慑',t[64][1:],64,'9-5',304)
add('zero','属性归零',[[x,y.replace('不能不能','不能')] for x,y in t[58][1:]],58,'8-6',257)
add('field','力场过载',t[29],29)
t[16][-1][0]='10'
add('hallucinogen','致幻效果',t[16][1:],16,sides=10)
add('haywire','电磁干扰',t[17],17,sides=10)
def vehicle(num, title, rows, url, page, **kw):
    add('vehicle',title,rows,url,'8-'+str(num),page,id='vehicle-'+str(num),section='载具',**kw)

vehicle(24,'载具命中部位',[
    ['部位点数','部位','处理'],['01–20','动力系统','履带、轮组、行走机构或其他推进装置。'],
    ['21–60','车体','命中车体。'],['61–80','武器','随机选取受击朝向的一件武器。该面无武器则命中车体。'],
    ['81–00','炮塔','取距离攻击者最近的炮塔，若有多件武器则随机选一件。无炮塔则命中车体。']
], 'errata.html#vehicle',275, sides=100, supplement=True,
    note='首击颠倒攻击骰的两位数字。按官方勘误，对同一载具的后续每一击独立掷 D100 查表，不套用人形多次命中表。')
vehicle(23,'载具地形修正',t[35],35,272)
for i, name in enumerate(['武器系统','动力系统','炮塔','车体']):
    vehicle(25+i,'载具致命伤 · '+name,t[47+i][1:],47+i,276+i)
vehicle(29,'失控方向',[['D5','方向'],['1–2','向左 45°'],['3','正前方'],['4–5','向右 45°']],'errata.html#vehicle',280,
        sides=5,supplement=True,note='轮式或履带载具在下轮按此方向移动战术速度 + 1d10 米。碰撞、翻覆等按具体情形处理。')
vehicle(30,'修理难度修正',t[51][1:],51,281)
vehicle(31,'维修耗时调整',[['预计耗时','每额外成功度缩短','每额外失败度延长']]+[
    [a,b,b] for a,b in zip(('≤ 4 小时','> 4 至 8 小时','> 8 至 16 小时','> 16 至 48 小时','> 2 至 7 天','> 1 至 2 周','> 2 至 4 周','> 4 周至 2 个月','> 2 至 4 个月'),
    ('10 分钟','20 分钟','30 分钟','1 小时','4 小时','12 小时','1 天','4 天','12 天'))],'errata.html#repairs',282,supplement=True)
for i,(damage,typ) in enumerate(zip('EXIR',['能量','爆炸','冲击','撕裂'])):
    for j,(part,limb) in enumerate(zip(['arm','body','head','leg'],['手臂','躯干','头部','腿部'])):
        rows = [[d,v] for loc,d,v in t[i+60][2:] if loc==limb]
        assert len(rows)==10, (typ,limb)
        add('critical',typ+'致命伤 · '+limb,[['累计致命伤','效果']]+rows,i+60,'8-'+str(7+i*4+j),258+2*i+j//2,
            id=f'crit-{damage}-{part}',damage=typ,limb=limb)
add('phenomena','灵能现象',t[53][1:],53,'7-2',227)
add('perils','亚空间危险',t[54][1:],54,'7-3',228)
add('strength','灵能强度与维持',t[52],52,'7-1',224,section='灵能')
sources = [target(i-1) for i in range(2769,3111) if a[i].startswith('消耗：')]
assert len(sources)==35
powers = [['学科','灵能','发动与维持','效果']]
for start,end in zip((3332,3406,3484,3559,3639),(3406,3484,3559,3639,3713)):
    names=[i for i in range(start,end) if re.fullmatch(r".+?[A-Z][A-Z' ]+：",ps[i])]
    assert len(names)==7,names
    for i,j in zip(names,names[1:]+[end]):
        desc=next(k for k in range(i+3,j) if ps[k].startswith('描述：'))
        fields='\n'.join(ps[i+3:desc]).replace('-10\n意志力','-10意志力')
        powers.append([ps[start].rstrip('：').replace('灵能',''),re.sub(r'(?=[A-Z])',' ',ps[i].strip('：'),count=1),
                       fields,'\n'.join(filter(None,ps[desc:j])).removeprefix('描述：')])
add('psyindex','灵能速查 · 五大学科',powers,'pages/b01_2762.html',rowLinks=sources,page='230–239',id='powers',section='灵能',
    note='在搜索框输入灵能中英文名称或学科定位条目，点灵能名称查看原文。这里仅供查阅，由主持人判定施法。')
def logistics(key,title,rows,i,note=''):
    add(key,title,rows,i,section='后勤',note=note)
logistics('rarity','后勤 · 稀有度与部署规模',t[12][1:13],12,'申请武器成功时含一个弹匣，单独申请弹药成功时取得两个弹匣。两者从第二个成功度起每度多领一个弹匣。')
# Printed English tables 6-2 and 6-3, pp. 163 and 165.
assert t[12][17][2]=='停火' and t[13][5][0]=='停火'
t[12][17][3]=t[13][5][1]='+30'
ceasefire='停火按英文核心第 163、165 页表 6-2、6-3 取 +30。中文稿两处记为 0，手册保留原表并附校注。'
logistics('front','后勤 · 战况与服役时间',[['因素','条件','修正']]+
    [[t[12][i][j],r[j],r[j+1]] for i,j in [(13,0),(13,2),(19,0)] for r in t[12][i+1:i+(7 if j else 6)]],12,ceasefire)
logistics('mission','任务需求装备修正',[['因素','条件','修正']]+[[t[13][1 if i<8 else 8][0],*t[13][i]] for i in range(2,13) if i!=8],13,ceasefire)
logistics('supply','任务装备检定结果',t[14][1:],14)
logistics('random-kit','任务随机装备',[['修正后点数','额外配发']]+t[15][1:],15)
(root/'tables/onlywar.js').write_text('// Generated by tools/ow_tables.py\n'
    'globalThis.OW_TABLES = globalThis.tableLibrary = [\n' + ',\n'.join(json.dumps(v,ensure_ascii=False,separators=(',',':')) for v in out)+'\n];\n',encoding='utf8')
print(len(out),'tables,',sum(len(v['rows'])-1 for v in out),'entries')
