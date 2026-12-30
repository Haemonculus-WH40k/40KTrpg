'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const path=require('node:path');
const card=require('./d100_fixture.cjs');
const kit=require('../battle/d100-kit.js');
function imported(system,draft=card(system)){
  const r=require('../battle/'+system.toLowerCase()+'-import.js').parse(JSON.stringify(draft),'card.json');
  return r.unit||r;
}

for(const system of ['DW','RT','BC','OW'])test(system+' · v1.0.11 per-item gear and shared reserves',()=>{
  const u=imported(system);
  const guns=u.weapons.filter(w=>w.name.endsWith('试验枪'));
  assert.deepEqual(guns.map(w=>[w.name,w.grade,w.ammo,w.sources]),[
    ['左手 · 试验枪',2,3,[0]],['右手 · 试验枪',0,4,[0]]
  ]);
  assert.ok(!u.weapons.some(w=>/旧任务|仓库枪/.test(w.name)));
  for(const w of guns){
    assert.deepEqual([w.range,w.clip,w.pen,w.type],[88,19,3,'X']);
    assert.deepEqual(w.rof||[+w.single,w.semi,w.full],[1,3,6]);
    assert.match(w.qualities,/Tearing, Accurate/);
  }
  assert.equal(guns[0].damage,system==='DW'?'1d10+8':'1d10+6');
  assert.equal(guns[1].damage,'1d10+6');
  // Two boxes of ten less three spent, four stored and seven loaded.
  assert.equal(kit.reserve(u,guns[1]),6);
  kit.refill(u,guns[0]);
  assert.equal(guns[0].ammo,9);
  assert.equal(kit.reserve(u,guns[1]),0);
  assert.throws(()=>kit.refill(u,guns[1]),/已用完/);
  assert.equal(guns[1].ammo,4);
});

test('DW · current mission issue, named special rounds and fittings only count once',()=>{
  const draft=card('DW');
  draft.missions[1].wear={
    'issue/专长配发/阿斯塔特爆弹枪（分弹器）/1':{nickname:'破晓',weapon_fit:['Kraken Rounds'],
      mounts:[{id:'kraken',name:'Kraken Rounds',n:8,bolt:false}]},
    'tactical/海妖穿甲弹':{stock:{id:'kraken',unit:28,spent:1,ammo:true}}
  };
  const u=imported('DW',draft);
  const w=u.weapons.find(w=>w.name.startsWith('破晓'));
  assert.deepEqual([w.range,w.pen,w.ammo,w.clip,kit.reserve(u,w)],[150,8,8,28,19]);
  kit.refill(u,w);
  assert.deepEqual([w.ammo,kit.reserve(u,w)],[27,0]);
});

test('OW · issued gear overrides, catalogue weapon and stowed copies',()=>{
  const d=card('OW');
  d.loadout={'start/兵团配发/卡迪安突击兵/1/优秀工艺M36激光枪':{nickname:'本件',unit_quality:'普通'}};
  d.items.push({id:5018,name:'Autogun',qty:1,quality:'普通',equipped:true,nickname:'备用'});
  const u=imported('OW',d);
  assert.equal(u.weapons.find(w=>w.name.startsWith('本件')).grade,0);
  const gun=u.weapons.find(w=>w.name.startsWith('备用'));
  assert.deepEqual([gun.clip,gun.range,gun.damage],[30,100,'1d10+3']);
});

test('BC · unequipped copies are not inherited, ammunition and accessories differ',()=>{
  const d=card('BC');
  d.items[0].units[0].on=false;
  d.items.push({id:4425,name:'Bolter',qty:1,equipped:true,nickname:'霜火',
    weapon_fit:['Hellfire Bolt Rounds'],mounts:[{id:'optic',name:'Red-Dot Laser Sight',n:1},
      {id:'hellfire',name:'Hellfire Bolt Rounds',n:8}]},
    {name:'Hellfire Bolt Rounds',qty:2,stock:{id:'hellfire',unit:24,spent:1,ammo:true}},
    {name:'Red-Dot Laser Sight',qty:1,stock:{id:'optic',unit:1,ammo:false}});
  const u=imported('BC',d);
  assert.ok(!u.weapons.some(w=>w.name.startsWith('右手')));
  const w=u.weapons.find(w=>w.name.startsWith('霜火'));
  assert.equal(u.ammoStock.length,2);
  assert.deepEqual([w.ammo,w.clip,kit.reserve(u,w)],[8,24,39]);
  assert.match(w.qualities,/Toxic \(3\)/);
});

test('RT · no guessed refills for loose ammo, legacy cards retain manual loading',()=>{
  const draft=card('RT');
  delete draft.items[0].mounts;
  const u=imported('RT',draft);
  const w=u.weapons.find(w=>w.name.startsWith('左手'));
  assert.deepEqual([w.ammo,w.sources],[0,[]]);
  assert.throws(()=>kit.refill(u,w),/选择弹药来源/);
  kit.bind(w,'pool0');
  kit.refill(u,w);
  assert.deepEqual([w.ammo,u.ammoStock[0].left],[9,0]);
  kit.bind(w,'manual');
  kit.refill(u,w);
  assert.equal(w.ammo,w.clip);
  draft.items=draft.items.slice(0,1);
  delete draft.items[0].units[0].mounts;
  const old=imported('RT',draft).weapons.find(w=>w.name.startsWith('左手'));
  assert.deepEqual([old.ammo,kit.reserve(u,old)],[19,null]);
});

test('Stowed bags, partial allocations, non-ammo consumables and unresolved links',()=>{
  const u={},warnings=[];
  const items=[
    {name:'行李',bag_id:'bag',stowed:true},
    {name:'内袋',bag_id:'nest',packed:{bag:'bag'}},
    {name:'仓库武器',equipped:true,anchor:'nest'},
    {name:'弹药',qty:2,stock:{id:'s',unit:20,spent:7,ammo:true},allocations:[{bag:'nest',n:11}]},
    {name:'手雷',qty:5,stock:{id:'grenade',unit:1,spent:2,ammo:false},stored:1},
    {name:'短枪',mounts:[{id:'missing',name:'Bullets',n:4}]}
  ];
  const rows=kit.prepare('rt',{items},[],u,v=>warnings.push(v));
  assert.equal(u.ammoStock[0].left,22);
  assert.deepEqual(rows.map(r=>r.label),['手雷','短枪']);
  const grenade=kit.apply(u,{name:'手雷',category:'投掷'},rows[0],'rt');
  assert.equal(grenade.ammo,2);
  assert.throws(()=>kit.refill(u,grenade),/投掷物/);
  const gun=kit.apply(u,{name:'短枪',clip:8,pen:0},rows[1],'rt');
  assert.equal(gun.ammo,4);
  assert.equal(warnings.length,1);
  assert.throws(()=>kit.prepare('rt',{items:[items[3],items[3]]},[],{}),/库存批次重复/);
});

test('Per-piece melee quality, armour and canonical weapon detail',()=>{
  const u={sb:4};
  const defs=[{custom:{name:'长剑',detail:'类别 近战　伤害 1d10+2R　穿甲 1'},qty:2,
    quality:'普通',unit_quality:'最佳',units:[{on:true,unit_quality:'粗劣'}]},
    {custom:{name:'胸甲',detail:'部位 Body, Arms　AP 4'}}];
  const [a,b,c]=kit.prepare('bc',{items:defs},[],u);
  assert.deepEqual(kit.armor(c),[0,4,4,0]);
  assert.deepEqual(kit.armor({...c,desc:'部位 Body, Arms, (Legs) AP 7(5)'}),[0,7,7,5]);
  assert.deepEqual(kit.armor({...c,desc:'部位 All AP 8(10)'}),[8,10,8,8]);
  const melee=row=>kit.apply(u,{name:'长剑',melee:true,damage:'1d10+2'},row,'bc');
  assert.deepEqual([melee(a).craftHit,melee(a).damage,melee(b).craftHit,melee(b).damage],[10,'1d10+3',-10,'1d10+2']);
  const desc=kit.detail('武器类别：手枪 射程 25 米 射速 S/2/- 伤害 1D10 + 1 I 穿甲 0 弹夹 6 发 装填 Half',3);
  assert.deepEqual(kit.profile(desc).slice(0,6),['Pistol','25','S/2/-','1d10+1I','0','6']);
  assert.equal(kit.profile('类别 Basic 伤害 1d10I 穿甲 4'),undefined);
});

test('DH standalone embeds the exact shared profiles and import code',()=>{
  const read=file=>readFileSync(path.resolve(__dirname,'..',file),'utf8').replaceAll('\r','').trim();
  const page=read('forthefalsegod.html');
  for(const name of ['d100-profiles','d100-kit'])assert.ok(page.includes(read('battle/'+name+'.js')),name);
});
