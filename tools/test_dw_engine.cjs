'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
global.window=global;
require('../battle/rt-engine.js');
require('../battle/dw-engine.js');
require('../battle/dw-data.js');
require('../tables/deathwatch.js');
const E=DWEngine,bolt=DWData.weapons[0],gun=(over={})=>E.attack({w:bolt,mode:'full',base:45,mod:20,roll:32,...over});
test('DW01 tables 8–2 and 8–3: reversed locations and successive hits',()=>{
  assert.equal(E.hitLocation(17),'rightLeg');
  assert.equal(E.hitLocation(68),'leftLeg');
  assert.equal(E.hitLocation(100),'leftLeg');
  assert.equal(E.part('rightLeg',2),'body');
  assert.equal(E.part('body',2),'arm');
  assert.equal(E.part('rightArm',5),'rightArm');
  assert.equal(E.part('head',8),'body');
});
test('DW01 pp. 239, 242: distinct burst rates, Storm, Scatter, jams, GM cap',()=>{
  assert.equal(gun().hits,4);
  assert.equal(gun({mode:'semi',mod:10}).hits,2);
  assert.equal(gun({mode:'semi',mod:10,scatter:true}).hits,3);
  assert.equal(gun({storm:true}).hits,8);
  assert.equal(gun({mod:100}).target,105);
  assert.equal(gun({roll:94,mod:60}).jammed,true);
  assert.equal(gun({roll:94,mod:60,immune:true}).jammed,false);
  assert.equal(gun({roll:96,mod:60,immune:true}).hits,0);
  assert.equal(gun({w:{...bolt,qualities:'Reliable'},roll:94,mod:60,reliability:5}).hits,0);
  assert.equal(gun({roll:45,mod:0}).hits,1);
});
test('Tearing, Proven and success substitution use kept dice, not artificial fury',()=>{
  const d=E.damage({rolls:[1,4,7],tearing:true,dos:6,bonus:5});
  assert.deepEqual(d.adjusted,[6,7]);assert.equal(d.power,18);
  assert.equal(E.damage({rolls:[3],dos:10}).fury,false);
  assert.equal(E.damage({rolls:[8,1],furyAt:8}).fury,true);
  assert.equal(E.damage({rolls:[1,2],proven:3}).power,6);
});
test('Soak: Pen is spent once, half after armour and TB, temp precedes true grit',()=>{
  const x={power:31,pen:6,ap:10,cover:4,tb:8,hp:3,temp:3};
  const d=E.soak({...x,half:true});
  assert.equal(d.plate,8);assert.equal(d.shield,0);assert.equal(d.absorbed,3);assert.equal(d.hp,-2);
  assert.equal(E.soak({...x,grit:true}).hp,-5);
  assert.equal(E.soak({...x,power:2}).temp,3);
});
test('Focus power p.185: doubles, 00, multiple powers and push',()=>{
  const check=(level,r,keep=0)=>E.focusPower({rating:5,level,push:3,keep},r);
  assert.equal(check('half',33).pr,3);assert.equal(check('half',33).trigger,false);
  assert.equal(check('full',100).trigger,true);assert.equal(check('full',100).autoFail,true);
  assert.equal(check('push',13,2).pr,6);assert.equal(check('push',13,2).mod,20);
  assert.equal(check('push',13).trigger,true);assert.equal(check('push',33).fatigue,true);
});
test('Core bolter and optional Errata appendix remain separate profiles',()=>{
  const alt=DWData.weapons.find(w=>w.name.includes('可选')&&w.name.includes('戈德温'));
  assert.deepEqual([bolt.damage,bolt.semi,bolt.full],['2d10+5',2,4]);
  assert.deepEqual([alt.damage,alt.semi,alt.full],['1d10+9',3,0]);
  for(const w of DWData.weapons)assert.ok(E.dice(w.damage),w.name);
});
test('Published tables use English action costs and include Perils 83',()=>{
  const rows=k=>tableLibrary.find(t=>t.key===k).rows;
  for(const [name,cost] of [['Standard Attack','半'],['Stand/Mount','半'],['All Out Attack','全'],['Guarded Attack','全'],['Full Auto Burst','全']])
    assert.equal(rows('actions').find(r=>r[0].includes(name))[1],cost);
  assert.ok(rows('perils').some(r=>r[0]==='83-86'));
});
test('clearing armour or body TB in the editor removes overrides in-place and on reload',()=>{
  require('../battle/dw-horde.js');
  require('../battle/battle.js');
  Object.assign(globalThis,{E,D:DWData,clean:(v,n=100)=>String(v??'').trim().slice(0,n),
    int:(v,d=0,min=-9999,max=9999)=>v!==''&&Number.isFinite(+v)?Math.min(max,Math.max(min,Math.trunc(+v))):d});
  const u=DWCombat.normalize({id:1,kind:'marine',arm:6,leg:7,tb:8,leftArm:10,rightArm:9,leftLeg:8,rightLeg:11,bodyTB:12});
  const defence=v=>[v.leftArm??v.arm,v.rightArm??v.arm,v.leftLeg??v.leg,v.rightLeg??v.leg,v.bodyTB??v.tb];
  assert.deepEqual(defence(u),[10,9,8,11,12]);
  // rt.js applies an edit to the live unit so existing references remain valid.
  Object.assign(u,DWCombat.normalize({...u,leftArm:null,rightArm:0,leftLeg:'',rightLeg:null,bodyTB:null}));
  assert.deepEqual(defence(u),[6,0,7,7,8]);
  assert.deepEqual(defence(DWCombat.normalize(JSON.parse(JSON.stringify(u)))),[6,0,7,7,8]);
});
