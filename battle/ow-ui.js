(() => {
  'use strict';
  const R=OWRules, byId=id=>document.getElementById(id), desk=byId('owPersonal'), dialog=byId('owEdit');
  const modes={attack:'PERSONAL COMBAT',initiative:'INITIATIVE',orders:'COMRADE ORDERS',vehicle:'VEHICLE COMBAT',
    field:'PINNING & FEAR',critical:'CRITICAL DAMAGE',dice:'FIELD REFERENCE',kit:'LOGISTICS',log:'AFTER ACTION REPORT',help:'FIELD MANUAL'};
  const menu=byId('owMenu'), side=byId('owSidebar');
  const query=new URLSearchParams(location.search).get('mode');
  const page=Object.hasOwn(modes,query)?query:'attack';
  const current=side.querySelector('a[href="?mode='+page+'"]');
  current.setAttribute('aria-current','page');
  byId('owTitle').textContent=current.textContent;
  byId('owSub').textContent=modes[page];
  document.title=current.textContent+' · 唯有战争';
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
    byId('owNotice').textContent=msg;
    timer=setTimeout(()=>{byId('owNotice').textContent='';},4500);
  }
  const key='40K.OW.encounter.v1';
  function fresh(demo=true) {
    const units=demo?R.sample().map(a=>({...a,example:true})):[];
    return {schema:1,demo,round:1,units,turn:units[0]?.id||'',selected:units[0]?.id||'',log:[],rating:10};
  }
  function validate(data) {
    if (data?.schema!==1 || !Array.isArray(data.units)||!Array.isArray(data.log)) throw Error('请选择本终端导出的个人战斗存档');
    data.units=data.units.map(R.actor);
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
  window.OWDesk={units:()=>R.clone(state.units)};
  window.addEventListener('pageshow',e=>{if(e.persisted) location.reload();});
  if (page==='vehicle') {
    desk.hidden=true;
    byId('owVehicle').hidden=false;
    window.OWVehicle.mount(byId('owVehicle'),window.OWDesk.units());
    return;
  }
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const text=(s)=>'<p class="owHint">'+esc(s)+'</p>';
  const flex=(s,cl='')=>'<div class="owRow '+cl+'">'+s+'</div>';
  const grid=(s,cl='')=>'<div class="owGrid '+cl+'">'+s+'</div>';
  const title=(s,actions='')=>'<div class="owHeading"><h2>'+esc(s)+'</h2>'+actions+'</div>';
  const block=(s,body,actions='',cl='')=>'<section class="owCard '+cl+'">'+title(s,actions)+body+'</section>';
  const more=(s,body,open=false)=>'<details'+(open?' open':'')+'><summary>'+esc(s)+'</summary>'+body+'</details>';
  const btn=(id,s,data='',cl='',disabled=false)=>'<button type="button" data-o="'+esc(id)+'" data-val="'+esc(data)+'" class="'+cl+'"'+(disabled?' disabled':'')+'>'+esc(s)+'</button>';
  const act=(id,s,data='',disabled=false)=>btn(id,s,data,'primary',disabled);
  const link=(href,s,newTab=false)=>'<a href="'+esc(href)+'"'+(newTab?' target="_blank" rel="noopener"':'')+'>'+esc(s)+'</a>';
  const tab=(id,s,value='')=>link('../tables/index.html?system=onlywar&id='+encodeURIComponent(id)+(value!==''?'&value='+encodeURIComponent(value):''),s+' ↗',true);
  const select=(id,label,list,v,extra='')=>'<label>'+esc(label)+'<select name="'+esc(id)+'" '+extra+'>'+
    (Array.isArray(list)?list:Object.entries(list)).map(row=>{
      const [k,s]=Array.isArray(row)?row:[row,row];
      return '<option value="'+esc(k)+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(s)+'</option>';
    }).join('')+'</select></label>';
  const field=(id,label,v='',type='number',extra='')=>'<label>'+esc(label)+'<input name="'+esc(id)+'" type="'+type+'" value="'+esc(v)+'" '+extra+'></label>';
  const str=(id,label,v='',extra='')=>field(id,label,v,'text',extra);
  const check=(id,label,on)=>'<label class="owCheck"><input type="checkbox" name="'+esc(id)+'"'+(on?' checked':'')+'>'+esc(label)+'</label>';
  const d100=(id,label='手动 D100')=>str(id,label,'','placeholder="自动" inputmode="numeric" maxlength="3"');
  const val=(id,root=desk)=>{
    const el=root.querySelector('[name="'+id+'"]');
    return el?.type==='checkbox'?el.checked:el?.value;
  };
  const num=(id,root=desk)=>R.num(val(id,root));
  const item=(s,id=s.selected)=>s.units.find(a=>a.id===id);
  const focus=()=>item(state);
  const enemy=(a,id)=>state.units.find(b=>b.id!==a.id&&b.id===id)||state.units.find(b=>a.side!==b.side&&!b.dead)||state.units.find(b=>b.id!==a.id);
  const activeFlags={pinned:'受压制',fear:'恐惧',prone:'卧倒',stunned:'震慑',dead:'退场'};
  const tags=a=>Object.keys(activeFlags).filter(k=>a[k]).map(k=>activeFlags[k]).concat(a.fatigue?['疲劳 '+a.fatigue]:[],a.fatigue>a.tb?['昏迷']:[]).join(' · ');
  const types={E:'能量 E',R:'撕裂 R',I:'冲击 I',X:'爆炸 X'};
  const stats={ws:'近战 WS',bs:'射击 BS',s:'力量 S',t:'坚韧 T',ag:'敏捷 Ag',int:'智力 Int',per:'感知 Per',wp:'意志 WP',fel:'交际 Fel'};
  const statusStats={maxWounds:'伤势上限',wounds:'当前伤势',fatigue:'疲劳',fate:'命运点',insanity:'疯狂',corruption:'腐化',init:'先攻',reactions:'剩余反应'};
  const numbers=(list,a)=>Object.entries(list).map(([k,s])=>field(k,s,a[k])).join('');
  function ref(id,value) {
    const table=window.OW_TABLES?.find(t=>t.id===id);
    const row=table?.rows.slice(1).find(r=>{
      const val=String(r[0]), range=val.match(/\d+/g)?.map(Number);
      return range && value>=range[0] && (val.includes('+')||value<=(range[1]||range[0]));
    });
    return tab(id,(table?.title||'参阅规则')+' '+value,value)+(row?'　'+esc(row.slice(1).join(' · ')):'');
  }
  function record(result) {
    if (!result) return;
    const r=typeof result==='string'?{lines:[result]}:result;
    state.log.unshift({round:state.round,...r});
    state.log.length=Math.min(150,state.log.length);
  }
  function commit(fn,after) {
    const draft=R.clone(state);
    const result=fn(draft,item(draft));
    history.unshift(state);
    history.length=Math.min(history.length,15);
    state=draft;
    record(result);
    after?.(result);
    save();render();
  }
  function report(r) {
    if (!r) return '';
    return '<article class="owReport"><strong>第 '+esc(r.round)+' 轮　'+esc(r.lines[0])+'</strong>'+
      r.lines.slice(1).map(s=>'<div>'+esc(s)+'</div>').join('')+
      (r.critical||[]).map(c=>'<p><b>'+esc(c.who)+' · '+esc(c.kind)+'</b>　'+ref(c.id,c.value)+'</p>').join('')+'</article>';
  }
  function top() {
    return flex('<b class="owRound">第 '+esc(state.round)+' 轮</b>'+
      btn('next','下一位 ›','', 'primary',!state.units.length)+btn('round','新一轮','', '',!state.units.length)+btn('undo','撤销','', '',!history.length)+
      '<span class="owGrow"></span>'+btn('add','＋ 添加单位')+btn('import','导入角色')+btn('archive','战斗存档'),'owBar')+
      (state.demo?flex('训练示例 · 可直接试射，或清空示例后添加自己的小队。'+btn('clearDemo','清空示例'),'owDemo'):'')+
      (!persisted?text('本机保存不可用。离开本页前请导出战斗存档。'):'');
  }
  function roster() {
    const units=state.units.map(a=>'<li class="'+(a.id===state.selected?'selected ':'')+(a.dead?'out':'')+'">'+
      '<button data-o="pick" data-val="'+esc(a.id)+'"><span class="owInit">'+esc(a.init)+'</span><span><b>'+
      (a.id===state.turn?'▸ ':'')+esc(a.name)+'</b><small>'+esc(a.side)+' · 伤势 '+esc(a.wounds)+' / '+esc(a.maxWounds)+
      (a.friends.length?' · 战友 '+a.friends.filter(R.alive).length:'')+'</small>'+
      (tags(a)?'<em>'+esc(tags(a))+'</em>':'')+'</span></button></li>').join('');
    return '<aside class="owRoster">'+block('先攻序列','<ol>'+units+'</ol>'+
      (state.units.length?flex(btn('up','上移')+btn('down','下移')+btn('sort','按值排序'),'owCompact'):'')+
      text('▸ 标记当前回合。点名字切换操作对象。'),btn('rollInit','掷先攻'))+'</aside>';
  }
  function person(a) {
    return block(a.name,
      flex('<span>'+esc([a.side,a.regiment,a.specialty].filter(Boolean).join(' · '))+'</span><b>WS '+esc(a.ws)+'　BS '+esc(a.bs)+'　TB '+esc(a.tb)+'</b>'+
        '<span>剩余 '+Math.max(0,(a.pinned?1:2)-a.spent)+' 半动作 · '+esc(a.reactions)+' 反应</span>','owMeta')+
      (tags(a)?'<strong class="owBad">'+esc(tags(a))+'</strong>':'')+
      (a.talents||a.notes?more('天赋与备注',text([a.talents,a.notes].filter(Boolean).join(' ｜ '))):''),
      flex(btn('edit','管理属性')+btn('weapons','管理装备')+btn('remove','删除单位','','owDanger')),'owPerson');
  }

  let prefs={};
  function collect(root) {
    const x={};
    root.querySelectorAll('input[name],select[name],textarea[name]').forEach(el=>{x[el.name]=el.type==='checkbox'?el.checked:el.value;});
    return x;
  }
  function params() {
    const x=collect(byId('owAttack'));
    x.parts=['head','arm','body','leg'].filter(k=>x['cover'+k]);
    x.extras=state.units.filter(b=>x['extra'+b.id]).map(b=>({
      id:b.id,count:x['shots'+b.id],reaction:x['reaction'+b.id],reactRoll:x['reactRoll'+b.id],cover:x['cover'+b.id]
    }));
    return x;
  }
  function preserve() {
    if (!byId('owAttack')) return;
    prefs=collect(byId('owAttack'));
    for (const key of ['roll','reactRoll','damageRolls','agRoll','pinRoll','override']) delete prefs[key];
  }
  function friendLine(a) {
    return a.friends.length?flex(a.friends.map(f=>'<b>'+esc(f.name)+' · '+(R.close(f)?'协同':'未协同')+' · '+R.status(f)+'</b>'+
      (f.fear||f.pinned?'受限':f.orders.map(o=>esc(R.orders[o]?.[0])).join('、'))+
      (R.ready(f)&&R.close(f)&&f.used<2?btn('volley','远程齐射 +5',f.id)+btn('close','近身作战',f.id):'')).join('')+
      '<span class="owGrow"></span>'+link('?mode=orders','全部命令 ›'),'owFriendLine'):'';
  }
  const cost=n=>n===1?'半动作':'全动作';
  const rate=w=>w.rof.map((s,i)=>s?(i===0?'S':s):'–').join('/');
  function weaponLine(w) {
    return [w.melee?'近战':w.range+' 米　'+rate(w),w.damage+' '+w.type+(w.melee?' + SB':''),'Pen '+w.pen,
      !w.melee&&w.clip?R.has(w,'thrown')?'剩余 '+w.ammo+' 枚':'弹药 '+w.ammo+'/'+w.clip+'　装填 '+(w.reloadLeft?'余 '+w.reloadLeft+' 个半动作':w.reload):'',
      w.qualities+D100Kit.summary(focus(),w),w.hot?'过热':w.jammed?'卡壳':''].filter(Boolean).join(' · ');
  }
  function attackPanel(a) {
    const p=prefs, b=enemy(a,p.target);
    if (!b) return block('选择目标',text('还没有其他单位。添加一个目标即可开始。')+act('newEnemy','＋ 添加敌人'));
    const wi=a.weapons[p.weapon]?+p.weapon:0,w=a.weapons[wi],m=R.modeList(w),mode=m.includes(p.mode)?p.mode:m[0];
    const melee=w.melee,spray=mode==='spray',area=spray||R.has(w,'blast'),multi=area||['suppressSemi','suppressAuto','semi','auto','swift','lightning'].includes(mode)||R.has(w,'storm')||R.has(w,'twin');
    const reactions=[['none','不反应'],['dodge','闪避 '+b.dodge],...(melee?[['parry','招架 '+b.parry]]:[])];
    const units=state.units.filter(u=>u.id!==a.id);
    const same=b.id===p.target;
    const loaders=a.friends.filter(f=>R.ready(f)&&R.close(f)&&f.used<2);
    const loaderPanel=!melee&&!R.has(w,'thrown')&&loaders.length&&w.ammo<w.clip&&R.reloadCost(w)?
      more('装填手协助 · 需已习得被动能力',flex(select('loader','协同战友',loaders.map(f=>[f.id,f.name+' · 剩 '+(2-f.used)+' 半动作']))+
        btn('assist','分担半动作',1)+btn('assist','尽量装填',2))):'';
    const weaponStep=block('1　选择武器与攻击方式',
      grid(select('weapon','武器',a.weapons.map((w,i)=>[i,w.name]),wi)+select('mode','攻击方式',m.map(k=>[k,R.modes[k][0]+' · '+cost(R.modes[k][2])]),mode)+
        (spray||mode==='all'?'':select('aim','瞄准',[['0','未瞄准'],['10','半动作 +10'],['20','此前已全瞄 +20']],p.aim??a.aim))+
        (melee?'':field('distance','距离（米）',p.distance??(spray?10:30),'number','min="0" step="0.1"'))+
        (R.has(w,'variable')?select('las','激光功率',['标准','过充 +1，耗弹 ×2','过载 +2 / 穿甲 +2，耗弹 ×4'].map((s,i)=>[i,s]),p.las):'')+
        (mode==='called'?select('called','指定部位',R.locations,p.called):''))+
      flex('<span>'+esc(weaponLine(w))+'</span>'+(melee||R.has(w,'thrown')?'':w.hot?btn('cool','结束冷却'):w.jammed?btn('unjam','排除卡壳'):btn('reload','装填')),'owWeapon')+loaderPanel+
      friendLine(a),btn('custom','＋ 自定义武器'));
    const loose=b.friends.filter(f=>R.alive(f)&&!R.close(f));
    const near=b.friends.filter(R.close);
    const group=multi&&units.length>1?more(area?'范围内其他单位':mode.startsWith('suppress')?'压制区内其他单位':'分配额外命中',
      text(area?'勾选范围内单位。GM 确认各自是否能离开作用区。':mode.startsWith('suppress')?'所有区内目标分别检定压制，命中随机分配。':
        '首击留给原目标。额外目标须在允许范围内且不能更难命中，按下列顺序分配。')+
      units.filter(u=>u!==b&&!u.dead).map(u=>grid(check('extra'+u.id,u.name,p['extra'+u.id])+
        (area||mode.startsWith('suppress')?'':field('shots'+u.id,'分配击数',p['shots'+u.id]||1))+
        select('reaction'+u.id,'反应',melee?{none:'不反应',dodge:'闪避',parry:'招架'}:{none:'不反应',dodge:'闪避'},p['reaction'+u.id])+
        d100('reactRoll'+u.id,'反应骰')+(melee?'':field('cover'+u.id,'掩体 AP',p['cover'+u.id]||0)),'owMinor')).join(''),!!Object.keys(p).find(k=>k.startsWith('extra')&&p[k])):'';
    const targetStep=block('2　选择目标与防御',
      grid(select('target','目标',units.map(u=>[u.id,u.name+' · '+u.wounds+' 伤势'+(u.dead?'（退场）':'')]),b.id)+
        field('tb','本次 TB',same?p.tb??b.tb:b.tb,'number','min="0"')+
        (melee||spray?'':field('cover','掩体 AP',same?p.cover??0:0,'number','min="0"'))+
        select('reaction','反应 · 剩余 '+b.reactions,reactions,p.reaction)+
        (p.reaction&&p.reaction!=='none'?field('reactMod','反应修正',p.reactMod||0)+d100('reactRoll','反应骰'):'')+
        (spray?d100('agRoll','目标敏捷骰'):'')+
        ((mode.startsWith('suppress')||R.active(a,'hail'))?d100('pinRoll','压制骰'):'')+
        (loose.length?select('friendId','独立目标',[['','角色本人'],...loose.map(f=>[f.id,f.name])],p.friendId):'')+
        (near.length?select('divert','协同战友',[['',area?'同受范围命中':'双数转移 1 击'],...(!area?near.map(f=>[f.id,'转给 '+f.name]):[]),['none','GM 排除战友']],p.divert):''))+
      ((!melee&&!spray)?flex('<span>受掩部位</span>'+[['head','头'],['arm','臂'],['body','躯干'],['leg','腿']].map(([k,s])=>check('cover'+k,s,p['cover'+k]??['body','leg'].includes(k))).join('')+tab('cover','掩体表'),'owChecks'):'')+
      group,btn('editTarget','目标属性',b.id));
    const options=more('环境、天赋与 GM 修正',grid(
      field('talent','天赋／装备',p.talent||0)+field('gm','GM 命中',p.gm||0)+field('damageMod','附加伤害',p.damageMod||0)+field('penMod','附加穿甲',p.penMod||0)+
      select('size','体型修正',[-30,-20,-10,0,10,20,30,40,50,60].map(n=>[n,R.mod(n)]),p.size??0)+
      (melee?select('gang','人数优势',[[0,'无'],[10,'2 比 1'],[20,'3 比 1 或更多']],p.gang):''))+
      flex(check('unaware','未察觉',p.unaware)+check('dark','黑暗',p.dark)+
        (melee?check('helpless','无助目标',p.helpless):check('combat','射入近战',p.combat)+check('fog','浓雾',p.fog)+
          (R.has(w,'pistol')?check('engaged','手枪贴身近战',p.engaged):''))+
        (R.has(w,'heavy')?check('unbraced','未架设',p.unbraced):'')+check('left','额外肢体选左侧',p.left),'owChecks'),!!p.gm&&p.gm!=='0');
    const resolveStep=block('3　掷骰结算',
      options+'<div id="owPreview" aria-live="polite"></div>'+
      flex(check('fury','正义之怒',p.fury??true)+check('substitute','成功度替换首枚可提升的低骰',p.substitute??true)+check('override','GM 允许额外行动',false),'owChecks')+
      flex((spray?'':d100('roll','命中 D100'))+str('damageRolls','伤害原骰（D10，空格分隔）','','placeholder="留空自动"')+
        act('attack','掷骰并结算'),'owSubmit'),tab('multiple','连续命中'));
    return '<div id="owAttack">'+weaponStep+targetStep+resolveStep+'</div>';
  }
  function preview() {
    const node=byId('owPreview');
    if (!node) return;
    try {
      const p=params(),a=focus(),b=item(state,p.target),w=a.weapons[p.weapon],c=R.plan(state.units,a,w,b,p);
      const aim=c.spray?'目标敏捷检定':c.help?'自动命中':'目标值 '+c.target;
      const detail=c.spray||c.help?'':(w.melee?'WS ':'BS ')+c.stat+'　'+c.modifiers.map(([s,n])=>s+' '+R.mod(n)).join('，')+(Math.abs(c.modifier)>60?'（修正限 ±60）':'');
      node.innerHTML=flex('<b>'+esc(aim)+'</b><span>'+esc(c.zone)+' · '+esc(w.damage)+(c.damage?R.mod(c.damage):'')+' '+esc(w.type)+' · Pen '+c.pen+(c.ammo?' · 耗弹 '+c.ammo:'')+'</span>')+
        (detail?text(detail):'')+(c.notes.length?text(c.notes.join(' · ')):'');
    } catch (e) {node.textContent=e.message;}
  }

  const actions={
    move:['移动',1,'移动敏捷加值米。'],fullMove:['全速移动',2,'移动敏捷加值的两倍米数。'],
    run:['奔跑',2,'移动敏捷加值的六倍米数，遭受射击 −20、近战 +20。'],
    stand:['起身／登乘',1,'解除卧倒。'],prone:['卧倒',0,'进入卧倒。'],
    draw:['准备装备',1,'取出武器或装备。'],tactical:['战术推进',2,'沿途维持掩护。'],
    disengage:['脱离近战',2,'安全离开近战。'],guard:['防御姿态',2,'额外一次反应，至下回合只能用反应闪避或招架。敌人近战攻击你 −20。'],
    overwatch:['监视',2,'声明监视区域及触发条件。'],wait:['延迟',2,'保留半动作直到下个回合前。'],
    aim:['全动作瞄准',2,'下一次攻击 +20。其他动作或反应会中断瞄准。'],
    half:['其他半动作',1,''],full:['其他全动作',2,'']
  };
  function initiative(a) {
    const ag=R.bonus(a.ag);
    const movement=ag>0?[ag,2*ag,3*ag,6*ag]:[0.5,1,2,3];
    return block('状态记录',
      grid(numbers(statusStats,a))+flex(Object.entries(activeFlags).map(([k,s])=>check(k,s,a[k])).join(''),'owChecks')+
      flex(act('saveStatus','保存状态')+btn('startHere','设为当前回合')+btn('resetTurn','重置本回合动作')))+
      block('回合动作',flex('<b>基础移动 '+movement[0]+' / '+movement[1]+'　冲锋 '+movement[2]+'　奔跑 '+movement[3]+' 米</b>'+tab('move','移动表'))+
        text('已用 '+a.spent+' 个半动作。'+a.acted.map(k=>actions[k]?.[0]||({attack:'攻击',all:'全力',reload:'装填',unjam:'排障'})[k]||'其他').join(' · '))+
        flex(Object.entries(actions).map(([k,[s,c]])=>btn('action',s+' · '+(c===2?'全':c===1?'半':'自由'),k,'',a.acted.includes(k)||a.spent+c>(a.pinned?1:2))).join(''))+
        (a.friends.some(R.close)?flex(check('follow','协同战友跟随移动，各消耗半动作',true)):'')+
        str('actionNote','动作备注','','placeholder="可选，如监视范围"'),tab('actions','动作表'));
  }
  function ordersPanel(a) {
    const friends=a.friends.map((f,i)=>{
      const disabled=!R.ready(f);
      const command=(id)=>{
        const [s,c,need,,special]=R.orders[id];
        return btn('order',s+' · '+(c===2?'全':'半'),i+':'+id,'',
          disabled||c+f.used>2||(need&&!R.close(f))||f.orders.includes(id)||(special&&a.orders.includes(id))||(id==='run'&&!!f.wounds));
      };
      const info=[R.status(f),R.close(f)?'协同':'未协同',f.comm?'通讯正常':'失联',f.pinned?'受压制':'',f.fear?'逃离':'',f.demeanour].filter(Boolean);
      return block(f.name+' · '+R.status(f),flex('<b>'+esc(info.slice(1).join(' · '))+'</b>　'+esc(f.distance)+' 米　剩 '+(2-f.used)+' 半动作')+
        (f.orders.length?text(f.orders.map(k=>R.orders[k]?.[0]||'任务').join('、')):'')+
        flex(['volley','close','follow','cover'].map(command).join('')+field('defence'+i,'掩体 AP',f.cover),'owCompact')+
        more('移动及其他任务',flex(['move','fullMove','run','stand','disengage','tactical'].map(command).join(''))+
          flex(str('task'+i,'简单任务',f.task?.name||'')+field('duration'+i,'所需轮数',f.task?.rounds||1)+field('helpers'+i,'帮手人数',0)+btn('task','执行一轮',i)))+
        more('专长命令 · 确认已习得后使用',
          Object.keys(R.orders).filter(k=>R.orders[k][4]).map(k=>flex(command(k)+text(R.orders[k][3]),'owOrder')).join(''))+
        more('手动受击与治疗',
          flex(field('direct'+i,'所受原始伤害',8)+btn('wound','承受一击',i,'',!R.alive(f)))+
          (f.wounds&&R.alive(f)?flex(field('med'+i,'医疗技能值',a.int)+d100('medRoll'+i)+btn('treat','医疗 −10',i,'',f.treated)+btn('rest','休养一天（余 '+f.days+'）',i)):'')+
          text('健康 → 负伤 → 阵亡。寻找掩体后，原始伤害须超过 AP + 3 才会负伤。伤后 7 天恢复，可检定医疗一次。')),
        btn('friendEdit','距离与状态',i));
    }).join('');
    return block('战友编组',text('5 米内且没有坚固阻隔即为协同。发令是自由动作，战友单独消耗动作。距离、阻隔与通讯由 GM 更新。')+
      flex(act('friendEdit','＋ 增加战友','new')+tab('orders','专长命令表')+tab('special-orders','人类之盾指令')+link('?mode=attack','返回攻击 ›')),tab('comrade','战友表'))+
      friends+block('军士 · 横扫命令',
      text('每回合一次，作用于通讯范围内的己方战友，无需消耗战友动作。效果持续到军士下回合。')+
      grid(field('command','指挥／威吓',a.command)+field('cmdMod','检定修正',0)+d100('cmdRoll'))+
      flex(Object.entries(R.sweeps).map(([id,s])=>btn('sweep',s,id,'',!!a.sweep)).join(''))+
      text('掩护射击自动生效，协同角色闪避 +10。给我上！检定指挥，支援攻击伤害 +4。清醒点！检定指挥或威吓，解除战友的压制与恐惧。')+
      (a.sweep?text('已发出命令 · '+(R.sweeps[a.sweep]||'检定失败')):''));
  }
  function fieldPanel(a) {
    return block('压制与恢复',text('当前 WP '+a.wp+'。受压制者每回合仅有一个半动作，射击 −20，优先寻找掩体。')+
      grid(select('pinMod','检定类型',[[-10,'半自动压制 −10'],[-20,'全自动压制 −20'],[0,'弹雨倾泻 +0']])+field('pinGM','额外修正',0)+d100('pinInput'))+
      flex(act('pin','检定压制')+btn('recover','回合末恢复')+btn('safe','安全恢复 +30')+btn('engaged','遭近战，解除压制'))+
      text('有掩体或自上回合起未受射击时用 +30。角色恢复不自动清除战友的压制。'),tab('actions','动作表'))+
      block('恐惧',grid(select('fearLevel','恐惧等级',[[1,'1 · +0'],[2,'2 · −10'],[3,'3 · −20'],[4,'4 · −30']])+field('fearGM','额外修正',0)+d100('fearInput')+d100('shockInput','冲击 D100'))+
      flex(check('combatFear','战斗内',true)+act('fear','检定恐惧')+btn('snap','摆脱震慑 WP +0')+btn('noFear','手动解除恐惧'))+
      text('失败至少 3 级时增加 1d5 疯狂点。战斗内按冲击表执行，战斗外由 GM 按情境处理。战友失败时直接逃离。'),tab('shock','冲击表'))+
      block('精神创伤',grid(field('insanityGain','本轮新增疯狂',0)+field('corruptionGain','本轮新增腐化',0))+
      text('若战友自身在一轮内获得 10 点或以上疯狂或腐化，直接失去该战友。请由 GM 确认影响范围。')+
      flex(check('trauma','同时作用于所属战友',false)+btn('trauma','记录创伤')));
  }
  function criticalPanel(a) {
    return block('致命伤与正义之怒',
      grid(select('type','伤害类型',types)+select('place','部位',{head:'头部',arm:'手臂',body:'躯干',leg:'腿部'},'body')+
        field('severity','致命伤等级',Math.max(1,-a.wounds)))+
      flex(act('crit','查致命伤')+btn('fury','正义之怒 D5'))+
      text('伤势降至负数后，以负值的绝对值查询。正义之怒独立查表，不累加致命伤等级。攻击结算已自动附上对应条目。')+
      '<div id="owCrit"></div>')+
      block('直接调整伤势',grid(field('net','减免后伤害',1)+field('heal','治疗量',0))+
      flex(btn('apply','应用伤害与治疗')+btn('retire',a.dead?'返回战场':'标为退场')));
  }
  function dicePanel(a) {
    return block('通用检定',grid(select('char','属性',Object.entries({...stats,dodge:'闪避',parry:'招架',command:'指挥'}).map(([k,s])=>[k,s+' '+a[k]]))+
      field('testMod','修正',0)+d100('testInput'))+act('test','掷 D100'))+
      block('投骰',flex(str('formula','骰式','2d10+3')+act('dice','掷骰')+btn('dice','D100','1d100')+btn('dice','D10','1d10')+btn('dice','D5','1d5')))+
      block('规则表',flex((window.OW_TABLES||[]).filter(t=>!t.id.startsWith('crit-')&&!t.id.startsWith('vehicle-')).map(t=>tab(t.id,t.title)).join('')));
  }
  function kitPanel() {
    const times=[[-10,'不足 3 月 −10'],[0,'3 至 6 月 +0'],[10,'6 至 12 月 +10'],[20,'1 至 5 年 +20'],[30,'5 年以上 +30']];
    return block('小队军需申请',
      (Number.isFinite(focus()?.logistics)?flex(btn('useRating','采用'+focus().name+'的军需值 '+focus().logistics)):'')+
        grid(str('request','申请物资','')+select('itemType','申请类别',[['gear','普通装备'],['weapon','使用弹药的武器'],['ammo','单独申请弹药']])+field('rating','军需值',state.rating)+
        select('rarity','稀有度',R.trade.map((s,i)=>[i,s]),4)+select('troops','兵力',[[0,'连或更少'],[1,'单团'],[2,'多个团']],1)+
        select('service','驻扎时长',times,0)+select('front','战线持续时间',times,0)+
        select('war','战况',[[-30,'败势 −30'],[-20,'不利 −20'],[-10,'僵持 −10'],[30,'停火 +30'],[10,'即将胜利 +10'],[20,'占优 +20']],-10)+
        select('craft','品质',[[20,'粗制 +20'],[0,'普通 +0'],[-30,'优质 −30'],[-50,'极品 −50']],0)+
        field('exchange','交易获胜级数',0)+field('gm','GM 修正',0)+d100('input'))+
      flex(check('kit','属于某团标准配发',false)+act('kit','申请物资'))+
      text('按战区兵力与稀有度查基础修正，自动取得或需特批的物资不进行常规检定。武器与弹药检定成功后，按官方勘误显示弹匣数，由 GM 确认发放。'),tab('rarity','稀有度'))+
      block('任务装备',flex(['front','mission','supply','random-kit'].map(id=>tab(id,window.OW_TABLES?.find(t=>t.id===id)?.title||id)).join('')));
  }
  function help() {
    return block('初次指挥',[
      ['编组','清空训练示例后，导入开卡器的角色文件，或点“添加单位”录入战斗数值。查看属性和装备，双方至少各一人。','attack'],
      ['排列先攻','点击“掷先攻”，按敏捷加值加 D10 排序。可在先攻表选择单位后上下移动。点“下一位”推进回合。','initiative'],
      ['检查战友','设定距离和通讯，发出远程齐射或近身作战命令。战友不单独列入先攻。','orders'],
      ['选择攻击','选武器与攻击方式，设定距离、目标、TB、掩体和防御反应，核对目标值。骰点留空会自动掷骰。','attack'],
      ['处理结果','伤势、弹药、压制与战友受击自动记录。致命伤、恐惧等文字效果请按场面执行，可撤销最近操作。','critical'],
      ['转入载具战','进入载具面板，挑选车辆，安排乘员，依次完成移动、交火与损伤处理。两套战场分别存档。','vehicle']
    ].map(([s,t,m],i)=>'<div class="owStep"><b>'+(i+1)+'</b><div>'+link('?mode='+m,s+' ›')+text(t)+'</div></div>').join(''))+
    block('裁定范围',text('依据 Only War 英文核心 IG01 与 Living Errata v1.0。面板辅助判定，天赋购买、特殊弹种、区域边界、移动路线、致命伤的后续效果与复合动作由 GM 核实。')+
      text('伤害原骰用 1 至 10 的数字，以空格分隔。D5 由 D10 向上折半；撕裂多掷一枚。启用成功度替骰时，整次攻击仅在首个可提升的伤害组内替换最低骰。')+
      text('每个浏览器独立保存。战斗存档包含所有个人单位及最近 150 条记录。更换设备请导出 JSON。'));
  }

  let editorSubmit;
  function edit(titleText,content,onSave,saveText='保存') {
    dialog.innerHTML='<form>'+title(titleText,btn('dismiss','关闭 ×'))+content+
      '<div id="owError" role="alert"></div>'+(onSave?flex('<button class="primary" type="submit">'+esc(saveText)+'</button>'+btn('dismiss','取消'),'owControls'):'')+'</form>';
    editorSubmit=onSave;
    dialog.querySelector('form').onsubmit=async e=>{
      e.preventDefault();
      if (!editorSubmit) return;
      try {
        const submit=dialog.querySelector('[type="submit"]');
        submit.disabled=true;
        try {await editorSubmit(collect(dialog));dialog.close();}
        finally {submit.disabled=false;}
      } catch(e) {byId('owError').textContent=e.message;}
    };
    if (!dialog.open) dialog.showModal();
  }
  function editActor(id,enemy=false) {
    const base=id?item(state,id):R.actor({name:'',side:enemy?'敌方':'我方'});
    edit(id?'管理属性':'添加单位',
      grid(str('name','姓名',base.name,'required maxlength="90" autofocus')+select('side','阵营',['我方','敌方','中立'],base.side)+
      str('specialty','专长',base.specialty)+str('regiment','军团',base.regiment))+
      '<h3>属性与战斗技能</h3>'+grid(numbers(stats,base)+numbers({sb:'力量加值 SB',tb:'坚韧加值 TB',dodge:'闪避',parry:'招架',command:'指挥'},base))+
      text('技能填写实际目标值，未训练通常为对应属性 −20。SB、TB 可独立修改。')+
      '<h3>状态与护甲</h3>'+grid(numbers(statusStats,base)+numbers({head:'头部 AP',body:'躯干 AP',arms:'手臂 AP',legs:'腿部 AP'},base.ap))+
      flex(Object.entries(activeFlags).map(([k,s])=>check(k,s,base[k])).join(''),'owChecks')+
      str('talents','天赋（以顿号分隔）',base.talents)+str('notes','备注',base.notes)+
      (!id?grid(str('companion','战友姓名（可空）')+select('primary','主武器',R.presets.map((w,i)=>[i,w.name]))):''),
      data=>{
        if (!data.name.trim()) throw Error('请输入姓名');
        const a=R.clone(base);
        for (const k of ['name','side','regiment','specialty','talents','notes',...Object.keys(activeFlags)]) a[k]=data[k];
        for (const k of [...Object.keys(stats),...Object.keys(statusStats),'sb','tb','dodge','parry','command']) a[k]=R.num(data[k]);
        if (a.maxWounds<1||a.wounds>a.maxWounds||a.tb<0||a.sb<0||a.reactions<0) throw Error('请检查伤势上限、加值或反应次数');
        for (const k of ['head','body','arms','legs']) a.ap[k]=Math.max(0,R.num(data[k]));
        if (!id) {
          a.weapons=Array.from(new Set([+data.primary,16]),i=>R.weapon(R.presets[i]));
          if (data.companion.trim()) a.friends=[R.friend({name:data.companion.trim()})];
        }
        commit(s=>{
          if (id) s.units[s.units.findIndex(b=>b.id===id)]=a;
          else {
            s.units.push(a);s.turn||=a.id;
            if (!enemy||!s.selected) s.selected=a.id;
          }
          return (id?'更新属性 · ':'新增单位 · ')+a.name;
        },()=>{prefs=enemy?{target:a.id}:{};});
      });
  }
  function friendEditor(idx) {
    const a=focus(),fresh=idx==='new',f=fresh?R.friend({name:''}):a.friends[idx];
    edit(fresh?'增加战友':'战友距离与状态',
      grid(str('name','姓名',f.name,'required autofocus')+str('demeanour','性情／备注',f.demeanour)+
        field('distance','距离（米）',f.distance,'number','min="0" step="0.1"')+
        field('cover','掩体 AP',f.cover)+field('used','已用半动作',f.used)+field('days','恢复剩余天数',f.days)+
        select('health','状态',[['ok','健康'],['wounded','负伤'],['light','轻伤（额外状态）'],['dead','阵亡']],R.alive(f)?f.wounds?f.tough&&f.wounds===1?'light':'wounded':'ok':'dead'))+
      flex(check('comm','可以通讯',f.comm)+check('barrier','存在坚固阻隔',f.barrier)+check('pinned','受压制',f.pinned)+
        check('fear','恐惧',f.fear)+check('tough','额外受击一次',f.tough),'owChecks')+
      (!fresh?btn('friendRemove','移除战友',idx,'owDanger'):''),
      data=>{
        if (data.health==='light'&&!data.tough) throw Error('轻伤仅限具有额外受击状态的战友');
        const x=R.clone(f);
        for (const k of ['name','demeanour','comm','barrier','pinned','fear','tough']) x[k]=data[k];
        for (const k of ['distance','cover','used','days']) x[k]=Math.max(0,R.num(data[k]));
        x.wounds=({ok:0,wounded:x.tough?2:1,light:1,dead:x.tough?3:2})[data.health];
        x.days=x.wounds&&R.alive(x)?x.days||7:0;
        if (!x.wounds) x.treated=false;
        commit((s,b)=>{if(fresh)b.friends.push(x);else b.friends[idx]=x;return x.name+' · '+R.status(x)+' · '+x.distance+' 米，'+(R.close(x)?'协同':'未协同');});
      });
  }
  function equipment() {
    edit('管理装备',focus().weapons.map((w,i)=>flex('<div class="owGrow"><strong>'+esc(w.name)+'</strong>'+text(weaponLine(w))+'</div>'+
      btn('weaponEdit','编辑',i)+btn('weaponRemove','移除',i,'owDanger',focus().weapons.length===1),'owItem')).join('')+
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
      str('qualities','武器特性',w.qualities)+text('多项特性以空格分隔。可识别可靠、不可靠、过热、撕裂、精准、散射、喷射、爆炸、双联、风暴、热熔、重型、手枪、可调功率等。')+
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
      text('当前浏览器会自动保存个人战斗。载具战在独立面板中保存。导入存档会替换当前个人战斗，可撤销。')+
      flex(act('export','导出 JSON')+btn('empty','新建空白战斗')+btn('example','载入训练示例'))+
      field('file','读取个人战斗存档','','file','accept=".json" required'),async()=>{
        const f=dialog.querySelector('[name=file]').files[0];
        const data=validate(JSON.parse(await f.text()));
        commit(s=>{Object.assign(s,data);},()=>{prefs={};});
      },'载入存档');
  }
  function importer() {
    edit('导入开卡器角色',
      text('可多选 OW 个人存档，或粘贴一份角色卡。混编兵团请用 TXT 或 MD。新版 JSON 可保留别名、逐件品质和弹药数量。若显示「待选备弹」，请在管理装备中编辑武器，选择装填来源。')+
      field('file','角色文件','','file','multiple accept=".txt,.json,.md"')+
      '<label>粘贴角色卡<textarea name="paste" rows="6"></textarea></label>'+select('side','阵营',['我方','敌方','中立']),
      async data=>{
        const files=Array.from(dialog.querySelector('[name=file]').files);
        if (data.paste.trim()) files.push({name:data.paste.trim().startsWith('{')?'card.json':'card.txt',text:async()=>data.paste});
        if (!files.length) throw Error('请选择文件或粘贴角色卡');
        const added=[];
        for (const f of files) {
          const result=await window.OWImport.parse(await f.text(),f.name);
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
    const pageView={attack:attackPanel,initiative,orders:ordersPanel,field:fieldPanel,critical:criticalPanel,dice:dicePanel,kit:kitPanel,help,
      log:()=>block('个人战斗记录',state.log.map(report).join('')||text('尚无记录'),btn('logExport','导出记录'))};
    const showPerson=a&&!['kit','log','help'].includes(page);
    const html=showPerson?person(a)+pageView[page](a):['kit','log','help'].includes(page)?pageView[page]():
      block('建立参战名单',text('先添加己方和敌方单位。每名角色可以有独立的装备与战友编组。')+flex(act('add','＋ 添加单位')+btn('import','导入角色')+btn('example','训练示例')));
    desk.innerHTML=top()+'<div class="owSplit">'+roster()+'<div class="owStack">'+html+
      (state.log.length&&!['log','help'].includes(page)?block('最新记录',report(state.log[0])+'<div id="owRecent"></div>',link('?mode=log','全部记录 ›'),'owRecent'):'')+
      '</div></div>';
    preview();
  }
  function resetRound(s) {
    s.round++;
    s.units.forEach(a=>{a.reactions=1;});
    s.turn=s.units.find(a=>!a.dead)?.id||s.units[0]?.id||'';
    s.selected=s.turn;
    if (s.turn) R.beginTurn(item(s));
  }
  function sortUnits(s) {
    s.units.sort((a,b)=>b.init-a.init||b.ag-a.ag);
  }
  function rollInit(s) {
    for (const a of s.units) a.init=R.bonus(a.ag)+R.roll(10);
    // Shuffle before the stable sort for exact ties.
    for(let i=s.units.length-1;i>0;i--) {
      const j=R.roll(i+1)-1;
      [s.units[i],s.units[j]]=[s.units[j],s.units[i]];
    }
    sortUnits(s);
    s.selected=s.turn=s.units.find(a=>!a.dead)?.id||s.units[0]?.id||'';
    return '掷先攻 · '+s.units.map(a=>a.name+' '+a.init).join('，');
  }
  function resetPrefs() {prefs={};}
  function confirmReplace(demo) {
    edit(demo?'载入训练示例':'新建战斗',text('这会替换个人战斗中的所有单位和记录。重要战斗请先导出存档。'),
      ()=>commit(s=>{Object.assign(s,fresh(demo));},resetPrefs),'确认替换');
  }
  function dispatch(id,data) {
    const a=focus();
    if (id==='dismiss') return dialog.close();
    if (id==='add'||id==='newEnemy') return editActor(null,id==='newEnemy');
    if (id==='edit'||id==='editTarget') return editActor(data||a.id);
    if (id==='import') return importer();
    if (id==='archive') return archive();
    if (id==='export'||id==='logExport') return download(id==='export'?state:state.log,'OW-'+(id==='export'?'战斗':'记录')+'-R'+state.round+'.json');
    if (id==='example'||id==='empty') return confirmReplace(id==='example');
    if (id==='clearDemo') return edit('清空训练示例',text('只删除训练示例中的四个单位，保留自行添加或导入的角色。'),
      ()=>commit(s=>{
        s.units=s.units.filter(a=>!a.example);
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
      const i=s.units.findIndex(a=>a.id===s.turn), next=s.units.slice(i+1).find(a=>!a.dead);
      if (!next||id==='round') resetRound(s);
      else {s.turn=s.selected=next.id;R.beginTurn(next);}
      return '开始行动 · '+item(s).name;
    },resetPrefs);
    if (id==='remove') return edit('删除单位',text('从战斗移除 '+a.name+' 及其全部战友？'),
      ()=>commit((s,b)=>{
        s.units.splice(s.units.indexOf(b),1);
        if (s.turn===b.id) s.turn=s.units[0]?.id||'';
        s.selected=s.turn;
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
      desk.querySelector('.owRecent')?.scrollIntoView({block:'nearest'});
      return;
    }
    if (['reload','assist','cool','unjam'].includes(id)) {
      preserve();
      return commit((s,b)=>{
        const w=b.weapons[prefs.weapon||0];
        if (id==='reload') return R.reload(b,w);
        if (id==='assist') return R.reload(b,w,b.friends.find(f=>f.id===prefs.loader),+data);
        if (id==='cool') {w.hot=false;return w.name+' · GM 确认冷却完成';}
        R.spend(b,'unjam',2);
        const t=R.test(b.bs,b.fatigue?-10:0,val('roll'));
        if (t.ok){w.jammed=false;w.ammo=0;}
        return w.name+' · 排障 '+t.text+(t.ok?'，丢弃剩余弹药':'');
      });
    }
    if (id==='saveStatus') return commit((s,b)=>{
      for (const k of Object.keys(statusStats)) b[k]=num(k);
      if (b.maxWounds<1||b.wounds>b.maxWounds||b.reactions<0) throw Error('请检查伤势或反应次数');
      for (const k of Object.keys(activeFlags)) b[k]=val(k);
      return b.name+' · 状态已更新';
    });
    if (id==='resetTurn'||id==='startHere') return commit((s,b)=>{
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
      const lines=[b.name+' · '+label+' '+val('actionNote'),note];
      if (val('follow')&&['move','fullMove','run','tactical','disengage'].includes(data)) {
        b.friends.filter(f=>R.ready(f)&&R.close(f)).forEach(f=>{
          if (f.used<2&&!f.orders.includes('follow')&&(data!=='run'||!f.wounds)) lines.push(R.issue(b,f,'follow'));
          else lines.push(f.name+' 未能跟随，请更新距离');
        });
      }
      return {lines};
    });
    if (id==='friendEdit') return friendEditor(data);
    if (id==='friendRemove') return edit('移除战友',text('确认移除 '+a.friends[data].name+'？'),
      ()=>commit((s,b)=>'移除战友 · '+b.friends.splice(+data,1)[0].name),'确认');
    if (id==='volley'||id==='close') {preserve();return commit((s,b)=>R.issue(b,b.friends.find(f=>f.id===data),id));}
    if (id==='order') {
      const [i,o]=data.split(':');
      return commit((s,b)=>R.issue(b,b.friends[i],o,num('defence'+i)));
    }
    if (id==='sweep') return commit((s,b)=>R.sweep(s.units,b,data,num('command'),num('cmdMod'),val('cmdRoll')));
    if (['task','treat','rest','wound'].includes(id)) return commit((s,b)=>{
      const f=b.friends[data];
      if (id==='treat') return R.medicae(f,num('med'+data),val('medRoll'+data));
      if (id==='rest') {
        if (--f.days<=0) {f.wounds=0;f.days=0;}
        return f.name+' 休养一天 · '+R.status(f);
      }
      if (id==='wound') return R.woundFriend(f,num('direct'+data));
      if (!R.ready(f)||f.used>0) throw Error('此任务需要战友可以执行全动作');
      const name=val('task'+data).trim()||'任务';
      const rounds=Math.max(1,num('duration'+data)-num('helpers'+data))-1;
      f.used=2;f.task=rounds?{name,rounds}:null;
      return f.name+' · '+name+(rounds?' 还需 '+rounds+' 轮':' 已完成');
    });

    if (['pin','recover','safe','engaged'].includes(id)) return commit((s,b)=>{
      if (id==='engaged'){b.pinned=false;return b.name+' · 进入近战，摆脱压制';}
      return R.pin(b,(id==='pin'?num('pinMod'):id==='safe'?30:0)+num('pinGM'),val('pinInput'),id!=='pin');
    });
    if (id==='fear') return commit((s,b)=>{
      const r=R.fear(b,num('fearLevel'),num('fearGM'),val('fearInput'),val('shockInput'),val('combatFear'));
      return {lines:[r.text],critical:r.shock?[{id:'shock',kind:'冲击',who:b.name,value:r.shock}]:[]};
    });
    if (id==='snap'||id==='noFear') return commit((s,b)=>{
      const t=id==='snap'?R.test(b.wp,num('fearGM')-(b.fatigue?10:0),val('fearInput')):null;
      if (!t||t.ok) b.fear=false;
      return b.name+' · '+(t?t.text:'手动解除恐惧');
    });
    if (id==='trauma') return commit((s,b)=>{
      const mad=num('insanityGain'),corrupt=num('corruptionGain');
      b.insanity+=mad;b.corruption+=corrupt;
      const lines=[b.name+' · 疯狂 '+R.mod(mad)+'　腐化 '+R.mod(corrupt)];
      if (val('trauma')&&(mad>=10||corrupt>=10)) b.friends.filter(R.alive).forEach(f=>{f.wounds=f.tough?3:2;lines.push(f.name+' 战友损失');});
      return {lines};
    });
    if (id==='crit'||id==='fury') {
      const severity=id==='fury'?R.roll(5):num('severity');
      byId('owCrit').innerHTML=ref('crit-'+val('type')+'-'+val('place'),severity);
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
    if (id==='useRating') {
      desk.querySelector('[name=rating]').value=a.logistics;
      return;
    }
    if (id==='kit') return commit(s=>{
      const p=collect(desk),result=R.logistics(p);
      s.rating=num('rating');
      return '军需申请 · '+(p.request||'未命名物资')+' · '+R.trade[+p.rarity]+' · 基础 '+R.mod(result.base)+' · '+result.text;
    });
  }
  function click(event) {
    const el=event.target.closest('[data-o]');
    if (!el||el.disabled) return;
    try {dispatch(el.dataset.o,el.dataset.val);}
    catch(e) {if (dialog.open) byId('owError').textContent=e.message;else notice(e.message);}
  }
  desk.addEventListener('click',click);
  dialog.addEventListener('click',click);
  desk.addEventListener('input',preview);
  desk.addEventListener('change',e=>{
    const name=e.target.name;
    if (['weapon','mode','target','reaction'].includes(name)) {
      prefs=collect(byId('owAttack'));
      if (name==='weapon') {delete prefs.mode;delete prefs.las;delete prefs.distance;}
      if (name==='target') for (const k of ['tb','cover','friendId','divert']) delete prefs[k];
      const old=byId('owAttack');
      const opened=Array.from(old.querySelectorAll('details[open] summary'),el=>el.textContent);
      old.outerHTML=attackPanel(focus());
      // A change of weapon, mode or defence should not erase tabletop dice already entered.
      const updated=byId('owAttack');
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
