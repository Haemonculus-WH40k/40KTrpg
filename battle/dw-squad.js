/* Deathwatch Core pp. 85, 142, 171 and 211–230; Living Errata v1.1.
   State lives in the encounter snapshot. A new combat, a session and a
   mission are distinct clocks, even when the same Kill-team stays together. */
(function(scope){
  'use strict';
  const {chapter,oaths,oathKey,solo,tactics,actionOf}=scope.DWAbilities;
  const marine=u=>u?.kind==='marine';
  const marines=()=>state.units.filter(marine);
  const team=()=>state.squad;
  const leader=()=>find(team().leader);
  const member=u=>team().members[u.id];
  const valid=(o,k)=>Object.hasOwn(o,k);
  const rank=u=>int(u.rank,1,1,8);
  const trained=u=>u.commandTrained||u.command>0;
  const command=u=>trained(u)?int(u.command,0,0,20):0;
  const fellowship=u=>Math.floor(u.fel/10);
  const maxRange=u=>rank(u)>=7?120:rank(u)>=4?60:30;
  const limits={day:'游戏日',combat:'战斗',session:'团次'};
  const spans={mission:'维持 · 每任务付费一次',turn:'本回合 · 每次付费',combat:'每战斗付费一次',instant:'立即 · 每团次一次'};
  const keyFor=(u,v)=>[Math.min(u.id,v.id),Math.max(u.id,v.id)].join(':');
  const info=(u,s=team())=>u&&s.members?.[u.id];
  function estimate(u,oath='none',extra=0){
    if(!u)return {total:0,formula:'等待部署星际战士'};
    const parts=[
      ['交际',fellowship(u)],['等级',rank(u)>=6?2:rank(u)>=4?1:0],
      ['指挥',trained(u)?1+Math.floor(command(u)/10):0],['宠儿',chapter(u)==='ultra'?(rank(u)>=7?2:1):0],
      ['誓言',oath==='astartes'?2:0],['其他',extra]
    ];
    return {total:Math.max(0,parts.reduce((sum,p)=>sum+p[1],0)),formula:parts.filter(([,n],i)=>i<3||n).map(([k,n])=>k+' '+sign(n)).join('　')};
  }
  function support(u,v,battle=state){
    const s=battle.squad,link=s.links[keyFor(u,v)]||{};
    const map=battle.map,pos=map?.positions;
    let metres=0,source='默认同处';
    if(Number.isInteger(pos?.[u.id])&&Number.isInteger(pos?.[v.id])&&+map.scale>0){
      const a=pos[u.id],b=pos[v.id],w=16;
      metres=Math.hypot(a%w-b%w,Math.floor(a/w)-Math.floor(b/w))*map.scale;
      source='地图';
    }
    if(Number.isFinite(link.distance)){metres=link.distance;source='手填';}
    const contact=link.contact||'sight';
    const ok=metres<=maxRange(u)&&!s.members[u.id]?.down&&!s.members[v.id]?.down&&
      (contact==='sight'||(rank(u)>=4&&contact==='vox'));
    return {metres,source,contact,ok};
  }
  function normalize(battle){
    const units=battle.units.filter(marine);
    const exists=id=>units.some(u=>u.id===id);
    const s=battle.squad=(battle.squad&&typeof battle.squad==='object'&&!Array.isArray(battle.squad))?battle.squad:{};
    if(!exists(s.leader)){
      s.leader=units[0]?.id||0;
      s.leadUsed=!!s.leadUsed;
    }
    if(!valid(oaths,s.oath))s.oath='none';
    for(const k of ['name','oathTarget'])s[k]=typeof s[k]==='string'?s[k].slice(0,180):'';
    s.extra=int(s.extra,0,-100,100);
    s.turn=int(s.turn,1,1,1e8);
    for(const k of ['links','members','paid','shared'])if(!s[k]||typeof s[k]!=='object'||Array.isArray(s[k]))s[k]={};
    for(const k of Object.keys(s.members))if(!exists(+k))delete s.members[k];
    for(const u of units){
      if(u.mode!=='squad')u.mode='solo';
      const p=s.members[u.id]=typeof s.members[u.id]==='object'&&s.members[u.id]||{};
      for(const k of ['used','powers'])if(!p[k]||typeof p[k]!=='object')p[k]={};
      for(const key of Object.keys(p.powers)){
        const power=p.powers[key];
        if(!valid(solo,key)||!power||typeof power!=='object'||(solo[key].chapter&&solo[key].chapter!==chapter(u)))delete p.powers[key];
        else power.left=int(power.left,-1,-1,99);
      }
      p.follow=(Array.isArray(p.follow)?p.follow:[]).filter(exists);
      p.temp=int(p.temp,0,0,18);
    }
    const lead=units.find(u=>u.id===s.leader);
    const planned=estimate(lead,s.oath,s.extra).total;
    s.initial=s.configured?int(s.initial,planned,0,9999):planned;
    s.current=s.configured?int(s.current,s.initial,0,9999):s.initial;
    if(!units.length){
      Object.assign(s,{current:0,initial:0,configured:false,oath:'none',leadUsed:false,name:'',oathTarget:'',extra:0,links:{},pendingHits:[],shared:{},paid:{}});
    }
    s.pendingHits=(Array.isArray(s.pendingHits)?s.pendingHits:[]).filter(x=>x&&typeof x==='object'&&typeof x.name==='string').slice(0,50);
    const occupied=new Set();
    s.running=(Array.isArray(s.running)?s.running:[]).filter(a=>{
      if(!a||!valid(tactics,a.key)||!exists(a.by)||!Array.isArray(a.with))return false;
      const source=units.find(u=>u.id===a.by);
      if(source.mode!=='squad'||occupied.has(source.id))return false;
      a.with=[source.id,...units.filter(u=>u!==source&&u.mode==='squad'&&a.with.includes(u.id)&&
        !occupied.has(u.id)&&support(source,u,battle).ok&&(!tactics[a.key].chapter||a.shared||chapter(source)===chapter(u))).map(u=>u.id)];
      a.with.forEach(id=>occupied.add(id));
      return true;
    });
  }
  const brothers=u=>marines().filter(v=>u!==v);
  const supported=u=>brothers(u).filter(v=>support(u,v).ok);
  const linkFor=u=>team().running.find(a=>a.with.includes(u.id));
  function detach(u){
    const s=team();
    s.running=s.running.filter(a=>a.by!==u.id);
    s.running.forEach(a=>a.with=a.with.filter(id=>id!==u.id));
  }
  function adjust(value,reason){
    const s=team(),old=s.current;
    s.configured=true;
    s.current=int(value,old,0,9999);
    log(reason+' · 凝聚力 '+old+' → '+s.current);
  }
  const loss=(n,reason='凝聚力损害')=>adjust(team().current-Math.max(0,Math.trunc(n)),reason);
  function hit(u,w,raw){
    if(!marine(u)||u.mode!=='squad'||!w)return;
    const q=w.qualities||'',s=team();
    const dev=/毁灭性|毁灭力|毁灭打击|摧毁|毁灭|破坏性|devastating/i.test(q);
    const shock=raw>=10&&(dev||/爆炸|爆破|爆裂|blast/i.test(q)||(!w.melee&&/基本|基础|basic/i.test(w.category)&&/精确|精准|准确|accurate/i.test(q)&&!/不精确|不精准|不准确|inaccurate/i.test(q)));
    if(!dev&&!shock)return;
    // 212 limits ordinary shock once per Turn. p.142 Devastating also
    // causes its own point independently of wounds. Queue the leader saves.
    function queue(label){
      s.pendingHits.push({name:u.name+' · '+w.name+' · '+label,turn:s.turn});
      log(u.name+' 受到'+label+'，待队长在小队模式中抵御 1 点凝聚力损害');
    }
    if(shock&&s.shockTurn!==s.turn){s.shockTurn=s.turn;queue('重击 '+raw);}
    if(dev)queue('毁灭特性');
  }
  function effects(u){
    const result={hit:0,damage:0,sb:0,zeal:0,thunder:false,will:0,resist:0,meleePen:0,meleeHit:0,parry:0,halfDamage:false,noParryDodge:false,furyAt:10,temp:0,notes:[],weaponOath:false};
    if(!marine(u)||!team()||!info(u))return result;
    const s=team(),m=member(u),r=rank(u),a=linkFor(u);
    if(s.oath==='emperor')result.will=10;
    if(s.oath==='loyalty'&&u===leader())result.resist=10;
    if(s.oath==='weapon')result.weaponOath=true;
    if(s.oath==='knowledge'||s.oath==='weapon')result.notes.push(oaths[s.oath].benefit+(s.oathTarget?'（'+s.oathTarget+'）':''));
    if(m.pending)result.notes.push(m.pending==='skip'?'反应入队失败，下一回合停动。':'下次回合开始入队。');
    if(m.down)result.notes.push('失能，无法提供支援。');
    if(u.mode==='solo'){
      for(const k of Object.keys(m.powers)){
        const power=solo[k];
        if(power)result.notes.push(power.name+' · '+power.text(r));
      }
      if(m.powers.strength)result.sb=Math.floor((u.s||0)/10)*(r>=7?2:1);
      if(m.powers.zeal)result.zeal=r;
      result.thunder=!!m.powers.thunder;
      if(m.powers.frenzy){result.meleePen=r>=5?4:r>=3?2:0;result.furyAt=r>=7?8:9;}
      if(m.powers.stoic)result.temp=m.temp;
      if(chapter(u)==='wolf')result.notes.push(solo.senses.name+' · '+solo.senses.text(r));
    }else if(a){
      const initiator=find(a.by),t=tactics[a.key];
      if(initiator){
        const level=rank(initiator);
        if(a.key==='lead')result.hit=fellowship(initiator)*(level>=4?2:1);
        if(a.key==='fury')result.meleeHit=level>=4?20:10;
        if(a.key==='shield'&&level>=5)result.parry=20;
        if(a.key==='pain'){result.halfDamage=true;result.noParryDodge=level<5;}
        result.notes.push(t.name+' · '+t.text(rank(initiator),initiator));
      }
    }
    return result;
  }
  function absorb(u,n){
    if(!marine(u)||!member(u))return;
    const m=member(u);
    m.temp=Math.max(0,m.temp-Math.max(0,n));
    if(!m.temp)delete m.powers.stoic;
  }
  function enter(u,ids=[]){
    const people=[u,...supported(u).filter(v=>ids.includes(v.id)&&v.mode!=='squad')];
    for(const v of people){
      const m=member(v);
      v.mode='squad';
      // The consequences of one's own failed reaction remain if a different
      // Battle-Brother later offers entry before the forfeited turn.
      if(m.pending!=='skip')m.pending='';
      m.follow=[];
    }
    log(people.map(v=>v.name).join('、')+' 进入小队模式');
  }
  function leave(u,reason){
    detach(u);u.mode='solo';member(u).follow=[];
    log(u.name+' 返回单人模式 · '+reason);
  }
  function begin(u){
    const s=team();s.turn++;
    s.running=s.running.filter(a=>tactics[a.key].span==='mission');
    if(!marine(u))return;
    const m=member(u);
    m.busy=false;
    for(const k of Object.keys(m.powers)){
      const p=m.powers[k];
      if(p.left>0&&--p.left===0){delete m.powers[k];log(u.name+' · '+solo[k].name+' 结束');}
    }
    if(m.pending==='skip'){
      u.used=2;u.attacked=true;m.pending=u.mode==='squad'?'':'enter';
      log(u.name+' 反应入队失败，本回合停动');
    }else if(m.pending==='enter'){
      m.pending='';
      if(s.current>=1&&supported(u).length)enter(u,m.follow);
      else log(u.name+' 入队中止 · 缺少支援或凝聚力');
      m.follow=[];
    }
    if(u.mode==='squad'&&(s.current<1||!supported(u).length))leave(u,m.down?'失能':s.current<1?'凝聚力耗尽':'无支援');
  }
  function round(){
    for(const u of marines()){
      const m=member(u);
      m.tried=false;m.exemplar=false;
    }
  }
  function challenge(d,mod=0){
    const s=team(),threshold=s.current+(s.oath==='loyalty'?1:0)+mod;
    return {roll:d,threshold,ok:d<=threshold};
  }
  function tryEnter(u,how,d,ids,override=false){
    const m=member(u),s=team(),react=how==='react'||(how==='lead'&&(u!==active()||u.used||u.attacked));
    if(!override){
      if(how==='react'&&u===active())return '自己回合请用自由动作或全动作入队。';
      if(u.mode==='squad')return '已处于小队模式。';
      if(m.down)return '失能者不能入队。';
      if(m.pending||m.tried)return '已在列队或本轮已尝试过。每名成员每轮仅可主动尝试一次。';
      if(s.current<1||!supported(u).length)return '须至少有 1 点凝聚力，并有另一名战斗兄弟在支援范围内。';
      if(how==='lead'&&(u.id!==s.leader||s.leadUsed))return '队长每任务仅可集结一次。';
      if(!react&&u!==active())return '非自己的回合请用反应。';
      if(react&&u.reacted)return '当前反应已用。';
      if(how==='full'&&u.used>0)return '没有完整的全动作。';
    }
    s.configured=true;m.tried=true;
    if(react)u.reacted=true;
    if(how==='lead'){s.leadUsed=true;log('队长集结 · 本任务已使用');enter(u,ids);return;}
    if(how!=='full'){
      const test=challenge(d);
      log(u.name+' 入队挑战 '+d+' / '+test.threshold+' · '+(test.ok?'通过':'失败'));
      if(test.ok){enter(u,ids);return;}
    }
    if(!react){u.used=2;u.attacked=true;}
    m.pending=react?'skip':'enter';m.follow=ids;
    log(u.name+(react?' 失去下回合，再下一回合开始入队':' 本回合停动，下回合开始入队'));
  }
  function onFate(u,d){
    if(!marine(u)||u.mode!=='solo'||!info(u)?.powers?.grace)return;
    const roll=d||die(10),ok=roll<=rank(u);
    if(ok)u.fate++;
    log(u.name+' 帝皇的恩惠 '+roll+' / '+rank(u)+(ok?' · 返还命运点':' · 未返还'));
  }
  function spendFate(u,bonus,d){
    u.fate--;
    onFate(u,d);
    adjust(team().current+bonus,u.name+' 专门消费 1 命运点');
  }
  function useSolo(u,k,override=false){
    const p=solo[k],r=rank(u),m=member(u);
    if(!override){
      if(u.mode!=='solo'||(m.down&&k!=='vigour')||m.pending)return '需在单人模式，且未失能或列队。';
      if(r<p.rank||p.chapter&&p.chapter!==chapter(u))return '未满足战团或等级条件。';
      if(m.used[k])return '本'+limits[p.limit||p.special?.limit]+'已使用。';
      if(p.action.startsWith('回合开始')&&(u!==active()||u.used||u.attacked))return '只能在自己的回合开始时发动。';
      if(p.action==='自由'&&u!==active())return '只能在自己的回合发动。';
      if(p.action.endsWith('反应')&&u!==active()&&u.reacted)return '反应已用。';
    }
    if(p.action.endsWith('反应')&&u!==active())u.reacted=true;
    if(p.special){
      if(!override&&r<p.special.rank)return '等级不足。';
      m.used[k]=p.special.limit;
      log(u.name+' · '+p.name+' · '+p.special.title);
      return;
    }
    if(p.limit)m.used[k]=p.limit;
    const left=p.duration(r);
    if(left)m.powers[k]={left};
    if(k==='stoic')m.temp=r>=7?18:r>=3?12:6;
    if(k==='vigour'&&r>=5)u.hp=Math.min(u.max,u.hp+r);
    log(u.name+' · '+p.name+'　'+p.text(r));
  }
  const eligible=(u,t)=>t.chapter?t.chapter===chapter(u):oaths[team().oath].keys.includes(t.key);
  const cost=t=>team().paid[t.key]?0:t.cost;
  const canShare=(u,t)=>!!t.chapter&&/战术专[家长精]|tactical expertise/i.test(u.ability||'');
  const sharingKey=(u,t)=>u.id+':'+t.key;
  const expertiseMod=u=>rank(u)>=7?20:rank(u)>=3?0:-20;
  function useTactic(u,key,recipients,override=false){
    const m=member(u),s=team(),r=rank(u),t=tactics[key],action=actionOf(t,r),price=cost(t);
    const used=action==='半动作'?1:action==='全动作'?2:0;
    const shared=s.shared[sharingKey(u,t)]===true;
    if(!override){
      if(u.mode!=='squad'||m.down)return '先进入小队模式。';
      if(!eligible(u,t))return '请核对任务誓言与战团。';
      if(s.current<price)return '凝聚力不足。';
      if(linkFor(u)||m.busy)return '同一时间只能维持或受益于一项战术。已参与行动须等到自己下回合开始。';
      if(action==='反应'?u.reacted:u!==active())return action==='反应'?'本次反应已用。':'须在发动者自己的回合使用。';
      if(u.used+used>2)return '剩余动作不足。';
      if(key==='rally'&&m.used.rally)return '本团次战争口号已使用。';
      if(key==='lightning'&&state.round>1)return '闪电打击须在战斗开始时使用。';
    }
    const recipientsOK=supported(u).filter(v=>recipients.includes(v.id)&&v.mode==='squad'&&
      (override||(!member(v).busy&&!linkFor(v)&&(!t.chapter||shared||chapter(v)===t.chapter))));
    const members=key==='rally'?[u]:[u,...recipientsOK];
    if(override&&u.mode!=='squad')u.mode='squad';
    if(action==='反应')u.reacted=true;
    else u.used=Math.min(2,u.used+used);
    if(price)loss(price,u.name+' 发动'+t.name);
    if(['mission','combat'].includes(t.span))s.paid[key]=t.span;
    for(const v of members){
      if(override)detach(v);
      member(v).busy=true;
    }
    if(key==='rally'){m.used.rally='session';adjust(s.current+fellowship(u),'战争口号');}
    else s.running.push({key,by:u.id,with:members.map(v=>v.id),shared});
    log((override?'GM 裁定 · ':'')+t.name+'（'+action+'）· '+members.map(v=>v.name).join('、')+'　'+t.text(r,u));
  }
  function resetPeriod(period){
    const s=team();
    for(const u of marines()){
      const m=member(u);
      for(const k of Object.keys(m.used))if(m.used[k]===period)delete m.used[k];
      if(period==='combat'){
        m.busy=m.tried=m.exemplar=false;m.pending='';m.follow=[];
        for(const k of Object.keys(m.powers))if(solo[k].limit==='combat'||m.powers[k].left>0)delete m.powers[k];
        m.temp=0;
      }
    }
    if(period==='combat'){
      for(const u of marines())if(u.mode==='squad'&&(s.current<1||!supported(u).length))leave(u,'战斗间失去支援或凝聚力');
      s.running=s.running.filter(a=>tactics[a.key].span==='mission');
      for(const k of Object.keys(s.paid))if(s.paid[k]==='combat')delete s.paid[k];
      for(const k of Object.keys(s.shared))if(tactics[k.split(':')[1]]?.span!=='mission')delete s.shared[k];
      s.turn++;
    }
    log('重置'+limits[period]+'次数');
  }

  function startMission(u,oath,extra,current,name,target){
    const s=team();
    const planned=estimate(u,oath,extra);
    Object.assign(s,{name,leader:u.id,oath,oathTarget:target,extra,configured:true,
      initial:planned.total,current:int(current,planned.total,0,9999),leadUsed:false,
      paid:{},shared:{},running:[],pendingHits:[],shockTurn:null});
    resetPeriod('combat');
    for(const v of marines())v.mode='solo';
    log('开始任务'+(name?'「'+name+'」':'')+' · '+u.name+' 领队 · '+oaths[oath].name+' · 凝聚力 '+s.current+'（起始 '+s.initial+'）');
  }
  function join(u,a){
    if(u.mode!=='squad'||member(u).busy||linkFor(u))return '须在小队模式且尚未受益于其他战术。';
    const v=find(a.by),t=tactics[a.key];
    if(u!==active()||u.used||u.attacked||t.span!=='mission')return '须在自己的回合开始时以自由动作加入维持中的战术。';
    if(!support(v,u).ok||t.chapter&&!a.shared&&chapter(u)!==t.chapter)return '未满足支援距离或战团条件。';
    a.with.push(u.id);member(u).busy=true;
    log(u.name+' 加入'+t.name);
  }
  function checkShock(roll,mod,ignore=false){
    const s=team(),event=s.pendingHits.shift(),l=leader(),fx=effects(l);
    if(ignore){log('GM 免除 · '+event.name);return;}
    const tn=l.fel+command(l)+fx.hit+fx.resist+mod;
    const msg=event.name+' · 队长'+(trained(l)?'指挥':'交际')+' '+roll+' / '+tn;
    if(roll<=tn)log(msg+' · 抵御成功');
    else loss(1,msg+' · 抵御失败');
  }
  function share(u,t,d,mod){
    const s=team(),k=sharingKey(u,t);
    if(!canShare(u,t)||!eligible(u,t)||u.mode!=='squad'||member(u).down)return '需以战术专精在小队模式使用本战团战术。';
    if(valid(s.shared,k))return '此战术已经检定。';
    const tn=u.fel+command(u)+expertiseMod(u)+effects(u).hit+mod;
    s.shared[k]=d<=tn;
    log(u.name+' 战术专精 · '+t.name+' 指挥 '+d+' / '+tn+(s.shared[k]?' · 可跨战团共享':' · 只限本战团'));
  }
  const note=html=>'<p class="hint">'+html+'</p>';
  const line=html=>'<div class="line">'+html+'</div>';
  const cluster=html=>'<div class="cluster">'+html+'</div>';
  const h3=label=>'<h3>'+label+'</h3>';
  const card=html=>'<div class="hit">'+html+'</div>';
  const section=(key,title,body,open=false)=>disclosure(title,body,open).replace('<details ','<details data-team="'+key+'" ');
  const d10=(id,label='d10')=>field(id,label,'',1,10,'',true);
  const mode=u=>u.mode==='solo'?'单人':'小队';
  const roster=()=>marines().map(v=>[v.id,v.name+' · '+mode(v)]);
  const who=u=>esc(u.name);
  const inputDie=(id,sides=100)=>num(id)||die(sides);
  const checked=(us,prefix)=>us.filter(v=>yes(prefix+v.id)).map(v=>v.id);
  const reminder=u=>member(u).down?'失能':member(u).pending==='enter'?'下回合入队':member(u).pending==='skip'?'下回合停动':mode(u)+'模式';
  function setup(u){
    const s=team(),cardData=u.mission||{},fromCard=cardData.name||cardData.oath||cardData.leader||cardData.cohesion!=null;
    return section('setup','任务准备 · 队长与誓言',
      (fromCard?line(note('卡上任务 · '+[cardData.name,cardData.leader,cardData.oath,cardData.cohesion].filter(x=>x!=null&&x!=='').map(esc).join(' / '))+
        btn('teamLoad','从此卡填入')):'')+
      grid(pick('teamLeader','队长',roster(),s.leader,'double')+pick('teamOath','任务誓言',Object.entries(oaths).map(([k,o])=>[k,o.name]),s.oath,'double')+
        txt('teamName','任务名',s.name,'double',false)+txt('teamSubject','指定敌人 / 备注',s.oathTarget,'double',false)+
        field('teamExtra','其他初始修正',s.extra,-100,100)+field('teamStart','当前凝聚力','',0,9999,'',true))+
      '<div id="teamPlan"></div>'+note('当前值留空按公式填满。开始新任务会清除维持战术、待抵御损害和战斗次数，所有人回到单人模式。团次和游戏日次数单独重置。')+
      btn('teamStartBtn','开始新任务','primary'),!s.configured);
  }
  function plan(){
    const v=find(num('teamLeader')),k=str('teamOath'),o=oaths[k],result=estimate(v,k,num('teamExtra'));
    $('teamPlan').innerHTML='<b>初始 '+result.total+'</b>　'+result.formula+
      '<p>队长职业 · '+o.req+(o.allowed.test(v.specialty)?'':' <strong>（不满足，需 GM 裁定）</strong>')+'　'+o.benefit+'</p>'+
      (o.keys.length?note('开放战术　'+o.keys.map(key=>tactics[key].name).join('、')):'');
  }
  function connections(u){
    const s=team();
    return section('range','支援范围 · '+maxRange(u)+' 米'+(rank(u)<4?'目视':'通话')+' · '+supported(u).length+' 人',
      note('从发动者计算。距离优先用手填值，留空跟随战术地图。未上图视为同处。双方距离和联络共用，等级各自计算。')+
      tick('teamDown','已昏迷或死亡',member(u).down)+brothers(u).map(v=>{
        const r=support(u,v);
        return '<div class="dwRange"><span>'+who(v)+' · '+reminder(v)+'<br><b>'+r.source+' '+Number(r.metres.toFixed(1))+' 米 · '+(r.ok?'可支援':'不可支援')+'</b></span>'+
          field('teamDist'+v.id,'手填米数',s.links[keyFor(u,v)]?.distance??'',0,999999,'',true)+
          pick('teamComm'+v.id,'联络', [['sight','可目视'],['vox','仅通话'],['none','中断']],r.contact)+'</div>';
      }).join('')+btn('teamSaveRange','保存支援条件'));
  }
  function toggleMode(u){
    const s=team(),m=member(u),isSolo=u.mode==='solo';
    if(!isSolo)return line(note('回合开始检查失能、凝聚力和支援。退出时结束自己维持的战术。')+btn('teamLeave','自由动作 · 回到单人'));
    if(m.pending)return note('已列队。'+(m.pending==='skip'?'失去下一回合，随后入队。':'下次回合开始入队。'));
    const followers=supported(u).filter(v=>v.mode==='solo');
    return section('join','进入小队模式 · 挑战值 '+challenge(0).threshold,
      (followers.length?'<b>自愿随行</b><div class="flags">'+followers.map(v=>tick('teamFollow'+v.id,who(v),true)).join('')+'</div>': '')+
      note('全动作无需检定，下回合入队。自由动作或反应掷 d10，≤ 挑战值立即入队。失败会损失当前回合（反应则损失下回合），随后在自己回合开始入队。')+
      '<div class="dwControls">'+d10('teamRoll')+btn('teamFree','自由动作','primary')+btn('teamReact','反应入队')+btn('teamFull','全动作')+
      (s.leader===u.id&&!s.leadUsed?btn('teamLead','队长集结 · 免检一次'):'')+'</div>'+
      note(!supported(u).length?'须有另一名战斗兄弟在支援范围内。':s.leadUsed?'队长已集结。':'队长每任务可在自己回合开始或花费反应免检集结一次。'),true);
  }
  function personal(u){
    const m=member(u),r=rank(u);
    const list=Object.entries(solo).filter(([,p])=>!p.chapter||chapter(u)===p.chapter);
    list.sort((a,b)=>Number(!!b[1].chapter)-Number(!!a[1].chapter)||a[1].rank-b[1].rank);
    function item([key,p]){
      const power=m.powers[key],used=m.used[key];
      const status=power?(power.left>0?'余 '+power.left+' 轮':'持续中')+(key==='stoic'?' · 临时承伤 '+m.temp:''):used?'本'+limits[p.limit||p.special?.limit]+'已用':p.limit?'每'+limits[p.limit]+'一次':'常驻';
      return card(line('<b>'+(p.chapter?'战团 · ':'')+p.name+'</b><span>等级 '+p.rank+'　'+p.action+'　'+status+'</span>'+
        (power?btn('teamStop'+key,'结束'):p.limit||r>=p.special?.rank?btn('teamUse'+key,used?'已用':p.special?.title||'发动',used?'':'primary'):''))+
        note(p.text(Math.max(r,p.rank)))+(p.limit&&p.duration(Math.max(r,p.rank))>0?'<small>持续 '+p.duration(Math.max(r,p.rank))+' 轮</small>':''));
    }
    const locked=list.filter(([,p])=>p.rank>r);
    return h3('单人能力')+note('晋级加成按当前等级显示。持续轮数在本人回合开始递减。临时承伤、恢复承伤、血怒穿甲和正义之怒阈值联动战斗，条件加值与重掷由 GM 确认。')+
      list.filter(([,p])=>p.rank<=r).map(item).join('')+
      (locked.length?section('high','尚未解锁 · '+locked.length,locked.map(item).join('')):'');
  }
  function commandPanel(u){
    const s=team(),l=leader(),pending=s.pendingHits[0],fx=effects(l),m=member(u);
    return (pending?'<div class="review"><b>待抵御凝聚力损害 · '+s.pendingHits.length+' 次</b>'+
      note(esc(pending.name)+'　减免前重击每回合最多触发一次。毁灭特性另算。')+
      '<div class="dwControls">'+rollField('teamShockRoll',who(l)+' · '+(trained(l)?'指挥':'交际')+' '+(l.fel+command(l)+fx.hit+fx.resist))+
      field('teamShockMod','修正',0,-100,100)+btn('teamShock','队长抵御','primary')+btn('teamTake','承受 −1')+btn('teamIgnore','GM 免除')+'</div></div>':'')+
      section('pool','凝聚力 · 恢复、损害与维持挑战',
        cluster(btn('teamGoal','达成目标 +1')+btn('teamBond','兄弟情谊 +1')+btn('teamLoss','损害 −1'))+
        note('当前凝聚力可以高于初始值。专为恢复凝聚力花费命运，其他用途不返还凝聚力。')+
        '<div class="dwControls">'+btn('teamFate',who(u)+' · 花费 1 命运（余 '+u.fate+'）')+
        tick('teamBanner','队长携战旗 +1')+tick('teamExemplar','典范 · 改用交际加值',false)+
        (m.powers.grace?d10('teamGrace','恩泽 d10'):'')+'</div>'+
        '<div class="dwControls">'+d10('teamKeepRoll','维持 d10 ≤ '+challenge(0).threshold)+field('teamKeepMod','挑战值修正',0,-20,20)+
        tick('teamBreak','失败退出小队',u.mode==='squad')+btn('teamKeep','凝聚挑战')+'</div>'+
        '<div class="dwControls">'+field('teamInitial','初始',s.initial,0,9999)+field('teamCurrent','当前',s.current,0,9999)+btn('teamAdjust','GM 修订数值')+'</div>');
  }
  let selected='',focus=0,lastActor=0;
  function tacticPreview(u){
    const k=str('teamTactic'),t=tactics[k],s=team(),r=rank(u),shared=s.shared[sharingKey(u,t)];
    selected=k;
    const available=supported(u).filter(v=>v.mode==='squad'&&!member(v).busy&&!linkFor(v)&&(!t.chapter||shared||chapter(v)===t.chapter));
    $('teamPreview').innerHTML=card(line('<b>'+t.name+'　'+actionOf(t,r)+'</b><span>消耗 '+cost(t)+' 凝聚力 · '+spans[t.span]+'</span>')+
      note(t.text(r,u))+
      (t.chapter?note(shared?'战术专精已通过，可跨战团共享。':'限同战团。'+(shared===false?'战术专精检定失败。':'')):'')+
      (canShare(u,t)&&shared===undefined?'<div class="dwControls">'+rollField('teamExpertRoll','战术专精 · 指挥 '+(u.fel+command(u)+expertiseMod(u)+effects(u).hit))+
        field('teamExpertMod','修正',0,-100,100)+btn('teamExpert','检定跨团共享')+'</div>':'')+
      (k==='rally'?'':available.length?'<div class="flags">共同参与　'+available.map(v=>tick('teamWith'+v.id,who(v),true)).join('')+'</div>':note('当前无可共同参与的队友。请核对模式、支援范围、战团与已有战术。'))+
      btn('teamActivate','发动战术','primary'));
  }
  function orders(u){
    const s=team(),all=Object.values(tactics),current=all.filter(t=>eligible(u,t));
    const items=[...current,...all.filter(t=>!eligible(u,t))].map(t=>[t.key,(eligible(u,t)?'':'GM · ')+(t.chapter?'战团':'圣典')+(t.defence?'防御':'进攻')+' · '+t.name+'　'+cost(t)+' 点']);
    return h3('小队战术')+s.running.map((a,i)=>{
      const t=tactics[a.key],v=find(a.by);
      return card(line('<b>'+t.name+' · '+who(v)+'</b><span>'+a.with.map(id=>who(find(id))).join('、')+'</span>'+
        (a.with.includes(u.id)?btn('teamDetach'+i,u===v?'结束战术':'退出战术'):t.span==='mission'?btn('teamAttach'+i,'加入维持'):''))+
        note(t.text(rank(v),v)));
    }).join('')+
      pick('teamTactic','按任务誓言与战团列出可用战术，其他战术需 GM 裁定',items,current.some(t=>t.key===selected)?selected:items[0][0])+
      '<div id="teamPreview"></div>'+note('按发动者等级结算。圣吉列斯之怒的 WS、盾与剑的格挡、不畏疼痛的减伤及反应限制自动应用，SB 与 TB 手动调整。维持战术可在自己回合免费加入。已参与者须等到自己下回合方可另选。附赠攻击在攻击页单独结算，有条件的修正由 GM 输入。');
  }


  function extras(u){
    const abilities=Array.isArray(u.abilities)?u.abilities.filter(a=>a?.name):[];
    return (abilities.length?section('import','角色卡能力 · '+abilities.length,note('保留导入卡的职业、战团和扩展说明。若与上方判定不符，按本桌采用的规则裁定。')+
      abilities.map(a=>'<p><strong>'+esc(a.name)+'</strong>　'+[a.group,a.condition,a.action,a.effect,a.source].filter(Boolean).map(esc).join(' · ')+'</p>').join('')):'')+
      section('resets','场次管理与规则依据',
        note('次数按全队刷新。新战斗保留已付费的任务战术，仍满足支援与凝聚力条件时可以继续维持。')+
        cluster(Object.entries(limits).map(([k,label])=>btn('teamReset'+k,'重置'+label+'次数')).join(''))+
        note('英文核心书 pp. 85、118、142、171、211–225、228–230。'+
          '<a href="https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf" target="_blank" rel="noopener">官方 Living Errata v1.1 ↗</a> pp. 2、4–5、9。扩展战团自行裁定。'));
  }
  function draw(host,view){
    const s=team(),isSquad=view==='squad',units=marines();
    // Navigation keeps hidden panels mounted. Remove the stale form before
    // creating another copy of shared controls with the same element ids.
    document.querySelectorAll('.dwTeam').forEach(el=>{if(el.parentElement!==host)el.remove();});
    if(!units.length){
      host.innerHTML='<h2>'+ (isSquad?'小队':'单人')+'模式</h2><p class="note">先添加或导入星际战士。进入小队模式需要至少两名战斗兄弟。</p>';
      return;
    }
    if(lastActor!==state.actor||!marine(find(focus))){
      lastActor=state.actor;
      focus=marine(active())?lastActor:units[0].id;
    }
    const u=find(focus),m=member(u),o=oaths[s.oath];
    const previous=host.querySelector('.dwTeam[data-view="'+view+'"]');
    const opened=Array.from(previous?.querySelectorAll('details[data-team]')||[],el=>[el.dataset.team,el.open]);
    host.innerHTML='<div class="dwTeam" data-view="'+view+'">'+
      line('<h2>'+(isSquad?'小队模式':'单人模式')+'</h2>'+cluster(btn('teamOther',isSquad?'单人能力':'小队战术')+btn('teamAttack','攻击结算 →')))+
      '<div class="stats"><b>凝聚力 '+s.current+'</b>初始 '+s.initial+'　队长 '+who(leader())+'　'+o.name+'　'+esc(s.name)+'</div>'+
      '<div class="dwControls">'+pick('teamMember','查看成员',roster(),focus)+
      (u===active()?'<span>当前行动者</span>':btn('teamAct','设为行动者'))+
      tick('teamOverride','GM 裁定')+(m.pending?btn('teamCancel','GM 取消列队'):'')+'</div>'+
      note([reminder(u),u.chapter,u.specialty,u.ability,'等级 '+rank(u),'剩 '+(2-u.used)+' 个半动作',u.reacted?'反应已用':'反应可用'].filter(Boolean).map(esc).join(' · '))+
      '<div id="teamMsg" role="status"></div>'+
      (isSquad?note(o.benefit+' '+esc(s.oathTarget))+commandPanel(u)+setup(u)+connections(u)+toggleMode(u)+orders(u):
        (u.mode==='squad'?toggleMode(u):'')+personal(u))+
      extras(u)+'</div>';
    for(const [key,open] of opened){
      const el=host.querySelector('details[data-team="'+key+'"]');
      if(el)el.open=open;
    }
    function alertTeam(message){
      const el=$('teamMsg');
      if(!el)return;
      el.textContent=message;
      if(el.getBoundingClientRect().top<0)el.scrollIntoView({block:'nearest'});
    }
    const on=(id,f)=>{if($(id))$(id).onclick=f;};
    function action(id,fn,fields=[]){
      on(id,()=>{
        if(fields.some(k=>$(k)&&!$(k).reportValidity()))return;
        const error=change(()=>{
          const gm=yes('teamOverride');
          const message=fn(gm);
          if(message)return message;
          if(gm)log('GM 裁定 · '+u.name+' · '+$(id).textContent);
        },{reject:true});
        if(error)alertTeam(error);
      });
    }
    $('teamMember').onchange=()=>{focus=num('teamMember');draw(host,view);};
    on('teamOther',()=>scope.dwNavigate(isSquad?'solo':'squad'));
    on('teamAttack',()=>scope.dwNavigate('attack'));
    action('teamAct',()=>{state.actor=u.id;});
    action('teamCancel',()=>{m.pending='';m.follow=[];m.tried=false;log('GM 取消列队 · '+u.name);});
    action('teamLeave',gm=>{
      if(!gm&&u!==active())return '只能在自己的回合退出小队模式。';
      leave(u,gm?'GM 裁定':'自由动作');
    });
    for(const k of Object.keys(limits))action('teamReset'+k,()=>resetPeriod(k));
    if(!isSquad){
      for(const k of Object.keys(solo)){
        action('teamUse'+k,gm=>useSolo(u,k,gm));
        action('teamStop'+k,()=>{delete m.powers[k];if(k==='stoic')m.temp=0;log(u.name+' 结束'+solo[k].name);});
      }
      return;
    }
    for(const k of ['teamLeader','teamOath','teamExtra'])$(k).oninput=plan;
    plan();
    on('teamLoad',()=>{
      const data=u.mission||{},v=units.find(v=>v.name===data.leader);
      $('teamName').value=data.name||'';
      $('teamLeader').value=(v||leader()).id;
      $('teamOath').value=oathKey(data.oath);
      $('teamStart').value=data.cohesion??'';
      plan();
      alertTeam('已填入，请核对后开始新任务。'+(!v&&data.leader?'未找到卡上队长，暂用现任队长。':'')+
        (data.oath&&str('teamOath')==='none'?'未知誓言，请手动选择。':''));
    });
    action('teamStartBtn',gm=>{
      const v=find(num('teamLeader')),k=str('teamOath');
      if(!gm&&!oaths[k].allowed.test(v.specialty))return '队长职业不符。请更换队长、誓言或勾选 GM 裁定。';
      host.querySelector('[data-team="setup"]').open=false;
      startMission(v,k,num('teamExtra'),str('teamStart'),str('teamName'),str('teamSubject'));
    },['teamExtra','teamStart']);
    action('teamSaveRange',()=>{
      m.down=yes('teamDown');
      for(const v of brothers(u)){
        const k='teamDist'+v.id;
        s.links[keyFor(u,v)]={distance:str(k)===''?null:num(k),contact:str('teamComm'+v.id)};
      }
      log(u.name+' 更新联络条件 · '+supported(u).length+' 人在支援范围内'+(m.down?' · 失能':''));
    },brothers(u).map(v=>'teamDist'+v.id));
    for(const how of ['Free','React','Full','Lead']){
      action('team'+how,gm=>tryEnter(u,how.toLowerCase(),inputDie('teamRoll',10),checked(brothers(u),'teamFollow'),gm),['teamRoll']);
    }
    action('teamGoal',()=>adjust(s.current+1,'达成任务目标'));
    action('teamBond',()=>adjust(s.current+1,'GM 奖励'));
    action('teamLoss',()=>loss(1,'额外损害'));
    action('teamAdjust',()=>{s.initial=num('teamInitial');adjust(num('teamCurrent'),'GM 设初始 '+s.initial);},['teamInitial','teamCurrent']);
    action('teamFate',gm=>{
      const banner=yes('teamBanner'),exemplar=yes('teamExemplar');
      if(u.fate<=0)return '没有可花费的命运点。';
      if(!gm&&banner&&u!==leader())return '须由佩戴背旗的队长花费命运点。';
      if(!gm&&exemplar&&!/典范|楷模|表率|榜样|exemplar/i.test((u.talents||[]).join(' ')))return '未在角色卡中找到典范天赋。如已具备，请勾选 GM 裁定。';
      if(!gm&&exemplar&&m.exemplar)return '每轮只能使用一次典范天赋。';
      if(exemplar)m.exemplar=true;
      spendFate(u,(exemplar?fellowship(u):1)+(banner?1:0),num('teamGrace'));
    },['teamGrace']);
    action('teamKeep',()=>{
      const {roll,threshold,ok}=challenge(inputDie('teamKeepRoll',10),num('teamKeepMod'));
      log(u.name+' 凝聚挑战 '+roll+' / '+threshold+(ok?' · 通过':' · 失败'));
      if(!ok&&yes('teamBreak')&&u.mode==='squad')leave(u,'维持失败');
    },['teamKeepRoll','teamKeepMod']);
    action('teamShock',()=>checkShock(inputDie('teamShockRoll'),num('teamShockMod')),['teamShockRoll','teamShockMod']);
    action('teamIgnore',()=>checkShock(0,0,true));
    action('teamTake',()=>loss(1,s.pendingHits.shift().name));
    function preview(){
      tacticPreview(u);
      action('teamExpert',()=>share(u,tactics[selected],inputDie('teamExpertRoll'),num('teamExpertMod')),['teamExpertRoll','teamExpertMod']);
      action('teamActivate',gm=>useTactic(u,selected,checked(brothers(u),'teamWith'),gm));
    }
    $('teamTactic').onchange=preview;
    preview();
    s.running.forEach((a,i)=>{
      action('teamDetach'+i,gm=>{
        if(!gm&&a.by===u.id&&(u!==active()||u.used||u.attacked||m.busy))return '只能在自己回合开始时结束维持。';
        detach(u);log(u.name+(a.by===u.id?' 结束':' 退出')+tactics[a.key].name);
      });
      action('teamAttach'+i,()=>join(u,a));
    });
  }
  scope.DWSquad={draw,normalize,begin,round,effects,hit,absorb,loss,leader,
    estimate,support,startMission,tryEnter,challenge,checkShock,useSolo,useTactic,leave,join,share,resetPeriod,spendFate,onFate};
})(typeof window==='object'?window:globalThis);
