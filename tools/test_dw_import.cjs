// node --test tools/test_dw_import.cjs · synthetic cards, D100 1.0.2
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {parse}=require('../battle/dw-import.js');

const raw={name:'测试兄弟',specialty:'战术陆战队员',xp:'33000',renown:'18',
  WS:'43',BS:'35',S:'46',T:'45',Ag:'46',Int:'35',Per:'43',WP:'39',Fel:'35',
  wounds:'23',fate:'1','ch.pick.0':'武器技能、意志 +5','job.ability':'精通爆弹枪',
  armor_mark:'Mk VI',history:'摩迪库斯头盔','history.2':'战火摧残'};
function draft(overrides={},extra={}){
  return parse(JSON.stringify({version:1,system:'DW',chapter:{preset:'极限战士'},
    raw:{...raw,...overrides},missions:[],current:0,history:[{kind:'stat',key:'Per',name:'感知 Per +5',cost:500}],...extra}),
    '测试.dw.json');
}
const bolter='类别 Basic　射程 100　射速 S/2/4　伤害 2d10+5X　穿甲 5　弹匣 28　装填 Full　特性 Tearing　重量 18kg';
const md=[
  '# 【自定战役】极限战士 战术陆战队员 测试兄弟　R1',
  '## 守望履历','| 项目 | 记录 |','|---|---|',
  '| 姓名与小队 | 测试兄弟　小队待定　玩家 未填 |',
  '| 战团与专长 | 极限战士　战术陆战队员　DW 核心　精通爆弹枪 |',
  '| 承伤与命运 | 承伤 23/23　命运 3　疯狂 0　堕落 0 |',
  '| 护甲与加值 | 头 7　躯干 9　手臂 8　腿 8　力量加值 10　坚韧加值 8 |',
  '| 移动与先攻 | 6 / 12 / 18 / 36 米　先攻 1D10+5 |',
  '| 声望与任务 | 18（新兵）　首次任务　征用 0 / 0 |',
  '| 动力甲型号 | Mk VI · 渡鸦型 · 普通工艺　已穿戴 |',
  '## 人物属性','| 属性 | 初始 | 战团 | 晋升 | 穿戴 | 最终 | 加值 |',
  ...Object.entries({WS:48,BS:40,S:66,T:45,Ag:56,Int:35,Per:48,WP:44,Fel:35})
    .map(([k,v])=>'| '+k+' | 31 | +0 | +0 | +0 | '+v+' | 5 |'),
  '## 技能','| 技能 | 属性 | 训练 | 调整 | 检定 |',
  '| 指挥 | Fel | 受训 | +10 | 45 |','| 闪避 | Ag | 受训 | +0 | 56 |',
  '## 专长、天赋与特质','天赋　强化感官（听觉、视觉）、反击',
  '特质　超自然力量（×2）、超自然坚韧（×2）、精通爆弹枪',
  '## 固定配发与标志性装备','| 装备 | 状态 | 来源 | 征用点 | 参数与生效修正 |',
  '| 阿斯塔特爆弹枪（分弹器） | 已穿戴 | 专长配发 | — | '+bolter+' |',
  '| 阿斯塔特战斗匕首 | 已穿戴 | 基础配发 | — | 类别 Melee　伤害 1d10+2R　穿甲 2　重量 2kg<br>含力量加值 10 的近战伤害 1d10+12R |',
  '## 任务征用清单',
  '| 测试手雷 ×3 | 携带 | 任务征用 | 5 | 类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10X　穿甲 0　特性 Blast (5) |',
  '## 个人与小队模式','首次任务　队长 测试兄弟　凝聚力 5（小队核定）　誓言 帝皇之誓',
  '## 战团小队能力','| 能力与条件 | 行动与消耗 | 本级效果 | 出处 |','|---|---|---|---|',
  '| 攻击 · 测试<br>同战团 | 自由<br>2 凝聚 | 效果示例 | 测试来源 |',
  '## 通用个人能力','| 测试个人<br>可用 · R1 | 被动<br>个人模式 | 效果示例 | 测试来源 |'
].join('\n');
const txt=md.replace(/^# /,'').replace(/^## (.+)$/gm,'【$1】').replaceAll('|','│').replaceAll('<br>','\\n');

test('TXT/MD agree with JSON on final statistics, training, armour and issued weapon',()=>{
  const {unit:a}=parse('\uFEFF'+md,'卡.md'),{unit:b}=draft();
  assert.deepEqual(parse(txt.replaceAll('\n','\r\n'),'卡.txt').unit,a);
  for(const k of ['name','chapter','specialty','rank','ability','renown','hp','max','fate','maxFate','head','body','arm','leg','bonus',
    'ws','bs','s','t','ag','int','per','wp','fel','sb','tb','dodge','parry','command','commandTrained','kind','mode','armorMark'])
    assert.equal(a[k],b[k],k);
  assert.equal(a.sb,10);
  assert.equal(a.tb,8);
  assert.equal(a.leftArm,undefined);
  assert.equal(a.rightLeg,undefined);
  assert.equal(a.command,0);
  assert.equal(a.commandTrained,true);
  assert.equal(a.skillTotals.command,45);
  assert.equal(b.skillTotals.command,45);
  assert.deepEqual(a.weapons[0],b.weapons[0]);
  assert.equal(a.weapons[1].damage,'1d10+2');
  assert.equal(a.weapons[2].range,30);
  assert.equal(a.weapons[2].clip,3);
  assert.equal(a.weapons[2].carried,true);
  assert.deepEqual(a.talents,['强化感官（听觉、视觉）','反击']);
  assert.deepEqual(a.mission,{name:'首次任务',leader:'测试兄弟',cohesion:'5',oath:'帝皇之誓'});
  assert.equal(a.abilities.length,2);
  assert.equal(a.abilities[0].condition,'同战团');
  assert.equal(a.abilities[0].action,'自由\n2 凝聚');
  assert.equal(a.abilities[1].group,'通用个人能力');
});

test('the skill proficiency is distinct from conditional modifiers and skill targets',()=>{
  const a=parse(md.replace('受训 | +10 | 45','+20 | +10 | 65')).unit;
  assert.equal(a.command,20);
  assert.equal(a.skillTotals.command,65);
  const b=parse(md.replace('受训 | +10 | 45','未受训 | +10 | 27')).unit;
  assert.equal(b.commandTrained,false);
  assert.equal(b.command,0);
  assert.equal(b.skillTotals.command,27);
  const c=draft({}, {history:[{kind:'skill',name:'指挥+10',cost:400},{kind:'talent',name:'健壮体格',cost:500},
    {kind:'talent',name:'健壮体格',cost:500},{kind:'talent',name:'闪电反射',cost:600},{kind:'talent',name:'偏执',cost:3000}]}).unit;
  assert.equal(c.hp,25);
  assert.equal(c.command,10);
  assert.equal(c.bonus,7);
  assert.equal(c.skillTotals.command,55);
  assert.equal(c.rank,2,'rank uses spent XP');
});
test('current wounds and Fate, asymmetric AP and bionic torso TB are preserved',()=>{
  const {unit:u,warnings}=parse(md.replace('23/23','-2/23').replace('命运 3','命运 1/3')
    .replace('手臂 8　腿 8','左臂 8　右臂 9　左腿 7　右腿 8').replace('坚韧加值 8','坚韧加值 8（躯干 10）'));
  assert.deepEqual([u.hp,u.max,u.fate,u.maxFate],[-2,23,1,3]);
  assert.deepEqual([u.leftArm,u.rightArm,u.arm,u.leftLeg,u.rightLeg,u.leg,u.tb,u.bodyTB],[8,9,8,7,8,7,8,10]);
  assert.equal(warnings.length,2);
});
test('all six specialties use actual issued weapons and fixed damage exceptions',()=>{
  const unit=specialty=>draft({specialty,'job.ability':'','job.gear':'阿斯塔特灵能剑','job.power.0':'铁臂'}).unit;
  assert.ok(unit('战术陆战队员').weapons.some(w=>w.name.includes('分弹器')));
  const assault=unit('突击陆战队员');
  assert.ok(assault.weapons.some(w=>w.name.includes('链锯剑')));
  assert.ok(!assault.weapons.some(w=>w.name.includes('分弹器')));
  const heavy=unit('毁灭者').weapons.find(w=>w.category==='重型');
  assert.equal(heavy.single,false);
  assert.equal(heavy.full,10);
  const librarian=unit('智库'),sword=librarian.weapons.find(w=>w.name.endsWith('剑'));
  assert.deepEqual(librarian.powers,['铁臂']);
  assert.deepEqual([librarian.pr,sword.damage,sword.pen],[3,'1d10+5',5]);
  assert.match(sword.qualities,/已含PR/);
  for(const specialty of ['药剂师','技术军士']){
    const fixed=unit(specialty).weapons.find(w=>w.noSB);
    assert.equal(fixed.damage,specialty==='药剂师'?'1d10+2':'2d10+14');
    assert.equal(fixed.pen,10);
  }
});

test('only the selected mission, armour wear state and chosen errata profiles apply',()=>{
  const current={name:'当前',cohesion:'4',oath:'忠诚之誓',wear:{'issue/基础配发/阿斯塔特动力甲/1':{on:false}},
    items:[{id:3246,name:'Astartes Shotgun',qty:1,quality:'普通'},{custom:{name:'改装测试枪',detail:bolter},qty:1}]};
  const {unit:u}=draft({}, {missions:[{name:'过去',items:[{id:3407}]},current],current:1,
    house_rules:{options:{dw_weapon_table:'appendix'}}});
  assert.deepEqual([u.body,u.head,u.arm,u.leg,u.s,u.sb,u.ag],[0,0,0,0,46,8,46]);
  assert.equal(u.mission.name,'当前');
  assert.equal(u.mission.cohesion,'4');
  assert.equal(u.weapons[0].damage,'1d10+9');
  assert.equal(u.weapons[0].full,0);
  assert.equal(u.weapons[0].semi,3);
  assert.equal(u.weapons.find(w=>w.name==='Astartes Shotgun').damage,'1d10+9');
  assert.ok(!u.weapons.some(w=>w.name.includes('Power Sword')));
  assert.equal(u.weapons.find(w=>w.name==='改装测试枪').damage,'2d10+5');
  assert.equal(draft().unit.weapons[0].damage,'2d10+5');
});

test('custom chapter, initiative adjustments, weapon talents and a missing mission roll',()=>{
  const {unit:u,warnings}=draft({'ch.pick.0':'',history:'来源不明'}, {
    chapter:{name:'测试团',mods:'近战与射击'},history:[{kind:'talent',name:'快速装填'},{kind:'talent',name:'强力射击'}]});
  assert.equal(u.ws,48);
  assert.equal(u.bs,40);
  assert.equal(u.weapons[0].reload,'半动作');
  assert.equal(u.weapons[0].damage,'2d10+7');
  assert.equal(u.weapons.find(w=>w.melee).damage,'1d10+2');
  const melee=draft({}, {history:[{kind:'talent',name:'粉碎打击'}]}).unit.weapons;
  assert.equal(melee.find(w=>w.melee).damage,'1d10+4');
  assert.equal(melee[0].damage,'2d10+5');
  assert.ok(warnings.some(w=>w.includes('D5')));
});
test('invalid or other-system inputs fail and unknown weapons are never invented',()=>{
  for(const src of ['', '{}','{"system":"RT","raw":{}}','{"system":"DW"}','{oops',md.replace('守望履历','探索者履历'),
    md.replace('23/23','88/23'),md.replace('R1','R9')])assert.throws(()=>parse(src));
  assert.throws(()=>draft({WS:'无'}));
  assert.throws(()=>draft({fate:'11'}));
  assert.throws(()=>draft({},{history:[null]}));
  const {unit:u,warnings}=parse(md.split('## 固定配发')[0]);
  assert.equal(u.weapons.length,0);
  assert.ok(warnings.some(w=>w.includes('武器')));
  assert.equal(draft({specialty:'未知专长'}).unit.weapons.length,0);
});
