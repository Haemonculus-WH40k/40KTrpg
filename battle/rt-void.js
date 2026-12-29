'use strict';
const Space=(()=>{
  const arcs={prow:'舰艏',port:'左舷',starboard:'右舷',aft:'舰艉',dorsal:'背部',keel:'龙骨'};
  const turnLimit=u=>E.large(u)?45:90;
  const arcName=k=>arcs[k]||'未指定';
  const blank=()=>({...structuredClone(VoidImport.hulls[4]),id:0,init:0,name:'',x:0,y:0,heading:0,shields:1,weapons:[]});
  const newWeapon=()=>({...VoidImport.weapons[1],name:'自定义宏炮'});
  function sanitize(w) {
    return {name:clean(w.name)||'未命名舰炮',kind:w.kind==='lance'?'lance':'battery',
      arc:Object.hasOwn(arcs,w.arc)?w.arc:'dorsal',range:int(w.range,6,1,999),crit:int(w.crit,5,0,99),
      strength:int(w.strength,1,1,40),damage:E.dice(w.damage)?clean(w.damage):'1d10',
      note:clean(w.note,450),offline:!!w.offline};
  }
  function normalize(raw){
    const out=blank();
    for(const k of ['kind','hull','name'])out[k]=clean(raw[k])||out[k];
    for(const k of ['init','bonus','manoeuvre','detection','speed','armor','prowArmor','turrets','gunnery','max','hp','shields','crew','morale','maxCrew','maxMorale','skill','heading','evasion','helmBoost','detectBoost','flank','lock','focusId','id']){
      const signed=['init','bonus','manoeuvre','detection','gunnery','evasion'].includes(k);
      out[k]=int(raw[k],out[k]??0,signed?-999:0,['id','focusId'].includes(k)?1e9:9999);
    }
    out.newHeading=!!raw.newHeading;out.helmsman=clean(raw.helmsman);out.helmSkill=int(raw.helmSkill,out.skill,0,200);out.heading%=360;out.max=Math.max(1,out.max);out.hp=Math.min(out.hp,out.max);
    out.maxCrew=Math.max(out.crew,out.maxCrew);out.maxMorale=Math.max(out.morale,out.maxMorale);
    for(const k of ['x','y'])out[k]=Number.isFinite(+raw[k])?Math.max(-100000,Math.min(100000,+raw[k])):0;
    out.weapons=(Array.isArray(raw.weapons)?raw.weapons:[]).map(sanitize);
    out.moved=!!raw.moved;out.fired=!!raw.fired;
    out.officers=Array.isArray(raw.officers)?raw.officers.map(x=>clean(x)):[];
    out.hazards=clean(raw.hazards,600);
    return out;
  }
  function deploy(u){
    // The generator has no tactical coordinates. Suggest distinct, editable stations.
    const n=state.units.length;
    u.x=4*Math.floor(n/2)*((n%2)?1:-1);u.y=n%2?-6:6;u.heading=n%2?180:0;
    while(state.units.some(s=>s.x===u.x&&s.y===u.y))u.x+=4;
  }
  function demo(){
    const w=VoidImport.weapons;
    return [{...blank(),name:'远航之誓号',init:11,skill:40,weapons:[w[1],w[3]],x:0,y:5},
      {...VoidImport.hulls[3],name:'灰烬掠夺者',init:6,x:0,y:-6,heading:180,shields:1,weapons:[w[0],w[5]]}];
  }
  function describe(w){return arcName(w.arc)+' · '+(w.kind==='battery'?'宏炮':'光矛')+'　强度 '+w.strength+' · '+w.damage+' · 暴击 '+w.crit+' · '+w.range+' VU'+(w.offline?' · 离线':'');}
  function editor(u){
    const coords=(k,label)=>'<label>'+label+'<input id="'+k+'" value="'+Number(u[k].toFixed(3))+'" type="number" step="any" min="-100000" max="100000" required></label>';
    const items=[['speed','速度 VU'],['manoeuvre','机动性',-200],['detection','探测',-200],['turrets','防御炮塔'],['armor','装甲'],['prowArmor','舰艏装甲'],['shields','虚空盾'],['skill','船员技能'],['hp','船体耐久'],['max','耐久上限',1],['crew','船员人口'],['morale','士气'],['init','先攻',-200],['bonus','先攻修正',-99],['gunnery','舰炮 BS 修正',-99],['heading','航向 °',0,359]];
    $('profile').innerHTML='<h3>舰籍与战况</h3>'+grid(txt('name','舰名',u.name)+pick('typePreset','选择裸船壳', [['','保留现有配置'],...VoidImport.hulls.map((h,i)=>[i,h.hull])],'','double')+
      txt('hull','船壳',u.hull)+txt('kind','舰种',u.kind)+items.map(([k,l,min=0,max=999])=>field(k,l,u[k],min,max)).join('')+
      coords('x','东西轴 X · 东为正')+coords('y','南北轴 Y · 南为正')+txt('hazards','损管记录',u.hazards,'double',false))+
      '<p class="note">初始舰位仅供演练，请按场景调整。航向自北顺时针。舰艏装甲填该侧总值。船壳预设只改基础性能，护盾、舰炮和组件修正需另外配置。船员和士气填写当前点数。</p>';
    $('hazards').maxLength=600;
    $('typePreset').onchange=()=>{
      if(!str('typePreset'))return;
      const h=VoidImport.hulls[num('typePreset')];
      for(const k of ['hull','kind','speed','manoeuvre','detection','armor','prowArmor','turrets','hp','max'])$(k).value=h[k];
      if(!str('name'))$('name').value=h.hull;
    };
    return ()=>readForm($('profile'));
  }
  function weaponFields(w){
    return grid(txt('wName','名称',w.name)+pick('kindW','类别',[['battery','宏炮'],['lance','光矛']],w.kind)+pick('arc','挂位',Object.entries(arcs),w.arc)+
      field('strength','强度',w.strength,1,40)+txt('damage','伤害',w.damage,'')+field('crit','暴击值 · 0 无',w.crit,0,99)+field('range','射程 VU',w.range,1,999)+
      txt('note','特殊说明',w.note,'double',false)+tick('offline','离线 / 损坏',w.offline));
  }
  function readWeapon(v){
    if(!E.dice(v.damage))throw Error('伤害格式请使用 1d10+2 等。');
    return sanitize({...v,name:v.wName,kind:v.kindW});
  }
  function begin(u){Object.assign(u,{moved:false,fired:false,helmBoost:0,detectBoost:0,flank:0,lock:0,evasion:0,officers:[],newHeading:false,helmsman:''});}
  function officers(){
    try{
      const list=JSON.parse(localStorage.getItem('40ktrpg.battle.v1.roguetrader'))?.units||[];
      return list.map(Personal.normalize);
    }catch{return [];}
  }
  const officerKey=o=>o.id+'|'+o.name;
  const tactician=c=>c&&/虚空战术家|Void Tactician/i.test(c.talents.join(' '))?10:0;
  function specialty(c,skill){
    if(!c||!/虚空伍长|Void.master/i.test(c.career))return false;
    return ({pilot:/机动|空间|太空|Mastery of Space/i,bs:/炮术|舰炮|舰载射击|gunnery/i,
      scrutiny:/探测|鸟卜|augur/i})[skill]?.test(c.master)||false;
  }
  function officerRoll(base,bonus,roll,c,skill){
    const first=E.test(base,bonus,roll);
    if(first.ok||!specialty(c,skill))return first;
    if(!confirm(c.name+' 首次检定 '+roll+'/'+first.target+' 失败。使用虚空伍长专精重投一次？'))return first;
    const retry=die();
    return {...E.test(base,bonus,retry),first:roll};
  }
  const resultText=r=>(r.first?'专精重投 '+r.first+' → ':'')+r.roll+'/'+r.target;
  function crewChoices(u,cu,kind){
    return [['','NPC 船员 · '+u.skill],...cu.filter(o=>!u.officers.includes(officerKey(o))).map(o=>
      [o.id,o.name+' · '+(kind==='bs'?o.bs:o.skillTotals[kind]??'待核')+(kind==='bs'&&tactician(o)?' +10':'')+
        (specialty(o,kind)?' · 可重投':'')])];
  }
  function crewField(u,id,cu,kind,label){
    return pick(id,label,crewChoices(u,cu,kind),'','double');
  }
  function officerSkill(u,id,skill,cu){
    const c=cu.find(o=>o.id===num(id));
    return c?(skill==='bs'?c.bs:c.skillTotals[skill]??''):u.skill;
  }
  function served(u,id,cu){
    const c=cu.find(o=>o.id===num(id));
    if(c&&!u.officers.includes(officerKey(c)))u.officers.push(officerKey(c));
    return c?.name||'NPC 船员';
  }
  function chart(u,t){
    const contacts=state.units;
    const max=Math.max(4,...contacts.map(s=>Math.hypot(s.x-u.x,s.y-u.y)));
    const scale=87/max;
    const pixel=s=>[(s.x-u.x)*scale+157,(s.y-u.y)*scale+111];
    const marks=contacts.map((s,i)=>{
      const [x,y]=pixel(s),col=s===u?'#f0d291':s===t?'#fd8a64':'#96c0b9';
      return '<g transform="translate('+x+','+y+')" fill="'+col+'"><title>'+esc(s.name)+'</title><path transform="rotate('+s.heading+')" d="M0 -10L6 7L0 4L-6 7Z"/><text x="10" y="5" fill="'+col+'">'+(i+1)+'</text></g>';
    }).join('');
    const [tx,ty]=t?pixel(t):[157,111];
    const rel=t?E.relative(u,t):null;
    return '<svg viewBox="0 0 314 222" role="img" aria-label="相对舰位，北向上"><defs><pattern id="grid" width="19" height="19" patternUnits="userSpaceOnUse" x="5" y="16"><path d="M19 0H0V19" fill="none" stroke="#27423f"/></pattern></defs>'+
      '<rect width="314" height="222" fill="url(#grid)"/><g stroke="#567568" fill="none"><circle cx="157" cy="111" r="88"/><circle cx="157" cy="111" r="44"/><path transform="translate(157 111) rotate('+u.heading+')" d="M-62-62L62 62M-62 62L62-62" stroke-dasharray="3 4"/><path d="M157 111L'+tx+' '+ty+'" stroke="#c5a672"/></g>'+
      '<g fill="#95b5ab"><text x="10" y="18">N ↑</text><text x="10" y="210">R '+max.toFixed(1)+' VU</text></g>'+marks+'</svg>'+
      '<div class="contact"><b>'+(state.units.indexOf(u)+1)+'　'+esc(u.name)+'</b>　航向 '+u.heading+'°'+
      (t?'<br><strong>'+(state.units.indexOf(t)+1)+'　'+esc(t.name)+'</strong>　'+arcName(rel.side)+' · '+rel.distance.toFixed(2)+' VU':'')+'</div>';
  }
  const statusText=u=>{
    const s=E.status(u);
    return ['速度 '+s.speed,'机动 '+sign(s.manoeuvre),'探测 '+sign(s.detection),'装甲 '+u.armor,'虚空盾 '+u.shields,'船员 '+u.crew,'士气 '+u.morale,
      s.crippled?'重伤':'',s.gunnery?'舰炮 '+sign(s.gunnery):'',u.morale<70?'战后复核兵变':'',u.hp===0&&u.crew<20?'每隔一轮行动':'',u.morale===0?'船员叛变':'',u.evasion?'规避 '+u.evasion:''].filter(Boolean).join('　');
  };
  function draw(u){
    const stats=E.status(u), cu=officers(), enemies=rivals();
    $('stage').innerHTML='<div class="stats">'+[u.hull,statusText(u)].map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>'+
      '<div class="bridge"><div class="chart" id="chart"></div><div><h3>战术投影</h3>'+
      (enemies.length?pick('target','观测目标',enemies.map(o=>[o.id,o.name]),enemies.find(s=>s.id===u.focusId)?.id||enemies[0].id):'<p class="note">请添加另一艘星舰。</p>')+
      '<p class="note" id="enemy"></p><p class="warn">'+esc(u.hazards)+'</p><p class="hint">实线为目标方位，虚线为本舰射界。舰位由坐标计算，选「编辑」可按桌面位置调整。</p></div></div>'+
      '<div class="steps"><b class="'+(u.moved?'done':'now')+'">Ⅰ　机动'+(u.moved?' ✓':'')+'</b><b class="'+(u.fired?'done':u.moved?'now':'')+'">Ⅱ　射击'+(u.fired?' ✓':'')+'</b><b>Ⅲ　下一舰</b></div>'+
      '<div id="extended"></div><div id="orders"></div><div id="closeAction"></div><div id="salvos"></div><div id="consequence"></div>';
    const target=()=>find(num('target'));
    function refresh(){
      const t=target();
      $('chart').innerHTML=chart(u,t);
      $('enemy').textContent=t?'耐久 '+t.hp+'/'+t.max+'　'+statusText(t):'';
      $('consequence').innerHTML='';
      if(stats.disabled){$('orders').textContent='船员人口为 0，本舰无法运作。';return;}
      extended(u,t,cu,stats);
      if(!u.moved)manoeuvre(u,cu,stats);
      else if(u.fired)$('orders').innerHTML='<p class="note">射击行动已结束。其余军官可执行扩展行动，或直接进入下一舰。</p>';
      else if(t){closeAction(u,t,stats);shoot(u,t,cu);}
    }
    if($('target'))$('target').onchange=()=>{u.focusId=num('target');save();refresh();};
    refresh();
  }
  function manoeuvre(u,cu,stats){
    const speed=stats.speed,turn=turnLimit(u);
    $('orders').innerHTML='<form id="helm"><h3>机动指令</h3>'+grid(
      pick('movement','机动方式',[['normal','常规航行 · 无需检定'],['evade','规避机动 −10'],['adjust','调节速度 +0'],['turn','调节方位 +0'],['both','调节速度和方位 −20'],['new','进入新航向 −10'],['manual','已线下机动 · 不改坐标']],'normal','double')+
      pick('throttle','前进距离',[[Math.ceil(speed/2),'半速 · '+Math.ceil(speed/2)+' VU'],[speed,'全速 · '+speed+' VU']],speed)+
      pick('rotate','移动后转向',[-90,-45,0,45,90].filter(n=>Math.abs(n)<=turn).map(n=>[n,n===0?'直航':(n<0?'左 ':'右 ')+Math.abs(n)+'°']),0))+
      '<div id="pilotPanel" hidden>'+grid(crewField(u,'pilot',cu,'pilot','舵手 · 飞控（航天器）')+field('pilotSkill','技能总值',u.skill,0,200)+rollField('helmRoll','飞控 d100')+
      field('helmMod','GM 修正',0,-60,60)+field('adjustment','调速 ± VU',1,-99,99)+field('early','提前转向 VU',1,0,99)+
      pick('secondTurn','第二次转向',[-90,-45,0,45,90].filter(n=>Math.abs(n)<=turn).map(n=>[n,n===0?'直航':(n<0?'左 ':'右 ')+Math.abs(n)+'°']),0))+'</div>'+
      '<div class="summary line"><span id="course"></span><button id="execute" class="gold">执行机动</button></div></form>';
    const penalty=k=>k==='both'?20:['evade','new'].includes(k)?10:0;
    function course(){
      const k=str('movement'),manual=k==='manual',n=manual?0:num('throttle')+u.flank;
      $('pilotPanel').hidden=k==='normal'||manual;
      for(const el of $('pilotPanel').querySelectorAll('input,select'))el.disabled=$('pilotPanel').hidden;
      for(const [key,visible] of [['adjustment',['adjust','both'].includes(k)],['early',['turn','both'].includes(k)],['secondTurn',k==='new']]){
        $(key).parentElement.hidden=!visible;$(key).disabled=!visible;
      }
      $('rotate').disabled=manual;$('throttle').disabled=manual||k==='new';
      $('course').textContent=manual?'保留现有坐标与航向':'基础航程 '+(k==='new'?speed+u.flank:n)+' VU · 新航向 '+((u.heading+num('rotate')+(k==='new'?num('secondTurn'):0)+360)%360)+'°'+(k==='new'?' · 成功时本轮射击 −20':'')+
        ($('pilotPanel').hidden?'':' · 检定值 '+E.test(num('pilotSkill'),stats.manoeuvre+num('helmMod')-penalty(k),1).target);
    }
    $('helm').oninput=e=>{if(e.target.id==='pilot')$('pilotSkill').value=officerSkill(u,'pilot','pilot',cu);course();};
    course();
    $('helm').onsubmit=e=>{
      e.preventDefault();
      const k=str('movement');
      change(()=>{
        let distance=num('throttle')+u.flank,early=0;
        let msg=u.name+'　'+$('movement').selectedOptions[0].text;
        if(k!=='manual'&&k!=='normal'){
          const check=officerRoll(num('pilotSkill'),stats.manoeuvre+num('helmMod')-penalty(k),num('helmRoll')||die(),cu.find(c=>c.id===num('pilot')),'pilot');
          u.helmsman=served(u,'pilot',cu);u.helmSkill=num('pilotSkill');
          msg+='　'+u.helmsman+' '+resultText(check);
          if(check.ok){
            const n=check.dos+1;
            if(k==='evade'){u.evasion=-10*n;msg+=' · 双向射击 '+u.evasion;}
            if(k==='adjust'||k==='both')distance=Math.max(0,Math.min(speed*2-1+u.flank,distance+Math.max(-n,Math.min(n,num('adjustment')))));
            if(k==='turn'||k==='both')early=Math.max(0,Math.min(num('early'),distance-1,n));
            if(k==='new'){
              u.newHeading=true;distance=speed+u.flank;
              msg+=' · 半程转向，再于终点转向，射击 −20';
            }
          }else msg+=' · 失败，回到常规航行';
        }
        if(k!=='manual'){
          if(u.newHeading){
            const mid=Math.ceil(speed/2);
            Object.assign(u,E.move(E.move(u,mid,num('rotate')),distance-mid,num('secondTurn')));
          }else Object.assign(u,E.move(u,distance,num('rotate'),distance-early));
          msg+='　前进 '+distance+' VU，航向 '+u.heading+'°';
        }
        u.moved=true;log(msg);
      });
    };
  }
  const extensions={
    lock:['锁定目标','scrutiny',0],scan:['激活鸟卜仪','scrutiny',0],focus:['集中扫描','scrutiny',0],
    helm:['援护机魂 · 机动','tech',0],sense:['援护机魂 · 探测','tech',0],flank:['全速前进','tech',0],
    repair:['紧急维修','tech',-10],jam:['干扰通信','tech',-10],repel:['准备抵御登舰者','command',0]
  };
  function extended(u,t,cu,stats){
    const entries=Object.entries(extensions).filter(([k])=>!(u.moved&&['flank','helm'].includes(k))&&!(u.fired&&k==='lock'));
    $('extended').innerHTML=disclosure('扩展行动 · '+(cu.length?'从个人战选军官':'NPC 船员 / 自填技能'),
      '<form id="ext">'+grid(pick('extMode','行动',entries.map(([k,[title,,mod]])=>[k,title+' '+sign(mod)]),null,'double')+
        crewField(u,'officer',cu,'scrutiny','执行者')+field('extBase','技能总值',u.skill,0,200)+field('extGM','GM 修正',0,-60,60)+rollField('extRoll','d100'))+
        '<div class="summary line"><span id="extInfo"></span><button id="doExt">执行扩展行动</button></div></form>'+
        '<p class="note">每名探索者只能担任一类行动。选用个人战中的角色时优先读取卡面技能。NPC 行动通常每轮共 3 次，或按技能十位数，由 GM 分配。执行后会重置未提交的机动或齐射预览。</p>');
    const info=()=>{
      const k=str('extMode'),[,skill,mod]=extensions[k];
      const bonus=mod+num('extGM')+(skill==='scrutiny'?stats.detection:skill==='command'?stats.command:0)+(k==='repair'?stats.repairs:0);
      const invalid=k==='focus'&&(!t||E.relative(u,t).distance>20);
      $('doExt').disabled=invalid;
      $('extInfo').textContent=invalid?'集中扫描限 20 VU 内':({scrutiny:'洞察 + 探测',tech:'科技使用',command:'指挥'})[skill]+'　检定值 '+E.test(num('extBase'),bonus,1).target;
      return bonus;
    };
    $('ext').oninput=e=>{
      if(e.target.id==='extMode')$('officer').innerHTML=opts(crewChoices(u,cu,extensions[str('extMode')][1]),str('officer'));
      if(['officer','extMode'].includes(e.target.id))$('extBase').value=officerSkill(u,'officer',extensions[str('extMode')][1],cu);
      info();
    };
    info();
    $('ext').onsubmit=e=>{
      e.preventDefault();
      const k=str('extMode'),r=officerRoll(num('extBase'),info(),num('extRoll')||die(),cu.find(c=>c.id===num('officer')),extensions[k][1]);
      const boost=5*(1+Math.floor(r.dos/2));
      let msg;
      change(()=>{
        const name=served(u,'officer',cu);
        let effect='';
        if(r.ok){
          if(k==='helm'||k==='sense'){u[k==='helm'?'helmBoost':'detectBoost']+=boost;effect='本回合 +'+boost;}
          if(k==='lock'){u.lock+=boost;effect='本次射击一门舰炮 +'+boost;}
          if(k==='flank'){u.flank+=r.dos+1;effect='额外前进 '+(r.dos+1)+' VU';}
          if(k==='scan')effect='探测范围 '+(20+5*r.dos)+' VU，揭露静默航行';
          if(k==='focus')effect='扫描 '+t.name+'，'+['基础组件（除鸟卜和护盾）','另含武器','另含鸟卜、护盾和战斗组件','全部组件'][Math.min(3,r.dos)];
          if(k==='jam')effect=t&&E.relative(u,t).distance<=10+r.dos?t.name+' 无法使用常规通信，灵能通信不受影响':'未命中，目标需在 '+(10+r.dos)+' VU 内';
          if(k==='repair')effect='维修 1 个组件，耗时 '+Math.max(1,die(5)-r.dos)+' 回合，无法修复被摧毁的组件';
          if(k==='repel')effect='后续抵御登舰的指挥对抗 +'+(10+r.dos*5)+'，维持时持续占用本军官';
        }else if(k==='flank'&&r.dof>=2)effect='引擎瘫痪！按暴击 6 裁定';
        msg=u.name+' · '+name+'　'+extensions[k][0]+' '+resultText(r)+'　'+(r.ok?'成功 '+r.dos+' 度':'失败')+'　'+effect;
        log(msg);
      });
      report(msg);
    };
  }

  function closeAction(u,t,stats){
    const {side,facing,distance}=E.relative(u,t);
    const armor=facing==='prow'?t.prowArmor:t.armor;
    const canRam=distance<=1&&side==='prow';
    const hull=/轻巡|light cruiser/i.test(u.kind)?'2d5':E.large(u)?'2d10':/护卫|frigate/i.test(u.kind)?'1d10':'1d5';
    const {n,s}=E.dice(hull);
    $('closeAction').innerHTML=disclosure('近战接触 · '+(canRam?'可撞击或登舰':distance<=1?'可登舰':'距离 '+distance.toFixed(1)+' VU'),
      '<p>撞击须在正前方 1 VU 内。撞击或登舰都会替代整次射击。当前观测目标为 '+esc(t.name)+'。</p>'+
      (canRam?'<form id="ram">'+grid(field('ramSkill','舵手飞控总值',u.helmsman?u.helmSkill:u.skill)+field('ramMod','GM 修正',0,-60,60)+rollField('ramRoll','飞控 d100')+
        field('backlash','反冲 d5','',1,5,'',true)+txt('ramDice','撞击 '+hull+' · 留空自动','','double',false))+
        '<p class="hint">本舰舰艏 '+u.prowArmor+'，对方'+arcName(facing)+'装甲 '+armor+'。双方虚空盾无效。</p>'+
        '<div class="line summary"><span id="ramText"></span><button class="primary" id="ramNow">执行撞击</button></div></form>':'')+
      '<h3>登舰 · GM 裁定</h3><p>机动后距离 ≤1 VU 可用飞控（航天器）加机动性 −20 接舷。成功则两舰一起移至先攻末尾，停止机动与射击，仍可做扩展行动。回合初可用同样检定挣脱，失败则后续指挥对抗 −20。</p>'+
      '<p>当前炮塔提供指挥加值，本舰 +'+u.turrets*10+'，对方 +'+t.turrets*10+'。另核对船员、耐久与士气。每胜一度可让对方损失 1d5 船员和 1d5 士气，或 1 耐久及相应船员与士气。败方再掷 d100，超过当前士气则溃败。</p>'+
      '<p>打带跑属于扩展行动，限 5 VU 内。当前敌方炮塔使飞控修正为 −'+t.turrets*10+'，抵达后进行指挥对抗（+10）。成功可掷两次暴击 d5 选一，另按成功度造成耐久损伤。详见核心书第 215、218、220 页。</p>');
    if(!canRam)return;
    const check=roll=>E.test(num('ramSkill'),stats.manoeuvre-20+num('ramMod'),roll);
    function preview(){
      $('ramText').textContent='飞控 + 机动 −20　目标值 '+check(1).target;
      if(str('ramDice').trim())checkedDice('ramDice',n,s);else $('ramDice').setCustomValidity('');
    }
    preview();$('ram').oninput=preview;
    $('ram').onsubmit=e=>{
      e.preventDefault();
      const result=check(num('ramRoll')||die());
      const message=[u.name+' 撞击 '+t.name,'飞控 '+result.roll+'/'+result.target,result.ok?'成功':'失败'];
      change(()=>{
        if(result.ok){
          const roll=str('ramDice').trim()?checkedDice('ramDice',n,s):diceList(n,s);
          const impact=(v,power,ap)=>{
            const r=E.hullDamage(v,[{armor:ap,power}]);
            v.hp=r.hp;v.crew=r.crew;v.morale=r.morale;
            message.push(v.name+'　'+power+' 对装甲 '+ap+'，耐久 −'+r.events[0].lost);
            if(r.events[0].critical){
              const c=critical(r.events[0].critical,die(10));
              message.push(c.title);v.hazards=clean(c.title+' '+v.hazards,600);
            }
          };
          impact(t,u.prowArmor+sum(roll),armor);
          impact(u,armor+(num('backlash')||die(5)),u.prowArmor);
        }
        u.fired=true;u.lock=0;
        log(message.join('　'));
      });
      report(message.join('　'));
    };
  }
  function shootingArc(u,w,v){
    const rel=E.relative(u,v);
    const permitted=w.arc==='prow'&&w.name.includes('裂空光矛')?rel.side==='prow':E.bears(u,w.arc,rel.side);
    const reason=w.offline?'已离线':!permitted?'射界外':rel.distance>w.range*2?'超出射程':'';
    return {...rel,reason,armor:rel.facing==='prow'?v.prowArmor:v.armor};
  }
  function shoot(u,t,cu){
    const mounts=u.weapons.map((w,i)=>({w,i})),ships=rivals();
    const battery=({w,i})=>{
      const targets=ships.map(v=>{
        const {reason,distance}=shootingArc(u,w,v);
        return [v.id,v.name+' · '+distance.toFixed(1)+' VU'+(reason?' · '+reason:''),reason];
      });
      const selected=targets.find(([id,,reason])=>id===t.id&&!reason)?.[0]||'';
      return '<section class="battery"><b>'+(i+1)+'　'+esc(w.name)+'</b>　<span class="hint">'+esc(describe(w))+'</span>'+
        (w.note?'<p class="note">'+esc(w.note)+'</p>':'')+grid(
          pick('aimAt'+i,'射击目标',[['','停火'],...targets],selected,'double')+crewField(u,'gunner'+i,cu,'bs','炮术长')+
          field('gunBS'+i,'射击 BS',u.skill)+field('fireMod'+i,'额外修正',0,-60,60)+rollField('fireRoll'+i,'命中 d100')+
          field('order'+i,'命中次序',i+1,1,999))+'<p class="hint" id="aimInfo'+i+'"></p></section>';
    };
    $('salvos').innerHTML='<h3>火力分配</h3>'+(mounts.length?'<form id="fire">'+mounts.map(battery).join('')+
      (u.lock?pick('locked','锁定目标 +'+u.lock+' · 仅一门舰炮',[['','不使用'],...mounts.map(({w,i})=>[i,w.name])],''):'')+
      '<div class="flags">'+tick('combine','对同一目标的宏炮合并齐射',true)+'</div>'+
      '<p class="hint">按次序消耗各舰虚空盾，同值按挂位顺序。合并时全部宏炮在首门宏炮处连续结算，合计扣甲，最多一次武器暴击。光矛逐发无视装甲。</p>'+
      '<div class="summary line"><span id="fireStatus"></span><button class="primary" id="fireNow">投射击骰</button></div></form>':
      '<p class="note">尚未安装舰炮，可通过「舰体与舰炮」添加武器。</p>');
    if(!mounts.length)return;
    function check({w,i},roll){
      const v=find(num('aimAt'+i));if(!v)return null;
      const area=shootingArc(u,w,v);
      if(area.reason)return {reason:area.reason};
      const gunner=cu.find(c=>c.id===num('gunner'+i));
      const talent=tactician(gunner);
      const lock=str('locked')===String(i)?u.lock:0;
      const bonus=talent+(u.newHeading?-20:0)+lock+v.evasion+num('fireMod'+i);
      return {v,w,i,talent,lock,gunner,order:num('order'+i),...area,...E.voidShot(u,w,area.distance,num('gunBS'+i),bonus,roll)};
    }
    function update(e){
      $('consequence').innerHTML='';
      let count=0,invalid=false;
      const unusedLock=str('locked')!==''&&!num('aimAt'+str('locked'));
      for(const m of mounts){
        const {i}=m;
        if(e?.target.id==='gunner'+i)$('gunBS'+i).value=officerSkill(u,'gunner'+i,'bs',cu);
        const a=check(m,1);
        for(const key of ['gunner','gunBS','fireMod','fireRoll','order'])$(key+i).disabled=!a;
        $('aimInfo'+i).textContent=!a?'本轮不发射':a.reason||
          '命中 ≤ '+a.target+(a.lock?'　锁定 +'+a.lock:'')+(a.talent?'　虚空战术家 +10':'')+(u.newHeading?'　新航向 −20':'')+'　射程 '+sign(a.shift)+'　目标规避 '+sign(a.v.evasion)+'　命中'+arcName(a.facing)+' · 装甲 '+a.armor+' · 盾 '+a.v.shields;
        if(a?.reason)invalid=true;
        if(a)count++;
      }
      $('fireNow').disabled=invalid||unusedLock||!count;
      $('fireStatus').textContent=unusedLock?'获得锁定加值的舰炮已停火。请重新分配锁定或选择「不使用」。':invalid?'请调整射界外、超程或离线的武器':count?'发射 '+count+' 组武器 · 留空自动投骰':'请选择可射击的目标';
    }
    $('fire').oninput=update;update();
    $('fire').onsubmit=e=>{
      e.preventDefault();
      if($('fireNow').disabled)return;
      const fire=mounts.map(m=>check(m,num('fireRoll'+m.i)||die())).filter(Boolean).sort((a,b)=>a.order-b.order);
      if(!fire.length||fire.some(a=>a.reason))return;
      for(let i=0;i<fire.length;i++){
        const a=fire[i];
        if(!a.ok&&specialty(a.gunner,'bs')&&confirm(a.gunner.name+' 使用 '+a.w.name+'，检定 '+a.roll+'/'+a.target+' 失败。使用炮术专精重投一次？')){
          fire[i]={...check(a,die()),first:a.roll};
        }
      }
      const attacks=[];
      for(const v of ships){
        let shots=fire.filter(a=>a.v===v);
        if(!shots.length)continue;
        const combine=yes('combine');
        const first=shots.findIndex(a=>a.w.kind==='battery');
        if(combine&&first!==-1)shots=[...shots.slice(0,first),...shots.filter(a=>a.w.kind==='battery'),...shots.slice(first).filter(a=>a.w.kind==='lance')];
        const salvo=E.volley(shots,v,shots[0].armor,combine);
        for(const g of salvo.groups){
          if(g.members.some(h=>h.through&&h.w.name.includes('斯提吉斯型宏炮')))g.armor=Math.max(0,g.armor-3);
        }
        attacks.push({v,...salvo});
      }
      resolveFire(u,cu,attacks);
    };
  }
  function critical(n,catastrophe){
    const row=D['8-12'][n<9?n-1:n<11?8:9];
    const extra=n<11?null:D['8-12'][catastrophe<=7?10:catastrophe<10?11:12];
    const title='暴击 '+n+' · '+row[1].split(/[：:]/)[0]+(extra?' · d10='+catastrophe+' '+extra[0]:'');
    return {title,html:disclosure(esc(title),'<p>'+esc(row[1])+'</p>'+(extra?'<p>'+esc(extra[1])+'</p>':''))};
  }
  function resolveFire(u,cu,attacks){
    let index=0;
    for(const {groups} of attacks)for(const g of groups){
      g.key=index++;g.breakRoll=die(10);
      g.critSource=g.members.find(h=>h.crit)?.w.name||'';
    }
    function section(g){
      const id=g.key;
      const rolls=g.members.map((h,j)=>{
        if(!h.through)return '';
        const {n,s}=E.dice(h.w.damage),count=h.through*n;
        return txt('damage'+id+'_'+j,esc(h.w.name)+'　'+h.through+' 中 · '+count+'d'+s,diceList(count,s).join(' '),'double');
      }).join('');
      return '<div class="hit">'+grid(rolls+
        (g.crit?field('critical'+id,'暴击 d5',die(5),1,5):'')+field('gunAdj'+id,'伤害修正',0,-999,999))+
        '<div id="damageOut'+id+'"></div></div>';
    }
    for(const a of attacks)a.report=a.hits.map(h=>h.w.name+(h.lock?' 锁定 +'+h.lock:'')+' '+resultText(h)+' · '+h.hits+' 中，盾挡 '+h.blocked+(h.crit?' · 暴击':'')).join('　');
    $('consequence').innerHTML='<form id="pending"><div class="line sub"><h2>损伤预览</h2>'+btn('hold','取消射击')+'</div>'+
      attacks.map(({v,groups,report})=>'<h3>'+esc(v.name)+'</h3><p>'+esc(report)+'</p>'+groups.map(section).join('')+
        '<strong id="loss'+v.id+'"></strong>').join('')+
      '<p class="note">仅输入骰面，用空格分隔。固定加值已计入，暴击展开查看，组件、次生灾害和特殊效果请手动处理。</p>'+
      '<div class="line summary"><span>将同时更新船体、船员和士气</span><button class="gold" id="commitFire">确认射击</button></div></form>';
    for(const f of $('pending').querySelectorAll('input[id^="damage"]'))f.maxLength=3000;
    $('hold').onclick=()=>{$('consequence').innerHTML='';};
    function calculate(){
      let valid=true;
      for(const a of attacks){
        const {v,groups}=a;
        for(const g of groups){
          g.power=num('gunAdj'+g.key);
          g.members.forEach((h,j)=>{
            if(!h.through)return;
            const {n,s,add}=E.dice(h.w.damage),dice=checkedDice('damage'+g.key+'_'+j,n*h.through,s);
            if(!dice){valid=false;return;}
            for(let i=0;i<h.through;i++)g.power+=Math.max(0,sum(dice.slice(i*n,(i+1)*n))+add);
          });
          g.power=g.members.some(h=>h.through)?Math.max(0,g.power):0;
        }
        const result=E.hullDamage(v,groups);
        a.changes={hp:result.hp,crew:result.crew,morale:result.morale};
        a.events=[];a.lines=[];
        groups.forEach((g,i)=>{
          const {lost,critical:extra}=result.events[i],id=g.key;
          const crits=[];
          if(g.crit&&num('critical'+id)>=1&&num('critical'+id)<=5){
            const n=g.critSource.includes('炎狱热熔炮')?5:num('critical'+id)+(g.critSource.includes('斯提吉斯型轰击炮')?1:0);
            crits.push(critical(n,g.breakRoll));
          }
          if(extra)crits.push(critical(extra,g.breakRoll));
          a.events.push(...crits.map(c=>c.title));
          const line=(g.lance?'光矛 · 无视装甲':'宏炮 · 装甲 '+g.armor)+'　威力 '+g.power+' → 耐久 −'+lost;
          a.lines.push(line);
          $('damageOut'+id).innerHTML='<p class="note">'+line+'</p>'+crits.map(c=>c.html).join('');
        });
        a.summary='耐久 '+v.hp+' → '+result.hp+'　船员 '+v.crew+' → '+result.crew+'　士气 '+v.morale+' → '+result.morale;
        $('loss'+v.id).textContent=valid?a.summary:'请核对伤害骰点';
      }
      $('commitFire').disabled=!valid;
      return valid;
    }
    $('pending').oninput=calculate;calculate();
    $('pending').onsubmit=e=>{
      e.preventDefault();
      if(!calculate())return;
      change(()=>{
        for(const a of attacks){
          const gunners=new Set(a.hits.map(h=>served(u,'gunner'+h.i,cu)));
          Object.assign(a.v,a.changes);
          a.v.hazards=clean([...a.events,a.v.hazards].filter(Boolean).join(' / '),600);
          log([u.name+' → '+a.v.name,[...gunners].join('、'),a.report,...a.lines,a.summary,...a.events].join('　'));
        }
        u.fired=true;u.lock=0;
      });
      report(attacks.map(a=>a.v.name+'　'+[a.summary,...a.events].join('　')).join(' / '));
    };
    $('pending').scrollIntoView({block:'nearest'});
  }
  function quickStart(){
    const steps=[
      ['开战前，排好先攻',
        '导入或添加双方星舰，在「编辑」里设好坐标和航向。点「投先攻」，每舰掷 1d10 加探测值的十位数，从高到低行动。演练可沿用预设顺序。'],
      ['先机动，让目标进入射界',
        '选「观测目标」，看战术投影上的距离和方位。常规航行先向前走半速或全速，再转向。点「执行机动」后，终端会重新计算射界和距离。'],
      ['分配火力，一次开火',
        '为每组舰炮选「射击目标」，不用的选「停火」。射界外或超过两倍射程的目标无法攻击。骰点留空可自动掷骰。点「投射击骰」，d100 不高于修正后的射击值就命中。'],
      ['核对损伤，再交给下一舰',
        '每层虚空盾按顺序抵消一次命中，换一艘攻击舰时恢复。宏炮可合并齐射，只扣一次装甲。光矛逐击无视装甲，仍会被盾挡住。',
        '若有暴击，先展开预览查看效果。点「确认射击」扣除耐久、船员和士气，组件损伤由 GM 处理。点「下一舰」，所有舰船行动完就进入下一战略轮。']
    ];
    return '<section class="voidGuide">'+
      '<p class="cycle">一轮代表约 30 分钟的舰上时间。每舰先机动一次，再决定是否开火。</p>'+
      '<ol>'+steps.map(([title,...lines])=>'<li><b>'+title+'</b>'+lines.map(line=>'<p>'+line+'</p>').join('')+'</li>').join('')+'</ol>'+
      '<p><b>军官分工</b>　舵手负责机动，炮术长可指挥多组舰炮。其他探索者可穿插「扩展行动」，例如开火前用「锁定目标」提高一组舰炮的命中率。第一次演练可先用 NPC 船员。</p>'+
      disclosure('跟着试一次 · 远航之誓号对灰烬掠夺者',
        '<p>用初始演练舰队，让「远航之誓号」全速直航 8 VU。VU 是星舰战的距离单位，两舰距离从 11 VU 缩短到 3 VU。</p>'+
        '<p>两组炮都瞄准「灰烬掠夺者」，保持合并齐射。两栏「命中 d100」依次填 <b>24</b> 和 <b>36</b>，点「投射击骰」。共命中 5 次，虚空盾挡住 1 次。</p>'+
        '<p>在损伤预览里，两组伤害骰都填 <b>6 6</b>。四发合计威力 32，减去装甲 16，敌舰耐久从 30 降到 <b>14</b>。核对后确认射击，换敌舰行动。</p>')+
      '</section>';
  }
  return {blank,normalize,demo,deploy,quickStart,draw,editor,describe,weaponFields,readWeapon,begin,round:()=>{},weapons:()=>VoidImport.weapons,newWeapon,
    initiative:u=>Math.trunc(E.status(u).detection/10)+u.bonus,tie:u=>E.status(u).detection,
    sub:u=>'耐久 '+u.hp+'/'+u.max+(u.fired?' · 已射击':u.moved?' · 已机动':''),
    reference:()=>'<p>每战略轮约半小时。先定行动顺序，每舰必须机动一次，至多射击一次。扩展行动可穿插其中。每位探索者每轮只执行一类行动，同一炮术长可以指挥多组舰炮。</p><p>奇袭首轮攻击受惊舰 +20。距离 ≤ 半射程 +10，超过射程 −10，超过两倍射程不能开火。舰炮不触发正义之怒。行商浪人的卓越领袖可按条件为一名盟友提供一次 +10，请填在修正中。</p>'+showTable('8-10','机动行动')+showTable('8-11','扩展行动')+showTable('8-12','星舰暴击与灾难')+showTable('8-13','船员人口')+showTable('8-14','士气'),
    eyebrow:'VOID COMBAT　 /　行动舰',importHint:'王朝 .dynasty.json、含自建舰船的角色 JSON、舰船 TXT 或 MD。',
    links:()=>bookRef(75,'战略回合')+bookRef(76,'舰船暴击','8-12')+bookRef(76,'船员与士气','8-13'),
    limits:'《行商浪人》核心书第 212–227 页及勘误 1.4。先机动再射击。虚空盾按攻击舰分别计算。登舰、打带跑、鱼雷、舰载机、新星炮及组件损伤等需由 GM 另行裁定。个人战与星舰战各自保存，军官技能来自本机个人战。'};
})();
