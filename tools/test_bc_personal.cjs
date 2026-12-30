'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../battle/bc-combat.js');
const scene=()=>{
  const units=R.sample(),[m,h,b,mob,v]=units;
  const plan=(a,w,d,p={})=>R.plan(units,a,w,d,{mode:'single',distance:20,...p});
  const fire=(a,w,d,p={})=>R.attack(units,a,w,d,{mode:'single',distance:20,roll:1,damageRolls:'8 '.repeat(50),...p});
  return {units,m,h,b,mob,v,plan,fire};
};
test('D100, success levels and reversed locations incl. English table 7–3 legs',()=>{
  assert.equal(R.test(40,90,40).dos,7);
  assert.equal(R.test(40,-90,1).ok,true);
  assert.equal(R.test(55,60,'00').ok,false);
  assert.equal(R.location(17),'rightLeg');
  assert.equal(R.location(68),'leftLeg');
  assert.equal(R.location(10),'head');
  assert.equal(R.location(2),'rightArm');
  assert.deepEqual(Array.from({length:7},(_,i)=>R.hitLocation('leftLeg',i)),['leftLeg','leftLeg','body','rightArm','head','body','body']);
  assert.throws(()=>R.die('91',10),/骰点/);
});
test('all weapons and adversaries have valid damage and usable modes',()=>{
  const {units,m,b}=scene();
  assert.ok(R.presets.length>100&&R.adversaries.length>=13);
  for (const w of [...R.presets,...R.adversaries.flatMap(u=>u.weapons)].map(R.weapon)) {
    assert.ok(R.parseDamage(w.damage).count>=1,w.name);
    const modes=R.modeList(w);
    assert.ok(modes.length,w.name);
    for(const mode of modes) assert.ok(Number.isFinite(R.plan(units,m,w,b,{mode}).target),w.name);
  }
});
test('initiative takes best alternative stat, formation, paranoia, human bonus and Infamy 10',()=>{
  const {units,h,m,b}=scene();
  assert.equal(R.initiative(h,units,10),15);
  h.talents='战斗感官、闪电反射、偏执';
  h.per=61;
  assert.equal(R.initiative(h,units,1,7),17);
  m.talents='战斗队列';m.int=70;
  assert.equal(R.initiative(h,units,10,10),22);
  assert.equal(R.initiative(m,units,10),18);
  assert.equal(R.initiative(b,units,10),13);
  m.retired=true;R.beginTurn(m);
  assert.equal(m.spent,2);assert.equal(m.reactions,0);
  assert.throws(()=>R.spend(m,'run',2,true),/退场/);
  for(const [a,d] of [[m,b],[b,m]]) assert.throws(()=>R.attack(units,a,a.weapons[0],d,{mode:'single',override:true}),/退场/);
});
test('burst allocation, ammo, TB override, and only one Attack per turn',()=>{
  const {m,b,h,fire}=scene();
  const r=fire(m,m.weapons[0],b,{mode:'semi',roll:12,tb:8,extras:[{id:h.id,count:1}]});
  assert.match(r.lines.join(),/初始命中 3 击/);
  assert.equal(m.spent,1);assert.equal(m.weapons[0].ammo,21);
  assert.equal(b.wounds,10-2*9);assert.equal(b.tb,3);assert.equal(h.wounds,10-14);
  assert.throws(()=>fire(m,m.weapons[0],b),/已执行/);
});
test('full-auto is half, jams at 94. Charge +20 and Swift/Lightning cap at WS bonus',()=>{
  const {m,b,h,fire,plan}=scene();
  const [auto]=h.weapons,sword=m.weapons[1];
  assert.equal(plan(h,auto,b,{mode:'auto'}).cost,1);
  fire(h,auto,b,{mode:'auto',roll:94});assert.equal(auto.jammed,true);
  assert.equal(plan(m,sword,b,{mode:'charge'}).target,m.ws+20);
  assert.match(fire(m,sword,b,{mode:'lightning'}).lines.join(),/初始命中 4 击/);
  R.beginTurn(m);
  assert.match(fire(m,sword,b,{mode:'swift'}).lines.join(),/初始命中 3 击/);
});
test('Legion gear, Force, daemonic TB, variable laser, Felling',()=>{
  const {m,b,h,plan,fire}=scene();
  assert.equal(plan(h,m.weapons[0],b).target,h.bs);
  const laser=plan(h,h.weapons[1],b,{las:2});assert.equal(laser.ammo,4);
  m.pr=4;b.daemon=3;b.tb=8;
  const force=R.weapon({damage:'1d10',pen:0,qualities:'Force, Felling (2)'});
  const c=plan(m,force,b);assert.equal(c.damage,4);assert.equal(c.pen,4);
  fire(m,force,b);assert.equal(b.wounds,1);
});
test('Zealous Hatred, True Grit, degrading cover, minor NPCs',()=>{
  const a=R.actor({wounds:1,talents:'皮糙肉厚'}),def={cover:3,parts:['body'],furyRolls:[4]};
  const x=R.soak(a,'body',{damage:13,fury:true},4,def);
  assert.equal(x.loss,4);assert.equal(x.crit,3);assert.equal(x.fury,4);assert.equal(def.cover,2);
  const b=R.actor({minor:true});R.soak(b,'head',{damage:9,fury:true},0,{});
  assert.equal(b.dead,true);
});
test('force field overload and terminator restriction',()=>{
  const {m,b,fire}=scene();b.shield=35;
  fire(m,m.weapons[0],b,{shieldRoll:2});assert.equal(b.wounds,10);assert.equal(b.overloaded,true);
  R.beginTurn(m);b.terminator=true;
  fire(m,m.weapons[0],b,{reaction:'dodge',reactRoll:1});assert.equal(b.wounds,-4);assert.equal(b.reactions,1);
});
test('horde magnitude, morale and optional mixed warbands',()=>{
  const {m,h,mob,plan,fire}=scene();
  assert.equal(plan(mob,mob.weapons[0],m).hordeDice,2);
  assert.equal(plan(mob,mob.weapons[0],h,{mixed:true}).hordeDice,0);
  fire(m,m.weapons[0],mob,{mode:'semi'});assert.equal(mob.wounds,26);
  R.lose(mob,4);assert.equal(mob.morale,true);R.morale(mob,0,1);assert.equal(mob.broken,false);
  R.lose(mob,16);R.morale(mob,0,1);assert.equal(mob.broken,true);
});
test('minion interception and Loyalty test',()=>{
  const {units,m,v,b,fire}=scene();
  fire(b,b.weapons[0],m,{interceptors:[{id:v.id,roll:1}]});
  assert.equal(m.wounds,19);assert.ok(v.wounds<v.maxWounds);
  R.loyalty(units,v,'危险',0,100);assert.equal(v.disobedient,true);
});
test('grapple state is bilateral, frenzy and fear consequences',()=>{
  const {m,b,fire}=scene();
  fire(m,m.weapons.at(-1),b,{grapple:true});
  assert.equal(b.grapple,m.id);assert.equal(m.grapple,b.id);assert.equal(m.control,true);
  assert.throws(()=>R.spend(b,'run',2),/擒抱/);R.release(m,b);
  R.frenzy(m,true);assert.equal(m.tb,9);assert.equal(R.fear(m,4,0,100,80).shock,0);
  R.calm(m,1);assert.equal(m.tb,8);assert.equal(m.ws,46);
  const fear=R.fear(m,4,0,100,80);assert.equal(m.disorder,true);assert.match(fear.text,/精神障碍/);
});
test('FAQ p.6: Swift attack, lightning claw: 4 DoS gives 3 hits of 1d10+10+SB',()=>{
  const {m,b,fire}=scene(),claw=R.weapon(R.presets.find(w=>w.name==='闪电爪'));
  const r=fire(m,claw,b,{mode:'swift',roll:16});
  assert.match(r.lines.join(),/初始命中 3 击/);
  assert.match(r.lines.join(),/\[8\]\+20 = 28/);
});
test('parry weapon balance, power field destruction, unwieldy restriction',()=>{
  const {m,b,fire}=scene(),power=R.weapon({melee:true,qualities:'能量场，平衡'});
  assert.equal(R.parryMod(power),10);assert.equal(R.parryMod({qualities:'沉重'}),null);
  assert.equal(R.parryMod({qualities:'不平衡'}),-10);assert.equal(R.parryMod({qualities:'防御'}),15);
  const r=fire(m,power,b,{reaction:'parry',parryWeapon:1,reactRoll:21,breakRoll:75});
  assert.match(r.lines.join(),/可能被摧毁/);assert.equal(b.wounds,10);
});
test('Snare, crippling and action lock',()=>{
  const {m,b,fire}=scene();
  fire(m,R.weapon({damage:'1d10+3',qualities:'残缺（5），捕网（1）'}),b,{snareRoll:30});
  assert.equal(b.cripple,5);assert.equal(b.snared,true);
  assert.throws(()=>R.spend(b,'move',1),/缠绕/);
  R.spend(b,'escape',0);
});
test('feint bypasses parry for immediate melee attack only',()=>{
  const {m,b,fire}=scene();
  R.manoeuvre(m,b,{move:'feint',roll:1,other:100});
  assert.equal(m.feinted,b.id);
  fire(m,m.weapons[1],b,{reaction:'parry',reactRoll:1});
  assert.equal(m.feinted,'');assert.equal(m.spent,2);
  assert.equal(b.reactions,1);assert.ok(b.wounds<10);
});
test('knock-down, manoeuvre, stun and action limits',()=>{
  const {m,b,fire}=scene();
  R.manoeuvre(m,b,{move:'down',slam:true,roll:1,other:100,damage:10});
  assert.equal(b.prone,true);assert.equal(b.fatigue,1);
  assert.throws(()=>fire(m,m.weapons[1],b),/已执行/);
  R.beginTurn(m);
  const r=R.manoeuvre(m,b,{move:'push',roll:1,other:100});
  assert.match(r.lines.join(),/移动 1 米/);
  R.beginTurn(m);
  R.manoeuvre(m,b,{move:'stun',roll:1,damage:9});
  assert.equal(b.stunned,true);assert.equal(b.fatigue,2);assert.equal(m.spent,2);
});
