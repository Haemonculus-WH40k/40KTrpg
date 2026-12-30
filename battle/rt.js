'use strict';
const isDW=new URLSearchParams(location.search).get('system')!=='roguetrader';
const E=isDW?window.DWEngine:window.RTEngine, D=isDW?window.DWData:window.RTData;
const naval=!isDW&&new URLSearchParams(location.search).get('mode')==='void';
const game=isDW?DWCombat:naval?Space:Personal;
const $=id=>document.getElementById(id);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=id=>Number($(id)?.value||0), str=id=>$(id)?.value||'', yes=id=>!!$(id)?.checked;
const die=(n=100)=>Math.floor(Math.random()*n)+1, sign=n=>n>=0?'+'+n:String(n);
const diceList=(n,s=10)=>Array.from({length:n},()=>die(s));
const sum=v=>v.reduce((a,b)=>a+b,0);
const clean=(v,limit=100)=>String(v??'').trim().slice(0,limit);
const int=(v,def=0,min=-9999,max=9999)=>v!==''&&Number.isFinite(+v)?Math.min(max,Math.max(min,Math.trunc(+v))):def;
const field=(id,label,x='',min=0,max=200,size='',optional=false)=>'<label class="'+size+'">'+label+
  '<input type="number" id="'+id+'" value="'+esc(x)+'" min="'+min+'" max="'+max+'" '+(optional?'placeholder="自动"':'required')+'></label>';
const rollField=(id,label)=>field(id,label,'',1,100,'',true);
const txt=(id,label,x='',size='double',req=true)=>'<label class="'+size+'">'+label+
  '<input id="'+id+'" value="'+esc(x)+'" maxlength="180" '+(req?'required pattern=".*\\S.*"':'')+'></label>';
const opts=(pairs,chosen)=>pairs.map(([k,v])=>'<option value="'+esc(k)+'" '+(String(k)===String(chosen)?'selected':'')+'>'+esc(v)+'</option>').join('');
const pick=(id,label,pairs,chosen,size='')=>'<label class="'+size+'">'+label+'<select id="'+id+'">'+opts(pairs,chosen)+'</select></label>';
const tick=(id,label,checked=false)=>'<label class="tick"><input type="checkbox" id="'+id+'" '+(checked?'checked':'')+'>'+label+'</label>';
const btn=(id,title,cls='')=>'<button type="button" class="'+cls+'" id="'+id+'">'+title+'</button>';
const grid=content=>'<div class="grid">'+content+'</div>';
const bookRef=(page,label,id='')=>'<a rel="noopener" target="_blank" href="../roguetrader/?doc=core-bookmark'+page+'.html'+(id?'%23rt-table-'+id:'')+'">'+label+' ↗</a>';
function disclosure(label,content,open=false) {
  return '<details class="details" '+(open?'open':'')+'><summary>'+label+'</summary>'+content+'</details>';
}
function checkedDice(id,n,s=10){
  const vals=str(id).trim().split(/[,，、\s]+/);
  const valid=vals.length===n&&vals.every(x=>/^[0-9]{1,2}$/.test(x)&&+x>=1&&+x<=s);
  $(id).setCustomValidity(valid?'':'请填 '+n+' 个 1 至 '+s+' 的整数，用空格隔开。');
  return valid?vals.map(Number):null;
}
function readForm(form) {
  const result={};
  for(const f of form.querySelectorAll('input[id], select[id], textarea[id]')){
    result[f.id]=f.type==='checkbox'?f.checked:f.type==='number'?Number(f.value):f.value.trim();
  }
  return result;
}
const activeKey='40ktrpg.battle.v1.'+(isDW?'deathwatch':naval?'roguetrader.void':'roguetrader');
const idle=()=>({units:[],round:1,nextId:1,actor:0,logs:[],demo:false});
function demos(){
  const units=game.demo().map((u,i)=>game.normalize({...u,id:i+1}));
  return {...idle(),actor:1,demo:true,units,nextId:units.length+1};
}
function stored() {
  try{
    const s=JSON.parse(localStorage.getItem(activeKey));
    if(!s||!Array.isArray(s.units))return null;
    const used=new Set(), out=idle();
    out.round=int(s.round,1,1,1e8);out.nextId=int(s.nextId,1,1,1e8);
    for(const raw of s.units){
      const u=game.normalize(raw);
      if(!u.id||used.has(u.id))u.id=out.nextId;
      used.add(u.id);out.nextId=Math.max(u.id+1,out.nextId);out.units.push(u);
    }
    out.actor=used.has(s.actor)?s.actor:(out.units[0]?.id||0);
    out.logs=Array.isArray(s.logs)?s.logs.filter(x=>typeof x==='string').slice(0,60):[];
    if(isDW&&s.squad&&typeof s.squad==='object')out.squad=s.squad;
    if(!naval&&s.map&&typeof s.map==='object')out.map=s.map;
    out.demo=!!s.demo;
    return out;
  }catch{return null;}
}
let state;
const historyStack=[];
const find=id=>state.units.find(u=>u.id===Number(id));
const active=()=>find(state.actor);
const rivals=()=>state.units.filter(u=>u.id!==state.actor);
const log=msg=>{state.logs.unshift('第 '+state.round+' 轮　'+msg);state.logs.length=Math.min(state.logs.length,60);};
function change(fn,{mapOnly=false,reject=false}={}){
  const entry={snapshot:JSON.stringify(state),mapOnly};
  const result=fn();
  if(reject&&typeof result==='string')return result;
  historyStack.push(entry);
  if(historyStack.length>35)historyStack.shift();
  render(mapOnly);
}
function save(){
  try {
    localStorage.setItem(activeKey,JSON.stringify(state));
    $('save').textContent=(state.demo?'演练 · ':'')+'已存本机';
  } catch{$('save').textContent='存储已满或不可用，仅本次有效';}
}
function report(message) {
  $('notice').textContent=message;
  $('notice').hidden=!message;
}
function showRecord(title,content) {
  $('referenceTitle').textContent=title;
  $('referenceBody').innerHTML=content;
  $('reference').showModal();$('reference').scrollTop=0;
}
function render(mapOnly=false) {
  if(isDW)DWSquad.normalize(state);
  report('');save();
  $('round').textContent='第 '+state.round+' '+(naval?'战略轮':'轮');
  $('undo').disabled=!historyStack.length;
  for(const name of ['next','initiative','sort'])$(name).disabled=!state.units.length;
  $('roster').innerHTML=state.units.map((u,i)=>{
    const now=u.id===state.actor;
    return '<div class="unit '+(now?'active':'')+'" data-key="'+u.id+'"><button class="name" data-act="choose" aria-pressed="'+now+'">'+
      '<span class="init">'+u.init+'</span><span><strong>'+esc(u.name)+'</strong><span class="unitInfo">'+esc(game.sub(u))+
      '</span></span></button><div class="cluster"><button data-act="edit">编辑</button><button data-act="up" aria-label="上移" '+(!i?'disabled':'')+'>↑</button>'+
      '<button data-act="down" aria-label="下移" '+(i===state.units.length-1?'disabled':'')+'>↓</button></div>'+
      '<div class="bar"><span style="width:'+Math.min(100,Math.max(0,100*u.hp/u.max))+'%"></span></div></div>';
  }).join('');
  $('logs').innerHTML=state.logs.map(x=>'<li>'+esc(x)+'</li>').join('')||'<li>保留最近 60 条结算，可撤销本次打开后的操作。</li>';
  if(mapOnly){
    // A move can end a squad tactic. A preview based on that bonus is stale.
    if(isDW&&active()&&$('stage')?.dataset.support!==JSON.stringify(state.squad.running)){
      game.draw(active());report('支援范围变化，小队战术与攻击预览已刷新。');
    }
    RTRail.refresh();return;
  }
  const pane=$('combat');
  if(!active()){
    pane.innerHTML='<h2>部署'+(naval?'舰队':'交战双方')+'</h2><p class="note">'+game.importHint+'</p><div class="cluster sub">'+btn('create','手动添加')+btn('try','载入演练','primary')+'</div>';
    $('create').onclick=$('add').onclick;
    $('try').onclick=()=>change(()=>{state=demos();});
  }else{
    const u=active();
    pane.innerHTML='<div class="line"><div><small>'+game.eyebrow+'</small><h2>'+esc(u.name)+'</h2></div>'+
      '<div class="cluster">'+btn('guide',naval?'舰战速查':'动作速查')+btn('manage',naval?'舰体与舰炮':'属性与装备')+'</div></div><div id="stage"></div>';
    $('manage').onclick=()=>edit(u);
    $('guide').onclick=()=>showRecord(naval?'舰战速查':'战斗动作与修正',game.reference());
    game.draw(u);
    $('stage').insertAdjacentHTML('afterend','<div class="line sub"><span class="hint">当前 · '+esc(u.name)+'</span>'+btn('endTurn',naval?'结束本舰回合 →':'结束行动，下一位 →')+'</div>');
    $('endTurn').onclick=()=>{next();$('combat').scrollIntoView({block:'start'});};
    const chosen=$('roster').querySelector('.active');
    if(chosen){
      const list=$('roster'), box=list.getBoundingClientRect(), b=chosen.getBoundingClientRect();
      if(b.bottom>box.bottom)list.scrollTop+=b.bottom-box.bottom;
      else if(b.top<box.top)list.scrollTop+=b.top-box.top;
    }
  }
  RTRail.refresh();
}
function showTable(id,title) {
  return disclosure(title,D[id].map(([name,...rest])=>'<p><strong>'+esc(name)+'</strong>　'+esc(rest.join(' · '))+'</p>').join(''));
}
function edit(original,imported=false,warnings=[]){
  const draft=original?structuredClone(original):game.blank();
  const existing=!!draft.id&&!imported;
  if(naval&&!existing)Space.deploy(draft);
  $('editTitle').textContent=(imported?'导入核对 · ':existing?'管理':'添加')+(naval?'星舰':'角色');
  $('remove').hidden=!existing;
  $('remove').onclick=()=>change(()=>{
    const i=state.units.indexOf(original);
    state.units.splice(i,1);
    if(state.actor===original.id)state.actor=state.units[i%state.units.length]?.id||0;
    log(original.name+' 离场');$('unit').close();
  });
  $('fields').innerHTML=(imported?'<div class="review"><b>开卡器 · '+(isDW?'战斗兄弟':naval?'舰船档案':'探索者')+'</b>　'+esc(draft.name)+' · '+draft.weapons.length+' 件'+(naval?'舰炮':'武器')+
    '<p>核对数据后保存，原文件不会改变。</p>'+warnings.map(w=>'<p class="warn">'+esc(w)+'</p>').join('')+'</div>':'')+
    '<div id="profile"></div><h3>'+(naval?'舰载武器':'随身武器')+'</h3><div class="cluster" id="armory"></div><div id="equipped"></div>'+
    '<div id="weaponForm"></div><p class="warn" role="alert" id="editError"></p>';
  const rules=game.editor(draft);
  const presets=game.weapons();
  $('armory').innerHTML='<select id="preset" aria-label="武器预设">'+opts([['','自定义武器'],...presets.map((w,i)=>[i,w.name])],'')+'</select>'+btn('addWeapon','＋ 添加武器');
  function weaponList() {
    $('equipped').innerHTML=draft.weapons.map((w,i)=>'<div class="gear"><span><b>'+esc(w.name)+'</b> · '+esc(game.describe(w)+(naval?'':D100Kit.summary(draft,w)))+'</span><button type="button" data-edit="'+i+'">修改</button><button type="button" data-remove="'+i+'">移除</button></div>').join('')||'<p class="note">没有武器。可从上方选择预设，也能自行输入。</p>';
  }
  weaponList();
  let open=false;
  function weaponEdit(w,index){
    open=true;
    const sources=naval?[]:D100Kit.options(draft,w);
    $('weaponForm').innerHTML='<fieldset class="review" id="weaponFields"><h3>武器参数</h3>'+game.weaponFields(w)+
      (sources.length?pick('supply','装填来源',sources,'keep')+'<p class="note">切换来源只改变备弹扣除位置，换弹种时请核对武器参数和特性。</p>':'')+
      '<div class="cluster sub">'+btn('storeWeapon','保存武器','primary')+btn('abortWeapon','取消')+'</div></fieldset>';
    const close=()=>{open=false;$('weaponForm').innerHTML='';$('editError').textContent='';};
    $('abortWeapon').onclick=close;
    $('storeWeapon').onclick=()=>{
      for(const f of $('weaponFields').elements)if(!f.reportValidity())return;
      try{
        const item=game.readWeapon(readForm($('weaponFields')),w);
        if(sources.length)D100Kit.bind(item,str('supply'));
        if(index==null)draft.weapons.push(item);else draft.weapons[index]=item;
        weaponList();close();
      }catch(e){$('editError').textContent=e.message;}
    };
    $('weaponFields').scrollIntoView({block:'nearest'});
  }
  $('addWeapon').onclick=()=>{
    if(open)return $('editError').textContent='先保存或取消正在编辑的武器。';
    weaponEdit(str('preset')===''?game.newWeapon():structuredClone(presets[num('preset')]));
  };
  $('equipped').onclick=e=>{
    if(open)return;
    const {edit:i,remove:j}=e.target.dataset;
    if(i!==undefined)weaponEdit(draft.weapons[i],Number(i));
    if(j!==undefined){draft.weapons.splice(Number(j),1);weaponList();}
  };
  $('edit').onsubmit=e=>{
    e.preventDefault();
    if(open){$('storeWeapon').click();if(open)return;}
    const row=game.normalize({...draft,...rules()});
    if(!row.name)return;
    change(()=>{
      if(existing)Object.assign(original,row);
      else{
        row.id=state.nextId++;state.units.push(row);state.actor=row.id;
        log(row.name+(imported?' 从开卡器导入':' 加入遭遇'));
      }
      $('unit').close();
    });
  };
  $('unit').showModal();$('unit').scrollTop=0;
}
function canLeavePreview(action){
  return !($('apply')||$('pending'))||confirm(action+'会丢弃尚未确认的攻击预览。继续吗？');
}
function chooseActor(u){
  if(!u)return false;
  if(u.id===state.actor)return true;
  if(!canLeavePreview(naval?'切换星舰':'切换行动者'))return false;
  change(()=>{state.actor=u.id;});
  return true;
}
function next(){
  if(!canLeavePreview('结束回合'))return;
  if(naval&&!active().moved&&!confirm('本舰尚未机动。仅在已线下处理或无法行动时跳过，继续吗？'))return;
  change(()=>{
    const i=state.units.indexOf(active())+1;
    if(i===state.units.length){state.round++;state.units.forEach(game.round);if(isDW)DWSquad.round();}
    state.actor=state.units[i%state.units.length].id;
    game.begin(active());log(active().name+' 开始行动');
  });
}
function order(roll){
  if(!canLeavePreview('重新排列先攻'))return;
  change(()=>{
    const ties=new Map();
    for(const u of state.units) {
      if(roll)u.init=(isDW&&state.squad.members[u.id]?.powers?.descent?10:die(10))+game.initiative(u);
      ties.set(u.id,Math.random());
    }
    state.units.sort((a,b)=>b.init-a.init||game.tie(b)-game.tie(a)||ties.get(a.id)-ties.get(b.id));
    state.actor=state.units[0].id;
    log('先攻　'+state.units.map(u=>u.name+' '+u.init).join(' · '));
  });
}
function init(){
  document.body.classList.add('rt',naval?'naval':'ground');
  if(isDW)document.body.classList.add('dw');
  const system=isDW?'deathwatch':'roguetrader';
  $('systemName').textContent=isDW?'死亡守望':'行商浪人';
  $(system).setAttribute('aria-current','page');
  $('book').href='../'+system+'/';
  $('tables').href='../tables/?system='+system;
  $('sources').innerHTML=game.links();
  $('limits').textContent=game.limits;
  document.querySelector('.strip').insertAdjacentHTML('beforebegin','<div class="review warn" id="notice" role="status" hidden></div>');
  document.querySelector('aside h2').textContent=naval?'舰队先攻':'先攻序列';
  if(naval){
    $('next').textContent='下一舰 →';
    document.querySelector('.strip .cluster').insertAdjacentHTML('beforeend',btn('voidGuide','星舰战新手指南'));
    $('voidGuide').onclick=()=>showRecord('星舰战怎么打？',game.quickStart());
  }
  $('add').textContent=naval?'＋ 添加星舰':'＋ 添加角色';
  document.querySelector('aside .actions').insertAdjacentHTML('beforebegin','<div class="importer">'+btn('import',naval?'导入开卡器舰船':'导入开卡器角色','gold')+
    '<input id="cardFile" type="file" accept=".json,.txt,.md,.markdown" hidden><div class="hint">'+game.importHint+'</div></div>');
  document.querySelector('aside p').textContent=naval?'先攻为 1d10 加探测值十位。点舰名切换，箭头调整顺序。个人战与星舰战分别存档。':'先攻为 1d10 加敏捷加值。点选名字切换行动者，箭头调整顺序。导入后可在星舰战中选用探索者。';
  if(isDW){
    document.querySelector('aside p').textContent='点选名字切换行动者，箭头可调整先攻。用“下一位”推进回合并刷新行动与反应。';
    $('add').textContent='＋ 添加单位';
  }
  document.body.insertAdjacentHTML('beforeend','<dialog id="reference" aria-labelledby="referenceTitle"><div class="line"><h2 id="referenceTitle"></h2>'+btn('closeRef','关闭')+'</div><div id="referenceBody"></div></dialog>');
  $('closeRef').onclick=()=>$('reference').close();
  document.addEventListener('invalid',e=>{
    const section=e.target.closest('details');
    if(section)section.open=true;
  },true);
  $('add').onclick=()=>edit(null);
  $('close').onclick=()=>$('unit').close();
  $('import').onclick=()=>$('cardFile').click();
  $('cardFile').onchange=async()=>{
    const f=$('cardFile').files[0];if(!f)return;
    $('cardFile').value='';
    try {
      if(f.size>12*1024*1024)throw Error('文件超过 12 MB，请选开卡器的单份档案。');
      const bytes=new Uint8Array(await f.arrayBuffer());
      let content;
      if(bytes[0]===255&&bytes[1]===254)content=new TextDecoder('utf-16le').decode(bytes);
      else try{content=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{content=new TextDecoder('gb18030').decode(bytes);}
      const parsed=(isDW?DWImport:naval?VoidImport:RTImport).parse(content,f.name);
      report('');
      edit(game.normalize(naval?parsed.ship:parsed.unit),true,parsed.warnings||[]);
    }catch(e){report('无法导入「'+f.name+'」　'+e.message);}
  };
  $('roster').onclick=e=>{
    const b=e.target.closest('button');if(!b)return;
    const u=find(b.closest('.unit').dataset.key),action=b.dataset.act;
    if(action==='edit')return edit(u);
    if(action==='choose')return chooseActor(u);
    if(!canLeavePreview('调整先攻顺序'))return;
    change(()=>{
      const i=state.units.indexOf(u);
      state.units.splice(i,1);state.units.splice(i+(action==='up'?-1:1),0,u);
    });
  };
  $('undo').onclick=()=>{
    if(!historyStack.length)return;
    const {snapshot,mapOnly}=historyStack.pop();
    // A pending attack holds live unit references. Undoing a map move must
    // restore only the layout so that applying the preview still hits them.
    if(mapOnly){const prev=JSON.parse(snapshot);state.map=prev.map;if(isDW)state.squad=prev.squad;}
    else state=JSON.parse(snapshot);
    render(mapOnly);
  };
  $('reset').onclick=()=>{if(!state.units.length||confirm('清空当前战场？可在本次打开期间撤销。'))change(()=>{state=idle();});};
  $('next').onclick=next;
  $('sort').onclick=()=>order(false);
  $('initiative').onclick=()=>order(true);
  RTRail.init();
  render();
}
state=stored()||demos();
init();
