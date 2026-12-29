/* Deathwatch • Chapter rules from Rites of Battle and Honour the Chapter.
   Page references use the printed folios. Parent links inherit abilities only. */
(function(scope){
  'use strict';
  const rites=p=>'Rites of Battle p.'+p;
  const honour=p=>'Honour the Chapter p.'+p;
  const chapters={}, solo={}, tactics={};
  const extra={
    templar:{solo:['noRespite'],tactics:['judgement','retribution']},
    storm:{solo:['tankCommander'],tactics:[]}
  };
  function chapter(id,name,en,source,s,t,note='',aliases=[]){
    chapters[id]={name,en,source,solo:s,tactics:t,note,aliases};
  }
  function ability(id,source,name,en,text,options={}){
    solo[id]={source,name,en,text,action:'自由',rank:1,duration:()=>0,...options};
  }
  function tactic(id,source,name,en,cost,action,defence,text,options={}){
    tactics[id]={key:id,source,name,en,cost,action,defence,text,span:'mission',...options};
  }
  const halfAtFour=r=>r>=4?'半动作':'全动作';

  chapter('fists','帝国之拳','Imperial Fists',rites(49),['siegeMaster'],['boltDrill','holdLine'],
    '攻城大师的静止条件采用 Living Errata v1.1。',['帝国铁拳','帝拳']);
  ability('siegeMaster',rites(49)+' · Living Errata v1.1 p.7','攻城大师','Siege Master',
    r=>'射击时目标掩体的护甲点数减半。自身保持静止时掩体护甲翻倍，期间不能移动或闪避。'+(r>=5?'向掩体中的敌人射击可重掷失败的命中检定。':''),{action:'单人模式 · 主动'});
  tactic('boltDrill',rites(49),'战术爆弹训练','Tactical Bolter Drill',2,'自由',false,
    r=>'本人及支援范围内队友使用爆弹手枪、爆弹枪、重型爆弹枪或风暴爆弹枪射击时，获得「爆弹训练」天赋（Bolter Drill）的效果。'+(r>=3?'使用这些武器时 BS +10。':''),{span:'combat',keepCombat:true});
  tactic('holdLine',rites(49),'无尽坚守','Hold at All Costs',3,'全动作',true,
    ()=>'指定一处直径至多 10 米的地形、工事或掩体。本人及支援范围内的队友在指定阵地内免疫恐惧。');

  ability('noRespite',honour(15),'没有喘息，没有宽恕','No Respite, No Forgiveness',
    r=>'敌人宣告以你为目标的远程攻击后、掷骰前，可用反应朝最近的敌人移动至少 1 米，至多 '+(r>=7?'2 倍':'')+'敏捷加值米。如此移动使该次攻击命中 −'+(r>=5?20:10)+'。即使有多个反应，每回合也只能这样移动一次。',
    {action:'回合开始 · 自由',rank:3,limit:'combat',duration:r=>r});
  tactic('judgement',honour(16),'西吉斯蒙德审判','Judgement of Sigismund',2,'全动作',false,
    r=>'指定一个可见敌人。支援范围内除发动者以外的队友对其伤害增加发动者的意志加值，直至目标死亡。'+(r>=3?'目标死亡时可立即以自由动作免费审判另一名敌人。':'目标死亡时结束此战术。'),{span:'instant',keepCombat:true});
  tactic('retribution',honour(16),'即刻报应','Immediate Retribution',1,'反应',true,
    r=>'支援范围内另一名队友被近战'+(r>=4?'或远程':'')+'攻击命中时，发动者立即冲锋移动并对攻击者作一次近战或远程标准攻击。支援范围内每名小队成员使本次伤害 +1。每次使用单独付费。',{span:'instant'});
  ability('tankCommander',honour(25),'坦克指挥官','Tank Commander',
    r=>'驾驶的载具遭攻击时可闪避，无视载具体型罚值。成功则此次攻击视为击中正面装甲。'+(r>=5?'载具所有武器获得自动稳定（Auto-Stabilised）。':'')+(r>=7?'本人使用车载武器时 BS +10。':''),{action:'被动 · 驾驶载具',rank:3});

  chapter('bloodRavens','血鸦','Blood Ravens',honour('31–32'),['foreknowledge'],['conclave','battleKnowledge'],'',['血鸦战团','血渡鸦']);
  ability('foreknowledge',honour(31),'预知','Foreknowledge',
    r=>'二选一。用'+(r>=7?'自由':'半')+'动作取消一名敌人本轮的一次反应。或在自身行动前用自由动作与一个敌人（可为集群）作智力对抗（+0），成功便预知其下一步，选择本回合对其所有检定或下个自身回合开始前对其闪避与格挡 +'+(r>=3?20:10)+'。',
    {action:'半动作 / 自由',actionAt:r=>r>=7?'自由':'半动作 / 自由',limit:'combat',duration:()=>1});
  tactic('conclave',honour(32),'精神协同','Psychic Conclave',2,'半动作',false,
    r=>'队内智库可以将范围为「自身」的灵能赋予支援范围内一名队友，仍由智库正常施放和维持。每个自身回合开始时选择保留、转交另一人或收回自用。多名智库可参与，同一人可获多项灵能。'+(r>=7?'赋予他人的灵能本轮不计入维持数量，不降低其他灵能的灵能等级。':''),{actionAt:r=>r>=4?'自由':'半动作'});
  tactic('battleKnowledge',honour(32),'战斗知识','Battle Knowledge',1,'自由',true,
    r=>'本人及支援范围内队友采取延迟动作后，实际行动时可用一个全动作。'+(r>=4?'与同样延迟的敌人以敏捷对抗（+0）决定谁先行动时，检定 +30。':''));

  chapter('redScorpions','红蝎','Red Scorpions',honour('39–40'),['taintSense'],['codexManoeuvres','corruptionResistance'],
    '若原体诅咒达 2 级，任队长时凝聚力贡献 −2，另有红蝎成员则仅 −1。达 3 级时，包含本人的小队能力消耗额外 1 点凝聚力，本人不能受益于其他战团的专属战术。',['赤蝎','红蝎子']);
  ability('taintSense',honour(39),'污点感应','Taint Sense',
    r=>'初见 NPC 时，GM 暗投察觉（+0）判断对方腐化点数是否'+(r>=4?'至少 10':'超过 20')+'，若超过 30 可酌情给 +10。遭盟友或非敌对 NPC 突袭时，察觉（+0）通过即可在首轮正常行动。'+(r>=7?'通过时另获得针对背叛者的突袭轮。':''));
  tactic('codexManoeuvres',honour(40),'圣典演习','Codex Manoeuvres',4,'全动作',false,
    ()=>'小队共享等同小队人数的重掷次数，在队长每个回合开始时补满。队长支援范围内可重掷 WS、BS、闪避或格挡，同一骰仅可重掷一次且须接受新值。',{actionAt:halfAtFour,costAt:r=>r>=6?3:4});
  tactic('corruptionResistance',honour(40),'抵抗腐败','Corruption Resistance',2,'半动作',true,
    r=>'本人及支援范围内队友抵抗获得腐化点数，以及对抗带有恶魔特质的生物时，检定 +'+(r>=4?20:10)+'。每次获得的腐化点数减 '+(r>=7?2:1)+'，红蝎成员改为减 '+(r>=7?3:2)+'。');

  chapter('errant','游侠战士','Marines Errant',honour('47–48'),['zeroTolerance'],['confinedCombat','protectFallen'],
    '若原体诅咒达 1 级，首次遭遇有恐惧等级的敌人须检定意志（+0）。失败则本遭遇获得狂暴天赋，必须力图消灭该敌人，不能发动或受益于小队能力。达 2 级时，若战术允许代队友承伤、承受命中或转交反应，能做则必须做。',['游侠星际战士']);
  ability('zeroTolerance',honour(47),'零容忍','Zero Tolerance',
    r=>'在太空战斗时，低重力、失重、气压等环境造成的所有检定罚值'+(r>=4?'全部忽略。':'减半。')+(r>=7?'这些环境也不再削减移动距离。':''));
  tactic('confinedCombat',honour(48),'封闭战斗','Confined Combat',2,'半动作',false,
    r=>'本人及支援范围内队友互不阻碍射线、互不造成命中罚值。移动时即使空间不足也可相互穿过或交换位置。'+(r>=4?'近战计算人数优势时，与攻击者相邻的队友即使够不到目标也计入。':'')+(r>=7?'狭窄地形不再降低移动距离。':''));
  tactic('protectFallen',honour(48),'保护倒地者','Protect the Fallen',1,'反应',true,
    r=>'倒地或已受致命伤的队友遇袭时，可用反应移动至多 '+(r>=5?4:2)+' 倍敏捷加值米。能抵达便代其承受攻击，不可闪避，可用同一反应格挡。若范围攻击同时波及两人，被护者获得相当于保护者躯干护甲的掩体。');

  chapter('flesh','撕肉者','Flesh Tearers',honour('55–56'),['tasteBlood'],['recklessAssault','feastFlesh'],
    '此处采用专属能力。若按 Rites of Battle p.63 的旧建卡方案，改用圣血天使能力，狂怒冲锋费用为 1，寻找掩体为 3。两套方案分开使用。',['血肉撕裂者','撕肉者战团']);
  ability('tasteBlood',honour(55),'鲜血之味','A Taste for Blood',
    r=>'向已受至少 1 点伤的敌人冲锋时，冲锋距离增加 '+(r>=7?7:5)+' 米，除正常冲锋加值外 WS 再 +10。'+(r>=4?'冲锋当回合的所有伤害掷骰 +2。':''));
  tactic('recklessAssault',honour('55–56'),'鲁莽突击','Reckless Assault',2,'自由',false,
    r=>'本人及支援范围内队友可选择鲁莽冲锋，失去该回合的反应。若冲锋攻击击杀敌人，可立即用自由动作再冲锋另一名范围内敌人，至多追加一次。'+(r>=4?'冲锋命中额外 +10。':'')+(r>=7?'冲锋中的第一次攻击额外造成 1d10 伤害。':''));
  tactic('feastFlesh',honour(56),'血肉盛宴','Feast of Flesh',2,'反应',true,
    r=>'近战受伤后可用反应，将刚刚受到的实际伤害（扣除护甲及 TB 后）'+(r>=5?'的两倍':'')+'加到'+(r>=7?'自己回合内所有攻击的伤害。':'下一次近战攻击的伤害，未命中即失效。')+'所受伤害照常结算。');

  chapter('crimson','绯红之拳','Crimson Fists',honour('63–64'),['orkSlayer'],['dedicatedTeam','lastStand'],
    '此处采用专属能力。若按 Rites of Battle p.67 的旧建卡方案，请改用帝国之拳能力。',['深红之拳','绯红之拳战团']);
  ability('orkSlayer',honour(63),'兽人杀手','Ork Slayer',
    r=>'近战或远程攻击兽人时，目标用于减伤的 TB 减半，向上取整。护甲仍正常生效。'+(r>=5?'对兽人的近战及远程攻击穿甲 +4。':''));
  tactic('dedicatedTeam',honour(64),'专职杀戮队','Dedicated Kill-team',2,'半动作',false,
    r=>'集中攻击同一异形时，支援范围内每次由持有「异形猎手」天赋的成员出手，累计加值增加 WS +10、伤害 +2（含本次的天赋加值）。无此天赋者享受当前累计值但不增加它。队长回合开始时清零。'+(r>=6?'全队保持在支援范围内时，可对选定种类的多个异形共享累计值。':''));
  tactic('lastStand',honour(64),'背水一战','Last Stand',1,'自由',true,
    r=>'每当一名队友在战斗中失去行动能力或阵亡，其余成员获得 '+(r>=7?5:r>=4?4:3)+' 点共享命运点。只有在该倒下队友的支援范围内才可使用这些点数，不可燃烧。');

  chapter('griffons','咆哮狮鹫','Howling Griffons',honour('71–72'),['tacticalAssessment'],['syncAssault','staggeredDefence'],'',['怒吼狮鹫','嚎叫狮鹫']);
  ability('tacticalAssessment',honour(71),'战术评估','Tactical Assessment',
    r=>'自身回合结束时，与一名本轮已行动的敌人互换先攻位置。本轮仍从你的原位置向下继续，双方都不能借此重复行动。'+(r>=5?'接下来一整轮，你对该敌人的所有检定 +10。':'')+(r>=7?'该敌人下一整轮的所有检定 −10。':''),{action:'回合结束 · 自由'});
  tactic('syncAssault',honour(72),'同步攻击','Synchronised Assault',2,'半动作',false,
    r=>'本人及支援范围内队友刚进入自己回合时可与另一队友交换先攻位置，由对方立即行动，自己等到对方原来的位置行动。无需延迟，每轮每人仍只能行动一次。'+(r>=4?'让出先攻并延后行动者，其回合内'+(r>=7?'全部检定':'首次检定')+' +10。':''));
  tactic('staggeredDefence',honour(72),'交错防御','Staggered Defence',3,'自由',true,
    r=>'成员须在彼此支援范围内，且至少看得见另一名队友。闪避远程攻击 +'+(r>=5?20:10)+'，格挡近战攻击时加上对该敌人的近战人数优势加值。');

  chapter('nova','新星战士','Novamarines',honour(80),['voidTales'],['weakSpot','reassessment'],
    '此处采用专属能力。若按 Rites of Battle p.56 的旧方案建卡，改用极限战士能力。若新星战士队长佩戴奥特拉玛桂冠，小队中的极限战士与新星战士在技能、天赋及小队能力方面互视为同团（Honour the Chapter p.81）。',['新星陆战队','Nova Marines']);
  ability('voidTales',honour(80),'虚空传说','Tales of the Void',
    r=>'每团次可用 '+r+' 次。作常识、学识或禁忌知识检定时，视为已习得所需技能及专长，若已习得则检定 +10。'+(r>=6?'通过上述任一知识检定时，额外获得 1 个成功度。':''),{limit:'session',uses:r=>r});
  tactic('weakSpot',honour(80),'弱点','Weak Spot',2,'半动作',false,
    r=>'本人及支援范围内队友的近战人数优势加值额外 +10，指定部位攻击的罚值'+(r>=4?'全部免除':'减少 10')+'，两项可同时生效。若指定部位攻击造成致命伤，其他因素结算后致命伤再 +'+(r>=7?3:2)+'。');
  tactic('reassessment',honour(80),'战术再评估','Tactical Reassessment',2,'半动作',true,
    r=>'本人及支援范围内队友在自己的回合结束、其他人行动前，可用反应按正常移动返回'+(r>=5?'回合起点 5 米内任一处':'回合起点')+'。仅能撤回主动移动，若原位不可达则沿原路尽量接近。');

  chapter('raptors','猛禽','Raptors',honour('86–87'),['marksmanHonour'],['cleanKill','swiftWithdrawal'],
    '若原体诅咒达 3 级，不能贡献凝聚力，仅享受一半的掩体护甲。',['猛禽战团']);
  ability('marksmanHonour',honour(86),'射手荣誉','Marksman’s Honour',
    r=>'远距离或极远距离单发射击时，距离罚值减少 10。'+(r>=4?'这种射击的 BS 检定 +20。':'')+(r>=6?'所有爆弹武器的基础射程增加 20 米，并据此重算近、远、极远距离。':''));
  tactic('cleanKill',honour(86),'干净击杀','Clean Kill',2,'半动作',false,
    r=>'本人及支援范围内队友在远距离、极远距离使用'+(r>=6?'单发、半自动或全自动':r>=4?'单发或半自动':'单发')+'射击时，可重掷 BS 检定。队友还可用全动作担任观测手，让一名射手对单个目标的单发射击免除全部 BS 检定罚值。观测不适用于连射。');
  tactic('swiftWithdrawal',honour('86–87'),'迅速撤退','Swift Withdrawal',3,'反应',true,
    r=>'小队遭突袭时，先结算敌方突袭攻击。'+(r>=5?'撤离前每人可作一个半动作，包括攻击。':'')+'随后结束战斗，全队撤离且不再受攻击。GM 决定撤退地点，仅在无法脱离或无处可去时禁止撤退。',{span:'instant'});

  chapter('sharks','噬人鲨','Carcharodons',honour('95–96'),['carnage'],['savageFinish','bleedDry'],
    '若原体诅咒达 3 级，不能担任队长，只能处于单人模式，也不能以任何方式贡献凝聚力。',['噬人鲨战团','Carcharadons','太空鲨鱼','Space Sharks','Carcharodons Astra']);
  ability('carnage',honour(95),'杀戮','Carnage',
    r=>'至自己下个回合结束，近战及零距离攻击的伤害增加未修正意志加值'+(r>=3?'的全值。':'的一半，向上取整。')+(r>=5?'可放弃上述加值，换成对集群的一次近战或零距离命中额外造成等于未修正意志加值的规模伤害，仅限一发命中。':'')+(r>=7?'效果期间可用多重攻击动作，对近战范围内每个敌人各攻击两次，享受杀戮的伤害加值。':''),{limit:'combat',duration:()=>2});
  tactic('savageFinish',honour(95),'野蛮终结','Savage Finish',3,'全动作',false,
    r=>'享受以多打少的近战命中加值时，该次伤害额外 +'+(r>=4?10:5)+'。',{actionAt:halfAtFour});
  tactic('bleedDry',honour('95–96'),'榨干他们','Bleed Them Dry',1,'自由',true,
    r=>'本人及支援范围内友军脱离近战时不会引发借机攻击。'+(r>=4?'维持期间敏捷 +20，同时影响移动速度及敏捷相关检定。':''));

  chapter('codex','圣典战团','Codex Chapter',honour('99–102'),['eyesFate'],[],
    '选择圣典建卡时，额外获得「命运之眼」。小队战术依宣誓开放。若圣典原体诅咒达 3 级且本人未任队长，小队凝聚力 −2（Honour the Chapter p.101）。',['圣典战士','圣典战团成员','Codex Battle-Brother','Codex Space Marine']);
  ability('eyesFate',honour(102),'命运之眼','The Eyes of Fate',
    r=>'每战斗一次，花费一点命运点时可掷 1d10，结果为 '+(10-Math.floor(r/2))+' 或更高则立即返还该点。',{action:'被动 · 花费命运点时',limit:'combat'});

  // The generator keeps these as distinct Chapters. A shared ability list
  // does not on its own make two Chapters eligible to share tactics.
  function successor(id,name,en,parent,source,note='',aliases=[]){
    chapters[id]={name,en,parent,source,note,aliases};
  }
  successor('whiteConsuls','白色执政官','White Consuls','ultra',rites(56),'另有常识（帝国卫队）。',['白色执政者','白执政官']);
  successor('blackConsuls','黑色执政官','Black Consuls','ultra',rites(57),'另有「屹立至最后一人」天赋（Last Man Standing）。',['黑色执政者','黑执政官']);
  successor('mortifactors','死亡铸造者','Mortifactors','ultra',rites(58),'另有盲斗与冥想。与极限战士及其初代子团成员交涉时，交际 −10。',['死亡铸造者战团','死亡缔造者']);
  successor('genesis','创世战团','Genesis Chapter','ultra',rites(58),'另有同侪（极限战士）。',['创世','创世纪战团']);
  successor('consecrators','奉献者','Consecrators','dark',rites(60),'配发装备中可有一件大师级遗物。按角色卡上的实际品质结算。',['奉献者战团']);
  successor('redemption','救赎天使','Angels of Redemption','dark',rites(60),'追踪检定 +10。与星际战士以外的帝国机构交涉时，交际 −10。');
  successor('absolution','赦罪天使','Angels of Absolution','dark',rites(61),'以意志检定替代暗黑天使的原体诅咒。每达一个疯狂阈值检定一次，失败则按失败差值增加腐化点数。',['赦免天使']);
  successor('lamenters','恸哭者','Lamenters','blood',rites(63),'达到原体诅咒阈值时检定意志（+0）。通过则暂免，下个阈值再检定。一旦失败，之前豁免的效果同时生效。',['痛哭者']);
  successor('drinkers','饮血者','Blood Drinkers','blood',rites(64),'任务前检定意志（+0）。通过则本任务 WS +10。失败则在喝下至少一品脱鲜血前，意志、交际检定 −10。若圣血天使及其子团以外的战斗兄弟目睹饮血，凝聚力立即 −5。');
  successor('bloodKnights','血骑士','Knights of Blood','blood',rites(65),'可选黑盾进阶专长，见 Rites of Battle p.100。',['鲜血骑士']);
  successor('hammers','多恩之锤','Hammers of Dorn','fists',rites(68),'另有对手（极限战士）和仇恨（怀言者）。');
  successor('subjugators','征服者','Subjugators','templar',rites(68),'其余规则沿用帝国之拳，单人及小队模式能力专门改用黑色圣堂。',['征服者战团']);

  successor('encarmine','猩红天使','Angels Encarmine','blood',honour(103),'每场次须至少触发一次战团风范「红渴」，否则暂失自动凝血（Autosanguine），直至再次触发红渴。');
  successor('sanguine','血色天使','Angels Sanguine','blood',honour(104),'仅在友方不可能看见时，可对死敌摘盔或掀开兜帽露出真容，引发恐惧（2）。');
  successor('vermillion','朱红天使','Angels Vermillion','blood',honour(105),'圣典规则只替换往事表。单人及小队能力依旧沿用圣血天使。',['Angels Vermilion']);
  successor('vengeance','复仇天使','Angels of Vengeance','dark',honour(106),'另有至死尽责（Duty Unto Death），以及对手（星际战士以外的帝国机构）。');
  successor('disciples','卡利班门徒','Disciples of Caliban','dark',honour(107),'涉及堕天使的打探检定 +10。若 GM 判定守望高层对其忠诚起疑，凝聚力 −1，直至疑虑消除。',['卡利班弟子']);
  successor('guardians','圣约守护者','Guardians of the Covenant','dark',honour(108),'首次任队长时凝聚力 −1，直到本人带队成功完成一次任务。',['契约守护者']);
  successor('doomEagles','末日之鹰','Doom Eagles','codex',honour(109),'另有从天而降（Death from Above）。',['末日雄鹰']);
  successor('fireAngels','火焰天使','Fire Angels','codex',honour(110),'虽有极限战士血统，建卡时使用圣典战团规则。',['烈焰天使']);
  successor('silverSkulls','银色颅骨','Silver Skulls','codex',honour(111),'建卡时命运点 +1，导入角色卡后勿重复增加。',['银颅','银色骷髅']);
  successor('ravenKnights','渡鸦骑士','Knights of the Raven','codex',honour(111),'',['乌鸦骑士']);
  successor('medusa','美杜莎之子','Sons of Medusa','codex',honour(112),'默认沿用开卡器的圣典方案。若按 First Founding 创建，可改用钢铁之手的整套能力，两种方案择一。',['梅杜莎之子']);
  successor('fireHawks','火鹰','Fire Hawks','codex',honour(113),'与不信任本团的帝国卫队高级军官交涉时，GM 可判社交技能检定 −10。',['烈焰之鹰']);
  successor('astralClaws','星辰之爪','Astral Claws','codex',honour(114),'另有对手（审判庭）。',['星界之爪','星辰利爪']);
  successor('exorcists','驱魔者','Exorcists','codex',honour(115),'另有禁忌知识（恶魔学）及对手（国教）。',['驱魔人']);
  successor('fireLords','火焰领主','Fire Lords','codex',honour(116),'另有净化与涤荡（Cleanse and Purify）。',['烈焰领主']);
  successor('minotaurs','牛头人','Minotaurs','codex',honour(117),'另有对手（本团与死亡守望以外的星际战士），以及敌人（星际战士以外的帝国机构）。',['弥诺陶洛斯','米诺陶']);
  successor('phantoms','星辰幻影','Star Phantoms','codex',honour(117),'',['星之幻影','星际幻影']);
  successor('invaders','入侵者','Invaders','codex',honour(118),'英勇牺牲后，只有成功回收基因种子，下一位角色才能获得牺牲奖励。',['侵略者']);

  scope.DWHonour={chapters,solo,tactics,extra};
})(typeof window==='object'?window:globalThis);
