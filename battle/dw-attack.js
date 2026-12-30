/* Deathwatch. An attack roll is a proposal until the GM applies it. */
window.DWAttack=(()=>{
  'use strict';
  const labels={head:'头部',body:'躯干',rightArm:'右臂',leftArm:'左臂',rightLeg:'右腿',leftLeg:'左腿',arm:'手臂',leg:'腿部'};
  const sides=Object.entries(labels).slice(0,6);
  const horde=u=>u?.kind==='horde';
  const has=(u,re)=>re.test([u.ability,...u.traits,...u.talents].join(' '));
  const bolter=(u,w)=>u.mode==='solo'&&!w.melee&&has(u,/精通爆[弹矢]枪|爆[弹矢]枪精通|bolter mastery/i)&&/爆[弹矢]|bolt/i.test(w.modelName||w.name);
  const flame=w=>/火焰|喷火|flame/i.test(w.qualities);
  const hasAcc=w=>/精准|精确|准确|accurate/i.test(w.qualities)&&!/不精|不准|inaccurate/i.test(w.qualities);
  const list=xs=>xs.length?'<p class="note">'+xs.map(x=>esc(x)).join('　·　')+'</p>':'';
  const roll=(id,s=100)=>str(id)?num(id):die(s);
  const combo=u=>has(u,/闪电攻击|闪电连击|lightning attack/i)?3:has(u,/迅捷攻击|迅捷连击|swift attack/i)?2:1;
  const modes={multi:['多重攻击',0,2],follow:['继续连击',0,0],single:['标准攻击',0,1],semi:['半自动',10,2],full:['全自动',20,2],charge:['冲锋',10,2],allout:['全力攻击',20,2],guard:['谨慎攻击',-10,2],called:['指定部位',-20,2]};
  const autoStable=u=>has(u,/自动稳定|自动稳固|auto.?stabili[sz]ed/i);
  function available(u,w){
    if(w.melee)return horde(u)?['single','charge']:[...u.follow?['follow']:[],'single','charge','allout','guard','called',...combo(u)>1&&!u.follow?['multi']:[]];
    if(flame(w))return ['single'];
    return [...w.single?['single']:[],...w.semi?['semi']:[],...w.full?['full']:[],...w.single&&!horde(u)?['called']:[]];
  }
  const actionCost=(u,k)=>autoStable(u)&&['semi','full'].includes(k)?1:modes[k][2];
  function draw(u){
    $('stage').dataset.support=JSON.stringify(state.squad.running);
    const h=horde(u),p=h?DWHorde.profile(u):null,effects=DWSquad.effects(u),others=rivals();
    const bar='<div class="stats"><b>'+esc(h?'规模 '+u.hp+' / '+u.max:[u.chapter,u.specialty||DWCombat.mode(u)].filter(Boolean).join(' · '))+'</b>'+
      (h?'剩余射击 '+p.remaining+' / '+p.ranged:'承伤 '+u.hp+' / '+u.max+(effects.temp?'　临时 +'+effects.temp:'')+
      '　'+DWCombat.actions(u)+'　'+(u.allout?'无法防御':u.reacted?'已反应':'可反应'))+
      (u.kind==='marine'?btn('toMode',DWCombat.mode(u)+'模式 →'):h?btn('toMode','集群 · '+DWHorde.status(u)+' →'):'')+'</div>';
    $('stage').innerHTML=bar+list(h?p.notes:effects.notes)+
      (u.ability||u.talents.length||u.traits.length||u.abilities.length?disclosure('专长与天赋'+(u.ability?' · '+esc(u.ability):''),list([...u.traits,...u.talents])+
        u.abilities.map(a=>'<p><b>'+esc(a.name)+'</b>　'+esc([a.condition,a.action,a.effect].filter(Boolean).join(' · '))+'</p>').join('')):'')+
      '<div id="dwRoll"></div><div id="preview" aria-live="polite"></div><div id="dwUtility"></div>';
    if($('toMode'))$('toMode').onclick=()=>dwNavigate(h?'horde':u.mode);
    if(!u.weapons.length||!others.length){
      $('dwRoll').innerHTML='<p class="note">'+(!u.weapons.length?'请在“属性与装备”中添加武器。':'还没有目标，请添加对手。')+'</p>'+btn('dwMissing',!u.weapons.length?'管理装备':'添加对手','primary');
      $('dwMissing').onclick=()=>$(u.weapons.length?'add':'manage').click();
      return;
    }
    const target=others.find(t=>t.id===u.target)||others.find(t=>(t.kind==='marine')!==(u.kind==='marine'))||others[0];
    $('dwRoll').innerHTML='<form id="dwForm">'+grid(pick('weapon','01　武器',u.weapons.map((w,i)=>[i,w.name+(w.clip?'　'+w.ammo+'/'+w.clip:'')+D100Kit.summary(u,w)]),u.selected,'double')+
      pick('mode','02　攻击方式',[],null,'double')+pick('target','03　目标',others.map(t=>[t.id,t.name+' · '+(horde(t)?'规模 ':'承伤 ')+t.hp]),target.id,'double')+
      pick('range','距离修正',[[0,'通常'],[30,'抵近 +30'],[10,'近距 +10'],[-10,'远距 −10'],[-30,'极远 −30']],0)+
      pick('aim','瞄准',[[0,'未瞄准'],[10,'半动作 +10'],[20,'全动作 +20']],0))+
      '<div class="dwRead" id="dwW"></div><div id="dwTarget"></div>'+
      '<div id="dwAdvanced"></div><div class="dwReady"><div id="dwSummary" class="summary"></div>'+
      '<button class="primary" id="fire">掷骰并预览 →</button></div><p class="hint">骰点留空自动掷骰，00 填 100。确认后才扣除资源。</p></form>';
    const current=()=>u.weapons[num('weapon')],enemy=()=>find(num('target'));
    const form=$('dwForm');
    function setModes(){
      const w=current();
      u.selected=num('weapon');save();
      $('mode').innerHTML=opts(available(u,w).map(k=>[k,(flame(w)?'火焰喷射':modes[k][0])+(h?'':k==='follow'?' · 剩 '+u.follow+' 击':' · '+(actionCost(u,k)===1?'半':'全')+'动作'+(k==='multi'?' × '+combo(u)+' 击':''))+
        (modes[k][1]?' '+sign(modes[k][1]):'')]),'');
      $('dwW').textContent=DWCombat.describe(w);
      $('range').disabled=w.melee||flame(w);
      $('aim').disabled=h||flame(w)||/不精|不准|inaccurate/i.test(w.qualities);
      if($('range').disabled)$('range').value=0;
      if($('aim').disabled)$('aim').value=0;
      utilities(u,w);
    }
    function config(){
      const t=enemy(),w=current(),th=horde(t),fire=flame(w),melee=w.melee;
      const size=th?DWHorde.profile(t).size:0;
      const isAlien=t.alien||has(t,/异形|泰伦|tyranid|xenos/i);
      const extraSB=melee&&!w.noSB&&/动力拳|雷锤|power fist|thunder hammer/i.test(w.modelName||w.name)?Math.floor(u.s/10):0;
      const reactions=[['none','不反应'],['dodge','闪避'],...melee?[['parry','格挡']]:[]];
      const trained=has(u,/死亡守望训练|deathwatch training/i);
      const def=t.allout?'全力攻击后无法防御':t.reacted?'已用基础反应':t.guarded?'谨慎攻击 +10':'可反应';
      $('dwTarget').innerHTML=grid(field('atkMod','GM 命中修正',0,-200,200)+
        (fire?(th?field('flameD5','火焰 d5','',1,5,'',true):rollField('avoid','避火 d100')):rollField('attackRoll','攻击 d100'))+
        (th?field('dwSize','集群体型修正',size,0,60)+field('extraMag','额外规模损失',0,0,999):
         fire?field('agMod','敏捷修正',0,-200,200)+rollField('ignite','防着火 d100'):
         pick('defense','反应 · '+(h?'集群攻击':def),reactions,'none')+rollField('defRoll','反应 d100'))+
        field('tb','目标 TB',t.tb)+field('cover','掩体 AP',0,0,200)+field('dmgMod','伤害修正',0,-200,200)+field('penMod','穿甲修正',0,-200,200))+
        '<div class="flags">'+tick('fury','正义之怒',u.kind==='marine')+
        tick('autoFury','免确认',trained&&isAlien||/易爆|volatile/i.test(w.qualities))+
        (h?'':tick('freeAttack','免费攻击'))+(state.squad.oath==='knowledge'&&u.kind==='marine'?tick('knowEnemy','知识之誓指定敌人'):'')+tick('override','GM 例外放行')+'</div>'+
        '<div id="dwCall">'+grid(pick('called','指定命中部位',sides,'head','double'))+'</div>';
      const targetFx=DWSquad.effects(t);
      const adjustSB=melee&&!w.noSB?field('dwSB','本次 SB',u.sb+extraSB+effects.sb):'';
      const solo=id=>u.mode==='solo'&&DWAbilities.hasSolo(u,id);
      const zealFlags=(u.rank>=3&&(solo('wind')||solo('shadows'))?tick('surprised','目标受突袭'):'')+
        (solo('fireBorn')?tick('fireProven','火焰降生 · 本武器久经考验(2)'):'')+
        (solo('orkSlayer')?tick('orkTarget','兽人目标',/兽人|绿皮|\bork/i.test(t.name)):'')+
        (th&&u.rank>=5&&state.squad.members[u.id]?.powers.carnage&&solo('carnage')?tick('carnageMag','杀戮 · 换为单次规模伤害'):'')+
        (melee&&['weakSpot','savageFinish'].includes(effects.tactic)?tick('outnumber','享有人数优势'):'')+
        (melee&&effects.zeal?tick('zealDaemon','正义狂热 · 恶魔目标，忽略 TB',has(t,/恶魔特质|^恶魔|daemonic/i))+
        (effects.zeal>=3?tick('zealPsy','正义狂热 · 灵能生物 +10 / +2',t.pr>0):''):'')+
        (targetFx.zeal?tick('zealResist','目标抵御恶魔或灵能攻击 TB +'+(targetFx.zeal>=5?8:4),has(u,/恶魔特质|^恶魔|daemonic/i)):'')+
        (melee&&effects.thunder?tick('thunderCall','雷霆之吼 · 单独挑战 +10'):'');
      if(zealFlags)$('dwTarget').insertAdjacentHTML('beforeend','<div class="flags">'+zealFlags+'</div>');
      const wrath=th&&melee&&u.mode==='squad'&&has(u,/怒意冲锋|愤怒袭击|愤怒降临|wrathful descent/i);
      const heavy=th&&/重型|heavy/i.test(w.category)&&has(u,/无尽毁灭|无情毁灭|unrelenting devastation/i);
      $('dwAdvanced').innerHTML=disclosure('环境、天赋与防御修正',grid(
        pick('condition','战况',[[0,'无'],[10,'优势 / 高地 +10'],[20,'眩晕 +20'],[30,'未察觉 +30'],[-10,'不利 −10'],[-20,'混战射击 / 雾 −20'],[-30,'严重不利 −30']],0,'double')+
        (th?'':field('dwSize','目标体型修正',0,-30,60)+field('defMod','防御修正',0,-200,200))+
        field('apMod','目标护甲修正',0,-200,200)+adjustSB+field('dwHits','命中数增减',0,-100,100)+
        (wrath?field('wrath','愤怒袭击 d10','',1,10,'',true):'')+(heavy?field('heavy','无情毁灭 d5','',1,5,'',true):'')+
        (fire&&th&&DWHorde.cleanse(u)?field('cleanse','净化之焰 d5','',1,5,'',true):'')+
        (!melee&&!h?field('reliability','可靠性 d10','',1,10,'',true):''))+
        '<div class="flags">'+tick('untrained','未受训')+
        (melee?'':tick('unbraced','重武器未架设'))+tick('grit','目标顽强减免致命伤',has(t,/真正的勇气|顽强|铁人|true grit/i))+
        (!th&&t.bodyTB!=null?tick('ignoreBodyTB','躯干也用本次 TB'):'')+(heavy||wrath?tick('specialMag','附加专长规模伤害',true):'')+'</div>'+
        (!th?'<p class="hint">掩体覆盖部位</p><div class="flags">'+sides.map(([k,n])=>tick('cover_'+k,n,true)).join('')+'</div>':'')+
        list([...(h&&!th?['集群攻击默认不允许闪避或格挡，特殊情况请放行。']:[]),'GM 例外可越过动作、反应、弹药与集群行动限制。免费攻击不消耗常规攻击及半动作。',...DWSquad.effects(t).notes]));
    }
    function refresh(){
      $('preview').replaceChildren();
      $('dwCall').hidden=str('mode')!=='called';
      if(['follow','multi'].includes(str('mode'))){
        $('aim').value=0;$('aim').disabled=true;
        $('freeAttack').checked=false;$('freeAttack').disabled=true;
      }else if(!h&&current().melee){
        $('aim').disabled=false;$('freeAttack').disabled=false;
      }
      if($('defRoll'))$('defRoll').disabled=str('defense')==='none';
      const x=plan(u,current(),enemy(),DWSquad.effects(u));
      $('dwSummary').innerHTML='<strong>'+(x.fire?(x.th?'火焰 · 自动命中':'目标敏捷 '+x.avoid):'检定值 '+(x.base+x.mod))+'</strong>　'+
        (x.fire?'':(x.w.melee?'WS ':'BS ')+x.base+' '+sign(x.mod)+'　')+'伤害 '+esc(x.w.damage.replace(/[+-]\d+$/,''))+((E.dice(x.w.damage).add+x.bonus)?sign(E.dice(x.w.damage).add+x.bonus):'')+
        (x.pool?' + '+x.pool+'d10':'')+'　Pen '+x.pen+list(x.notes)+(x.block?'<p class="warn">'+esc(x.block)+'</p>':'');
      $('fire').disabled=!!x.block;
    }
    form.oninput=e=>{
      if(e.target.id==='weapon'){
        // The same target keeps the GM's defence overrides across a weapon change.
        const ids=['tb','cover','apMod','dwSize','grit','ignoreBodyTB',...sides.map(([side])=>'cover_'+side)];
        const previous=ids.map($).filter(Boolean);
        setModes();config();
        for(const field of previous){
          const input=$(field.id);
          if(!input)continue;
          if(field.type==='checkbox')input.checked=field.checked;
          else input.value=field.value;
        }
      }else if(e.target.id==='target'){
        u.target=num('target');save();config();
      }
      refresh();
    };
    form.onsubmit=e=>{
      e.preventDefault();
      const x=plan(u,current(),enemy(),DWSquad.effects(u));
      if(!x.block)preview(x);
    };
    setModes();config();refresh();
  }
  function plan(u,w,t,fx){
    const k=str('mode'),h=horde(u),th=horde(t),fire=flame(w),free=yes('freeAttack'),override=yes('override');
    const melee=w.melee,burst=['semi','full'].includes(k),aim=num('aim');
    const p=h?DWHorde.profile(u,{melee,charge:k==='charge'}):null;
    const cost=free?0:actionCost(u,k)+(aim?aim/10:0);
    const storm=/风暴|storm/i.test(w.qualities);
    const shots=melee||h||!w.clip?0:(burst?w[k]:1)*(storm?2:1);
    const base=melee?u.ws:u.bs+(h?p.bsBonus:0),range=num('range'),untrained=yes('untrained'),unbraced=yes('unbraced');
    const master=bolter(u,w),acc=hasAcc(w)&&aim>0,scatter=/散射|scatter/i.test(w.qualities);
    const chapter=DWSquad.modifiers(u,t,w,k,range,{surprised:yes('surprised'),unaware:num('condition')===30,cover:!fire&&num('cover')>0,
      ork:yes('orkTarget'),outnumber:yes('outnumber'),carnage:yes('carnageMag')});
    const raw=(melee?w.craftHit||0:0)+chapter.hit+(yes('zealPsy')?10:0)+(yes('thunderCall')?10:0)+(yes('knowEnemy')?10:0)+modes[k][1]+num('atkMod')+num('condition')+num('dwSize')+range+aim+fx.hit+(melee?fx.meleeHit:0)+(acc?10:0)+(master?10:0)
      -(untrained?20:0)-(unbraced?30:0)+(h&&!melee&&p.pinned?-20:0);
    const mod=Math.max(-60,Math.min(60,raw)),avoid=t.ag+num('agMod')+(unbraced?30:untrained?20:0);
    const melta=/热熔|melta/i.test(w.qualities+' '+(w.modelName||w.name))&&range>0;
    const pen=Math.max(0,w.pen*(melta?2:1)+chapter.pen+num('penMod')+(melee?fx.meleePen:0));
    const bonus=chapter.damage+(yes('zealPsy')?2:0)+num('dmgMod')+num('dwSB')+fx.damage+(master?2:0);
    const def=str('defense'),react=!!def&&def!=='none';
    const pool=h?react&&!melee?0:p.damageDice:0;
    const notes=chapter.notes,issues=[];
    if(yes('fireProven'))notes.push('火焰降生 · 久经考验(2)');
    if(h&&p.bsBonus&&!melee)notes.push('集中火力 · BS +'+p.bsBonus);
    if(th)notes.push('规模 '+t.hp+' · 统一甲 '+t.body+' · '+DWHorde.status(t));
    if(fire)notes.push('忽略掩体与射击检定');
    if(yes('zealDaemon'))notes.push('正义狂热 · 忽略 TB');
    if(melee&&w.craftHit)notes.push('武器工艺 '+sign(w.craftHit)+' 命中');
    if(master)notes.push('精通爆弹枪 +10 命中、+2 伤害');
    if(fx.hit)notes.push('小队战术 '+sign(fx.hit));
    if(acc)notes.push('精准瞄准 +10');
    if(storm)notes.push('风暴 · 命中与耗弹翻倍');
    if(melta)notes.push('近距热熔 · 基础穿甲翻倍');
    if(scatter&&range<0)notes.push('远距散射 · 护甲翻倍');
    if(fx.meleeHit&&melee)notes.push('圣吉列斯之怒 WS +'+fx.meleeHit+'，请核对 SB 与 TB');
    if(raw!==mod&&!fire)notes.push('总修正限于 ±60');
    if(shots)notes.push('耗弹 '+shots);
    if(h&&react&&!melee)notes.push('按集群中单件武器处理，无规模伤害加骰');
    if(t.bodyTB!=null&&!yes('ignoreBodyTB')&&num('tb')===t.tb&&!th)notes.push('躯干 TB '+t.bodyTB);
    if(fx.weaponOath)notes.push('武器誓言 · 免卡壳，近战可重掷正义之怒确认');
    if(k==='multi'||k==='follow')notes.push('每击独立掷骰，确认后可更换目标继续连击');
    if(k==='charge')notes.push('直线冲锋至少 4 米');
    if(u.kind==='marine'&&state.squad.members[u.id]?.down)issues.push('行动者已失能');
    if(h){
      if(p.pending)issues.push('先处理溃散检定');
      if(melee?!DWHorde.canMelee(u,t):!p.remaining)issues.push(melee?'不能再近战攻击该目标':'没有剩余射击');
      if(p.pinned&&!melee&&actionCost(u,k)>1)issues.push('受压制仅可用半动作');
    }else{
      if(!free&&k!=='follow'&&(u.attacked||u.used+cost>2))issues.push('本回合已攻击或动作不足，前回合已瞄准可将加值填入 GM 修正');
      if(!melee&&w.jammed)issues.push('武器卡壳');
      if(shots>w.ammo)issues.push('弹药不足');
    }
    if(th&&!t.hp)issues.push('目标规模已耗尽');
    if(react&&(h||t.allout||t.reacted||DWSquad.effects(t).noParryDodge))issues.push('当前无法使用基础反应');
    if(issues.length&&override)notes.push('GM 放行 · '+issues.join('、'));
    return {u,w,t,k,h,th,fx,chapter,fire,cost,base,mod,avoid,pen,bonus,shots,def,react,pool,notes,free,
      block:override?'':issues.join(' · '),acc,storm,scatter,range,untrained};
  }
  function preview(x){
    const {u,w,t,k,h,th,fx,fire,base,mod,avoid,def,react,pool,acc,storm,scatter,range,untrained}=x;
    const r=fire?th?0:roll('avoid'):roll('attackRoll'),dodgedFire=fire&&!th&&r<=avoid;
    const settings={w,base,mod,degree:x.chapter.degree,mode:k,untrained,reliability:roll('reliability',10),immune:h||fx.weaponOath||w.grade===2,storm,scatter:scatter&&range===30};
    const check=fire?{ok:!dodgedFire,dos:0,hits:dodgedFire?0:1}:E.attack({...settings,roll:r});
    const {dos,jammed,heat}=check;
    let n=check.hits;
    const detail=[fire?th?'火焰覆盖集群':'避火 '+r+' / '+avoid+(dodgedFire?' · 避开':' · 命中'):
      '攻击 '+r+' / '+check.target+(check.ok?' · 成功度 '+dos+' · '+n+' 击':heat?' · 过热，按规则处理':jammed?' · 卡壳':check.failed?(settings.immune?' · 失手，免卡壳':' · 可靠性 '+settings.reliability+'，失手'):' · 未命中')];
    const defended=react&&n>0;
    if(defended){
      const d=E.test(t[def],num('defMod')+x.chapter.defence+(def==='dodge'?x.chapter.dodge:0)+(t.guarded?10:0)+(def==='parry'?DWSquad.effects(t).parry:0),roll('defRoll'));
      const stopped=d.ok?Math.min(n,1+d.dos):0;
      detail.push((def==='dodge'?'闪避':'格挡')+' '+d.roll+' / '+d.target+' · 抵消 '+stopped+' 击');n-=stopped;
    }
    if(num('dwHits')){n=Math.max(0,n+num('dwHits'));detail.push('GM 命中调整 '+sign(num('dwHits')));}
    const expand=DWHorde.hits({attacker:u,target:t,weapon:w,hits:n,dos,flameRoll:roll('flameD5',5),cleanseRoll:roll('cleanse',5)});
    n=expand.hits;detail.push(...expand.notes);
    if(n>300){$('preview').textContent='本次超过 300 击，请分批处理。';return;}
    const first=k==='called'?str('called'):fire?'body':E.hitLocation(r);
    const q=w.qualities,expr=E.dice(w.damage),tear=/撕裂|撕扯|tearing/i.test(q);
    const proven=Math.max(yes('fireProven')?2:1,Number(q.match(/(?:稳定|保底|久经考验|proven)\s*[(（]?(\d+)/i)?.[1]||1));
    const precise=acc&&/基础|基本|basic/i.test(w.category)&&['single','called'].includes(k)?Math.min(2,Math.floor(dos/2)):0;
    if(precise)detail.push('精准 +'+precise+'d10');
    const extra=pool+precise, count=expr.n+Number(tear)+extra;
    const bonus=expr.add+x.bonus+(w.melee&&/闪电爪|lightning claw/i.test(w.modelName||w.name)?dos:0);
    const wrath=$('wrath')&&k==='charge'&&!u.wrathUsed&&n&&yes('specialMag')?roll('wrath',10):0;
    const heavy=$('heavy')&&yes('specialMag')?roll('heavy',5):0;
    const ignite=fire&&!th?roll('ignite'):0;
    const rows=Array.from({length:n},(_,i)=>{
      let part=th?'body':E.part(first,i);
      if(part==='arm'||part==='leg')part='right'+(part==='arm'?'Arm':'Leg');
      return {part,dice:[...diceList(count-extra,expr.s),...diceList(extra)],confirm:die(),retry:die(),chain:[]};
    });
    const host=$('preview');
    host.innerHTML='<form id="dwResolve"><div class="line"><h3>'+n+' 次命中 · 待确认</h3>'+btn('cancelHit','取消预览')+'</div>'+
      list(detail)+(n?'<p class="hint">每行填写 '+count+' 个出目'+(tear?'，撕裂舍弃最低骰':'')+'。可改命中部位及正义之怒骰点。</p>':'')+
      rows.map((row,i)=>'<div class="dwDamage"><b>'+(i+1)+'</b>'+(th?'<span>集群</span>':pick('limb'+i,'命中',sides,row.part))+
      txt('hit'+i,'伤害骰',row.dice.join(' '),'')+'<div id="net'+i+'"></div>'+
      (x.chapter.reroll||w.melee&&fx.furyAt<10?btn('frenzy'+i,(x.chapter.reroll?'利用弱点':'血怒')+' · 重掷全部','dwAgain'):'')+'<div class="dwFury" id="furyRow'+i+'" hidden>'+
      (yes('autoFury')?'<b>免确认</b>':field('confirm'+i,'正义之怒 d100',row.confirm,1,100)+
        (fx.weaponOath&&w.melee?field('retry'+i,'誓言重掷',row.retry,1,100):''))+
      txt('chain'+i,'追加 d10（10 连掷）','','',false)+'</div></div>').join('')+
      '<div id="dwTotal" class="summary"></div><div class="line"><span class="hint">确认后写入战报，可撤销</span><button class="primary" id="apply">确认结算</button></div></form>';
    $('cancelHit').onclick=()=>host.replaceChildren();
    const furyAt=w.melee?fx.furyAt:10,te=DWSquad.effects(t);
    function total(){
      let hp=t.hp,temp=te.temp,cover=fire||w.melee?0:num('cover'),damaging=0,ok=true,crit;
      const powers=[],notes=[];
      rows.forEach((row,i)=>{
        const part=th?'body':str('limb'+i),zone=E.region(part);
        const values=checkedDice('hit'+i,count);
        if(!values||expr.s===5&&values.slice(0,count-extra).some(v=>v>5)){
          if(values)$('hit'+i).setCustomValidity('基础伤害骰为 d5，请输入 1–5。');
          $('net'+i).textContent='请核对骰点';ok=false;return;
        }
        const d=E.damage({rolls:values,tearing:tear,proven,dos,bonus,furyAt});
        let power=d.power,extraPower=0;
        const fury=d.fury&&yes('fury'),panel=$('furyRow'+i);
        panel.hidden=!fury;
        panel.querySelectorAll('input').forEach(el=>el.disabled=!fury);
        if(fury){
          const passed=id=>E.attack({...settings,roll:num(id)}).ok;
          const confirmed=yes('autoFury')||passed('confirm'+i)||($('retry'+i)&&passed('retry'+i));
          const chain=$('chain'+i);
          chain.disabled=!confirmed;
          if(confirmed){
            if(!chain.value&&document.activeElement!==chain){
              do{row.chain.push(die(10));}while(row.chain.at(-1)===10);
              chain.value=row.chain.join(' ');
            }
            const vals=chain.value.trim().split(/[,\s，、]+/).map(Number);
            const valid=vals.every((v,j)=>j<vals.length-1?v===10:Number.isInteger(v)&&v>=1&&v<10);
            chain.setCustomValidity(valid?'':'10 后请继续掷骰，最后填 1–9。');
            if(!valid)ok=false;else extraPower=sum(vals);
          }
          power+=extraPower;
        }
        const ap=Math.max(0,(t[part]??t[zone])+num('apMod'))*(scatter&&range<0?2:1);
        const localTB=zone==='body'&&!th&&!yes('ignoreBodyTB')&&num('tb')===t.tb?t.bodyTB??t.tb:num('tb');
        const fullTB=localTB+x.chapter.tb+(yes('zealResist')?(te.zeal>=5?8:4):0);
        const tb=yes('zealDaemon')?0:x.chapter.halfTB?Math.ceil(fullTB/2):fullTB;
        const shield=th||yes('cover_'+part)?(x.chapter.halfCover?Math.ceil(cover/2):cover):0;
        const result=E.soak({power,ap,tb,half:te.halfDamage,pen:x.pen,cover:shield,hp,temp,grit:!th&&yes('grit')});
        powers.push(power);
        if(result.breach)cover=Math.max(0,cover-1);
        if(result.loss||result.absorbed)damaging++;
        hp=result.hp;temp=result.temp;
        if(!th&&hp<0&&result.loss)crit={damage:DWCombat.types[w.type],limb:labels[zone]};
        $('net'+i).textContent=power+' − '+(result.plate+result.shield)+'甲 − '+tb+' TB → '+(th?(result.loss?'规模 −1':'未穿透'):'承伤 −'+result.loss)+
          (result.absorbed?' · 临时 −'+result.absorbed:'')+(fury?' · 正义之怒 '+(extraPower?'+'+extraPower:'未确认'):'');
      });
      if(wrath)notes.push('愤怒袭击 +'+wrath);
      if(damaging&&heavy)notes.push('无情毁灭 +'+heavy);
      const extraMag=num('extraMag')+(n?x.chapter.magnitude||0:0)+wrath+(damaging?heavy:0);
      const loss=th?Math.min(t.hp,DWHorde.loss({weapon:w,damaging,hits:n,extra:extraMag,attacker:u,mode:k})):t.hp-hp;
      if(fire&&damaging&&!th)notes.push('防着火 '+ignite+' / '+t.ag+(ignite<=t.ag?' 通过':' 失败，请标记着火'));
      if(cover!==num('cover')&&!fire&&!w.melee)notes.push('剩余掩体 '+cover+' AP');
      if(te.halfDamage)notes.push('不畏疼痛 · 减伤后折半向上取整');
      if(th)notes.unshift('穿透 '+damaging+' / '+n+' 击');
      if(crit)notes.push(crit.damage+' · '+crit.limb+'致命伤 '+(-hp));
      const line=t.name+(th?' 规模':' 承伤')+' '+t.hp+' → '+(t.hp-loss)+'（−'+loss+'）'+(te.temp!==temp?' · 临时承伤 −'+(te.temp-temp):'');
      $('dwTotal').innerHTML=ok?'<strong>'+esc(line)+'</strong>'+list(notes):'请检查伤害与追加骰点。';
      return {line,notes,loss,crit,powers,absorbed:te.temp-temp,ok};
    }
    rows.forEach((row,i)=>{
      const button=$('frenzy'+i);
      if(button)button.onclick=()=>{
        $('hit'+i).value=[...diceList(count-extra,expr.s),...diceList(extra)].join(' ');
        button.disabled=true;button.textContent='已重掷';
        total();
      };
    });
    $('dwResolve').oninput=total;
    $('dwResolve').onsubmit=e=>{
      e.preventDefault();const result=total();
      if(!result.ok)return;
      change(()=>{
        u.target=t.id;
        DWSquad.committed(u,t,k,n);
        if(h)DWHorde.spend(u,t,w.melee);
        else{
          if(!x.free){u.used=Math.min(2,u.used+x.cost);u.attacked=true;}
          if(k==='multi')u.follow=combo(u)-1;
          if(k==='follow')u.follow=Math.max(0,u.follow-1);
          if(k==='allout')u.allout=true;
          if(k==='guard')u.guarded=true;
          if(wrath)u.wrathUsed=true;
          if(w.clip)w.ammo=jammed?0:Math.max(0,w.ammo-x.shots);
          if(jammed)w.jammed=true;
        }
        if(defended)t.reacted=true;
        if(th)DWHorde.damage(t,result.loss);
        else{
          if(result.absorbed)DWSquad.absorb(t,result.absorbed);
          for(const power of result.powers)DWSquad.hit(t,w,power);
          t.hp-=result.loss;
        }
        log([u.name,w.name,modes[k][0],...detail,result.line,...result.notes].join(' · '));
      });
      if(result.crit)RTTools.previewCritical(result.crit,-t.hp,t.id);
      else report(result.line+(result.notes.length?'　'+result.notes.join(' · '):''));
    };
    total();host.scrollIntoView({block:'start'});
  }
  function utilities(u,w){
    if(horde(u))return;
    const choices=[['half','移动或其他半动作'],['full','奔跑或其他全动作'],['reload','装填 · '+(w.reload||'依武器')],['jam','排除卡壳'],['fate','命运点治疗 1d10'],['recover','恢复反应'],['reset','重置行动']];
    $('dwUtility').innerHTML=disclosure('其他动作与命运点',grid(pick('utility','动作',choices,w.jammed?'jam':'half','double')+rollField('utilRoll','手填骰点')+
      field('utilCost','半动作消耗',1,0,2))+'<div class="line sub"><span class="hint">装填超过一轮时在最后一轮执行，卡壳用 BS 检定，成功后须装填。</span>'+btn('doUtility','执行动作')+'</div>');
    $('utility').onchange=()=>{
      $('utilCost').value=({half:1,full:2,reload:/半|half/i.test(w.reload)?1:2,jam:2})[str('utility')]??0;
      $('utilRoll').max=str('utility')==='fate'?10:100;
    };$('utility').onchange();
    $('doUtility').onclick=()=>{
      const k=str('utility'),cost=num('utilCost');
      if(!$('utilCost').reportValidity()||!$('utilRoll').reportValidity())return;
      if(u.used+cost>2)return report('本回合剩余动作不足。');
      if(k==='fate'&&u.hp<0)return report('命运点治疗不能消除致命伤。');
      if(k==='fate'&&!u.fate)return report('没有剩余命运点。');
      if(k==='reload'&&D100Kit.problem(u,w))return report(D100Kit.problem(u,w));
      if(k==='reload'&&(w.jammed||!w.clip||w.ammo>=w.clip))return report('请先排除卡壳，或选择有弹匣的武器。');
      if(k==='jam'&&!w.jammed)return report('这件武器没有卡壳。');
      change(()=>{
        u.used+=cost;let msg=choices.find(x=>x[0]===k)[1];
        if(k==='reset'){u.used=u.follow=0;u.attacked=u.allout=u.guarded=false;}
        if(k==='recover')u.reacted=false;
        if(k==='reload'){D100Kit.refill(u,w);msg+=' · 余弹 '+w.ammo+'/'+w.clip;}
        if(k==='jam'){const r=roll('utilRoll');w.jammed=r>u.bs;msg+=' '+r+' / '+u.bs+(w.jammed?' 失败':' 成功');}
        if(k==='fate'){const n=roll('utilRoll',10);u.fate--;DWSquad.onFate(u);u.hp=Math.min(u.max,u.hp+n);msg+=' · 掷出 '+n+'，当前 '+u.hp;}
        log(u.name+' · '+msg);
      });
    };
  }
  return {draw};
})();
