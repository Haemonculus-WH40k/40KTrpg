/* Both the combat terminal and the standalone tables use the same entries. */
window.PowerIndex=(()=>{
  'use strict';
  const all=window.DWPowers||window.RTPowers||[],groups=[...new Set(all.map(p=>p.group))];
  const normal=v=>String(v||'').normalize('NFKC').toLowerCase().replace(/[\s·’'.,—-]/g,'');
  const index=all.map(p=>normal(Object.values(p).join('|')));
  const uid=p=>p.group+' / '+p.en;
  const initial=new URLSearchParams(location.search);
  let group=initial.get('group')||'',query=initial.get('power')||'',filter=initial.get('mode')==='void'&&!group&&!query?'void':'',expanded=new Set();
  if(!groups.includes(group))group='';
  function tables(){
    return groups.map(g=>{
      const entries=all.filter(p=>p.group===g);
      return {key:'powers',id:'power-'+g,number:entries.length+' 项',title:'灵能速查 · '+g,group:g,
        source:'英文原书 · 印刷页码见各项',chapter:g,aliases:entries.map(p=>p.aliases).join(' '),
        rows:[['灵能 / 出处','发动与维持','效果与限制'],...entries.map(p=>[
          p.name+' · '+p.en+'　'+p.source,
          p.action+'　检定 '+p.test+'　范围 '+p.range+'　维持 '+p.sustain,
          [p.effect,p.extra].filter(Boolean).join('　')
        ])]};
    });
  }
  function draw(host){
    const key='40ktrpg.powers.'+(isDW?'dw':'rt');
    let pins=new Set();
    try{pins=new Set(JSON.parse(localStorage.getItem(key)||'[]'));}catch{}
    const u=active(),names=(u?.powers||[]).map(normal).filter(Boolean);
    const known=p=>names.some(n=>n===normal(p.en)||n===normal(p.name)||String(p.aliases||'').split(/[\s、，/]+/).some(a=>normal(a)===n));
    if(!names.length&&filter==='known')filter='';
    const books=isDW?'deathwatch':'roguetrader';
    host.innerHTML='<div class="line rtToolHead"><h2>'+(isDW?'智库与敌方灵能':'灵能与导航者能力')+'</h2><div class="cluster">'+
      '<a href="../tables/?system='+books+'&category=灵能" target="_blank" rel="noopener">灵能现象与亚空间危险 ↗</a>'+
      (naval?'':'<button id="goFocus">聚焦检定 →</button>')+'</div></div>'+
      '<div class="powerFilters"><label>检索<input type="search" autocomplete="off" id="powerSearch" placeholder="中文、英文、效果或书名" value="'+esc(query)+'"></label>'+
      pick('powerGroup',isDW?'学派与战团':'派系与学科',[['','全部分类'],...groups.map(g=>[g,g+'　'+all.filter(p=>p.group===g).length])],group)+
      pick('powerFilter','显示',[['','全部能力'],['pins','仅收藏'],...(isDW?[['marine','智库灵能'],['enemy','敌方灵能']]:[['nav','导航者能力'],['void','星舰战行动']]),...names.length?[['known',u.name+' · 已知']]:[]],filter)+
      btn('powerReset','重置')+'</div>'+
      '<div class="line powerBar"><span id="powerCount" role="status"></span><button id="powerExpand">全部展开</button></div>'+
      '<div id="powerList"></div><p class="note">PR 指本次有效灵能等级。'+
      (isDW?'按战团列出专属灵能，开卡器导入的已知灵能可单独筛选。':'导航者的熟练和大师检定分别 +10、+20，抵御反噬的坚韧检定不享受此加值。')+' 星标保存在此浏览器。</p>';
    if($('goFocus'))$('goFocus').onclick=()=>rtNavigate('psy');
    if(!isDW&&naval&&filter==='void')$('powerSearch').placeholder='星舰扩展动作 · 可重置查全部';
    const result=$('powerList');
    const subsets={
      known,pins:p=>pins.has(uid(p)),
      marine:p=>!p.group.startsWith('敌方'),enemy:p=>p.group.startsWith('敌方'),
      nav:p=>p.group.startsWith('导航者'),void:p=>p.group.includes('星舰战')
    };
    function mark(b,p){
      const on=pins.has(uid(p));
      b.setAttribute('aria-pressed',String(on));
      b.setAttribute('aria-label',(on?'取消收藏':'收藏')+p.name);
      b.textContent=on?'★':'☆';
    }
    function updateExpand(){
      $('powerExpand').textContent=result.querySelector('details:not([open])')?'全部展开':'全部收起';
    }
    function refresh(){
      const words=query.trim().split(/\s+/).map(normal).filter(Boolean);
      const matches=all.map((p,i)=>i).filter(i=>{
        const p=all[i];
        return (!group||p.group===group)&&(!filter||subsets[filter](p))&&words.every(q=>index[i].includes(q));
      });
      $('powerCount').textContent=matches.length+' / '+all.length+' 项　·　收藏 '+pins.size;
      $('powerExpand').hidden=!matches.length;
      const item=i=>{
        const p=all[i];
        return '<article data-power="'+i+'"><details'+(expanded.has(i)||matches.length===1?' open':'')+'><summary>'+
          '<span><b>'+esc(p.name)+'</b>'+(known(p)?' · 已知':'')+'<small>'+esc(p.en)+'</small></span>'+
          '<span>'+esc(p.group)+'</span><span>'+esc(p.action)+'</span><span>'+esc(p.test)+'</span></summary>'+
          '<div class="powerText"><div><b>范围</b> '+esc(p.range)+'　 <b>维持</b> '+esc(p.sustain)+'</div>'+
          '<p>'+esc(p.effect)+'</p>'+(p.extra?'<p class="powerExtra">'+esc(p.extra)+'</p>':'')+
          '<small>'+esc(p.source)+'</small></div></details><button class="powerStar"></button></article>';
      };
      result.innerHTML=matches.length?matches.map(item).join(''):'<p class="note">没有符合条件的能力。可重置筛选，或换用中英文名称。</p>';
      for(const row of result.querySelectorAll('article')){
        const i=Number(row.dataset.power),p=all[i],b=row.querySelector('button'),d=row.querySelector('details');
        mark(b,p);
        b.onclick=()=>{
          if(pins.has(uid(p)))pins.delete(uid(p));else pins.add(uid(p));
          let saved=true;
          try{localStorage.setItem(key,JSON.stringify([...pins]));}catch{saved=false;}
          if(filter==='pins')refresh();else{
            mark(b,p);
            $('powerCount').textContent=matches.length+' / '+all.length+' 项　·　收藏 '+pins.size;
          }
          if(!saved)$('powerCount').textContent+='（本次有效）';
        };
        d.ontoggle=()=>{if(d.open)expanded.add(i);else expanded.delete(i);updateExpand();};
      }
      updateExpand();
    }
    $('powerSearch').oninput=()=>{query=str('powerSearch');refresh();};
    $('powerGroup').onchange=()=>{group=str('powerGroup');refresh();};
    $('powerFilter').onchange=()=>{filter=str('powerFilter');refresh();};
    $('powerReset').onclick=()=>{query=filter=group='';expanded.clear();draw(host);$('powerSearch').focus();};
    $('powerExpand').onclick=()=>{
      const open=!!result.querySelector('details:not([open])');
      result.querySelectorAll('details').forEach(d=>d.open=open);
    };
    refresh();
  }
  function lookup(name){
    query=name;group=filter='';expanded.clear();
    rtNavigate('powers');
  }
  return {draw,tables,lookup};
})();
