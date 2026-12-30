'use strict';
const Personal=(()=>{
  const parts={head:'头部',body:'躯干',rightArm:'右臂',leftArm:'左臂',rightLeg:'右腿',leftLeg:'左腿',arm:'手臂',leg:'腿部'};
  const types={I:'冲击',R:'撕裂',E:'能量',X:'爆炸'};
  const categories=['手枪','基础','重型','投掷','近战'];
  const weapon=()=>({name:'自定义武器',type:'I',category:'基础',damage:'1d10+3',pen:0,range:90,single:true,semi:0,full:0,clip:0,ammo:0,qualities:'',reload:'完整',melee:false});
  function sanitize(w={}){
    const out={...weapon(),...D100Kit.meta(w)};
    out.name=clean(w.name)||out.name;
    out.melee=!!w.melee||/^近战/.test(w.category);
    out.category=out.melee?'近战':categories.slice(0,4).includes(w.category)?w.category:'基础';
    out.damage=E.dice(w.damage)?clean(w.damage):'1d10';
    out.type=Object.hasOwn(types,w.type)?w.type:'I';
    for(const k of ['pen','range','clip','semi','full','reloadLeft','cool'])out[k]=int(w[k],0,0,k==='semi'||k==='full'?100:9999);
    out.ammo=int(w.ammo,out.clip,0,out.clip);
    out.single=out.melee||w.single!==false;
    if(out.melee)out.clip=out.ammo=out.full=out.semi=out.reloadLeft=out.cool=0;
    out.jammed=!out.melee&&!!w.jammed;
    out.reload=clean(w.reload);out.qualities=clean(w.qualities,350);out.carried=!!w.carried;
    return out;
  }
  const profile=name=>D.weapons.find(w=>w.name.startsWith(name));
  function blank(){
    return {id:0,name:'',career:'',master:'',role:'',home:'',init:0,bonus:0,ag:30,bs:30,ws:30,s:30,t:30,int:30,per:30,wp:30,fel:30,sb:3,tb:3,dodge:15,
      hp:12,max:12,fate:0,maxFate:0,head:0,arm:0,body:0,leg:0,cover:0,covered:['body','leg'],talents:[],skills:[],traits:[],powers:[],skillTotals:{},
      used:0,attacked:false,reacted:false,allout:false,guarded:false,defensive:false,leader:false,aim:0,reactionUsed:[],selected:0,focusId:0,
      weapons:[profile('自动枪'),profile('小刀')].map(sanitize)};
  }
  function normalize(raw={}){
    const u=blank();
    if(raw.ammoStock)u.ammoStock=D100Kit.stock(raw);
    for(const [k,v] of Object.entries(u)){
      if(typeof v==='number')u[k]=int(raw[k],v,k==='hp'?-99999:['bonus','init'].includes(k)?-99:0,['id','focusId'].includes(k)?1e9:9999);
      if(typeof v==='string')u[k]=clean(raw[k]);
      if(typeof v==='boolean')u[k]=!!raw[k];
    }
    for(const k of ['talents','skills','traits','powers','reactionUsed','covered'])if(Array.isArray(raw[k]))u[k]=raw[k].map(v=>clean(v,220)).filter(Boolean);
    for(const k of ['pilot','scrutiny','tech','command'])if(Number.isFinite(raw.skillTotals?.[k]))u.skillTotals[k]=int(raw.skillTotals[k],0,0,300);
    if(Array.isArray(raw.weapons))u.weapons=raw.weapons.map(sanitize);
    else if(raw.gun)u.weapons=[sanitize({...weapon(),name:raw.gun,range:0,damage:raw.nd+'d10'+sign(raw.add),pen:raw.pen,type:raw.gunType,semi:raw.semi,full:raw.full}),
      sanitize({melee:true,name:raw.blade,damage:raw.md+'d10'+sign(raw.madd),pen:raw.mpen,type:raw.bladeType})];
    u.max=Math.max(1,u.max);u.hp=Math.min(u.hp,u.max);u.maxFate=Math.max(u.maxFate,u.fate);
    if(!u.weapons[u.selected])u.selected=0;
    if(u.reacted&&!u.reactionUsed.length)u.reactionUsed.push('base');
    return u;
  }
  const has=(u,reg)=>reg.test([...u.traits,...u.talents].join(' '));
  const master=(u,w)=>!!w&&/首席武装员|Arch.Militant|武器大师/i.test(u.career+' '+u.talents)&&
    !!u.master&&u.master.replace('基本','基础').includes(w.category);
  const autoStable=u=>has(u,/自动稳定|增强型生化骨架|Auto[ -]?Stabili[sz]ed|Enhanced Bionic Frame/i);
  const stabilized=u=>autoStable(u)||has(u,/稳定肌肉|稳健肌肉|Bulging Biceps/i);
  function demo(){
    return [
      {...blank(),name:'塞维拉舰长',career:'行商浪人',init:12,max:14,hp:14,ag:42,bs:48,ws:41,dodge:42,body:5,arm:4,leg:4,head:4,fate:3,maxFate:3,
        talents:['卓越领袖','快速装弹'],weapons:[profile('爆弹枪'),profile('动力剑'),profile('自动枪')]},
      {...blank(),name:'虚空海盗',init:8,head:2,arm:2,body:4,leg:2,ws:39,dodge:28,weapons:[profile('自动枪'),profile('链锯剑')]}
    ];
  }
  const describe=w=>w.damage+' '+w.type+' · Pen '+w.pen+(w.melee?' · 近战':' · '+[w.single?'S':'–',w.semi||'–',w.full||'–'].join('/')+
    (w.range?' · '+w.range+' m':'')+(w.clip?' · 弹药 '+w.ammo+'/'+w.clip:''))+(w.jammed?' · 已卡壳':'')+(w.qualities?' · '+w.qualities:'');
  const lineFields=(u,items)=>items.map(([id,label,min,max])=>field(id,label,u[id],min,max)).join('');
  const bridgeSkills={pilot:'飞控（航天器）',scrutiny:'洞察',tech:'科技使用',command:'指挥'};
  function editor(u){
    // The editor dialog and the live attack form coexist in the document.
    const profile={...u,unitFate:u.fate,unitCover:u.cover,unitTB:u.tb};
    $('profile').innerHTML='<h3>身份与属性</h3>'+grid(txt('name','角色名',u.name)+
      '<label class="double">职业<input id="career" list="careers" value="'+esc(u.career)+'" maxlength="90"><datalist id="careers">'+opts(RTAdvice.careers.map(x=>[x,x]))+'</datalist></label>'+
      lineFields(profile,[['hp','剩余承伤',-99999,9999],['max','承伤上限',1,9999],['unitFate','命运点',0,99],['maxFate','命运上限',0,99],['ws','近战 WS'],['bs','射击 BS'],['sb','力量加值 SB'],['unitTB','坚韧加值 TB'],['ag','敏捷 Ag'],['dodge','闪避总值'],['init','先攻',-99,999],['bonus','先攻修正',-99,99]]))+
      '<h3>护甲与掩体</h3>'+grid(lineFields(u,[['head','头部'],['body','躯干'],['arm','手臂'],['leg','腿部']]))+
      disclosure('更多属性、反应、职业与舰战技能',grid(lineFields(profile,[['s','力量'],['t','坚韧'],['per','感知'],['int','智力'],['wp','意志'],['fel','交际'],['unitCover','掩体 AP']])+
        pick('reacted','基础反应',[[0,'可用'],[1,'已用']],+u.reacted)+pick('stance','姿态',[['','通常'],['allout','不可防御'],['guarded','谨慎打击'],['defensive','防御姿态']],u.allout?'allout':u.guarded?'guarded':u.defensive?'defensive':'')+
        txt('master','武器大师类别 / 舰战专精',u.master,'double',false)+
        ['talents','traits','skills','powers'].map((k,i)=>'<label class="wide">'+['天赋','特质','技能','已知灵能或导航者能力'][i]+'（一行一项）<textarea id="'+k+'" rows="2">'+esc(u[k].join('\n'))+'</textarea></label>').join(''))+
        '<p class="note">SB、TB、闪避与护甲均按最终值填写。武器大师填手枪、基础、重型、投掷或近战。</p>'+
        '<h3>舰战技能总值</h3><p class="hint">填写角色最终检定值，不含舰船加值。留空则不记录该技能总值。</p>'+
        grid(Object.entries(bridgeSkills).map(([key,label])=>
          field('bridge-'+key,label,u.skillTotals[key]??'',0,300,'',true).replace('placeholder="自动"','placeholder="选填"')).join('')));
    let previousMax=u.max;
    $('max').onchange=()=>{
      if(!$('max').validity.valid)return;
      if(num('hp')===previousMax)$('hp').value=num('max');
      previousMax=num('max');
    };
    return ()=>{
      const r=readForm($('profile'));
      r.fate=r.unitFate;r.cover=r.unitCover;r.tb=r.unitTB;
      r.skillTotals={};
      for(const key of Object.keys(bridgeSkills)){
        const input=$('bridge-'+key);
        if(input.value!=='')r.skillTotals[key]=input.valueAsNumber;
      }
      for(const k of ['talents','skills','traits','powers'])r[k]=r[k].split(/[\n;；、]+/);
      r.reacted=!!+r.reacted;r.reactionUsed=r.reacted===u.reacted?u.reactionUsed:r.reacted?['base']:[];
      r.guarded=r.stance==='guarded';r.allout=r.stance==='allout';r.defensive=r.stance==='defensive';return r;
    };
  }
  function weaponFields(w) {
    w=sanitize(w);
    return grid(txt('nameW','名称',w.name)+pick('category','分类',categories.map(k=>[k,k]),w.category)+
      pick('type','类型',Object.entries(types),w.type)+txt('damage','伤害（不含 SB）',w.damage,'')+
      field('pen','穿透',w.pen)+field('rangeW','射程 m',w.range,0,9999)+pick('single','单发',[[1,'可用'],[0,'不可用']],+w.single)+
      field('semi','半自动发数',w.semi,0,100)+field('full','全自动发数',w.full,0,100)+
      field('clip','弹容 · 0 不追踪',w.clip,0,9999)+field('ammo','剩余弹药',w.ammo,0,9999)+
      txt('reload','装填时间',w.reload,'',false)+txt('qualities','特性',w.qualities,'double',false)+tick('jammed','卡壳',w.jammed))+
      '<p class="note">例如 1d10+3 或 1d5−1。近战会另加 SB。未启用连射请填 0。</p>';
  }
  function readWeapon(v,w){
    if(!E.dice(v.damage))throw Error('伤害请使用 1d10+3、2d10 或 1d5-1 等格式。');
    if(v.category!=='近战'&&!+v.single&&!v.semi&&!v.full)throw Error('请允许单发或设置连射发数。');
    const ammo=!w.sources&&v.clip!==w.clip&&v.ammo===w.ammo?v.clip:v.ammo;
    if(v.category!=='近战'&&v.clip&&ammo>v.clip)throw Error('剩余弹药不能超过弹容。');
    return sanitize({...w,...v,name:v.nameW,range:v.rangeW,melee:v.category==='近战',single:!!+v.single,
      ammo,reloadLeft:0});
  }
  function advice(u){
    const items=RTAdvice.forUnit(u);
    return '<h3>'+esc(u.name)+'　'+esc(u.career)+'</h3>'+items.map(x=>'<p><b>'+esc(x.name)+'</b>　'+esc(x.rule)+' <span class="hint">p.'+esc(x.page)+'</span></p>').join('')+
      '<p class="note">天赋与特质　'+esc([...u.talents,...u.traits].join('、')||'暂无')+'</p>';
  }
  function begin(u){
    u.used=0;u.attacked=u.guarded=u.allout=u.defensive=false;
    u.reactionUsed=u.reactionUsed.filter(id=>id!=='stance');
  }
  function round(u){
    u.leader=u.reacted=false;
    u.reactionUsed=u.reactionUsed.filter(id=>id==='stance');
  }
  const modes={single:['基础射击',0,1],melee:['基础近战',0,1],semi:['半自动点射',10,2],full:['全自动射击',20,2],called:['指定部位',-20,2],
    charge:['冲锋',10,2],allout:['全力一击',20,2],guarded:['谨慎打击',-10,2]};
  const cost=(u,k)=>autoStable(u)&&['semi','full'].includes(k)?1:modes[k][2];
  function slot(t,def){
    if(t.allout)return null;
    // Spend the restricted reaction first so the general one remains available.
    if(def==='dodge'&&has(t,/灵活侧步|侧步|Step Aside/i)&&!t.reactionUsed.includes(def))return def;
    if(def==='parry'&&has(t,/铜墙铁壁|Wall of Steel/i)&&!t.reactionUsed.includes(def))return def;
    if(t.defensive&&!t.reactionUsed.includes('stance'))return 'stance';
    return t.reacted?null:'base';
  }
  function defense(t,w,gm,unable=false){
    const list=[['none','不防御']];
    for(const k of w.melee?['dodge','parry']:['dodge']){
      const valid=!unable&&slot(t,k)&&!(k==='parry'&&/柔韧|柔性|Flexible/i.test(w.qualities));
      if(valid||gm)list.push([k,(k==='parry'?'招架 '+t.ws:'闪避 '+t.dodge)+(valid?'':' · GM 例外')]);
    }
    return list;
  }
  function draw(u){
    const ws=u.weapons,others=rivals();
    $('stage').innerHTML='<div class="stats"><span>WS <b>'+u.ws+'</b></span><span>BS <b>'+u.bs+'</b></span><span>命运 <b>'+u.fate+'/'+u.maxFate+'</b></span><span>剩余 <b>'+['无动作','半动作','全动作'][Math.max(0,2-u.used)]+'</b></span>'+btn('advice','职业与天赋')+'</div>'+
      (ws.length?pick('weapon','01　选择武器',ws.map((w,i)=>[i,(w.carried?'携带 · ':'')+w.name+(w.clip?'　'+w.ammo+'/'+w.clip:'')+D100Kit.summary(u,w)]),u.selected):'')+
      '<div id="weaponInfo" class="hint"></div><div id="attackBox"></div><div id="utility"></div>';
    $('advice').onclick=()=>showRecord('战斗提示 · GM 裁定','<p class="hint">以下是适用条件。仅界面明确列出的加值参与计算，对手按当前目标显示。</p>'+advice(u)+(find(num('target'))?advice(find(num('target'))):''));
    function selectWeapon(){
      const w=ws[num('weapon')];
      $('weaponInfo').textContent=w?describe(w):'还没有装备武器，请在「属性与装备」中添加。';
      if(w&&others.length)attackForm(u,w,others);
      else $('attackBox').innerHTML='<p class="note">'+(!others.length?'再导入或添加一名对手即可攻击。':'')+'</p>';
      utility(u,w);
    }
    if($('weapon'))$('weapon').onchange=()=>{u.selected=num('weapon');save();selectWeapon();};
    selectWeapon();
  }
  function utility(u,w){
    const ab=Math.floor(u.ag/10);
    const actions=[['move','移动 · '+ab+' m'],['advance','完整移动 · '+ab*2+' m'],['rise','起身'],['ready','准备物品'],['stand','脱战 · 全动作'],['run','奔跑 · '+ab*6+' m'],['delay','推迟'],['recover','命运 · 恢复 1d5 承伤'],['other','其他检定']];
    actions.splice(2,0,['defensive','防御姿态 · 全动作']);
    if(w&&!w.melee&&w.clip&&w.category!=='投掷')actions.unshift(['reload','装填 · '+(w.reload||'按武器说明')]);
    if(w?.jammed)actions.unshift(['clear','排障 · 全动作 BS']);
    $('utility').innerHTML=disclosure('移动、装填、命运恢复与其他检定','<form id="other">'+grid(pick('utilityMode','行动',actions,null,'double')+field('skillBase','检定值',u.bs,0,300)+rollField('utilityRoll','d100')+field('healRoll','恢复 d5','',1,5,'',true))+
      '<div class="line sub">'+tick('free','GM 不计动作')+'<button>执行行动</button></div><p class="warn" id="actError"></p></form>');
    function refreshAction(){
      const k=str('utilityMode');
      for(const id of ['skillBase','utilityRoll','healRoll']){
        const show=id==='healRoll'?k==='recover':['clear','other'].includes(k);
        $(id).disabled=$(id).parentElement.hidden=!show;
      }
      $('actError').textContent='';
    }
    $('utilityMode').onchange=refreshAction;
    refreshAction();
    $('other').onsubmit=e=>{
      e.preventDefault();
      const k=str('utilityMode'),idx=num('weapon');
      let used=['clear','stand','run','advance','defensive'].includes(k)?2:['other','recover'].includes(k)?0:1;
      if(k==='rise'&&has(u,/鲤鱼打挺|Leap Up/i))used=0;
      let msg=$('utilityMode').selectedOptions[0].text;
      let apply=()=>{};
      if(k==='defensive'){
        apply=()=>{u.defensive=true;};
        msg+='　敌方近战 −20，额外一次反应，持续到自己的下回合开始';
      }
      if(k==='recover'){
        if(!u.fate||u.hp>=u.max||u.hp<0)return $('actError').textContent='需要命运点与可治疗的普通伤，命运恢复不清除致命伤。';
        const heal=num('healRoll')||die(5);msg+='　掷出 '+heal;apply=()=>{u.fate--;u.hp=Math.min(u.max,u.hp+heal);};
      }
      if(k==='reload'){
        if(D100Kit.problem(u,w))return $('actError').textContent=D100Kit.problem(u,w);
        if(w.jammed||w.ammo>=w.clip)return $('actError').textContent='武器已满或需要先排障。';
        const base=/half|部分|半/i.test(w.reload)?1:2*Number(w.reload.match(/\d+/)?.[0]||1);
        const left=w.reloadLeft||(has(u,/快速装弹|快速装填|Rapid Reload/i)?Math.floor(base/2):base);
        used=Math.min(left,yes('free')?left:Math.max(0,2-u.used));
        if(left&&!used)return $('actError').textContent='本轮动作已用尽。';
        apply=()=>{w.reloadLeft=left-used;if(!w.reloadLeft)D100Kit.refill(u,w);};
        msg+=left===used?'　装填完成':'　还需 '+(left-used)+' 个半动作';
      }
      if(k==='clear'||k==='other'){
        const n=num('utilityRoll')||die();
        const ok=n<=num('skillBase');msg+='　'+n+' / '+num('skillBase')+(ok?' 成功':' 失败');
        if(k==='clear'&&ok)apply=()=>{w.jammed=false;w.ammo=0;};
      }
      if(!yes('free')&&u.used+used>2)return $('actError').textContent='剩余动作不足。';
      change(()=>{apply();if(!yes('free'))u.used+=used;u.selected=idx;log(u.name+'　'+msg);});
    };
  }


  function attackForm(u,w,others){
    // Keep temporary target defences when switching weapons, never write them to the character card.
    const selected=others.find(o=>o.id===u.focusId)||others[0];
    const prior=num('target')===selected.id?{
      tb:str('tb'),cover:str('cover'),preset:str('coverPreset'),grit:yes('grit'),
      covered:['head','body','arm','leg'].filter(k=>yes('cv'+k))
    }:null;
    const options=w.melee?['melee','charge','allout','guarded','called']:['single','semi','full','called'].filter(k=>w[k==='called'?'single':k]);
    if(!options.length){
      $('attackBox').innerHTML='<p class="warn">没有可用攻击方式。请在「属性与装备」中允许单发或设置连射发数。</p>';
      return;
    }
    const leader=state.units.filter(o=>o!==u&&!o.leader&&/行商浪人|Rogue Trader|卓越领袖/i.test(o.career+' '+o.talents));
    const accuracy=!w.melee&&/(?:精准|精确|accurate)/i.test(w.qualities)&&!/不精准|不精确|inaccurate/i.test(w.qualities);
    const tearing=/撕裂|tearing/i.test(w.qualities),scatter=/散射|scatter/i.test(w.qualities);
    const storm=!w.melee&&/猛攻|\bStorm\b/i.test(w.qualities);
    const primitive=/原始|Primitive/i.test(w.qualities);
    const defensive=w.melee&&/防御|Defensive/i.test(w.qualities);
    const heavy=w.category==='重型'&&!stabilized(u);
    const skill=w.melee?'WS':'BS',base=w.melee?u.ws:u.bs,trained=master(u,w);
    const atPointBlank=()=>str('range')==='engaged'||num('range')===30;
    const stanceChoices=[[0,'通常'],[30,'未察觉 +30'],[20,'眩晕 +20'],[w.melee?10:-10,'倒地 '+(w.melee?'+10':'−10')]];
    if(!w.melee)stanceChoices.push([-20,'射入近战 −20']);
    const environment=w.melee?[[0,'正常'],[-20,'黑暗 −20']]:[[0,'正常'],[-20,'雾 / 烟 −20'],[-30,'黑暗 / 完全隐蔽 −30']];
    const ranges=[[0,'常规'],[30,'贴身 +30'],[10,'近距 +10'],[-10,'远距 −10'],[-30,'极远 −30']];
    if(w.category==='手枪')ranges.push(['engaged','手枪近战 +0']);
    const aimChoices=/不精准|不精确|inaccurate/i.test(w.qualities)?[[0,'不精准 · 无加值']]:[[0,'未瞄准'],[10,'已瞄准 +10'],[20,'已瞄准 +20']];
    $('attackBox').innerHTML='<form id="attack">'+grid(pick('mode','02　攻击方式',options.map(k=>[k,modes[k][0]+' '+sign(modes[k][1])+' · '+(cost(u,k)===2?'全':'半')+'动作']),null,'double')+
      pick('target','03　攻击目标',others.map(o=>[o.id,o.name+' · '+o.hp+' 承伤']),selected.id,'double')+
      pick('defense','目标反应',[],null)+field('tb','目标 TB',0)+
      (w.melee?'':pick('range','距离修正',ranges,0))+
      pick('aim','瞄准加值',aimChoices,0)+
      '<div id="calledBox" hidden>'+pick('called','指定部位',Object.entries(parts).slice(0,6),'head')+'</div>'+
      '<div id="shotsBox" hidden>'+field('shots','发数',1,1,100)+'</div>')+
      '<div class="cover line">'+field('cover','掩体 AP',0,0,200)+pick('coverPreset','掩体材质',[[0,'无 / 自定'],...D['9-7'].map(([a,b])=>[b,b+' · '+a])],0)+
      '<div class="cluster">'+['head','body','arm','leg'].map(k=>tick('cv'+k,parts[k])).join('')+'</div></div>'+
      grid(field('mod','GM 命中修正',0,-999,999)+field('extra','每击伤害修正',0,-999,999)+rollField('toHit','攻击 d100')+rollField('defRoll','防御 d100'))+
      '<div class="flags">'+tick('fury','正义之怒',true)+tick('tearing','撕裂',tearing)+tick('grit','目标硬茬')+
        (heavy?tick('brace','已架设',true):'')+(w.melee?'':tick('moving','移动连射'))+
        (primitive?tick('modern','非原始护甲 ×2',true):'')+'</div>'+
      (scatter?'<div id="scatterChoice" hidden>'+tick('scatterExtra','沿用核心书第 243 页示例，散射额外命中不受射速上限')+
        '<p class="hint">默认依照勘误 1.4 第 7 页，连射总命中不超过射速。</p></div>':'')+
      disclosure('战场条件、命运点与职业加值',grid(
        pick('size','目标体型',D['9-9'].map(([a,b])=>[+b,b+' '+a]),0)+pick('stanceMod','目标状态',stanceChoices,0)+
        pick('circum','环境',environment,0)+field('defMod','防御修正',0,-60,60)+
        field('penMod','穿透修正',0,-99,99)+pick('fate','花费 1 命运点',[[0,'不使用'],[1,'投前 +10'],[2,'成功后 +1 度'],[3,'失败重投一次']],0)+
        pick('leader','卓越领袖 · 视听可及',[[0,'无'],...leader.map(o=>[o.id,o.name+' +10'])],0,'double')+
        rollField('fateRoll','命运重投 d100')+field('reliableRoll','可靠复核 d10','',1,10,'',true))+
        '<div class="flags">'+tick('untrained','未受训 −20')+tick('override','GM 允许额外动作或反应')+'</div>'+
        '<p class="note">瞄准仅表示之前已完成的动作。掩体按部位生效，穿透先抵扣掩体再抵扣护甲。条件和职业提示未列出的效果由 GM 填写。</p>')+
      '<div class="summary line"><div><strong id="chance"></strong><div id="damageInfo" class="hint"></div></div><button class="primary" id="roll">掷骰判定</button></div>'+
      '<p class="warn" id="reason"></p><p class="hint">骰点留空自动掷骰，00 输入 100。预览后再扣弹和承伤。</p></form><form id="preview" aria-live="polite"></form>';
    const target=()=>find(num('target'));
    function refreshDef(){
      const selected=str('defense');
      $('defense').innerHTML=opts(defense(target(),w,yes('override'),num('stanceMod')>=20),selected);
    }
    function refreshTarget(draft){
      const t=target();
      $('tb').value=draft?.tb??t.tb;$('cover').value=draft?.cover??t.cover;$('coverPreset').value=draft?.preset??0;
      $('grit').checked=draft?.grit??has(t,/硬茬|True Grit/i);
      for(const k of ['head','body','arm','leg'])$('cv'+k).checked=(draft||t).covered.includes(k);
      refreshDef();
    }
    function refreshMode(){
      const k=str('mode'), burst=['semi','full'].includes(k);
      $('calledBox').hidden=k!=='called';$('shotsBox').hidden=!burst;
      $('shots').disabled=!burst;
      $('shots').max=$('shots').value=burst?w[k]:1;
      if($('moving')){
        $('moving').parentElement.hidden=$('moving').disabled=!burst;
        if(!burst)$('moving').checked=false;
      }
    }
    function settings(){
      const k=str('mode'), burst=['semi','full'].includes(k),shots=burst?num('shots'):1;
      const moving=burst&&yes('moving')&&!autoStable(u);
      const unbraced=heavy&&!yes('brace');
      const distance=str('range')==='engaged'?0:num('range');
      const stance=!w.melee&&num('stanceMod')===-10&&atPointBlank()?0:num('stanceMod');
      const raw=(w.melee?w.craftHit||0:0)+(moving?(k==='full'?-10:0):modes[k][1])+distance+num('mod')+num('aim')-(target().defensive&&w.melee?20:0)+
        (accuracy&&num('aim')?10:0)+num('size')+stance+num('circum')+(trained?10:0)-(defensive?10:0)+
        (num('leader')?10:0)+(num('fate')===1?10:0)-(yes('untrained')?20:0)-(unbraced?30:0);
      const rule=E.jam(w,burst,yes('untrained'));
      const mod=Math.min(60,Math.max(-60,raw));
      const add=num('extra')+(w.melee?u.sb:0)+(trained?2:0);
      return {k,burst,shots,spent:storm?shots*2:shots,mod,rule,add,unbraced,moving,pen:Math.max(0,w.pen+num('penMod'))};
    }
    function update(){
      $('preview').oninput=$('preview').onsubmit=null;
      $('preview').innerHTML='';
      const {k,burst,spent,mod,rule,add,unbraced,moving,pen}=settings();
      const notes=[];
      if(!yes('override')&&(u.attacked||u.used+cost(u,k)>2))notes.push('行动已用尽或已攻击。请切换下一位，额外攻击可用 GM 选项。');
      if(w.jammed||w.cool>=state.round)notes.push(w.jammed?'武器卡壳，请先排障。':'武器过热，下一轮结束后可用。');
      if(w.clip&&spent>w.ammo)notes.push('弹药不足，请先装填或调整发数。');
      if(burst&&unbraced)notes.push('未架设的重武器不能连射。');
      if(moving&&!['基础','手枪'].includes(w.category))notes.push('仅基础武器和手枪可移动点射。');
      if(num('fate')&&!u.fate)notes.push('命运点不足。');
      $('defRoll').disabled=str('defense')==='none';
      $('reliableRoll').disabled=$('reliableRoll').parentElement.hidden=!rule.reliable;
      $('fateRoll').disabled=$('fateRoll').parentElement.hidden=num('fate')!==3;
      if(scatter)$('scatterChoice').hidden=!(burst&&atPointBlank());
      $('roll').disabled=!!notes.length;
      $('reason').textContent=notes.join(' ');
      $('chance').textContent=skill+' '+base+' '+sign(mod)+'　检定值 '+(base+mod);
      $('damageInfo').textContent=w.damage+(add?' '+sign(add):'')+' '+w.type+' · Pen '+pen+
        (trained?' · 武器大师 +10 / +2':'')+(defensive?' · 防御武器 −10':'')+
        (storm?' · 猛攻双倍命中与耗弹，连射命中受射速限制':'')+(scatter&&atPointBlank()?' · 散射每 2 成功度多 1 中':'')+
        (rule.immune?' · 最高工艺免故障':rule.at<=100?' · '+rule.at+'–00 '+(rule.heat?'过热':rule.reliable?'可靠复核':'卡壳'):'')+
        (target().defensive&&w.melee?' · 对手防御姿态 −20':'')+
        (target().allout?' · 对手全力攻击后不可防御':target().reacted?' · 基础反应已用':'');
    }
    $('attack').oninput=e=>{
      if(e.target.id==='target'){
        u.focusId=num('target');save();
        $('defense').value='none';$('defRoll').value='';$('defMod').value=0;
        refreshTarget();
      }
      if(['override','stanceMod'].includes(e.target.id))refreshDef();
      if(e.target.id==='mode')refreshMode();
      if(e.target.id==='coverPreset')$('cover').value=num('coverPreset');
      update();
    };
    refreshTarget(prior);refreshMode();update();
    $('attack').onsubmit=e=>{
      e.preventDefault();
      if($('roll').disabled||!$('attack').reportValidity())return;
      const {k,shots,spent,mod,rule,add,pen,burst}=settings();
      const t=target(), gm=yes('override');
      const firstRoll=num('toHit')||die(),reliable=num('reliableRoll')||die(10);
      const cast=roll=>E.strike({w,mode:k,base,mod,roll,shots,reliability:reliable,untrained:yes('untrained'),addedDegree:num('fate')===2});
      let result=cast(firstRoll);
      const reroll=num('fate')===3&&!result.ok;
      if(reroll)result=cast(num('fateRoll')||die());
      const pay=num('fate')===1||num('fate')===2&&result.ok||reroll;
      // Errata v1.4 p. 7 caps all burst hits. The p. 243 example adds Scatter on top.
      const extraHits=scatter&&atPointBlank()&&result.ok?Math.floor(result.dos/2):0;
      const uncapped=extraHits&&burst&&yes('scatterExtra');
      if(storm)result.hits=Math.min(burst?shots:2,result.hits*2);
      result.hits=burst&&!uncapped?Math.min(shots,result.hits+extraHits):result.hits+extraHits;
      const summary=(reroll?'原骰 '+firstRoll+' → 重投 ':'攻击 ')+result.roll+' / '+result.target+
        (result.heat?' 过热，弃枪或手臂受伤，由 GM 处理':result.jammed?' 卡壳':result.ok?'　'+result.dos+' 成功度 · 命中 '+result.hits+' 次':' 未命中')+
        (result.failed&&rule.reliable?' · 可靠 d10='+reliable:'')+(pay?' · 命运 −1':'')+
        (extraHits&&burst?(uncapped?' · 散射按核心书示例':' · 散射按勘误封顶'):'');
      const spec=E.dice(w.damage);
      const count=spec.n+(yes('tearing')?1:0)+(accuracy&&num('aim')&&!burst&&w.category==='基础'?Math.min(2,Math.floor(result.dos/2)):0);
      const first=k==='called'?str('called'):E.hitLocation(result.roll);
      const defRoll=num('defRoll')||die();
      const targets=others.map(o=>[o.id,o.name]);
      const rows=Array.from({length:result.hits},(_,i)=>{
        const p=E.part(first,i);
        return '<div class="hit" id="hit'+i+'"><b>命中 '+(i+1)+'</b>'+grid(
          (burst&&i&&others.length>1?pick('to'+i,'分配目标',targets,t.id):'')+
          pick('part'+i,'部位',Object.entries(parts),p)+field('ap'+i,'护甲 AP',t[E.region(p)],0,999)+
          txt('dice'+i,count+' × d10'+(spec.s===5?' 折为 d5':''),diceList(count).join(' '),'')+field('adj'+i,'额外伤害',0,-999,9999))+
          '<div class="flags" id="anger'+i+'" hidden>'+rollField('confirm'+i,'正义之怒 d100')+
          txt('chain'+i,'追加 d10 骰点','','',false)+btn('rage'+i,'自动补骰')+'</div><div id="detail'+i+'" class="hint"></div></div>';
      });
      $('preview').innerHTML='<div class="sub line"><h2>待确认</h2>'+btn('cancel','放弃本次')+'</div><strong>'+esc(summary)+'</strong>'+
        (burst&&result.hits>1&&others.length>1?'<p class="note">额外命中可分给首目标 2 米内、难度不更高的对手。各目标独立计算连续命中部位和反应。</p>':'')+
        (result.hits&&result.dos>1?pick('replace','一次替换最低伤害骰',[[-1,'不替换'],...rows.map((_,i)=>[i,'第 '+(i+1)+' 击 · 提高至 '+result.dos])],-1):'')+
        '<div id="extraDefense"></div>'+rows.join('')+'<div class="summary line"><strong id="total"></strong><button class="gold" id="apply">确认结算</button></div>';
      $('cancel').onclick=update;
      const at=i=>find(num('to'+i))||t;
      const secondary=new Set();
      function allocate(changed){
        const counts=new Map();
        rows.forEach((_,i)=>{
          const o=at(i),n=counts.get(o.id)||0,p=E.part(first,n);
          counts.set(o.id,n+1);
          if(i===changed||!$('part'+i).dataset.manual&&str('part'+i)!==p){
            $('part'+i).value=p;
            delete $('part'+i).dataset.manual;
            $('ap'+i).value=o[E.region(p)];
          }
        });
        for(const o of others){
          if(o===t)continue;
          if(counts.has(o.id)&&!secondary.has(o.id)){
            $('extraDefense').insertAdjacentHTML('beforeend','<div id="react'+o.id+'">'+grid(pick('def'+o.id,esc(o.name)+' · 反应',defense(o,w,gm),'none','double')+
              field('roll'+o.id,'防御 d100',die(),1,100)+field('tb'+o.id,'目标 TB',o.tb))+'</div>');
            secondary.add(o.id);
          }
          if(secondary.has(o.id)){
            const box=$('react'+o.id);
            box.hidden=!counts.has(o.id);
            for(const input of box.querySelectorAll('input,select'))input.disabled=box.hidden;
          }
        }
      }
      function fillFury(i){
        const confirm=$('confirm'+i),chain=$('chain'+i);
        if(!confirm.value)confirm.value=die();
        if(!confirm.validity.valid||!cast(+confirm.value).ok||chain.value.trim())return;
        const values=[];
        do{values.push(die(10));}while(values.at(-1)===10&&values.length<30);
        chain.value=values.join(' ');
      }
      rows.forEach((_,i)=>{
        $('rage'+i).onclick=()=>{fillFury(i);compute();};
      });
      function compute(){
        const balances=new Map(), details=[];
        let valid=true;
        for(let i=0;i<rows.length;i++){
          const o=at(i),main=o===t;
          if(!balances.has(o)){
            const def=main?str('defense'):str('def'+o.id),roll=main?defRoll:num('roll'+o.id);
            if(!main)$('roll'+o.id).disabled=def==='none';
            const prone=main&&def==='dodge'&&num('stanceMod')===(w.melee?10:-10);
            const check=E.test(def==='parry'?o.ws:o.dodge,(main?num('defMod'):0)+(o.guarded?10:0)-(prone?20:0),roll);
            const blocked=def!=='none'&&check.ok?(burst?1+check.dos:result.hits):0;
            balances.set(o,{hp:o.hp,cover:main?num('cover'):o.cover,idx:0,def,blocked,roll,check});
          }
          const b=balances.get(o),p=str('part'+i);
          const blocked=b.idx++<b.blocked;
          const out=$('detail'+i);
          $('hit'+i).classList.toggle('stopped',blocked);
          for(const key of ['ap','dice','adj'])$(key+i).disabled=blocked;
          const dice=blocked?null:checkedDice('dice'+i,count);
          const fury=!blocked&&yes('fury')&&dice?.includes(10);
          const confirm=$('confirm'+i),chain=$('chain'+i);
          confirm.disabled=$('anger'+i).hidden=!fury;
          if(fury&&!confirm.dataset.started){
            confirm.dataset.started='1';
            fillFury(i);
          }
          const confirmed=fury&&confirm.value&&confirm.validity.valid&&cast(+confirm.value).ok;
          chain.disabled=!confirmed;
          if(blocked){out.textContent='防御成功 · 本次抵消';continue;}
          if(!dice){valid=false;out.textContent='请核对伤害骰点。';continue;}
          const keep=dice.map(n=>spec.s===5?Math.ceil(n/2):n).sort((a,b)=>a-b);
          if(yes('tearing'))keep.shift();
          if($('replace')&&num('replace')===i)keep[0]=Math.max(keep[0],result.dos);
          let rage=0;
          if(fury&&(!confirm.value||!confirm.validity.valid)){
            valid=false;out.textContent='请输入 1 至 100 的确认骰，或点击自动补骰。';continue;
          }
          if(confirmed){
            const values=chain.value.trim().split(/[\s,，、]+/);
            if(!values.every((s,j)=>j===values.length-1?/^0?[1-9]$/.test(s):s==='10')){
              valid=false;out.textContent='正义之怒确认成功，追加 1d10，掷出 10 继续。';continue;
            }
            rage=sum(values.map(Number));
          }
          const power=sum(keep)+spec.add+add+num('adj'+i)+rage;
          const cover=(main?yes('cv'+E.region(p)):o.covered.includes(E.region(p)))?b.cover:0;
          const tb=main?num('tb'):num('tb'+o.id);
          const ap=num('ap'+i)*(scatter&&num('range')<0?2:1)*(primitive&&yes('modern')?2:1);
          const hit=E.wounds({power,ap,tb,pen,cover,hp:b.hp,grit:main?yes('grit'):has(o,/硬茬|True Grit/i)});
          b.hp=hit.hp;if(hit.breach)b.cover--;
          const furyNote=fury?'（确认 '+confirm.value+(rage?'，怒击 +'+rage:' 未命中')+'）':'';
          out.textContent=parts[p]+'　'+power+furyNote+' − 掩体 '+hit.shield+' − 护甲 '+hit.plate+' − TB '+tb+'　扣 '+hit.loss+(hit.breach?' · 掩体损耗 1':'');
          details.push(o.name+' '+out.textContent);
          if(b.hp<0&&hit.loss){
            const idx=['E','X','I','R'].indexOf(w.type)*4+['arm','body','head','leg'].indexOf(E.region(p));
            const jump=document.createElement('button'),hp=-b.hp;
            jump.type='button';jump.className='critJump';
            jump.textContent='累计致命伤 '+hp+' · 查表 →';
            jump.onclick=()=>RTTools.previewCritical(idx,hp,o.id);
            out.append(jump);
          }
        }
        const resultText=[...balances].map(([o,b])=>o.name+'　'+(b.def!=='none'?'防御 '+b.roll+'/'+b.check.target+' 抵消 '+Math.min(b.idx,b.blocked)+'　':'')+o.hp+' → '+b.hp+' 承伤').join(' / ');
        $('total').textContent=valid?(resultText||'未造成伤害')+(w.clip?' · 耗弹 '+spent:''):'请核对骰点';
        $('apply').disabled=!valid;
        return valid?{balances,details,resultText}:null;
      }
      $('preview').oninput=ev=>{
        const m=/^(part|to)(\d+)$/.exec(ev.target.id);
        if(m){
          const i=+m[2];
          if(m[1]==='to')allocate(i);
          else{ev.target.dataset.manual='1';$('ap'+i).value=at(i)[E.region(str('part'+i))];}
        }
        compute();
      };
      $('preview').onsubmit=ev=>{
        ev.preventDefault();const final=compute();if(!final)return;
        change(()=>{
          u.used=Math.min(2,u.used+cost(u,k));u.attacked=true;u.selected=num('weapon');
          if(k==='allout')u.allout=true;if(k==='guarded')u.guarded=true;
          if(w.clip)w.ammo=Math.max(0,w.ammo-spent);
          if(result.jammed)w.jammed=true;if(result.heat)w.cool=state.round+1;
          if(pay)u.fate--;
          const grant=find(num('leader'));if(grant)grant.leader=true;
          t.cover=num('cover');t.covered=['body','head','arm','leg'].filter(k=>yes('cv'+k));
          for(const [o,b] of final.balances){
            o.hp=b.hp;o.cover=b.cover;
            if(b.def!=='none'){
              const used=slot(o,b.def)||'gm';
              o.reactionUsed.push(used);
              if(used==='base')o.reacted=true;
            }
          }
          log([u.name+' → '+t.name,w.name,modes[k][0],summary,grant?grant.name+' 卓越领袖 +10':'',...final.details,final.resultText].filter(Boolean).join('　'));
        });
      };
      compute();$('preview').scrollIntoView({block:'nearest'});
    };
  }
  return {blank,normalize,demo,draw,editor,describe,weaponFields,readWeapon,begin,round,weapons:()=>D.weapons,newWeapon:weapon,
    initiative:u=>Math.floor(u.ag/10)+u.bonus+(master(u,u.weapons[u.selected])?2:0),tie:u=>u.ag,
    sub:u=>'承伤 '+u.hp+'/'+u.max+(u.allout?' · 禁止防御':u.defensive?' · 防御姿态':u.reacted?' · 基础反应已用':'')+(u.cover?' · 掩体 '+u.cover:''),
    reference:()=>showTable('9-4','战斗动作')+showTable('9-7','常见掩体')+showTable('9-8','战斗难度')+showTable('9-9','体型修正'),
    eyebrow:'PERSONAL COMBAT　 /　行动者',importHint:'人物 JSON、TXT 或 MD。新版 JSON 保留逐件装备和备弹，文本卡可读取最终检定值。',
    links:()=>bookRef(22,'职业能力')+bookRef(84,'战斗动作','9-4')+bookRef(103,'命中与伤害')+bookRef(106,'战斗修正')+bookRef(111,'致命伤'),
    limits:'《行商浪人》核心书第 114–117、233–249 页及勘误 1.4。自动处理基本攻击、弹药、掩体、撕裂、精准、散射、可靠、过热和部分天赋。瞄准时机、特殊弹药、火焰与爆炸范围、双持、额外攻击、特殊防护及未列出的品质由 GM 裁定。'};
})();
