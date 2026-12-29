// Node, without third-party dependencies. Anonymous shipyard-format fixtures.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const context = {window:{}};
vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../battle/void-import.js'),'utf8'),context);
const {hulls,weapons,parse}=context.window.VoidImport;
const item=(name,mount='',quality='普通')=>({name,mount,quality});
const flagship={
  name:'晨祷号', hull:'剑级护卫舰', crew:'精锐', quirk:'傲慢尚武', history:'帝皇使者', package:'',
  items:[
    item('二级木星型引擎'),item('斯特雷洛夫Ⅰ型'),item('盖勒力场'),
    item('指挥舰桥（护航）'),item('维泰型维生系统（轻型）'),item('虚空水手舱（轻型）'),
    item('单层虚空盾'),item('M-201.b 鸟卜阵列'),item('火星型宏炮','背部'),item('日灼激光炮组','背部')
  ]
};
function card(ship=flagship,system='RT-dynasty',extra={}) {
  return JSON.stringify({system,version:1,dynasty:{name:'演练王朝',aboard:'自建旗舰',ship,...extra}});
}
function sheet(md) {
  const table=(rows)=>{
    const border=md?'|':'│';
    return rows.map((cols,i)=>border+' '+cols.join(' '+border+' ')+' '+border+
      (md&&i===0?'\n|'+'---|'.repeat(cols.length):'')).join('\n');
  };
  const head = md?'## 舰船档案　晨祷号':'【舰船档案　晨祷号】';
  return [
    '【行商浪人】王朝　演练王朝',head,'剑级护卫舰　RT 核心 p.195　精锐船员　技能 40，舰船点 +5',
    table([
      ['舰船参数','记录'],['造舰资源','舰船点 48 / 50　电力 36 / 45　空间 33 / 40'],
      ['速度 / 机动 / 探测','8　/　20　/　20'],['装甲 / 船体完整度 / 防御塔','18　/　35　/　2'],
      ['虚空盾 / 船员技能 / 船员人口','1　/　40　/　100'],['士气 / 舰炮射击 / 正面装甲','100　/　+10　/　18'],
      ['机魂怪癖','傲慢尚武　舰炮射击 +5']
    ]),
    '电力栏中负数代表供电。预装件按舰体规则计入合计。',
    table([
      ['组件','类别 / 挂位','SP','电力','空间','说明及出处'],
      ['指挥舰桥（护航）','舰桥','1','2','1','舰炮射击 +5'],
      ['单层虚空盾','虚空盾','0','5','1','RT 核心 p.199'],
      ['M-201.b 鸟卜阵列','鸟卜阵列','0','5','0','探测 +5'],
      ['火星型宏炮','背部','1','4','2','强度 3　伤害 1D10+2　暴击 5　射程 6'],
      ['日灼激光炮组','背部','1','6','4','RT 核心 p.202']
    ]),
    md?'## 随从与船员':'【随从与船员】'
  ].join('\n\n');
}

assert.equal(hulls.length,36);
assert.equal(weapons.length,30);
assert.equal(new Set(hulls.map(h=>h.hull)).size,hulls.length);
assert.equal(new Set(weapons.map(w=>w.name)).size,weapons.length);
const sample = parse('\ufeff'+card(),'演练.dynasty.json');
const {ship}=sample;
assert.equal(sample.warnings.length,0);
assert.equal(ship.name,'晨祷号');
assert.equal(ship.kind,'护卫舰');
assert.equal(ship.armor,18);
assert.equal(ship.prowArmor,18);
assert.equal(ship.max,35);
assert.equal(ship.speed,8);
assert.equal(ship.gunnery,10);
assert.equal(ship.detection,20);
assert.equal(ship.manoeuvre,20);
assert.equal(ship.turrets,2);
assert.equal(ship.skill,40);
assert.equal(ship.shields,1);
assert.equal(ship.weapons.length,2);
assert.equal(ship.weapons[0].arc,'dorsal');
assert.equal(ship.weapons[1].strength,4);
assert.deepEqual(ship,parse(card(flagship,'RT'),'演练.rt.json').ship);
assert.deepEqual(ship,parse(sheet(true),'演练.md').ship);
assert.deepEqual(ship,parse(sheet(false).replace(/\n/g,'\r\n'),'演练.txt').ship);

const lunar = parse(card({...flagship,hull:'月级巡洋舰',crew:'老兵',quirk:'',items:[
  item('双层虚空盾'),item('装甲舰艏'),item('神皇圣殿'),item('植物园（重型）'),item('军械库（重型）'),
  item('火星型舷侧宏炮','左舷','极品·强度·伤害'),item('泰坦锻炉光矛阵列','右舷'),
  item('火星型鱼雷管','舰艏')
]}));
assert.equal(lunar.ship.armor,20);
assert.equal(lunar.ship.prowArmor,24);
assert.equal(lunar.ship.weapons.length,2);
assert.equal(lunar.ship.weapons[0].arc,'port');
assert.equal(lunar.ship.weapons[0].strength,7);
assert.equal(lunar.ship.weapons[0].damage,'1d10+4');
assert.equal(lunar.ship.weapons[1].arc,'starboard');
assert.equal(lunar.ship.weapons[1].damage,'1d10+4');
assert.equal(lunar.ship.weapons[1].kind,'lance');
assert.equal(lunar.ship.shields,2);
assert.equal(lunar.ship.skill,50);
assert.equal(lunar.ship.maxCrew,102);
assert.equal(lunar.ship.maxMorale,103);
assert(lunar.warnings.some(n=>n.includes('鱼雷管')));
for(const hull of hulls){
  const parsed=parse(card({...flagship,hull:hull.hull,items:[],quirk:'',crew:'称职'}));
  assert.deepEqual({...parsed.ship},{...hull,name:'晨祷号'});
}
const mars=parse(card({...flagship,hull:'火星级战列巡洋舰',items:[item('装甲舰艏')]}));
assert.equal(mars.ship.prowArmor,24);
assert.equal(mars.ship.detection,10);
assert(mars.warnings.some(n=>n.includes('新星炮')));
assert.equal(parse(card({...flagship,hull:'奋进级轻巡洋舰'})).ship.max,60);
assert.equal(weapons.find(w=>w.name==='裂空光矛阵列').strength,3);
assert.equal(parse(card({...flagship,crew:'生手',items:[]})).ship.weapons.length,0);
assert.equal(parse(card({...flagship,crew:'生手',items:[]})).ship.skill,20);
assert.equal(parse(card({...flagship,quirk:'愤怒狂暴'})).ship.speed,9);
assert.equal(parse(card({...flagship,quirk:'愤怒狂暴'})).ship.manoeuvre,27);
assert.equal(parse(card(flagship,'RT-dynasty',{alien_crew:'是'})).ship.morale,98);
assert.equal(parse(sheet(true).replace('8　/　20　/　20','8　/　−5　/　24')).ship.manoeuvre,-5);
assert.equal(parse(sheet(true).replace('1D10+2','1d10+8')).ship.weapons[0].damage,'1d10+8');
assert.throws(()=>parse(card(flagship,'DW')), /行商浪人/);
assert.throws(()=>parse(card(flagship,'RT',{aboard:'仅人物，舰船另计'})),/旗舰/);
assert.throws(()=>parse('{"system":"RT","dynasty":{}}'),/旗舰/);
assert.throws(()=>parse('{"system":"RT-dynasty"}'),/旗舰/);
assert.throws(()=>parse(card({...flagship,hull:'未知'})),/舰体/);
assert.throws(()=>parse('{"system":"RT"'),/JSON/);
assert.throws(()=>parse('【行商浪人】\n【个人属性】'),/舰船档案/);
assert.throws(()=>parse(card({...flagship,items:[null]})),/组件/);
assert.throws(()=>parse(sheet(true).replace('船体完整度','残缺')),/参数/);
ship.weapons[0].strength=99;
assert.equal(parse(card()).ship.weapons[0].strength,3);
console.log('RT ship import OK · dynasty JSON / RT JSON / MD / TXT · '+hulls.length+' hulls · '+weapons.length+' weapons');
