// Only War (IG01, chapters V, VI, VIII and IX; IGP03 v1.0).
// No DOM or storage dependencies. All random inputs can be supplied by the caller.
'use strict';
const OWRules = (() => {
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
  const fatigue = a => a.fatigue>0?-10:0;
  const bonus = n => Math.floor(num(n)/10);
  function test(stat,modifier,input) {
    const target = num(stat)+minmax(num(modifier),-60,60), value = die(input);
    const ok = value<=target, degrees = 1+Math.floor(Math.abs(value-target)/10);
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
  // IG01 Tables 6–9, 6–10. RoF entries are single, semi, full. SB excluded.
  const presets = [
    ['M36 激光枪',100,'130','1d10+3','E',0,60,'全','可靠 · 可调功率'],
    ['激光手枪',30,'120','1d10+2','E',0,30,'半','可靠 · 可调功率 · 手枪'],
    ['长激光步枪',150,'100','1d10+3','E',1,40,'全','可靠 · 精准 · 削弱(4) · 可调功率'],
    ['地狱激光枪',60,'130','1d10+4','E',7,30,'2全',''],
    ['自动枪',100,[1,3,10],'1d10+3','I',0,30,'全',''],
    ['自动手枪',30,'106','1d10+2','I',0,18,'全','手枪'],
    ['霰弹枪',30,'100','1d10+4','I',0,8,'2全','散射'],
    ['战斗霰弹枪',30,'130','1d10+4','I',0,18,'全','散射'],
    ['爆弹枪',100,'130','1d10+5','X',4,24,'全','撕裂'],
    ['爆弹手枪',30,'120','1d10+5','X',4,8,'全','撕裂 · 手枪'],
    ['风暴爆弹枪',90,'124','1d10+5','X',4,60,'全','撕裂 · 风暴'],
    ['重型爆弹枪',150,'006','1d10+8','X',5,60,'全','重型 · 撕裂'],
    ['重型伐木枪',100,'008','1d10+4','I',3,75,'2全','重型'],
    ['热熔枪',20,'100','2d10+10','E',12,5,'全','热熔'],
    ['喷火器',20,'100','1d10+4','E',2,6,'2全','喷射 · 火焰'],
    ['破片手雷',9,'100','2d10','X',0,1,'','爆炸(3) · 投掷距离 SB×3'],
    ['战斗刀',0,'100','1d5','R',0,0,'',''],
    ['剑',0,'100','1d10','R',0,0,'','平衡'],
    ['链锯剑',0,'100','1d10+2','R',2,0,'','平衡 · 撕裂'],
    ['动力剑',0,'100','1d10+5','E',5,0,'','平衡 · 力场']
  ].map(([name,range,rate,damage,type,pen,clip,reload,qualities])=>({
    name,melee:!range,range,rof:Array.from(rate,Number),damage,type,pen,clip,reload,ammo:clip,qualities
  }));
  function weapon(w={}) {
    const base = presets[0];
    const a = {...base,qualities:'',...w};
    a.rof = [0,1,2].map(i=>minmax(Math.trunc(num(a.rof?.[i],i===0?1:0)),0,100));
    for (const k of ['range','pen','clip']) a[k]=Math.max(0,num(a[k]));
    a.ammo=minmax(num(w.ammo,a.clip),0,a.clip);
    a.qualities=String(a.qualities||'');
    return a;
  }
  function friend(f={}) {
    return {id:uid(),name:'战友',demeanour:'',distance:1,barrier:false,comm:true,wounds:0,tough:false,
      used:0,cover:0,orders:[],pinned:false,fear:false,days:0,treated:false,...f};
  }
  function actor(a={}) {
    const b = {id:uid(),name:'卫兵',side:'我方',specialty:'',regiment:'',ws:30,bs:30,s:30,t:30,ag:30,
      int:30,per:30,wp:30,fel:30,wounds:10,ap:{},talents:[],notes:'',fate:0,init:0,fatigue:0,
      pinned:false,fear:false,stunned:false,prone:false,dead:false,insanity:0,corruption:0,
      reactions:1,spent:0,acted:[],sweep:'',orders:[],...a};
    b.wounds=num(b.wounds,10);
    b.maxWounds=num(b.maxWounds,Math.max(1,b.wounds));
    if(a.ammoStock)b.ammoStock=supplies.stock(a);
    b.ap={head:4,body:4,arms:4,legs:4,...a.ap};
    b.tb=num(b.tb,bonus(b.t));
    b.sb=num(b.sb,bonus(b.s));
    b.dodge=num(b.dodge,b.ag-20);
    b.parry=num(b.parry,b.ws-20);
    b.command=num(b.command,b.fel-20);
    b.talents=Array.isArray(b.talents)?b.talents.join('、'):String(b.talents||'');
    b.weapons=(a.weapons?.length?a.weapons:[presets[0],presets[16]]).map(weapon);
    b.friends=(a.friends||(a.comrade?[a.comrade]:[])).map(friend);
    delete b.comrade;
    return b;
  }
  function sample() {
    return [
      actor({name:'伊莲娜',specialty:'武器专家',bs:42,dodge:34,init:10,wp:36,comrade:{name:'尤里',demeanour:'机警'}}),
      actor({name:'维克多',specialty:'军士',ws:38,command:45,init:7,comrade:{name:'马洛'},weapons:[presets[9],presets[18]]}),
      actor({name:'叛军枪手',side:'敌方',ap:{head:0,body:3,arms:3,legs:3},init:6,weapons:[presets[4],presets[16]]}),
      actor({name:'叛军先遣兵',side:'敌方',ap:{head:0,body:2,arms:2,legs:2},init:4,weapons:[presets[6],presets[17]]})
    ];
  }
  const alive = f => f.wounds<(f.tough?3:2);
  const close = f => alive(f) && f.distance<=5 && !f.barrier;
  const status = f => !alive(f)?'阵亡':!f.wounds?'健康':f.tough&&f.wounds===1?'轻伤':'负伤';
  const ready = f => alive(f)&&f.comm&&!f.fear&&!f.pinned;
  const active = (a,key) => a.friends.some(f=>ready(f)&&close(f)&&f.orders.includes(key));
  const aura = (units,a,key) => units.some(b=>!b.dead&&b.side===a.side&&b.sweep===key);
  function woundFriend(f,damage) {
    if (!alive(f)) return f.name+'已阵亡';
    if (f.orders.includes('cover') && damage<=3+f.cover)
      return f.name+' 的掩体挡下攻击（'+damage+' ≤ '+(3+f.cover)+'）';
    f.wounds++;
    f.days=alive(f)?7:0;
    f.treated=false;
    return f.name+' 受到命中，'+status(f);
  }
  function medicae(f,stat,input) {
    if (!alive(f)||!f.wounds||f.treated) throw Error('仅能为每次负伤的战友进行一次医疗检定');
    const t=test(stat,-10,input);
    f.treated=true;
    f.days=Math.max(0,f.days-t.dos);
    if (!f.days) f.wounds=0;
    return f.name+' · 医疗 −10，'+t.text+'，还需 '+f.days+' 天';
  }
  function inherit(a,key,t) {
    if (t.ok) return '';
    const iron=/钢铁纪律|Iron Discipline/i.test(a.talents);
    const brave=/临危不惧|Into the Jaws of Hell/i.test(a.talents);
    const names=[];
    for (const f of a.friends) {
      if (!alive(f) || (brave&&f.distance<=10) || (iron&&t.value%11!==0&&t.value!==100)) continue;
      f[key]=true;
      names.push(f.name);
    }
    return names.length?'；'+names.join('、')+(key==='fear'?' 按冲击 81–100 逃离':' 受压制，寻找掩体并停止行动'):'';
  }
  function pin(a,modifier,input,recover=false) {
    const t=test(a.wp,modifier+fatigue(a),input);
    if (!recover && !t.ok) a.pinned=true;
    if (recover && t.ok) a.pinned=false;
    return a.name+(recover?' 摆脱压制':' 压制检定')+' · '+t.text+'，'+(a.pinned?'受压制':'自由行动')+
      (!recover?inherit(a,'pinned',t):'');
  }
  function fear(a,level,gm=0,input,shockInput,combat=true) {
    const t=test(a.wp,-10*(level-1)+gm+fatigue(a),input);
    const shock=!t.ok&&combat?die(shockInput)+t.dof*10:0;
    const madness=t.dof>=3?roll(5):0;
    a.insanity+=madness;
    if (!t.ok) a.fear=true;
    return {shock,text:a.name+' 恐惧('+level+') · '+t.text+(shock?' · 冲击 '+(shock-t.dof*10)+' + '+t.dof*10+' = '+shock:'')+
      (madness?' · 疯狂点 +'+madness:'')+inherit(a,'fear',t)};
  }

  // Each Order spends the Comrade's actions, not those of the Guardsman (pp. 269–271).
  // id: [label, cost in half actions, require cohesion, rule, specialty order]
  const orders = {
    volley:['远程齐射',1,true,'本回合 BS 检定 +5。'],
    close:['近身作战',1,true,'近战形成人数优势，通常 WS +10。'],
    follow:['保持协同',1,true,'跟随本次移动，结束时仍须在 5 米内。'],
    cover:['寻找掩体',2,false,'至下次行动，仅当伤害超过掩体 AP + 3 才会负伤。'],
    move:['移动',1,false,'移动后手动更新距离及阻隔。'],
    fullMove:['全速移动',2,false,'移动后手动更新距离及阻隔。'],
    run:['奔跑',2,false,'负伤后无法奔跑。'],
    stand:['起身／登乘',1,false,'起身或登乘交通工具。'],
    disengage:['脱离近战',2,false,'安全离开近战。'],
    tactical:['战术推进',2,false,'沿掩体前进。'],
    steady:['稳定射击',2,true,'重射手 · 半／全自动射击的基础修正改为 +10。',true],
    hail:['弹雨倾泻',1,true,'武器专家 · 攻击的目标还需进行 +0 压制检定。',true],
    setup:['铺垫射击',1,true,'莱特林人 · 下一次远程攻击无法闪避。',true],
    shield:['监督者',2,true,'认证灵能者 · 命中转给战友，十位与个位相同时仍打中本人。',true],
    aide:['战场急救',1,false,'军医 · 可对战友身旁的伤员进行远程医疗，−10。',true],
    tech:['战地维修',2,false,'技术神甫 · 对战友身旁的目标进行远程科技使用，−10。',true],
    extinguish:['把火灭了！',2,false,'操作员 · 战友在车内时扑灭载具火灾。',true],
    gunner:['炮手',2,false,'操作员 · 驾驶时可命令战友操作车载武器，前往载具战结算。',true],
    sermon:['正义布道',2,false,'国教牧师 · 每遭遇一次，通讯范围内盟友下一轮可重掷伤害。',true]
  };
  function issue(a,f,id,cover=0) {
    const [label,cost,cohesion,note,special]=orders[id];
    if (!ready(f)) throw Error('战友必须存活、能通讯且未受压制或恐惧影响');
    if (cohesion&&!close(f)) throw Error('该命令要求协同。距离不得超过 5 米且无坚固阻隔');
    if (id==='run'&&f.wounds) throw Error('负伤的战友不能奔跑');
    if (id==='sermon'&&f.preached) throw Error('这位战友在本遭遇中已经执行过正义布道');
    if (f.used+cost>2) throw Error('战友本回合剩余动作不足');
    if (f.orders.includes(id) || (special&&a.orders.includes(id))) throw Error('本回合已经执行过此命令');
    f.used+=cost;
    f.orders.push(id);
    if (special) a.orders.push(id);
    if (id==='cover') f.cover=Math.max(0,num(cover));
    if (id==='sermon') f.preached=true;
    return a.name+' → '+f.name+' · '+label+(id==='cover'?' AP '+f.cover:'')+'。'+note;
  }
  const sweeps={covering:'掩护射击',get:'给我上！',snap:'清醒点！'};
  function sweep(units,a,id,score=a.command,gm=0,input) {
    if (a.sweep) throw Error('本回合已经发出横扫命令');
    const t=id==='covering'?null:test(score,gm+fatigue(a),input);
    a.sweep=t&&!t.ok?'failed':id;
    let note='';
    if (a.sweep==='snap') {
      units.filter(b=>b.side===a.side&&!b.dead).forEach(b=>b.friends.filter(f=>f.comm&&alive(f)).forEach(f=>{f.pinned=f.fear=false;}));
      note='通讯范围内友方战友解除压制与恐惧，后续回合可行动';
    }
    if (a.sweep==='get') note='远程齐射或近身作战支援的攻击伤害 +4';
    if (a.sweep==='covering') note='有协同战友的友方角色闪避 +10';
    return a.name+' · '+sweeps[id]+(t?' · '+t.text:'')+'。'+note;
  }
  function beginTurn(a) {
    a.sweep='';
    a.spent=0;
    a.acted=[];
    a.orders=[];
    a.friends.forEach(f=>{f.orders=[];f.used=0;});
  }
  function spend(a,key,cost,override=false) {
    if (!override && a.acted.includes(key)) throw Error('本回合已执行过这类动作');
    if (!override && a.spent+cost>(a.pinned?1:2)) throw Error('本回合剩余动作不足');
    a.spent+=cost;
    a.acted.push(key);
  }
  const modes = {
    single:['标准攻击',10,1],semi:['半自动',0,1],auto:['全自动',-10,1],
    swift:['迅捷攻击',0,1],lightning:['闪电攻击',-10,1],
    charge:['冲锋',20,2],all:['全力攻击',30,2],called:['指定攻击',-20,2],
    suppressSemi:['半自动压制',-20,2],suppressAuto:['全自动压制',-20,2],spray:['喷射',0,1]
  };
  const quality = {
    scatter:/散射|scatter/i,storm:/风暴|storm/i,twin:/双联|twin.linked/i,accurate:/精准|精确|\baccurate\b/i,
    tearing:/撕裂|tearing/i,unreliable:/不可靠|unreliable/i,reliable:/可靠|reliable/i,overheat:/过热|overheat/i,
    melta:/热熔|melta/i,heavy:/重型|heavy/i,pistol:/手枪|pistol/i,spray:/喷射|spray/i,blast:/爆炸|爆破|blast/i,
    variable:/可调功率|变动功率|variable/i,unbalanced:/不平衡|笨重|unbalanced|unwieldy/i,flame:/火焰|flame/i,
    thrown:/投掷|thrown/i
  };
  const has=(w,q)=>q==='reliable'&&w.grade===1?!w.cancelUnreliable:q==='unreliable'&&w.grade===-1?true:quality[q].test(w.qualities)||(q==='thrown'&&w.category==='Thrown');
  function reloadCost(w) {
    const duration=String(w.reload);
    if (/自由|free/i.test(duration)) return 0;
    const full=duration.match(/(\d*)\s*(?:全|整|full)/i);
    const half=/half|半/i.test(duration)?1:0;
    return ((full?2*(+full[1]||1):0)+half||2)*(has(w,'twin')?2:1);
  }
  function reload(a,w,loader,limit=2) {
    if (has(w,'thrown')) throw Error('投掷物为消耗品，请在管理装备中核对携带数量');
    const error=supplies.problem(a,w);
    if(error)throw Error(error);
    if (w.ammo>=w.clip) throw Error('弹匣已满');
    if (loader&&(!ready(loader)||!close(loader))) throw Error('装填手必须在协同状态下协助');
    const left=w.reloadLeft||reloadCost(w);
    const available=loader?Math.min(limit,2-loader.used):(a.pinned?1:2)-a.spent;
    if (available<1&&left) throw Error('本回合动作不足，请下回合继续装填');
    const used=Math.max(0,Math.min(left,available));
    if (loader) loader.used+=used;
    else {spend(a,'reload',used);a.aim=0;}
    w.reloadLeft=left-used;
    if (!w.reloadLeft) supplies.refill(a,w);
    return (loader?loader.name+' 协助 · ':'')+w.name+' · 装填'+(w.reloadLeft?'还需 '+w.reloadLeft+' 个半动作':'完成，'+w.ammo+' 发');
  }
  function modeList(w) {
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
  function plan(units,a,w,b,p) {
    const mode=p.mode, melee=w.melee, spray=mode==='spray', suppress=mode.startsWith('suppress');
    const auto=mode==='auto'||mode==='suppressAuto', semi=mode==='semi'||mode==='suppressSemi';
    const distance=Math.max(0,num(p.distance)), [zone,rangeMod]=band(w,distance);
    const [label,base,cost]=modes[mode], modifiers=[], notes=[];
    const add=(s,n)=>{if(n) modifiers.push([s,n]);};
    if(w.melee&&w.craftHit)add('武器工艺',w.craftHit);
    if (!modeList(w).includes(mode)) throw Error('武器不支持此攻击方式');
    const las=has(w,'variable')?num(p.las):0;
    const twin=has(w,'twin'),storm=has(w,'storm');
    const rate=melee?Math.max(1,bonus(a.ws)):w.rof[auto?2:semi?1:0];
    const usage=(twin||storm?2:1)*[1,2,4][las];
    const shots=melee||!w.clip?rate:Math.min(rate,Math.floor(w.ammo/usage));
    const ammo=melee||!w.clip?0:shots*usage;
    const steady=!suppress&&(semi||auto)&&active(a,'steady');
    const support=active(a,melee?'close':'volley');
    const setup=!melee&&active(a,'setup');
    const help=melee && p.helpless;
    const aimed=mode==='all'||spray?0:num(p.aim);
    const accurate=aimed>0&&has(w,'accurate');
    const extra=accurate&&!has(w,'heavy')&&!has(w,'pistol')&&!melee&&!semi&&!auto;
    let damage=las+(melee?num(a.sb):0)+num(p.damageMod);
    let pen=w.pen+num(p.penMod)+(las===2?2:0);
    if (support&&aura(units,a,'get')) { damage+=4; notes.push('给我上！伤害 +4'); }
    if (!melee&&has(w,'scatter')) {
      if (zone==='抵近'||zone==='近距') add('散射',10);
      damage+=zone==='抵近'?3:zone==='近距'?0:-3;
    }
    if (has(w,'melta')&&['抵近','近距'].includes(zone)) pen*=2;
    add(steady?'稳定射击':label,steady?10:base);
    if (!p.engaged) add(zone,rangeMod);
    add('瞄准',aimed);
    if (accurate) add('精准',10);
    if (twin) add('双联',20);
    if (support&&!melee) add('远程齐射',5);
    if (melee) add(support?'近身作战／围攻':'围攻',Math.max(support?10:0,num(p.gang)));
    if (a.prone&&melee) add('卧倒',-10);
    if (a.pinned&&!melee) add('压制',-20);
    add('疲劳',fatigue(a));
    if (p.unbraced&&has(w,'heavy')) add('未架设',-30);
    if (b.prone) add('目标卧倒',melee?10:zone==='抵近'?0:-10);
    if (b.stunned) add('目标震慑',20);
    if (b.acted.includes('guard')&&melee) add('防御姿态',-20);
    if (b.acted.includes('run')) add('目标奔跑',melee?20:-20);
    if (p.unaware) add('未察觉',30);
    if (p.dark) add('黑暗',melee?-20:-30);
    if (p.fog&&!melee) add('浓雾',-20);
    if (p.combat&&!melee) add('射入近战',-20);
    add('体型',num(p.size));
    add('天赋／装备',num(p.talent));
    add('GM',num(p.gm));
    const stat=melee?a.ws:a.bs,modifier=modifiers.reduce((sum,m)=>sum+m[1],0);
    if (mode==='charge') notes.push('先确认能直线冲刺至少 4 米');
    if (mode==='swift'||mode==='lightning') notes.push('需对应天赋');
    if (mode==='all') notes.push('下次行动前无法闪避或招架');
    if (setup) notes.push('铺垫射击，无法闪避');
    if (suppress) notes.push('45° 区内全体检定压制，随机分配命中');
    const jam=melee||spray?Infinity:las===2||has(w,'unreliable')||has(w,'overheat')?91:has(w,'reliable')?100:semi||auto?94:96;
    return {mode,label,melee,auto,semi,spray,suppress,zone,storm,twin,damage,pen:Math.max(0,pen),setup,help,
      extra,shots,ammo,cost:cost+(aimed===10?1:0),support,stat,modifier,modifiers,notes,jam,
      target:num(stat)+minmax(modifier,-60,60),area:spray||has(w,'blast')};
  }

  function damageRoll(w,ctx,t,p,manual,fate) {
    const formula=parseDamage(w.damage);
    const primitive=+(w.qualities.match(/(?:原始|primitive)\s*[(（](\d+)/i)?.[1]||10);
    const proven=+(w.qualities.match(/(?:可靠伤害|保底|proven)\s*[(（](\d+)/i)?.[1]||0);
    const extra=ctx.extra?Math.min(2,Math.floor(t.dos/2)):0;
    let fury=false, nine=false, total=0, replaced=false;
    const groups=[];
    for (let n=0;n<(ctx.help?2:1);n++) {
      const tearing=has(w,'tearing');
      const raw=Array.from({length:formula.count+(tearing?1:0)},()=>die(manual.shift(),10));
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
      const flat=formula.base+ctx.damage;
      total+=dice.reduce((sum,n)=>sum+n,flat);
      groups.push('['+dice.join('，')+']'+mod(flat)+(tearing?' 弃 '+discarded:''));
    }
    return {damage:Math.max(0,total),fury:fury&&!!p.fury,nine,
      text:groups.join(' + ')+(replaced?'（成功度替骰）':'')+' = '+Math.max(0,total)};
  }
  function soak(b,l,raw,pen,def) {
    let cover=0;
    if (def.cover>0 && def.parts.includes(part(l))) {
      cover=def.cover;
      if (raw.damage>cover) def.cover--;
    }
    const ap=Math.max(0,armour(b,l)-pen),tb=num(def.tb,b.tb);
    const net=Math.max(0,raw.damage-cover-ap-tb);
    const fury=net&&raw.fury?roll(5):0;
    const loss=net||(raw.fury&&raw.damage>cover?1:0);
    b.wounds-=loss;
    const crit=loss&&b.wounds<0?-b.wounds:0;
    return {loss,crit,fury,text:(cover?'掩体 '+cover+(cover>def.cover?'→'+def.cover:'')+'，':'')+
      '有效甲 '+ap+'，TB '+tb+'，失去 '+loss+' 伤势'+
      (raw.fury?' · 正义之怒'+(fury?' '+fury:loss?' 穿透 1':' 被掩体阻挡'):'')+(crit?' · 累计致命伤 '+crit:'')};
  }
  function defend(units,b,ctx,p,count,lines) {
    const r=p.reaction;
    if (!count || !['dodge','parry'].includes(r)) return count;
    if (b.reactions<1||b.acted.includes('all')||b.stunned||p.helpless||p.unaware||ctx.setup||
      (r==='parry'&&!ctx.melee)||p.friendId) {
      lines.push(b.name+' 无法使用所选防御反应');
      return count;
    }
    const covering=r==='dodge'&&aura(units,b,'covering')&&b.friends.some(f=>f.comm&&close(f));
    const t=test(b[r],num(p.reactMod)+(b.prone?-20:0)+fatigue(b)+(covering?10:0),p.reactRoll);
    b.reactions--;
    b.aim=0;
    const avoid=Math.min(count,t.dos*(ctx.storm?2:1));
    lines.push(b.name+(r==='dodge'?' 闪避':' 招架')+(covering?'（掩护射击 +10）':'')+' · '+t.text+'，抵消 '+avoid+' 击');
    return count-avoid;
  }
  function allocation(units,b,p,ctx,count) {
    const list=[{b,p,count}];
    for (const x of p.extras||[]) {
      const u=units.find(u=>u.id===x.id&&!u.dead);
      if (!u || list.some(v=>v.b===u)) continue;
      const n=ctx.area?count:ctx.suppress?0:minmax(Math.floor(num(x.count)),0,Math.max(0,list[0].count-1));
      if (!ctx.area) list[0].count-=n;
      list.push({b:u,p:{...x,parts:p.parts},count:n});
    }
    if (ctx.suppress) {
      list[0].count=0;
      for (let i=0;i<count;i++) list[roll(list.length)-1].count++;
    }
    return list;
  }
  // Mutates units. Browser calls this on a draft so a bad die never spends ammunition or actions.
  function attack(units,a,w,b,p) {
    const c=plan(units,a,w,b,p);
    if (!p.override) {
      if (a.dead||a.stunned||a.fatigue>a.tb) throw Error('当前单位无法行动');
      if (c.zone==='超出射程') throw Error('超出有效射程');
      if (w.jammed || w.hot) throw Error('先排除卡壳或等待武器冷却');
      if (has(w,'heavy')&&p.unbraced&&(c.auto||c.semi)) throw Error('重武器未架设时不能连射');
    }
    if (!c.shots) throw Error(has(w,'thrown')?'投掷物已用完':'弹药不足，请先装填或切换功率');
    spend(a,'attack',c.cost,p.override);
    if (c.mode==='all') a.acted.push('all');
    a.aim=0;
    w.ammo-=c.ammo;
    if (c.setup) a.friends.forEach(f=>{f.orders=f.orders.filter(o=>o!=='setup');});
    const lines=[a.name+' → '+b.name+' · '+w.name+' / '+c.label+(c.ammo?' · 耗弹 '+c.ammo+'，余 '+w.ammo:'')];
    const critical=[];
    let hits=0;
    const t=c.help?{ok:true,dos:bonus(a.ws),value:null,text:'无助目标，近战自动命中 · 成功 '+bonus(a.ws)+' 级'}
      :c.spray?{ok:true,dos:0,value:null,text:'喷射锥形区 · 目标检定敏捷'}:test(c.stat,c.modifier,p.roll);
    lines.push(t.text);
    // IG01 pp. 172, 255. Reliable limits jams, but does not remove the automatic miss.
    if (!c.melee&&!c.spray&&t.value>=96) {
      t.ok=false;
      lines[lines.length-1]='D100 '+t.value+' / '+t.target+' · 远程自动未命中';
    }
    if (!c.spray&&t.value>=c.jam) {
      if(w.grade===2){lines.push('最高工艺 · 本次未命中，不发生卡壳或过热');return {lines,critical};}
      w.hot=has(w,'overheat');
      w.jammed=!w.hot;
      lines.push(w.hot?'过热，武器需冷却。丢弃或按规则对持械臂结算伤害':'武器卡壳，需排障');
      return {lines,critical};
    }
    if (t.ok) {
      hits=c.suppress?1+Math.floor(t.dos/2):c.auto||c.mode==='lightning'?t.dos:
        c.semi||c.mode==='swift'?1+Math.floor(Math.max(0,t.dos-1)/2):1;
      hits=c.storm?Math.min((c.auto||c.semi)?c.shots:2,hits*2):Math.min(c.shots,hits);
      if (c.twin&&t.dos>=2) hits++;
    } else if (c.area) {
      lines.push('爆炸偏移 · 方向 D10 '+roll(10)+'，距离 D5 '+roll(5)+' 米。由 GM 按新落点判定受影响者');
    }
    const first=c.mode==='called'?p.called:c.spray?'body':location(t.value||roll());
    if (!c.spray) lines.push(hits?'初始命中 '+hits+' 击 · '+locations[first]:'未命中');
    const manual=String(p.damageRolls||'').trim().split(/[\s,，、]+/).filter(Boolean), fate={used:false};
    const targets=allocation(units,b,p,c,hits);
    const coverLeft={};
    for (const entry of targets) {
      const u=entry.b, d=entry.p;
      if (c.suppress||active(a,'hail')) lines.push(pin(u,c.suppress?(c.auto?-20:-10):0,d.pinRoll));
      if (!entry.count) continue;
      const def={cover:c.melee||c.spray?0:num(d.cover),parts:d.parts||['body','leg'],tb:num(d.tb,u.tb)};
      const direct=u.friends.find(f=>f.id===d.friendId&&!close(f)&&alive(f));
      const candidates=u.friends.filter(close);
      const double=t.value&&(t.value%11===0||t.value===100);
      const guard=candidates.find(f=>ready(f)&&f.orders.includes('shield'));
      const companion=direct||guard||candidates.find(f=>f.id===d.divert)||candidates[0];
      const transfer=direct?entry.count:c.area||d.divert==='none'?0:guard?(double?0:entry.count):double&&companion?1:0;
      const remaining=defend(units,u,c,d,entry.count,lines);
      let actual=remaining;
      if (c.spray&&actual>0) {
        const ag=test(u.ag,fatigue(u),d.agRoll);
        lines.push(u.name+' 敏捷 · '+ag.text);
        if (ag.ok) actual=0;
      }
      const areaFriends=c.area&&d.divert!=='none'?candidates:[];
      const redirected=Math.min(actual,Math.max(0,transfer-(entry.count-remaining)));
      for (let i=0;i<Math.max(actual,areaFriends.length?1:0);i++) {
        const raw=damageRoll(w,c,t,p,manual,fate);
        if (c.spray&&w.grade!==2&&raw.nine&&!has(w,'reliable')) {w.jammed=true;lines.push('喷射伤害骰出现 9，武器卡壳');}
        if (!i) for (const f of areaFriends) lines.push('范围命中 · '+woundFriend(f,raw.damage));
        if (i>=actual) continue;
        if (i<redirected) {
          lines.push((direct?'单独瞄准战友':guard?'监督者':'双数转移')+' · '+raw.text+' · '+woundFriend(companion,raw.damage));
          continue;
        }
        const l=hitLocation(first,i,!!p.left);
        const result=soak(u,l,raw,c.pen,def);
        lines.push(u.name+' · '+locations[l]+' '+raw.text+'，'+result.text+'，剩余 '+u.wounds);
        if (has(w,'flame')) lines.push(u.name+' 另作敏捷检定，失败则着火');
        for (const key of ['fury','crit']) if (result[key]) critical.push({who:u.name,kind:key==='fury'?'正义之怒':'致命伤',
          id:'crit-'+w.type+'-'+part(l),value:result[key]});
      }
      if (num(d.cover)&&!c.spray&&!c.melee) coverLeft[u.id]=def.cover;
    }
    return {lines,critical,coverLeft};
  }
  const trade=['普遍','充裕','丰富','普及','一般','匮乏','稀有','非常稀有','极度稀有','几乎唯一','唯一'];
  function logistics(p) {
    const base=30-num(p.rarity)*10+num(p.troops)*10;
    const special=base>30?'自动取得':base< -60?'需 GM 特批':'';
    const total=num(p.rating,10)+base+num(p.service)+num(p.front)+num(p.war)+(p.kit?20:0)+num(p.craft)+10*num(p.exchange)+num(p.gm);
    if (special) return {base,special,total,text:special};
    const roll=test(total,0,p.input);
    const clips=roll.ok && ['weapon','ammo'].includes(p.itemType) ? roll.dos+Number(p.itemType==='ammo') : 0;
    return {base,special,total,clips,text:roll.text+(clips?' · '+(p.itemType==='weapon'?'随武器配发':'领取')+clips+' 个弹匣':'')};
  }
  return {minmax,num,mod,roll,die,clone,uid,bonus,test,locations,part,armour,location,hitLocation,parseDamage,
    presets,weapon,friend,actor,sample,alive,close,status,ready,active,woundFriend,medicae,pin,fear,
    orders,issue,sweeps,sweep,beginTurn,spend,modes,has,reloadCost,reload,modeList,band,plan,soak,attack,trade,logistics};
})();
if (typeof module!=='undefined'&&module.exports) module.exports=OWRules;
