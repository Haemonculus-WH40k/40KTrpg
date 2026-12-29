// node --test tools/test_dw_chapters.cjs  (no generator or PDF dependency)
'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
for(const file of ['rt-engine','dw-engine','dw-founding','dw-honour','dw-abilities','dw-squad'])require('../battle/'+file+'.js');
const A=DWAbilities,Q=DWSquad;
const names='黑色圣堂 圣血天使 暗黑天使 太空野狼 风暴守望者 极限战士 帝国之拳 钢铁之手 暗鸦守卫 火蜥蜴 白疤 白色执政官 黑色执政官 死亡铸造者 创世战团 奉献者 救赎天使 赦罪天使 恸哭者 饮血者 血骑士 多恩之锤 征服者 血鸦 红蝎 游侠战士 撕肉者 绯红之拳 咆哮狮鹫 新星战士 猛禽 噬人鲨 圣典战团 猩红天使 血色天使 朱红天使 复仇天使 卡利班门徒 圣约守护者 末日之鹰 火焰天使 银色颅骨 渡鸦骑士 美杜莎之子 火鹰 星辰之爪 驱魔者 火焰领主 牛头人 星辰幻影 入侵者'.split(' ');
Object.assign(globalThis,{
  sign:n=>n>=0?'+'+n:String(n),log:()=>{},
  int:(v,d=0,min=-9999,max=9999)=>v!==''&&Number.isFinite(+v)?Math.min(max,Math.max(min,Math.trunc(+v))):d,
  find:id=>state.units.find(u=>u.id===+id),active:()=>find(state.actor)
});
function encounter(chapter,other=chapter,rank=5){
  const marine=(id,c)=>({kind:'marine',chapter:c,id,rank,used:0,hp:16,max:16,fel:45,wp:52,int:54,t:47,fate:1,mode:'solo'});
  const a=marine(1,chapter),b=marine(2,other),t={id:3,kind:'npc',name:'敌人',hp:8,max:12};
  globalThis.state={actor:1,round:1,units:[a,b,t]};
  Q.normalize(state);
  Q.startMission(a,'none',12,'','','');
  return [a,b,t,state.squad];
}
test('generator chapter coverage, aliases, all ranks and citations',()=>{
  assert.deepEqual(new Set(Object.values(A.chapters).map(c=>c.name)),new Set(names));
  assert.equal(A.chapter({chapter:'自设战团'}),'');
  for(const [key,c] of Object.entries(A.chapters)){
    for(const label of [c.name,c.en,...c.aliases||[]])assert.equal(A.chapter({chapter:label}),key,label);
    assert.ok(c.solo.length&&c.source);
    for(const type of ['solo','tactics']){
      assert.equal(new Set(c[type]).size,c[type].length);
      for(const id of c[type]){
        const p=A[type][id];
        assert.ok(p.chapter&&p.name,id);
        if(p.en)assert.match(p.source,/\d/);
        for(let r=1;r<=8;r++){
          const effects=p.text(r,{fel:40});
          assert.ok(effects.length>4);
          assert.doesNotMatch(effects,/NaN|undefined/);
          assert.ok(A.actionOf(p,r));
          if(type==='tactics')assert.ok(A.costOf(p,r)>=0);
        }
      }
    }
  }
});
test('inherited abilities and chapter identity remain distinct',()=>{
  const [a,b,t,s]=encounter('白色执政官','极限战士');
  assert.equal(Q.estimate(a).total,Q.estimate(b).total);
  assert.ok(A.hasSolo(a,'student')&&A.hasTactic(a,'coordinated'));
  assert.ok(A.hasSolo({chapter:'征服者'},'zeal'));
  assert.ok(A.hasTactic({chapter:'多恩之锤'},'breach'));
  assert.ok(A.hasSolo({chapter:'美杜莎之子'},'eyesFate'));
  assert.ok(A.hasSolo({chapter:'美杜莎之子',chapterPath:'hands'},'weakness'));
  assert.equal(A.costOf(A.tactics.charge,3,{chapter:'撕肉者',chapterPath:'blood'}),1);
  Q.tryEnter(a,'full',0,[2]);Q.begin(a);a.used=0;
  assert.equal(Q.useTactic(a,'coordinated',[b.id]),undefined);
  assert.deepEqual(s.running[0].with,[a.id]);
  Q.committed(a,t,'single',1);
  Q.begin(b);
  assert.equal(Q.modifiers(a,t,{},'single',0).damage,5);
  Q.begin(a);
  assert.equal(Q.modifiers(a,t,{},'single',0).damage,0);
});
test('situational modifiers apply only against matching targets and in solo mode',()=>{
  const [a,b,t]=encounter('钢铁之手');
  assert.match(Q.useSolo(a,'weakness'),/敌人/);
  assert.equal(Q.useSolo(a,'weakness',false,t.id),undefined);
  const fx=(target,flags={})=>Q.modifiers(a,target,{melee:true},'charge',0,flags);
  assert.equal(fx(t).damage,3);assert.equal(fx(t).hit,10);
  assert.equal(fx(b).damage,0);
  a.mode='squad';assert.equal(fx(t).damage,0);
  a.mode='solo';a.chapter='绯红之拳';Q.normalize(state);
  assert.equal(fx(t,{ork:true}).pen,4);
  assert.equal(fx(t).halfTB,false);
  a.chapter='暗鸦守卫';a.rank=7;
  assert.equal(fx(t,{surprised:true}).pen,4);
  a.chapter='撕肉者';assert.equal(fx(t).damage,2);
  a.chapter='白疤';assert.equal(fx(t,{unaware:true}).hit,10);
});
test('burst success degrees, expiry on confirmation and rank-scaled costs',()=>{
  const [a,b,t]=encounter('暗黑天使');
  Q.useSolo(a,'stormVengeance');
  const w={name:'test',qualities:'',full:5};
  const mod=()=>Q.modifiers(a,t,w,'full',0);
  assert.equal(mod().dodge,-20);
  const check=roll=>DWEngine.attack({w,base:50,mod:0,roll,mode:'full',degree:mod().degree});
  assert.equal(check(50).hits,3);
  assert.equal(check(60).hits,0);
  Q.committed(a,t,'full',0);
  assert.equal(mod().degree,0);
  const order=A.tactics.codexManoeuvres;
  assert.equal(A.costOf(order,6),3);
  assert.equal(A.costOf(order,5),4);
  assert.equal(A.actionOf(order,4),'半动作');
});
test('combat effect stays active across turns and clears on encounter reset',()=>{
  const [a,b,t,s]=encounter('钢铁之手');
  a.mode=b.mode='squad';
  Q.useTactic(a,'ironStrength',[2]);
  Q.begin(t);
  assert.equal(Q.modifiers(t,b,{},'single',0).tb,4);
  assert.equal(Q.modifiers(t,b,{melee:true},'single',0).tb,0);
  Q.resetPeriod('combat');
  assert.equal(s.running.length,0);
  assert.equal(Q.effects(b).rangedTB,0);
});
test('chapter powers with multiple uses or fate refund',()=>{
  const [a]=encounter('新星战士','白疤',3);
  for(let i=0;i<3;i++)assert.equal(Q.useSolo(a,'voidTales'),undefined);
  assert.match(Q.useSolo(a,'voidTales'),/已使用/);
  Q.resetPeriod('combat');assert.match(Q.useSolo(a,'voidTales'),/已使用/);
  Q.resetPeriod('session');assert.equal(Q.useSolo(a,'voidTales'),undefined);
  a.chapter='银色颅骨';
  Q.useSolo(a,'eyesFate',false,0,9);
  assert.equal(a.fate,2);
});
test('Foreknowledge follows the selected enemy, outcome and timing',()=>{
  const [a,b,t]=encounter('血鸦');
  Q.useSolo(a,'foreknowledge',false,t.id,0,'guard');
  assert.equal(Q.modifiers(t,a,{},'single',0).defence,20);
  assert.equal(Q.modifiers(b,a,{},'single',0).defence,0);
  Q.begin(a);
  assert.equal(Q.modifiers(t,a,{},'single',0).defence,0);
  Q.resetPeriod('combat');
  Q.useSolo(a,'foreknowledge',false,t.id,0,'cancel');
  assert.equal(a.used,1);
  assert.equal(t.reacted,true);
});
test('Novamarine laurels permit only the specific exception for Ultramarines',()=>{
  const [a,b,t,s]=encounter('新星战士','极限战士');
  s.laurels=true;a.mode=b.mode='squad';
  Q.normalize(state);
  Q.useTactic(a,'weakSpot',[b.id]);
  assert.deepEqual(s.running[0].with,[1,2]);
  s.laurels=false;Q.normalize(state);
  assert.deepEqual(s.running[0].with,[1]);
});
test('pending cohesion checks survive normalization, reload and resolution in order',()=>{
  const [a]=encounter('极限战士');
  a.mode='squad';
  for(let i=0;i<54;i++)Q.hit(a,{name:'shot '+i,qualities:'Devastating (1)'},1);
  globalThis.state=JSON.parse(JSON.stringify(state));
  Q.normalize(state);
  const queue=state.squad.pendingHits;
  assert.equal(queue.length,54);
  for(let i=0;i<54;i++){
    assert.ok(queue[0].name.includes('shot '+i+' ·'));
    Q.checkShock(1,0);
  }
  assert.equal(queue.length,0);
});
test('Exploit Weakness cannot grant permanent rerolls after the marker leaves play',()=>{
  const [a,b,t,s]=encounter('暗鸦守卫');
  a.mode=b.mode='squad';
  assert.equal(Q.useTactic(a,'exploit',[b.id]),undefined);
  const tactic=s.running[0];
  Object.assign(tactic,{marker:b.id,target:t.id});
  Q.normalize(state);
  assert.ok(Q.modifiers(a,t,{},'single',0).reroll);
  state.units=state.units.filter(v=>v!==b);
  Q.normalize(state);
  assert.ok(!Q.modifiers(a,t,{},'single',0).reroll);
  assert.equal(tactic.target,undefined);
  assert.equal(s.running[0],tactic);
});
