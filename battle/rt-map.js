// Personal encounters. Positions are grid indices keyed by unit ID, never initiative order.
window.RTMap=(()=>{
  'use strict';
  const cols=16, scales=[0.5,1,2,3,5,10,20,25,50,100];
  const x=i=>i%cols, y=i=>Math.floor(i/cols), coord=i=>String.fromCharCode(65+x(i))+(1+y(i));
  const span=(a,b)=>Math.hypot(x(b)-x(a),y(b)-y(a));
  const metres=n=>+n.toFixed(2)+' m';

  function layout(units,raw,rows){
    const positions={}, occupied=new Set();
    for(const u of units){
      const i=raw?.[u.id];
      if(Number.isInteger(i)&&i>=0&&i<cols*rows&&!occupied.has(i)){
        positions[u.id]=i;occupied.add(i);
      }
    }
    const defaults=[4,6,2,8,0].flatMap(r=>[3,12,5,10,1,14,7,8].map(c=>r*cols+c));
    let next=0;
    for(const u of units){
      if(positions[u.id]!=null)continue;
      while(defaults.length&&occupied.has(defaults[0]))defaults.shift();
      while(occupied.has(next))next++;
      const i=defaults.shift()??next;
      positions[u.id]=i;occupied.add(i);
    }
    return positions;
  }

  // RT core, Armoury (Range, Flame) and pp. 247–249. Compare exact distances before display rounding.
  function band(w,d){
    if(!w)return {label:'请先装备武器',blocked:true};
    if(w.melee)return {label:'近战 · 请确认接战或冲锋条件'};
    if(!w.single&&!w.semi&&!w.full)return {label:'请先设置武器射速',blocked:true};
    const r=w.range;
    if(!r)return {label:'射程未填 · 请手动判断距离修正'};
    if(/火焰|\bFlame\b/i.test(w.qualities))return {label:d>r?'超出火焰射程':isDW?'火焰范围内 · 由 GM 确认覆盖':'火焰锥 · 由 GM 判定敏捷检定',blocked:!isDW||d>r};
    const mod=E.range(w,d);
    if(mod===null)return {label:'超出最大射程 '+metres(4*r),blocked:true};
    return {label:{30:'贴身 +30',10:'近距 +10',0:'常规 +0','-30':'极远 −30','-10':'远距 −10'}[mod],mod};
  }

  function draw(host){
    const actor=active(), units=state.units;
    const rows=Math.max(10,Math.ceil((units.length+1)/cols));
    const source=state.map;
    const map=state.map={
      positions:layout(units,source?.positions,rows),
      scale:scales.includes(source?.scale)?source.scale:1,
      target:0
    };
    host.innerHTML='<div class="line"><h2>部署与测距</h2><small>TACTICA IMPERIALIS</small></div>';
    if(!actor){
      host.insertAdjacentHTML('beforeend','<p class="note">先添加角色或载入演练，即可在地图上部署单位。</p>'+btn('mapStart','部署角色','primary'));
      $('mapStart').onclick=()=>window.rtNavigate('attack');
      return;
    }
    const others=units.filter(u=>u!==actor);
    const target=others.find(u=>u.id===source?.target)||others.find(u=>u.id===num('target'))||others[0];
    map.target=target?.id||0;
    const pos=map.positions, a=pos[actor.id], b=pos[map.target];
    const weapon=actor.weapons[actor.selected];
    const distance=target?span(a,b)*map.scale:0;
    const result=target?band(weapon,distance):{label:'请再添加一名对手',blocked:true};
    const order=new Map(units.map((u,i)=>[u,String(i+1).padStart(2,'0')]));
    const tag=u=>order.get(u)+'　'+u.name;
    const px=i=>100*(x(i)+.5)/cols+'%',py=i=>100*(y(i)+.5)/rows+'%';
    const axes='<div class="rt-map-x" aria-hidden="true">'+Array.from({length:cols},(_,i)=>'<span>'+String.fromCharCode(65+i)+'</span>').join('')+
      '</div><div class="rt-map-y" aria-hidden="true">'+Array.from({length:rows},(_,i)=>'<span>'+(i+1)+'</span>').join('')+'</div>';
    const midX=50*(x(a)+x(b)+1)/cols,midY=50*(y(a)+y(b)+1)/rows;
    const sight=target?'<svg aria-hidden="true"><line x1="'+px(a)+'" y1="'+py(a)+'" x2="'+px(b)+'" y2="'+py(b)+'"/></svg>'+
      (span(a,b)>5?'<span class="rt-map-span" aria-hidden="true" style="left:clamp(34px,'+midX+'%,100% - 34px);top:'+midY+'%">'+metres(distance)+'</span>':''):'';
    const tokens=units.map(u=>{
      const i=pos[u.id], cls=u===actor?'origin':u===target?'mark':'';
      const label=esc(tag(u)+' · '+coord(i)+(u.kind==='horde'?' · 规模 ':' · 承伤 ')+u.hp+'/'+u.max);
      return '<button type="button" class="rt-piece '+cls+'" data-id="'+u.id+'" title="'+label+'" aria-label="'+label+
        '" style="left:'+px(i)+';top:'+py(i)+'">'+order.get(u)+'</button>';
    }).join('');
    host.insertAdjacentHTML('beforeend','<div class="rt-map">'+
      '<div class="rt-map-controls">'+pick('mapActor','行动者',units.map(u=>[u.id,tag(u)]),actor.id)+
      pick('mapTarget','测距目标',target?others.map(u=>[u.id,tag(u)]):[[0,'无其他单位']],map.target)+
      pick('mapScale','每格距离',scales.map(m=>[m,m+' m']),map.scale)+'</div>'+
      '<div class="rt-map-readout line"><div role="status"><strong>'+(target?metres(distance):'—')+'</strong>　'+
        '<b class="'+(result.blocked?'warn':'')+'">'+result.label+'</b>'+
        '<div class="hint">'+(weapon?esc(weapon.name)+(!weapon.melee&&weapon.range?' · 射程 '+metres(weapon.range):''):'')+'</div></div>'+
        btn('mapApply',result.mod==null?'带入目标':'带入目标与修正','primary')+'</div>'+
      '<div class="rt-map-frame"><div class="rt-map-board" style="--cols:'+cols+';--rows:'+rows+'" role="group" aria-label="战术地图，按方向键移动已聚焦的棋子">'+
        axes+sight+tokens+'<span class="rt-map-cursor" hidden></span></div></div>'+
      '<div class="line"><div id="mapHint" role="status"></div>'+btn('mapReset','重置位置')+'</div>'+
      '<p class="note">拖动棋子，或选中后点空白格、按方向键移动。点选其他角色可测直线距离。移动不扣动作。'+
      (result.mod===30?isDW?'若已接战，手枪不享受抵近加值，请改选通常距离。':'若已接战，手枪请改选「手枪近战」，其他枪械通常无法开火。':'')+'</p></div>');
    $('mapTarget').disabled=!target;
    $('mapApply').disabled=!!result.blocked;
    const board=host.querySelector('.rt-map-board'), cursor=board.querySelector('.rt-map-cursor');
    let selected=actor;
    function select(u){
      selected=u;
      for(const el of board.querySelectorAll('button'))el.setAttribute('aria-pressed',String(+el.dataset.id===u.id));
      $('mapHint').textContent='已选　'+u.name+' · '+coord(pos[u.id]);
    }
    function commit(fn,unit=selected){
      change(fn,{mapOnly:true});
      const el=host.querySelector(typeof unit==='string'?unit:'[data-id="'+unit.id+'"]');
      if(el)el.focus({preventScroll:true});
    }
    function choose(u){
      if(u!==actor&&map.target!==u.id)commit(()=>{map.target=u.id;},u);
      else select(u);
    }
    function move(u,i){
      select(u);
      if(i==null||i===pos[u.id])return;
      if(Object.values(pos).includes(i)){
        $('mapHint').textContent=coord(i)+' 已有单位，请选择空格。';
        return;
      }
      commit(()=>{pos[u.id]=i;},u);
    }
    select(actor);
    $('mapScale').onchange=()=>commit(()=>{map.scale=num('mapScale');},'#mapScale');
    $('mapActor').onchange=()=>{
      if($('preview')?.childElementCount&&!confirm('切换行动者将清空尚未结算的掷骰预览，继续吗？')){
        $('mapActor').value=actor.id;
        return;
      }
      change(()=>{
        state.actor=num('mapActor');
        if(map.target===state.actor)map.target=actor.id;
      });
      $('mapActor').focus({preventScroll:true});
    };
    $('mapTarget').onchange=()=>choose(find(num('mapTarget')));
    $('mapReset').onclick=()=>commit(()=>{map.positions=layout(units,null,rows);},actor);
    $('mapApply').onclick=()=>{
      const changed=num('target')!==map.target||result.mod!=null&&str('range')!==String(result.mod);
      if(changed&&$('preview')?.childElementCount&&!confirm('更换目标或距离会清空尚未结算的掷骰预览，继续吗？'))return;
      window.rtNavigate('attack');
      function fill(id,value){
        const field=$(id);
        if(!field||field.value===String(value))return;
        field.value=value;
        field.dispatchEvent(new Event('input',{bubbles:true}));
      }
      fill('target',map.target);
      if(result.mod!=null)fill('range',result.mod);
      $('target')?.focus();
    };
    function at(e){
      const box=board.getBoundingClientRect();
      const c=Math.floor((e.clientX-box.left)*cols/box.width),r=Math.floor((e.clientY-box.top)*rows/box.height);
      return c<0||c>=cols||r<0||r>=rows?null:r*cols+c;
    }
    let drag=null;
    board.onpointerdown=e=>{
      if(!e.isPrimary||e.button!==0||!e.target.dataset.id)return;
      const u=find(e.target.dataset.id);
      drag={id:e.pointerId,u};
      e.target.setPointerCapture(e.pointerId);
      select(u);
    };
    board.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const i=at(e);
      cursor.hidden=i==null||i===pos[drag.u.id];
      if(cursor.hidden)return select(drag.u);
      cursor.style.left=px(i);cursor.style.top=py(i);
      $('mapHint').textContent=drag.u.name+' → '+coord(i)+' · '+metres(span(pos[drag.u.id],i)*map.scale);
    };
    board.onpointercancel=()=>{drag=null;cursor.hidden=true;select(selected);};
    board.onpointerup=e=>{
      if(drag?.id!==e.pointerId)return;
      const {u}=drag,i=at(e);
      drag=null;cursor.hidden=true;
      if(i!==pos[u.id])move(u,i);
    };
    board.onclick=e=>{
      if(e.target.dataset.id)return choose(find(e.target.dataset.id));
      const i=at(e),unit=units.find(u=>pos[u.id]===i);
      if(unit)choose(unit);
      else move(selected,i);
    };
    board.addEventListener('focusin',e=>{if(e.target.dataset.id)select(find(e.target.dataset.id));});
    board.onkeydown=e=>{
      const delta={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key];
      if(!delta)return;
      e.preventDefault();
      const i=pos[selected.id],next=i+delta;
      if(next>=0&&next<rows*cols&&Math.abs(x(i)-x(next))<=1)move(selected,next);
    };
    save();
  }
  return {draw};
})();
