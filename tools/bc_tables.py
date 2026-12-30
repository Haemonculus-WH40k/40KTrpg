"""Rebuild BC tables from the supplied v1.0 PDF, combat workbook and book anchors."""
from pathlib import Path
import json, re
import fitz
import openpyxl

root = Path(__file__).resolve().parents[1]
src = root.parent / '黑色远征'
doc = fitz.open(next(src.rglob('黑色远征v1*.pdf')))
workbook = openpyxl.load_workbook(next(src.rglob('战斗.xlsx')), data_only=True)
mapping = json.loads((root.parent/'tmp/bcbooks/map.json').read_text(encoding='utf-8-sig'))
tables = []

def norm(s):
    return re.sub(r'\s+', '', s).replace('–','-').replace('—','-').lower()

def target(p, term):
    term = {'知性肿瘤':'智能囊肿','混沌缠绕':'混沌萦绕'}.get(term,term)
    near = sorted(mapping, key=lambda row: abs(row[0]-p))
    return next((u for page,t,u in near if norm(term) in norm(t) and abs(page-p)<24),near[0][2])

def add(key,name,p,no,rows,note='',section='',**more):
    assert len(rows)>1 and all(len(r)==len(rows[0]) for r in rows),name
    t=dict(key=key,id=key,title=name,url=target(p,'表格'+no+'：' if no else name),
           source='黑色远征 · 中文核心 v1.0',chapter=f'中文核心第 {p-11} 页',number=('表 '+no if no else '核心规则'),
           rows=[[str(c).strip() for c in r] for r in rows],note=note)
    if section: t['section']=section
    t.update(more)
    tables.append(t)
    return t

def parts(n):
    return [r.strip() for r in doc[n-1].get_text().splitlines() if r.strip() and not r.startswith(('第六章：','第五章：','第七章：','第八章：','第九章：'))][:-2]

def join(ls):
    s = ''.join(ls)
    s = re.sub(r'(P\d{2,3})\1',r'\1',s)
    return re.sub(r'(?<=[^\x00-\x7f]) +| +(?=[^\x00-\x7f])','',s).replace('参见参见','参见')

def dice(p,stop=None):
    result=[]
    for line in parts(p):
        if line==stop:break
        m=re.match(r'^(\d+(?:[-–]\d+|\+)?)(?:\s+(.*))?$',line.replace('20 或更低','01-20'))
        if m:result.append([m[1].replace('–','-'),[m[2] or '']])
        elif result:result[-1][1].append(line)
    return [[n,join(body)] for n,body in result]

add('location','命中部位',406,'7-3',[['部位点数','命中部位'],['01-10','头部'],['11-20','右臂'],['21-30','左臂'],['31-70','躯干'],['71-85','右腿'],['86-00','左腿']],'命中后对调 D100 十位与个位，00 算 100。中文译表的左右腿顺序依英文核心第 241 页校正。')
add('multiple','连续命中',403,'7-2', [['第一击','第二击','第三击','第四击','第五击','剩余命中'],['头部','头部','手臂','身体','手臂','身体'],['手臂','手臂','身体','头部','身体','手臂'],['身体','身体','手臂','头部','手臂','身体'],['腿部','腿部','身体','手臂','头部','身体']],'同一目标按首击部位查后续命中。第六击起重复末列。')
actions = [list(row) for row in workbook.worksheets[0].values]
actions[1][-1]='下次攻击命中 +10（部分）或 +20（完整）。指定部位请用精准射击。'
actions[5][-1]='至少移动 4 米，末 4 米走直线。一次近战标准攻击共 +20，徒手可改为擒抱。'
actions[12][-1]='BS −10，每个成功度命中一次，上限为射速。通常 94–00 卡壳。'
actions[14][1:]=['部分','专注，近战，远程','本次攻击 WS 或 BS −10。下回合开始前格挡和闪避 +10。']
actions[17][-1]='WS −10，每成功度命中一次，最多 WS 加值次。不能使用不平衡或笨重武器。'
actions[28][-1]='对杀伤区实施压制。射击检定 −20，按射击方式处理压制检定。'
add('actions','战斗动作',396,'7-1',actions,'依据英文核心第 235–240 页与官方勘误 v1.0。部分动作即半动作，完整动作即全动作。')
add('modifiers','战斗难度与修正',409,'7-5',[['修正','常见情境'],['+30','突袭或未察觉、零距离、全力攻击'],['+20','近战三对一、攻击眩晕者、冲锋'],['+10','近战二对一、近战攻击倒地者、高地、近距离、标准攻击'],['+0','半自动、迅捷攻击'],['−10','疲劳、泥泞或大雨、远距离、射击倒地者、全自动、闪电攻击'],['−20','射入近战、黑暗中的近战、精准射击、倒地闪避、徒手对持械、射击雾中目标、未受训练'],['−30','黑暗中的远程攻击、深雪中攻击或闪避、重武器未支撑、超远距离、射击完全隐蔽目标']],'同一条件只计一次。标准攻击按动作正文取 +10。一般总修正介于 −60 与 +60。')
add('cover','掩体示例',413,'7-4',[['掩体','护甲点'],['钢化玻璃、发电管道、薄金属',4],['防弹板、储物箱、沙袋、冰',8],['沉思者库、停滞仓',12],['岩凝土、舱门、厚铁、石头',16],['塑钢复合材料、舱壁、塑钢',32]],'只有受遮部位获得掩护。伤害超过掩体护甲点时，对应掩体护甲降低 1。')
add('move','结构时间移动',61,'1-4',[['敏捷加值','半动作','全动作','冲锋','奔跑']]+[[n]+[max(n,0.5)*v if n else z for v,z in zip([1,2,3,6],['½',1,2,3])] for n in range(11)],'每轮米数，另计体型、负重和地形。')
add('size','体型修正',236,'4-8',[['体型','命中','潜行','基础移动']]+[[f'{i+4} · {s}',f'{i*10:+}',f'{-i*10:+}','AB'+(f'{i:+}' if i else '')] for i,s in enumerate('微小 超小 小型 中型 大型 超大 巨大 极大 超凡 泰坦'.split(),-3)],'先调整移动，再应用其他特质或天赋。体型修正不会把基础移动降至 1 以下。')
add('test','检定难度',59,'1-3',[['难度','修正']]+[[s,f'{60-10*i:+}'] for i,s in enumerate('平凡 基本 简单 容易 常规 普通 挑战 困难 艰难 艰巨 巨难 惩罚 恶劣'.split())])
add('fear','恐惧检定难度',470,'8-3',[['等级','名称','通常','异端'],[1,'不安','+0','+10'],[2,'惊恐','−10','+0'],[3,'惊骇','−20','−10'],[4,'恐怖','−30','−20']],'战斗中失败查震惊。异端超过四个失败度，遭遇后再检定 WP（+0），失败查精神错乱。')
add('shock','震惊',472,'8-4',[['修正后点数','效果']]+dice(472),'D100 + 每个失败度 10。允许脱离恐惧时，下回合开始以 WP（+0）尝试。')
for i,g in enumerate('奸奇 纳垢 色孽 恐虐'.split()):
    add('disorder-'+str(i),g+'追随者的精神错乱',473+i,'8-'+str(5+i),[['D100','效果']]+dice(473+i),'无分由 GM 决定使用哪一张表。','检定')
add('zero','属性归零',434,'7-6',[['属性','影响'],['WS / BS','不能进行该属性相关检定。'],['力量','失去意识。'],['坚韧','死亡。'],['敏捷','瘫痪，无助，无法行动。'],['智力','无梦昏迷，无助。'],['感知','丧失感官，除坚韧外所有检定 −30。'],['意志','陷入噩梦般的睡眠。'],['交际','陷入紧张，无法说话或进行交际相关检定。']])
add('field','力场工艺与过载',296,'5-12',[['工艺','过载点数'],['劣质','01–15'],['普通','01–10'],['精良','01–05'],['最佳','01']])
hall = dice(247)
hall[-1][0]='10'
add('hallucinogen','致幻效果',247,'5-1',[['D10','效果']]+hall)
add('haywire','缠绕场与科技干扰',248,'5-2',[['D100','效果']]+dice(248,'不精准'),'每轮减弱一级，额外干扰取更强效果。')
add('horde','集群规模示例',579,'11-1',[['规模','等效描述','体型','命中'],[30,'暴徒','巨大','+30'],[60,'密集方阵','极大','+40'],[90,'大规模攻击','超凡','+50'],[120,'敌潮','泰坦','+60']],'规模代替承伤，护甲按单一数值。表中为示例，实际体型由 GM 决定。')
for k,(code,book) in enumerate(zip('EXIR',workbook.worksheets[1:])):
    values = list(book.values)
    for i,(token,limb) in enumerate(zip(['arm','body','head','leg'],['手臂','躯干','头部','腿部'])):
        j=4*k+i
        rows=[['累计致命伤','效果']]+[[r[i*3],r[i*3+1]] for r in values[2:] if r[i*3] is not None]
        assert len(rows)==11
        note='累计致命伤查表。狂热憎恨按 D5 查效果，不计入累计值。'
        if j==9:
            rows[5][1]=rows[5][1].split('目标必须')[0]+'目标眩晕 2 轮，并须通过普通（+10）坚韧检定，否则再承受 1d5 级疲劳。'
            note+=' 第 5 项按英文核心第 252 页与勘误 v1.0 第 3 页校正。'
        add('critical',book.title+' · '+limb,418+j,'7-'+str(7+j),rows,note,id=f'crit-{code}-{token}',damage=book.title[:2],limb=limb)

for key,name,no,pages,note in [('phenomena','灵能现象','6-2',[354,355],'修正后达到 75，改投亚空间事故。'),('perils','亚空间事故','6-3',[351,352,353],'另投一次 D100。00 即湮灭，不能以恶名求生。')]:
    rows=[['D100','现象','规则效果']]
    for p in pages:
        for n,txt in dice(p):
            s=re.split('[：:]',txt,1)
            rows.append([n,*s] if len(s)==2 else [n,txt[:10],txt])
    add(key,name,pages[0],no,rows,note)
add('strength','灵能强度',345,'6-1',[['类别','束缚','自由','引导'],['束缚者','PR 减半向上取整，无现象','重骰号触发现象','最多 +3 PR，必投现象 +10'],['未束缚者','PR 减半向上取整，无现象','重骰号触发现象 +10','最多 +5 PR，必投现象，每 +1 PR 修正 +5'],['恶魔','不可用','重骰号触发现象 +10','最多 +4 PR，必投现象，每 +1 PR 修正 +10']],'重骰号指十位与个位相同。恶魔免受一般现象对本人的影响，周围生物与亚空间事故照常。维持两项以上时，每项有效 PR 减维持总数，第一项以外每项使现象 +10（英文核心第 209 页）。','灵能')

# Bookmarks are in reading order. Keep the activation block and an anchor
# rather than clipping a mid-sentence power description.
powerrows=[['学派','灵能','施展与维持','聚焦与范围']]
plinks=[]
schools={358:'无分',362:'纳垢',365:'色孽',367:'奸奇',371:'至尊',374:'传心',378:'念动',381:'预言'}
school=''
for level,title,p in doc.get_toc():
    if not 358<=p<=383:continue
    if level==3 and p in schools:school=schools[p]
    if level!=4:continue
    cn=re.split('[a-zA-Z]',title,1)[0].replace('[堕落]','').strip()
    text=norm(join(parts(p)+parts(p+1)))
    j=text.find(norm(cn))
    if j<0:raise ValueError((p,cn))
    meta=text[j:].split('描述：')[0].replace('持续：','维持：')
    def field(key):
        a=re.search(key+r'[:：](.*?)(?=(?:灵能聚焦|范围|维持|子类型|动作|描述|射程|专注)[:：]|$)',meta)
        return a[1] if a else ''
    a,f,r,u=map(field,['动作','灵能聚焦','范围','维持'])
    label='、'.join(t for t in [a,('维持 '+u if u and u not in ('否','无') else '')] if t)
    descr=' · '.join(t for t in [f,r.replace('x','×')] if t)
    if not all((school,a,f,r,u)) or len(descr)>65: print('Check power',p,cn,school,label[:45],descr[:60])
    powerrows.append([school,cn,label,descr])
    plinks.append(target(p,cn))
# Tome of Fate pp. 45–73. The three reactions are granted by powers,
# not independently purchased powers. Follow the anchors of this build.
outline=json.loads((root.parent/'tmp/bcbooks/outline.json').read_text('utf8'))
fate=fitz.open(next(src.glob('*Fate*.pdf')))
fateText='\n'.join(fate[i].get_text() for i in range(42,77))
blocks=re.findall(r'^Action: (.+?)\nFocus Power: ([\s\S]*?)^Sustained: ([^\n]*)',fateText,re.M)
assert len(blocks)==52
reactions={'蠕虫侵扰':'虫群护卫','魅力凝视':'蛇之守护','亚空间火焰之鞭':'亚空间火焰护罩'}
tome={'Unaligned':'无分','Nurgle':'纳垢','Slaanesh':'色孽','Tzeentch':'奸奇','Exalted':'至尊','Biomancy':'生体','Pyromancy':'火焰'}
actionsEN={'Half Action':'部分动作','Full Action':'完整动作','Free Action':'自由动作','Reaction':'反应','Free Action (Special)':'自由动作（特殊）','Free':'自由动作','Full Action or Half Action, see below':'完整动作或部分动作','No':''}
idx=0
for source,_,url,title,sub in outline:
    school=next((v for k,v in tome.items() if k+' Powers' in title),None)
    if '命运之书' not in source or not school:continue
    html=(root/'blackcrusade/content'/url).read_text('utf8')
    for name,link in sub:
        cn=re.split(r'[Æa-zA-Z\[]',name)[0].strip()
        if cn in reactions:
            powerrows.append([school,cn,'反应 · 由'+reactions[cn]+'授予','意志（+0）· 触发攻击者'])
        else:
            body=html.split('id="'+link.split('#')[1]+'">')[1].split('<h2')[0]
            fields=dict(re.findall(r'<p><b>([^<：]+)：</b>([^<]*)',body))
            action,raw,sustain=blocks[idx]
            idx+=1
            test,_,distance=raw.partition('Range: ')
            check=fields.get('灵能聚焦',fields.get('专注力检测',''))
            assert re.findall(r'\d+',check)==re.findall(r'\d+',test),cn
            assert re.findall(r'\d+',fields.get('范围',''))==re.findall(r'\d+',distance),cn
            d=re.search(r'\((.*?)\)',test)
            focus=('对抗' if 'Opposed' in test else '')+('堕落' if 'Corruption' in test else '意志')+'（'+d[1]+'）' if d else '特殊，见条文'
            reach=re.sub(r'\s+','',fields.get('范围','')).replace('乘以','×').replace('x','×').replace('精神评级','灵能等级').replace('灵能评级','灵能等级')
            label=actionsEN[action]+('、维持 '+actionsEN[sustain.strip()] if sustain.strip()!='No' else '')
            powerrows.append([school,cn,label,focus+(' · '+reach if reach else '')])
        plinks.append(link)
assert idx==52 and len(plinks)==109
add('psyindex','灵能与附带反应速查',358,'',powerrows,'含核心 54 项、《命运之书》52 项与 3 个附带反应。点名称查看完整效果和前提。','灵能',id='powers',source='黑色远征 · 核心与命运之书',chapter='灵能',rowLinks=plinks,url=target(356,'灵能力量'),aliases='灵能 灵能速查 psychic powers')
add('infamy','恶名能力与堕落',509,'9-9',[['堕落点','支出 1 点可用能力'],['0-20','清空疲劳、治愈 1d5 承伤并清致命伤值，或掷前检定 +10。'],['21-60','治疗提高至 1d5+1。可重掷一次失败的属性检定并接受新结果，或为成功检定加 1 成功度。'],['61-100','治疗提高至 1d10。先攻骰取 10，或立即解除眩晕。']],'高阶保留低阶能力。治疗不消除已经产生的致命伤效果。每次游戏可用点数等于恶名加值。','混沌')
add('patron','阵营与恶名能力',509,'9-10',[['神祇','特权','限制'],['恐虐','二阶起，掷前令 WS 或 BS 以 1 成功度通过','治疗 −2，最低 1'],['纳垢','治疗按最大值','不能重掷失败的属性检定'],['色孽','二阶起，忽略一次致命命中效果，永久失去肢体、死亡和眩晕除外','不能解除眩晕'],['奸奇','一阶可加 1 成功度，二阶可加 1d5 成功度','不能用恶名为属性检定加 10']],'均需支出恶名点。','混沌')
groups=[['普遍',70],['充裕',50],['丰富',30],['普及',20],['一般',10],['匮乏',0],['稀有',-10],['非常稀有',-20],['极度稀有',-30],['几乎唯一',-50],['唯一',-70]]
qty=[['1',10],['2–4',0],['5–10',-10],['11–100',-20],['101–1000',-40],['1001+',-60]]
quality=[['劣质',10],['普通',0],['精良',-10],['最佳',-20]]
add('acquisition','获取物品与服务',511,'9-11',[['因素','条件','修正']]+[[n,s,f'{m:+}'] for n,v in zip(['稀有度','数量','工艺'],[groups,qty,quality]) for s,m in v],'勘误 v1.0 将基本因素改为三项。帝国世界另有 −10。失败后须等情形改变才能重试。','混沌',aliases='装备 获取 物资 acquisition')
for p,key,g,no in [(484,'gifts','','9-1'),(499,'slaanesh','色孽','9-5'),(501,'nurgle','纳垢','9-6'),(503,'khorne','恐虐','9-7'),(504,'tzeentch','奸奇','9-8')]:
    lines=parts(p)
    rows=[[n,lines[i+1]] for i,n in enumerate(lines) if re.fullmatch(r'\d+(?:-\d+)?',n)]
    note='已献身者可先做恶名检定（+0），成功后投本表。重复印记须重掷。' if g else '无分投两次择一，普通赠礼可按恶名加值上下调整。因失败越过阈值时只投一次，不能调整或改投神祇赐福。'
    add(key,g+'赐福' if g else '诸神的赠礼',p,no,[['D100','赐福' if g else '赠礼']]+rows,note,'混沌',rowLinks=[target(p,n) for _,n in rows],aliases='神赐 赐福 突变 堕落 腐化')
for i,(g,p) in enumerate(zip(['无分','恐虐','纳垢','色孽','奸奇'],[327,328,330,331,333])):
    lines=parts(p)
    rows=[[n,lines[k+1]] for k,n in enumerate(lines) if re.fullmatch(r'\d+(-\d+|\+)',n)]
    add('daemon-'+str(i),g+'恶魔武器属性',p,'5-19',[['修正后点数','属性']]+rows,'点击属性名回查对应条文。','混沌',rowLinks=[target(p,n) for _,n in rows])
npc=[n for n in json.loads((root.parent/'tmp/bcbooks/npc.json').read_text('utf8')) if not n['gm']]
rows=[['等级','敌手','战斗属性','承伤、防护与移动']]
for n in npc:
    name,rank=n['name'].rstrip('）').rsplit('（',1)
    attr='　'.join(f'{k} {v}' for k,v in n['stats'].items() if v!='--')
    defence='承伤 {}　TB {}　护甲 {}　移动 {}'.format(n['wounds'],n['tb'],n['armor'],n['move'])
    rows.append([rank,name,attr,defence])
add('npc','核心敌手速查',577,'',rows,'点名称查看武器、特质和天赋。含剧透的模组角色仅收录于手册。',rowLinks=[n['url'] for n in npc],url=target(577,'敌手'),aliases='NPC 怪物 对手 敌人 恶魔')
assert len(tables)==len(set(t['id'] for t in tables))
out=root/'tables/blackcrusade.js'
out.write_text('// Generated by tools/bc_tables.py\n'+'globalThis.BC_TABLES = globalThis.tableLibrary = [\n'+',\n'.join(json.dumps(t,ensure_ascii=False,separators=(',',':')) for t in tables)+'\n];\n',encoding='utf8')
print('Tables',len(tables),'rows',sum(len(t['rows'])-1 for t in tables))
