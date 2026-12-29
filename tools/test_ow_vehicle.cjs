// Run with node tools/test_ow_vehicle.cjs (no dependencies).
'use strict';
const assert=require('node:assert/strict');
const {
 blueprints,catalogue,make,weapon,defaults,check,locate,damage,critical,apply,swapDigits,shotInfo,fire,moveInfo,manoeuvre,
 canJink,begin,endRound,repairPlan,repair,act,grade,rangeMod
}=require('../battle/ow-vehicle.js');
const fixed=n=>s=>{assert(n>=1&&n<=s);return n;};
const p=(opts={})=>({...defaults(),...opts});
const sequence=(...arr)=>s=>fixed(arr.shift())(s);
for(const key in blueprints){
 const v=make(key);
 assert.ok(v.crew[v.driver]&&v.crew[v.leader]&&v.si>0);
 for(const w of v.weapons){
  assert.ok(v.crew[w.crew]);
  assert(w.rof.some(Boolean));
  const mode=w.rof.findIndex(Boolean);
  const a=make(key),target=make('trukk');
  const attack=p({who:w.crew,mode,roll:21,distance:5});
  const gun=a.weapons[v.weapons.indexOf(w)];
  assert.equal(shotInfo(a,gun,target,attack).err,'');
  fire(a,gun,target,attack,[],fixed(1));
  if(w.clip)assert(gun.ammo<w.clip);
 }
}
for(const key in catalogue)assert(damage(weapon(key),3,false,fixed(4)).raw>0);
assert.deepEqual(check(40,80,70),{ok:true,target:100,deg:4,roll:70});
assert.equal(check(40,-60,1).ok,false);
assert.equal(check(100,20,96,true).ok,false);
assert.deepEqual([2,49,50,200,201,300,301].map(m=>rangeMod(m,100)),[30,10,0,0,-10,-10,-30]);
assert.deepEqual([100,1,10,37].map(swapDigits),[100,10,1,73]);
{
 const v=make('russ');
 assert.deepEqual([1,20,21,60,61,80,81,100].map(n=>locate(v,'front',n).loc),['motive','motive','hull','hull','weapon','weapon','turret','turret']);
 assert.equal(locate(v,'rear',72).loc,'hull');
 assert.equal(locate(v,'rear',89).ap,40);
 assert.equal(locate(make('sentinel'),'rear',89).loc,'hull');
 for(const loc of ['motive','weapon','hull','turret']){
  for(let n=1;n<=10;n++){
   const a=make('russ'),hit=locate(a,'front',loc),notes=[];
   critical(a,hit,n,'测试',notes,fixed(1));
   assert(notes.some(line=>line.value===n),loc+' '+n);
   if(n===10)assert(loc==='motive'?a.flipped:a.exploded);
  }
 }
}
{
 const a=make('chimera'),b=make('russ'),w=a.weapons[0],notes=[];
 // Errata v1.0: independent 8–24 rolls for every successive hit.
 fire(a,w,b,p({mode:2,roll:23,extraLocations:'07 69 96',damageDice:'1 2 3 4 5 6 7 8'}),notes,sequence());
 const hits=notes.filter(s=>typeof s==='string'&&s.startsWith('第 '));
 assert.equal(hits.length,4);
 assert.match(hits[0],/反转 32.*车体/);assert.match(hits[1],/另掷 7.*动力系统/);
 assert.match(hits[2],/另掷 69.*武器/);assert.match(hits[3],/另掷 96.*炮塔/);
 assert.equal(w.ammo,95);assert.equal(a.crew[0].left,1);
 assert.throws(()=>fire(a,w,b,p({mode:2}),[]),/已攻击/);
 begin(a);
 fire(a,w,b,p({mode:2,roll:100}),[]);
 assert.equal(w.status,'jam');
 begin(a);act(a,p({action:'clear',roll:10}),[]);assert.equal(w.ammo,0);
 begin(a);act(a,p(),[]);assert.equal(w.loading,2);
 begin(a);act(a,p(),[]);assert.equal(w.ammo,100);
}
{
 const v=make('russ'),notes=[];
 apply(v,locate(v,'front','hull'),40,0,true,notes,sequence());
 assert.equal(v.si,55);assert.equal(v.crit,0);
 apply(v,locate(v,'front','hull'),42,3,true,notes,sequence(5,8));
 assert.equal(v.si,50);assert.equal(v.crit,0);assert.equal(v.ap.front,32);
 apply(v,locate(v,'front','hull'),85,0,false,notes);
 assert.equal(v.si,0);assert.equal(v.crit,2);assert(v.leak);
 apply(v,locate(v,'rear','motive'),21,0,false,notes,fixed(7));
 assert.equal(v.crit,3);assert.equal(v.speed,9);
 repair(v,p({job:'impaired',roll:2}),[]);assert.equal(v.speed,12);
 assert(!repairPlan(v,p()).possible);
 repair(v,p({job:'crit',roll:2}),[]);assert.equal(v.crit,2);
}
{
 const v=make('sentinel'),t=make('russ');
 assert(canJink(v));assert(!canJink(t));
 assert.equal(moveInfo(v,p(),t).max,20);assert.equal(moveInfo(v,p({move:'full'}),t).max,30);
 assert(moveInfo(v,p({move:'ram'}),t).err);assert(moveInfo(make('demo'),p({move:'floor'}),v).err);
 manoeuvre(t,p(),v,[]);assert.equal(t.moved,12);assert(canJink(t));
 begin(t);assert.equal(t.prev,-10);
 const notes=[];
 fire(v,v.weapons[0],t,p({mode:2,roll:15}),notes,fixed(2));
 assert(!canJink(t));assert(shotInfo(t,t.weapons[0],v,p({who:2})).mods.上次移动===-10);
 const a=make('tauros');
 manoeuvre(a,p({move:'floor',roll:35}),t,[]);
 assert.equal(a.evade,-20);assert.equal(a.moved,80);
 const b=make('russ');manoeuvre(b,p({move:'ram',roll:1}),v,[],fixed(1));
 assert.equal(v.si,3);assert.equal(b.si,55);
}
{
 const a=make('russ'),driver=a.crew[a.driver],b=make('sentinel');
 driver.gunner=driver.extinguish=true;
 manoeuvre(a,p({move:'full'}),b,[]);
 assert.equal(driver.left,0);
 fire(a,a.weapons[0],b,p({helper:true,roll:32,jink:true,jinkRoll:1}),[],fixed(1));
 assert(b.jinked&&driver.usedHelper);assert.equal(b.si,b.max);
 a.fire=true;assert.throws(()=>act(a,p({action:'order'}),[]),/战友/);
 begin(a);act(a,p({action:'order'}),[]);assert(!a.fire&&a.scorched);
}
{
 const a=make('bike'),b=make('trukk');
 manoeuvre(a,p({move:'raid',roll:20,retreat:true}),b,[]);
 assert.equal(a.moved,36);assert.equal(a.crew[0].left,0);
 const chase=p({move:'chase',distance:150,roll:15,otherRoll:60});
 manoeuvre(a,chase,b,[]);assert.equal(chase.distance,90);
 manoeuvre(a,p({move:'chase',roll:99,otherRoll:13}),b,[]);
 assert(a.exploded&&!b.exploded);
 const h=make('hellhound');h.weapons[0].ammo=1;
 fire(h,h.weapons[0],b,p({distance:25,damageDice:'9 6'}),[],sequence());
 assert.equal(h.weapons[0].status,'jam');assert(!h.volatile);
 assert.equal(b.si,21);
}
{
 const a=make('bane'),b=make('russ'),notes=[];
 fire(a,a.weapons[0],b,p({who:2,coax:true,coaxRoll:25,roll:12}),notes,fixed(2));
 assert(notes.some(s=>s.includes('引导命中')));assert.equal(a.crew[2].left,0);
 assert.equal(a.weapons[1].ammo,19);assert.equal(a.weapons[0].ammo,11);
 const v=make('exec');
 fire(v,v.weapons[0],b,p({who:2,maximal:true,roll:11}),[],fixed(1));
 assert.equal(v.weapons[0].ammo,47);begin(v);assert(v.weapons[0].cool);
 begin(v);assert(!v.weapons[0].cool);
 v.fire=true;endRound(v,[],sequence(9,2));assert.equal(v.crit,4);
 assert.equal(grade(v),'危损');
 const other=make('trukk');other.si=3;assert.equal(grade(other),'轻损');
 assert.equal(repairPlan(other,p()).time,16);
}
console.log('OW vehicle rules passed · '+(Object.keys(blueprints).length-1)+' presets, '+(Object.keys(catalogue).length-1)+' weapons, 40 critical effects');
