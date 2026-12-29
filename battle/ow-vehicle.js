/* Only War • vehicle combat. Core pp. 210–220, 272–286, Living Errata p.3.
 * Vehicle state is independent from the infantry encounter. Importing a crew member copies stats. */
(function () {
'use strict';
const clone = o => JSON.parse(JSON.stringify(o));
const clamp = (n,lo,hi) => Math.max(lo, Math.min(hi, Math.trunc(Number(n)) || 0));
const die = d => 1 + Math.floor(Math.random()*d);
const plus = n => n>0 ? '+'+n : ''+n;
const sum = ns => ns.reduce((a,b)=>a+b,0);
const faceNames = {front:'正面',left:'左侧',right:'右侧',rear:'后方'};
const typeNames = {T:'履带',W:'轮式',L:'步行',S:'反重力'};
const mountNames = {turret:'炮塔 360°',hull:'车体 45°',fixed:'固定直线',sponson:'侧挂 180°',pintle:'枢轴 360°'};
const traits = {reinforced:'强化装甲',rugged:'坚固',enhanced:'强化机动',ponderous:'笨重',open:'敞顶',ramshackle:'粗制滥造',
 damageControl:'损管系统',volatile:'极易爆炸',superheavy:'超重型',bike:'摩托',amphibious:'两栖',command:'指挥车',smoke:'兽人摩托烟幕'};
const locations = {motive:'动力系统',hull:'车体',weapon:'武器',turret:'炮塔'};
const tables = {motive:26,hull:28,weapon:25,turret:27};
const modes = ['单发','半自动','全自动'];
const states = {ok:'可用',jam:'卡壳',disabled:'失效',destroyed:'摧毁'};
const vehicleStates = {fire:'起火',scorched:'火损',leak:'泄漏',stuck:'陷车',lost:'失控',fallen:'倒地',
 immobile:'动力摧毁',flipped:'翻覆',impaired:'动力受损',crippled:'动力瘫痪',strain:'超速须检定',wreck:'报废',exploded:'爆炸'};
const gunFlags = {lock:'锁死',blind:'瞄准器毁坏',cook:'殉爆风险',breach:'炮塔破口'};
const catalogue = {
 // Name, metres, rates, damage (d10), damage type, penetration, clip, reload (half actions), qualities
 battle:['战斗加农炮',750,[1,0,0],'3d10+10','X',8,12,6,'爆炸(10) 震荡(3) 可靠'],
 heavy:['重爆弹枪',150,[0,0,6],'1d10+8','X',5,60,2,'撕裂'],
 stubber:['重型伐木枪',100,[0,0,8],'1d10+4','I',3,80,4,''],
 storm:['风暴爆弹枪',90,[1,2,4],'1d10+5','X',4,60,2,'风暴 撕裂'],
 melta:['多管热熔炮',60,[1,0,0],'2d10+16','E',12,24,2,'爆炸(1) 热熔'],
 plasmaCannon:['等离子炮',120,[1,0,0],'2d10+10','E',8,32,10,'爆炸(1) 最大化 过热'],
 laser:['激光炮',300,[1,0,0],'5d10+10','E',10,30,4,'稳定(3)'],
 demolish:['毁灭者炮',50,[1,0,0],'4d10+20','X',10,2,2,'爆炸(10) 震荡(3)'],
 conquer:['征服者炮',900,[1,0,0],'3d10+5','X',16,6,4,'精准'],
 multi:['多管激光炮',150,[0,0,5],'2d10+10','E',2,100,4,'可靠'],
 auto:['自动炮',300,[1,3,0],'3d10+8','I',6,40,4,'可靠'],
 earth:['撼地炮',3500,[1,0,0],'4d10+10','X',8,1,2,'爆炸(20) 震荡(3) 间接射击(5)'],
 inferno:['炼狱炮',50,[1,0,0],'2d10+15','E',8,100,0,'火焰 喷射'],
 flamer:['重型喷火器',30,[1,0,0],'1d10+5','E',4,20,4,'火焰 喷射'],
 blade:['毒刃加农炮',750,[1,0,0],'3d10+15','X',10,12,6,'爆炸(12) 可靠'],
 dark:['暗矛',200,[1,0,0],'4d10+7','E',5,0,0,'光矛'],
 dakka:['哒哒枪',75,[0,3,5],'2d10+4','I',4,80,4,'不精准 不可靠'],
 big:['大突突枪',120,[0,0,10],'2d10+5','I',2,120,2,'不精准 不可靠'],
 rokkit:['火箭发射器',150,[1,0,0],'3d10+6','X',9,1,1,'不精准 不可靠'],
 kill:['杀戮炮',100,[1,0,0],'3d10+8','X',8,1,2,'爆炸(8) 震荡(3) 不精准 不可靠'],
 kannon:['大炮',200,[1,0,0],'3d10+6','X',6,1,2,'爆炸(4) 震荡(2) 不精准 不可靠'],
 exterm:['灭绝者自动炮',500,[1,6,0],'3d10+8','I',6,120,4,'可靠 双联'],
 plasma:['等离子湮灭炮',180,[1,3,0],'2d10+12','E',9,50,10,'爆炸(2) 最大化 过热'],
 hunter:['猎杀者导弹',350,[1,0,0],'3d10+6','X',6,1,0,'一次性'],
 custom:['自定义武器',100,[1,0,0],'1d10+4','I',0,10,2,'']
};
const russ = ['车长','驾驶员','炮手','装填手兼车体机枪手'];
const tankGuns = key => [[key,2,'turret'],['heavy',3,'hull']];
// Core p.215–220,362,370–371 and Shield of Humanity p.134–141.
// First crew member commands when present. A separate driver index controls movement.
const blueprints = {
 russ:['黎曼鲁斯战斗坦克','T',12,35,-10,55,30,[40,32,20],'reinforced rugged',russ,1,tankGuns('battle'),'核心 215'],
 chimera:['奇美拉装甲运输车','T',15,70,0,35,30,[30,22,16],'rugged amphibious',['车长兼炮手','驾驶员','车体机枪手'],1,
   [['multi',0,'turret'],['heavy',2,'hull']],'核心 217 · 载员 12'],
 sentinel:['侦察哨兵','L',10,45,10,20,20,[25,15,15],'open enhanced',['驾驶员'],0,[['multi',0,'sponson']],'核心 219'],
 vanq:['黎曼鲁斯征服者','T',12,35,-10,55,30,[40,32,20],'reinforced command',russ,1,tankGuns('conquer'),'核心 217'],
 demo:['黎曼鲁斯毁灭者','T',10,28,-15,60,30,[40,35,22],'reinforced ponderous',russ,1,tankGuns('demolish'),'核心 216'],
 basilisk:['石化蜥蜴自行火炮','T',12,35,-5,40,30,[30,18,16],'open',['车长兼主炮手','驾驶员','车体机枪手','装填手'],1,
   [['earth',0,'fixed'],['heavy',2,'hull']],'核心 218'],
 hellhound:['地狱犬火焰坦克','T',18,70,10,30,30,[30,28,18],'reinforced enhanced volatile',['车长兼主炮手','驾驶员','车体机枪手'],1,
   [['inferno',0,'turret'],['heavy',2,'hull']],'核心 218–219'],
 bane:['毒刃超重型坦克','T',8,25,-30,120,50,[45,38,30],'reinforced ponderous damageControl superheavy command',
  ['车长','驾驶员','主炮手','车体炮手','左侧炮手','右侧炮手','副炮手','装填手甲','装填手乙'],1,
  [['blade',2,'turret'],['auto',2,'turret','front',{clip:20,qualities:'可靠 同轴'}],['demolish',3,'hull'],
   ...['left','right'].flatMap((f,i)=>[['heavy',4+i,'sponson',f,{qualities:'撕裂 双联'}],['laser',4+i,'turret',f,{group:i+2}]]),
   ['heavy',6,'turret','front',{qualities:'撕裂 双联',group:4}]],'核心 220'],
 trukk:['兽人卡车','W',15,60,0,35,20,[24,22,20],'open rugged ramshackle',['驾驶员','机枪手'],0,[['big',1,'pintle']],'核心 371 · 载员 12'],
 bike:['兽人战斗摩托','W',18,75,10,15,10,[18,18,14],'open bike ramshackle smoke',['车手'],0,[['dakka',0,'fixed']],'核心 370'],
 buggy:['兽人战斗越野车','W',18,75,5,25,20,[22,20,18],'open ramshackle',['驾驶员','机枪手'],0,
   [['big',1,'pintle','front',{qualities:'不精准 不可靠 双联'}]],'核心 370 · 可改为履带'],
 wagon:['兽人战斗堡垒','T',12,45,-10,60,20,[36,28,24],'open rugged ramshackle',
  ['驾驶员','左炮手甲','左炮手乙','右炮手甲','右炮手乙','炮塔炮手','前炮手'],0,
  [...[1,2,3,4].map(i=>['big',i,'sponson',i<3?'left':'right']),['kill',5,'turret'],['kannon',6,'fixed']],'核心 371 · 装杀戮炮后载员 10'],
 raider:['黑暗灵族劫掠者','S',21,130,15,35,20,[24,24,20],'open enhanced',['领航员','炮手'],0,[['dark',1,'sponson']],'核心 362'],
 exterm:['黎曼鲁斯灭绝者','T',14,40,-10,55,30,[40,32,20],'reinforced rugged',russ,1,tankGuns('exterm'),'人类之盾 134'],
 exec:['黎曼鲁斯处决者','T',12,35,-10,55,30,[40,32,20],'reinforced volatile',russ,1,tankGuns('plasma'),'人类之盾 135'],
 salamander:['火蜥蜴侦察车','T',20,100,10,35,30,[30,18,16],'open enhanced amphibious',
  ['车长兼炮手','驾驶员','通讯兵','车体机枪手'],1,[['auto',0,'fixed','front',{clip:200}],['heavy',3,'hull']],'人类之盾 139'],
 tauros:['陶洛斯猎手','W',20,110,10,25,20,[18,15,15],'open enhanced rugged',['驾驶员','炮手'],0,
  [['laser',1,'turret','front',{qualities:'稳定(3) 双联'}],['hunter',0,'fixed'],['hunter',0,'fixed']],'人类之盾 141'],
 custom:['自定义载具','W',10,60,0,30,20,[20,15,12],'',['驾驶员','炮手'],0,[['custom',1,'turret']],'自定义']
};
function crewman(role='乘员') {
 return {role,name:'',bs:35,ws:35,ag:35,op:35,init:0,left:2,attacked:false,moved:false,stun:0,
  helper:'',gunner:false,extinguish:false,usedHelper:false};
}
function weapon(key,crew=0,mount='hull',face='front',extra={}) {
 const [name,range,rof,damage,type,pen,clip,reload,qualities]=catalogue[key];
 const w={name,range,rof:[...rof],damage,type,pen,clip,reload,qualities,crew,mount,face,group:1,
   status:'ok',cool:0,blur:0,loading:0,...extra};
 w.ammo=w.clip;
 return w;
}
function make(key,id=1) {
 const [name,type,speed,cruise,man,max,size,[front,side,rear],flags,crew,driver,guns,book]=blueprints[key];
 return {id,key,name,type,speed,cruise,man,max,si:max,size,ap:{front,left:side,right:side,rear},book,
  ...Object.fromEntries(flags.split(' ').filter(Boolean).map(k=>[k,true])),
  crew:crew.map(role=>crewman(role)),driver,leader:0,weapons:guns.map(g=>weapon(...g)),crit:0,
  last:0,moved:0,prev:0,nextPenalty:0,fireAge:0,fireTime:0,jinked:false,evade:0,floor:false,
  driverHit:0,tacticalOnly:0,shake:0,notes:''};
}
function check(base,mod,roll=die(100),shoot=false) {
 const target=base+clamp(mod,-60,60);
 return {target,roll,ok:(!shoot||roll<96)&&roll<=target,deg:1+Math.floor(Math.abs(target-roll)/10)};
}
const verdict = t=>`D100 ${t.roll} / ${t.target} · ${t.ok?'成功':'失败'} ${t.deg} 级`;
const nonfunctional = v=>v.wreck||v.exploded;
const halted = v=>nonfunctional(v)||v.immobile||v.speed<1||v.flipped||v.fallen||v.stuck;
const damageGrade = v=>v.crit?2:(!v.ramshackle&&v.max-v.si>Math.ceil(v.max/2))?1:0;
const grade = v=>nonfunctional(v)?'摧毁':v.max===v.si&&!v.crit?'完好':['轻损','重损','危损'][damageGrade(v)];
const speedTrait = v=>Number(!!v.enhanced)-Number(!!v.ponderous);
const speedPenalty = v=>!v.speed?0:v.moved>=2*v.speed?-20:v.moved>=v.speed?-10:0;
const crewPenalty = v=>(v.fire?-20:0)+(v.leak?-20:0);
const operates = v=>v.man+({W:v.wheelHit?0:10,T:-10,L:0,S:10})[v.type]-10*damageGrade(v)+crewPenalty(v)+(v.scorched?-10:0);
function canJink(v) {
 return !halted(v)&&!v.jinked&&!v.crew[v.driver].stun&&(v.type==='L'||v.moved>=v.speed);
}
function eligible(v,who,cost,attack=false,move=false) {
 const c=v.crew[who];
 if(nonfunctional(v))return '载具已被摧毁';
 if(!c||c.stun)return '乘员无法行动';
 if(c.left<cost)return '该乘员本轮剩余动作不足';
 if(attack&&c.attacked)return '该乘员本轮已攻击';
 if(move&&c.moved)return '该乘员本轮已移动';
 return '';
}
function spend(v,who,cost,attack=false,move=false) {
 const err=eligible(v,who,cost,attack,move);
 if(err)throw Error(err);
 const c=v.crew[who]; c.left-=cost;
 if(attack)c.attacked=true;
 if(move)c.moved=true;
}
const swapDigits = n=>(n%10)*10+Math.floor(n%100/10)||100;
function locate(v,face,n,group=0,random=die) {
 let loc=typeof n==='string'?n:n<=20?'motive':n<=60?'hull':n<=80?'weapon':'turret';
 let w=null;
 if(loc==='weapon'||loc==='turret'){
  let options=v.weapons.filter(g=>loc==='turret'?g.mount==='turret':g.mount!=='turret'&&g.face===face);
  if(loc==='turret'&&options.length){
   const nearest=options.find(g=>g.group===group)||options.find(g=>g.face===face)||options[0];
   options=options.filter(g=>g.group===nearest.group);
  }
  if(!options.length)loc='hull';
  else w=options.length===1?options[0]:options[random(options.length)-1];
 }
 const armorFace=loc==='turret'?(w.breach?'rear':'front'):face;
 return {loc,w,armorFace,ap:v.ap[armorFace],label:locations[loc]+(w?' · '+w.name:'')};
}
function loseControl(v,notes,random) {
 if(v.type==='L'){
  v.fallen=true;
  const harm=random(10);
  notes.push(`步行机倒地，投散布判朝向，受 ${harm} 点无视装甲伤害。乘员坚韧 +0，失败眩晕 1 轮，起身需全动作。`);
  apply(v,locate(v,'front','hull'),harm,0,false,notes,random,{ignore:true});
 }else if(v.type==='S'){
  v.stuck=true;
  notes.push('悬浮车坠毁，先标记停驶。按核心 p.280 依高度和速度裁定车体暴击、翻滚与碰撞。');
 }else{
  v.lost=true;
  const d=random(5); v.drift=v.speed+random(10);
  v.heading=d<3?'左转 45°':d===3?'直行':'右转 45°';
  notes.push(`失控！下轮强制${v.heading} ${v.drift} m。遇障碍按冲撞处理，乘员坚韧 +0，失败眩晕 1 轮。`);
 }
}


const bodyBlast='受影响的乘员躯干受 1d10+6 X、疲劳 +1，敏捷 +0 失败则个人着火。';
function critical(v,hit,amount,reason,notes,random=die) {
 const {loc,w,armorFace:f}=hit;
 const n=Math.min(amount,10),turret=loc==='turret';
 const effect=text=>notes.push({text:reason+' · '+hit.label+' '+amount+'　'+text,table:tables[loc],value:n});
 if(n===10&&loc!=='motive'){
  v.exploded=true; v.fire=false;
  effect('爆炸，无可回收物。车内 2d10+18 X，2d10 m 内 1d10+6 X。'+
    (v.open||v.bike?'敞顶可闪避跳车，成功改受 1d10+6。':'')+(turret?'炮塔乘员死亡，炮塔飞出 3d10 m。':'')+
    (v.volatile?'爆炸范围内敏捷 −10，失败着火。':''));
  return;
 }
 if(loc==='weapon'||turret){
  const guns=turret?v.weapons.filter(g=>g.mount==='turret'&&g.group===w.group):[w];
  switch(n){
   case 1: guns.forEach(g=>v.crew[g.crew].stun=1); effect((turret?'炮塔内所有人':'炮手')+'眩晕 1 轮。');break;
   case 2: if(w.status==='ok')w.status='jam'; effect('按卡壳处理。'); break;
   case 3: w.blur=Math.max(w.blur,random(5)); effect('该武器射击 −10，持续 '+w.blur+' 轮。'); break;
   case 4:
    if(w.mount!=='fixed'){ guns.forEach(g=>g.lock=true);effect('锁死，只能沿原方向直射。');break;}
    // Fixed armament uses result 5.
   case 5: guns.forEach(g=>{if(g.status!=='destroyed')g.status='disabled';if(turret)g.lock=true;});
    effect(turret?'炮塔断电，不能转动或开火。':'供弹或电源中断，武器失效。'); break;
   case 6: guns.forEach(g=>g.blind=true);effect('瞄准系统损毁，射击 −20。');break;
   case 7:
    if(turret){ guns.forEach(g=>g.breach=true);v.open=true;effect('炮塔改用后方装甲，成为敞顶。本次若为远程，每位塔内乘员有 20% 概率承受原伤害的 1/4（向上取整）。'); }
    else {w.cook=true;effect('该武器每次开火有 30% 概率殉爆。');}
    break;
   case 8:case 9:
    if(turret){guns.forEach(g=>{g.status='destroyed';g.lock=true;});v.fire=true;
     effect('炮塔武器损毁、锁死并起火。'+(n===9?'乘员敏捷 +0，失败着火。':''));}
    else {w.status='destroyed';effect('武器摧毁，炮手有 20% 概率承受原伤害的 1/4（向上取整）。'+(n===9?bodyBlast:''));}
  }
 }else if(loc==='motive'){
  if(v.type==='W')v.wheelHit=true;
  switch(n){
   case 1: effect('驾驶员立刻操控 +0，失败用散布决定朝向。驾驶员疲劳 +1。');break;
   case 2: v.tacticalOnly=2;effect('下次行动至多移动一个战术速度。');break;
   case 3:case 6:{
    v.baseSpeed??=v.speed;v.baseCruise??=v.cruise;
    let loss=random(10)+(n===6?random(10):0);
    if(v.type==='T')loss=Math.floor(loss/2);
    if(n===6){v.crippled=true;v.cruise=Math.ceil(v.cruise/2);}else v.impaired=true;
    v.speed=Math.max(0,v.speed-loss);
    if(!v.speed)v.immobile=true;
    effect(`战术速度 −${loss}，现为 ${v.speed} m。`+(n===6?'巡航速度减半。':'多次转向须操控 +0。'));
    if(!v.speed&&v.type==='S')loseControl(v,notes,random);
    break;
   }
   case 4: v.strain=true;effect('超过战术速度须操控 −10，失败 3 级或更多引擎熄火。');break;
   case 5: effect('若上次行动移动过或为悬浮车，失控、倾倒或坠毁。');
    if(v.moved||v.type==='S')loseControl(v,notes,random);break;
   case 7: v.driverHit=2;effect('驾驶员头部 1d10 I，疲劳 +1。下次移动须操控 −10，原已移动且失败则失控。');break;
   case 8:case 9:
    v.immobile=true;if(n===9)v.fire=true;
    effect('动力系统摧毁，无法移动。'+(n===9?'车辆起火。':''));
    if(v.type==='S')loseControl(v,notes,random);
    break;
   case 10: v.immobile=v.flipped=true;v.weapons.filter(g=>['turret','pintle'].includes(g.mount)).forEach(g=>g.status='destroyed');
    effect('前行半个战术速度后翻覆，顶部设备损毁，扶正维修前无法移动。按坠毁或倒地裁定。');break;
  }
 }else{
  switch(n){
   case 1:case 3: if(n===3)v.shake=2;effect('未固定乘员坚韧 +10，失败眩晕 '+(n===1?'1 轮。':'1d5 轮。下轮车内射击 −10。')); break;
   case 2:v.leak=true;effect('气体泄漏，车内检定 −20，任一乘员花全动作堵漏。');break;
   case 4:{const c=v.crew[random(v.crew.length)-1];effect((c.name||c.role)+' 躯干受 1d10+6 I，疲劳 +1。');break;}
   case 5: v.ap[f]=Math.max(0,v.ap[f]-random(10));effect(faceNames[f]+'装甲降至 '+v.ap[f]+'。');break;
   case 6:effect(bodyBlast);break;
   case 7:case 8:v.ap[f]=Math.ceil(v.ap[f]/2);v.open=true;if(n===8)v.fire=true;
    effect(faceNames[f]+'装甲减半至 '+v.ap[f]+'，车辆成为敞顶。本次若为远程，每位乘员有 20% 概率承受原伤害的 1/4（向上取整）。'+(n===8?'车辆起火。':''));break;
   case 9:v.wreck=true;v.weapons.forEach(g=>{if(random(10)<=5)g.status='destroyed';});
    effect('载具报废，每件武器 50% 摧毁（已掷）。乘员 1d10+6 X，坚韧 −10，失败眩晕 1d10 轮。悬浮车坠毁。');break;
  }
 }
}
function apply(v,hit,raw,pen,fury,notes,random=die,opts={}) {
 const soak=opts.ignore?0:Math.max(0,hit.ap-pen);
 const net=Math.max(0,raw-soak);
 const over=Math.max(0,net-v.si),inc=v.reinforced?Math.ceil(over/2):over;
 const loss=Math.min(v.si,net);
 v.si-=loss;v.crit+=inc;
 notes.push(`${opts.prefix||''}${hit.label}　${raw} − ${soak}（${opts.ignore?'无视装甲':faceNames[hit.armorFace]+' AP '+hit.ap+'，穿透 '+pen}）→ ${net?'结构 −'+loss:'未击穿'}${inc?'，暴击 +'+inc+(v.reinforced?'（强化装甲）':''):''}`);
 if(!net)return 0;
 if(fury){
  const sides=v.ramshackle?10:5;
  let roll=random(sides);
  if(v.damageControl&&opts.reroll&&roll>=opts.reroll){notes.push('损管重掷正义之怒，原值 '+roll);roll=random(sides);}
  critical(v,hit,roll,'正义之怒（不累计）',notes,random);
 }
 if(inc&&!nonfunctional(v))critical(v,hit,v.crit,'累计暴击',notes,random);
 return net;
}
function parseDamage(text){
 const m=/^\s*(\d{1,2})?d10(?:([+-])(\d{1,3}))?\s*$/i.exec(text.replace(/\s/g,''));
 if(!m||Number(m[1]||1)<1)throw Error('伤害格式如 3d10+8');
 return [Number(m[1]||1),Number((m[2]||'')+(m[3]||0))];
}
function damage(w,dos,swap,random=die,bonus=0) {
 const [count,add]=parseDamage(w.damage);
 const q=w.qualities;
 const min=Number(/(?:稳定|可靠伤害|proven)\s*[(（](\d+)/i.exec(q)?.[1])||1;
 const dice=Array.from({length:count+bonus+Number(/撕裂|tearing/i.test(q))},()=>random(10));
 const natural=dice.slice().sort((a,b)=>b-a).slice(0,count+bonus);
 const kept=natural.map(i=>Math.max(i,min));
 const replaced=swap&&dos>Math.min(...kept);
 if(replaced)kept[kept.indexOf(Math.min(...kept))]=dos;
 const raw=Math.max(0,sum(kept)+add);
 return {raw,replaced,nine:dice.includes(9),fury:natural.includes(10),dice:`[${dice.join(', ')}]${dice.join()!==kept.join()?'→['+kept.join(', ')+']':''}${add?plus(add):''}`};
}
function rangeMod(m,r) {
 return m<=(r<6?r/2-1:2)?30:m<r/2?10:m>3*r?-30:m>2*r?-10:0;
}
function coaxial(a,w) {
 return w.mount==='turret'&&!/同轴|co.axial/i.test(w.qualities)&&a.weapons.find(other=>
   other.mount===w.mount&&other.group===w.group&&/同轴|co.axial/i.test(other.qualities));
}
function shotInfo(a,w,b,p){
 const q=w.qualities, twin=/双联|twin.linked/i.test(q);
 const storm=/风暴|storm/i.test(q), maximal=p.maximal&&/最大化|maximal/i.test(q);
 const range=w.range+(maximal?10:0);
 const coax=p.coax&&coaxial(a,w);
 const spray=/喷射|spray/i.test(q);
 const aim=spray||/不精准|inaccurate/i.test(q)?0:p.aim;
 const mods={
  射击方式:[10,0,-10][p.mode],距离:rangeMod(p.distance,range),体型:b.size,
  瞄准:aim,精准:aim&&/精准|accurate/i.test(q)?10:0,双联:twin?20:0,上次移动:a.prev,
  本车机动:a.evade,目标机动:b.evade,乘员:crewPenalty(a),瞄准系统:w.blind?-20:0,
  视野:w.blur?-10:0,震荡:a.shake===1?-10:0,烟幕:b.smoke?-10:0,其他:p.mod
 };
 const mod=clamp(sum(Object.values(mods)),-60,60);
 const driver=a.crew[a.driver],helper=p.helper&&driver.gunner;
 const shooter=helper?a.driver:p.who;
 const cost=coax||aim===10||helper?2:1;
 const ammo=(twin?2:1)*(storm?2:1)*(maximal?3:1);
 const rounds=Math.min(w.rof[p.mode],w.clip?Math.floor(w.ammo/ammo):999);
 const err=(helper?(nonfunctional(a)||driver.stun||driver.usedHelper||!driver.moved?'驾驶员须先驾驶，且战友本轮有全动作':
   aim===10?'战友射击占用全动作':''):eligible(a,p.who,cost,true))||(!b||nonfunctional(b)?'请选择可攻击的目标':
  w.status!=='ok'?states[w.status]+'，请先处理故障':w.cool?'武器正在冷却':
  w.loading?'装填尚未完成':spray&&p.distance>range?'超过喷射距离':p.distance>4*range?'超过四倍射程':
  coax&&aim===10?'同轴联射已占用全动作':coax&&(coax.status!=='ok'||coax.loading||coax.cool||coax.clip&&!coax.ammo||p.distance>4*coax.range)?'同轴武器无法射击':
  !w.rof[p.mode]?'武器不支持此方式':!rounds?'弹药不足，请装填或切换武器':'');
 return {mods,mod,cost,twin,storm,coax,maximal,range,ammo,rounds,err,helper,shooter,spray,target:a.crew[shooter].bs+mod};
}
function diceInputs(text,max){
 if(!text?.trim())return [];
 const values=text.trim().split(/[\s，,、]+/).map(Number);
 if(values.some(n=>!Number.isInteger(n)||n<1||n>max))throw Error('请输入 1 至 '+max+' 之间的整数，用空格分隔。');
 return values;
}
function fire(a,w,b,p,notes,random=die){
 const info=shotInfo(a,w,b,p);
 if(info.err)throw Error(info.err);
 const rolls=diceInputs(p.damageDice,10),locations=diceInputs(p.extraLocations,100);
 let guided=false;
 if(info.coax){
  const aux=info.coax;
  notes.push('同轴联射 · 先结算 '+aux.name);
  guided=fire(a,aux,b,{...p,coax:false,mode:aux.rof.findIndex(Boolean),aim:0,roll:p.coaxRoll,damageDice:'',extraLocations:''},notes,random);
  if(nonfunctional(b)||nonfunctional(a)){if(!info.helper)a.crew[p.who].left=0;return;}
  if(!info.helper){a.crew[p.who].attacked=false;a.crew[p.who].left=2;}
  notes.push(guided?'引导命中，主武器射击 +20。':'引导未命中，正常结算主武器。');
 }
 const q=w.qualities;
 if(info.helper){a.crew[a.driver].usedHelper=true;notes.push('炮手 · 战友 '+(a.crew[a.driver].helper||'')+' 消耗全动作，使用驾驶员射击值。');}
 else spend(a,p.who,info.cost,true);
 if(w.cook&&random(100)<=30){
  w.status='destroyed';w.ammo=0;
  const harm=Math.ceil(damage(w,0,false,random).raw/2);
  notes.push('殉爆，武器和余弹摧毁。炮手受 '+harm+' 点，车体按命中结算。');
  apply(a,locate(a,w.face,'hull'),harm,w.pen,false,notes,random);return;
 }
 const shot=info.spray?{ok:true,deg:0,roll:0}:check(a.crew[info.shooter].bs,sum(Object.values(info.mods))+(guided?20:0),p.roll||random(100),true);
 if(w.clip)w.ammo-=info.rounds*info.ammo;
 if(a.key==='hellhound'&&w.name==='炼狱炮'&&!w.ammo){a.volatile=false;notes.push('炼狱炮燃料耗尽，移除极易爆炸特性。');}
 if(info.maximal||/充能|recharge/i.test(q))w.cool=2;
 notes.push(`${w.name} / ${modes[p.mode]} · ${info.spray?'喷射，按车体受击':verdict(shot)} · ${w.clip?'消耗 '+info.rounds*info.ammo+' 发，余 '+w.ammo:'无限供弹'}`);
 const jam=/不可靠|unreliable|过热|overheat/i.test(q)?91:/可靠|reliable/i.test(q)?100:p.mode?94:96;
 if(shot.roll>=jam){
  if(/过热|overheat/i.test(q)){w.cool=2;notes.push('过热，下一轮无法使用。按武器规则处理操作者伤害。');}
  else {w.status='jam';notes.push('武器卡壳，需全动作射击检定排除。');}
  return;
 }
 if(!shot.ok){if(/爆炸|blast/i.test(q))notes.push(`爆炸偏移 · 方向 D10 ${random(10)}，距离 D5 ${random(5)} m，按散布图判落点。`);return;}
 let count=Math.min(info.rounds,[1,1+Math.floor((shot.deg-1)/2),shot.deg][p.mode]);
 if(info.storm)count=p.mode?Math.min(count*2,info.rounds):count*2;
 if(info.twin&&shot.deg>=2)count++;
 if(p.jink&&canJink(b)){
  const test=check(b.crew[b.driver].op,operates(b)-b.size+p.jinkMod,p.jinkRoll||random(100));
  b.jinked=true;
  const avoided=test.ok?Math.min(count,test.deg*(info.storm?2:1)):0;
  notes.push(`急转躲避 ${verdict(test)}，抵消 ${avoided} / ${count} 击。`);
  if(test.ok)count-=avoided;
  else if(test.deg>=5)loseControl(b,notes,random);
 }
 if(!count){notes.push('全部避开。');return;}
 const pen=(w.pen+(info.maximal?2:0))*(/光矛|lance/i.test(q)?1+shot.deg:1)*(/热熔|melta/i.test(q)&&p.distance<info.range/2?2:1);
 let swap=p.swap;
 if(info.maximal)notes.push('最大化 · 伤害增加 1d10，穿透 +2，爆炸半径 +2，下一轮充能。');
 if(b.open&&/爆炸|blast|喷射|spray/i.test(q))notes.push('敞顶目标的乘客如在攻击范围内，也会被击中。');
 // Living Errata v1.0 p.3: only the first hit reverses the BS test. Roll 8–24 afresh for each following hit.
 for(let i=0;i<count&&!nonfunctional(b);i++){
  const roll=info.spray?'hull':i?(locations.shift()||random(100)):swapDigits(shot.roll);
  const hit=locate(b,p.face,roll,p.group,random);
  const dmg=damage(w,shot.deg,swap,d=>rolls.shift()||random(d),info.maximal?1:0);
  if(dmg.replaced)swap=false;
  const prefix=`第 ${i+1} 击　${info.spray?'喷射':(i?'另掷 ':'反转 ')+roll} · ${dmg.dice}　`;
  if(info.spray&&dmg.nine&&(!/可靠|reliable/i.test(q)||/不可靠|unreliable/i.test(q))){
   w.status='jam';notes.push('喷射武器伤害骰出现 9，武器卡壳。');
  }
  apply(b,hit,dmg.raw,pen,p.fury&&dmg.fury,notes,random,{prefix,reroll:p.reroll});
 }
 notes.push(`${b.name} · 结构 ${b.si}/${b.max}　累计暴击 ${b.crit}　${grade(b)}`);
 return true;
}


const manoeuvres={half:'战术机动 · 半',full:'战术机动 · 全',evasive:'闪避机动 · 全',floor:'全速前进 · 全',ram:'冲撞 · 全',raid:'掠袭 · 全',chase:'高速追逐 · 对抗',test:'仅检定操控'};
function pursuit(a,b,p,notes,random){
 const left=a.crew[a.driver],right=b.crew[b.driver];
 const bonus=Math.trunc((a.cruise-b.cruise)/10)*10;
 const t=check(left.op,operates(a)+p.mod+Math.max(0,bonus),p.roll||random(100));
 const u=check(right.op,operates(b)+p.otherMod+Math.max(0,-bonus),p.otherRoll||random(100));
 notes.push('追击方 '+a.name+' · '+verdict(t),'逃离方 '+b.name+' · '+verdict(u));
 for(const [v,roll] of [[a,t.roll],[b,u.roll]]){
  if(roll>=p.danger){
   notes.push(v.name+' 落入高速险区。');
   critical(v,locate(v,'front','hull'),10,'追逐事故',notes,random);
  }
 }
 if(nonfunctional(a)||nonfunctional(b))return;
 const lead=t.ok&&u.ok?(t.deg-u.deg||Math.floor(left.ag/10)-Math.floor(right.ag/10)||u.roll-t.roll):Number(t.ok)-Number(u.ok);
 if(!lead){notes.push('双方僵持，距离不变。');return;}
 const finalTest=p.distance===0||p.distance>=300;
 if(lead>0&&finalTest){notes.push('终局对抗胜出，追击方迫使对方停车。');return;}
 const before=p.distance;
 p.distance=Math.max(0,p.distance+(lead>0?-10*t.deg:10*u.deg));
 const next=finalTest&&p.distance>=300?'逃离方脱离追击。':p.distance===0||p.distance>=300?'再做一次终局对抗。':'下轮继续对抗。';
 notes.push(`${lead>0?'追击方':'逃离方'}胜出，距离 ${before} → ${p.distance} m。${next}`);
}
function moveInfo(v,p,b) {
 const action=p.move,enh=speedTrait(v),half=action==='half',ram=action==='ram',floor=action==='floor',test=action==='test';
 const raid=action==='raid',chase=action==='chase';
 const max=v.speed*(raid||action==='evasive'||v.tacticalOnly===1?1:half?1+enh:2+enh);
 const cost=test?0:half?1:2;
 const terrain=v.superheavy||v.type==='S'?0:p.terrain;
 const ground=terrain?terrain+(v.type==='T'?10:v.type==='W'?-20:0):0;
 const wheel=v.type==='W'&&v.wheelHit;
 const mod=operates(v)+ground+(floor?(enh>0?10:-10):0)+p.mod;
 const need=!!(test||terrain||wheel||floor||ram||action==='evasive'||p.force);
 const distance=test?0:action==='evasive'||floor?max:clamp(p.meters||max,ram?v.speed:1,max);
 const err=test?'':chase?(!b||halted(v)||halted(b)?'须有两辆可行驶的载具':''):
  eligible(v,v.driver,cost,ram||raid,true)||(halted(v)?'先解除停驶状态':v.lost?'须先结算失控':
   raid&&(!v.open||v.type==='L'||v.crew.length>2)?'仅限至多两人的敞顶载具，步行机除外':
   half&&enh<0?'笨重载具只能全动作移动':
   floor&&(v.type==='L'||enh<0||v.tacticalOnly===1)?'当前载具不可全速前进':
   ram&&(v.bike||v.type==='L')?'摩托或步行机不可冲撞':
   ram&&(!b||nonfunctional(b))?'请先选择可冲撞目标':'');
 return {err,mod,need,distance,max,cost,ram,floor,terrain,test,ground,raid,chase};
}
function manoeuvre(v,p,b,notes,random=die){
 const info=moveInfo(v,p,b);
 if(info.err)throw Error(info.err);
 if(info.chase)return pursuit(v,b,p,notes,random);
 if(!info.test)spend(v,v.driver,info.cost,info.ram||info.raid,true);
 if(info.raid){
  const t=check(v.crew[v.driver].ws,-10+crewPenalty(v)+p.mod,p.roll||random(100));
  v.moved=info.distance+(t.ok&&p.retreat?v.speed:0);
  notes.push('掠袭 · 近战 '+verdict(t)+(t.ok?'，驾驶员近战武器命中一次，另行结算伤害。':'。')+'行程 '+v.moved+' m。');
  if(!t.ok&&t.deg>=3)loseControl(v,notes,random);
  return;
 }
 const skill=v.crew[v.driver].op;
 let meters=info.distance;
 if(!info.test&&(v.driverHit===1||v.strain&&meters>v.speed)){
  const gate=check(skill,operates(v)+info.ground+p.mod-10,random(100));
  notes.push('受损检定 '+verdict(gate));
  if(!gate.ok){
   if(v.driverHit===1||gate.deg>=3){
    if((v.driverHit===1&&v.last)||v.type==='S')loseControl(v,notes,random);
    notes.push('本轮无法移动。');return;
   }
   meters=v.speed;notes.push('本轮限制为战术速度。');
  }
 }
 const test=info.need?check(skill,info.mod,p.roll||random(100)):null;
 if(test)notes.push('操控 '+verdict(test));
 if(info.test)return;
 if(info.floor){
  if(test.ok&&meters===info.max)meters+=test.deg*5;
  v.evade=-20;
 }else if(p.move==='evasive'&&test.ok)v.evade=-10*test.deg;
 if(test&&!test.ok){
  if(info.terrain===-15&&test.deg>=4){v.stuck=true;meters=0;notes.push('地形受阻，陷车。');}
  if(test.deg>=5&&(info.floor||p.move==='evasive')||info.ram&&v.type==='S')loseControl(v,notes,random);
  if(p.move==='half'||p.move==='full')notes.push('普通机动检定失败，按现场障碍修正实际行程。');
 }
 v.moved=meters;
 notes.push(`${manoeuvres[p.move]}　${meters} m${v.evade?' · 本轮进出射击 '+v.evade:''}。下次行动时车内射击 ${plus(speedPenalty(v))}。`);
 if(info.ram&&test.ok&&meters>=v.speed){
  const bonus=meters>=2*v.speed?Math.floor((meters-v.speed)/10):0;
  const raw=v.ap.front+sum(Array.from({length:1+bonus},()=>random(10)));
  const back=(b.ap[p.face]+random(5))*(v.ramshackle?2:1);
  const harm=apply(b,locate(b,p.face,'hull'),raw,0,false,notes,random,{prefix:'冲撞目标 · '});
  apply(v,locate(v,'front','hull'),back,0,false,notes,random,{prefix:'本车反冲 · '});
  notes.push(`目标被推移 ${harm} m。双方按车体受击，其他碰撞情况可撤销后手动判定。`);
 }
}
function begin(v){
 v.last=v.moved;v.prev=speedPenalty(v);v.moved=0;
 v.evade=0;v.jinked=false;
 ['driverHit','tacticalOnly','shake'].forEach(k=>{if(v[k]>0)v[k]--;});
 v.crew.forEach(c=>{c.left=2;c.attacked=c.moved=c.usedHelper=false;if(c.stun)c.stun--;});
 v.weapons.forEach(w=>{if(w.blur)w.blur--;if(w.cool)w.cool--;});
}
function endRound(v,notes,random=die) {
 if(!v.fire||nonfunctional(v))return;
 const roll=random(10),limit=11-(v.volatile?2:1)*(v.fireAge+1);
 notes.push(`${v.name} · 起火第 ${v.fireAge+1} 轮，D10 ${roll}（${Math.max(1,limit)}+ 引爆）。`);
 v.fireAge++;v.fireTime++;
 if(roll>=limit){
  v.crit+=v.reinforced?4:8;
  critical(v,locate(v,'front','hull'),v.crit,'火灾 · 车体暴击',notes,random);
 }
}
function act(v,p,notes,random=die) {
 const c=v.crew[p.who],w=v.weapons[p.gun];
 switch(p.action){
  case 'order':{
   const driver=v.crew[v.driver];
   if(!v.fire||driver.stun||driver.usedHelper||!driver.extinguish)throw Error('须在车组内启用驾驶员战友的灭火进阶，并保留战友全动作。');
   driver.usedHelper=true;v.fire=false;v.scorched=true;v.fireAge=0;
   notes.push((driver.helper||'驾驶员战友')+' · 消耗全动作扑灭车内火焰，留下火损。');break;
  }
  case 'fight':{
   if(!v.fire)throw Error('载具未起火');
   spend(v,p.who,v.damageControl?0:2);
   const t=check(c.ag,crewPenalty(v)+p.mod,p.roll||random(100));
   if(t.ok){v.fire=false;v.scorched=true;v.fireAge=0;}
   notes.push('灭火 '+verdict(t)+(t.ok?'，留下火损。':'，火势未受控。'));break;
  }
  case 'seal': if(!v.leak)throw Error('没有泄漏');spend(v,p.who,2);v.leak=false;notes.push('已封堵泄漏。');break;
  case 'reload':{
   if(!w||!w.clip||!w.reload||w.ammo===w.clip||w.status!=='ok')throw Error('请选择可重新装填的武器');
   const left=w.loading||w.reload*(/双联|twin.linked/i.test(w.qualities)?2:1);
   const cost=Math.min(c.left,left);
   if(!cost)throw Error('没有剩余动作');
   spend(v,p.who,cost);
   w.loading=left-cost;
   if(!w.loading)w.ammo=w.clip;
   notes.push(w.name+' · '+(w.loading?'还需 '+w.loading+' 个半动作':'已装满'));break;
  }
  case 'clear':{
   if(w?.status!=='jam')throw Error('该武器未卡壳');
   spend(v,p.who,2);
   const t=check(c.bs,crewPenalty(v)+p.mod,p.roll||random(100));
   if(t.ok){w.status='ok';w.ammo=0;w.loading=0;}
   notes.push(w.name+' · 排除卡壳 '+verdict(t)+(t.ok?'，余弹丢失，须装填。':'')); break;
  }
  case 'stand':if(v.type!=='L'||!v.fallen||v.immobile)throw Error('本车无法起身');
   spend(v,v.driver,2,false,true);v.fallen=false;notes.push('驾驶员将步行机扶正。');break;
  case 'drift': if(!v.lost)throw Error('未失控');
   v.lost=false;v.moved=v.drift||v.speed+random(10);v.crew[v.driver].moved=true;
   notes.push(`强制${v.heading||'直行'} ${v.moved} m。如碰撞，按冲撞全额结算。`);break;
  default: spend(v,p.who,p.action==='full'?2:1,false,p.action==='seat');
   notes.push(({seat:'更换座位（半），请在车组设置中更新分工',half:'半动作',full:'全动作'})[p.action]+(p.desc?' · '+p.desc:''));
 }
}
function repairPlan(v,p) {
 const w=v.weapons[p.gun],heavy=damageGrade(v)===1;
 const trained=p.tech||p.armour,both=p.tech&&p.armour,any=trained||p.trade;
 const light=w&&['sponson','pintle'].includes(w.mount),turret=w?.mount==='turret';
 const points=Math.min(v.max-v.si,heavy?5:Infinity);
 const plans={
  si:['结构 +'+points,heavy?(trained?0:p.trade?-20:-40):any?10:0,points*(heavy?4:1),!v.crit&&points>0],
  crit:['暴击 −1',both?10:0,24,trained&&v.crit>0],
  ap:['装甲 +'+p.points,p.armour?0:-20,4*Math.ceil(p.points/5),true],
  scorched:['清除火损',20,Math.max(1,Math.ceil(v.fireTime/6)),v.scorched],
  impaired:['动力受损',any?10:0,4,v.impaired],
  crippled:['动力瘫痪',trained?-20:-30,16,v.crippled&&p.trade],
  immobile:['重建动力',both?-20:-40,48,v.immobile&&trained&&!v.flipped],
  lock:['解除锁死',(turret?-20:0)+(trained?10:0),turret?48:16,w?.lock&&p.trade],
  blind:['重装瞄准器',-30,v.superheavy?336:168,w?.blind&&trained&&p.lore],
  disabled:['修复失效武器',(light?10:-20)+(trained?10:0),light?4:8,w?.status==='disabled'],
  destroyed:['更换损毁武器',(light?0:-20)+(trained?10:0),light?8:16,w?.status==='destroyed']
 };
 const [label,diff,hours,possible]=plans[p.job];
 const motive=['impaired','crippled','immobile'].includes(p.job)||p.job==='crit'&&p.motor;
 const time=hours*(motive?(v.type==='T'?2:v.type==='W'?0.5:1):1)*(v.ramshackle?.5:1)*(1+p.pace/60);
 const mod=diff+p.site+p.mod+p.pace+(v.ramshackle?20:0)+(v.rugged?20:0);
 return {label,mod,time,possible:!!possible&&!nonfunctional(v)&&!v.fire};
}
function repair(v,p,notes,random=die) {
 const {possible,mod,label,time}=repairPlan(v,p);
 if(!possible)throw Error('请核对损伤、技能要求与当前车况');
 const t=check(p.skill,mod,p.roll||random(100)),w=v.weapons[p.gun];
 const adjustment=[[4,10],[8,20],[16,30],[48,60],[168,240],[336,720],[672,1440],[1488,5760],[Infinity,17280]].find(a=>a[0]>=time)[1];
 const total=Math.max(1,Math.round(time*60+(t.ok?-1:1)*(t.deg-1)*adjustment));
 notes.push(`维修 · ${label}　${verdict(t)}，耗时 ${Math.floor(total/60)} 小时 ${total%60} 分钟。`);
 if(!t.ok){
  if(p.job==='disabled'&&t.deg>=2){w.status='destroyed';notes.push('武器已无法修复，须更换。');}
  if(p.job==='crippled'&&t.deg>=3){v.immobile=true;notes.push('动力系统摧毁。');}
  if(p.job==='blind')notes.push('需冥想 '+t.deg+' 天。');
  return;
 }
 switch(p.job){
  case 'si':v.si=Math.min(v.max,damageGrade(v)===1?v.si+5:v.max);break;
  case 'crit':v.crit--;break;
  case 'ap':v.ap[p.face]+=p.points;break;
  case 'scorched':v.scorched=false;v.fireTime=0;break;
  case 'impaired':case 'crippled':case 'immobile':
   v[p.job]=false;
   if(!v.impaired&&!v.crippled&&!v.immobile){
    v.speed=v.baseSpeed??v.speed;v.cruise=v.baseCruise??v.cruise;v.wheelHit=false;
    delete v.baseSpeed;delete v.baseCruise;
   }
   break;
  case 'lock':case 'blind':w[p.job]=false;break;
  default:w.status='ok';w.cook=false;
 }
}


// Desk, independent of the personal encounter.
const tabs={attack:'车载射击',move:'驾驶机动',crew:'乘员行动',hit:'手动受击',repair:'维修'};
const editorTabs={body:'车辆属性',crew:'车组',weapons:'车载武器',state:'战损与状态'};
const jobs={si:'恢复结构',crit:'移除暴击',ap:'修补装甲',scorched:'清除火损',impaired:'动力受损',crippled:'动力瘫痪',
 immobile:'重建动力',lock:'锁死',blind:'瞄准器',disabled:'失效武器',destroyed:'更换武器'};
const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const entries=(obj,fn)=>Object.entries(obj).map(([k,v],i)=>fn(k,v,i)).join('');
const names=obj=>Object.fromEntries(Object.entries(obj).map(([k,v])=>[k,v[0]]));
const list=(a,fn)=>Object.fromEntries(a.map((v,i)=>[i,fn(v,i)]));
const join=(flags,v)=>Object.keys(flags).filter(k=>v[k]).map(k=>flags[k]).join(' · ');
const btt=(task,text,cls='',attrs='')=>`<button type="button" class="${cls}" data-ov="${task}" ${attrs}>${text}</button>`;
const dd=(key,text,value,vals,cls='')=>`<label class="${cls}"><span>${text}</span><select data-v="${key}">${entries(vals,(k,v)=>`<option value="${escape(k)}" ${String(value)===k?'selected':''}>${escape(v)}</option>`)}</select></label>`;
const field=(key,text,value,min=0,max=9999,cls='',placeholder='')=>`<label class="${cls}"><span>${text}</span><input data-v="${key}" value="${escape(value)}" placeholder="${escape(placeholder)}" ${min===null?'maxlength="160"':`type="number" min="${min}" max="${max}"`}></label>`;
const toggle=(key,text,value,disabled=false)=>`<label class="owv-check"><input data-v="${key}" type="checkbox" ${value?'checked':''} ${disabled?'disabled':''}>${text}</label>`;
const route=(table,n=0)=>`../tables/index.html?system=onlywar&amp;id=vehicle-${table}${n?'&amp;value='+n:''}`;
const link=(table,text,n=0)=>`<a href="${route(table,n)}" target="_blank" rel="noopener">${text} ↗</a>`;
const crewLabel=c=>c.role+(c.name?' · '+c.name:'');
const remaining=c=>c.stun?'眩晕 '+c.stun+' 轮':['已行动','余半动作','余全动作'][c.left];
const gunName=w=>w.name+' · '+(w.mount==='turret'?w.group+' 号炮塔':faceNames[w.face]+mountNames[w.mount].split(' ')[0]);
const gunStatus=w=>[w.status==='ok'?w.cool?'冷却':w.loading?'装填中':null:states[w.status],join(gunFlags,w)].filter(Boolean).join(' · ');
const gunData=w=>`${w.range} m　${w.rof.map((r,i)=>r?(i?r:'S'):'–').join('/')}　${w.damage} ${w.type}　穿透 ${w.pen}　${w.clip?'余弹 '+w.ammo+'/'+w.clip:'无限供弹'}`;
const defaults=()=>({tab:'attack',gun:0,who:0,target:0,face:'front',mode:0,aim:0,distance:100,group:0,fury:true,swap:true,jink:false,jinkMod:0,jinkRoll:0,reroll:0,roll:0,mod:0,force:false,
 maximal:false,coax:false,coaxRoll:0,damageDice:'',extraLocations:'',helper:false,mechanic:'',
 otherRoll:0,otherMod:0,danger:99,retreat:false,
 move:'half',meters:0,terrain:0,action:'reload',desc:'',location:'hull',hitRoll:0,raw:20,pen:0,manualFury:false,ignore:false,
 job:'si',points:5,site:0,pace:0,skill:40,tech:true,armour:false,trade:false,lore:false,motor:false});
const initial=()=>({round:1,turn:1,focus:1,next:3,vehicles:[make('russ',1),make('trukk',2)],logs:[]});
const storageKey='40ktrpg.ow.vehicles.v1';
let root,actors=[],data,choice=defaults(),history=[],editor=null,dialog=null,notice='',unavailable=false;
const active=()=>data.vehicles.find(v=>v.id===data.focus);
const opposing=()=>data.vehicles.find(v=>v.id===choice.target);
function sync(reset=false){
 const a=active();
 if(!a)return;
 const p=choice;
 if(!opposing()||a.id===p.target)p.target=(data.vehicles.find(v=>v!==a&&!nonfunctional(v))||data.vehicles.find(v=>v!==a))?.id||0;
 if(!a.weapons[p.gun]||reset)p.gun=0;
 const w=a.weapons[p.gun];
 if(w&&(reset||!w.rof[p.mode]))p.mode=w.rof.findIndex(r=>r>0);
 if(reset||!a.crew[p.who])p.who=w?.crew??a.driver;
}
function save(){
 try{localStorage.setItem(storageKey,JSON.stringify(data));unavailable=false;}catch{unavailable=true;}
}
function commit(title,fn,reset=false) {
 const old=clone(data),before=clone(choice),notes=[];
 try{
  fn(notes);
  if(!notes.length)notes.push('已更新。');
  data.logs.unshift({title,notes,round:old.round});
  data.logs.length=Math.min(data.logs.length,40);
  history.unshift({old,before});history.length=Math.min(history.length,16);
  if(reset)choice=defaults();
  choice.roll=choice.jinkRoll=choice.hitRoll=0;
  choice.damageDice=choice.extraLocations='';choice.coaxRoll=choice.otherRoll=0;
  sync(reset);save();notice='';render();
 }catch(error){
  data=old;choice=before;notice=error.message;render();
 }
}
function advance(notes){
 const all=data.vehicles;
 const i=all.findIndex(v=>v.id===data.turn);
 let next;
 for(let j=1;j<=all.length;j++){
  const n=(i+j)%all.length;
  if(n===0){all.forEach(v=>endRound(v,notes));data.round++;}
  if(!nonfunctional(all[n])){next=all[n];break;}
 }
 if(!next){notes.push('所有车辆均已退出战斗。');return;}
 data.turn=data.focus=next.id;
 if(data.round>1)begin(next);
 notes.push(`第 ${data.round} 轮 · ${next.name} 行动。`);
}
function initiative(notes){
 for(const v of data.vehicles){
  v.crew.forEach(c=>c.init=Math.floor(c.ag/10)+die(10));
  notes.push(`${v.name} · ${crewLabel(v.crew[v.leader])} ${v.crew[v.leader].init}`);
 }
 data.vehicles.sort((a,b)=>b.crew[b.leader].init-a.crew[a.leader].init||b.crew[b.leader].ag-a.crew[a.leader].ag);
 data.turn=data.focus=(data.vehicles.find(v=>!nonfunctional(v))||data.vehicles[0]).id;
}
function rail(){
 return `<aside class="owv-rail" aria-label="载具先攻">
 <div class="owv-between"><strong>先攻序列</strong><small>第 ${data.round} 轮</small></div>
 <div class="owv-order">${data.vehicles.map(v=>`<button type="button" class="owv-unit" data-ov="focus/${v.id}" aria-pressed="${v.id===data.focus}">
 <span>${v.crew[v.leader].init||'–'}</span><span><b>${escape(v.name)}</b><small>${v.id===data.turn?'行动中 · ':''}SI ${v.si}/${v.max}${v.id===data.turn&&grade(v)==='完好'?'':' · '+grade(v)}${v.fire?' · 火':''}</small>
 <i style="--bar:${Math.floor(v.si*100/v.max)}%"></i></span></button>`).join('')}</div>
 <div class="owv-tools">${btt('add','＋ 添加载具')}${btt('init','掷先攻','',data.vehicles.length?'':'disabled')}</div>
 ${active()?`<div class="owv-tools">${btt('up','↑ 上移')}${btt('down','↓ 下移')}${btt('remove','移除')}</div>`:''}
 </aside>`;
}
// Original silhouettes for identifying the four drive types.
function emblem(type) {
 const shapes={
  T:'M3 23h59v12H3z M7 12h41l11 9H4z M15 10l4-7h19l6 7z M39 5h32v3H39z M10 35h46v3H10z',
  W:'M3 18h14l5-11h22l7 10h14l5 9H2z M5 11h10v5H5z M18 32a6 6 0 1 0 0 .1 M36 32a6 6 0 1 0 0 .1 M54 32a6 6 0 1 0 0 .1',
  L:'M19 2h26l4 11-12 4H19z M47 6h22v3H47z M21 18h8l-9 10 5 8h-15l4-4-2-6z M30 18h7l9 10-2 4 4 4H33l5-8z',
  S:'M3 8l14 13h51L51 32H16L3 21z M21 2l21 6-9 11H21z M45 10h25v3H45z M22 34h20v2H22z'
 };
 return `<svg class="owv-mark" viewBox="0 0 74 40" aria-hidden="true"><path fill="currentColor" d="${shapes[type]}"/></svg>`;
}
function header(v) {
 const now=data.vehicles.find(t=>t.id===data.turn);
 const cars=data.vehicles.length;
 return `<div class="owv-heading owv-between"><div class="owv-title">${emblem(v.type)}<div><h2>${escape(v.name)}</h2><small>${typeNames[v.type]}　结构 ${v.si}/${v.max}　暴击 ${v.crit}　战速 ${v.speed}&nbsp;m</small></div></div>
 <div class="owv-tools">${btt('edit/body','管理载具')}${btt('edit/crew','车组')}${btt('undo','撤销','',history.length?'':'disabled')}${btt('next',cars===1?'下一轮':'下一辆 →','primary')}</div></div>
 ${v!==now&&now?`<div class="owv-warn">正在查看 ${escape(v.name)}，先攻指针仍在 ${escape(now.name)}。${btt('focus/'+now.id,'返回当前车辆')}</div>`:''}
 ${join(vehicleStates,v)||v.evade||v.prev?`<div class="owv-warn">${[join(vehicleStates,v),v.prev?'上次移动 '+v.prev:'',v.evade?'机动 '+v.evade:''].filter(Boolean).join(' · ')}</div>`:''}`;
}
function targetFields(v,b) {
 if(!b)return '请先添加另一辆载具作为目标。';
 const p=choice;
 const targets=Object.fromEntries(data.vehicles.filter(t=>t!==v).map(t=>[t.id,t.name+' · SI '+t.si+'/'+t.max]));
 const turrets=Object.fromEntries(b.weapons.filter(w=>w.mount==='turret').map(w=>[w.group,'第 '+w.group+' 炮塔']));
 return `<div class="owv-grid">${dd('target','目标载具',p.target,targets,'owv-double')}
 <div class="owv-double owv-ap"><span>受击面 · 装甲</span><div>${entries(faceNames,(k,s)=>btt('face/'+k,s+' '+b.ap[k],p.face===k?'owv-chosen':''))}</div></div>
 ${Object.keys(turrets).length>1?dd('group','最近炮塔',p.group,{0:'依受击面',...turrets},'owv-double'):''}</div>`;
}
function rollFields(){
 return field('mod','其他修正',choice.mod,-100,100)+field('roll','D100',choice.roll||'',1,100,'','自动');
}
function submit(title,sub,err=''){
 return `<div class="owv-confirm"><div><b>${title}</b><small>${sub}</small>${err?`<strong>${escape(err)}</strong>`:''}</div>${btt('resolve',({attack:'掷骰射击',move:'执行机动',crew:'执行行动',hit:'应用伤害',repair:'检定维修'})[choice.tab],'primary',err?'disabled':'')}</div>`;
}
function attackPanel(v,w,b,p){
 if(!w)return '当前载具未安装武器。'+btt('edit/weapons','添加武器');
 if(!b)return '请先添加另一辆载具作为目标。'+btt('add','添加载具');
 const info=shotInfo(v,w,b,p);
 const rofs=Object.fromEntries(w.rof.map((r,i)=>[i,r?modes[i]+' · '+r+' 发':'']).filter(e=>e[1]));
 const breakdown=Object.entries(info.mods).filter(e=>e[1]).map(([k,n])=>k+' '+plus(n)).join('　');
 return `<div class="owv-grid">
 ${dd('gun','车载武器',p.gun,list(v.weapons,gunName),'owv-double')}
 ${info.helper?`<div>战友炮手<small>使用驾驶员射击 ${v.crew[v.driver].bs}</small></div>`:dd('who','射手',p.who,list(v.crew,c=>crewLabel(c)+' · '+c.bs))}
 ${dd('mode','攻击方式',p.mode,rofs)}</div>
 <div class="owv-info">${escape(gunData(w))}　${escape(w.qualities)}　${w.lock?'锁死直射':mountNames[w.mount]}　${escape(gunStatus(w))}　${btt('edit/weapons','管理武器','owv-link')}</div>
 ${targetFields(v,b)}
 <div class="owv-grid">${field('distance','距离（米）',p.distance,0,99999)}
 ${info.spray?'<small class="owv-double">30° 锥形喷射，仅处理所选目标。其他受影响者另行判定。</small>':
 dd('aim','瞄准',p.aim,{0:'未瞄准',10:'半动作 +10',20:'已全瞄 +20'})+rollFields()}</div>
 <div class="owv-line">${toggle('fury','正义之怒',p.fury)}${toggle('swap','成功等级替低骰一次',p.swap)}
 ${v.crew[v.driver].gunner?toggle('helper','战友炮手 · 全动作',p.helper):''}
 ${/最大化|maximal/i.test(w.qualities)?toggle('maximal','最大化 · 消耗三倍弹药',p.maximal):''}
 ${coaxial(v,w)?toggle('coax','同轴联射 · 全动作',p.coax):''}
 ${toggle('jink',canJink(b)?'目标急转躲避':'不可急转躲避',canJink(b)&&p.jink,!canJink(b))}${link(24,'部位表')}</div>
 ${p.jink&&canJink(b)?`<div class="owv-grid">${field('jinkMod','急转额外修正',p.jinkMod,-100,100)}${field('jinkRoll','急转 D100',p.jinkRoll||'',1,100,'','自动')}<small class="owv-double">察觉来袭且未受突袭方可使用。操控 ${b.crew[b.driver].op}，总修正 ${plus(clamp(operates(b)-b.size+p.jinkMod,-60,60))}。</small></div>`:''}
 ${p.fury&&b.damageControl?dd('reroll','目标损管 · 正义之怒重掷门槛',p.reroll,{0:'保留首次结果',1:'必定重掷',2:'2 及以上',3:'3 及以上',4:'4 及以上',5:'5 及以上'}):''}
 ${info.coax?`<div class="owv-grid">${field('coaxRoll','同轴单发 D100',p.coaxRoll||'',1,100,'','自动')}<small class="owv-double">同轴武器先行结算，命中后主炮再加 20。</small></div>`:''}
 <details class="owv-seed" ${p.damageDice||p.extraLocations?'open':''}><summary>手动输入伤害骰与追加命中部位</summary>
 <div class="owv-grid">${field('damageDice','原始伤害骰 D10（含撕裂多掷的骰子）',p.damageDice,null,0,'owv-double','按顺序填，如 4 10 6')}
 ${field('extraLocations','追加命中部位 D100（从第二击起）',p.extraLocations,null,0,'owv-double','用空格分隔，不足时自动掷骰')}</div></details>
 ${submit(info.spray?'喷射 · 自动命中车体':`射击 ${v.crew[info.shooter].bs}　${plus(info.mod)}　→　目标值 ${info.target}　·　${info.cost===2?'全动作':'半动作'}`,(info.spray?'无需射击检定':breakdown)+'　'+(info.helper?'战友代射':remaining(v.crew[p.who])),info.err)}`;
}
function movePanel(v,w,b,p) {
 const info=moveInfo(v,p,b),c=v.crew[v.driver];
 const extras=['half','full','ram'].includes(p.move);
 if(info.chase)return `<div class="owv-grid">${dd('move','驾驶动作',p.move,manoeuvres,'owv-double')}
  ${dd('target','逃离方',p.target,Object.fromEntries(data.vehicles.filter(a=>v!==a).map(a=>[a.id,a.name])),'owv-double')}
  ${field('distance','当前距离 m',p.distance,0,99999)}${field('danger','险区起点',p.danger,1,100)}${rollFields()}
  ${field('otherMod','对手其他修正',p.otherMod,-100,100)}${field('otherRoll','对手 D100',p.otherRoll||'',1,100,'','自动')}</div>
  <div class="owv-info">本车追击，每轮一次。巡航速度每快满 10 km/h，操控 +10。每成功一级改变 10 m，至 0 或 300 m 再做终局对抗。进入险区按车体暴击 10 结算。此处仅处理追逐检定，不扣常规行动。</div>
  ${submit(p.distance===0||p.distance>=300?'终局对抗':'高速追逐','巡航速度 · 本车 '+v.cruise+' / 对手 '+(b?.cruise??'—')+' km/h',info.err)}`;
 if(info.raid)return `<div class="owv-grid">${dd('move','驾驶动作',p.move,manoeuvres,'owv-double')}
  ${field('meters','接近距离 m',p.meters||'',1,v.speed,'','上限 '+v.speed)}${toggle('retreat','成功后全速撤离',p.retreat)}${rollFields()}</div>
  ${submit('驾驶员近战 '+c.ws+' · 掠袭 −10','直行最多一个战术速度，命中后可再移动一个战术速度撤离。失败 3 级起失控。',info.err)}`;
 return `<div class="owv-info">驾驶员　${escape(crewLabel(c))} · ${remaining(c)}　战术 ${v.speed} m　巡航 ${v.cruise} km/h　机动 ${plus(v.man)}　${join(traits,v)}　${link('actions','驾驶与机动')}</div>
 <div class="owv-grid">${dd('move','驾驶动作',p.move,manoeuvres,'owv-double')}
 ${dd('terrain','地形',p.terrain,{0:'开阔 +0','-5':'碎石 −5','-10':'泥泞 −10','-15':'废墟 −15'})}
 ${extras?field('meters','行程（米）',p.meters||'',1,999,'','上限 '+info.max):''}</div>
 ${info.ram?targetFields(v,b):''}
 <div class="owv-grid">${rollFields()}<div class="owv-double">${toggle('force','附加操控检定',p.force)}</div></div>
 <div class="owv-info">${({half:'地面车辆行进一个车身长度后可转向 90°，步行机与悬浮车自由转向。',full:'达到战术速度与两倍战术速度，下一次车内射击分别 −10、−20。',evasive:'每成功 1 级，来袭和本车射击均 −10。失败至少 5 级则失控、坠毁或倒地。',floor:'仅能转向一次。成功每级追加 5 m，成败皆令双方射击 −20。',ram:'至少直行一个战术速度。目标与本车均按车体受击，目标移位按穿甲后伤害计。',test:'单独投操控检定，不扣除动作。'})[p.move]}</div>
 ${v.lost?btt('drift','执行失控 · '+escape(v.heading||'强制位移')+' '+(v.drift||'')+' m'):''}
 ${submit((info.test?'':'行程 '+info.distance+' m　')+(info.need?'操控 '+c.op+'　'+plus(clamp(info.mod,-60,60))+' → '+(c.op+clamp(info.mod,-60,60)):'无须检定'),'车辆与状态 '+plus(operates(v))+'　地形 '+plus(info.ground),info.err)}`;
}


function crewPanel(v,w,b,p){
 const members=[...v.crew].sort((a,b)=>a===v.crew[v.leader]?-1:b===v.crew[v.leader]?1:b.init-a.init);
 return `<div class="owv-line">${members.map(c=>btt('crew/'+v.crew.indexOf(c),`<b>${escape(crewLabel(c))}</b><small>先攻 ${c.init||'–'} · ${remaining(c)}</small>`,v.crew[p.who]===c?'owv-chosen':'')).join('')}</div>
 <div class="owv-grid">${dd('action','乘员行动',p.action,{reload:'装填 · 可分轮',clear:'排除卡壳 · 全',fight:'灭火 · '+(v.damageControl?'自由':'全'),order:'驾驶员战友 · 把火灭了！',seal:'封堵泄漏 · 全',seat:'换位 · 半',stand:'步行机起身 · 全',half:'其他半动作',full:'其他全动作'},'owv-double')}
 ${['reload','clear'].includes(p.action)&&w?dd('gun','使用武器',p.gun,list(v.weapons,gunName),'owv-double'):''}
 ${['seat','full','half'].includes(p.action)?field('desc','行动记录',p.desc,null,0,'owv-double'):''}
 ${['clear','fight'].includes(p.action)?rollFields():''}</div>
 ${w&&['reload','clear'].includes(p.action)?`<div class="owv-info">${escape(gunData(w))}　${escape(gunStatus(w))}　装填需 ${w.loading||w.reload*(/双联|twin.linked/i.test(w.qualities)?2:1)} 个半动作，优先使用本轮剩余动作。</div>`:''}
 ${submit(escape(crewLabel(v.crew[p.who]))+' · '+remaining(v.crew[p.who]),'车组独立计行动，手动换位后可在车组设置中调整分工。')}`;
}
function hitPanel(v,w,b,p){
 return `<div class="owv-info">直接处理步兵、环境或其他来源对 ${escape(v.name)} 的一次命中。输入未扣减装甲的总伤害。</div>
 <div class="owv-grid">${dd('face','本车受击面',p.face,faceNames)}${dd('location','命中部位',p.location,{...locations,roll:'按部位骰判定'})}
 ${field('raw','原始伤害',p.raw)}${field('pen','穿透',p.pen)}
 ${p.location==='roll'?field('hitRoll','部位 D100',p.hitRoll||'',1,100,'','自动'):''}</div>
 <div class="owv-line">${toggle('manualFury','触发正义之怒',p.manualFury)}${toggle('ignore','无视装甲',p.ignore)}${link(24,'载具部位表')}</div>
 ${submit('本车结构 '+v.si+'/'+v.max+'　暴击 '+v.crit,'无对应武器或炮塔时命中车体。炮塔通常使用正面装甲。',nonfunctional(v)?'载具已被摧毁':'')}`;
}
function repairPanel(v,w,b,p){
 const spec=repairPlan(v,p);
 const req={crit:'需科技使用或军械师。先逐点修复暴击，再修结构。',crippled:'需技工。',immobile:'需科技使用或军械师，翻覆车辆须先扶正。',lock:'需技工。',blind:'需科技使用或军械师，以及机械教常识或禁忌知识。'};
 return `<div class="owv-info">战后维修 · 须具备科技或机械教常识，或机械教禁忌知识，并备妥工具与零件。${req[p.job]||''} ${link(30,'环境')}　${link(31,'工时')}</div>
 <div class="owv-grid">${dd('job','维修项目',p.job,jobs,'owv-double')}
 ${actors.length?dd('mechanic','从个人战读取科技使用',p.mechanic,{'':'手动填写',...list(actors,a=>a.name+' · '+(a.tech??'未填'))},'owv-double'):''}
 ${field('skill','检定技能值',p.skill,0,200)}
 ${p.job==='ap'?dd('face','装甲面',p.face,faceNames)+field('points','修复点数',p.points,1,999):''}
 ${['lock','blind','disabled','destroyed'].includes(p.job)&&w?dd('gun','修复武器',p.gun,list(v.weapons,gunName),'owv-double'):''}
 ${dd('pace','进度',p.pace,{'-30':'赶工 −30',0:'常规 +0',30:'仔细 +30'})}
 ${dd('site','场地修正',p.site,{'-30':'−30','-20':'−20','-10':'−10',0:'0',10:'+10',20:'+20',30:'+30'})}
 ${rollFields()}</div>
 <div class="owv-line">${toggle('tech','科技使用',p.tech)}${toggle('armour','军械师',p.armour)}${toggle('trade','技工',p.trade)}${toggle('lore','机械教知识',p.lore)}${p.job==='crit'?toggle('motor','动力系统暴击',p.motor):''}</div>
 ${submit(spec.label+' · 目标值 '+(p.skill+clamp(spec.mod,-60,60))+'　基准工时 '+spec.time+' h','成功只处理所选项目，持续损伤需分别修复。',spec.possible?'':'请核对车况、损伤或技能要求。')}`;
}
function record(row){
 return `<div class="owv-entry"><b>第 ${row.round} 轮　${escape(row.title)}</b>${row.notes.map(n=>{
  if(typeof n==='string')return `<div>${escape(n)}</div>`;
  const full=globalThis.OW_TABLES?.find(t=>t.id==='vehicle-'+n.table)?.rows?.[n.value]?.[1];
  return `<div class="owv-warn">${escape(n.text)}　${link(n.table,'表 8-'+n.table,n.value)}${full?`<details><summary>查看原表效果</summary>${escape(full.replace(/#/g,''))}</details>`:''}</div>`;
 }).join('')}</div>`;
}
function help(){
 return `<details class="owv-help"><summary>载具战如何进行</summary>
 <ol>
 <li><b>编组。</b>用「添加载具」选择预设或自定义。示例车组的敏捷、射击、操控暂填 35，在「车组」里导入个人战角色或手填。操控填含技能等级、不含车辆加值的数值。</li>
 <li><b>定先攻。</b>全车跟随车长，无车长时以驾驶员为首。组内车长先行动，其余按先攻从高到低，每人有一个全动作或两个半动作。左侧点车可查看或代操作，「下一辆」推进先攻。</li>
 <li><b>驾驶。</b>若要移动车辆，按速度、地形决定行程。上一次移动对本次射击的减值另计。步行机跨越碎石时选开阔；失控、坠毁和推移由 GM 确定落点。${link(23,'地形')}　${link(29,'失控')}</li>
 <li><b>射击。</b>按武器射界选择目标和受击面，顶部及底部算后方。按 1.0 勘误，首击反转 D100，之后逐发重掷命中部位。炮塔通常取正面装甲。急转躲避要求驾驶员察觉来袭，除步行机外须在上次行动至少移动一个战术速度。</li>
 <li><b>结算。</b>按穿透扣装甲，再扣结构，溢出累计暴击。造成伤害才可触发正义之怒，额外效果不累计。射击后可撤销。外来火力用「手动受击」，装填、排障、灭火在「乘员行动」。起火每轮结束自动掷骰。</li>
 <li><b>裁定。</b>一次射击针对一辆车。跨车分配、乘员个人伤害、散布波及、视线、射界、特殊武器规则与碰撞细节由 GM 裁定。按需撤销后使用「手动受击」分配伤害。导入是副本，不回写个人战。所有变更保存在本浏览器。</li></ol>
 <small>依据 Only War 核心 pp. 210–220、272–286、362、370–371，Shield of Humanity pp. 134–141 与 Living Errata v1.0 p.3。${link(24,'命中部位')}　${entries(locations,(k,s)=>link(tables[k],s)+' ')}</small>
 </details>`;
}
function render(){
 const a=active(),p=choice;
 const panel={attack:attackPanel,move:movePanel,crew:crewPanel,hit:hitPanel,repair:repairPanel};
 const guide=root.querySelector('.owv-help')?.open;
 root.innerHTML=`<div class="owv-layout">${rail()}<div class="owv-main">
 ${unavailable?'<div class="owv-warn">浏览器存储不可用，请勿刷新页面。</div>':''}
 ${a?`<section class="owv-card">${header(a)}
 <div class="owv-tabs">${entries(tabs,(k,s)=>btt('tab/'+k,s,p.tab===k?'owv-current':''))}</div>
 <div class="owv-content">${panel[p.tab](a,a.weapons[p.gun],opposing(),p)}</div></section>`:
 `<section class="owv-card owv-content"><h2>编组载具</h2><p>选择预设或手动填写载具、车组和武器。</p>${btt('add','＋ 添加载具','primary')} ${btt('undo','撤销','',history.length?'':'disabled')}</section>`}
 <div role="status" class="owv-result">${notice?`<div class="owv-warn">${escape(notice)}</div>`:''}${data.logs.length?record(data.logs[0]):''}</div>
 ${help()}
 ${data.logs.length>1?`<details class="owv-help"><summary>过往记录 · ${data.logs.length-1}</summary>${data.logs.slice(1).map(record).join('')}</details>`:''}
 </div></div><dialog class="owv-dialog" aria-label="管理载具"></dialog>`;
 if(guide)root.querySelector('.owv-help').open=true;
 dialog=root.querySelector('.owv-dialog');
}
function editBody(v){
 return `<div class="owv-grid">
 ${field('name','载具名称',v.name,null,0,'owv-double')}${dd('type','类型',v.type,typeNames)}${field('size','体型加值',v.size,-60,60)}
 ${field('speed','战术速度 m',v.speed)}${field('cruise','巡航 km/h',v.cruise)}${field('man','机动',v.man,-100,100)}${field('max','结构上限',v.max,1)}
 ${entries(faceNames,(k,s)=>field('ap.'+k,s+'装甲',v.ap[k]))}</div>
 <h3>载具特性</h3><div class="owv-line">${entries(traits,(k,s)=>toggle(k,s,v[k]))}</div>
 <div class="owv-grid">${field('notes','补充说明',v.notes,null,0,'owv-full')}</div>`;
}
function editCrew(v){
 const names=list(v.crew,c=>crewLabel(c));
 return `<div class="owv-grid">${dd('leader','先攻基准（车长或驾驶员）',v.leader,names,'owv-double')}${dd('driver','驾驶员',v.driver,names,'owv-double')}</div>
 <div class="owv-info">${actors.length?'选择个人战角色复制姓名、射击、敏捷、战友与操控值，之后仍可改动。':'可手动填写，个人战添加角色后可在此导入。'} 未提供操控值时暂用敏捷。战友须在车内、拥有相应进阶并可使用全动作。</div>
 ${v.crew.map((c,i)=>{
  const path='crew.'+i+'.';
  return `<section class="owv-sub"><div class="owv-between"><b>乘员 ${i+1} · ${remaining(c)}</b>${v.crew.length>1?btt('removeCrew/'+i,'移除','owv-link'):''}</div>
  <div class="owv-grid">${field(path+'role','岗位',c.role,null)}${field(path+'name','姓名',c.name,null)}
  ${actors.length?dd('actor/'+i,'从个人战导入','',{ '':'选择角色…',...list(actors,a=>a.name+' '+(a.specialty||''))},'owv-double'):''}
  ${field(path+'bs','射击',c.bs,0,200)}${field(path+'ws','近战',c.ws??35,0,200)}${field(path+'ag','敏捷',c.ag,0,200)}${field(path+'op','操控',c.op,0,200)}${field(path+'init','先攻值',c.init,-99,999)}
  ${dd(path+'left','剩余动作',c.left,{0:'无',1:'半动作',2:'全动作'})}${field(path+'stun','眩晕轮数',c.stun,0,100)}
  ${toggle(path+'attacked','本轮已攻击',c.attacked)}${toggle(path+'moved','本轮已移动',c.moved)}
  ${v.driver===i?field(path+'helper','驾驶员战友',c.helper,null)+toggle(path+'gunner','炮手进阶',c.gunner)+toggle(path+'extinguish','灭火进阶',c.extinguish)+toggle(path+'usedHelper','战友已行动',c.usedHelper):''}</div></section>`;
 }).join('')}
 ${btt('newCrew','＋ 添加乘员')}`;
}
function editWeapons(v){
 return `<div class="owv-toolbar">${dd('newWeapon','新武器预设','',{ '':'选择武器…',...names(catalogue)},'owv-double')}${btt('newGun','＋ 自定义武器')}</div>
 <div class="owv-info">射速分三栏，不支持的射击方式填 0。弹匣填 0 表示无限供弹。双联装填时间自动加倍。品质支持可靠、不可靠、撕裂、稳定(3)、精准、不精准、双联、过热、光矛、风暴、热熔、最大化与同炮塔的同轴武器。</div>
 ${v.weapons.map((w,i)=>{
  const path='weapons.'+i+'.';
  return `<section class="owv-sub"><div class="owv-between"><b>武器 ${i+1}</b>${btt('removeGun/'+i,'卸下','owv-link')}</div>
  <div class="owv-grid">${field(path+'name','名称',w.name,null,0,'owv-double')}
  ${dd(path+'crew','默认射手',w.crew,list(v.crew,crewLabel),'owv-double')}
  ${dd(path+'mount','安装方式',w.mount,mountNames)}${dd(path+'face','所在面',w.face,faceNames)}
  ${field(path+'group','炮塔编号',w.group,1,99)}${field(path+'range','射程 m',w.range,1,99999)}
  ${field(path+'damage','伤害',w.damage,null)}${dd(path+'type','伤害类型',w.type,{I:'冲击 I',X:'爆炸 X',E:'能量 E',R:'撕裂 R'})}
  ${field(path+'pen','穿透',w.pen,0,200)}${field(path+'reload','装填（半动作）',w.reload,0,999)}
  ${modes.map((m,j)=>field(path+'rof.'+j,m,w.rof[j],0,j?100:1)).join('')}${field(path+'clip','弹匣容量',w.clip,0,99999)}
  ${field(path+'ammo','当前余弹',w.ammo,0,99999)}${dd(path+'status','状态',w.status,states)}${field(path+'qualities','品质',w.qualities,null,0,'owv-double')}</div>
  <div class="owv-line">${entries(gunFlags,(k,s)=>toggle(path+k,s,w[k]))}</div></section>`;
 }).join('')}`;
}
function editState(v){
 return `<div class="owv-grid">${field('si','当前结构',v.si)}${field('crit','累计暴击',v.crit)}
 ${field('moved','本次位移 m',v.moved)}${dd('prev','上次移动减值',v.prev,{0:'0','-10':'−10','-20':'−20'})}
 ${field('evade','机动减值',v.evade,-100,0)}${field('fireAge','已燃烧轮数',v.fireAge)}
 ${toggle('jinked','已急转躲避',v.jinked)}${toggle('wheelHit','车轮受创',v.wheelHit)}</div>
 <div class="owv-line">${entries(vehicleStates,(k,s)=>toggle(k,s,v[k]))}</div>
 <p>GM 可直接调整战损。武器故障在「车载武器」中修改，统计状态与部位故障分开处理。</p>`;
}


function openEditor(tab='body',adding=false){
 editor={v:adding?make('chimera',data.next):clone(active()),tab,adding};
 paintEditor();
 dialog.showModal();
}
function paintEditor(scroll=false){
 const {v,adding,tab}=editor;
 const top=dialog.querySelector('.owv-scroll')?.scrollTop||0;
 dialog.innerHTML=`<div class="owv-between"><h2>${adding?'添加载具':'管理载具'}</h2>${btt('cancel','关闭')}</div>
 ${adding?`<div class="owv-toolbar">${dd('preset','车辆预设',v.key,names(blueprints))}<small>${escape(v.book)} · 切换会重置草稿</small></div>`:`<small>${escape(v.name)}　${escape(v.book)}</small>`}
 <div class="owv-tabs">${entries(editorTabs,(k,s)=>btt('pane/'+k,s,k===tab?'owv-current':''))}</div>
 <div class="owv-scroll">${({body:editBody,crew:editCrew,weapons:editWeapons,state:editState})[tab](v)}</div>
 <div class="owv-between"><span role="alert"></span><div class="owv-tools">${btt('cancel','取消')}${btt('save',adding?'加入先攻':'保存','primary')}</div></div>`;
 const el=dialog.querySelector('.owv-scroll');el.scrollTop=scroll?el.scrollHeight:top;
}
function keepEditor(){
 const {v,adding}=editor;
 try{
  v.name=v.name.trim();
  if(!v.name)throw Error('请填写载具名称');
  if(v.superheavy)v.ponderous=true;
  v.si=Math.min(v.si,v.max);
  if(!v.fire)v.fireAge=0;
  for(const w of v.weapons){
   if(!w.name.trim()||!w.rof.some(Boolean))throw Error('请填写武器名称和至少一种射速');
   parseDamage(w.damage); w.ammo=Math.min(w.ammo,w.clip);
   if(w.ammo===w.clip)w.loading=0;
  }
 }catch(error){dialog.querySelector('[role=alert]').textContent=error.message;return;}
 dialog.close();editor=null;
 commit(v.name,notes=>{
  if(adding){
   data.next++;data.vehicles.push(v);
   if(data.vehicles.length===1)data.turn=v.id;
   data.focus=v.id;
  }else data.vehicles[data.vehicles.findIndex(a=>a.id===v.id)]=v;
  notes.push(adding?'已加入先攻，点击「掷先攻」可重排全队。':'载具与车组已保存。');
 },adding);
}
function editorClick(action,arg){
 const v=editor.v,index=Number(arg);
 switch(action){
  case 'cancel':editor=null;dialog.close();return;
  case 'save':keepEditor();return;
  case 'pane':editor.tab=arg;paintEditor();dialog.querySelector('.owv-scroll').scrollTop=0;return;
  case 'newCrew':v.crew.push(crewman());paintEditor(true);return;
  case 'newGun':v.weapons.push(weapon('custom'));paintEditor(true);return;
  case 'removeGun':v.weapons.splice(index,1);break;
  case 'removeCrew':{
   if(v.crew.length<2)return;
   const shift=n=>n===index?0:n>index?n-1:n;
   v.crew.splice(index,1);v.driver=shift(v.driver);v.leader=shift(v.leader);
   v.weapons.forEach(w=>w.crew=shift(w.crew));break;
  }
 }
 paintEditor();
}
function valueFrom(el,old){
 if(el.type==='checkbox')return el.checked;
 if(el.type==='number'){
  if(!el.value&&el.placeholder)return 0;
  return clamp(el.value,Number(el.min),Number(el.max));
 }
 return typeof old==='number'?Number(el.value):el.value;
}
function editorChange(el,key){
 const v=editor.v;
 if(key==='preset'){editor.v=make(el.value,data.next);paintEditor();return;}
 if(key==='newWeapon'){if(el.value){v.weapons.push(weapon(el.value));paintEditor(true);}return;}
 if(key.startsWith('actor/')){
  const c=v.crew[Number(key.slice(6))],a=actors[el.value];
  if(a){c.name=a.name;c.bs=clamp(a.bs,0,200);c.ws=clamp(a.ws,0,200);c.ag=clamp(a.ag,0,200);c.op=clamp(a.operate??a.op??a.ag,0,200);
   c.helper=a.friends?.[0]?.name??a.comrade?.name??'';c.gunner=c.extinguish=false;paintEditor();}
  return;
 }
 const path=key.split('.'),prop=path.pop(),parent=path.reduce((o,k)=>o[k],v);
 const val=valueFrom(el,parent[prop]);
 if(prop==='max'&&v.si===v.max)v.si=val;
 if(prop==='clip'&&parent.ammo===parent.clip)parent.ammo=val;
 parent[prop]=val;
 if(prop==='driver')paintEditor();
 if(el.type==='number')el.value=val;
 if(prop==='clip')el.closest('.owv-grid').querySelector('[data-v$=".ammo"]').value=parent.ammo;
}
function resolve(){
 const a=active(),b=opposing(),p=choice;
 const target=(p.tab==='attack'||p.tab==='move'&&p.move==='ram')&&b;
 commit(a.name+(target?' → '+target.name:' · '+tabs[p.tab]),notes=>{
  if(p.tab==='attack')fire(a,a.weapons[p.gun],b,p,notes);
  if(p.tab==='move')manoeuvre(a,p,b,notes);
  if(p.tab==='crew'){notes.push(crewLabel(a.crew[p.who]));act(a,p,notes);}
  if(p.tab==='repair')repair(a,p,notes);
  if(p.tab==='hit'){
   const hit=locate(a,p.face,p.location==='roll'?p.hitRoll||die(100):p.location);
   apply(a,hit,p.raw,p.pen,p.manualFury,notes,die,{ignore:p.ignore});
  }
 });
 root.querySelector('.owv-result')?.scrollIntoView({block:'nearest'});
}
function change(event){
 const el=event.target,key=el.dataset.v;
 if(!key)return;
 if(dialog.open){editorChange(el,key);return;}
 const p=choice;
 p[key]=valueFrom(el,p[key]);
 if(key==='gun'){
  const w=active().weapons[p.gun];p.mode=w.rof.findIndex(r=>r>0);
  p.maximal=p.coax=false; p.damageDice=p.extraLocations='';
  if(p.tab==='attack')p.who=w.crew;
 }
 if(key==='target'){p.group=0;p.jink=false;}
 if(key==='move')p.meters=0;
 if(key==='mechanic'&&actors[p.mechanic]?.tech!=null)p.skill=clamp(actors[p.mechanic].tech,0,200);
 notice='';
 // Keep the clicked button alive while the previous input loses focus.
 if(el.type==='number'||el.type==='text'){
  if(el.type==='number')el.value=p[key]||(!el.placeholder?'0':'');
  const a=active(),panel={attack:attackPanel,move:movePanel,crew:crewPanel,hit:hitPanel,repair:repairPanel}[p.tab];
  const tmp=document.createElement('div');tmp.innerHTML=panel(a,a.weapons[p.gun],opposing(),p);
  const old=root.querySelector('.owv-confirm'),next=tmp.querySelector('.owv-confirm');
  if(old&&next){
   old.firstElementChild.innerHTML=next.firstElementChild.innerHTML;
   old.lastElementChild.disabled=next.lastElementChild.disabled;
  }
 }else render();
}
function click(event){
 const btn=event.target.closest('[data-ov]');
 if(!btn||btn.disabled)return;
 const [action,arg]=btn.dataset.ov.split('/');
 if(dialog.open){editorClick(action,arg);return;}
 const a=active(),p=choice,all=data.vehicles;
 notice='';
 switch(action){
  case 'tab':
   choice={...defaults(),tab:arg,gun:p.gun,target:p.target,face:p.face,distance:p.distance,mode:p.mode,fury:p.fury,swap:p.swap,who:a.weapons[p.gun]?.crew??0};
   if(arg==='move'&&speedTrait(a)<0)choice.move='full';
   sync();break;
  case 'face':p.face=arg;break;
  case 'crew':p.who=Number(arg);break;
  case 'focus':data.focus=Number(arg);choice=defaults();sync(true);save();break;
  case 'resolve':resolve();return;
  case 'drift':commit(a.name,notes=>act(a,{action:'drift'},notes));return;
  case 'edit':openEditor(arg);return;
  case 'add':openEditor('body',true);return;
  case 'up':case 'down':{
   const i=all.indexOf(a),j=i+(action==='up'?-1:1);
   if(!all[j])return;
   commit('调整先攻',notes=>{
    [all[i],all[j]]=[all[j],all[i]];
    if(data.round===1&&data.turn!==all[0].id)data.turn=all[0].id;
    notes.push(a.name+' 移至第 '+(j+1)+' 位。');
   });return;
  }
  case 'remove':
   commit('移除载具',notes=>{
    const i=all.indexOf(a);all.splice(i,1);
    if(data.turn===a.id)data.turn=all[i]?.id||all[0]?.id||0;
    data.focus=data.turn;notes.push(a.name+' 已退出战斗。');
   },true);return;
  case 'next':commit('推进先攻',advance,true);return;
  case 'init':commit('全队先攻',initiative,true);return;
  case 'undo':{
   const h=history.shift();
   if(h){data=h.old;choice=h.before;save();notice='已撤销上一步。';}
   break;
  }
 }
 render();
}
function mount(el,units){
 actors=Array.isArray(units)?units:[];
 if(!data){
  data=initial();
  try{
   const last=JSON.parse(localStorage.getItem(storageKey));
   if(Array.isArray(last?.vehicles)&&Array.isArray(last.logs)&&last.vehicles.every(v=>v.crew?.length&&v.ap&&Array.isArray(v.weapons)))data=last;
  }catch{unavailable=true;}
  if(!active())data.focus=data.vehicles[0]?.id||0;
  sync(true);
 }
 root=el;
 root.onclick=click;root.onchange=change;
 root.oninput=e=>{
  if(!dialog.open&&e.target.type==='number'&&e.target.value!==''){
   const raw=e.target.value;
   change(e);e.target.value=raw;
  }
 };
 render();
}
if(typeof window!=='undefined')window.OWVehicle={mount};
if(typeof module!=='undefined'&&module.exports)module.exports={
 blueprints,catalogue,make,weapon,defaults,check,locate,damage,critical,apply,swapDigits,shotInfo,fire,moveInfo,manoeuvre,
 canJink,begin,endRound,repairPlan,repair,act,grade,rangeMod
};
})();
