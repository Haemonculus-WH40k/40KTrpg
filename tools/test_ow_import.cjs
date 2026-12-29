'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {parse}=require('../battle/ow-import.js');
require('../tables/onlywar.js');
const find=id=>OW_TABLES.find(t=>t.id===id);
const attributes={WS:31,BS:39,S:33,T:30,Ag:32,Int:33,Per:33,WP:33,Fel:33};
function json(career,options={},regiment={preset:'卡迪安突击兵'},history=[]){
  return JSON.stringify({system:'OW',version:1,regiment,history,
    raw:{name:'测试士兵',career,companion:'测试战友',demeanour:'谨慎',fate:8,wounds:13,logistics:10,...attributes,...options}});
}
test('OW JSON uses base values, regiment, job choices and advances exactly once',()=>{
  const a=parse(json('武器专家',{'job.0':'射击技能 +5'},undefined,[{kind:'stat',key:'BS'},{kind:'skill',key:'闪避',level:1}]));
  assert.equal(a.bs,52);
  assert.equal(a.fate,2);
  assert.equal(a.dodge,35);
  assert.equal(a.comrade.name,'测试战友');
  assert.equal(a.ap.head,4);
  const lasgun=a.weapons.find(w=>w.name.includes('激光枪'));
  assert.deepEqual(lasgun.rof,[1,3,0]);
  assert.match(lasgun.qualities,/可调功率/);
  assert.equal(parse(json('政委')).comrade,null);
  assert.equal(parse(json('风暴兵')).ap.body,6);
  const brute=parse(json('欧格林'));
  assert.equal(brute.sb,6);
  assert.equal(brute.tb,6);
});
test('OW custom infantry and unsupported inputs',()=>{
  const a=parse(json('操作员',{}, {custom:{name:'自建团',type:'线列步兵团',home:'帝国世界',main:'M36激光步枪',doctrines:[]}}));
  assert.equal(a.regiment,'自建团');
  assert.equal(a.ap.legs,4);
  assert.ok(a.weapons.some(w=>w.name==='M36激光步枪'&&w.range===100));
  assert.throws(()=>parse('{"system":"DW"}'),/个人角色/);
  assert.throws(()=>parse(json('操作员',{},{mixed:{}})),/TXT/);
  assert.throws(()=>parse('【唯有战争】\n|士兵|测试|'),/属性/);
});
test('OW TXT and Markdown read final stats, kit and servitor without reapplying bonuses',()=>{
  const rows=Object.entries(attributes).map(([k,v])=>'| 属性 '+k+' | 1 | 0 | 0 | 0 | 0 | '+v+' | 3 |').join('\n');
  const md=['# 【唯有战争】','| 士兵 | 范例　女 |','| 防护 | 头 3　躯干 6　手臂 4　腿 2　坚韧加值 5 |',
    '| 承伤与命运 | 承伤 8/14　命运点 2　疯狂 0　腐化 0 |','| 所属兵团 | 第七团 |','| 专长 | 技术神甫　核心 |',rows,
    '### 01　机仆　铁一','状态 健康　性格 服从指令　承伤 10/10','| 操作（地面） | Ag | 受训 | +10 | 42 |',
    '| 激光炮 | 已穿戴 | 专长装备 | 〔重型武器〕　类别 Heavy　射程 300　射速 S/-/-　伤害 5d10+10E　穿甲 10　弹匣 5　装填 2Full　特性 Proven (3)　重量 55kg |'].join('\n');
  const txt=md.replaceAll('|','│').replace('### 01　机仆　铁一','〔01　机仆　铁一〕');
  const a=parse(md,'example.md');
  assert.deepEqual(a,parse('\uFEFF'+txt,'example.txt'));
  assert.equal(a.bs,39);assert.equal(a.tb,5);assert.equal(a.operate,42);
  assert.equal(a.comrade.name,'铁一');assert.equal(a.maxWounds,14);
  assert.match(a.weapons[0].qualities,/Heavy/);assert.equal(a.weapons[0].damage,'5d10+10');
});
test('OW charts and every book reference resolve in the checked-in web handbook',()=>{
  const ids=new Set(OW_TABLES.map(t=>t.id));
  assert.equal(ids.size,OW_TABLES.length);
  for(const t of OW_TABLES){
    assert.ok(t.rows.slice(1).every(r=>r.length===t.rows[0].length&&r.every(v=>v.trim()&&!v.includes('\\n'))),t.id);
    if(t.rowLinks) assert.equal(t.rowLinks.length,t.rows.length-1);
    for(const target of [t.url,...(t.rowLinks||[])]){
      const [file,id]=target.split('#');
      const doc=fs.readFileSync(path.resolve(__dirname,'../onlywar/content',file),'utf8');
      if(id) assert.ok(doc.includes('id="'+id+'"'),target);
    }
  }
  for(const k of 'EXIR') for(const limb of ['head','arm','body','leg']){
    const t=find('crit-'+k+'-'+limb);
    assert.deepEqual(t.rows.slice(1).map(r=>r[0]),'1 2 3 4 5 6 7 8 9 10+'.split(' '));
  }
  for(let i=23;i<=31;i++) assert.ok(find('vehicle-'+i));
  assert.equal(find('powers').rows.length,36);
  assert.equal(find('orders').rows.length,27);
  assert.equal(find('special-orders').rows.length,29);
  assert.equal(find('front').rows.find(r=>r[1]==='停火')[2],'+30');
  assert.equal(find('mission').rows.find(r=>r[1]==='停火')[2],'+30');
});
