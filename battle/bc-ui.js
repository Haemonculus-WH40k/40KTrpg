(() => {
  'use strict';
  const R=BCRules, byId=id=>document.getElementById(id), desk=byId('bcPersonal'), dialog=byId('bcEdit');
  const modes={attack:'PERSONAL COMBAT',initiative:'INITIATIVE',warband:'MINIONS & HORDES',grapple:'GRAPPLING',
    field:'PINNING & FEAR',critical:'CRITICAL DAMAGE',dice:'REFERENCE',log:'AFTER ACTION REPORT',help:'FIELD MANUAL'};
  const chaos=globalThis.BCChaos;
  for (const [key,[name,label]] of Object.entries(chaos?.modes||{})) {
    modes[key]=label;
    const anchor=document.createElement('a');
    anchor.href='?mode='+key;
    anchor.textContent=name;
    byId('bcTools').before(anchor);
  }
  const menu=byId('bcMenu'), side=byId('bcSidebar');
  const query=new URLSearchParams(location.search).get('mode');
  const page=Object.hasOwn(modes,query)?query:'attack';
  const current=side.querySelector('a[href="?mode='+page+'"]');
  current.setAttribute('aria-current','page');
  byId('bcTitle').textContent=current.textContent;
  byId('bcSub').textContent=modes[page];
  document.title=current.textContent+' · 黑色远征';
  function openNav(on) {
    side.classList.toggle('open',on);
    menu.setAttribute('aria-expanded',String(on));
  }
  menu.onclick=()=>openNav(!side.classList.contains('open'));
  document.addEventListener('click',e=>{
    if (side.classList.contains('open')&&!side.contains(e.target)&&!menu.contains(e.target)) {
      e.preventDefault(); e.stopPropagation(); openNav(false);
    }
  },true);
  document.addEventListener('keydown',e=>{if (e.key==='Escape') openNav(false);});
  let timer;
  function notice(msg) {
    clearTimeout(timer);
    byId('bcNotice').textContent=msg;
    timer=setTimeout(()=>{byId('bcNotice').textContent='';},4500);
  }
  const key='40K.BC.encounter.v1';
  function fresh(demo=true) {
    const units=demo?R.sample().map(a=>({...a,example:true})):[];
    return {schema:1,demo,round:1,units,turn:units[0]?.id||'',selected:units[0]?.id||'',log:[],system:"blackcrusade",mixed:false};
  }
  function validate(data) {
    if (data?.schema!==1||data.system!=="blackcrusade" || !Array.isArray(data.units)||!Array.isArray(data.log)) throw Error('请选择本终端导出的个人战斗存档');
    data.units=data.units.map(R.actor);
    if(data.compact){
      const c=data.compact;
      if(![3,6,12].includes(c.scope)||![c.members,c.personal,c.goals,c.gods].every(Array.isArray)||
         c.goals.some(g=>!g||typeof g.name!=='string')||c.gods.some(g=>!['恐虐','纳垢','奸奇','色孽'].includes(g)))throw Error('存档中的战帮契约不完整');
    }
    const ids=new Set(data.units.map(a=>a.id));
    if (ids.size!==data.units.length||data.units.some(a=>!/^[a-z0-9_-]+$/i.test(a.id))) throw Error('存档中有无效或重复的单位编号');
    if (!ids.has(data.turn)) data.turn=data.units[0]?.id||'';
    if (!ids.has(data.selected)) data.selected=data.turn;
    return data;
  }
  let state,history=[],persisted=true;
  try {
    const data=localStorage.getItem(key);
    state=data?validate(JSON.parse(data)):fresh();
    history=JSON.parse(sessionStorage.getItem(key+'.undo')||'[]');
  } catch { notice('未能读取本机存档。可用导入／导出功能保存战斗。'); }
  state ||= fresh();
  function save() {
    try {localStorage.setItem(key,JSON.stringify(state)); persisted=true;}
    catch {persisted=false; notice('浏览器未允许本机保存，请及时导出存档。');}
    try {sessionStorage.setItem(key+'.undo',JSON.stringify(history));} catch {}
  }
  window.BCDesk={units:()=>R.clone(state.units)};
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const text=(s)=>'<p class="bcHint">'+esc(s)+'</p>';
  const flex=(s,cl='')=>'<div class="bcRow '+cl+'">'+s+'</div>';
  const grid=(s,cl='')=>'<div class="bcGrid '+cl+'">'+s+'</div>';
  const title=(s,actions='')=>'<div class="bcHeading"><h2>'+esc(s)+'</h2>'+actions+'</div>';
  const block=(s,body,actions='',cl='')=>'<section class="bcCard '+cl+'">'+title(s,actions)+body+'</section>';
  const more=(s,body,open=false)=>'<details'+(open?' open':'')+'><summary>'+esc(s)+'</summary>'+body+'</details>';
  const btn=(id,s,data='',cl='',disabled=false)=>'<button type="button" data-bc="'+esc(id)+'" data-val="'+esc(data)+'" class="'+cl+'"'+(disabled?' disabled':'')+'>'+esc(s)+'</button>';
  const act=(id,s,data='',disabled=false)=>btn(id,s,data,'primary',disabled);
  const link=(href,s,newTab=false)=>'<a href="'+esc(href)+'"'+(newTab?' target="_blank" rel="noopener"':'')+'>'+esc(s)+'</a>';
  const tab=(id,s,value='')=>link('../tables/index.html?system=blackcrusade&id='+encodeURIComponent(id)+(value!==''?'&value='+encodeURIComponent(value):''),s+' ↗',true);
  const select=(id,label,list,v,extra='')=>'<label>'+esc(label)+'<select name="'+esc(id)+'" '+extra+'>'+
    (Array.isArray(list)?list:Object.entries(list)).map(row=>{
      const [k,s]=Array.isArray(row)?row:[row,row];
      return '<option value="'+esc(k)+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(s)+'</option>';
    }).join('')+'</select></label>';
  const field=(id,label,v='',type='number',extra='')=>'<label>'+esc(label)+'<input name="'+esc(id)+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>';
  const str=(id,label,v='',extra='')=>field(id,label,v,'text',extra);
  const check=(id,label,on)=>'<label class="bcCheck"><input type="checkbox" name="'+esc(id)+'"'+(on?' checked':'')+'>'+esc(label)+'</label>';
  const d100=(id,label='手动 D100')=>str(id,label,'','placeholder="自动" inputmode="numeric" maxlength="3"');
  const val=(id,root=desk)=>{
    const el=root.querySelector('[name="'+id+'"]');
    return el?.type==='checkbox'?el.checked:el?.value;
  };
  const num=(id,root=desk)=>R.num(val(id,root));
  const item=(s,id=s.selected)=>s.units.find(a=>a.id===id);
  const focus=()=>item(state);
  const active=a=>!a.retired&&!a.dead;
  const enemy=(a,id)=>state.units.find(b=>b.id!==a.id&&active(b)&&b.id===id)||state.units.find(b=>a.side!==b.side&&active(b))||state.units.find(b=>b.id!==a.id&&active(b));
  const activeFlags={burning:'着火',bleeding:'失血',pinned:'受压制',fear:'恐惧',prone:'卧倒',stunned:'震慑',dead:'退场'};
  const tags=a=>Object.keys(activeFlags).filter(k=>a[k]).map(k=>activeFlags[k]).concat(a.snared?['被缠绕']:[],a.cripple?['残缺 '+a.cripple]:[],a.retired?['恶名求生 · 退场']:[],a.fatigue?['疲劳 '+a.fatigue]:[],a.fatigue>a.tb&&!a.frenzy?['昏迷']:[],a.frenzy?['狂暴']:a.frenzyPending?['蓄怒中']:[],a.overloaded?['力场过载']:[],a.grapple?[a.control?'控制擒抱':'被擒抱']:[],a.disobedient?['GM 接管']:[],a.morale?['待检定溃败']:[],a.broken?['溃败']:[]).join(' · ');
  const types={E:'能量 E',R:'撕裂 R',I:'冲击 I',X:'爆炸 X'};
  const stats={ws:'近战 WS',bs:'射击 BS',s:'力量 S',t:'坚韧 T',ag:'敏捷 Ag',int:'智力 Int',per:'感知 Per',wp:'意志 WP',fel:'交际 Fel'};
  const statusStats={maxWounds:'伤势上限',wounds:'当前伤势',fatigue:'疲劳',infamy:'恶名',ip:'可用恶名点',corruption:'堕落',init:'先攻',reactions:'剩余反应'};
  const numbers=(list,a)=>Object.entries(list).map(([k,s])=>field(k,s,a[k])).join('');
  function ref(id,value) {
    const table=window.BC_TABLES?.find(t=>t.id===id);
    const row=table?.rows.slice(1).find(r=>{
      const val=String(r[0]), range=val.match(/\d+/g)?.map(Number);
      return range && value>=range[0] && (val.includes('+')||value<=(range[1]||range[0]));
    });
    return tab(id,(table?.title||'参阅规则')+' '+value,value)+(row?'　'+esc(row.slice(1).join(' · ')):'');
  }
  function record(result) {
    if (!result) return;
    const r=typeof result==='string'?{lines:[result]}:result;
    if (!Array.isArray(r.lines)) return;
    state.log.unshift({round:state.round,...r});
    state.log.length=Math.min(150,state.log.length);
  }
  function commit(fn,after) {
    const draft=R.clone(state);
    const result=fn(draft,item(draft));
    for(const u of draft.units) {
      if (u.retired) {u.reactions=0;u.spent=2;}
      if (u.cripple&&u.wounds>=u.maxWounds) u.cripple=0;
      if ((u.retired||u.dead)&&u.grapple) R.release(u,item(draft,u.grapple));
    }
    history.unshift(state);
    history.length=Math.min(history.length,15);
    state=draft;
    record(result);
    after?.(result);
    save();render();
  }
  function report(r) {
    if (!r) return '';
    return '<article class="bcReport"><strong>第 '+esc(r.round)+' 轮　'+esc(r.lines[0])+'</strong>'+
      r.lines.slice(1).map(s=>'<div>'+esc(s)+'</div>').join('')+
      (r.critical||[]).map(c=>'<p><b>'+esc(c.who)+' · '+esc(c.kind)+'</b>　'+ref(c.id,c.value)+'</p>').join('')+'</article>';
  }
  function top() {
    return flex('<b class="bcRound">第 '+esc(state.round)+' 轮</b>'+
      btn('next','下一位 ›','', 'primary',!state.units.length)+btn('round','新一轮','', '',!state.units.length)+btn('undo','撤销','', '',!history.length)+
      '<span class="bcGrow"></span>'+btn('add','＋ 添加单位')+btn('adversary','预设对手')+btn('import','导入角色')+btn('archive','战斗存档'),'bcBar')+
      (state.demo?flex('战帮演练 · 可直接试射，或清空示例组建自己的战帮。'+btn('clearDemo','清空示例'),'bcDemo'):'')+
      (!persisted?text('本机保存不可用。离开本页前请导出战斗存档。'):'');
  }
  function roster() {
    const units=state.units.map(a=>'<li class="'+(a.id===state.selected?'selected ':'')+(!active(a)?'out':'')+'">'+
      '<button data-bc="pick" data-val="'+esc(a.id)+'"><span class="bcInit">'+esc(a.init)+'</span><span><b>'+
      (a.id===state.turn?'▸ ':'')+esc(a.name)+'</b><small>'+esc(a.side)+' · '+R.hp(a)+' '+esc(a.wounds)+' / '+esc(a.maxWounds)+
      (a.kind==='minion'?' · 仆从':'')+'</small>'+
      (tags(a)?'<em>'+esc(tags(a))+'</em>':'')+'</span></button></li>').join('');
    return '<aside class="bcRoster">'+block('先攻序列','<ol>'+units+'</ol>'+
      (state.units.length?flex(btn('up','上移')+btn('down','下移')+btn('sort','按值排序'),'bcCompact'):'')+
      text('▸ 标记当前回合。点名字切换操作对象。'),btn('rollInit','掷先攻'))+'</aside>';
  }
  function person(a) {
    return block(a.name,
      flex('<span>'+esc([a.side,R.kinds[a.kind],a.legion,a.specialty].filter(Boolean).join(' · '))+'</span><b>WS '+esc(a.ws)+'　BS '+esc(a.bs)+'　TB '+esc(a.tb)+'</b>'+
        '<span>剩余 '+Math.max(0,(a.pinned?1:2)-a.spent)+' 半动作 · '+esc(a.reactions)+' 反应</span>','bcMeta')+
      (a.heretic?flex(link('?mode=chaos',a.alignment+' · 恶名 '+a.infamy+'（余 '+a.ip+' 点） · 堕落 '+a.corruption+' ›')+
        (a.pendingGifts?.length?link('?mode=gifts',a.pendingGifts.length+' 项待处理赠礼 ›'):'')+
        (a.pr?link('?mode=powers','灵能等级 '+a.pr+' ›'):'')+
        link('?mode=warband','仆从 '+state.units.filter(b=>b.master===a.id).length),'bcCompact'):'')+
      (a.snared||a.cripple?link('?mode=initiative','处理受限状态 ›')+'　':'')+
      (a.grapple?link('?mode=grapple',a.control?'处置擒抱 ›':'挣脱擒抱 ›')+'　':'')+
      (a.kind==='minion'||R.horde(a)?link('?mode=warband',R.horde(a)?'规模与溃败 ›':'忠诚与命令 ›')+'　':'')+
      (tags(a)?'<strong class="bcBad">'+esc(tags(a))+'</strong>':'')+
      (a.talents||a.notes?more('天赋与备注',text([a.talents,a.notes].filter(Boolean).join(' ｜ '))):''),
      flex(btn('edit','管理属性')+btn('weapons','管理装备')+btn('remove','删除单位','','bcDanger')),'bcPerson');
  }

  let prefs={};
  function collect(root) {
    const x={};
    root.querySelectorAll('input[name],select[name],textarea[name]').forEach(el=>{x[el.name]=el.type==='checkbox'?el.checked:el.value;});
    return x;
  }
  function params() {
    const x=collect(byId('bcAttack'));
    x.interceptors=state.units.filter(m=>x['guard'+m.id]).map(m=>({id:m.id,roll:x['shieldRoll'+m.id]}));
    x.parts=['head','arm','body','leg'].filter(k=>x['cover'+k]);
    x.extras=state.units.filter(b=>x['extra'+b.id]).map(b=>({
      id:b.id,count:x['shots'+b.id],reaction:x['reaction'+b.id],reactRoll:x['reactRoll'+b.id],cover:x['cover'+b.id]
    }));
    return x;
  }
  function preserve() {
    if (!byId('bcAttack')) return;
    prefs=collect(byId('bcAttack'));
    for (const key of Object.keys(prefs)) if (/roll|toxinDamage|override/i.test(key)) delete prefs[key];
    if (prefs.pair==='main') prefs.pair='off';
    else {delete prefs.pair;delete prefs.ambi;delete prefs.specialist;}
  }
  const cost=n=>n===1?'半动作':'全动作';
  const rate=w=>w.rof.map((s,i)=>s?(i===0?'S':s):'–').join('/');
  function weaponLine(w) {
    return [w.melee?'近战':w.range+' 米　'+rate(w),w.damage+' '+w.type+(w.melee?' + SB':''),'Pen '+w.pen,
      !w.melee&&w.clip?R.has(w,'thrown')?'剩余 '+w.ammo+' 枚':'弹药 '+w.ammo+'/'+w.clip+'　装填 '+(w.reloadLeft?'余 '+w.reloadLeft+' 个半动作':w.reload):'',
      w.qualities+D100Kit.summary(focus(),w),w.hot?'过热':w.cooldown?'充能中':w.jammed?'卡壳':''].filter(Boolean).join(' · ');
  }
  function attackPanel(a) {
    if (!active(a)) return block('已退场',text(a.retired?'献祭恶名求生，本场无法行动。':'请从先攻序列切换操作对象。')+btn('next','下一位 ›'));
    const p=prefs, b=enemy(a,p.target||a.feinted);
    if (!b) return block('选择目标',text('没有在场的目标。添加一个目标即可开始。')+act('newEnemy','＋ 添加敌人'));
    const wi=a.weapons[p.weapon]?+p.weapon:0,w=a.weapons[wi],m=R.modeList(w),mode=m.includes(p.mode)?p.mode:m[0];
    const melee=w.melee,spray=mode==='spray',area=spray||R.has(w,'blast'),multi=area||['suppressSemi','suppressAuto','semi','auto','swift','lightning'].includes(mode)||R.has(w,'storm')||R.has(w,'twin');
    const reactions=[['none','不反应'],['dodge','闪避 '+b.dodge],...(melee?[['parry','格挡 '+b.parry]]:[])];
    const units=state.units.filter(u=>u.id!==a.id&&active(u));
    const same=b.id===p.target;
    const guardians=state.units.filter(m=>m.kind==='minion'&&m.master===b.id&&active(m));
    const devotion=!melee&&!area&&!mode.startsWith('suppress')&&guardians.length?more('不洁忠诚 · 仆从替主受击',
      text('目标须具备对应天赋。选择距离主人不超过主人敏捷加值（'+R.agBonus(b)+' 米）的仆从，按下列顺序逐个检定敏捷。每名成功者代受一击。')+
      guardians.map(m=>flex(check('guard'+m.id,m.name+' · Ag '+m.ag,p['guard'+m.id])+d100('shieldRoll'+m.id,'敏捷骰'))).join('')):'';
    const mob=R.horde(a),vsMob=R.horde(b),heavy=R.has(w,'heavy')||(!melee&&!R.has(w,'pistol')&&R.nonLegion(a,w));
    const pairable=['single','semi','auto','swift','lightning','spray'].includes(mode)&&!mob;
    const activePair=p.pair??((a.offhand!=null&&!a.acted.includes('off'))?'off':'');
    const paired=pairable?more('双持与副手',grid(select('pair','使用方式',[['','常规'],['main','双持主手'],['off','双持副手']],activePair))+
      flex(check('ambi','双手灵巧',p.ambi??/双手灵巧|左右开弓|Ambidextrous/i.test(a.talents))+
      check('specialist','枪斗士／剑舞者（已满足条件）',p.specialist),'bcChecks')+
      text('需相应双持天赋。先结算主手，再切换另一件武器结算副手。默认主手 −20、副手 −40，双手灵巧时均为 −10。剑舞者要求两件平衡单手近战武器，枪斗士要求两支单手手枪。'),!!activePair):'';
    const weaponStep=block('1　选择武器与攻击方式',
      grid(select('weapon','武器',a.weapons.map((w,i)=>[i,w.name]),wi)+select('mode','攻击方式',m.map(k=>[k,R.modes[k][0]+' · '+cost(R.modes[k][2])]),mode)+
        (spray||mode==='all'||mob||R.has(w,'inaccurate')||activePair==='off'?'':select('aim','瞄准',[['0','未瞄准'],['10','半动作 +10'],['20','此前已全瞄 +20']],p.aim??a.aim))+
        (melee?'':field('distance','距离（米）',p.distance??(spray?10:30),'number','min="0" step="0.1"'))+
        (R.variable(w)?select('las','激光功率',[[0,'标准'],[1,'过充 +1，耗弹 ×2'],[2,'过载 +2 / 穿甲 +2，耗弹 ×4']],p.las):'')+
        (R.has(w,'twin')?select('twin','双联方式',[['aim','命中 +10'],['hit','命中时额外 1 击']],p.twin):'')+
        (mode==='called'?select('called','指定部位',R.locations,p.called):''))+
      flex('<span>'+esc(weaponLine({...w,range:R.effectiveRange(a,w)}))+'</span>'+(melee||R.has(w,'thrown')||mob?'':w.hot||w.cooldown?btn('cool','结束冷却'):w.jammed?btn('unjam','排除卡壳'):btn('reload','装填')),'bcWeapon')+
      flex((R.has(w,'maximal')?check('maximal','极限单发 · 耗弹 ×3，下轮充能',p.maximal):'')+
      (heavy?check('unbraced','未架设 −30（可在回合动作中架设）',p.unbraced??!a.braced):'')+
      (w.name==='徒手'?((['single','charge'].includes(mode)?check('grapple','发起擒抱',p.grapple):'')+check('armed','对手持械',p.armed)):'')+
      (/闪电爪|lightning claw/i.test(w.name)?check('pairedClaw','成对闪电爪',p.pairedClaw):'')+
      (mob?check('special','队内单一特殊武器，作为个人结算',p.special):''),'bcChecks')+paired,
      btn('custom','＋ 自定义武器'));
    const group=multi&&units.length>1&&(!vsMob||area||mode.startsWith('suppress'))?more(area?'范围内其他单位':mode.startsWith('suppress')?'压制区内其他单位':'分配额外命中',
      text(area?'勾选范围内单位。GM 确认各自是否能离开作用区。':mode.startsWith('suppress')?'所有区内目标分别检定压制，命中随机分配。':
        '首击留给原目标。额外目标须在主目标 2 米内（近战须在接战范围）且不能更难命中，按下列顺序分配。')+
      units.filter(u=>u!==b&&!u.dead).map(u=>grid(check('extra'+u.id,u.name,p['extra'+u.id])+
        (area||mode.startsWith('suppress')?'':field('shots'+u.id,'分配击数',p['shots'+u.id]||1))+
        select('reaction'+u.id,'反应',melee?{none:'不反应',dodge:'闪避',parry:'格挡'}:{none:'不反应',dodge:'闪避'},p['reaction'+u.id])+
        d100('reactRoll'+u.id,'反应骰')+(melee?'':field('cover'+u.id,'掩体 AP',p['cover'+u.id]||0)),'bcMinor')).join(''),!!Object.keys(p).find(k=>k.startsWith('extra')&&p[k])):'';
    const targetStep=block('2　选择目标与防御',
      grid(select('target','目标',units.map(u=>[u.id,u.name+' · '+u.wounds+' '+R.hp(u)+(u.dead?'（退场）':'')]),b.id)+
        field('tb','本次 TB',same?p.tb??b.tb:b.tb,'number','min="0"')+
        (melee||spray?'':field('cover','掩体 AP',same?p.cover??0:0,'number','min="0"'))+
        select('reaction','反应 · 剩余 '+b.reactions,reactions,p.reaction)+
        (p.reaction&&p.reaction!=='none'?field('reactMod','反应修正',p.reactMod||0)+d100('reactRoll','反应骰'):'')+
        (melee&&p.reaction==='parry'?select('parryWeapon','格挡武器',[['','仅用手动修正'],...b.weapons.map((v,i)=>v.melee?[i,v.name+' · '+(R.parryMod(v)==null?'不可格挡':R.mod(R.parryMod(v)))]:null).filter(Boolean)],p.parryWeapon):'')+
        (melee&&p.reaction==='parry'&&(R.has(w,'power')||b.weapons.some(v=>v.melee&&R.has(v,'power')))?d100('breakRoll','能量场破坏骰'):'')+
        (spray?d100('agRoll','目标敏捷骰'):'')+
        (mode.startsWith('suppress')?d100('pinRoll','压制骰'):'')+
        (b.shield>0&&!b.overloaded?d100('shieldRoll','力场 '+b.shield):'')+
        (vsMob&&R.has(w,'flame')?field('flameRoll','集群火焰 D5','','number','min="1" max="5" placeholder="自动"'):'')+
        (!vsMob&&R.has(w,'flame')?d100('igniteRoll','着火敏捷骰'):'')+
        (!vsMob&&/毒素|剧毒|toxic/i.test(w.qualities)?d100('toxinRoll','毒素坚韧骰')+field('toxinDamage','毒素 D10','','number','min="1" max="10" placeholder="自动"'):'')+
        (!vsMob&&/捕网|缠绕|snare/i.test(w.qualities)?d100('snareRoll','缠绕敏捷骰'):'')+
        (!vsMob&&/震击|震荡|shocking|concussive/i.test(w.qualities)?d100('stunRoll','震击／震荡骰'):''))+
      ((mob||vsMob)?flex(check('mixed','混编战帮选规',p.mixed??state.mixed)+check('allowHorde','GM 允许集群战反应',p.allowHorde)+link('?mode=warband','集群说明'),'bcChecks'):'')+
      ((!melee&&!spray)?flex('<span>受掩部位</span>'+[['head','头'],['arm','臂'],['body','躯干'],['leg','腿']].map(([k,s])=>check('cover'+k,s,p['cover'+k]??['body','leg'].includes(k))).join('')+tab('cover','掩体表'),'bcChecks'):'')+
      (area?text('范围攻击仅在目标能以敏捷加值米数移出时可选闪避。喷射会命中锥形区内目标，完全遮挡者请排除。'):'')+
      devotion+group,btn('editTarget','目标属性',b.id));
    const options=more('环境、天赋与 GM 修正',grid(
      field('talent','天赋／装备',p.talent||0)+field('gm','GM 命中',p.gm||0)+field('damageMod','附加伤害',p.damageMod||0)+field('penMod','附加穿甲',p.penMod||0)+
      select('size','体型修正',[-30,-20,-10,0,10,20,30,40,50,60].map(n=>[n,R.mod(n)]),p.size??0)+
      (melee?select('terrain','地形',[[0,'普通'],[-10,'泥泞 −10'],[-30,'积雪 −30']],p.terrain)+select('gang','人数优势',[[0,'无'],[10,'2 比 1'],[20,'3 比 1 或更多']],p.gang):''))+
      flex((mode==='charge'?check('berserk','狂暴冲锋',p.berserk):'')+
        (!melee?check('marksman','神射手（免远距惩罚）',p.marksman):'')+
        (b.frenzy&&melee?check('battleRage','目标战斗狂怒（可格挡）',p.battleRage):'')+
        (b.daemon?check('holy','按灵能／神圣攻击结算',p.holy):'')+
        (b.shield>0?check('ignoreShield','绕过力场',p.ignoreShield):'')+
        check('untrained','武器未受训',p.untrained)+(R.has(w,'warp')?check('ward','亚空间防护',p.ward):'')+
        (melee?check('high','居高临下',p.high):'')+check('unaware','未察觉',p.unaware)+check('dark','黑暗',p.dark)+
        (melee?check('helpless','无助目标',p.helpless):check('combat','射入近战',p.combat)+check('fog','浓雾',p.fog)+
          (R.has(w,'pistol')?check('engaged','手枪贴身近战',p.engaged):''))+
        check('left','额外肢体选左侧',p.left),'bcChecks'),!!p.gm&&p.gm!=='0');
    const resolveStep=block('3　掷骰结算',
      options+more('手填狂热憎恨、特殊效果',str('furyRolls','狂热憎恨等级（D5，空格分隔）','','placeholder="留空自动"')+
        text('多次命中时，主目标着火、毒素、震击等附加检定只读取第一击的手填值。其他骰点自动补足。'))+'<div id="bcPreview" aria-live="polite"></div>'+
      flex((mob||vsMob?'':check('fury','狂热憎恨',p.fury??true))+check('substitute','成功度替换首枚可提升的低骰',p.substitute??true)+check('override','GM 放宽限制',false),'bcChecks')+
      flex((spray?'':d100('roll','命中 D100'))+str('damageRolls','伤害原骰（D10，空格分隔）','','placeholder="留空自动"')+
        act('attack','掷骰并结算'),'bcSubmit'),tab('multiple','连续命中'));
    return '<div id="bcAttack">'+weaponStep+targetStep+resolveStep+'</div>';
  }
  function preview() {
    const node=byId('bcPreview');
    if (!node) return;
    try {
      const p=params(),a=focus(),b=item(state,p.target),w=a.weapons[p.weapon],c=R.plan(state.units,a,w,b,p);
      const aim=c.spray&&R.horde(b)?'直接命中集群':c.spray?'目标敏捷检定':c.help?'自动命中':'目标值 '+c.target;
      const detail=c.spray||c.help?'':(w.melee?'WS ':'BS ')+c.stat+'　'+c.modifiers.map(([s,n])=>s+' '+R.mod(n)).join('，')+(Math.abs(c.modifier)>60?'（修正限 ±60）':'');
      node.innerHTML=flex('<b>'+esc(aim)+'</b><span>'+esc(c.zone)+' · '+esc(w.damage)+((c.hordeDice+Number(c.maximal))?'+'+(c.hordeDice+Number(c.maximal))+'d10':'')+(c.damage?R.mod(c.damage):'')+' '+esc(w.type)+' · Pen '+c.pen+(c.ammo?' · 耗弹 '+c.ammo:'')+'</span>')+
        (detail?text(detail):'')+(c.notes.length?text(c.notes.join(' · ')):'');
    } catch (e) {node.textContent=e.message;}
  }

  const actions={
    move:['移动',1,'移动敏捷加值米。'],fullMove:['全速移动',2,'移动敏捷加值的两倍米数。'],
    run:['奔跑',2,'移动敏捷加值的六倍米数，遭受射击 −20、近战 +20。'],
    stand:['起身／登乘',1,'解除卧倒。'],prone:['卧倒',0,'进入卧倒。'],
    draw:['准备装备',1,'取出武器或装备。'],tactical:['战术推进',2,'沿途维持掩护。'],
    disengage:['脱离近战',2,'安全离开近战。'],guard:['防御姿态',2,'额外一次反应，至下回合只能用反应闪避或格挡。敌人近战攻击你 −20。'],
    overwatch:['监视',2,'声明监视区域及触发条件。满足条件时，用 GM 放宽限制进行对应射击。'],wait:['延迟',1,'保留半动作直到下个回合前。'],
    brace:['架设重武器',1,'保持架设直至移动。'],guarded:['防御动作',1,'本回合 WS 和 BS −10，下回合之前闪避和格挡 +10。'],
    jump:['跳跃',2,'依据移动规则确定落点。'],skill:['使用技能',1,'请转到骰子与查表进行检定。'],
    aim:['全动作瞄准',2,'下一次攻击 +20。其他动作或反应会中断瞄准。'],
    half:['其他半动作',1,''],full:['其他全动作',2,'']
  };
  const trackCP=()=>select('cpSource','堕落变动',[['service','登记赠礼节点'],['failure','失败惩罚'],['edit','仅修正数值']],'service');
  function syncChaos(previous,b,reason){
    if(b.infamy<0||b.corruption<0||b.corruption>100||b.ip<0||b.fatigue<0)throw Error('请检查恶名、堕落及疲劳。堕落范围 0–100');
    if(!previous||!b.heretic)return;
    if(b.ip===previous.ip&&b.infamy!==previous.infamy){
      const value=b.infamy;b.infamy=previous.infamy;chaos.changeInfamy(b,value);
    }
    if(reason!=='edit'&&b.corruption>previous.corruption){
      const value=b.corruption;b.corruption=previous.corruption;
      chaos.corruption(b,value,reason==='failure');
    }
  }
  function initiative(a) {
    const ag=R.agBonus(a);
    const movement=ag>0?[ag,2*ag,3*ag,6*ag]:[0.5,1,2,3];
    return block(R.horde(a)?'状态记录 · 伤势代表规模':'状态记录',
      grid(numbers(statusStats,a)+(a.heretic?trackCP():''))+flex(Object.entries(activeFlags).map(([k,s])=>check(k,s,a[k])).join(''),'bcChecks')+
      flex(act('saveStatus','保存状态')+btn('startHere','设为当前回合')+btn('resetTurn','重置本回合动作')))+
      (a.snared?block('缠绕 · 无助',grid(select('method','脱困方法',{s:'力量',ag:'敏捷'})+field('snareMod','检定修正',a.snareMod)+d100('snareDie'))+
        text('脱困前只能尝试挣脱。动作时间请 GM 按场景处理。')+flex(act('escape','尝试挣脱')+btn('freeSnare','GM 解除'))):'')+
      (a.cripple?block('残缺 '+a.cripple,text('本回合若使用超过半动作，受 '+a.cripple+' 撕裂伤害，无视护甲与 TB。伤势恢复至上限后自动清除。')+
        flex(btn('cripple','结算伤害')+btn('clearCripple','遭遇结束，解除残缺'))):'')+
      (!R.horde(a)?block('狂暴',a.frenzy?text('WS、S、T、WP +10，BS、Int、Fel −20，均已计入属性。免疫恐惧、压制、震慑与疲劳影响。须追击最近敌人，不得用灵能或撤退，一般不可格挡。')+
        flex(d100('calmRoll','战后 WP 骰')+btn('calm','平息狂暴 '+R.mod(a.frenzyAttempts*10))+btn('endFrenzy','GM 解除')):
        a.frenzyPending?text('已蓄怒，下次开始行动时进入狂暴。'):flex(text('需持有对应天赋。花一整轮蓄怒，下轮生效。')+btn('frenzy','蓄怒 · 全动作'))):'')+
      block('回合动作',flex('<b>基础移动 '+movement[0]+' / '+movement[1]+'　冲锋 '+movement[2]+'　奔跑 '+movement[3]+' 米</b>'+tab('move','移动表'))+
        flex(link('?mode=grapple','佯攻、击倒、诱敌与眩晕 ›'))+
        text('已用 '+a.spent+' 个半动作。'+a.acted.map(k=>actions[k]?.[0]||({attack:'攻击',all:'全力',reload:'装填',unjam:'排障'})[k]||'其他').join(' · '))+
        flex(Object.entries(actions).map(([k,[s,c]])=>btn('action',s+' · '+(c===2?'全':c===1?'半':'自由'),k,'',a.acted.includes(k)||a.spent+c>(a.pinned?1:2))).join(''))+
        str('actionNote','动作备注','','placeholder="可选，如监视范围"'),tab('actions','动作表'));
  }
  function masters(a) {
    return select('master','侍奉对象',[['','未指定'],...state.units.filter(u=>u!==a&&u.id!==a.id&&!R.horde(u)).map(u=>[u.id,u.name+' · FEL '+u.fel])],a.master);
  }
  function warband(a) {
    const minions=state.units.filter(u=>u.kind==='minion'&&u.master===a.id);
    const leader=item(state,a.master);
    const mob=R.horde(a);
    const size=[['','按当前规模推定'],[0,'+0'],[10,'+10'],[20,'+20'],[30,'+30'],[40,'+40'],[50,'+50'],[60,'+60']];
    const minion=a.kind==='minion'?block('忠诚检定',flex(masters(a)+btn('bind','更新主人'))+
      (leader?text('忠诚等于主人当前的交际属性 '+leader.fel+'。主人在场并一同作战时，通常不需要检定。')+
      grid(select('reason','命令',['独自行动','冒生命危险','违反本性'])+field('loyaltyMod','修正',0)+d100('loyaltyRoll'))+
      flex(act('loyalty','检定忠诚','',a.disobedient)+btn('restore','新遭遇，恢复控制')):'')+
      text(a.disobedient?'检定失败后，本遭遇余下时间由 GM 控制。':'由玩家操控。仆从拥有自己的行动、反应、武器与伤势。')):
      block('侍从名单',text('仆从由玩家单独操作。选中仆从可调整侍奉对象、检定忠诚，或交由 GM 接管。')+
      flex(minions.map(m=>btn('pick',m.name+' · '+(m.disobedient?'GM 接管':'忠诚 '+a.fel),m.id)).join('')+btn('minion','＋ 添加仆从')));
    const magnitude=mob?block('规模与溃败',
      grid(field('mag','当前规模',a.wounds)+field('maxMag','初始规模',a.maxWounds)+select('sizeMod','规模命中修正',size,a.sizeMod))+
      flex(check('fearless','无畏',a.fearless)+act('mag','更新集群')+btn('rally','GM 恢复行动'))+
      text('规模命中修正 '+R.mod(R.hordeSize(a))+'。表 11–1 以 30 / 60 / 90 / 120 举例，分别 +30 / +40 / +50 / +60。中间规模暂取前档，低于 30 暂取 +30，可手动覆盖。')+
      flex(field('magLoss','直接削减规模',1)+btn('hurtMob','扣减')+field('breakMod','WP 修正',0)+d100('breakRoll')+act('morale','检定溃败'))+
      text('自上次行动以来损失 '+a.roundLoss+'。'+(a.morale?'下次行动前必须处理溃败。':'')+'损失达到该段开始规模的四分之一时检定 WP，低于初始一半 −10，低于初始四分之一直接溃败。无畏免检。')+
      text('本回合常规射击 '+a.hordeRange+' / '+R.bonus(a.wounds)+' 次，已攻击 '+a.hordeMelee.length+' 个近战目标。')):'';
    return magnitude+minion+block('集群交战',
      flex(btn('horde','＋ 添加集群')+btn('adversary','从预设建立集群')+check('mixed','人类与混沌星际战士混编选规',state.mixed)+btn('saveMixed','保存选规'))+
      text('切换到集群后，逐个选择邻近敌人进行近战，再按规模十位数逐次射击。同一轮可兼做两者。不能瞄准，不计弹药与卡壳，额外伤害最多 2d10。集群交火通常不允许反应。单一特殊武器由 GM 单独结算。')+
      text('集群不查部位，护甲用躯干 AP。每次贯伤减 1 规模。爆炸伤害 X 每次攻击多一击，爆炸范围、火焰与能量场另算。集群不会引发或承受狂热憎恨。')+
      text('混编选规适用于人类异端。攻击集群无规模加成，允许闪避或格挡。集群对每名人类异端分别攻击规模 ÷ 10 向上取整次，不加规模伤害骰。')+
      flex(tab('horde','集群规模表')+link('?mode=attack','返回攻击 ›')+link('../blackcrusade/index.html','核心规则第十一章 ↗',true)));
  }
  function grapplePanel(a) {
    const other=item(state,a.grapple);
    const targets=state.units.filter(b=>b!==a&&active(b)&&!R.horde(b)&&!b.grapple);
    if(!other) return (targets.length&&active(a)&&!R.horde(a)?block('特殊近战动作',
      grid(select('meleeTarget','接战目标',targets.map(b=>[b.id,b.name]),targets.find(b=>a.side!==b.side)?.id)+
        select('move','动作',{feint:'佯攻 · 半',down:'击倒 · 半',push:'诱敌 · 半',stun:'眩晕 · 全'}))+
      text('佯攻和诱敌对抗 WS。击倒对抗力量，半动作移动后 +10。眩晕以 WS −20 检定，再用 D10 + SB 对比头甲与 TB，目标无需掷对抗骰。')+
      grid(field('gm','己方修正',0)+d100('roll','己方骰')+field('otherGM','对方修正',0)+d100('other','对方骰')+
        field('damage','击倒／眩晕 D10','','number','min="1" max="10" placeholder="自动"'))+
      flex(check('slam','击倒净胜两级时造成伤害',true)+act('manoeuvre','结算动作')+link('?mode=attack','返回攻击 ›'))):'')+
      block('发起擒抱',text('在攻击结算中选择「徒手」，选标准攻击或冲锋，勾选「发起擒抱」。若对手未成功反应，双方进入擒抱。')+
      flex(btn('equipUnarmed','装备徒手')+link('?mode=attack','前往攻击 ›')));
    const opts=a.control?{damage:'伤害对手',down:'摔倒',push:'推移',stand:'起身',ready:'准备物品'}:{free:'挣脱',slip:'滑脱',seize:'夺取控制'};
    return block(a.control?'控制擒抱':'被擒抱',text('对方为 '+other.name+'。擒抱双方不能反应，其他人近战攻击双方 +20。')+
      text(a.control?'先用全动作维持，可随时松开。若回合开始时不维持，请结束擒抱。':'先花半动作处理擒抱，成功挣脱还能用半动作，夺控后可立即做一次控制方动作。')+
      grid(select('action','选择动作',opts)+field('size','己方体型大几级',0)+field('gm','己方力量修正',0)+d100('roll','己方骰')+
        field('otherGM','对方力量修正',0)+d100('other','对方骰')+(a.control?field('damage','伤害原骰 D10','','number','min="1" max="10" placeholder="自动"'):field('skill','滑脱技能值',a.ag-20)))+
      text('体型较小请填负值。对抗成功时附加体型差、超凡力量成功度。滑脱请填对应技能总值，无须力量对抗。')+
      flex(act('grapple','处理动作')+btn('release',a.control?'松开':'GM 结束擒抱')+btn('pick','切换到 '+other.name,other.id)));
  }
  function fieldPanel(a) {
    const fearLevels=[1,2,3,4].map(n=>[n,n+' · '+R.mod((a.heretic?20:10)-n*10)]);
    return block('压制与恢复',text('WP '+a.wp+'。受压制者每回合仅有一个半动作，射击 −20，优先寻找掩体。')+
      grid(select('pinMod','检定类型',[[-10,'半自动压制 −10'],[-20,'全自动压制 −20'],[0,'守望 +0']])+field('pinGM','额外修正',0)+d100('pinInput'))+
      flex(act('pin','检定压制')+btn('recover','回合末恢复')+btn('safe','安全恢复 +30')+btn('engaged','遭近战，解除压制'))+
      text('有掩体或自上回合起未受射击时用 +30。'),tab('actions','动作表'))+
      block(a.heretic?'恐惧 · 异端':'恐惧 · 常人',grid(select('fearLevel','恐惧等级',fearLevels)+field('fearGM','额外修正',0)+d100('fearInput')+d100('shockInput','冲击 D100'))+
      flex(check('combatFear','战斗内',true)+(a.heretic?check('fearInfamy','冲击减恶名 '+a.infamy,true):'')+act('fear','检定恐惧')+btn('snap','恢复 WP +0')+btn('noFear','手动解除恐惧'))+
      text('每轮只检定最高恐惧源。战斗内冲击骰每失败一级 +10，异端可减去恶名，最低 1。战斗外失败使附近需要专注的检定 −10。')+
      (a.heretic?flex(btn('disorder','遭遇后检定精神障碍')+text(a.disorder?'本次恐惧失败超过四级，需要检定。':'仅在恐惧检定失败至少五级后使用。')):''),tab('shock','冲击表'));
  }
  function criticalPanel(a) {
    if(R.horde(a)) return block('集群不适用致命伤',link('?mode=warband','管理规模与溃败 ›'));
    return block('致命伤与狂热憎恨',
      grid(select('type','伤害类型',types)+select('place','部位',{head:'头部',arm:'手臂',body:'躯干',leg:'腿部'},'body')+
        field('severity','致命伤等级',Math.max(1,-a.wounds)))+
      flex(act('crit','查致命伤')+btn('fury','狂热憎恨 D5'))+
      text('伤势降至负数后，以负值的绝对值查询。狂热憎恨独立查表，不累加致命伤等级。攻击结算已自动附上对应条目。')+
      '<div id="bcCrit"></div>')+
      (a.heretic?block('死亡与代价',text('先选中濒死者，再前往恶名面板决定是否永久牺牲恶名以保命。')+
        link('?mode=chaos','恶名与堕落 ›')):'')+
      (!R.horde(a)?block('着火与失血',grid(field('burnRoll','火焰伤害 D10','','number','min="1" max="10" placeholder="自动"')+d100('fireTest','意志／敏捷骰')+field('fireGM','扑火修正',0))+
        flex(btn('burn','着火回合')+btn('extinguish','卧倒扑火 −20'))+
        text('着火时每轮受 1d10 能量伤害，无视护甲，增加 1 疲劳。回合开始 WP 失败则只能惊叫奔跑。扑火使用全动作。')+
        grid(d100('bloodRoll','失血死亡骰')+field('med','医疗总值',a.medicae??a.int-20)+d100('medRoll','医疗骰'))+
        flex(btn('bleed','失血死亡风险 10%')+btn('staunch','止血 −10')+btn('staunchHard','剧烈活动下止血 −30'))):'')+
      block('直接调整伤势',grid(field('net','减免后伤害',1)+field('heal','治疗量',0))+
      flex(btn('apply','应用伤害与治疗')+btn('retire',a.dead?'返回战场':'标为退场')));
  }
  function dicePanel(a) {
    return block('通用检定',grid(select('char','属性',Object.entries({...stats,dodge:'闪避',parry:'格挡',command:'指挥'}).map(([k,s])=>[k,s+' '+a[k]]))+
      field('testMod','修正',0)+d100('testInput'))+act('test','掷 D100'))+
      block('投骰',flex(str('formula','骰式','2d10+3')+act('dice','掷骰')+btn('dice','D100','1d100')+btn('dice','D10','1d10')+btn('dice','D5','1d5')))+
      block('规则表',flex((window.BC_TABLES||[]).filter(t=>!t.id.startsWith('crit-')&&!t.id.startsWith('vehicle-')).map(t=>tab(t.id,t.title)).join('')));
  }
  function help() {
    return block('第一次带领战帮',[
      ['建立战帮','可先用演练单位试射。点击导入角色，选择开卡器的 BC 导出文件；或添加单位并在属性与装备中调整。','attack'],
      ['排列先攻','先攻为 D10 加敏捷加值。人类异端默认 +2，识别战斗感官、战斗队列、偏执、闪电反射。按阵营视为一组，自动选最高可用属性加值。可手动上下调整。▸ 是当前回合，单击名字可临时处理对手。','initiative'],
      ['选择攻击','选武器、方式与目标，核对防御、掩体、TB、修正明细。手动输入骰点或留空自动掷骰。主手攻击后可切换另一件武器结算双持副手。','attack'],
      ['仆从与集群','为仆从选择主人。集群用规模代替伤势，逐次结算攻击，行动前留意溃败提示。混编人类战帮可启用选规。','warband'],
      ['处理伤亡','自动记录伤势、弹药与压制。狂热憎恨和致命伤会附上对应表项，照文字应用后果。濒死者可前往恶名页。','critical'],
      ['混沌之路','选中相应异端，记录恶名、堕落与信仰，处理赐福和惩罚。','chaos'],
      ['战帮契约','记录受膏者、目标和参与者，完成时发放恶名，契约成败还会影响献神者的堕落。','compact']
    ].map(([s,t,m],i)=>'<div class="bcStep"><b>'+(i+1)+'</b><div>'+link('?mode='+m,s+' ›')+text(t)+'</div></div>').join(''))+
    block('裁定范围',text('依据 Black Crusade 英文核心和 Errata / FAQ v1.0。请 GM 核对已学天赋、装备限制、特殊弹种、移动、区域边界、致命伤后果及例外。勾选 GM 放宽限制可处理额外行动。')+
      text('伤害原骰用 1 至 10 的数字，以空格分隔。D5 由 D10 向上折半，撕裂多掷一枚。启用成功度替骰时，整次攻击仅在首个可提升的伤害组内替换最低骰。')+
      text('闪电爪迅捷攻击按 FAQ 第六页示例计算。特殊近战中的击倒、残缺伤害默认以躯干查甲或致命伤。需改部位时请用致命伤面板复核。')+
      text('攻防、状态、命令等修改均保存在本机。战斗存档包含全部单位和最近 150 条记录。更换设备请先导出 JSON。'));
  }

  let editorSubmit;
  function edit(titleText,content,onSave,saveText='保存') {
    dialog.innerHTML='<form>'+title(titleText,btn('dismiss','关闭 ×'))+content+
      '<div id="bcError" role="alert"></div>'+(onSave?flex('<button class="primary" type="submit">'+esc(saveText)+'</button>'+btn('dismiss','取消'),'bcControls'):'')+'</form>';
    editorSubmit=onSave;
    dialog.querySelector('form').onsubmit=async e=>{
      e.preventDefault();
      if (!editorSubmit) return;
      try {
        const submit=dialog.querySelector('[type="submit"]');
        submit.disabled=true;
        try {await editorSubmit(collect(dialog));dialog.close();}
        finally {submit.disabled=false;}
      } catch(e) {byId('bcError').textContent=e.message;}
    };
    if (!dialog.open) dialog.showModal();
  }
  function editActor(id,enemy=false,kind='human') {
    const base=id?item(state,id):R.actor({name:'',side:enemy?'敌方':focus()?.side||'我方',kind,
      master:kind==='minion'?focus()?.id||'':'',infamy:kind==='human'&&!enemy?20:0});
    edit(id?'管理属性':'添加单位',
      grid(str('name','姓名',base.name,'required maxlength="90" autofocus')+select('side','阵营',['我方','敌方','中立'],base.side)+
        select('kind','类型',R.kinds,base.kind)+str('specialty','原型',base.specialty)+str('legion','军团／组织',base.legion))+
      flex(check('heretic','异端玩家角色',base.heretic)+check('minor','次要 NPC',base.minor)+check('fearless','无畏',base.fearless),'bcChecks')+
      text('次要 NPC 受到狂热憎恨直接退场。无畏免疫压制、恐惧与集群溃败。')+
      '<h3>属性与战斗技能</h3>'+grid(numbers(stats,base)+numbers({sb:'力量加值 SB',tb:'坚韧加值 TB',dodge:'闪避',parry:'格挡',command:'指挥'},base))+
      text('技能填写实际目标值。未训练通常为属性 −20，SB 和 TB 已含全部增益，可独立修改。')+
      more('力场、恶魔与特殊防御',grid(field('shield','力场防护值',base.shield)+
        select('overload','过载阈值',[[0,'不可过载'],[15,'劣质 15'],[10,'普通 10'],[5,'精良 5'],[1,'最佳 1']],base.overload)+
        field('daemon','恶魔加值',base.daemon)+field('unnaturalAg','超凡敏捷',base.unnaturalAg))+
        flex(check('overloaded','力场过载',base.overloaded)+check('terminator','终结者甲',base.terminator)+
          check('fromBeyond','来自彼岸',base.fromBeyond)+check('grit','坚韧不拔（True Grit）',base.grit),'bcChecks')+
        text('恶魔加值请先计入 TB，遇灵能、神圣或其他恶魔的攻击会扣除。终结者甲另行填入防护 35、不可过载。'))+
      '<h3>混沌与侍从</h3>'+grid(select('alignment','信仰',['无分','恐虐','纳垢','色孽','奸奇'],base.alignment)+field('pr','灵能等级 PR',base.pr)+masters(base))+
      '<h3>状态与护甲</h3>'+grid(numbers(statusStats,base)+(id&&base.heretic?trackCP():'')+numbers({head:'头部 AP',body:'躯干 AP',arms:'手臂 AP',legs:'腿部 AP'},base.ap))+
      text('集群的伤势上限和当前伤势代表初始和当前规模，统一护甲取躯干 AP。')+
      flex(Object.entries(activeFlags).map(([k,s])=>check(k,s,base[k])).join(''),'bcChecks')+
      str('talents','天赋（以顿号分隔）',base.talents)+str('notes','备注',base.notes)+
      (!id?grid(select('primary','主武器',R.presets.map((w,i)=>[i,w.name]),Math.max(0,R.presets.findIndex(w=>w.name==='激光枪')))):''),
      data=>{
        if(!data.name.trim()) throw Error('请输入姓名');
        const a=R.clone(base);
        for(const k of ['name','side','kind','master','legion','alignment','specialty','talents','notes','heretic','minor','fearless','overloaded','terminator','fromBeyond','grit',...Object.keys(activeFlags)]) a[k]=data[k];
        for(const k of [...Object.keys(stats),...Object.keys(statusStats),'shield','overload','daemon','unnaturalAg','pr','sb','tb','dodge','parry','command']) a[k]=R.num(data[k]);
        if(a.maxWounds<1||a.wounds>a.maxWounds||a.tb<0||a.sb<0||a.reactions<0||a.fatigue<0||a.ip<0||a.pr<0) throw Error('请检查伤势、加值、反应与混沌属性');
        syncChaos(id?base:null,a,data.cpSource);
        if(a.shield<0||a.shield>100||a.daemon<0||a.daemon>a.tb||a.unnaturalAg<0) throw Error('请检查力场与特质数值');
        for(const k of ['head','body','arms','legs']) a.ap[k]=Math.max(0,R.num(data[k]));
        if(a.kind!=='minion') {a.master='';a.disobedient=false;}
        if(a.kind!=='horde') {a.morale=false;a.broken=false;}
        else if(a.wounds<=0) {a.wounds=0;a.dead=true;}
        if(!id) {
          const primary=R.presets[+data.primary],unarmed=R.presets.at(-1);
          a.weapons=[...new Set([primary,unarmed])].map(R.weapon);
        }
        commit(s=>{
          if(id) s.units[s.units.findIndex(b=>b.id===id)]=a;
          else {
            s.units.push(a);s.turn||=a.id;
            if(!enemy||!s.selected||page==='warband') s.selected=a.id;
          }
          return (id?'更新属性 · ':'新增单位 · ')+a.name;
        },()=>{prefs=enemy?{target:a.id}:{};});
      });
    const fields=dialog.querySelector('form').elements;
    const toggle=()=>fields.master.closest('label').hidden=fields.kind.value!=='minion';
    toggle();
    fields.kind.onchange=()=>{
      toggle();
      const k=fields.kind.value;
      fields.heretic.checked=fields.side.value==='我方'&&['human','marine'].includes(k);
      if(!id) {
        const adjusted=R.actor({kind:k,s:+fields.s.value,t:+fields.t.value});
        for(const stat of ['sb','tb','wounds','maxWounds']) fields[stat].value=adjusted[stat];
        fields.infamy.value=fields.heretic.checked?20:0;fields.ip.value=fields.heretic.checked?2:0;
        const primary=R.presets.findIndex(w=>w.name===(k==='marine'?'军团爆弹枪':'激光枪'));
        if(primary>=0) fields.primary.value=primary;
      }
    };
    if(!id) {
      fields.side.onchange=()=>{fields.heretic.checked=fields.side.value==='我方'&&['human','marine'].includes(fields.kind.value);};
      for(const [stat,key] of [['s','sb'],['t','tb'],['infamy','ip']]) {
        fields[stat].oninput=()=>{
          fields[key].value=R.bonus(fields[stat].value)+(fields.kind.value==='marine'&&key!=='ip'?4:0);
          if(key==='tb'&&fields.kind.value==='minion') fields.wounds.value=fields.maxWounds.value=2*fields.tb.value;
        };
      }
    }
  }
  function opponent() {
    edit('从核心规则选择对手',grid(select('template','角色',R.adversaries.map((a,i)=>[i,a.name+' · '+a.specialty]))+
        field('quantity','添加数量',1,'number','min="1" max="20" required')+select('side','阵营',['敌方','中立','我方']))+
      '<div id="bcStats" class="bcCond"></div>'+
      flex(check('makeHorde','组成集群',false)+field('magnitude','规模',30,'number','min="1" max="999"'))+
      text('仅导入战斗数值与代表武器。特殊能力、光环、装备限制等请参阅原条文。集群通常以杂兵为基础，其他情况请 GM 核准。')+link('../blackcrusade/index.html?doc=npc.html','更多对手速查 ↗',true),
      data=>{
        const source=R.adversaries[+data.template];
        if(data.makeHorde&&!(+data.magnitude>0)) throw Error('请指定规模');
        const units=Array.from({length:+data.quantity},(_,i)=>R.actor({...source,side:data.side,
          name:source.name+(data.makeHorde?'集群':'')+(+data.quantity>1?' '+(i+1):''),
          ...(data.makeHorde?{kind:'horde',wounds:+data.magnitude,minor:false}:{})}));
        commit(s=>{
          s.units.push(...units);
          s.turn||=units[0].id;
          if(!s.selected||page==='warband') s.selected=units[0].id;
          return '加入战斗 · '+units.map(a=>a.name).join('、');
        },()=>{prefs={target:units[0].id};});
      },'加入战斗');
    const update=()=>{
      const a=R.adversaries[num('template',dialog)];
      byId('bcStats').innerHTML=flex('<b>WS '+a.ws+'　BS '+a.bs+'　TB '+a.tb+'　伤势 '+a.wounds+'</b>')+
        text(a.weapons.map(w=>w.name).join('、'))+text(a.notes||a.talents||'');
    };
    dialog.querySelector('[name=template]').onchange=update;
    update();
  }
  function equipment() {
    edit('管理装备',focus().weapons.map((w,i)=>flex('<div class="bcGrow"><strong>'+esc(w.name)+'</strong>'+text(weaponLine(w))+'</div>'+
      btn('weaponEdit','编辑',i)+btn('weaponRemove','移除',i,'bcDanger',focus().weapons.length===1),'bcItem')).join('')+
      flex(select('preset','制式武器',R.presets.map((w,i)=>[i,w.name]))+act('give','配发')+btn('custom','＋ 自定义武器')));
  }
  function weaponEditor(idx) {
    const fresh=idx==='new',w=fresh?R.weapon({name:''}):focus().weapons[idx];
    edit(fresh?'自定义武器':'调整武器',
      grid(str('name','武器名',w.name,'required autofocus')+select('kind','类别',{ranged:'远程',melee:'近战'},w.melee?'melee':'ranged')+
        str('damage','伤害（不含 SB）',w.damage,'required')+select('type','伤害类型',types,w.type)+field('pen','穿甲 Pen',w.pen)+field('range','射程（米）',w.range)+
        select('single','单发',[[1,'S'],[0,'−']],w.rof[0])+field('semi','半自动发数',w.rof[1])+field('auto','全自动发数',w.rof[2])+
        field('clip','弹匣容量',w.clip)+field('ammo','当前弹量',w.ammo)+str('reload','装填动作',w.reload))+
      (D100Kit.options(focus(),w).length?select('supply','装填来源',D100Kit.options(focus(),w),'keep')+text('切换来源只改变备弹扣除位置，换弹种时请核对武器参数和特性。'):'')+
      str('qualities','武器特性',w.qualities)+text('多项特性以空格分隔。可识别可靠、不可靠、过热、撕裂、精准、散射、喷射、爆炸、双联、风暴、热熔、重型、手枪、极限、腐化、灵能、克敌、破坏、亚空间武器等。')+
      flex(check('jammed','卡壳',w.jammed)+check('hot','过热',w.hot)),data=>{
        R.parseDamage(data.damage);
        const x=R.weapon({...w,...data,melee:data.kind==='melee',rof:[data.single,data.semi,data.auto]});
        D100Kit.bind(x,data.supply);
        delete x.supply;
        if (!R.modeList(x).length) throw Error('请至少选择一种射击模式');
        if (!x.melee&&x.range<=0) throw Error('请输入有效射程');
        commit((s,a)=>{
          if (fresh) a.weapons.push(x); else a.weapons[idx]=x;
          return a.name+' · 更新装备 '+x.name;
        },()=>{prefs={weapon:fresh?focus().weapons.length-1:idx};});
      });
  }
  function download(data,filename) {
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    a.download=filename;a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  function archive() {
    edit('战斗存档',
      text('当前浏览器会自动保存。导入存档会替换战帮、遭遇和记录，可撤销。')+
      flex(act('export','导出 JSON')+btn('empty','新建空白战斗')+btn('example','载入训练示例'))+
      field('file','读取个人战斗存档','','file','accept=".json" required'),async()=>{
        const f=dialog.querySelector('[name=file]').files[0];
        const data=validate(JSON.parse(await f.text()));
        commit(s=>{Object.assign(s,data);},()=>{prefs={};});
      },'载入存档');
  }
  function importer() {
    edit('导入开卡器角色',
      text('可多选 BC 开卡器文件，或粘贴一张角色卡。新版 JSON 可保留别名、逐件品质和弹药数量。若显示「待选备弹」，请在管理装备中编辑武器，选择装填来源。')+
      field('file','角色文件','','file','multiple accept=".txt,.json,.md"')+
      '<label>粘贴角色卡<textarea name="paste" rows="6"></textarea></label>'+select('side','阵营',['我方','敌方','中立']),
      async data=>{
        const files=Array.from(dialog.querySelector('[name=file]').files);
        if (data.paste.trim()) files.push({name:data.paste.trim().startsWith('{')?'card.json':'card.txt',text:async()=>data.paste});
        if (!files.length) throw Error('请选择文件或粘贴角色卡');
        const added=[];
        for (const f of files) {
          const result=await window.BCImport.parse(await f.text(),f.name);
          for (const x of [result].flat()) added.push(R.actor({...x,id:R.uid(),side:data.side}));
        }
        if (!added.length) throw Error('未找到可导入角色');
        commit(s=>{
          s.units.push(...added);s.selected=added[0].id;s.turn||=s.selected;
          return '导入角色 · '+added.map(a=>a.name).join('、');
        },()=>{prefs={};});
      },'导入');
  }

  function render() {
    const a=focus();
    const pageView={attack:attackPanel,initiative,warband,grapple:grapplePanel,field:fieldPanel,critical:criticalPanel,dice:dicePanel,help,
      log:()=>block('战斗记录',state.log.map(report).join('')||text('尚无记录'),btn('logExport','导出记录'))};
    const showPerson=a&&!['log','help'].includes(page);
    const html=showPerson?person(a)+(pageView[page]?pageView[page](a):'<div id="bcChaosPane"></div>'):['log','help'].includes(page)?pageView[page]():
      block('建立参战名单',text('先添加己方和敌方单位。每名角色可以有独立的装备与仆从。')+flex(act('add','＋ 添加单位')+btn('import','导入角色')+btn('example','训练示例')));
    desk.innerHTML=top()+'<div class="bcSplit">'+roster()+'<div class="bcStack">'+html+
      (state.log.length&&pageView[page]&&!['log','help'].includes(page)?block('最新记录',report(state.log[0])+'<div id="bcRecent"></div>',link('?mode=log','全部记录 ›'),'bcRecent'):'')+
      '</div></div>';
    const pane=byId('bcChaosPane');
    if (pane) chaos.mount(pane,{mode:page,actor:a,units:state.units,compact:state.compact,update:fn=>commit((s,b)=>fn(b,s.units,s)),notice});
    preview();
  }
  function resetRound(s) {
    s.round++;
    s.units.forEach(a=>{
      if(!active(a)) return;
      a.reactions=1;
      for (const w of a.weapons) if (w.cooldown>0&&!--w.cooldown) w.hot=false;
    });
    s.turn=s.units.find(active)?.id||'';
    s.selected=s.turn||s.units[0]?.id||'';
    if (s.turn) R.beginTurn(item(s));
  }
  function sortUnits(s) {
    s.units.sort((a,b)=>b.init-a.init||b.ag-a.ag);
  }
  function rollInit(s) {
    for(const a of s.units.filter(active)) a.init=R.initiative(a,s.units);
    // Shuffle before the stable sort for exact ties.
    for(let i=s.units.length-1;i>0;i--) {
      const j=R.roll(i+1)-1;
      [s.units[i],s.units[j]]=[s.units[j],s.units[i]];
    }
    sortUnits(s);
    s.turn=s.units.find(active)?.id||'';
    s.selected=s.turn||s.units[0]?.id||'';
    return '掷先攻 · '+s.units.filter(active).map(a=>a.name+' '+a.init).join('，');
  }
  function resetPrefs() {prefs={};}
  function confirmReplace(demo) {
    edit(demo?'载入训练示例':'新建战斗',text('这会替换个人战斗中的所有单位和记录。重要战斗请先导出存档。'),
      ()=>commit(s=>{Object.assign(s,fresh(demo));},resetPrefs),'确认替换');
  }
  function dispatch(id,data) {
    const a=focus();
    if (id==='dismiss') return dialog.close();
    if (id==='adversary') return opponent();
    if (id==='frenzy') return commit((s,b)=>{R.spend(b,'frenzy',2);b.frenzyPending=true;return b.name+' · 蓄怒，下轮进入狂暴';});
    if (id==='calm'||id==='endFrenzy') return commit((s,b)=>R.calm(b,val('calmRoll'),id==='endFrenzy'));
    if (id==='minion'||id==='horde') return editActor(null,id==='horde',id);
    if (id==='add'||id==='newEnemy') return editActor(null,id==='newEnemy');
    if (id==='edit'||id==='editTarget') return editActor(data||a.id);
    if (id==='import') return importer();
    if (id==='archive') return archive();
    if (id==='export'||id==='logExport') return download(id==='export'?state:state.log,'BC-'+(id==='export'?'战斗':'记录')+'-R'+state.round+'.json');
    if (id==='example'||id==='empty') return confirmReplace(id==='example');
    if (id==='clearDemo') return edit('清空训练示例',text('只删除训练示例中的预设单位，保留自行添加或导入的角色。'),
      ()=>commit(s=>{
        s.units=s.units.filter(a=>!a.example);
        for(const u of s.units) {
          if(u.grapple&&!item(s,u.grapple)) R.release(u);
          if(u.master&&!item(s,u.master)) u.master='';
        }
        s.demo=false;
        s.turn=s.selected=s.units[0]?.id||'';
        return '已清空训练示例';
      },resetPrefs),'确认清空');
    if (id==='undo') {
      if (history.length) {state=history.shift();prefs={};save();render();notice('已撤销上一次操作');}
      return;
    }
    if (id==='pick') {state.selected=data;prefs={};save();render();return;}
    if (id==='rollInit') return commit(rollInit,resetPrefs);
    if (id==='sort') return commit(s=>{sortUnits(s);return '已按先攻排序';});
    if (id==='up'||id==='down') return commit((s,b)=>{
      const i=s.units.indexOf(b),j=i+(id==='up'?-1:1);
      if (!s.units[j]) throw Error('已到先攻序列边界');
      [s.units[i],s.units[j]]=[s.units[j],b];
      return b.name+' · 顺序调整至第 '+(j+1)+' 位';
    });
    if (id==='round'||id==='next') return commit(s=>{
      if(!s.units.some(active)) throw Error('没有可行动的单位');
      const i=s.units.findIndex(a=>a.id===s.turn), next=s.units.slice(i+1).find(active);
      if (!next||id==='round') resetRound(s);
      else {s.turn=s.selected=next.id;R.beginTurn(next);}
      return '开始行动 · '+item(s).name;
    },resetPrefs);
    if (id==='remove') return edit('删除单位',text('从战斗移除 '+a.name+'？其仆从将保留在战场上。'),
      ()=>commit((s,b)=>{
        if (b.grapple) R.release(b,item(s,b.grapple));
        for (const u of s.units) if(u.master===b.id) u.master='';
        s.units.splice(s.units.indexOf(b),1);
        if (s.turn===b.id) s.turn=s.units.find(active)?.id||'';
        s.selected=s.turn||s.units[0]?.id||'';
        return '移除单位 · '+b.name;
      },resetPrefs),'确认移除');
    if (id==='weapons') return equipment();
    if (id==='custom'||id==='weaponEdit') return weaponEditor(id==='custom'?'new':data);
    if (id==='weaponRemove'||id==='give') {
      const preset=num('preset',dialog);
      commit((s,b)=>{
        if (id==='give') {
          b.weapons.push(R.weapon(R.presets[preset]));
          return b.name+' · 配发 '+b.weapons.at(-1).name;
        }
        return b.name+' · 移除 '+b.weapons.splice(+data,1)[0].name;
      },()=>{prefs={weapon:id==='give'?focus().weapons.length-1:0};});
      equipment();return;
    }
    if (id==='attack') {
      const p=params();
      commit((s,b)=>R.attack(s.units,b,b.weapons[p.weapon],item(s,p.target),p),r=>{
        preserve();
        if (r.coverLeft?.[p.target]!=null) prefs.cover=r.coverLeft[p.target];
        for (const [k,v] of Object.entries(r.coverLeft||{})) prefs['cover'+k]=v;
        prefs.aim=0;
      });
      desk.querySelector('.bcRecent')?.scrollIntoView({block:'nearest'});
      return;
    }
    if (['reload','cool','unjam'].includes(id)) {
      preserve();
      return commit((s,b)=>{
        const w=b.weapons[prefs.weapon||0];
        if (id==='reload') return R.reload(b,w);
        if (id==='cool') {w.hot=false;w.cooldown=0;return w.name+' · GM 确认冷却完成';}
        R.spend(b,'unjam',2);
        const t=R.test(b.bs,b.fatigue?-10:0,val('roll'));
        if (t.ok){w.jammed=false;w.ammo=0;}
        return w.name+' · 排障 '+t.text+(t.ok?'，丢弃剩余弹药':'');
      });
    }
    if (id==='saveStatus') return commit((s,b)=>{
      const previous={...b};
      for (const k of Object.keys(statusStats)) b[k]=num(k);
      syncChaos(previous,b,val('cpSource'));
      if (b.maxWounds<1||b.wounds>b.maxWounds||b.reactions<0) throw Error('请检查伤势或反应次数');
      for (const k of Object.keys(activeFlags)) b[k]=val(k);
      return b.name+' · 状态已更新';
    });
    if (id==='resetTurn'||id==='startHere') return commit((s,b)=>{
      if (!active(b)) throw Error('该单位已退场');
      if (id==='startHere') s.turn=b.id;
      R.beginTurn(b);
      return b.name+' · 本回合开始';
    });
    if (id==='action') return commit((s,b)=>{
      const [label,cost,note]=actions[data];
      R.spend(b,data,cost);
      if (data==='prone'||data==='stand') b.prone=data==='prone';
      b.aim=data==='aim'?20:0;
      if (data==='guard') b.reactions++;
      if (data==='brace') b.braced=true;
      if (['move','fullMove','run','jump','disengage','tactical'].includes(data)) b.braced=false;
      if (data==='wait') b.spent=2;
      const lines=[b.name+' · '+label+' '+val('actionNote'),note];
      return {lines};
    });
    if(id==='manoeuvre') return commit((s,b)=>R.manoeuvre(b,item(s,val('meleeTarget')),collect(desk)));
    if(id==='escape'||id==='freeSnare') return commit((s,b)=>{
      if (id==='freeSnare') {b.snared=false;b.snareMod=0;return b.name+' · 解除缠绕';}
      R.spend(b,'escape',0);
      const t=R.test(b[val('method')],num('snareMod')-(b.fatigue&&!b.frenzy?10:0),val('snareDie'));
      if(t.ok){b.snared=false;b.snareMod=0;}
      return b.name+' · 脱困 '+t.text;
    });
    if(id==='cripple'||id==='clearCripple') return commit((s,b)=>{
      if (id==='clearCripple') {b.cripple=0;return b.name+' · 解除残缺';}
      if(b.acted.includes('cripple')) throw Error('本回合已经结算残缺');
      b.acted.push('cripple');R.lose(b,b.cripple);
      return {lines:[b.name+' · 残缺伤害 '+b.cripple+'，剩余 '+b.wounds],
        critical:b.wounds<0?[{who:b.name,id:'crit-R-body',kind:'致命伤',value:-b.wounds}]:[]};
    });
    if(id==='equipUnarmed') return commit((s,b)=>{
      if(!b.weapons.some(w=>w.name==='徒手')) b.weapons.push(R.weapon(R.presets.at(-1)));
      return b.name+' · 可在武器列表中选择徒手';
    });
    if(id==='grapple') return commit((s,b)=>R.grapple(s.units,b,collect(desk)));
    if(id==='release') return commit((s,b)=>R.release(b,item(s,b.grapple)));
    if(id==='bind') return commit((s,b)=>{
      b.master=val('master');
      return b.name+' · 主人 '+(item(s,b.master)?.name||'未指定');
    });
    if(id==='loyalty') return commit((s,b)=>R.loyalty(s.units,b,val('reason'),num('loyaltyMod'),val('loyaltyRoll')));
    if(id==='restore') return commit((s,b)=>{b.disobedient=false;return b.name+' · 恢复玩家控制';});
    if(id==='saveMixed') return commit(s=>{s.mixed=val('mixed');return '混编选规已'+(s.mixed?'启用':'关闭');});
    if(id==='mag') return commit((s,b)=>{
      const mag=num('mag'),max=num('maxMag');
      if(mag<0||mag>max||max<1) throw Error('请核对当前与初始规模');
      b.maxWounds=max;
      if(mag<b.wounds) R.lose(b,b.wounds-mag);
      b.wounds=mag;
      if(mag) b.dead=false;
      b.sizeMod=val('sizeMod');b.fearless=val('fearless');
      if(b.fearless) b.broken=b.morale=false;
      return b.name+' · 规模 '+b.wounds+' / '+b.maxWounds;
    });
    if(id==='hurtMob') return commit((s,b)=>{
      R.lose(b,num('magLoss'));
      return b.name+' · 剩余规模 '+b.wounds;
    });
    if(id==='morale') return commit((s,b)=>R.morale(b,num('breakMod'),val('breakRoll')));
    if(id==='rally') return commit((s,b)=>{b.morale=false;b.broken=false;b.roundLoss=0;return b.name+' · GM 解除溃败';});

    if (['pin','recover','safe','engaged'].includes(id)) return commit((s,b)=>{
      if (id==='engaged'){b.pinned=false;return b.name+' · 进入近战，摆脱压制';}
      return R.pin(b,(id==='pin'?num('pinMod'):id==='safe'?30:0)+num('pinGM'),val('pinInput'),id!=='pin');
    });
    if (id==='fear') return commit((s,b)=>{
      const r=R.fear(b,num('fearLevel'),num('fearGM'),val('fearInput'),val('shockInput'),val('combatFear'),val('fearInfamy'));
      return {lines:[r.text],critical:r.shock?[{id:'shock',kind:'冲击',who:b.name,value:r.shock}]:[]};
    });
    if (id==='snap'||id==='noFear') return commit((s,b)=>{
      const t=id==='snap'?R.test(b.wp,num('fearGM')-(b.fatigue?10:0),val('fearInput')):null;
      if (!t||t.ok) b.fear=false;
      return b.name+' · '+(t?t.text:'手动解除恐惧');
    });
    if(id==='disorder') return commit((s,b)=>{
      const t=R.test(b.wp,num('fearGM')-(b.fatigue?10:0),val('fearInput'));
      b.disorder=false;
      return b.name+' · 精神障碍 '+t.text+(t.ok?'':'，按信仰 '+b.alignment+' 决定障碍');
    });
    if(id==='burn') return commit((s,b)=>{
      b.burning=true;
      const n=R.die(val('burnRoll'),10),loss=Math.max(0,n-b.tb);
      b.wounds-=loss;b.fatigue++;
      const t=R.test(b.wp,-10,val('fireTest'));
      if (!t.ok) b.spent=2;
      return {lines:[b.name+' · 着火 · 伤害 '+n+' − TB '+b.tb+'，失去 '+loss+' 伤势，疲劳 +1',
        'WP '+t.text+(t.ok?'':'，本回合只能惊叫奔跑')],critical:loss&&b.wounds<0?[{who:b.name,id:'crit-E-body',kind:'致命伤',value:-b.wounds}]:[]};
    });
    if(id==='extinguish') return commit((s,b)=>{
      R.spend(b,'extinguish',2);
      b.prone=true;
      const t=R.test(b.ag,-20+num('fireGM')-(b.fatigue?10:0),val('fireTest'));
      b.burning=!t.ok;
      return b.name+' · 卧倒扑火 '+t.text;
    });
    if(id==='bleed') return commit((s,b)=>{
      const n=R.die(val('bloodRoll'));
      b.bleeding=true;
      if(n<=10)b.dead=true;
      return b.name+' · 失血 D100 '+n+(n<=10?'，死亡。异端可决定是否牺牲恶名':'，仍在失血');
    });
    if(id==='staunch'||id==='staunchHard') return commit((s,b)=>{
      const t=R.test(num('med'),(id==='staunch'?-10:-30)-(b.fatigue?10:0),val('medRoll'));
      if(t.ok)b.bleeding=false;
      return b.name+' · 止血 '+t.text;
    });
    if (id==='crit'||id==='fury') {
      const severity=id==='fury'?R.roll(5):num('severity');
      byId('bcCrit').innerHTML=ref('crit-'+val('type')+'-'+val('place'),severity);
      return;
    }
    if (id==='apply'||id==='retire') return commit((s,b)=>{
      if (id==='retire') {b.dead=!b.dead;return b.name+' · '+(b.dead?'退场':'返回战场');}
      b.wounds=Math.min(b.maxWounds,b.wounds-num('net')+num('heal'));
      return b.name+' · 调整后伤势 '+b.wounds;
    });
    if (id==='test') return commit((s,b)=>b.name+' · '+val('char').toUpperCase()+' · '+
      R.test(b[val('char')],num('testMod')-(b.fatigue?10:0),val('testInput')).text);
    if (id==='dice') return commit(()=>{
      const formula=data||val('formula').replace(/\s/g,'');
      const m=/^(\d{0,3})d(\d{1,4})([+-]\d+)?$/i.exec(formula);
      if (!m||+m[1]>100||+m[2]<2) throw Error('骰式例如 2d10+3，最多 100 枚骰');
      const dice=Array.from({length:+m[1]||1},()=>R.roll(+m[2]));
      return formula+' · ['+dice.join('，')+'] = '+dice.reduce((sum,n)=>sum+n,R.num(m[3]));
    });
  }
  function click(event) {
    const el=event.target.closest('[data-bc]');
    if (!el||el.disabled) return;
    try {dispatch(el.dataset.bc,el.dataset.val);}
    catch(e) {if (dialog.open) byId('bcError').textContent=e.message;else notice(e.message);}
  }
  desk.addEventListener('click',click);
  dialog.addEventListener('click',click);
  desk.addEventListener('input',preview);
  desk.addEventListener('change',e=>{
    const name=e.target.name;
    if (byId('bcAttack')&&['weapon','mode','target','reaction','pair'].includes(name)) {
      prefs=collect(byId('bcAttack'));
      if (name==='weapon') {delete prefs.mode;delete prefs.las;delete prefs.maximal;delete prefs.grapple;delete prefs.unbraced;delete prefs.distance;}
      if (name==='target') for (const k of ['tb','cover','reactRoll','agRoll','pinRoll','reaction','shieldRoll','flameRoll','igniteRoll','toxinRoll','toxinDamage','snareRoll','stunRoll','parryWeapon','breakRoll']) delete prefs[k];
      const old=byId('bcAttack');
      const opened=Array.from(old.querySelectorAll('details[open] summary'),el=>el.textContent);
      old.outerHTML=attackPanel(focus());
      // A change of weapon, mode or defence should not erase tabletop dice already entered.
      const updated=byId('bcAttack');
      for (const field of updated.querySelectorAll('input')) {
        if (field.type!=='checkbox'&&prefs[field.name]!=null) field.value=prefs[field.name];
      }
      for (const details of updated.querySelectorAll('details')) {
        if (opened.includes(details.querySelector('summary')?.textContent)) details.open=true;
      }
      preview();
      desk.querySelector('[name="'+name+'"]')?.focus({preventScroll:true});
    }
  });
  render();
  save();
})();
