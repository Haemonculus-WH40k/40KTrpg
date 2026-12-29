/* Deathwatch core pp. 115, 127–136, 142, 159, 244, 248–249, 277, 359–360.
   Living Errata v1.1 pp. 2, 3, 6. Optional Mark of the Xenos pp. 131–134.
   Preview functions never advance a turn, roll damage, or spend attacks. */
(function(scope){
  'use strict';
  const cap=(v,lo,hi)=>Math.min(hi,Math.max(lo,v));
  const count=(n,max=99999)=>cap(Math.trunc(Number(n)||0),0,max);
  const positive=n=>Math.max(1,count(n));
  const signOf=n=>(n>=0?'+':'')+n;
  const isHorde=u=>u?.kind==='horde';
  const has=(u,re)=>[...(u?.traits||[]),...(u?.talents||[])].some(x=>re.test(x));
  const blood=u=>has(u,/血潮狂乱|狂乱血巢|blood soaked tide/i);
  const discipline=u=>has(u,/纪律严明|disciplined/i);
  const swarm=u=>has(u,/泰伦虫族|泰伦生物|tyranid/i);
  const feeding=u=>swarm(u)&&u.horde?.synapse===false&&has(u,/进食|feed\b/i);
  const fearless=u=>u.horde?.frenzy||has(u,/无所畏惧|^无畏(?:$|[（(])|fearless/i)||
    (swarm(u)&&(u.horde?.synapse!==false||feeding(u)));
  const ignoresFear=u=>fearless(u)||blood(u)||swarm(u)||has(u,/^(恐惧|fear)(?:$|\s|[（(\d])|超凡心智|from beyond/i);
  const ignoresPin=u=>fearless(u)||swarm(u)||has(u,/超凡心智|from beyond/i);
  const normalState=()=>({shots:0,melee:[],lost:0,lastLost:0,step:'',start:0,stepLoss:0,
    broken:false,pinned:false,queued:false,pending:false,checkedBelow:false,frenzy:false,synapse:true,size:null});
  function normalize(u){
    if(!isHorde(u))return u;
    u.max=positive(u.max);
    u.hp=cap(count(u.hp??u.max),0,u.max);
    const raw=u.horde||{},h=normalState();
    for(const key of ['shots','lost','lastLost','start','stepLoss'])h[key]=count(raw[key]);
    for(const key of ['broken','pinned','queued','pending','frenzy','checkedBelow'])h[key]=!!raw[key];
    if(Array.isArray(raw.melee))h.melee=raw.melee.map(v=>count(v,1e9)).filter(Boolean).slice(0,5000);
    h.step=String(raw.step||'').slice(0,64);
    h.synapse=raw.synapse!==false;
    if(raw.size!=null&&raw.size!=='')h.size=count(raw.size,60);
    u.horde=h;
    if(!u.hp||4*u.hp>=u.max)h.checkedBelow=false;
    if(!u.hp)h.pending=h.queued=h.broken=h.pinned=h.frenzy=false;
    if(fearless(u)||h.broken)h.queued=h.pending=false;
    if(ignoresPin(u))h.pinned=false;
    return u;
  }

  // Table 13–1 gives examples, not hard bands. The sub-30 suggestions are
  // extrapolations. A GM may lock the hit modifier at any value from 0 to 60.
  const suggestedSize=m=>m>=120?60:m>=90?50:m>=60?40:Math.min(30,Math.floor(m/10)*10);
  function profile(u,{melee=false,charge=false}={}){
    const h=u?.horde||normalState(),m=isHorde(u)?count(u.hp):0,tens=Math.floor(m/10);
    const notes=[];
    const broken=!!h.broken||!m;
    const withdraw=!!m&&broken&&has(u,/战斗撤退|fighting withdrawal/i);
    const frenzy=!!h.frenzy||feeding(u);
    const pinned=!!h.pinned&&!ignoresPin(u);
    const queued=!!h.queued&&!broken&&!fearless(u),pending=queued&&!!h.pending;
    const size=m?(h.size??suggestedSize(m)):0;
    const ranged=m?tens+Number(has(u,/火力速射|fire drill/i))+Number(has(u,/齐射火力|volley fire/i)):0;
    const remaining=broken&&!withdraw?0:Math.max(0,ranged-count(h.shots));
    const meleeCount=has(u,/闪电连击|闪电攻击|lightning attack/i)?3:has(u,/迅捷连击|迅捷攻击|swift attack|双手各持武器|双持武器|two.weapon wielder/i)?2:1;
    const bsBonus=has(u,/集中火力|focused fire/i)?Math.min(30,m):0;
    let damageDice=Math.min(tens,2);
    if(m>=20&&melee&&has(u,/碾压之势|\boverwhelming\b/i)){
      damageDice++;notes.push('碾压之势 · 近战额外 +1d10');
    }
    if(m&&charge&&melee&&has(u,/野蛮冲锋|残暴冲锋|brutal charge/i)){
      damageDice++;notes.push('野蛮冲锋 · 集群冲锋额外 +1d10');
    }
    if(!m)notes.push('规模耗尽');
    else if(broken)notes.push(withdraw?'战斗撤退 · 溃散后仍可射击':'已溃散 · 以最大移动速度撤离');
    if(pinned)notes.push('受压制 · 仅半动作，射击 −20，接战时解除');
    if(queued)notes.push(pending?'行动前须进行溃散检定':'下次行动前检定溃散');
    if(frenzy)notes.push('狂暴 · 优先接近并近战攻击最近敌人，注意调整属性');
    return {size,damageDice,ranged,remaining,meleeCount,bsBonus,broken,withdraw,frenzy,pinned,queued,pending,notes};
  }
  function canMelee(u,target){
    const p=profile(u);
    return !!target&&target.id!==u.id&&!p.broken&&
      (u.horde?.melee||[]).filter(id=>id===target.id).length<p.meleeCount;
  }
  function spend(u,target,melee){
    if(!isHorde(u))return;
    const h=normalize(u).horde;
    if(melee){h.melee.push(target.id);h.pinned=false;}
    else h.shots++;
  }

  const quality=w=>String(w?.qualities||'').normalize('NFKC');
  const isFlame=w=>/火焰|喷火|\bflame\b/i.test(quality(w));
  const cleanse=u=>has(u,/净化之焰|净化与焚烧|cleanse (?:and|&) purify/i);
  function tags(w){
    const q=quality(w);
    const blast=count(q.match(/(?:爆炸|爆裂|爆破|\bblast)\s*\(?\s*(\d+)/i)?.[1],999);
    const devastating=count(q.match(/(?:毁灭性?|破坏性|\bdevastating)\s*\(?\s*(\d+)/i)?.[1],999);
    const hellfire=/地狱火弹|hellfire rounds?/i.test(q+' '+(w.name||''));
    return {blast,devastating,hellfire};
  }
  function hits({attacker,target,weapon={},hits:base,dos=0,flameRoll,cleanseRoll}){
    let n=count(base);
    const notes=[], {blast,devastating,hellfire}=tags(weapon);
    if(!n||!isHorde(target))return {hits:n,notes,devastating:0};
    if(isFlame(weapon)){
      const reach=Math.ceil(count(weapon.range)/4),fire=cap(count(flameRoll),1,5);
      n=reach+fire;
      notes.push('火焰 · 射程四分之一向上取整 '+reach+' + d5 出目 '+fire+'，不持续燃烧');
      if(cleanse(attacker)&&cleanseRoll){
        const more=cap(count(cleanseRoll),1,5);
        n+=more;notes.push('净化之焰 +'+more+' 击');
      }else if(cleanse(attacker))notes.push('净化之焰可另加 1d5 击');
    }else if(blast){
      n*=blast;notes.push('爆炸范围 · 每击计 '+blast+' 击');
    }else if(weapon.melee){
      const extra=attacker?.kind==='marine'?Math.floor(count(dos)/2):0;
      if(extra){n+=extra;notes.push('星际战士近战 +'+extra+' 击');}
      if(/动力力?场|能量场|power field/i.test(quality(weapon))){
        n++;notes.push('动力力场 +1 击');
      }
    }
    if((blast||isFlame(weapon))&&has(target,/战术队形|tactical formation/i)&&n>1){
      n--;notes.push('战术队形 −1 击');
    }
    if(String(weapon.type).toUpperCase()==='X'){n++;notes.push('爆炸伤害 X · 每次攻击额外 1 击');}
    if(devastating)notes.push('毁灭 · 每命中额外减 '+devastating+' 规模');
    if(hellfire)notes.push('地狱火弹 · 每命中额外减 1 规模');
    return {hits:n,notes,devastating};
  }
  function loss({weapon={},damaging=0,hits=damaging,extra=0,attacker,mode}){
    const {devastating,hellfire}=tags(weapon);
    let n=count(damaging)+count(hits)*(devastating+Number(hellfire))+count(extra);
    if(hits&&has(attacker,/死亡即欢愉|Death is Joy/i))n++;
    const double=weapon.melee?has(attacker,/死亡旋风|whirlwind of death/i):
      (isFlame(weapon)||mode==='semi'||mode==='full')&&has(attacker,/钢铁风暴|storm of iron/i);
    return n*(double?2:1);
  }

  // A turn is one acting unit, not the whole round. Remember the first
  // threshold crossed until the horde acts again, even across a round boundary.
  function breakUnit(u){
    const h=u.horde;
    h.queued=h.pending=h.pinned=false;
    if(blood(u)){
      h.frenzy=true;h.broken=false;
      return '血潮狂乱生效，获得无畏与狂暴';
    }
    h.broken=true;
    return profile(u).withdraw?'战斗撤退，撤离时仍可射击':'集群溃散，以最大移动速度逃离';
  }
  function damage(u,amount,step){
    if(!isHorde(u))return 0;
    const h=normalize(u).horde;
    const n=Math.min(u.hp,count(amount));
    if(!n)return 0;
    const key=String(step??(typeof state==='undefined'?'':state.round+'-'+state.actor));
    if(h.step!==key||!h.start){h.step=key;h.start=u.hp;h.stepLoss=0;}
    h.stepLoss+=n;h.lost+=n;u.hp-=n;
    if(u.hp===0){h.queued=h.pending=h.broken=h.pinned=h.frenzy=false;return n;}
    if(!fearless(u)&&!h.broken){
      if(4*u.hp<u.max&&!discipline(u))breakUnit(u);
      else if(4*h.stepLoss>=h.start||(4*u.hp<u.max&&!h.checkedBelow))h.queued=true;
    }
    return n;
  }
  function begin(u){
    if(!isHorde(u))return;
    const h=normalize(u).horde;
    h.shots=0;h.melee=[];h.lastLost=h.lost;h.lost=0;h.step='';h.start=h.stepLoss=0;
    if(!h.broken&&!fearless(u)&&u.hp&&4*u.hp<u.max){
      if(!discipline(u))breakUnit(u);
      else if(!h.checkedBelow)h.queued=true;
    }
    h.pending=h.queued;
  }
  function moraleMod(u){
    return discipline(u)?(4*u.hp<u.max?-10:0):(2*u.hp<u.max?-10:0);
  }
  function resolveWP(u,label,roll,bonus,gm,success,failure){
    const target=count(u.wp)+cap(bonus+Number(gm||0),-60,60);
    const passed=roll<=target;
    return label+'　'+roll+' / '+target+'　'+(passed?'通过 · '+success():'失败 · '+failure());
  }
  function morale(u,roll,mod=0){
    const h=normalize(u).horde;
    if(!u.hp)return '规模耗尽';
    if(fearless(u))return '无畏，免溃散检定';
    if(h.broken)return '已溃散';
    if(u.hp*4<u.max&&!discipline(u))return breakUnit(u);
    h.queued=h.pending=false;
    h.step='';h.start=h.stepLoss=0;
    if(4*u.hp<u.max)h.checkedBelow=true;
    return resolveWP(u,'溃散检定',roll,moraleMod(u),mod,()=>'维持阵形',()=>breakUnit(u));
  }
  function fear(u,roll,level,mod=0){
    normalize(u);
    if(!u.hp)return '规模耗尽';
    if(ignoresFear(u))return '免疫恐惧';
    if(u.horde.broken)return '已溃散';
    const degree=cap(count(level),1,4);
    return resolveWP(u,'恐惧 '+degree+' · 规模 +'+u.hp,roll,u.hp-10*(degree-1),mod,()=>'不受影响',()=>breakUnit(u));
  }
  function pin(u,roll,kind='pin',mod=0){
    const h=normalize(u).horde;
    if(!u.hp||h.broken)return '已溃散或规模耗尽';
    if(ignoresPin(u))return '免疫压制';
    if(kind==='engaged'){h.pinned=false;return '接战，自动解除压制';}
    const escape=kind!=='pin',bonus=escape?(kind==='safe'?30:0):u.hp-20;
    return resolveWP(u,escape?'回合结束解除压制':'抵抗压制 · 规模 +'+u.hp,roll,bonus,mod,
      ()=>{if(escape)h.pinned=false;return escape?'解除压制':'抵抗成功';},
      ()=>{h.pinned=true;return '受压制';});
  }
  function clash(a,b,first,second){
    const score=(u,dice)=>Math.floor(u.hp/10)+dice.reduce((v,n)=>v+n,0);
    const l=score(a,first),r=score(b,second);
    return {left:l,right:r,loss:Math.abs(l-r),loser:l===r?null:l>r?b:a};
  }

  // Core p. 360 example, pp. 364, 371–372, 376. Melee damage excludes SB,
  // which the main damage calculator adds once. Initial magnitudes other than
  // the worked cultist example are editable encounter values.
  function presets(){
    const gun=(name,type,damage,pen,range,semi,full,clip,qualities='',category='基础')=>
      ({name,type,damage,pen,range,semi,full,clip,ammo:clip,qualities,category,melee:false,single:true,reload:'全动作'});
    const blade=(name,damage,pen,qualities='')=>({...gun(name,'R',damage,pen,0,0,0,0,qualities,'近战'),melee:true});
    const knife=()=>blade('战斗刀','1d5+3',0,'原始');
    const lasgun=()=>gun('激光枪','E','1d10+3',0,100,3,0,60,'可靠');
    function unit(name,max,stats,ap,traits,talents,weapons,dodge){
      const [ws,bs,s,t,ag,int,per,wp,fel]=stats;
      return normalize({name,kind:'horde',max,hp:max,ws,bs,s,t,ag,int,per,wp,fel,sb:Math.floor(s/10),
        tb:Math.floor(t/10),dodge:dodge??Math.floor(ag/2),parry:ws,head:ap,body:ap,arm:ap,leg:ap,
        traits,talents,weapons,selected:0});
    }
    return [
      unit('混沌异教徒集群',34,[35,25,30,30,30,20,30,40,20],5,['血潮狂乱'],['狂战冲锋','狂怒突击'],
        [gun('自动手枪','I','1d10+2',0,30,0,6,18,'','手枪'),blade('单分子刃','1d10',2)]),
      unit('叛军民兵集群',30,[35,35,35,35,30,20,30,35,20],4,['纪律严明'],[],
        [gun('自动枪','I','1d10+3',0,90,3,10,30),knife(),lasgun()]),
      unit('刀虫集群',20,[45,20,35,30,55,10,40,30,0],3,['泰伦虫族','本能行为（进食）','碾压之势','黑暗视觉','极速移动'],
        ['迅捷连击','跃起'],[blade('镰刀爪','1d10+2',3)],65),
      unit('枪虫集群',20,[30,33,32,30,40,10,40,30,0],3,['泰伦虫族','本能行为（潜伏）','黑暗视觉'],['跃起'],
        [gun('噬肉枪','R','1d10+5',3,20,0,0,0,'活体弹药、撕裂'),blade('爪牙','1d10',3)],40),
      unit('帝国卫队集群',40,[30,30,30,35,30,20,30,35,20],4,['纪律严明'],[],[lasgun(),knife()])
    ];
  }

  const status=u=>{
    const p=profile(u);
    if(!u.hp)return '规模耗尽';
    if(p.withdraw)return '战斗撤退';
    if(p.broken)return '溃散';
    return [p.pending?'行动前检定':p.queued?'待检定':'',p.pinned?'受压制':'',p.frenzy?'狂暴':fearless(u)?'无畏':''].filter(Boolean).join(' · ')||'稳固';
  };
  const ref=(id,name)=>'<a href="../deathwatch/?doc=topic038-h0013-s03.html%23'+id+'" target="_blank" rel="noopener">'+name+' ↗</a>';
  const rollOr=(id,sides=100)=>str(id)?num(id):die(sides);
  const details=(label,content)=>'<details class="details"><summary>'+label+'</summary>'+content+'</details>';
  function reference(){
    return details('查阅规则与裁定口径',
      '<div class="cluster">'+ref('m1911','攻击集群')+ref('m1917','击溃集群')+ref('m1918','集群攻击')+
      '<a href="https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf#page=6" target="_blank" rel="noopener">勘误 v1.1 ↗</a></div>'+
      '<p><strong>灵能集群</strong>　可用攻击次数换取同等次数的显能，允许重复施放同一项。PR 取规模首位数字与单体 PR 中较高者。见 Mark of the Xenos p.131，显能与次数由 GM 确认。</p>'+
      '<p><strong>规模</strong>　规模值代表集群战力。表 13–1 给出 30、60、90、120+ 四个体型示例，对应 +30、+40、+50、+60。自动档沿用最近的较低示例，低于 30 时按每满 10 点 +10 估算。GM 可在下方指定。</p>'+
      '<p><strong>受击</strong>　统一护甲、无部位，不享受围攻。每次穿防且造成伤害的命中减 1 规模。X 型伤害每次攻击最后加 1 击。集群通常不闪避或格挡，也不会持续燃烧。</p>'+
      '<p><strong>行动</strong>　同一次攻击动作可逐个攻击所有近身对手，另可对远处目标射击。每满 10 点规模可射击一次，不消耗弹药，不会卡壳，也不能瞄准。对手无法闪避或格挡集群近战，通常也不能闪避密集射击。若只有个别成员操作特殊武器，GM 可允许闪避并移除集群的额外伤害骰。</p>'+
      '<p><strong>伤亡</strong>　按同一行动者在本轮内造成的规模损失累计，达到其行动前规模的四分之一，集群下次行动前检定。跌至初始规模一半以下 −10，低于四分之一自动溃散。纪律严明在两个阈值分别改为 +0 和 −10 检定。可手动执行检定或裁定状态。</p>'+
      '<p><strong>扩展</strong>　《异形印记》英文版第 131–134 页。至少半数成员受掩护时整群受益。可选特质支持集中火力（远程技能提升等同规模，上限 30）、齐射火力（多一次射击）、战术队形（爆炸或火焰少 1 击，至少 1 击）。特殊指挥效果由 GM 处理。</p>');
  }
  function moraleBox(u){
    const p=profile(u);
    const msg=p.pending?'应在本次行动前检定溃散。':p.queued?'集群下次行动前须检定溃散。':p.notes.join('　');
    const where=u.horde;
    const reason=ignoresFear(u)?'免疫恐惧':'恐惧检定加规模';
    const tags=[...u.traits||[],...u.talents||[]];
    const held=where.melee.map(id=>find(id)?.name).filter(Boolean);
    return '<div class="dwH-metrics">'+[
      ['当前规模',u.hp+' / '+u.max],['作为目标',signOf(p.size)],['统一甲 / TB',u.body+' / '+u.tb],
      ['剩余射击',p.remaining+' / '+p.ranged],['远程附伤','+'+p.damageDice+'d10'],
      ['近战附伤','+'+profile(u,{melee:true}).damageDice+'d10']
    ].map(([label,value])=>'<div>'+label+'<strong>'+esc(value)+'</strong></div>').join('')+'</div>'+
      '<div class="dwH-meter" role="meter" aria-label="当前规模" aria-valuemin="0" aria-valuemax="'+u.max+'" aria-valuenow="'+u.hp+'"><i style="width:'+100*u.hp/u.max+'%"></i></div>'+
      '<div class="line"><strong class="'+(p.pending||p.broken?'warn':'')+'">'+esc(status(u))+'</strong>'+
      '<span class="hint">行动以来损失 '+where.lost+'　上次 '+where.lastLost+'　'+reason+'　'+(ignoresPin(u)?'免疫压制':'可被压制')+'</span></div>'+
      (msg?'<p class="note">'+esc(msg)+'</p>':'')+
      (held.length?'<p class="note">本回合已近战攻击　'+esc(held.join('、'))+'</p>':'')+
      '<p class="note">每名近身敌人可攻击 '+p.meleeCount+' 次。'+(tags.length?'　'+esc(tags.join(' · ')):'')+'</p>';
  }

  function draw(host){
    const units=state.units.filter(isHorde);
    const actor=units.find(row=>row.id===state.actor);
    if(actor&&Number(host.dataset.previousActor)!==state.actor)host.dataset.horde=actor.id;
    host.dataset.previousActor=state.actor;
    const u=units.find(row=>row.id===Number(host.dataset.horde))||actor||units[0];
    host.innerHTML='<div class="line"><h2>集群战斗</h2>'+btn('dwHAdd','＋ 添加集群','primary')+'</div>';
    $('dwHAdd').onclick=()=>scope.DWCombat.addHorde();
    if(!u){
      host.insertAdjacentHTML('beforeend','<p class="note">先添加一个集群，设置初始规模和统一护甲。攻击结算会按集群规则记录伤亡，回到这里处理溃散、恐惧和压制。</p>'+reference());
      return;
    }
    normalize(u);
    host.dataset.horde=u.id;
    const unitsList=units.map(a=>[a.id,a.name+' · '+a.hp+' / '+a.max+' · '+status(a)]);
    const other=unitsList.filter(([id])=>id!==u.id&&find(id).hp>0);
    const h=u.horde;
    const ranks=[1,2,3,4].map(i=>['fear'+i,'恐惧 '+i+'　'+signOf((1-i)*10)]);
    const tests=[['break','抵抗溃散'],['pin','抵抗压制'],['escape','解除压制'],['safe','解除压制 · 已脱离火力'],['engaged','接战 · 解除压制'],...ranks];
    const statusChoices=[['','保持当前状态'],['ready','恢复稳固'],['broken','溃散'],['pin','受压制'],['frenzy','血潮狂乱'],['queued','标记下次溃散检定']];
    const sizes=[['','自动判定'],...[0,10,20,30,40,50,60].map(v=>[v,'固定 '+signOf(v)])];
    host.insertAdjacentHTML('beforeend','<div class="dwH">'+
      '<div class="dwH-pick">'+pick('dwHSelect','管理集群',unitsList,u.id)+btn('dwHEdit','编辑属性与武器')+
      btn('dwHPlay',state.actor===u.id?'返回攻击结算 →':'切换为行动者 →','gold')+'</div>'+
      moraleBox(u)+
      '<h3>士气与压制</h3><form id="dwHCheck">'+grid(
        pick('dwHTest','检定',tests,h.pinned&&!h.queued?'escape':'break','double')+field('dwHMod','GM 修正',0,-200,200)+rollField('dwHRoll','d100'))+
        '<div class="dwH-bottom"><span class="note" id="dwHGoal"></span><button class="primary">执行检定</button></div></form>'+
      '<h3>调整规模与状态</h3><form id="dwHAdjust">'+grid(field('dwHChange','规模变化（负值扣减）',0,-u.hp,u.max-u.hp)+
        pick('dwHSize','体型命中修正',sizes,h.size??'')+pick('dwHState','GM 裁定',statusChoices,'')+
        (swarm(u)?pick('dwHSynapse','神经节点',[[1,'受控'],[0,'脱离控制']],Number(h.synapse)):'')+
        '<button>应用调整</button>')+'</form><p class="note">规模增减和检定直接写入战斗记录，可撤销。普通武器伤害请到攻击结算，已扣除的规模无需重复录入。</p>'+
      '<p class="warn" id="dwHWorry" role="alert"></p>'+
      details('灵能与额外命中', '<form id="dwHPsy">'+grid(field('dwHPR','本次有效 PR',3,1,100)+
        pick('dwHArea','是否范围灵能',[[0,'单体'],[1,'范围 +1d10']],0)+field('dwHAreaDice','额外命中 d10','',1,10,'',true)+
        '<button>计算命中数</button>')+'</form><div id="dwHPsyResult" role="status"></div>'+
        '<p class="note">灵能命中数等于有效 PR，范围效果另加 1d10。伤害逐击扣除防护后，每个穿防命中减 1 规模。非伤害灵能是否影响规模由 GM 判定。</p>')+
      (other.length&&u.hp?details('集群对决 · 《异形印记》简化法','<form id="dwHClash">'+grid(
        pick('dwHOther','对方集群',other,other[0][0],'double')+pick('dwHAdv','装备或属性优势',[[0,'相当'],[1,'本方'],[2,'对方']],0)+
        '<button>掷骰并结算</button>')+'</form><p class="note">双方各掷 2d10 加规模每满 10 点的加值，优势方多掷 1d10。败方规模扣减差值，平局无损失。适用于背景战斗。</p>'):'')+
      reference()+'</div>');
    const remember=()=>{host.dataset.horde=u.id;};
    const commit=fn=>{remember();change(()=>log(u.name+'　'+fn()));};
    $('dwHSelect').onchange=()=>{host.dataset.horde=str('dwHSelect');draw(host);};
    $('dwHEdit').onclick=()=>edit(u);
    $('dwHPlay').onclick=()=>{
      if(state.actor!==u.id){
        if($('preview')?.childElementCount&&!confirm('切换行动者会清除未结算的攻击预览，继续吗？'))return;
        change(()=>{state.actor=u.id;});
      }
      scope.dwNavigate('attack');
    };
    function previewWP(){
      const k=str('dwHTest'),fearTest=k.startsWith('fear'),unpin=k==='engaged'||k==='escape'||k==='safe';
      const automatic=!u.hp?'规模耗尽':h.broken?'已溃散':
        k==='break'&&fearless(u)?'无畏，免检定':
        k==='break'&&4*u.hp<u.max&&!discipline(u)?'低于四分之一，自动溃散':
        fearTest&&ignoresFear(u)?'免疫恐惧':
        !fearTest&&k!=='break'&&ignoresPin(u)?'免疫压制':
        k==='engaged'?'接战后自动解除压制':'';
      const bonus=k==='break'?moraleMod(u):fearTest?u.hp-(+k.slice(-1)-1)*10:
        unpin?k==='safe'?30:0:u.hp-20;
      const total=cap(bonus+num('dwHMod'),-60,60);
      $('dwHGoal').textContent=automatic||'意志 '+u.wp+'　规则 '+signOf(bonus)+'　合计修正 '+signOf(total)+'　目标 '+(+u.wp+total);
      $('dwHMod').disabled=$('dwHRoll').disabled=!!automatic;
    }
    $('dwHCheck').oninput=previewWP;
    previewWP();
    $('dwHCheck').onsubmit=e=>{
      e.preventDefault();
      const k=str('dwHTest'),d=rollOr('dwHRoll'),mod=num('dwHMod');
      commit(()=>k==='break'?morale(u,d,mod):k.startsWith('fear')?fear(u,d,+k.slice(-1),mod):pin(u,d,k,mod));
    };
    $('dwHAdjust').onsubmit=e=>{
      e.preventDefault();
      const v=num('dwHChange'),next=str('dwHState'),size=str('dwHSize')===''?null:num('dwHSize');
      const synapse=!swarm(u)||!!num('dwHSynapse');
      const old=u.hp;
      if(!v&&!next&&size===h.size&&synapse===h.synapse){
        $('dwHWorry').textContent='请填写规模变化，或选择新的体型或状态。';return;
      }
      commit(()=>{
        if(v<0)damage(u,-v);
        else u.hp+=v;
        const row=u.horde;
        row.size=size;
        if(row.synapse&&!synapse&&has(u,/潜伏|lur[k]|猎杀|stalk/i))breakUnit(u);
        row.synapse=synapse;
        if(next){
          row.pinned=next==='pin';row.frenzy=next==='frenzy';row.broken=next==='broken';
          row.queued=next==='queued';row.pending=false;
        }
        normalize(u);
        return '规模 '+old+' → '+u.hp+'　体型 '+signOf(profile(u).size)+'　'+status(u)+(swarm(u)?synapse?' · 神经节点受控':' · 脱离神经节点':'');
      });
    };
    $('dwHPsy').oninput=()=>{
      $('dwHAreaDice').disabled=!num('dwHArea');$('dwHPsyResult').replaceChildren();
    };
    $('dwHPsy').oninput();
    $('dwHPsy').onsubmit=e=>{
      e.preventDefault();
      const pr=num('dwHPR'),d=num('dwHArea')?rollOr('dwHAreaDice',10):0,n=pr+d;
      $('dwHPsyResult').innerHTML='<form id="dwHApplyPsy" class="dwH-pick"><strong>命中 '+pr+' + '+d+' = '+n+' 次</strong>'+
        field('dwHPierce','确认穿防 / 生效数','',0,n)+'<button>确认扣减</button></form>';
      $('dwHApplyPsy').onsubmit=event=>{
        event.preventDefault();const hit=num('dwHPierce');
        commit(()=>{const lost=damage(u,hit);return '灵能命中 '+n+' 次，规模 −'+lost+'，剩余 '+u.hp+' · '+status(u);});
      };
    };
    if($('dwHClash'))$('dwHClash').onsubmit=e=>{
      e.preventDefault();
      const b=find(num('dwHOther')),l=diceList(num('dwHAdv')===1?3:2),r=diceList(num('dwHAdv')===2?3:2);
      const result=clash(u,b,l,r);
      commit(()=>{
        const text='对决 '+b.name+'　〔'+l.join('、')+'〕→ '+result.left+' 对 〔'+r.join('、')+'〕→ '+result.right;
        if(!result.loser)return text+'　平局';
        const lost=damage(result.loser,result.loss);
        return text+'　'+result.loser.name+' 规模 −'+lost+'，剩余 '+result.loser.hp+' · '+status(result.loser);
      });
    };
  }
  scope.DWHorde={normalize,profile,draw,spend,canMelee,hits,loss,damage,begin,fear,morale,pin,presets,status,clash,cleanse};
})(typeof window==='object'?window:globalThis);
