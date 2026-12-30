// Black Crusade (BC01 pp. 36–37, 137–138, 148–152, 232–246, 274–278, 349–350).
// Corrections from BCP01 v1.0, pp. 3–4. Optional mixed-warband rule is opt-in.
// No DOM or storage dependencies. All random inputs can be supplied by the caller.
'use strict';
const BCRules = (() => {
  const supplies=typeof D100Kit!=='undefined'?D100Kit:require('./d100-kit.js');
  const minmax = (n,low,high) => Math.max(low,Math.min(high,n));
  const num = (n,fallback=0) => n!=='' && n!=null && Number.isFinite(+n) ? +n : fallback;
  const mod = n => n>0?'+'+n:String(n);
  const roll = (sides=100) => 1+Math.floor(Math.random()*sides);
  const die = (n,sides=100) => {
    if (n==null || n==='') return roll(sides);
    if (n==='00' && sides===100) return 100;
    if (!Number.isInteger(+n) || n<1 || n>sides) throw Error('请填入 1 至 '+sides+' 的整数骰点，或留空自动掷骰');
    return +n;
  };
  const clone = x => JSON.parse(JSON.stringify(x));
  const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,10);
  const fatigue = a => a.fatigue>0&&!a.frenzy?-10:0;
  const agBonus=a=>bonus(a.ag)+num(a.unnaturalAg);
  const immune=a=>a.fearless||a.fromBeyond||a.frenzy;
  const bonus = n => Math.floor(num(n)/10);
  function test(stat,modifier,input) {
    const target = num(stat)+minmax(num(modifier),-60,60), value = die(input);
    const ok = value===1 || (value<100&&value<=target);
    const degrees = 1+Math.floor(Math.max(0,ok?target-value:value-target)/10);
    return {value,target,ok,degrees,dos:ok?degrees:0,dof:ok?0:degrees,
      text:'D100 '+value+' / '+target+' · '+(ok?'成功':'失败')+' '+degrees+' 级'};
  }
  const locations = {head:'头部',rightArm:'右臂',leftArm:'左臂',body:'躯干',rightLeg:'右腿',leftLeg:'左腿'};
  const part = l => /Arm/.test(l)?'arm':/Leg/.test(l)?'leg':l;
  const armour = (a,l) => num(a.ap[l],a.ap[{arm:'arms',leg:'legs'}[part(l)]]);
  function location(n) {
    const rev = (n%10)*10+Math.floor(n%100/10)||100;
    return rev<=10?'head':rev<=20?'rightArm':rev<=30?'leftArm':rev<=70?'body':rev<=85?'rightLeg':'leftLeg';
  }
  function hitLocation(first,i,left=false) {
    const group = part(first);
    const result = ({head:'hhabab',arm:'aabhba',body:'bbahab',leg:'llbahb'})[group][Math.min(i,5)];
    const limb = (p,key) => p===group ? first : (left?'left':'right')+key;
    return result==='h'?'head':result==='b'?'body':result==='a'?limb('arm','Arm'):limb('leg','Leg');
  }
  function parseDamage(text) {
    const m = /^(\d{0,2})[dD](10|5)([+-]\d+)?$/.exec(String(text).replace(/\s/g,'').replace(/−/g,'-'));
    if (!m || m[1]==='0' || +m[1]>30) throw Error('伤害请用 1d10+3、2d10 或 1d5 等格式，近战力量加值另计');
    return {count:+m[1]||1,sides:+m[2],base:+m[3]||0};
  }
  const source=globalThis.BCImport||(typeof require==='function'?require('./bc-import.js'):null);
  const unarmed={name:'徒手',melee:true,range:0,rof:[1,0,0],damage:'1d5-3',type:'I',pen:0,clip:0,ammo:0,reload:'',qualities:'徒手'};
  const presets=[...(source?.presets||[]).filter(w=>w.name!=='徒手'),unarmed];
  const kinds={human:'人类',marine:'混沌星际战士',minion:'仆从',horde:'集群',other:'其他生物'};
  const horde=a=>a.kind==='horde';
  const hp=a=>horde(a)?'规模':'伤势';
  function weapon(w={}) {
    const base = {name:"新武器",melee:false,damage:"1d10+3",type:"I",range:100,pen:0,clip:30,reload:"全"};
    const a = {...base,qualities:'',...w};
    a.rof = [0,1,2].map(i=>minmax(Math.trunc(num(a.rof?.[i],i===0?1:0)),0,100));
    for (const k of ['range','pen','clip']) a[k]=Math.max(0,num(a[k]));
    a.ammo=minmax(num(w.ammo,a.clip),0,a.clip);
    a.qualities=String(a.qualities||'');
    return a;
  }
  function actor(a={}) {
    const b={id:uid(),name:'异端',side:'我方',kind:'human',specialty:'',legion:'',ws:30,bs:30,s:30,t:30,ag:30,
      int:30,per:30,wp:30,fel:30,ap:{},talents:[],notes:'',init:0,fatigue:0,
      pinned:false,fear:false,stunned:false,prone:false,dead:false,minor:false,fearless:false,corruption:0,
      alignment:'无分',infamy:0,ip:0,pr:0,reactions:1,spent:0,acted:[],master:'',disobedient:false,
      grapple:'',control:false,broken:false,roundLoss:0,hordeRange:0,hordeMelee:[],...a};
    if(a.ammoStock)b.ammoStock=supplies.stock(a);
    const marine=b.kind==='marine';
    b.shield=num(a.shield);b.overload=num(a.overload,10);
    b.daemon=num(a.daemon);b.unnaturalAg=num(a.unnaturalAg);
    b.grit=a.grit??/(?:True Grit|皮糙肉厚|坚韧不拔)/i.test(b.talents);
    b.fearless=a.fearless??/(?:无所畏惧|无畏|fearless)/i.test(b.talents);
    b.fromBeyond=a.fromBeyond??/异界存在|来自彼岸|From Beyond/i.test(b.talents);
    b.terminator=a.terminator??false;
    b.heretic=a.heretic??(b.side==='我方'&&(marine||b.kind==='human'));
    b.ap={head:4,body:4,arms:4,legs:4,...a.ap};
    b.tb=num(b.tb,bonus(b.t)+(marine?4:0));
    b.sb=num(b.sb,bonus(b.s)+(marine?4:0));
    b.wounds=num(b.wounds,horde(b)?30:b.kind==='minion'?2*b.tb:marine?18:10);
    b.maxWounds=num(b.maxWounds,Math.max(1,b.wounds));
    b.infamy=Math.max(0,num(b.infamy));b.corruption=minmax(num(b.corruption),0,100);
    b.ip=num(a.ip,bonus(b.infamy));
    b.dodge=num(b.dodge,b.ag-20);
    b.parry=num(b.parry,b.ws-20);
    b.command=num(b.command,b.fel-20);
    b.talents=Array.isArray(b.talents)?b.talents.join('、'):String(b.talents||'');
    b.weapons=(a.weapons?.length?a.weapons:[presets[0],unarmed]).map(weapon);
    return b;
  }
  function sample() {
    // Training encounters, not published NPC stat blocks.
    const kit=(...names)=>names.map(name=>presets.find(w=>w.name===name)||presets.find(w=>w.name.includes(name))).filter(Boolean);
    const hero=actor({name:'瓦伦',kind:'marine',legion:'黑色军团',specialty:'被选者',ws:46,bs:43,t:44,s:60,ag:39,
      wp:43,fel:36,dodge:39,parry:46,infamy:32,corruption:19,wounds:19,init:11,ap:{head:8,arms:8,body:10,legs:8},
      talents:'迅捷攻击、双手灵巧',weapons:kit('军团爆弹枪','链锯剑（军团）','军团爆弹手枪','徒手')});
    return [
      hero,
      actor({name:'阿斯瑞尔',specialty:'叛徒',bs:45,ag:37,dodge:37,init:9,wp:36,fel:40,infamy:25,corruption:12,
        alignment:'恐虐',weapons:kit('自动枪','激光手枪','链锯剑（人类）','徒手')}),
      actor({name:'防卫军士官',side:'敌方',ws:36,bs:35,wp:33,dodge:31,init:7,weapons:kit('自动枪','链锯剑（人类）')}),
      actor({name:'要塞卫军',kind:'horde',side:'敌方',bs:34,init:6,wounds:30,wp:32,weapons:kit('激光枪','刀')}),
      actor({name:'缚魂机仆',kind:'minion',master:hero.id,init:4,wp:24,minor:true,weapons:kit('激光枪','徒手')})
    ];
  }
  // BC01 ch. XI. Roster combat summaries; damage here excludes SB and effective PR.
  // BCP01 corrects the Astartes knife, both Hellblades and the Myrmidon's SB.
  const blade=(name,damage,type,pen,qualities='')=>weapon({name,melee:true,range:0,clip:0,damage,type,pen,qualities});
  const gun=(name,range,rof,damage,type,pen,clip,reload,qualities='')=>weapon({name,range,rof,damage,type,pen,clip,reload,qualities});
  const knife=blade('阿斯塔特战斗刀','1d10','R',0);
  const infernal=blade('地狱之刃','1d10+8','R',10,'平衡，能量场，杀敌后每名 +2 伤害（手动）');
  const chain=blade('链锯剑','1d10+2','R',2,'平衡，撕裂');
  function adversary(name,page,profile,weapons,traits={}) {
    const [ws,bs,s,t,ag,int,per,wp,fel,wounds,sb,tb,arm,dodge,parry]=profile;
    const ap=typeof arm==='number'?{head:arm,body:arm,arms:arm,legs:arm}:arm;
    return {name,side:'敌方',specialty:'核心 p.'+page,kind:'other',ws,bs,s,t,ag,int,per,wp,fel,wounds,
      sb,tb,ap,dodge,parry,weapons,heretic:false,...traits};
  }
  const adversaries=[
    adversary('帝国卫兵',364,[35,35,35,35,35,28,31,25,25,10,3,3,4,35,15],
      [gun('激光枪',100,[1,3,0],'1d10+3','E',0,60,'全','可靠，变动功率'),
        blade('战斗刀','1d5','R',0),gun('破片手雷',9,[1,0,0],'2d10','X',0,3,'','投掷，爆炸（3）')],
      {kind:'human',minor:true,talents:'钢铁意志、快速装填'}),
    adversary('赏金猎人',364,[41,48,41,41,45,36,39,38,36,18,4,4,5,65,61],
      [gun('截肢弹手炮',35,[1,2,0],'1d10+6','I',2,8,'2 全','手枪'),chain],
      {kind:'human',talents:'迅捷攻击、神射手',notes:'指定攻击额外获得锋利、撕裂。手动在武器特性中添加。'}),
    adversary('国教牧师',366,[38,24,30,41,29,29,25,22,40,14,3,4,{head:0,arms:3,body:3,legs:3},9,48],
      [blade('链锯剑','1d10+2','R',3,'平衡，撕裂'),gun('霰弹枪',30,[1,0,0],'1d10+4','I',0,8,'2 全','散射')],{kind:'human'}),
    adversary('星际战士',367,[45,45,65,45,40,40,42,44,40,20,10,8,{head:8,arms:8,body:10,legs:8},40,45],
      [gun('阿斯塔特爆弹枪',100,[1,3,0],'1d10+9','X',4,24,'全','可靠，撕裂'),
        gun('阿斯塔特爆弹手枪',100,[1,2,0],'1d10+9','X',4,8,'全','手枪，可靠，撕裂'),knife],
      {talents:'双手灵巧、强壮臂膀、快速拔枪、坚韧不拔',grit:true,notes:'动力甲力量已计入。战斗刀按官方勘误为含 SB 的 1d10+10。'}),
    adversary('灰骑士',365,[55,45,75,45,40,43,42,56,40,25,11,8,14,60,75],
      [gun('阿斯塔特风暴爆弹枪',100,[1,2,4],'1d10+9','X',4,60,'全','可靠，撕裂，风暴'),
        blade('复仇女神力场剑','1d10','R',6,'灵能，平衡，神圣')],
      {talents:'迅捷攻击、坚韧不拔',pr:2,shield:35,overload:0,grit:true,terminator:true,notes:'终结者甲，不能奔跑与闪避。武器伤害和穿甲由面板叠加 PR 2。'}),
    adversary('邪教狂信徒',360,[26,24,28,31,27,22,31,24,22,8,2,3,{head:0,arms:0,body:3,legs:0},7,6],
      [gun('自动伐木手枪',30,[1,3,0],'1d10+3','I',0,9,'全','手枪'),blade('拼装剑','1d10','R',0,'不平衡')],{kind:'human',minor:true}),
    adversary('变种奉献者',360,[36,22,42,34,21,18,23,22,13,12,4,5,2,1,36],
      [blade('甲壳附肢','1d10+2','I',0,'原始（9）'),gun('劣质霰弹枪',20,[1,0,0],'1d10+4','I',0,6,'全','不精准，散射，不可靠')],{minor:true,talents:'狂暴、闪电攻击（附肢）'}),
    adversary('黑暗灵族阴谋团战士',373,[46,41,34,39,57,33,45,31,44,12,3,3,4,67,46],
      [gun('碎晶步枪',100,[1,3,5],'1d10+2','R',3,200,'2 全','毒素（4）'),blade('淬毒刃','1d5','R',2,'毒素（0）')],
      {minor:true,unnaturalAg:3,talents:'近战大师、闪电反射'}),
    adversary('恐虐放血鬼',352,[50,12,42,42,40,30,30,34,14,22,7,8,0,40,70],
      [infernal],{daemon:4,fromBeyond:true,talents:'狂暴、迅捷攻击、恐惧（2）',notes:'大型，恐惧 2。10 米内敌人 WP −10。地狱之刃初始伤害含 SB 为 1d10+15。'}),
    adversary('黄铜近卫',352,[50,12,42,52,30,26,33,20,14,30,7,9,8,30,70],
      [infernal,blade('火焰剑','1d10','R',3,'火焰，锋利')],{daemon:4,fromBeyond:true,talents:'狂暴、迅捷攻击、闪电攻击、恐惧（2）',notes:'大型，恐惧 2。地狱之刃按勘误 Pen 10。'}),
    adversary('色孽欲魔',354,[37,22,38,44,51,13,14,28,8,18,3,8,0,51,37],
      [blade('钳爪','1d10','R',3,'锋利，撕裂')],{daemon:4,fromBeyond:true,talents:'迅捷攻击、恐惧（2）',notes:'10 米内敌人 WP −10。对其攻击的闪避与格挡检定 −10（已计入）。',evasionPenalty:-10}),
    adversary('纳垢携疫者',356,[35,21,43,56,30,28,31,35,11,20,5,10,0,10,15],
      [blade('瘟疫剑','1d10+3','R',4,'平衡，毒素（2）')],{daemon:5,fromBeyond:true,talents:'恐惧（3）',notes:'对方毒素检定失败时另受 1d5 坚韧损伤，由 GM 记录。'}),
    adversary('奸奇尖啸妖',356,[30,2,45,45,50,15,43,40,3,15,4,8,0,30,10],
      [blade('亚空间巨口','1d10+1','E',12,'克敌（3），锋利，撕裂')],{daemon:4,fromBeyond:true,talents:'飞行（8）、恐惧（2）'})
  ];
  function loyalty(units,m,reason,gm,input) {
    const master=units.find(a=>a.id===m.master);
    if (!master||m.kind!=='minion') throw Error('先为仆从指定主人');
    if (m.disobedient) throw Error('仆从正由 GM 接管。新的遭遇开始时可恢复控制权');
    const t=test(master.fel,gm,input);
    m.disobedient=!t.ok;
    return m.name+' · '+reason+' · 主人 '+master.name+' FEL '+master.fel+' · '+t.text+'，'+(t.ok?'遵命行事':'本遭遇余下时间由 GM 接管');
  }
  function pin(a,gm=0,input,recover=false) {
    if (immune(a)) { a.pinned=false; return a.name+' · 无畏，免疫压制'; }
    const extra=!recover&&horde(a)?a.wounds:0;
    const t=test(a.wp,num(gm)+fatigue(a)+extra,input);
    if (t.ok===recover) a.pinned=!recover;
    return a.name+(recover?' 摆脱压制':' 压制检定')+(extra?'（规模 +'+extra+'）':'')+' · '+t.text+'，'+(a.pinned?'受压制':'未受压制');
  }
  function fear(a,level,gm=0,input,shockInput,combat=true,adjust=true) {
    if(immune(a)) return {shock:0,text:a.name+' · 无畏，免疫恐惧'};
    const t=test(a.wp,(a.heretic?10:0)-10*(level-1)+num(gm)+fatigue(a),input);
    const roll=!t.ok&&combat?die(shockInput):0,inf=a.heretic&&adjust?num(a.infamy):0;
    const shock=roll?Math.max(1,roll+t.dof*10-inf):0;
    if(!t.ok) a.fear=true;
    const disorder=t.dof>4&&a.heretic;
    if(disorder) a.disorder=true;
    return {shock,text:a.name+' 恐惧('+level+') · '+t.text+(shock?' · 冲击 '+roll+' + '+t.dof*10+(inf?' − 恶名 '+inf:'')+' = '+shock:'')+
      (!combat&&!t.ok?' · 附近需要专注的检定 −10':'')+(disorder?' · 遭遇结束后进行 WP +0 检定，失败获得相应的精神障碍':'')};
  }

  // Magnitude is stored in wounds so initiative, editing and undo all use the same record.
  function hordeSize(b) {
    return !horde(b)?0:num(b.sizeMod,Math.min(60,30+10*Math.max(0,Math.floor((b.wounds-30)/30))));
  }
  function lose(b,loss) {
    if(!horde(b)) { b.wounds-=loss; return; }
    const amount=Math.min(b.wounds,Math.max(0,loss));
    b.roundLoss+=amount;
    b.wounds-=amount;
    if(b.wounds===0) b.dead=true;
    if(!b.fearless&&!b.dead&&b.roundLoss*4>=b.wounds+b.roundLoss) b.morale=true;
  }
  function morale(b,gm=0,input) {
    if(!horde(b)) throw Error('请先选择集群');
    const auto=b.wounds*4<b.maxWounds, penalty=b.wounds*2<b.maxWounds?-10:0;
    const t=auto||b.fearless?null:test(b.wp,penalty+fatigue(b)+num(gm),input);
    b.broken=!b.fearless&&(auto||!t.ok);
    b.morale=false;
    b.roundLoss=0;
    return b.name+' · '+(b.fearless?'无畏，免检':auto?'不足初始规模 1/4，自动溃败':t.text)+(b.broken?'，以最高速度逃离':'，继续作战');
  }
  // BC01 pp.124–125. Change the visible statistics so saves and other panels agree.
  function frenzy(a,on) {
    if(!!a.frenzy===on) return;
    const effect={ws:10,s:10,sb:1,t:10,tb:1,wp:10,bs:-20,int:-20,fel:-20,command:-20,parry:10};
    for(const [key,n] of Object.entries(effect)) a[key]+=on?n:-n;
    a.frenzy=on;a.frenzyPending=false;a.frenzyAttempts=0;
    if(on) a.pinned=a.fear=a.stunned=false;
  }
  function calm(a,input,force=false) {
    if (!a.frenzy) throw Error('尚未进入狂暴');
    const t=force?null:test(a.wp,10*num(a.frenzyAttempts),input);
    if(force||t.ok) frenzy(a,false);
    else a.frenzyAttempts++;
    return a.name+' · '+(t?t.text:'GM 裁定')+(a.frenzy?'，维持狂暴':'，解除狂暴。一小时内不可再次引发');
  }
  // BC01 pp. 50, 121, 127, 129. Use the best available optional characteristic.
  function initiative(a,units=[a],input,second) {
    let base=agBonus(a),extra=0;
    if(/战斗感官|战斗直觉|combat sense/i.test(a.talents)) base=Math.max(base,bonus(a.per)+num(a.unnaturalPer));
    if((a.heretic&&a.kind==='human')||/不快就死|quick and the dead/i.test(a.talents)) extra+=2;
    if(/偏执|paranoia/i.test(a.talents)) extra+=2;
    const leaders=units.filter(u=>u.side===a.side&&!u.dead&&!u.retired&&/战斗队列|combat formation/i.test(u.talents));
    if(leaders.length) {
      extra++;
      base=Math.max(base,...leaders.map(u=>bonus(u.int)+num(u.unnaturalInt)));
    }
    const d=die(input,10);
    return base+extra+(/闪电反射|lightning reflexes/i.test(a.talents)?Math.max(d,die(second,10)):d);
  }
  function beginTurn(a) {
    if(a.retired) {a.spent=2;a.reactions=0;return;}
    if(a.frenzyPending) frenzy(a,true);
    a.spent=0;a.acted=[];a.feinted='';a.offhand=null;a.seized=false;
    a.hordeRange=0;a.hordeMelee=[];a.hordeMixed={};
    if(!a.morale) a.roundLoss=0;
  }
  function spend(a,key,cost,override=false) {
    if(a.retired) throw Error('已退场，本场不能行动');
    if(!override) {
      if(a.snared&&key!=='escape') throw Error('被缠绕，只能在先攻与状态中尝试脱困');
      if(a.terminator&&key==='run') throw Error('终结者甲无法奔跑');
      if(a.frenzy&&key==='disengage') throw Error('狂暴时不可撤退');
      if(a.dead||(!a.frenzy&&(a.stunned||a.fatigue>a.tb))||a.broken) throw Error('当前单位无法行动');
      if(a.grapple&&key!=='grapple') throw Error('擒抱中，请先在「擒抱」处理双方动作或结束擒抱');
      if(a.acted.includes(key)) throw Error('本回合已执行过这类动作');
      if(a.spent+cost>(a.pinned?1:2)) throw Error('本回合剩余动作不足');
    }
    a.feinted='';
    if(key!=='attack') a.aim=0;
    a.spent+=cost;a.acted.push(key);
  }
  const modes = {
    single:['标准攻击',10,1],semi:['半自动',0,1],auto:['全自动',-10,1],
    swift:['迅捷攻击',0,1],lightning:['闪电攻击',-10,1],
    charge:['冲锋',20,2],all:['全力攻击',30,2],called:['指定攻击',-20,2],
    suppressSemi:['半自动压制',-20,2],suppressAuto:['全自动压制',-20,2],spray:['喷射',0,1]
  };
  const quality = {
    scatter:/散射|scatter/i,storm:/风暴|storm/i,twin:/双联|twin.linked/i,accurate:/精准|精确|\baccurate\b/i,
    tearing:/撕裂|tearing/i,unreliable:/不可靠|unreliable/i,reliable:/(?<!不)可靠|\breliable\b/i,overheat:/过热|overheat/i,
    melta:/热熔|melta/i,heavy:/重型|heavy/i,pistol:/手枪|pistol/i,spray:/喷射|spray/i,blast:/爆炸|爆破|blast/i,
    maximal:/极限|最大化|maximal/i,unbalanced:/不平衡|笨重|沉重|unbalanced|unwieldy/i,
    flexible:/灵活|柔性|flexible/i, defensive:/防御|defensive/i, inaccurate:/不精准|不精确|inaccurate/i,
    force:/灵能|\bforce\b/i, power:/能量场|动力场|power field/i,warp:/亚空间武器|warp weapon/i,
    taint:/腐化|污染|污秽|tainted/i,razor:/锋利|razor sharp/i, recharge:/充能|recharge/i,
    recoil:/后坐缓冲|recoil baffling/i,flame:/火焰|flame/i,
    thrown:/投掷|thrown/i
  };
  const has=(w,q)=>q==='reliable'&&w.grade===1?!w.cancelUnreliable:q==='unreliable'&&w.grade===-1?true:quality[q].test(w.qualities+' '+(w.category||''));
  function parryMod(w) {
    if (!w) return 0;
    if (/沉重|笨重|unwieldy/i.test(w.qualities)) return null;
    if (has(w,'defensive')) return 15;
    if (has(w,'unbalanced')) return -10;
    return /平衡|balanced/i.test(w.qualities)?10:0;
  }
  const nonLegion=(a,w)=>a.kind!=='marine'&&/军团|legion/i.test(w.modelName||w.name);
  const rank=(w,expression)=>num(w.qualities.match(new RegExp('(?:'+expression+')\\s*[(（](\\d+)','i'))?.[1]);
  function reloadCost(w) {
    const duration=String(w.reload);
    if (/自由|free/i.test(duration)) return 0;
    const full=duration.match(/(\d*)\s*(?:全|完整|整|full)/i);
    const half=/half|半|部分/i.test(duration)?1:0;
    return ((full?2*(+full[1]||1):0)+half||2);
  }
  function reload(a,w) {
    if (has(w,'thrown')) throw Error('投掷物为消耗品，请在管理装备中核对携带数量');
    const error=supplies.problem(a,w);
    if(error)throw Error(error);
    if (w.ammo>=w.clip) throw Error('弹匣已满');
    const left=w.reloadLeft||reloadCost(w);
    const available=(a.pinned?1:2)-a.spent;
    if (available<1&&left) throw Error('本回合动作不足，请下回合继续装填');
    const used=Math.max(0,Math.min(left,available));
    spend(a,'reload',used);a.aim=0;
    w.reloadLeft=left-used;
    if (!w.reloadLeft) supplies.refill(a,w);
    return w.name+' · 装填'+(w.reloadLeft?'还需 '+w.reloadLeft+' 个半动作':'完成，'+w.ammo+' 发');
  }
  function modeList(w) {
    if (w.melee&&w.name==='徒手') return ['single','charge','all'];
    if (w.melee) return ['single','charge','all','swift',...(!has(w,'unbalanced')?['lightning']:[]),'called'];
    if (has(w,'spray')) return ['spray'];
    return [w.rof[0]&&'single',w.rof[1]&&'semi',w.rof[2]&&'auto',w.rof[0]&&'called',
      w.rof[1]&&'suppressSemi',w.rof[2]&&'suppressAuto'].filter(Boolean);
  }
  function band(w,d) {
    if (w.melee) return ['近战',0];
    if (d>4*w.range || (has(w,'spray')&&d>w.range)) return ['超出射程',0];
    if (has(w,'spray')) return ['喷射锥形区',0];
    return d<=Math.min(2,w.range/2-1)?['抵近',30]:d<w.range/2?['近距',10]:d>w.range*3?['极远',-30]:d>w.range*2?['远距',-10]:['常距',0];
  }
  const variable=w=>/可调功率|变动功率|variable/i.test(w.qualities)||/^(?:长)?激光(?:手枪|枪|卡宾枪)$/.test(w.modelName||w.name);
  const effectiveRange=(a,w)=>has(w,'thrown')&&/手雷/.test(w.modelName||w.name)?3*num(a.sb):w.range;
  function plan(units,a,w,b,p) {
    const mode=p.mode, melee=w.melee, spray=mode==='spray', suppress=mode.startsWith('suppress');
    const auto=mode==='auto'||mode==='suppressAuto', semi=mode==='semi'||mode==='suppressSemi';
    const maximal=!!p.maximal&&has(w,'maximal'),hordeShot=horde(a)&&!p.special;
    const mixed=!!p.mixed&&((hordeShot&&b.kind==='human'&&b.heretic)||(a.kind==='human'&&a.heretic&&horde(b)));
    const las=variable(w)?minmax(num(p.las),0,2):0;
    const distance=Math.max(0,num(p.distance)), range=effectiveRange(a,w)+(maximal?10:0);
    const [zone,rangeMod]=band({...w,range},distance);
    const [label,base,cost]=modes[mode], modifiers=[], notes=[];
    const add=(s,n)=>{if(n) modifiers.push([s,n]);};
    if(w.melee&&w.craftHit)add('武器工艺',w.craftHit);
    if (!modeList(w).includes(mode)) throw Error('武器不支持此攻击方式');
    const twin=has(w,'twin'),storm=has(w,'storm');
    const rate=melee?Math.max(1,bonus(a.ws)):w.rof[auto?2:semi?1:0];
    const usage=(twin?2:1)*(storm?2:1)*(maximal?3:1)*[1,2,4][las];
    const shots=melee||!w.clip||hordeShot?rate:Math.min(rate,Math.floor(w.ammo/usage));
    const ammo=melee||!w.clip||hordeShot?0:shots*usage;
    const help=melee&&(p.helpless||b.snared)&&!horde(b);
    const feint=melee&&a.feinted===b.id;
    if(feint) notes.push('佯攻得手，对方无法闪避或格挡');
    const aimed=mode==='all'||spray||hordeShot||has(w,'inaccurate')?0:num(p.aim);
    const accurate=aimed>0&&has(w,'accurate')&&!melee;
    const extra=accurate&&!has(w,'heavy')&&!has(w,'pistol')&&!has(w,'thrown')&&!semi&&!auto;
    const force=has(w,'force')?num(a.pr):0;
    const taint=has(w,'taint')?bonus(a.corruption):0;
    const fist=/动力拳|链锯拳|power fist|chainfist/i.test(w.modelName||w.name);
    let damage=force+taint+las+(melee?num(a.sb)+(fist?num(a.sb):0):0)+num(p.damageMod);
    let pen=w.pen+(las===2?2:0)+num(p.penMod)+force+(maximal?2:0);
    const hordeDice=hordeShot&&!mixed?Math.min(2,bonus(a.wounds)):0;
    const blast=rank(w,'爆炸|爆破|blast')+(has(w,'blast')&&maximal?2:0);
    const unarmed=w.name==='徒手',grapple=!!p.grapple&&unarmed&&['single','charge'].includes(mode);
    if (force) notes.push('灵能等级 '+force+' 已计入伤害与穿甲，贯伤后可另行引导');
    if (taint) notes.push('腐化武器伤害 +'+taint);
    if (has(w,'scatter')) {
      if (zone==='抵近'||zone==='近距') add('散射',10);
      damage+=zone==='抵近'?3:['远距','极远'].includes(zone)?-3:0;
    }
    if (has(w,'melta')&&distance<range/2) pen*=2;
    add(label,unarmed&&mode==='single'&&!grapple?0:base);
    if (unarmed&&p.armed&&!grapple) add('徒手对持械',-20);
    if (!p.engaged) add(zone,rangeMod);
    add('瞄准',aimed);
    if (accurate) add('精准',10);
    if (twin&&p.twin!=='hit') add('双联',10);
    if (nonLegion(a,w)) {
      if (a.sb-bonus(a.s)<4) add('非军团战士',-20);
      notes.push('军团武器提高一级。双手近战武器不可用，超凡力量 +4 仅抵消命中惩罚');
    }
    if (p.berserk&&mode==='charge') add('狂暴冲锋',10);
    if (p.marksman&&rangeMod<0) add('神射手',-rangeMod);
    if (p.untrained&&!spray) add('未受训',-20);
    if (melee&&has(w,'defensive')) add('防御武器',-10);
    if (a.acted.includes('guarded')) add('防御动作',-10);
    if (melee&&!horde(a)&&!horde(b)) add('围攻',num(p.gang));
    if (melee&&b.grapple) add('目标擒抱中',20);
    if (melee&&p.high) add('高地',10);
    if (melee) add('地形',num(p.terrain));
    if (horde(b)&&!mixed) add('集群规模',Math.max(0,hordeSize(b)-hordeSize(a)));
    if (hordeShot) notes.push(mixed?'混编选规 · 不加伤害骰，允许反应，逐次掷骰':'集群 · 无视弹药与卡壳，一般无法防御');
    if (horde(b)) notes.push('只减规模，不查部位和狂热憎恨。护甲取躯干');
    if (blast) notes.push('爆炸半径 '+blast+' 米');
    if (p.pair&&['single','semi','auto','swift','lightning','spray'].includes(mode)) {
      const off=p.pair==='off';
      add(off?'双持副手':'双持主手',Math.min(0,-20+(p.ambi?10:0)+(p.specialist?10:0))-(off&&!p.ambi?20:0));
      notes.push('需相应双持天赋，分别结算。两目标相隔最多 10 米，近远混用时手枪须对近战目标');
    } else if(p.pair) throw Error('请以标准、迅捷、闪电或连射进行双持攻击');
    if (a.prone&&melee) add('卧倒',-10);
    if (a.pinned&&!melee) add('压制',-20);
    add('疲劳',fatigue(a));
    if (p.unbraced&&(has(w,'heavy')||nonLegion(a,w))) add('未架设',-30);
    if (b.prone) add('目标卧倒',melee?10:zone==='抵近'?0:-10);
    if (b.stunned&&!b.frenzy) add('目标震慑',20);
    if (b.acted.includes('guard')&&melee) add('防御姿态',-20);
    if (b.acted.includes('run')) add('目标奔跑',melee?20:-20);
    if (p.unaware) add('未察觉',30);
    if (p.dark) add('黑暗',melee?-20:-30);
    if (p.fog&&!melee) add('浓雾',-20);
    if (p.combat&&!melee&&!b.stunned&&!p.unaware&&!p.helpless) add('射入近战',-20);
    add(horde(b)?'规模微调':'体型',num(p.size));
    add('天赋／装备',num(p.talent));
    add('GM',num(p.gm));
    const stat=melee?a.ws:a.bs,modifier=modifiers.reduce((sum,m)=>sum+m[1],0);
    if (p.pair==='off'&&aimed) notes.push('双持副手须沿用本次攻击，不能在两手之间瞄准');
    if (b.terminator) notes.push('终结者甲不能闪避');
    if (b.shield>0&&!b.overloaded) notes.push('目标有力场 '+b.shield);
    if (b.daemon>0) notes.push('目标恶魔特质 '+b.daemon+' 已计在 TB 内');
    if (mode==='charge') notes.push('先确认能直线冲刺至少 4 米');
    if (mode==='swift'||mode==='lightning') notes.push('需对应天赋');
    if(mode==='swift'&&/闪电爪|lightning claw/i.test(w.modelName||w.name)) notes.push('闪电爪依 FAQ 例，每满两成功度多一击');
    if (mode==='all') notes.push('下次行动前无法闪避或招架');
    if (suppress) notes.push('45° 区内全体检定压制，随机分配命中');
    const jam=melee||spray||hordeShot||has(w,'thrown')?Infinity:las===2||has(w,'unreliable')||has(w,'overheat')?91:has(w,'reliable')?100:
      semi||(auto&&!has(w,'recoil'))?94:96;
    const banish=force||a.daemon>0||/神圣|圣化|祝圣|sanctified/i.test(w.qualities)||p.holy;
    return {feint,weapon:w,banish,evasionPenalty:num(a.evasionPenalty),mode,label,melee,auto,semi,spray,suppress,zone,storm,twin,damage,pen:Math.max(0,pen),help,
      hordeShot,mixed,hordeDice,blast,maximal,force,grapple,unarmed,range,
      flexible:has(w,'flexible'),untrained:p.untrained,warp:has(w,'warp')&&!p.ward,
      extra,shots,ammo,cost:cost+(aimed===10?1:0),stat,modifier,modifiers,notes,jam,
      target:num(stat)+minmax(modifier,-60,60),area:spray||has(w,'blast')};
  }

  function damageRoll(w,ctx,t,p,manual,fate) {
    const formula=parseDamage(w.damage);
    const primitive=ctx.force?10:+(w.qualities.match(/(?:原始|primitive)\s*[(（](\d+)/i)?.[1]||10);
    const proven=+(w.qualities.match(/(?:久经风霜|久经沙场|可靠伤害|保底|proven)\s*[(（](\d+)/i)?.[1]||0);
    const extra=ctx.extra?Math.min(2,Math.floor(t.dos/2)):0;
    let fury=false, nine=false, total=0, replaced=false;
    const groups=[];
    for (let n=0;n<(ctx.help?2:1);n++) {
      const tearing=has(w,'tearing');
      const raw=Array.from({length:formula.count+ctx.hordeDice+Number(ctx.maximal)+(tearing?1:0)},()=>die(manual.shift(),10));
      if (tearing) raw.sort((x,y)=>y-x);
      const discarded=tearing?raw.pop():null;
      fury ||= raw.includes(10);
      nine ||= raw.includes(9);
      const dice=raw.map(d=>minmax(formula.sides===5?Math.ceil(d/2):d,proven,primitive));
      for (let i=0;i<extra;i++) dice.push(die(manual.shift(),10));
      if (p.substitute&&!fate.used&&Math.min(...dice)<t.dos) {
        dice[dice.indexOf(Math.min(...dice))]=t.dos;
        fate.used=replaced=true;
      }
      const flat=formula.base+ctx.damage+(/闪电爪|lightning claw/i.test(w.modelName||w.name)?t.dos*(p.pairedClaw?2:1):0);
      total+=dice.reduce((sum,n)=>sum+n,flat);
      groups.push('['+dice.join('，')+']'+mod(flat)+(tearing?' 弃 '+discarded:''));
    }
    return {damage:Math.max(0,total),fury:fury&&!!p.fury&&!ctx.hordeShot,nine,
      text:groups.join(' + ')+(replaced?'（成功度替骰）':'')+' = '+Math.max(0,total)};
  }
  function soak(b,l,raw,pen,def) {
    let cover=0;
    if (!def.warp&&def.cover>0 && def.parts.includes(part(l))) {
      cover=def.cover;
      if (raw.damage>cover) def.cover--;
    }
    const ap=def.warp?0:Math.max(0,armour(b,l)-pen),tb=num(def.tb,b.tb);
    const net=Math.max(0,raw.damage-cover-ap-tb);
    const hatred=raw.fury&&!horde(b)&&raw.damage>cover;
    const fury=net&&hatred&&!b.minor?die(def.furyRolls?.shift(),5):0;
    let loss=horde(b)?(net?1:0)+num(def.devastating):net||(hatred?1:0);
    const excess=Math.max(0,loss-Math.max(0,b.wounds));
    const grit=excess&&!horde(b)&&b.grit?Math.min(excess-1,b.tb):0;
    loss-=grit;
    lose(b,loss);
    if(hatred&&b.minor) b.dead=true;
    const crit=loss&&b.wounds<0?-b.wounds:0;
    return {loss,crit,fury,text:(cover?'掩体 '+cover+(cover>def.cover?'→'+def.cover:'')+'，':'')+
      '有效甲 '+ap+'，TB '+tb+(grit?'，坚韧不拔 −'+grit:'')+'，失去 '+loss+' '+hp(b)+
      (hatred?' · 狂热憎恨'+(b.minor?'，次要 NPC 直接死亡':fury?' '+fury:' 穿透 1'):'')+(crit?' · 累计致命伤 '+crit:'')};
  }
  function defend(b,ctx,p,count,lines) {
    const r=p.reaction;
    if (!count || !['dodge','parry'].includes(r)) return count;
    const blade=r==='parry'?b.weapons[p.parryWeapon]:null;
    const parry=parryMod(blade);
    if (parry===null||ctx.feint||b.snared||b.reactions<1||b.acted.includes('all')||(b.stunned&&!b.frenzy)||b.grapple||(r==='dodge'&&b.terminator)||(r==='parry'&&b.frenzy&&!p.battleRage)||p.helpless||p.unaware||
      (r==='parry'&&(!ctx.melee||ctx.flexible))||((horde(b)||ctx.hordeShot&&!ctx.mixed)&&!p.allowHorde)) {
      lines.push(b.name+' 无法使用所选防御反应');return count;
    }
    const t=test(b[r],num(p.reactMod)+parry+ctx.evasionPenalty+(b.prone?-20:0)+fatigue(b)+(b.acted.includes('guarded')?10:0)+(ctx.spray&&ctx.untrained?20:0),p.reactRoll);
    b.reactions--;b.aim=0;
    const avoid=Math.min(count,t.dos);
    lines.push(b.name+(r==='dodge'?' 闪避':' 格挡')+' · '+t.text+'，抵消 '+avoid+' 击');
    if(avoid&&blade&&ctx.weapon) {
      const attacker=has(ctx.weapon,'power'),defender=has(blade,'power');
      const exposed=attacker?blade:ctx.weapon;
      if(attacker!==defender&&!has(exposed,'warp')&&!/天生|天然|natural weapon|徒手/i.test(exposed.name+exposed.qualities)) {
        const check=die(p.breakRoll);
        lines.push('能量场 · D100 '+check+' / 75，'+exposed.name+(check<=75?' 可能被摧毁，请核对豁免后从装备移除':' 幸免'));
      }
    }
    return count-avoid;
  }
  function allocation(units,b,p,ctx,count) {
    const list=[{b,p,count}];
    for (const x of (horde(b)&&!ctx.area&&!ctx.suppress?[]:p.extras||[])) {
      const u=units.find(u=>u.id===x.id&&!u.dead&&!u.retired);
      if (!u || list.some(v=>v.b===u)) continue;
      const n=ctx.area?count:ctx.suppress?0:minmax(Math.floor(num(x.count)),0,Math.max(0,list[0].count-1));
      if (!ctx.area) list[0].count-=n;
      list.push({b:u,p:{...x,parts:p.parts,allowHorde:p.allowHorde},count:n});
    }
    if (ctx.suppress) {
      list[0].count=0;
      for (let i=0;i<count;i++) list[roll(list.length)-1].count++;
    }
    return list;
  }
  // Mutates units. Browser calls this on a draft so a bad die never spends ammunition or actions.
  const wIndex=(a,w)=>a.weapons.indexOf(w);
  function attack(units,a,w,b,p) {
    if(a.retired||b?.retired) throw Error('退场单位无法参与战斗');
    const c=plan(units,a,w,b,p);
    if (!p.override) {
      if (a.frenzy&&!w.melee) throw Error('狂暴中须尽量接近并近战最近敌人');
      if (num(p.aim)===10&&(['called','charge','all'].includes(c.mode)||p.pair==='off')) throw Error('此动作无法再花费半动作瞄准');

      if (a.dead||(!a.frenzy&&(a.stunned||a.fatigue>a.tb))) throw Error('当前单位无法行动');
      if (c.zone==='超出射程') throw Error('超出有效射程');
      if (w.jammed || w.hot) throw Error('先排除卡壳或等待武器冷却');
      if (p.unbraced&&has(w,'heavy')&&(c.auto||c.semi)) throw Error('架设重武器后才能连射。强壮臂膀等例外可取消勾选未架设');
      if (w.cooldown>0) throw Error('武器正在冷却／充能');
      if (b.dead) throw Error('请选择未退场的目标');
      if (c.maximal&&c.mode!=='single') throw Error('极限模式请选择标准单发');
      if (c.grapple&&(b.grapple||horde(b)||horde(a))) throw Error('不能对集群或已擒抱中的单位发动擒抱');
      if (p.pair==='off'&&(a.offhand==null||a.offhand===wIndex(a,w)||a.acted.includes('off'))) throw Error('先用另一件武器进行双持主手攻击');
    }
    if (!c.shots) throw Error(has(w,'thrown')?'投掷物已用完':'弹药不足，请先装填或切换功率');
    if (c.hordeShot) {
      if (!p.override&&(a.morale||a.broken)) throw Error('请先处理集群溃败检定');
      if (p.pair) throw Error('集群双持等额外攻击由 GM 另行判定');
      if (!a.acted.includes('attack')) spend(a,'attack',c.cost,p.override);
      if (c.mixed) {
        a.hordeMixed||={};
        const count=a.hordeMixed[b.id]||0;
        if (!p.override&&count>=Math.ceil(a.wounds/10)) throw Error('对这名人类的集群攻击次数已用尽');
        a.hordeMixed[b.id]=count+1;
      } else if (w.melee) {
        if (!p.override&&a.hordeMelee.includes(b.id)) throw Error('已对该近战目标攻击过');
        a.hordeMelee.push(b.id);
      } else {
        if (!p.override&&a.hordeRange>=bonus(a.wounds)) throw Error('集群本回合射击次数已用尽');
        a.hordeRange++;
      }
    } else if (p.pair==='off') spend(a,'off',0,p.override);
    else spend(a,'attack',c.cost,p.override);
    a.offhand=p.pair==='main'?wIndex(a,w):null;
    if (c.mode==='all') a.acted.push('all');
    a.aim=0;
    w.ammo-=c.ammo;
    if((c.maximal||has(w,'recharge'))&&!c.hordeShot) w.cooldown=2;
    const lines=[a.name+' → '+b.name+' · '+w.name+' / '+c.label+(c.ammo?' · 耗弹 '+c.ammo+'，余 '+w.ammo:'')];
    const critical=[];
    let hits=0;
    const t=c.help?{ok:true,dos:bonus(a.ws),value:null,text:'无助目标，近战自动命中 · 成功 '+bonus(a.ws)+' 级'}
      :c.spray?{ok:true,dos:0,value:null,text:'喷射锥形区 · 目标检定敏捷'}:test(c.stat,c.modifier,p.roll);
    lines.push(t.text);
    // BC01 pp. 151, 246. Reliable limits jams, but does not remove the automatic miss.
    if (!c.melee&&!c.spray&&t.value>=96) {
      t.ok=false;
      lines[lines.length-1]='D100 '+t.value+' / '+t.target+' · 远程自动未命中';
    }
    if (c.suppress) for(const u of allocation(units,b,p,c,0)) lines.push(pin(u.b,c.auto?-20:-10,u.p.pinRoll));
    if (!c.spray&&t.value>=c.jam) {
      if(w.grade===2){lines.push('最高工艺 · 本次未命中，不发生卡壳或过热');return {lines,critical};}
      w.hot=has(w,'overheat');
      w.jammed=!w.hot;
      if(w.hot) w.cooldown=2;
      lines.push(w.hot?'过热。持械臂先受武器一击，之后敏捷失败则掉落，下轮冷却':'武器卡壳，需排障');
      return {lines,critical};
    }
    if (t.ok) {
      hits=c.suppress||(c.mode==='swift'&&/闪电爪|lightning claw/i.test(w.modelName||w.name))?1+Math.floor(t.dos/2):c.auto||c.mode==='lightning'?t.dos:
        c.semi||c.mode==='swift'?1+Math.floor(Math.max(0,t.dos-1)/2):1;
      hits=Math.min(c.shots,hits)*(c.storm?2:1);
      if (c.twin&&p.twin==='hit') hits++;
      if (has(w,'razor')&&t.dos>=3) {c.pen*=2;lines.push('锋利 · 穿甲翻倍至 '+c.pen);}
      if (horde(b)&&c.melee) hits=Math.max(1,Math.floor(t.dos/2))+(has(w,'power')?1:0);
    } else if (c.area||has(w,'thrown')) {
      lines.push('爆炸偏移 · 方向 D10 '+roll(10)+'，距离 D5 '+roll(5)+' 米。由 GM 按新落点判定受影响者');
    }
    const first=c.mode==='called'?p.called:c.spray?'body':location(t.value||roll());
    if (!c.spray) lines.push(hits?'初始命中 '+hits+' 击'+(horde(b)?'':' · '+locations[first]):'未命中');
    const manual=String(p.damageRolls||'').trim().split(/[\s,，、]+/).filter(Boolean), fate={used:false};
    const targets=allocation(units,b,p,c,hits);
    // Unholy Devotion p.133. A player nominates eligible minions in their chosen sequence.
    if (hits>0&&!c.melee&&!c.area&&!c.suppress&&p.interceptors?.length) {
      for (const x of p.interceptors) {
        if(!targets[0].count) break;
        const m=units.find(u=>u.id===x.id&&u.kind==='minion'&&u.master===b.id&&!u.dead&&!u.retired);
        if (!m) continue;
        const t=test(m.ag,fatigue(m),x.roll);
        lines.push(m.name+' · 替主受击 '+t.text);
        if(t.ok) {
          targets[0].count--;
          targets.push({b:m,p:{},count:1});
        }
      }
    }
    const coverLeft={},shared=[],furyRolls=String(p.furyRolls||'').trim().split(/[\s,，、]+/).filter(Boolean);
    for (const entry of targets) {
      const u=entry.b, d=entry.p;
      if (!entry.count) continue;
      const tb=num(d.tb,u.tb);
      const anti=c.banish?Math.min(tb,u.daemon):0;
      const felling=Math.min(rank(w,'克敌|削弱|felling'),Math.max(0,u.tb-u.daemon-bonus(u.t)),tb-anti);
      const def={cover:c.melee||c.spray?0:num(d.cover),parts:d.parts||['body','leg'],warp:c.warp,furyRolls,
        devastating:rank(w,'破坏|毁灭|devastating'),tb:tb-anti-felling};
      if(anti) lines.push('神圣、灵能或恶魔攻击 · 忽略恶魔坚韧 '+anti);
      if(felling) lines.push('克敌 · 忽略超凡坚韧 '+felling);
      if (u.shield>0&&!u.overloaded&&!d.ignoreShield&&!horde(u)) {
        const field=die(d.shieldRoll),blocked=field<=u.shield;
        u.overloaded=field<=u.overload;
        lines.push(u.name+' · 力场 '+field+' / '+u.shield+(blocked?'，抵消攻击':'，未拦截')+(u.overloaded?'，力场过载失效':''));
        if(blocked) continue;
      }
      let actual=defend(u,u===b?c:{...c,feint:false},d,entry.count,lines);
      if (c.grapple&&actual) {
        a.grapple=u.id;u.grapple=a.id;a.control=true;u.control=false;
        a.pinned=u.pinned=false;
        lines.push(a.name+' 控制擒抱，'+u.name+' 进入被擒抱。双方不能反应，请前往「擒抱」处理下一次动作');
        continue;
      }
      const mob=horde(u);
      if (c.spray&&actual>0&&!mob) {
        const ag=test(u.ag,fatigue(u)+(c.untrained?20:0),d.agRoll);
        lines.push(u.name+' 敏捷 · '+ag.text);
        if (ag.ok) actual=0;
      }
      if (mob&&actual>0) {
        if (has(w,'flame')) actual=Math.ceil(c.range/4)+die(d.flameRoll,5);
        else if(c.blast) actual*=c.blast;
        if(w.type==='X') actual++;
        lines.push(u.name+' · 集群命中 '+actual+' 击'+(w.type==='X'?'（含爆炸伤害额外 1 击）':''));
      }
      for(let i=0;i<actual&&!u.dead;i++) {
        const index=mob&&c.blast?Math.floor(i/c.blast):i;
        const raw=c.blast?(shared[index]??=damageRoll(w,c,t,p,manual,fate)):damageRoll(w,c,t,p,manual,fate);
        if (c.spray&&w.grade!==2&&raw.nine&&!c.hordeShot&&!has(w,'reliable')) {w.jammed=true;lines.push('喷射伤害骰出现 9，武器卡壳');}
        const l=mob||c.spray?'body':hitLocation(first,i,!!p.left);
        const result=soak(u,l,raw,c.pen,def);
        lines.push(u.name+' · '+(mob?'规模':locations[l])+' '+raw.text+'，'+result.text+'，剩余 '+u.wounds);
        if(!mob&&!u.dead) {
          if(/捕网|缠绕|snare/i.test(w.qualities)) {
            const mod=-10*rank(w,'捕网|缠绕|snare');
            const check=test(u.ag,fatigue(u)+mod,i?null:d.snareRoll);
            if(!check.ok) {u.snared=true;u.snareMod=Math.min(num(u.snareMod),mod);}
            lines.push('缠绕 · '+check.text+(check.ok?'':'，陷入无助，只可尝试脱困'));
          }
          const cripple=rank(w,'残缺|crippling');
          if(cripple&&result.loss>0) {
            u.cripple=Math.max(cripple,num(u.cripple));
            lines.push('残缺 '+cripple+' · 一回合内使用超过半动作时，到先攻与状态结算伤害');
          }
          if(c.unarmed&&raw.damage>=def.tb) {u.fatigue++;lines.push('徒手伤害达到 TB，疲劳 +1');}
          if(has(w,'flame')) {
            const check=test(u.ag,fatigue(u),i?null:d.igniteRoll);
            if(!check.ok) u.burning=true;
            lines.push('着火检定 · '+check.text+(check.ok?'':'，着火'));
          }
          if(result.loss&&!u.daemon&&/毒素|剧毒|toxic/i.test(w.qualities)) {
            const check=test(u.t,fatigue(u)-10*rank(w,'毒素|剧毒|toxic'),i?null:d.toxinRoll);
            const n=check.ok?0:die(i?null:d.toxinDamage,10);
            lines.push('毒素 · '+check.text+(n?'，再失去 '+n+' 伤势':''));
            if(n) {lose(u,n);result.crit=Math.max(0,-u.wounds);}
          }
          if(!u.frenzy&&/震荡|震击|concussive|shocking/i.test(w.qualities)) {
            const check=test(u.t,fatigue(u)-10*rank(w,'震荡|concussive'),i?null:d.stunRoll);
            if(!check.ok) u.stunned=true;
            if(/震荡|concussive/i.test(w.qualities)&&result.loss>u.sb) u.prone=true;
            lines.push('震击／震荡 · '+check.text+(check.ok?'':'，震慑 '+check.dof+' 轮')+(u.prone?'，卧倒':''));
          }
        }
        for (const key of ['fury','crit']) if (result[key]&&!u.dead) critical.push({who:u.name,kind:key==='fury'?'狂热憎恨':'致命伤',
          id:'crit-'+w.type+'-'+part(l),value:result[key]});
      }
      if (mob&&u.morale&&!u.dead) lines.push('集群损失至少四分之一，下次行动前检定是否溃败');
      if (num(d.cover)&&!c.spray&&!c.melee) coverLeft[u.id]=def.cover;
    }
    return {lines,critical,coverLeft};
  }
  // BC01 pp. 37, 235–239. Opposed tests use the higher bonus, then lower roll.
  function manoeuvre(a,b,p) {
    const down=p.move==='down',stun=p.move==='stun',feint=p.move==='feint';
    const label={down:'击倒',stun:'眩晕',feint:'佯攻',push:'诱敌'}[p.move];
    if(!label||!b||a===b||horde(a)||horde(b)||b.retired||b.dead||b.grapple) throw Error('请选择单独且未在擒抱中的目标');
    const moved=down&&a.acted.includes('move');
    spend(a,feint?'feint':'attack',stun?2:1);
    const rollFor=(x,mod,d)=>test(down?x.s:x.ws,mod+fatigue(x)+(!down&&x.prone?-10:0),d);
    const t=rollFor(a,num(p.gm)+(moved?10:stun?-20:0),p.roll);
    const lines=[a.name+' → '+b.name+' · '+label,'己方 '+t.text],critical=[];
    if(stun) {
      if(t.ok) {
        const d=die(p.damage,10),block=b.tb+armour(b,'head'),n=d+a.sb-block;
        lines.push('D10 '+d+' + SB '+a.sb+' 对 TB 与头甲 '+block);
        if(n>=0) {
          b.fatigue++;
          if(n&&!b.frenzy) b.stunned=true;
          lines.push('疲劳 +1'+(b.frenzy?'，狂暴免疫震慑':'，震慑 '+n+' 轮'));
        } else lines.push('未造成眩晕');
      }
      return {lines,critical};
    }
    const r=rollFor(b,num(p.otherGM),p.other);
    const boost=x=>down?Math.floor(Math.max(0,x.sb-bonus(x.s))/2):0;
    const d=t.dos?t.dos+boost(a):0,e=r.dos?r.dos+boost(b):0;
    lines.push('对方 '+r.text+(down?' · 含超凡力量 '+d+' 对 '+e:''));
    const diff=d-e||(down?a.sb-b.sb:bonus(a.ws)-bonus(b.ws))||r.value-t.value;
    if((!t.ok&&!r.ok)||!diff) lines.push('僵持，无事发生');
    else if(diff<0) {
      if(down&&e-d>=2) { a.prone=true; lines.push('反被击倒'); }
      else lines.push('对方胜出');
    } else if(feint) {
      a.feinted=b.id;
      lines.push('立即在攻击结算中近战攻击此目标，对方无法闪避或格挡');
    } else if(down) {
      b.prone=true;lines.push('目标被击倒');
      if(d-e>=2&&p.slam) {
        const raw=Math.max(0,Math.ceil(die(p.damage,10)/2)-3+a.sb);
        const result=soak(b,'body',{damage:raw},0,{});
        b.fatigue++;
        lines.push('躯干 · 伤害 '+raw+'，'+result.text+'，另加疲劳 1');
        if(result.crit) critical.push({who:b.name,kind:'致命伤',id:'crit-I-body',value:result.crit});
      }
    } else lines.push('迫使目标向指定方向移动 1 米，己方可跟进。不可推入障碍或他人占据的位置');
    return {lines,critical};
  }
  function release(a,b) {
    for (const x of [a,b]) if(x){x.grapple='';x.control=false;x.seized=false;}
    return a.name+' · 结束擒抱';
  }
  function grapple(units,a,p) {
    const b=units.find(u=>u.id===a.grapple);
    if(!b||b.grapple!==a.id) throw Error('请确认双方正在擒抱');
    if(p.action==='release') return release(a,b);
    if(a.seized) { a.seized=false; a.spent=2; }
    else spend(a,'grapple',a.control?2:1);
    a.aim=0;
    const lines=[a.name+' → '+b.name+' · 擒抱'],critical=[];
    if(p.action==='ready') return a.name+' · 维持擒抱，准备物品';
    if(p.action==='stand') {a.prone=false; return a.name+' · 维持擒抱，自行起身';}
    const slip=p.action==='slip';
    const t=test(slip?num(p.skill):a.s,num(p.gm)+fatigue(a),p.roll);
    let win=t.ok,effectiveDos=t.dos;
    if(slip) lines.push('脱身 · '+t.text);
    else {
      const r=test(b.s,num(p.otherGM)+fatigue(b),p.other);
      const boost=(x,gap)=>Math.floor(Math.max(0,x.sb-bonus(x.s))/2)+Math.max(0,gap);
      const d=t.dos?t.dos+boost(a,num(p.size)):0,e=r.dos?r.dos+boost(b,-num(p.size)):0;
      effectiveDos=d;
      win=t.ok&&(!r.ok||d>e||d===e&&(a.sb>b.sb||a.sb===b.sb&&t.value<r.value));
      lines.push('力量对抗 · '+t.text+' 对 '+r.text+'，含超凡力量与体型 '+d+' 对 '+e);
    }
    if(!win) lines.push('未成功，维持擒抱');
    else if(slip||p.action==='free') lines.push(release(a,b));
    else if(p.action==='seize') {
      a.control=true;b.control=false;a.seized=true;a.spent=2;
      lines.push('夺得控制，可立即选择一次控制方动作');
    } else if(p.action==='down') { b.prone=true; lines.push(b.name+' 倒地'); }
    else if(p.action==='push') lines.push('双方移动最多 '+Math.min(agBonus(a),1+effectiveDos)+' 米，不跟随则须松开');
    else if(p.action==='damage') {
      const raw=Math.max(0,Math.ceil(die(p.damage,10)/2)-3+a.sb);
      const result=soak(b,'body',{damage:raw,fury:false},0,{});
      b.fatigue++;
      lines.push('躯干 · 伤害 '+raw+'，'+result.text+'，另加疲劳 1');
      if (result.crit) critical.push({who:b.name,kind:'致命伤',id:'crit-I-body',value:result.crit});
    }
    return {lines,critical};
  }
  return {parryMod,manoeuvre,initiative,calm,frenzy,adversaries,variable,effectiveRange,agBonus,minmax,num,mod,roll,die,clone,uid,bonus,test,locations,part,armour,location,hitLocation,parseDamage,
    presets,kinds,weapon,actor,sample,pin,fear,horde,hordeSize,hp,lose,morale,loyalty,grapple,release,nonLegion,
    beginTurn,spend,modes,has,reloadCost,reload,modeList,band,plan,soak,attack};
})();
globalThis.BCRules=BCRules;
if (typeof module!=='undefined'&&module.exports) module.exports=BCRules;
