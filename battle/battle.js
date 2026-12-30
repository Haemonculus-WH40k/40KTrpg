/* Deathwatch encounter adapter. Version 1 saves had a single gun and blade. */
window.DWCombat=(()=>{
  'use strict';
  const supplies=typeof D100Kit!=='undefined'?D100Kit:require('./d100-kit.js');
  const types={I:'冲击',E:'能量',R:'撕裂',X:'爆炸'};
  const statsLabels={ws:'近战 WS',bs:'射击 BS',s:'力量 S',t:'坚韧 T',ag:'敏捷 Ag',int:'智力 Int',per:'感知 Per',wp:'意志 WP',fel:'交际 Fel',sb:'力量加值 SB',tb:'坚韧加值 TB',dodge:'闪避',parry:'格挡'};
  const roles={marine:'战斗兄弟',npc:'其他单位',horde:'集群'};
  const weapon=i=>({...D.weapons[i]});
  const newWeapon=()=>({...weapon(0),name:'',damage:'1d10',pen:0,semi:0,full:0,qualities:'',ammo:0,clip:0});
  function normalizeWeapon(w){
    const cat=w.melee?'近战':clean(w.category)||'基础',melee=cat==='近战',clip=melee?0:int(w.clip,0,0);
    const semi=melee?0:int(w.semi,0,0,100),full=melee?0:int(w.full,0,0,100);
    return {...supplies.meta(w),name:clean(w.name)||'武器',category:cat,melee,clip,ammo:int(w.ammo,clip,0,clip),
      damage:E.dice(w.damage)?clean(w.damage):'1d10',pen:int(w.pen,0,0,200),type:Object.hasOwn(types,w.type)?w.type:'I',
      range:melee?0:int(w.range,0,0),reload:clean(w.reload),qualities:clean(w.qualities,500),noSB:!!w.noSB,
      semi,full,single:melee||(!semi&&!full)||w.single!==false,jammed:!!w.jammed};
  }
  function legacy(u){
    const dmg=(n,add)=>int(n,1,1,20)+'d10'+(add?sign(int(add)):'');
    return [{...newWeapon(),name:u.gun,type:u.gunType,damage:dmg(u.nd,u.add),range:0,pen:u.pen,semi:u.semi,full:u.full},
      {name:u.blade,melee:true,damage:dmg(u.md,u.madd),pen:u.mpen,type:u.bladeType}];
  }
  function normalize(raw={}){
    const kind=Object.hasOwn(roles,raw.kind)?raw.kind:raw.gun?'npc':'marine',marine=kind==='marine';
    const max=int(raw.max,marine?20:12,1,9999);
    const u={id:int(raw.id,0,0,1e9),name:clean(raw.name),kind,max,hp:int(raw.hp,max,-9999,max),
      init:int(raw.init),bonus:int(raw.bonus),rank:int(raw.rank,1,1,8),pr:int(raw.pr,0,0,30),renown:int(raw.renown,0,0),
      command:int(raw.command,0,0,20),commandTrained:!!raw.commandTrained,mode:marine&&raw.mode==='squad'?'squad':'solo',
      maxFate:int(raw.maxFate,marine?3:0,0),used:int(raw.used,0,0,2),follow:int(raw.follow,0,0,2),target:int(raw.target,0,0,1e9),
      horde:raw.horde,mission:raw.mission,skillTotals:raw.skillTotals,abilities:Array.isArray(raw.abilities)?raw.abilities:[]};
    if(raw.ammoStock)u.ammoStock=supplies.stock(raw);
    u.fate=int(raw.fate,u.maxFate,0,u.maxFate);
    for(const k of ['chapter','chapterPath','specialty','ability','armorMark'])u[k]=clean(raw[k],180);
    for(const k of ['talents','traits','skills','powers','gearNotes'])u[k]=Array.isArray(raw[k])?raw[k].map(x=>clean(x,600)).filter(Boolean):[];
    for(const k of ['attacked','reacted','allout','guarded','alien','wrathUsed'])u[k]=!!raw[k];
    for(const k in statsLabels)u[k]=int(raw[k],marine?40:30,0,200);
    u.sb=int(raw.sb,marine?10:Math.floor(u.s/10),0,200);
    u.tb=int(raw.tb,marine?8:Math.floor(u.t/10),0,200);
    u.parry=int(raw.parry,u.ws,0,200);
    u.dodge=int(raw.dodge,marine?u.ag:Math.floor(u.ag/2),0,200);
    for(const k of ['head','arm','leg','body'])u[k]=int(raw[k],marine?(k==='body'?10:8):2,0,200);
    // Editors merge into the live unit. An omitted key would retain its old override.
    for(const k of ['leftArm','rightArm','leftLeg','rightLeg','bodyTB'])u[k]=raw[k]==null||raw[k]===''?null:int(raw[k],0,0,200);
    const ws=Array.isArray(raw.weapons)?raw.weapons:raw.gun?legacy(raw):[weapon(0),weapon(21)];
    u.weapons=ws.map(normalizeWeapon);u.selected=int(raw.selected,0,0,Math.max(0,ws.length-1));
    return DWHorde.normalize(u);
  }
  function demo(){
    const common={kind:'marine',talents:['死亡守望训练','稳健肌肉','杀戮打击'],traits:['非自然力量 ×2','非自然坚韧 ×2']};
    const hordes=DWHorde.presets();
    return [
      {...common,name:'卡西乌斯',chapter:'极限战士',specialty:'战术陆战队员',ability:'精通爆弹枪',rank:4,commandTrained:true,
       init:13,bs:46,ws:45,wp:48,fel:45,hp:21,max:21,target:3,weapons:[weapon(0),weapon(1),weapon(20),weapon(16)]},
      {...common,name:'拉斐尔',chapter:'圣血天使',specialty:'突击陆战队员',ability:'愤怒袭击',ws:52,rank:3,init:11,target:3,
       talents:[...common.talents,'迅捷攻击'],weapons:[weapon(20),weapon(1),weapon(22)]},
      {...hordes[0],init:10,target:1},
      {...common,name:'哈康',chapter:'太空野狼',specialty:'毁灭者',ability:'无情毁灭',bs:50,init:9,target:5,weapons:[weapon(2),weapon(6),weapon(20)]},
      {...hordes[2],init:8,target:2,alien:true},
      {name:'异端哨兵',kind:'npc',init:6,target:1,weapons:[weapon(28),weapon(31)]}
    ];
  }
  function describe(w){
    return w.category+' · '+(w.melee?'':(w.range?w.range+'m · ':'')+[w.single?'S':'–',w.semi||'–',w.full||'–'].join('/')+' · ')+
      w.damage+(w.melee&&!w.noSB?'+SB':'')+' '+w.type+' · Pen '+w.pen+(w.clip?' · '+w.ammo+'/'+w.clip:'')+(w.qualities?' · '+w.qualities:'')+(w.jammed?' · 卡壳':'');
  }
  function weaponFields(w){
    return grid(txt('wn','武器名称',w.name)+pick('wc','类别',[...new Set(['近战','基础','重型','手枪','投掷','挂载',w.category])].map(x=>[x,x]),w.category)+
      pick('wt','伤害类型',Object.entries(types),w.type)+txt('wd','伤害骰（近战默认另加 SB）',w.damage)+field('wpn','穿甲',w.pen)+
      field('wr','射程 m',w.range,0,9999)+tick('wsingle','可单发',w.single)+field('wsemi','半自动',w.semi,0,100)+field('wfull','全自动',w.full,0,100)+
      field('wclip','弹匣上限',w.clip,0,9999)+field('wammo','当前弹药',w.ammo,0,9999)+txt('wreload','装填时间',w.reload,'',false)+
      txt('wq','武器品质',w.qualities,'double',false)+tick('wnosb','不再加 SB',w.noSB)+tick('wjam','已卡壳',w.jammed))+
      '<p class="note">伤害示例 2d10+5。弹匣填 0 不追踪弹药。可填撕裂、精准、爆炸(4)、动力力场、毁灭(1) 等。</p>';
  }
  function readWeapon(v,w){
    if(!E.dice(v.wd))throw Error('伤害请填 1 至 20 颗 d5 或 d10，可带整数修正。');
    if(v.wc!=='近战'&&!(v.wsingle||v.wsemi||v.wfull))throw Error('至少设置一种射击方式。');
    if(v.wclip&&v.wammo>v.wclip)throw Error('剩余弹药超过弹匣上限。');
    return normalizeWeapon({...w,name:v.wn,category:v.wc,melee:v.wc==='近战',damage:v.wd,type:v.wt,pen:v.wpn,range:v.wr,
      single:v.wsingle,semi:v.wsemi,full:v.wfull,clip:v.wclip,ammo:v.wammo,reload:v.wreload,qualities:v.wq,noSB:v.wnosb,jammed:v.wjam});
  }
  function editor(u){
    const area=(k,title)=>'<label class="double">'+title+'<textarea rows="3" id="ed_'+k+'">'+esc(u[k].join('、'))+'</textarea></label>';
    const f=(k,title,min=0,max=200)=>field('ed_'+k,title,u[k],min,max);
    const text=(k,title)=>txt('ed_'+k,title,u[k],'',false);
    const side={leftArm:'左臂',rightArm:'右臂',leftLeg:'左腿',rightLeg:'右腿',bodyTB:'躯干 TB'};
    $('profile').innerHTML=grid(txt('ed_name','名称',u.name)+pick('ed_kind','类型',Object.entries(roles),u.kind)+f('init','先攻',-200)+
      f('hp','承伤 / 规模',-9999,9999)+f('max','上限',1,9999)+f('bonus','先攻修正',-200)+tick('ed_alien','异形目标',u.alien))+
      '<div id="marineInfo">'+grid(text('chapter','战团').replace('<input ','<input list="dwChapterOptions" ')+
        '<datalist id="dwChapterOptions">'+Object.values(DWAbilities.chapters).map(c=>'<option value="'+esc(c.name)+'">'+esc(c.en)+'</option>').join('')+'</datalist>'+text('specialty','专长')+text('ability','专属能力')+f('rank','等级',1,8)+
      pick('cmd','指挥训练',[[-1,'未受训'],[0,'受训'],[10,'+10'],[20,'+20']],u.commandTrained||u.command?u.command:-1)+
      f('renown','声望',0,9999)+text('armorMark','动力甲')+f('pr','灵能等级',0,30))+'</div>'+
      '<h3>属性与防护</h3>'+grid(Object.entries(statsLabels).map(([k,n])=>f(k,n)).join('')+f('fate','命运点')+f('maxFate','命运上限')+
      f('body','躯干 / 集群甲')+f('head','头甲')+f('arm','臂甲')+f('leg','腿甲'))+
      '<p class="note">SB、TB、闪避与格挡请填最终值，含非自然属性和装备。集群使用躯干甲，规模以当前值计。</p>'+
      disclosure('分区例外与回合状态',grid(Object.entries(side).map(([k,n])=>field('ed_'+k,n,u[k]??'',0,200,'',true)).join('')+
      f('used','已用半动作',0,2)+tick('ed_attacked','已攻击',u.attacked)+tick('ed_reacted','已反应',u.reacted)+tick('ed_allout','全力攻击',u.allout))+
      '<p class="note">左右护甲或躯干 TB 留空时使用通用值。可直接输入中英文战团名，或在单人、小队面板选用战团方案。</p>',Object.keys(side).some(k=>u[k]!=null))+
      disclosure('天赋、特质、技能与灵能',grid(area('talents','天赋')+area('traits','特质')+area('skills','技能')+area('powers','灵能'))+
      '<p class="note">用顿号或换行分隔。'+u.gearNotes.map(x=>esc(x)).join(' · ')+'</p>');
    $('ed_kind').onchange=()=>{$('marineInfo').hidden=str('ed_kind')!=='marine';};
    $('ed_kind').onchange();
    return ()=>{
      const obj=readForm($('profile')),out={commandTrained:obj.cmd>=0,command:Math.max(0,obj.cmd)};
      for(const [key,val] of Object.entries(obj))if(key.startsWith('ed_')){
        const k=key.slice(3);
        out[k]=Array.isArray(u[k])?val.split(/[、\n](?![^()（）]*[)）])/):Object.hasOwn(side,k)&&!str(key)?null:val;
      }
      if(DWAbilities.chapter(u)!==DWAbilities.chapter(out))out.chapterPath='';
      return out;
    };
  }
  const book=(id,title)=>'<a target="_blank" rel="noopener" href="../deathwatch/?doc=topic038-h'+id+'.html">'+title+' ↗</a>';
  const links=()=>book('0008','战斗')+book('0007','杀戮小队')+book('0013-s03','集群')+book('0005','军械库')+
    '<a href="https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf" target="_blank" rel="noopener">英文勘误 v1.1 ↗</a>';
  const reference=()=>'<p>从先攻序列选择行动者，再选武器、攻击方式和目标。骰点留空会自动掷骰。预览可以改骰，确认结算后才扣除资源。</p>'+
    '<p>在「单人模式」或「小队与凝聚力」展开「战团能力速查」，选择战团和等级，点应用即可更新当前成员。子团沿用母团能力时仍保有自己的身份。灵能速查可按名称、战团或效果搜索。</p>'+
    '<p>战斗兄弟默认进入单人模式。先到“小队与凝聚力”指定队长、宣誓并确认支援范围，再选择入队方式与战术。额外攻击请勾选免费攻击。</p>'+
    '<p>集群每次受到至少 1 点实际伤害通常减 1 规模。攻击后到“集群战斗”处理溃散与压制。规模、体型、统一护甲与 TB 均可调整。</p>'+
    ['actions','cover','modifiers','size'].map(k=>RTTools.table(k)).filter(Boolean).map(t=>disclosure(esc(t.title),t.rows.slice(1).map(r=>'<p><b>'+esc(r[0])+'</b>　'+esc(r.slice(1).join(' · '))+'</p>').join(''))).join('')+links();
  const mode=u=>u.kind!=='marine'?roles[u.kind]:u.mode==='squad'?'小队':'单人';
  const actions=u=>u.follow?'余 '+u.follow+' 次连击':u.used===2?'已用尽':u.used?'余半动作':'全动作';
  function sub(u){
    return (u.kind==='horde'?DWHorde.status(u)+' · 规模 ':mode(u)+' · 承伤 ')+u.hp+'/'+u.max;
  }
  function stats(u){
    if(u.kind==='horde')return [['规模',u.hp+' / '+u.max],['状态',DWHorde.status(u)],['剩余射击',DWHorde.profile(u).remaining],['甲 / TB',u.body+' / '+u.tb]];
    return [['模式',mode(u)],['承伤',u.hp+' / '+u.max],['行动',actions(u)],['反应',u.allout?'不可用':u.reacted?'已用':'可用'],['命运',u.fate+' / '+u.maxFate]];
  }
  function init(){
    document.querySelector('.strip .cluster').insertAdjacentHTML('beforeend',btn('dwTeam','凝聚力')+btn('dwIntro','上手指南'));
    $('dwTeam').onclick=()=>dwNavigate('squad');
    $('dwIntro').onclick=()=>showRecord('死亡守望 · 战斗指南',reference());
    $('add').insertAdjacentHTML('beforebegin',btn('dwWave','＋ 集群'));
    $('dwWave').onclick=()=>addHorde();
  }
  function status(){
    const s=state.squad,n=s.pendingHits.length;
    $('dwTeam').textContent='凝聚力 '+s.current+' / '+s.initial+(n?' · 待检定 '+n:'');
    $('dwTeam').classList.toggle('gold',!!n);
  }
  function addHorde(i=0){
    const units=DWHorde.presets();
    edit(normalize(units[i]));
    $('profile').insertAdjacentHTML('beforebegin','<div class="dwTemplates">'+pick('dwPreset','集群模板',units.map((v,k)=>[k,v.name+' · 规模 '+v.max]),i)+
      '<span class="hint">切换模板会重填属性与武器，保存前可自由编辑。</span></div>');
    $('dwPreset').onchange=()=>{const k=num('dwPreset');$('unit').close();addHorde(k);};
  }
  function begin(u){
    u.used=0;u.follow=0;u.attacked=u.guarded=u.allout=u.wrathUsed=false;
    if(u.kind==='horde')DWHorde.begin(u);
    DWSquad.begin(u);
  }
  return {init,status,stats,sub,mode,types,actions,book,links,reference,editor,normalize,demo,addHorde,begin,
    blank:()=>normalize(),weapons:()=>D.weapons,weaponFields,newWeapon,readWeapon,describe,
    draw:u=>DWAttack.draw(u),initiative:u=>Math.floor(u.ag/10)+u.bonus,tie:u=>u.ag,round:u=>{u.reacted=false;},
    importHint:'支持 DW JSON、TXT 和 MD。新版 JSON 读取当前任务的逐件装备和备弹。',eyebrow:'DEATHWATCH  /  杀戮小队',
    limits:'依据核心规则、Rites of Battle、First Founding、Honour the Chapter 与 Living Errata v1.1。武器默认使用核心数值，另列可选勘误数据。一次处理一个目标，分火、特殊天赋、持续状态及叙事条件由 GM 核定。'};
})();
