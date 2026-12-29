// node --test tools/test_rt_import.cjs · synthetic D100 1.0.2 RT cards only
'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {parse}=require('../battle/rt-import.js');
const stats={WS:38,BS:37,S:32,T:39,Ag:35,Int:35,Per:32,WP:31,Fel:39};
const raw={
  name:'测试舰长',species:'人类',career:'行商浪人',role:'舰长',...stats,
  'origin.home':'帝国世界','origin.birth':'学者','origin.birth.attr':'智力','origin.birth.learn':'逻辑',
  'origin.lure':'被命运选中','origin.lure.destiny':'天命不凡','origin.trials':'血仇','origin.trials.feud':'命硬',
  'origin.motive':'地位','origin.motive.prestige':'同伴','origin.motive.group0':'帝国海军',
  'origin.wounds':'4','origin.fate':'6','extra_fate':'0'
};
const draft=(changes={},rest={})=>parse(JSON.stringify({system:'RT',version:1,raw:{...raw,...changes},history:[],items:[],loadout:{},...rest}));
const autogun='类别 Basic　射程 90　射速 S/3/10　伤害 1d10+3I　穿甲 0　弹匣 30　装填 Full　重量 3.5kg';
const md=[
  '# 【任意战役名】虚空伍长 测试船员　R3','## 探索者履历','| 项目 | 记录 |','|---|---|',
  '| 身份 | 测试船员　虚空伍长　等级 3　玩家 未填 |','| 家园与王朝 | 战斗舰队　测试王朝　舵手 |',
  '| 承伤与命运 | 承伤 6/11　命运 3　疯狂 0　堕落 2 |','| 护甲 | 头 4　躯干 5　手臂 3　腿 3 |',
  '| 移动与先攻 | 3 / 6 / 9 / 18 米　先攻 1D10+5 |','| 王朝资源 | 利润因子 40　舰船点 50 |',
  '## 人物属性','| 属性 | 初始 | 起源 | 晋升 | 穿戴 | 最终 | 加值 |','|---|---|---|---|---|---|---|',
  ...Object.entries(stats).map(([k,v])=>'| '+k+' | 30 | +0 | +0 | +0 | '+v+' | '+(k==='T'?6:3)+' |'),
  '## 技能','| 技能 | 属性 | 训练 | 调整 | 检定 |','|---|---|---|---|---|',
  '| 飞控（飞行器） | Ag | +20 | +0 | 55 |','| 飞控（航天器） | Ag | +10 | +0 | 45 |',
  '| 闪避 | Ag | 基础未受训 | -5 | 12 |','| 指挥 | Fel | 受训 | +15 | 54 |',
  '| 科技使用 | Int | +10 | +5 | 50 |','| 洞察 | Per | 受训 | +6 | 38 |',
  '## 职业与天赋','虚空伍长　星舰专精（炮术专精）','天赋　钢铁神经、手枪武器训练（通用）','特质　虚空适应',
  '## 个人装备与获取','| 装备 | 状态 | 来源 | 数据与生效修正 |','|---|---|---|---|',
  '| 自动步枪 | 携带 | GM 配发 | 〔远程〕　优质　普通　'+autogun+' |',
  '| 动力剑 | 已穿戴 | 起源和职业 | 〔近战〕　类别 Melee　伤害 1d10+5E　穿甲 5　特性 Power Field, Balanced　重量 3kg |',
  '## 舰船武器','| 手炮 | 已穿戴 | 舰船 | '+autogun+' |'
].join('\n');

test('原生 JSON 依次计算起源、承伤、晋升和职业配发装备',()=>{
  const {unit:u}=draft({'job.gear.0':'优质手炮','job.gear.1':'动力剑','job.gear.2':'暴风兵壳甲'},
    {history:[{key:'行商浪人/7'},{key:'行商浪人/stat/WS/0'},{key:'行商浪人/stat/T/0'},{key:'行商浪人/24'}]});
  assert.deepEqual([u.ws,u.t,u.int,u.wp,u.tb,u.hp,u.max,u.fate,u.dodge,u.skillTotals.command],[43,41,38,34,4,10,10,4,35,49]);
  assert.ok(u.talents.includes('同伴（帝国海军）'));
  assert.deepEqual([u.head,u.body,u.arm,u.leg],[6,6,6,6]);
  assert.deepEqual(u.weapons.map(w=>[w.name,w.category,w.type,w.damage,w.pen,w.range,w.ammo,w.qualities]),[
    ['优质手炮','手枪','I','1d10+4',2,35,5,'优质'],['动力剑','近战','E','1d10+5',5,0,0,'Power Field, Balanced']]);
});

test('同名双枪各有独立弹匣，优先显示穿戴武器，携带的护甲不生效',()=>{
  const {unit:u}=draft({career:'首席武装员','job.master':'手枪','job.gear.0':'爆弹手枪×2','job.gear.1':'优质单分子剑'},
    {loadout:{'issue/执行者轻型壳甲/1':{on:false}},items:[{name:'Autogun',qty:1,equipped:false,quality:'普通'}]});
  assert.equal(u.master,'手枪');
  assert.equal(u.body,0);
  assert.equal(u.max,11);
  assert.equal(u.weapons.length,4);
  const [a,b,c,d]=u.weapons;
  assert.equal(a.name,'爆弹手枪');assert.equal(b.name,a.name);a.ammo=1;assert.equal(b.ammo,8);
  assert.equal(c.pen,2);assert.equal(c.qualities,'优质, Balanced');
  assert.equal(d.full,10);assert.equal(d.carried,true);
});

test('职业技能与起源重复计入技能等级，飞行器不等于航天器',()=>{
  const {unit:u}=draft({career:'虚空伍长','origin.home':'战斗舰队','origin.home.ship':'飞控（航天器）'});
  assert.deepEqual(u.skillTotals,{pilot:45});
  assert.equal(draft({career:'勘探者'}).unit.skillTotals.tech,38);
});

for(const [ext,text] of [
  ['md',md],
  ['txt',md.replace(/^## (.*)$/gm,'【$1】').replaceAll('|','│').replaceAll('\n','\r\n')]
])test('RT '+ext+' 直接采用最终值、技能检定和装备数据，不重复应用起源和穿戴',()=>{
  const {unit:u,warnings}=parse('\ufeff'+text,'card.'+ext);
  assert.deepEqual(warnings,[]);
  assert.deepEqual([u.name,u.career,u.home,u.role,u.master],['测试船员','虚空伍长','战斗舰队','舵手','炮术专精']);
  assert.deepEqual([u.tb,u.hp,u.max,u.fate,u.bonus,u.dodge],[6,6,11,3,2,12]);
  assert.deepEqual([u.head,u.body,u.arm,u.leg],[4,5,3,3]);
  assert.deepEqual(u.skillTotals,{pilot:45,command:54,tech:50,scrutiny:38});
  assert.equal(u.skills.includes('闪避'),false);
  assert.ok(u.talents.includes('钢铁神经'));assert.ok(u.traits.includes('虚空适应'));
  assert.equal(u.weapons.length,2);
  assert.equal(u.weapons[0].damage,'1d10+5');
  const gun=u.weapons[1];
  assert.deepEqual([gun.carried,gun.qualities,gun.semi,gun.full,gun.clip,gun.ammo],[true,'优质',3,10,30,30]);
});

test('无武器时不虚构，未知武器和弹种可变武器待核实，自定义武器优先使用输入值',()=>{
  const {unit:u,warnings}=draft({}, {items:[{custom:{name:'特制枪',category:'远程',detail:'类别 Basic　伤害 依弹药'},equipped:true}]});
  assert.equal(u.weapons.length,0);assert.ok(warnings.some(x=>x.includes('待核实武器')));
  const custom={name:'手炮',category:'远程',detail:autogun};
  const {unit:v}=draft({}, {items:[{custom,equipped:true},{name:'Frag Grenade',equipped:true}]});
  assert.equal(v.weapons[0].full,10);assert.equal(v.weapons[1].range,9);
  assert.equal(draft().unit.weapons.length,0);
  assert.ok(draft({}, {items:[{name:'Krak Missile'}]}).warnings.some(x=>x.includes('Krak Missile')));
});

test('按生成器约定区分表格分隔符、转义文字和行内换行',()=>{
  const escaped=md.replace('测试船员　虚空伍长','测试\\|船员　虚空伍长').replace('Balanced　重量','Balanced<br>检定 +5　重量');
  const {unit:u}=parse(escaped);
  assert.equal(u.name,'测试|船员');assert.equal(u.weapons[0].qualities,'Power Field, Balanced');
  const txt=escaped.replaceAll('|','│').replace('<br>','\\n');
  const {unit:v}=parse(txt);
  assert.equal(v.name,'测试│船员');assert.equal(v.weapons[0].qualities,'Power Field, Balanced');
});

test('钛族采用暂定公式或 GM 指定承伤，两者互不叠加',()=>{
  const tau={species:'钛族',career:'钛族火战士','xeno.wound':'5','xeno.fate':'2','xeno.wound_override':'采用暂定公式'};
  const {unit:u}=draft(tau);
  assert.deepEqual([u.hp,u.fate,u.skillTotals.tech],[12,2,35]);
  assert.equal(draft({...tau,'xeno.wound_override':'16'}).unit.hp,16);
});

test('旧卡续升读取进阶、绑定技能与穿戴，不吞掉同名备用枪',()=>{
  const old={system:'RT',legacy_version:3,base:{name:'测试',career:'管家',stats,wounds:10,fate:2},
    history:[{kind:'stat',stat:'Ag',delta:5},{kind:'talent',name:'皮糙肉厚',bonus:{wounds:1}}],
    ability_items:[{kind:'skills',name:'闪避',level:10}],loadout:[{label:'手炮',on:true},{label:'手炮',on:false}]};
  const u=parse(JSON.stringify(old)).unit;
  assert.deepEqual([u.ag,u.dodge,u.max,u.weapons.length,u.weapons[1].carried],[40,50,11,2,true]);
  delete old.loadout;
  old.base.gear=['手炮','手炮','动力剑'];old.base.equipped=['手炮'];
  assert.deepEqual(parse(JSON.stringify(old)).unit.weapons.map(w=>w.carried),[false,true,true]);
});

test('旧卡 TXT 使用当前值和最终护甲，进阶后未持有武器不添加默认值',()=>{
  const old=['# 【旧卡续升 · RT】测试','## 身份与履历','| 姓名 | 测试 |','| 承伤 | 10 |',
    '## 穿戴结算','| 力量 / 坚韧加值 | 3 / 6 |','| 护甲 | 头 0　躯干 4　手臂 2　腿 0 |',
    '## 人物属性','| 属性 | 原值 | 当前值 |',...Object.entries(stats).map(([k,v])=>'| '+k+' | 30 | '+v+' |'),
    '## 技能','闪避+10','## 天赋','偏执狂'].join('\n');
  const {unit:u}=parse(old);
  assert.deepEqual([u.dodge,u.body,u.tb,u.weapons.length],[45,4,6,0]);
});

test('拒绝其他系统、单独舰船、缺少角色字段或损坏的卡',()=>{
  for(const system of ['DH1E','DH2E','OW','DW','BC'])assert.throws(()=>draft({}, {system}),/行商浪人/);
  assert.throws(()=>parse('# 【旧卡续升 · DW】测试'));
  assert.throws(()=>parse('{"system":"RT","ship":{}}'));
  assert.throws(()=>parse('【王朝舰船】'));
  assert.throws(()=>draft({Ag:'未知'}));
  assert.throws(()=>parse('{"system":'));
  assert.throws(()=>parse(md.replace('6/11','15/11')));
});
