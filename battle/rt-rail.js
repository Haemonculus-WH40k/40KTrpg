/* One navigation for both encounter stores. Same-encounter tabs keep the live
   attack form, including any preview that has not been applied yet. */
window.RTRail=(()=>{
  'use strict';
  const views={
    attack:['攻击结算','PERSONAL COMBAT','M12 2v5m0 10v5M2 12h5m10 0h5 M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M12 10l2 2-2 2-2-2z'],
    queue:['先攻与状态','INITIATIVE','M9 6h12M9 12h12M9 18h8 M3 6h2M3 12h2M3 18h2'],
    map:['战术地图','TACTICAL MAP','M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17M15 5v17'],
    critical:['致命伤害','CRITICAL DAMAGE','M8 21v-4l-4-2V9a8 7 0 0 1 16 0v6l-4 2v4z M7 10l3 1-2 2-1-1z M17 10l-3 1 2 2 1-1z M11 18v3m3-3v3'],
    psy:['灵能检定','FOCUS POWER','M12 1v22M1 12h22M4 4l16 16M20 4L4 20M12 5l3 4 4 3-4 3-3 4-3-4-4-3 4-3z'],
    powers:['灵能速查','PSYCHIC POWERS','M12 6Q6 2 2 4v15q4-2 10 2 6-4 10-2V4q-4-2-10 2v15M5 8l4 1M5 12l4 1M15 9l4-1M15 13l4-1'],
    fear:['恐惧检定','FEAR & SHOCK','M1 12Q12-4 23 12 12 28 1 12z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M12 11v2'],
    solo:['单人模式','SOLO MODE','M12 2l7 4-1 9-6 7-6-7-1-9z M8 9h8m-4-4v12'],
    squad:['小队与凝聚力','SQUAD MODE','M12 3l4 2v5l-4 2-4-2V5z M5 9l-3 2v4l3 2 3-2v-2m11-4 3 2v4l-3 2-3-2v-2 M7 22v-4l5-3 5 3v4'],
    horde:['集群战斗','HORDE COMBAT','M2 4l5 5 5-5 5 5 5-5 M2 10l5 5 5-5 5 5 5-5 M2 16l5 5 5-5 5 5 5-5'],
    void:['星舰战','VOID COMBAT','M12 1l3 7 7 6v3l-7-3 1 7-4-2-4 2 1-7-7 3v-3l7-6z M12 7v8'],
    crew:['舰队先攻','FLEET ROSTER','M2 5h13l-3 3 3 3H2M4 2v20 M8 15h14M8 20h10'],
    dice:['骰子与查表','DICE & TABLES','M12 1l10 6v10l-10 6-10-6V7zM2 7l10 6 10-6M12 13v10M12 7h.1M7 14h.1M17 15h.1']
  };
  let current;
  const sea=k=>k==='void'||k==='crew'||(naval&&['dice','powers'].includes(k));
  const path=k=>'?system='+(isDW?'deathwatch':'roguetrader')+(sea(k)?'&mode=void':'')+(['attack','void'].includes(k)?'':'&view='+k);
  const home=()=>naval?'void':'attack';
  const queue=()=>naval?'crew':'queue';
  function readView(){
    const k=new URLSearchParams(location.search).get('view');
    return Object.hasOwn(views,k)&&sea(k)===naval&&$('rtRail').querySelector('[data-view="'+k+'"]')?k:home();
  }
  function item(k){
    const [name,,icon]=views[k];
    return '<a class="rtTab" href="'+esc(path(k))+'" data-view="'+k+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+icon+'"/></svg>'+name+'</a>';
  }
  function toggleMenu(open){
    $('rtRail').classList.toggle('expanded',open);
    $('rtMenu').setAttribute('aria-expanded',String(open));
    $('rtShade').hidden=!open;
    for(const el of document.querySelectorAll('main,header .wrap'))el.inert=open;
    if(open)$('rtRail').querySelector('[aria-current]').focus();
  }
  function select(k){
    current=k;
    document.body.dataset.view=k;
    const [name,en]=views[k];
    document.title=name+(isDW?' · 死亡守望战斗终端':' · 行商浪人战斗终端');
    $('rtTitle').textContent=name;
    $('designation').textContent=en;
    document.querySelectorAll('.rtTab').forEach(a=>{
      if(a.dataset.view===k)a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    });
    $('combat').hidden=k!==home();
    $('rtExtra').hidden=k===home();
    for(const panel of $('rtExtra').children)panel.hidden=panel.dataset.panel!==k;
    document.querySelector('.columns').classList.toggle('overview',k===queue());
    document.querySelector('.columns').classList.toggle('single',![home(),queue()].includes(k));
    $('rtShortcut').hidden=k!==home();
    $('rtHistory').hidden=!['attack','queue','void','crew','map','solo','squad','horde','fear'].includes(k);
    document.querySelector('main footer').hidden=$('rtHistory').hidden;
    if(!isDW)$('shipLinks').hidden=k!=='void';
  }
  function navigate(k,push=true){
    if(!Object.hasOwn(views,k))return;
    if(sea(k)!==naval){location.href=path(k);return;}
    if(k!==current&&push)history.pushState(null,'',path(k));
    toggleMenu(false);
    select(k);
    refresh();
    $('rtTitle').focus({preventScroll:true});
    window.scrollTo(0,0);
  }
  function overview(host){
    const rows=state.units.map(u=>{
      const stats=isDW?DWCombat.stats(u):naval?[
        ['耐久',u.hp+' / '+u.max],['机动',u.moved?'已完成':'未行动'],['射击',u.fired?'已完成':'未射击']
      ]:[
        ['承伤',u.hp+' / '+u.max],['行动',u.used>=2?'已用尽':u.used?'剩半动作':'全动作'],
        ['基础反应',u.allout?'不可防御':u.reacted?'已用':'可用'],['命运',u.fate+' / '+u.maxFate]
      ];
      return '<article data-id="'+u.id+'" class="rtStatus '+(u.id===state.actor?'now':'')+'"><div class="line"><strong>'+esc(u.name)+'</strong><div class="cluster"><button data-action="edit">编辑</button><button data-action="play">'+(naval?'指挥该舰':'使用此角色')+' →</button></div></div>'+
        '<dl>'+stats.map(([title,val])=>'<div><dt>'+title+'</dt><dd>'+esc(val)+'</dd></div>').join('')+'</dl></article>';
    }).join('');
    host.innerHTML='<div class="line"><h2>'+(naval?'舰队状态':'交战单位')+'</h2><small>'+state.units.length+' / '+(naval?'VESSELS':'UNITS')+'</small></div>'+
      (rows||'<p class="note">从先攻序列添加或导入'+(naval?'星舰':'角色')+'。</p>')+
      '<p class="note">点选先攻序列中的名字可更改行动者。切换行动者会重置攻击表单。要推进回合，请使用“'+(naval?'下一舰':'下一位')+'”。</p>';
    host.onclick=e=>{
      const b=e.target.closest('[data-action]');if(!b)return;
      const u=find(b.closest('article').dataset.id);
      if(b.dataset.action==='edit')return edit(u);
      if(chooseActor(u))navigate(home());
    };
  }
  // Mirror the left initiative list when a narrow screen hides it.
  function compactOrder(){
    const strip=$('rtMiniOrder');
    strip.hidden=!state.units.length;
    strip.innerHTML=state.units.map(u=>'<button data-actor="'+u.id+'" aria-pressed="'+(state.actor===u.id)+'" title="'+esc(u.name)+'">'+
      '<b>'+u.init+'</b><span>'+esc(u.name)+'</span></button>').join('');
    revealActor();
  }
  function revealActor(){
    const box=$('rtMiniOrder'),selected=box.querySelector('[aria-pressed=true]');
    if(!box.clientWidth||!selected)return;
    const gap=selected.offsetLeft-box.scrollLeft;
    if(gap<0||gap+selected.offsetWidth>box.clientWidth)box.scrollLeft=selected.offsetLeft-(box.clientWidth-selected.offsetWidth)/2;
  }
  function refresh(){
    const host=$('rt-'+current);
    if(current===home())compactOrder();
    $('shipLinks')?.querySelectorAll('button').forEach(b=>b.disabled=!$(b.dataset.jump)?.childElementCount);
    if(isDW)DWCombat.status();
    if(!host)return;
    if(current===queue())overview(host);
    else if(current==='powers')PowerIndex.draw(host);
    else if(current==='map')RTMap.draw(host);
    else if(isDW&&['solo','squad'].includes(current))DWSquad.draw(host,current);
    else if(isDW&&current==='horde')DWHorde.draw(host);
    else if(isDW&&['psy','fear'].includes(current))DWTools.draw(current,host);
    else {
      // Keep rolls and overrides until the roster or acting profile changes.
      const signature=current==='dice'?'session':JSON.stringify([state.actor,state.units.map(x=>[x.id,x.name,x.wp,x.hp])]);
      if(host.dataset.signature!==signature){
        RTTools.draw(current,host);
        host.dataset.signature=signature;
      }
    }
    if(current==='dice'||(current==='psy'&&!isDW)){
      const slot=host.querySelector('.rtToolHead .cluster')||host.querySelector('.rtQuick');
      if(slot&&!slot.querySelector('.toPowers')){
        const jump=document.createElement('button');
        jump.className='toPowers';
        jump.textContent='灵能速查';
        jump.onclick=()=>navigate('powers');
        slot.prepend(jump);
      }
    }
  }
  function init(){
    const bar=document.querySelector('header .wrap');
    bar.insertAdjacentHTML('beforebegin','<button id="rtShade" aria-label="关闭菜单" hidden></button><div id="rtRail">'+
      '<div id="rtBrand"><div>'+(isDW?'死亡守望<small>DEATHWATCH</small>':'行商浪人<small>ROGUE TRADER</small>')+'</div><button aria-label="关闭菜单" id="rtClose">×</button></div>'+
      '<nav aria-label="战斗模块"><div class="rtGroup">战斗终端</div>'+
      ['attack','queue','map','critical','psy','powers','fear'].map(item).join('')+
      (isDW?'<div class="rtGroup">杀戮小队</div>'+['solo','squad','horde'].map(item).join(''):
      '<div class="rtGroup">舰桥</div>'+item('void')+item('crew')+
      '<div id="shipLinks">'+[['chart','战术投影'],['extended','扩展行动'],['orders','机动指令'],['closeAction','近战接触'],['salvos','火力分配']].map(([k,l])=>'<button data-jump="'+k+'">'+l+'</button>').join('')+'</div>')+
      '<div class="rtGroup">GM 工具</div>'+item('dice')+'</nav></div>');
    $('rtBrand').prepend(bar.querySelector('.identity svg'));
    bar.querySelector('h1').innerHTML='<span tabindex="-1" id="rtTitle"></span>';
    bar.querySelector('.identity').prepend($('designation'));
    bar.querySelector('.title').insertAdjacentHTML('afterbegin',btn('rtMenu','☰'));
    $('rtMenu').setAttribute('aria-label','打开战斗菜单');
    $('rtMenu').setAttribute('aria-controls','rtRail');
    $('rtMenu').setAttribute('aria-expanded','false');
    bar.querySelector('nav').firstElementChild.after($(isDW?'roguetrader':'deathwatch'));
    bar.querySelector('.switch').remove();
    $('rtMenu').onclick=()=>toggleMenu(true);
    $('rtClose').onclick=$('rtShade').onclick=()=>{toggleMenu(false);$('rtMenu').focus();};
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'&&!$('rtShade').hidden)$('rtClose').click();
    });
    matchMedia('(max-width: 900px)').addEventListener('change',()=>toggleMenu(false));
    $('rtRail').onclick=e=>{
      const a=e.target.closest('[data-view]');
      if(a&&e.button===0&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey){
        if(sea(a.dataset.view)===naval){
          e.preventDefault();navigate(a.dataset.view);
        }else if(!canLeavePreview('切换个人战与舰战')){
          e.preventDefault();
        }else toggleMenu(false);
      }
      const j=e.target.closest('[data-jump]');
      if(!j)return;
      toggleMenu(false);
      const section=$(j.dataset.jump);
      const details=section?.querySelector('details');
      if(details)details.open=true;
      section?.scrollIntoView({block:'start'});
    };
    $('logs').closest('.panel').id='rtHistory';
    const panels=[queue(),'dice','powers',...(isDW?['solo','squad','horde']:[]),...(naval?[]:['map','critical','psy','fear'])];
    $('combat').insertAdjacentHTML('afterend','<div id="rtExtra">'+panels.map(k=>'<section class="panel" data-panel="'+k+'" id="rt-'+k+'"></section>').join('')+'</div>');
    document.querySelector('.columns').insertAdjacentHTML('beforebegin','<div id="rtShortcut"><div id="rtMiniOrder" role="group" aria-label="先攻顺序，点选切换行动者"></div><div class="cluster">'+btn('rtJoin','添加')+btn('rtImport','导入')+btn('rtOrder',naval?'舰队先攻':'先攻与状态')+'</div></div>');
    $('rtMiniOrder').onclick=e=>{
      const item=e.target.closest('[data-actor]');
      if(!item)return;
      const byKeyboard=e.detail===0;
      if(chooseActor(find(item.dataset.actor))&&byKeyboard)$('rtMiniOrder').querySelector('[aria-pressed=true]')?.focus();
    };
    window.addEventListener('resize',revealActor);
    $('rtJoin').onclick=()=>$('add').click();
    $('rtImport').onclick=()=>$('import').click();
    $('rtOrder').onclick=()=>navigate(queue());
    window.rtNavigate=navigate;
    if(isDW){
      window.dwNavigate=navigate;
      DWCombat.init();
    }
    window.addEventListener('popstate',()=>navigate(readView(),false));
    select(readView());
  }
  return {init,refresh};
})();
