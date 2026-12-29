// Run with node --test tools/test_dw_horde.cjs. No browser or random rolls.
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
require('../battle/dw-horde.js');
const H=globalThis.DWHorde;
const horde=(hp=40,...traits)=>H.normalize({id:1,kind:'horde',max:hp,hp,wp:35,traits,talents:[]});
const marine=(...talents)=>({id:2,kind:'marine',talents});

test('Core pp. 359–360, 364, 371–372, 376 — editable templates, separate SB and unified armour',()=>{
  const units=H.presets();
  assert.equal(units.length,5);
  for(const [i,u] of units.entries()){
    assert.equal(u.kind,'horde');
    assert.equal(u.hp,u.max);
    assert.equal(u.head,u.body);
    assert.equal(u.arm,u.leg);
    assert.equal(u.arm,u.body);
    const melee=u.weapons.find(w=>w.melee);
    const flat=Number(melee.damage.split('+')[1]||0);
    assert.equal(flat+u.sb,[3,6,5,3,6][i]);
  }
  units[0].traits.length=0;
  assert.equal(H.presets()[0].traits[0],'血潮狂乱');
});

test('Table 13–1 — hit modifiers, GM override and additional damage cap',()=>{
  assert.deepEqual([30,60,90,120,140].map(m=>H.profile(horde(m)).size),[30,40,50,60,60]);
  const u=horde(30);
  u.horde.size=0;
  assert.equal(H.profile(u).size,0);
  assert.deepEqual([9,10,19,20,30,120].map(m=>H.profile(horde(m)).damageDice),[0,1,1,2,2,2]);
  const claws=horde(20,'碾压之势','Brutal Charge');
  assert.equal(H.profile(claws,{melee:true,charge:true}).damageDice,4);
  assert.equal(H.profile(claws,{melee:true}).damageDice,3);
  assert.equal(H.profile(claws).damageDice,2);
  H.damage(claws,1);
  assert.equal(H.profile(claws,{melee:true}).damageDice,1);
});

test('Core p. 360 — distinct melee allocations, shots and turn reset survive reload',()=>{
  let u=horde(25,'Fire Drill','迅捷攻击');
  const a=marine(),b={...a,id:3};
  H.spend(u,a,false);
  H.spend(u,a,true);
  assert.equal(H.canMelee(u,a),true);
  H.spend(u,a,true);
  u=H.normalize(JSON.parse(JSON.stringify(u)));
  assert.equal(H.canMelee(u,a),false);
  assert.equal(H.canMelee(u,b),true);
  assert.equal(H.canMelee(u,u),false);
  assert.equal(H.profile(u).remaining,2);
  H.spend(u,b,false);
  H.spend(u,b,false);
  assert.equal(H.profile(u).remaining,0);
  H.begin(u);
  assert.equal(H.canMelee(u,a),true);
  assert.equal(H.profile(u).remaining,3);
});

test('Core p. 359 and Errata p. 6 — X adds only one extra hit after all Blast hits',()=>{
  const target=horde();
  const weapon={type:'X',qualities:'爆炸（4）、毁灭（2）'};
  const base={target,weapon,hits:2};
  const hits=H.hits(base).hits;
  assert.equal(hits,9);
  assert.equal(H.loss({weapon,hits,damaging:5}),5+9*2);
  assert.equal(H.hits({...base,hits:0}).hits,0);
  assert.equal(H.hits({...base,target:marine()}).hits,2);
  assert.equal(H.hits({target,weapon:{type:'X'},hits:4}).hits,5);
  assert.equal(H.loss({weapon:{name:'地狱火弹'},hits:3,damaging:2}),5);
  assert.equal(H.loss({hits:1,damaging:0}),0);
});

test('Core pp. 115, 127, 129, 359–360 — flame, melee and magnitude multipliers',()=>{
  const target=horde();
  const fire={attacker:marine('净化与焚烧','钢铁风暴'),target,weapon:{qualities:'火焰',range:10},hits:1,flameRoll:2,cleanseRoll:4};
  assert.equal(H.hits(fire).hits,9);
  assert.equal(H.loss({...fire,damaging:3,extra:2}),10);
  const blade={attacker:marine('死亡旋风'),target,weapon:{melee:true,qualities:'Power Field'},dos:5,hits:1};
  assert.equal(H.hits(blade).hits,4);
  assert.equal(H.hits({...blade,attacker:{kind:'npc'}}).hits,2);
  assert.equal(H.loss({...blade,damaging:4}),8);
  const bolter={attacker:marine('Storm of Iron','Death is Joy'),hits:3,damaging:2};
  assert.equal(H.loss({...bolter,mode:'full'}),6);
  assert.equal(H.loss({...bolter,mode:'semi'}),6);
  assert.equal(H.loss({...bolter,mode:'single'}),3);
});

test('Core p. 360 — 25% loss counts per acting turn, pending only when the horde acts',()=>{
  const u=horde(40);
  H.damage(u,6,'1-a');H.damage(u,6,'1-b');
  assert.equal(H.profile(u).queued,false);
  H.damage(u,3,'1-b');
  assert.equal(H.profile(u).queued,true);
  assert.equal(H.profile(u).pending,false);
  H.damage(u,1,'2-c');
  H.begin(u);
  assert.equal(u.horde.lastLost,16);
  assert.equal(H.profile(u).pending,true);
  assert.match(H.morale(u,35),/维持阵形/);
  assert.equal(H.profile(u).queued,false);
  H.damage(u,14);
  assert.equal(H.profile(u).broken,false);
  assert.match(H.morale(u,26),/失败/);
  assert.equal(H.profile(u).broken,true);
  const v=horde();
  H.damage(v,31);
  assert.equal(H.profile(v).broken,true);
  assert.equal(H.damage(v,99),9);
  assert.equal(H.status(v),'规模耗尽');
});

test('Errata p. 3 — Disciplined postpones penalties and replaces immediate break',()=>{
  let u=horde(40,'纪律严明');
  H.damage(u,21);
  H.begin(u);
  assert.match(H.morale(u,35),/维持阵形/);
  H.damage(u,10);
  assert.equal(H.profile(u).broken,false);
  H.begin(u);
  assert.equal(H.profile(u).pending,true);
  assert.match(H.morale(u,25),/维持阵形/);
  u=H.normalize(JSON.parse(JSON.stringify(u)));
  H.begin(u);
  assert.equal(H.profile(u).pending,false);
  H.damage(u,1);
  assert.equal(H.profile(u).queued,false);
  H.damage(u,2);
  H.begin(u);
  assert.equal(H.profile(u).pending,true);
  assert.match(H.morale(u,26),/失败/);
});

test('Core pp. 130–132 and Errata p. 6 — blood frenzy, fearless and fighting withdrawal',()=>{
  const u=horde(40,'Blood Soaked Tide');
  H.damage(u,31);
  assert.equal(H.profile(u).broken,false);
  assert.equal(H.profile(u).frenzy,true);
  assert.match(H.morale(u,100),/无畏/);
  const v=horde(40,'Fearless');
  H.damage(v,39);
  assert.equal(H.profile(v).broken,false);
  assert.equal(H.profile(v).queued,false);
  const w=horde(30,'战斗撤退');
  H.morale(w,99);
  assert.equal(H.profile(w).remaining,3);
  assert.equal(H.canMelee(w,marine()),false);
});

test('Errata p. 6 — WP plus magnitude and severity, fear immunity, no shock roll',()=>{
  const u=horde(30);
  assert.match(H.fear(u,45,3),/通过/);
  assert.match(H.fear(u,46,3),/溃散/);
  for(const trait of ['Fear (2)','Fearless','恐惧（1）','血潮狂乱','泰伦虫族']){
    assert.match(H.fear(horde(10,trait),99,4),/免疫/);
  }
  assert.match(H.fear(horde(120),96,1),/失败/);
});

test('Core pp. 248–249, 359 — pin, recover and automatic release',()=>{
  const u=horde(20);
  assert.match(H.pin(u,35),/抵抗成功/);
  assert.match(H.pin(u,36),/受压制/);
  assert.equal(H.profile(u).pinned,true);
  assert.match(H.pin(u,36,'escape'),/受压制/);
  assert.match(H.pin(u,65,'safe'),/解除压制/);
  H.pin(u,99);H.pin(u,99,'engaged');
  assert.equal(H.profile(u).pinned,false);
  const swarm=H.presets()[2];
  assert.match(H.pin(swarm,99),/免疫/);
  swarm.horde.synapse=false;
  assert.equal(H.profile(swarm).frenzy,true);
});

test('Mark of the Xenos pp. 132–134 — simplified clash, formation and fire control',()=>{
  const u=horde(40,'Focused Fire','Volley Fire','Tactical Formation'),v=horde(20);
  assert.equal(H.profile(u).ranged,5);
  assert.equal(H.profile(u).bsBonus,30);
  assert.equal(H.hits({target:u,weapon:{qualities:'Blast (4)'},hits:1}).hits,3);
  assert.equal(H.hits({target:u,weapon:{qualities:'Blast (1)'},hits:1}).hits,1);
  assert.deepEqual(H.clash(u,v,[1,2,3],[4,4]),{left:10,right:10,loss:0,loser:null});
  assert.deepEqual(H.clash(u,v,[3,4],[6,7]),{left:11,right:15,loss:4,loser:u});
});

test('Core pp. 188, 239, 244, 255 — reference rolls match the terminal and corrected print ranges',()=>{
  const fs=require('node:fs');
  const vm=require('node:vm');
  const sandbox={window:{}};
  vm.runInNewContext(fs.readFileSync(require.resolve('../tables/deathwatch.js'),'utf8'),sandbox);
  const index=sandbox.window.tableLibrary;
  const rows=key=>index.find(t=>t.key===key).rows.slice(1);
  require('../battle/rt-engine.js');
  require('../battle/dw-engine.js');
  const E=globalThis.DWEngine;
  const limbs={head:'头部',rightArm:'右臂',leftArm:'左臂',body:'躯干',rightLeg:'右腿',leftLeg:'左腿',arm:'手臂',leg:'腿部'};
  const locations=rows('location');
  for(let d=1;d<=100;d++){
    const reversed=d%10*10+Math.floor(d%100/10)||100;
    const expected=reversed<=10?'头部':reversed<=20?'右臂':reversed<=30?'左臂':reversed<=70?'躯干':reversed<=85?'右腿':'左腿';
    const lookup=locations.find(([range])=>{
      const [lo,hi]=range.split('-').map(Number);
      return reversed>=lo&&reversed<=(hi||100);
    });
    assert.equal(lookup[1],expected);
    assert.equal(limbs[E.hitLocation(d)],expected);
  }
  for(const first of ['head','rightArm','leftArm','body','rightLeg','leftLeg']){
    const row=rows('multiple').find(r=>r[0]===limbs[E.region(first)]);
    for(let i=0;i<10;i++)assert.equal(limbs[E.region(E.part(first,i))],row[Math.min(i,5)]);
  }
  assert.match(rows('perils').find(r=>r[0]==='83-86')[1],/^迷失亚空间/);
  assert.match(index.find(t=>t.id==='topic036-2-4').rows[4][1],/炸飞1D5米/);
});
