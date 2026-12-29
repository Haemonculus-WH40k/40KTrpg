'use strict';

const get = id => document.getElementById(id);
const rt = new URLSearchParams(location.search).get('system') === 'roguetrader';
const system = rt ? 'roguetrader' : 'deathwatch';
const title = rt ? '行商浪人' : '死亡守望';
const key = '40ktrpg.battle.v1.' + system;
const parry = rt ? '招架' : '格挡';
const names = {head:'头部',body:rt?'躯干':'身体',arm:'手臂',leg:'腿部'};
const escapeText = value => String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const die = sides => Math.floor(Math.random() * sides) + 1;
const signed = n => n >= 0 ? '+' + n : String(n);
const pad = n => String(n).padStart(2,'0');
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));
const value = id => Number(get(id).value);
const degrees = (target, roll) => Math.max(0,Math.floor((target-roll)/10));

// Core VIII (Deathwatch) and IX, tables 9-5 / 9-6 (Rogue Trader).
const sequences = {
  head:['head','head','arm','body','arm','body'],
  arm: ['arm','arm','body','head','body','arm'],
  body:['body','body',rt?'arm':'head','head','arm','body'],
  leg: ['leg','leg',rt?'body':'leg','arm','head','body']
};
function locationOf(roll) {
  const n = Number(pad(roll % 100).split('').reverse().join('')) || 100;
  if (n <= 10) return ['head',''];
  if (n <= 30) return ['arm',n<=20?'右':'左'];
  if (n <= 70) return ['body',''];
  return ['leg',(n<=85)===rt?'右':'左'];
}

const types={I:"冲击",E:"能量",X:"爆炸",R:"撕裂"};
const typeChoices=Object.entries(types).map(([k,v])=>[k,k+" · "+v]);
const rules = rt ? [[35,'穿甲'],[83,'先攻'],[86,'动作与多发命中'],[95,'半自动'],[103,'命中与伤害'],[109,'卡壳'],[111,'受伤']]
                 : [['topic038-h0008','第 VIII 章 · 战斗'],['topic038-h0005','第 V 章 · 军械库']];
document.title = title + ' · 战斗终端';
get('systemName').textContent = title;
get('designation').textContent = (rt ? 'ROGUE TRADER' : 'DEATHWATCH') + '  /  ORDO BELLI';
get(system).setAttribute('aria-current','page');
get('book').href = '../'+system+'/index.html';
get('tables').href = '../tables/index.html?system='+system;
get('sources').innerHTML = rules.map(([page,caption]) =>
  `<a target="_blank" rel="noopener" href="../${system}/content/${rt?'core-bookmark':''}${page}.html">${caption} ↗</a>`).join('');
get('limits').textContent = '依本地《'+title+'》核心书中文版本，处理单目标个人战斗。'+
  (rt?'星舰、载具及舰队战另查规则。':'虫群与小队模式另查规则。')+
  '使用普通武器卡壳范围。掩体、特殊武器品质、动作与反应次数、弹药、天赋及致命伤效果由 GM 裁定。负承伤表示累积致命伤。';

function options(pairs,chosen) {
  return pairs.map(([k,v])=>`<option value="${escapeText(k)}" ${String(k)===String(chosen)?'selected':''}>${escapeText(v)}</option>`).join('');
}
function select(id,label,pairs,chosen,wide='') {
  return `<label class="${wide}">${label}<select id="${id}">${options(pairs,chosen)}</select></label>`;
}
function number(id,label,n,min=0,max=200,optional=false) {
  return `<label>${label}<input type="number" id="${id}" min="${min}" max="${max}" value="${n}" ${optional?'placeholder="自动"':'required'}></label>`;
}
const textField = (id,label,n,wide='') =>
  `<label class="${wide}">${label}<input id="${id}" value="${escapeText(n)}" maxlength="40" pattern=".*\\S.*" required></label>`;
function blank() {
  return {id:0,name:'',init:0,ag:30,ws:30,bs:30,sb:3,tb:3,hp:12,max:12,dodge:15,bonus:0,
          head:2,body:2,arm:2,leg:2,gun:'自定义枪械',gunType:'I',nd:1,add:3,pen:0,semi:3,full:0,
          blade:'自定义近战武器',bladeType:'R',md:1,madd:0,mpen:0,reacted:false,allout:false};
}
const empty = () => ({round:1,actor:0,units:[],logs:[],demo:false,nextId:1});
function demo() {
  const first = {...blank(),id:1,name:rt?'舰桥卫士':'杀戮小队战士',init:12,ag:40,bs:45,ws:45,dodge:40,
    sb:rt?3:8,tb:rt?3:8,hp:rt?14:20,max:rt?14:20,head:4,arm:4,body:6,leg:4,
    gun:'演练步枪',add:rt?3:5,pen:2,full:6,blade:'战斗刀',madd:2};
  const second = {...blank(),id:2,name:rt?'虚空海盗':'异端哨兵',init:8,gun:'演练手枪',blade:'短刀'};
  return {...empty(),units:[first,second],actor:1,nextId:3,demo:true};
}
const find = id => state.units.find(u=>u.id===id);
const actor = () => find(state.actor);
let state;
try {
  state = JSON.parse(localStorage.getItem(key));
  if (!Array.isArray(state?.units) || !Array.isArray(state.logs)) state=null;
  if (state) {
    state.logs=state.logs.filter(item=>typeof item==='string').slice(0,50);
    if (!Number.isSafeInteger(state.round)||state.round<1||state.round>1e9) state.round=1;
    // Restore the same bounds used in the unit editor before doing any rolls.
    const bounds={
      init:[-99,999],bonus:[-99,99],max:[1,9999],hp:[-99999,9999],
      semi:[0,100],full:[0,100],nd:[1,10],md:[1,10],add:[-99,999],madd:[-99,999]
    };
    const ids=new Set();
    if (!Number.isSafeInteger(state.nextId)||state.nextId<1||state.nextId>1e9) state.nextId=1;
    const schema=blank();
    state.units=state.units.filter(unit=>unit&&typeof unit==='object'&&!Array.isArray(unit)).map(unit=>{
      const safe={...schema};
      for (const [name,defaultValue] of Object.entries(schema)) {
        const x=unit[name];
        if (typeof defaultValue==='number'?Number.isSafeInteger(x):typeof x===typeof defaultValue) safe[name]=x;
      }
      for (const k of Object.keys(schema)) {
        if (k!=='id'&&typeof schema[k]==='number') safe[k]=clamp(safe[k],...(bounds[k]||[0,200]));
      }
      if (safe.id<1||safe.id>1e9||ids.has(safe.id)) safe.id=state.nextId;
      state.nextId=Math.max(state.nextId,safe.id+1);
      ids.add(safe.id);
      for (const k of ['bladeType','gunType']) if (!Object.hasOwn(types,safe[k])) safe[k]=schema[k];
      return safe;
    });
    if (!ids.has(state.actor)) state.actor=state.units[0]?.id||0;
  }
} catch { state=null; }
state ??= demo();
const undo = [];
let preview = null;
function save() {
  try {
    localStorage.setItem(key,JSON.stringify(state));
    get('save').textContent = (state.demo?'演练数据 · ':'') + '已存本机';
  } catch { get('save').textContent = '无法存档，仅本次有效'; }
}
function change(action) {
  undo.push(JSON.stringify(state));
  if (undo.length>40) undo.shift();
  action();
  render();
}
function log(msg) {
  state.logs.unshift('第 '+state.round+' 轮　'+msg);
  state.logs.length = Math.min(50,state.logs.length);
}
function startTurn(index) {
  if (!state.units.length) {state.actor=0;return;}
  if (index>=state.units.length) {
    index=0;
    state.round++;
    state.units.forEach(u=>u.reacted=false);
  }
  const unit=state.units[index];
  state.actor=unit.id;
  unit.allout=false;
}
function render() {
  save();
  get('round').textContent='第 '+pad(state.round)+' 轮';
  get('undo').disabled=!undo.length;
  for (const id of ['next','sort','initiative']) get(id).disabled=!state.units.length;
  get('roster').innerHTML=state.units.map((u,i)=>{
    const active=u.id===state.actor;
    return `<div class="unit ${active?'active':''}" data-unit="${u.id}">
      <button class="name" data-action="choose" aria-pressed="${active}">
        <span class="init">${u.init}</span>
        <span><strong>${active?'▸ ':''}${escapeText(u.name)}</strong>
        <span class="unitInfo ${u.hp<0?'warn':''}">承伤 ${u.hp} / ${u.max}${u.allout?' · 禁止防御':u.reacted?' · 已反应':''}</span></span>
      </button>
      <div class="cluster">
        <button data-action="edit">编辑</button>
        <button data-action="up" aria-label="上移" ${!i?'disabled':''}>↑</button>
        <button data-action="down" aria-label="下移" ${i===state.units.length-1?'disabled':''}>↓</button>
      </div>
      <div class="bar"><span style="width:${clamp(u.hp/u.max*100,0,100)}%"></span></div>
    </div>`;
  }).join('');
  get('logs').innerHTML=state.logs.map(msg=>`<li>${escapeText(msg)}</li>`).join('') ||
    '<li>确认结算后，此处保留最近 50 条记录。可撤销本次打开后的操作。</li>';
  drawAttack();
  const active=get('roster').querySelector('.active');
  if (active) {
    const list=get('roster');
    const bounds=list.getBoundingClientRect();
    const entry=active.getBoundingClientRect();
    if (entry.bottom>bounds.bottom) list.scrollTop+=entry.bottom-bounds.bottom;
    else if (entry.top<bounds.top) list.scrollTop-=bounds.top-entry.top;
  }
}
get('roster').onclick = e => {
  const button=e.target.closest('button');
  if (!button) return;
  const u=find(Number(button.closest('.unit').dataset.unit));
  const act=button.dataset.action;
  if (act==='edit') return edit(u);
  if (act==='choose') {
    if (u!==actor()) change(()=>{state.actor=u.id;});
    return;
  }
  change(()=>{
    const i=state.units.indexOf(u);
    state.units.splice(i,1);
    state.units.splice(i+(act==='up'?-1:1),0,u);
  });
};
get('undo').onclick=()=>{if(undo.length){state=JSON.parse(undo.pop());render();}};
get('reset').onclick=()=>change(()=>{state=empty();});
get('next').onclick=()=>change(()=>{
  startTurn(state.units.indexOf(actor())+1);
  log(actor().name+' 开始行动');
});
function sortUnits() {
  state.units.sort((a,b)=>b.init-a.init||b.ag-a.ag);
  for (let i=0;i<state.units.length;) {
    const unit=state.units[i];
    let end=i+1;
    while(end<state.units.length&&state.units[end].init===unit.init&&state.units[end].ag===unit.ag) end++;
    if (end-i>1) {
      // Re-roll only tied groups until each tie breaks.
      const resolve=units=>{
        if (units.length<2) return units;
        const groups=Array.from({length:10},()=>[]);
        for (const u of units) groups[10-die(10)].push(u);
        return groups.flatMap(resolve);
      };
      state.units.splice(i,end-i,...resolve(state.units.slice(i,end)));
    }
    i=end;
  }
  state.actor=state.units[0].id;
}
get('sort').onclick=()=>change(sortUnits);
get('initiative').onclick=()=>change(()=>{
  for (const u of state.units) u.init=die(10)+Math.floor(u.ag/10)+u.bonus;
  sortUnits();
  log('先攻　'+state.units.map(u=>u.name+' '+u.init).join(' · '));
});


get('add').onclick=()=>edit(blank());
get('close').onclick=()=>get('unit').close();
function edit(u) {
  const existing=!!u.id;
  const fields=(rows)=>rows.map(([id,name,min,max])=>number('u_'+id,name,u[id],min,max)).join('');
  get('editTitle').textContent=existing?'管理单位':'添加单位';
  get('fields').innerHTML=`
    <h3>身份与行动</h3>
    <div class="grid">
      ${textField('u_name','单位名称',u.name,'double')}
      ${fields([['init','先攻总值',-99,999],['bonus','投先攻修正',-99,99],['hp','剩余承伤',-99999,9999],['max','承伤上限',1,9999],['ag','敏捷 Ag'],['dodge','闪避检定值'],['ws','近战 WS'],['bs','射击 BS'],['sb','力量加值 SB'],['tb','坚韧加值 TB']])}
      ${select('u_reacted','本轮反应',[[0,'未用'],[1,'已用']],Number(u.reacted))}
      ${select('u_allout','全力攻击限制',[[0,'无'],[1,'禁止防御']],Number(u.allout))}
    </div>
    <p class="note">SB、TB、闪避均填写最终值，未训练闪避请自行折半。先攻总值用于手动排序，投先攻时会覆盖。</p>
    <h3>部位护甲 AP</h3>
    <div class="grid">${fields(Object.entries(names))}</div>
    <h3>远程武器</h3>
    <div class="grid">
      ${textField('u_gun','名称',u.gun,'double')}
      ${fields([['semi','半自动发数',0,100],['full','全自动发数',0,100],['nd','伤害 d10 数',1,10],['add','伤害修正',-99,999],['pen','穿透 Pen']])}
      ${select('u_gunType','伤害类型',typeChoices,u.gunType)}
    </div>
    <p class="note">不支持的连射方式填 0。弹药不足可在攻击时下调发数。</p>
    <h3>近战武器</h3>
    <div class="grid">
      ${textField('u_blade','名称',u.blade,'wide')}
      ${fields([['md','伤害 d10 数',1,10],['madd','修正（不含 SB）',-99,999],['mpen','穿透 Pen']])}
      ${select('u_bladeType','伤害类型',typeChoices,u.bladeType)}
    </div>`;
  get('u_max').onchange=()=>{
    if (value('u_hp')===u.max && get('u_max').validity.valid) get('u_hp').value=value('u_max');
  };
  get('remove').hidden=!existing;
  get('remove').onclick=()=>change(()=>{
    const index=state.units.indexOf(u);
    state.units.splice(index,1);
    log(u.name+' 离场');
    if (state.actor===u.id) startTurn(index);
    get('unit').close();
  });
  get('edit').onsubmit=e=>{
    e.preventDefault();
    const row={};
    for (const key in blank()) {
      if (key==='id') continue;
      const field=get('u_'+key);
      row[key]=typeof u[key]==='string'?field.value.trim():typeof u[key]==='boolean'?!!Number(field.value):Number(field.value);
    }
    change(()=>{
      Object.assign(u,row);
      if (!existing) {
        u.id=state.nextId++;
        state.units.push(u);
        if (!state.actor) state.actor=u.id;
        log(u.name+' 加入遭遇');
      }
      get('unit').close();
    });
  };
  get('unit').showModal();
  get('unit').scrollTop=0;
  get('u_name').focus();
}

const modes={
  single:[rt?'基础射击':'标准射击',0,'半动作'],
  melee:[rt?'基础近战':'标准近战',0,'半动作'],
  semi:[rt?'半自动点射':'半自动射击',10,'全动作'],
  full:[rt?'全自动扫射':'全自动射击',20,'全动作'],
  called:['指定部位',-20,'全动作'],
  charge:['冲锋',10,'全动作'],
  allout:[rt?'全力一击':'全力攻击',20,'全动作']
};
function drawAttack() {
  preview=null;
  const u=actor();
  if (state.units.length<2) {
    get('combat').innerHTML=`<h2>部署作战单位</h2><p class="note">${u?'再加入一个单位，即可为行动者指定目标。':'先添加双方单位，或载入两名演练单位体验战斗。'}</p>
      <div class="cluster sub"><button class="primary" id="create">＋ 添加单位</button>${u?'':'<button id="demo">载入演练</button>'}</div>`;
    get('create').onclick=get('add').onclick;
    if (!u) get('demo').onclick=()=>change(()=>{state=demo();});
    return;
  }
  const targets=state.units.filter(other=>other!==u);
  get('combat').innerHTML=`<div class="line">
    <h2>${escapeText(u.name)}　<small>WS ${u.ws}　BS ${u.bs}</small></h2>
    <div class="cluster"><a target="_blank" rel="noopener" href="${get('tables').href}&amp;id=${rt?'core-bookmark84-1':'topic038-h0008-1'}">动作表 ↗</a><button id="manage">属性与武器</button></div></div>
    <form id="attack">
      <div class="grid sub">
        ${select('weapon','01　武器',[['gun','远程 · '+u.gun],['blade','近战 · '+u.blade]],'gun','double')}
        ${select('mode','02　攻击方式',[],null,'double')}
        ${select('target','03　攻击目标',targets.map(o=>[o.id,o.name+' · 承伤 '+o.hp]),targets[0].id,'double')}
        ${select('defense','目标反应',[],null,'double')}
      </div>
      <div class="grid" id="situation"></div>
      <div class="hint" id="targetInfo"></div>
      <div class="grid sub">
        ${select('aim','已完成瞄准',[[0,'无'],[10,'半动作 +10'],[20,'全动作 +20']],0)}
        ${number('mod','其他命中修正',0,-999,999)}
        ${number('toHit','攻击 d100','',1,100,true)}
        ${number('defRoll','防御 d100','',1,100,true)}
      </div>
      <div class="summary line"><div><strong id="chance"></strong><div class="hint" id="damageInfo"></div></div>
        <button class="primary" id="roll">掷骰判定</button>
      </div>
      <p class="note">骰点留空自动掷骰，00 请填 100。判定后可修改各发伤害，确认前不会扣血。</p>
    </form>
    <form id="preview" aria-live="polite"></form>`;
  get('manage').onclick=()=>edit(u);
  get('attack').onsubmit=rollAttack;
  get('attack').oninput=e=>{
    if (e.target.id==='weapon') setupModes();
    else if (['mode','target','defense'].includes(e.target.id)) situation(e.target.id);
    update();
  };
  setupModes();
  update();
}
const melee = () => get('weapon').value==='blade';
const mode = () => get('mode').value;
const target = () => find(value('target'));
const burst = () => ['semi','full'].includes(mode());
function setupModes() {
  const choices=melee()?['melee','charge','allout','called']:['single','semi','full','called'].filter(k=>!['semi','full'].includes(k)||actor()[k]);
  get('mode').innerHTML=options(choices.map(k=>{
    const [name,bonus,cost]=modes[k];
    return [k,name+'　'+signed(bonus)+' · '+cost];
  }),choices[0]);
  situation('weapon');
}
function situation(trigger) {
  const t=target(), u=actor();
  if (trigger!=='defense') {
    const choices=[['none','不防御']];
    if (!t.allout) {
      choices.push(['dodge','闪避 · '+t.dodge]);
      if (melee()) choices.push(['parry',parry+' · WS '+t.ws]);
    }
    get('defense').innerHTML=options(choices,trigger==='mode'?get('defense').value:'none');
  }
  const def=get('defense').value;
  get('defRoll').disabled=def==='none';
  if (def==='none') get('defRoll').value='';
  const preserve=(id,defaultValue,reset)=>!reset&&get(id)?get(id).value:defaultValue;
  const newMode=['mode','weapon'].includes(trigger);
  const newTarget=trigger==='target';
  const settings=[
    !melee()?select('range','射程距离',[[0,'常规'],[30,'贴身 +30'],[10,'近距 +10'],[-10,'远距 −10'],[-30,'极远 −30']],preserve('range',0,newTarget)):'',
    burst()?number('shots','发数',preserve('shots',u[mode()],newMode),1,u[mode()]):'',
    mode()==='called'?select('called','指定部位',Object.entries(names),preserve('called','head',newMode)):'',
    number('tb','目标 TB',preserve('tb',t.tb,newTarget),0,200),
    number('extra','每发伤害修正',preserve('extra',0,false),-999,999),
    def!=='none'?number('defMod','防御修正',preserve('defMod',0,newTarget),-60,60):''
  ];
  get('situation').innerHTML=settings.join('');
  get('targetInfo').textContent = [
    t.allout?'目标全力攻击后无法防御':t.reacted?'本轮已反应，再次防御须有额外反应':'',
    mode()==='allout'?'下回合开始前无法防御':'',
    mode()==='charge'?'至少 4 米，最后 4 米直线移动':'',
    def==='parry'?'须装备能'+parry+'的武器':''
  ].filter(Boolean).join(' · ');
}
function stats() {
  const u=actor();
  const mod=clamp(modes[mode()][1]+value('aim')+value('mod')+(melee()?0:value('range')),-60,60);
  const base=melee()?u.ws:u.bs;
  return {
    base,mod,threshold:base+mod,
    dice:melee()?u.md:u.nd,
    add:(melee()?u.madd+u.sb:u.add)+value('extra'),
    pen:melee()?u.mpen:u.pen,
    type:melee()?u.bladeType:u.gunType,
    tb:value('tb')
  };
}
function update() {
  preview=null;
  get('preview').innerHTML='';
  const s=stats();
  get('chance').textContent=`${melee()?'WS':'BS'} ${s.base} ${signed(s.mod)}　检定值 ${s.threshold}`;
  get('damageInfo').textContent=`${s.dice}d10${signed(s.add)}${melee()?'（含 SB）':''} ${s.type} · 穿透 ${s.pen}`+
    (melee()?'':` · ${burst()?94:96}–00 卡壳`);
}


function rollAttack(event) {
  event.preventDefault();
  const s=stats(), t=target();
  const roll=value('toHit')||die(100);
  const jam=!melee()&&roll>=(burst()?94:96);
  const success=!jam&&roll<=s.threshold;
  const dos=degrees(s.threshold,roll);
  const rate=burst()?value('shots'):1;
  const hits=success?Math.min(rate,1+Math.floor(dos/(mode()==='semi'?2:1))):0;
  let stopped=0;
  let summary=`攻击 ${pad(roll)} / ${s.threshold}　`+(jam?'卡壳，未命中':success?`成功度 ${dos} · 命中 ${hits} 发`:'未命中');
  const defense=get('defense').value;
  const reacted=hits>0&&defense!=='none';
  if (reacted) {
    const defRoll=value('defRoll')||die(100);
    const dodge=defense==='dodge';
    const defTarget=(dodge?t.dodge:t.ws)+value('defMod');
    if (defRoll<=defTarget) stopped=Math.min(hits,1+degrees(defTarget,defRoll));
    summary+=`　${dodge?'闪避':parry} ${pad(defRoll)} / ${defTarget} · 抵消 ${stopped} 发`;
  }
  const [first,side]=mode()==='called'?[get('called').value,'']:locationOf(roll);
  const positions=Array.from({length:hits-stopped},(_,i)=>sequences[first][Math.min(i,5)]);
  preview={s,reacted,dos,summary,positions};
  const inputs=positions.map((part,i)=>{
    const dice=Array.from({length:s.dice},()=>die(10)).join(' ');
    const displayNames=Object.entries(names).map(([k,v])=>[k,i===0&&k===first&&side?side+(k==='leg'?'腿':'臂'):v]);
    return `<div class="grid sub">
      ${select('part'+i,`第 ${i+1} 发`,displayNames,part)}
      <label>${s.dice} × d10<input id="dice${i}" required value="${dice}" maxlength="60" autocomplete="off"></label>
      ${number('ap'+i,'护甲 AP',t[part],0,999)}
      ${number('adj'+i,'额外伤害',0,-999,9999)}
      <strong id="loss${i}"></strong>
    </div><div class="hint" id="detail${i}"></div>`;
  }).join('');
  get('preview').innerHTML=`<div class="sub line"><h2>待确认</h2><button id="cancel" type="button">放弃本次</button></div>
    <strong>${summary}</strong>
    ${inputs?`<div class="note">逐发计算伤害，多枚骰点用空格分开。可改部位、护甲和额外伤害。</div>
      ${dos>1?select('replace','以成功度提高一粒伤害骰的最低值',[[-1,'不替换'],...positions.map((_,i)=>[i,'第 '+(i+1)+' 发 · 最低骰提高至 '+dos])],rt?-1:0):''}
      ${inputs}
      <div id="fury" class="note warn"></div>`:''}
    <div class="line summary"><strong id="total"></strong><button id="apply" class="gold">确认结算</button></div>`;
  get('cancel').onclick=update;
  get('preview').oninput=e=>{
    const id=e.target.id;
    if (id.startsWith('part')) get('ap'+id.slice(4)).value=t[e.target.value];
    compute();
  };
  get('preview').onsubmit=commit;
  compute();
  get('preview').scrollIntoView({block:'nearest'});
}
function compute() {
  const {s,positions,dos}=preview;
  let total=0, valid=true;
  const fury=[],details=[];
  for (let i=0;i<positions.length;i++) {
    const raw=get('dice'+i).value.trim().split(/[\s,，、]+/);
    if (raw.length!==s.dice||raw.some(val=>!/^([1-9]|10)$/.test(val))) {
      valid=false;
      get('loss'+i).textContent='—';
      get('detail'+i).textContent=`请填 ${s.dice} 个 1 至 10 的整数`;
      continue;
    }
    const dice=raw.map(Number);
    if (dice.includes(10)) fury.push(i+1);
    const increase=get('replace')&&value('replace')===i?Math.max(0,dos-Math.min(...dice)):0;
    const attack=dice.reduce((a,b)=>a+b,0)+s.add+increase+value('adj'+i);
    const armour=Math.max(0,value('ap'+i)-s.pen);
    const damage=Math.max(0,attack-armour-s.tb);
    total+=damage;
    get('loss'+i).textContent='扣 '+damage;
    get('detail'+i).textContent=`${types[s.type]}伤害 ${attack}${increase?'（成功度提高 '+increase+'）':''} − 剩余护甲 ${armour} − TB ${s.tb}`;
    const critical=total-target().hp;
    if (damage>0 && critical>0 && valid) {
      const part=get('part'+i).value;
      const link=document.createElement('a');
      const damageType=['E','X','I','R'].indexOf(s.type)+1;
      const where=['arm','body','head','leg'].indexOf(part)+1;
      const table=rt?'core-bookmark111-'+((damageType-1)*4+where-1):'topic036-'+damageType+'-'+where;
      const missing=rt&&damageType===1&&where===1;
      link.href=missing?'../roguetrader/content/core-bookmark111.html':get('tables').href+'&id='+table;
      link.target='_blank';
      link.rel='noopener';
      link.textContent=`　累计致命伤 ${critical} · ${missing?'本地缺能量手臂表，查受伤章节':'查'+types[s.type]+'伤表'} ↗`;
      get('detail'+i).append(link);
    }
    details.push(`${get('part'+i).selectedOptions[0].text} [${dice.join(',')}] ${attack}−${armour}−${s.tb}→${damage}`);
  }
  if (get('fury')) {
    get('fury').textContent=fury.length?
      `第 ${fury.join('、')} 发掷出自然 10。若可触发正义之怒，按原检定值 ${s.threshold} 再检定，成功追加 1d10，追加骰出 10 可继续。请把追加总值填入对应「额外伤害」。`:'';
  }
  const t=target();
  get('total').textContent=valid?`${t.name} · 承伤 ${t.hp} → ${t.hp-total}${t.hp-total<0?' · 致命伤 '+(total-t.hp):''}`:'请核对骰点';
  get('apply').disabled=!valid;
  preview.total=total;
  preview.details=details;
  return valid;
}
function commit(event) {
  event.preventDefault();
  if (!preview||!compute()) return;
  change(()=>{
    const u=actor(),t=target();
    if (mode()==='allout') u.allout=true;
    if (preview.reacted) t.reacted=true;
    t.hp-=preview.total;
    const description=[u.name+' → '+t.name,melee()?u.blade:u.gun,types[preview.s.type],modes[mode()][0],preview.summary,...preview.details,'承伤剩余 '+t.hp];
    log(description.join('　'));
  });
}
render();
