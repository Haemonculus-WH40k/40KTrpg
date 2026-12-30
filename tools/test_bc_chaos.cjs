'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
require('../tables/blackcrusade.js');
const C=require('../battle/bc-chaos.js');
const R=require('../battle/bc-combat.js');
const source=id=>globalThis.BC_TABLES.find(t=>t.id===id);
const actor=()=>({name:'甲',kind:'marine',alignment:'无分',infamy:35,ip:3,corruption:9,maxWounds:12,wounds:-5,ag:38,talents:'',fatigue:2});

test('BC tables have unique ids, complete critical and die ranges and valid reader anchors',()=>{
  const tables=globalThis.BC_TABLES;
  assert.equal(tables.length,new Set(tables.map(t=>t.id)).size);
  const docs=new Map();
  for(const t of tables){
    assert.ok(t.rows.every(r=>r.length===t.rows[0].length&&r.every(x=>x&&x!=='None')),t.id);
    if(t.rowLinks)assert.equal(t.rowLinks.length,t.rows.length-1,t.id);
    for(const url of [t.url,...t.rowLinks||[]]){
      const [file,id]=url.split('#');
      if(!docs.has(file))docs.set(file,fs.readFileSync(path.resolve(__dirname,'../blackcrusade/content',file),'utf8'));
      if(id)assert.ok(docs.get(file).includes('id="'+id+'"'),url);
    }
    if(t.rows[0][0]==='D100'||/^(location|shock|daemon-)/.test(t.id)){
      for(let i=1;i<=100;i++)assert.ok(C.hit(t,i).name,t.id+' '+i);
    }
  }
  assert.equal(C.hit(source('location'),71).name,'右腿');
  assert.equal(C.hit(source('location'),86).name,'左腿');
  assert.equal(source('powers').rowLinks.length,109);
  assert.equal(source('npc').rowLinks.length,36);
  for(const code of 'EXIR')for(const part of ['head','arm','body','leg'])assert.equal(source('crit-'+code+'-'+part).rows.length,11);
  assert.match(source('crit-I-body').rows[5][1],/1d5 级疲劳/);
  assert.match(C.hit(source('gifts'),100).url,/h7293$/);
});

test('BC corruption thresholds and alignment use the correct type and every rival',()=>{
  const a=actor();
  C.corruption(a,61,false);
  C.corruption(a,92,true);
  assert.deepEqual(a.pendingGifts.map(g=>g.threshold),[10,30,60,90]);
  assert.equal(a.pendingGifts[3].failing,true);
  assert.deepEqual(C.ranks({kind:'human'}),[10,20,40,60,80]);
  assert.equal(C.tally({'恐虐':7,'奸奇':3}),'无分');
  assert.equal(C.tally({'恐虐':8,'奸奇':3}),'恐虐');
  assert.deepEqual([0,20,21,60,61,100].map(corruption=>C.tier({corruption})),[1,1,2,2,3,3]);
});

test('BC healing clears accumulated critical damage and preserves patron restrictions',()=>{
  const a=actor();
  C.spend(a,'heal',4);
  assert.equal(a.wounds,4);
  assert.equal(a.ip,2);
  a.corruption=21;a.alignment='纳垢';
  assert.throws(()=>C.spend(a,'retry'));
  C.spend(a,'heal',1);assert.equal(a.wounds,10);
  a.alignment='恐虐';
  C.spend(a,'heal',1);assert.equal(a.wounds,11);
  assert.throws(()=>C.spend(a,'fatigue'));
  a.ip=1;a.corruption=61;a.alignment='色孽';
  assert.throws(()=>C.spend(a,'stun'));
  a.alignment='奸奇';assert.throws(()=>C.spend(a,'bonus'));
  C.spend(a,'init');assert.equal(a.init,R.initiative(a,[a],10,10));
});

test('BC sacrifice spends remaining points first and can cause permanent death',()=>{
  const a=actor();a.ip=2;a.dead=true;
  C.survive(a,false,2,1);
  assert.deepEqual([a.infamy,a.ip,a.wounds,a.dead],[25,1,1,false]);
  assert.equal(a.pendingGifts[0].failing,true);
  C.survive(a,true,1,3);assert.equal(a.retired,true);assert.equal(a.reactions,0);
  C.survive(a,false,6,1);assert.ok(a.dead);assert.equal(a.infamy,0);
});

test('BC gifts use two bounded rolls for unaligned, no shift for failure or a god reward',()=>{
  const a=actor(),ordinary=C.draw(a,'service','',1,'00');
  assert.deepEqual(ordinary.choices.map(v=>v.n),[1,2,3,4,97,98,99,100]);
  a.alignment='恐虐';a.gifts=['恐虐印记'];
  const reward=C.draw(a,'service',35,73);
  assert.equal(reward.shift,0);assert.ok(reward.choices[0].duplicate);
  assert.equal(C.draw(a,'service',36,45).choices.length,7);
  const penalty=C.draw(a,'failure',1,44,55);
  assert.equal(penalty.test,null);assert.deepEqual(penalty.dice,[44]);assert.equal(penalty.shift,0);
  assert.throws(()=>C.draw(a,'failure',1,101));
});

test('BC focus strength, push, incantation and modified phenomenon thresholds',()=>{
  const cast=o=>C.psychic({kind:'bound',level:'normal',pr:5,base:40,mod:0,maintain:0,roll:22,phen:74,peril:'00',extra:0,...o});
  assert.equal(cast({level:'soft'}).pr,3);assert.equal(cast({level:'soft'}).phenomenon,null);
  assert.throws(()=>cast({kind:'daemon',level:'soft'}));
  assert.throws(()=>cast({level:'soft',corrupt:true}));
  assert.throws(()=>cast({level:'push',add:4}));
  assert.equal(cast({}).peril,null);
  assert.match(cast({phen:75}).peril.name,/湮灭/);
  const push=cast({kind:'unbound',level:'push',add:5,maintain:2});
  assert.deepEqual([push.extra,push.pr,push.fatigue],[35,8,true]);
  assert.ok(cast({level:'push',add:1,roll:91}).phenomenon);
  assert.equal(cast({roll:91,base:100}).ok,false);
  assert.match(cast({roll:91,chant:true}).peril.name,/湮灭/);
  assert.throws(()=>cast({chant:true,reaction:true}));
  assert.equal(cast({kind:'daemon',pr:7,base:52,mod:-20,chant:true}).target,72);
});

test('BC acquisition includes the three errata factors, Imperial penalty and GM override',()=>{
  const a=actor(),check=o=>C.acquire(a,{rarity:-10,amount:10,quality:0,extra:0,roll:35,...o});
  assert.equal(check({}).ok,true);
  assert.equal(check({imperial:true}).roll,undefined);
  assert.equal(check({imperial:true,byTarget:true,roll:25}).ok,true);
  assert.equal(check({extra:101}).ok,true);assert.equal(a.ip,3);
});

test('BC compact settlement affects members once and flags failed dedication',()=>{
  const a=actor(),b=actor();a.id='1';b.id='2';
  const c={members:['1'],gods:['奸奇','恐虐'],goals:[{name:'星图',done:false}],scope:3,primary:'战舰'};
  assert.throws(()=>C.settle(c,[a,b],true,()=>1));
  C.settle(c,[a,b],false,()=>2);
  assert.deepEqual([a.infamy,a.corruption,b.infamy,b.corruption],[33,11,35,9]);
  assert.equal(a.pendingGifts[0].failing,true);
  assert.throws(()=>C.settle(c,[a,b],false,()=>2));
});
