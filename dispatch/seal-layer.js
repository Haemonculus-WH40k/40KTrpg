// Archived seals, one-time handoffs, and older drafts all use this public subset.
// Only these small strings travel with the document, never an image or an archive key.
function normalizeSealMark(raw){
  if(!raw||typeof raw!=='object'||typeof raw.oath!=='string'||!raw.oath.trim()||raw.oath.length>84)return null
  if(raw.latin!=null&&(typeof raw.latin!=='string'||raw.latin.length>220))return null
  const seal=window.ImperialTools.seal,mark={oath:raw.oath}
  if(raw.latin?.trim())mark.latin=raw.latin
  for(const key of seal.decoration){
    const field=seal.fields.find(item=>item.id===key)
    if(raw[key]!=null && raw[key]!=='' && !field.options.includes(raw[key]))return null
    mark[key]=raw[key]||field.default
  }
  if(!mark.latin)mark.format='中文竖排'
  return mark
}

function createSealLayer(proof,save,notify,incoming){
  'use strict'
  const $=id=>document.getElementById(id)
  const canvas=()=>document.createElement('canvas')
  const targets=$('sealTargets'), tools=$('sealTools')
  const choice=$('activeSeal'), hint=$('sealHint'), hintText=hint.textContent
  const pendingKey='40ktrpg.dispatch.pendingSeal.v1'
  const max=12
  const limits={x:[0,100],y:[0,100],size:[2,100],angle:[-180,180]}
  const controls={sealSize:'size',sealWidth:'size',sealAngle:'angle',sealDegrees:'angle',sealX:'x',sealY:'y'}
  const cache=new WeakMap(),history=[]
  let layers=[],active=-1,base=null,ready=false,gesture=null,frame=0
  const range=(k,n)=>Math.min(limits[k][1],Math.max(limits[k][0],n))
  const round=(k,n)=>k==='angle'?Math.round(n):Math.round(n*10)/10
  const rad=angle=>angle*Math.PI/180
  const current=()=>layers[active]
  const snapshot=()=>({layers:layers.map(item=>({...item})),active})
  function remember(before){
    history.push(before)
    if(history.length>20)history.shift()
    $('undoSeals').hidden=false
  }
  function art(item){
    if(!cache.has(item.mark)){
      const image=canvas()
      window.ImperialTools.seal.draw(image,item.mark)
      cache.set(item.mark,image)
    }
    return cache.get(item.mark)
  }
  function reset(item,i){
    const stamp=art(item),ratio=stamp.height/stamp.width
    // The margin below the text is fixed relative to the sheet width, even
    // on a long letter. Start opposite the built-in wax and stagger later seals.
    const layout=$('doc-layout').value
    const clearance={classic:26,registry:23,signal:19,chapel:28,folio:16,warrant:26}[layout]
    const size=round('size',Math.min(16,clearance/ratio))
    const left=$('doc-position').value!=='left'
    const gap=layout==='signal'||layout==='folio'?7:10.5
    const x=gap+(i%3)*4.5,dy=(size*ratio/2+4.5+Math.floor(i/3)*3)*proof.width/proof.height
    Object.assign(item,{size,x:left?x:100-x,y:round('y',i%2?dy:100-dy),angle:left?-7:7})
  }
  function geometry(item){
    const stamp=art(item)
    const w=proof.width*item.size/100,h=w*stamp.height/stamp.width
    const cx=proof.width*item.x/100,cy=proof.height*item.y/100
    const angle=rad(item.angle),a=Math.abs(Math.sin(angle)),b=Math.abs(Math.cos(angle))
    const rx=(w*b+h*a)/2,ry=(w*a+h*b)/2
    return {cx,cy,w,h,angle,clipped:cx<rx||cy<ry||cx+rx>proof.width||cy+ry>proof.height}
  }
  // Capture a clean sheet only when there is something to place. Moving a
  // seal never re-runs paper grain, lettering or the text layout.
  function paint(){
    if(frame){cancelAnimationFrame(frame);frame=0}
    if(!ready || (!layers.length&&!base))return
    if(!base){
      base=canvas();base.width=proof.width;base.height=proof.height
      base.getContext('2d',{alpha:false}).drawImage(proof,0,0)
    }
    const ctx=proof.getContext('2d')
    ctx.save();ctx.resetTransform()
    ctx.drawImage(base,0,0)
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high'
    for(const item of layers){
      const {cx,cy,w,h,angle}=geometry(item)
      ctx.save();ctx.translate(cx,cy);ctx.rotate(angle)
      ctx.drawImage(art(item),-w/2,-h/2,w,h)
      ctx.restore()
    }
    ctx.restore()
    if(!layers.length)release()
  }
  function release(){
    if(base){base.width=base.height=1;base=null}
  }
  function queuePaint(){
    if(!frame)frame=requestAnimationFrame(paint)
  }
  function updateBox(i){
    const item=layers[i],box=targets.children[i]
    const {h}=geometry(item)
    box.style.left=item.x+'%';box.style.top=item.y+'%'
    box.style.width=item.size+'%';box.style.height=h/proof.height*100+'%'
    box.style.transform='translate(-50%, -50%) rotate('+item.angle+'deg)'
    box.classList.toggle('selected',i===active)
  }
  function sync(except){
    const item=current()
    if(!item || !ready)return
    for(const [id,key] of Object.entries(controls)){
      if(id!==except)$(id).value=item[key]
    }
    updateBox(active)
    const clipped=geometry(item).clipped
    hint.classList.toggle('warning',clipped)
    hint.textContent=clipped?'选框超出纸边，纸外部分不会导出。可缩小、居中或复位。':hintText
  }
  function select(i){
    active=layers[i]?i:-1
    const editing=ready&&active>=0
    tools.hidden=!editing
    targets.classList.toggle('editing',editing)
    $('editSeals').hidden=editing||!ready||!layers.length
    $('editSeals').textContent='调整印记（'+layers.length+'）'
    $('frontSeal').disabled=active===layers.length-1
    choice.selectedIndex=active
    if(ready)layers.forEach((_,i)=>updateBox(i))
    sync()
  }
  function showActive(){
    if(!ready||active<0)return
    const el=targets.children[active]
    const r=el.getBoundingClientRect()
    const top=Math.max(0,tools.getBoundingClientRect().bottom)
    const bottom=window.innerHeight-(matchMedia('(max-width:805px)').matches?78:6)
    if(r.top<top||r.bottom>bottom||top>bottom){
      const y=(r.top+r.bottom)/2
      const visible=bottom+tools.offsetHeight
      window.scrollBy({top:y-visible/2,behavior:'instant'})
    }
  }
  function targetFor(item,i){
    const el=document.createElement('div')
    el.className='seal-target';el.tabIndex=0
    el.setAttribute('role','group')
    el.setAttribute('aria-label','印记 '+(i+1)+'，'+item.mark.style+'。按方向键移动，按 Delete 移除。')
    for(const [key,name,d] of [
      ['rotate','旋转印记','M20 8V3m0 5h-5M20 8a9 9 0 1 0 1 8'],
      ['resize','缩放印记','M5 12V5h7M19 12v7h-7M5 5l14 14']
    ]){
      const handle=document.createElement('button')
      handle.type='button';handle.className='seal-'+key;handle.title=name
      handle.setAttribute('aria-label',name)
      handle.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>'
      handle.onclick=e=>{if(!e.detail)$(key==='rotate'?'sealDegrees':'sealWidth').focus()}
      el.append(handle)
    }
    el.addEventListener('pointerdown',e=>begin(e,i,el))
    el.addEventListener('pointermove',move)
    for(const name of ['pointerup','lostpointercapture','pointercancel'])el.addEventListener(name,stop)
    el.addEventListener('keydown',e=>{
      if(e.target!==el)return
      const step=e.shiftKey?1:.1
      const direction={ArrowUp:['y',-step],ArrowDown:['y',step],ArrowRight:['x',step],ArrowLeft:['x',-step]}[e.key]
      if(direction){
        e.preventDefault();select(i)
        const [key,delta]=direction
        commit(()=>{item[key]=round(key,range(key,item[key]+delta))},false)
      }else if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i)}
      else if(e.key==='Delete'){e.preventDefault();select(i);remove()}
      else if(e.key==='Escape'){el.blur();select(-1)}
    })
    return el
  }
  function rebuild(){
    targets.hidden=!ready
    choice.replaceChildren();targets.replaceChildren()
    layers.forEach((item,i)=>{
      choice.add(new Option((i+1)+' · '+item.mark.style+'　'+item.mark.oath,item.mark.style))
      targets.append(targetFor(item,i))
    })
    select(active)
    $('undoSeals').hidden=!history.length
    $('undoSeals').disabled=!ready
    $('addSeal').disabled=$('sealShortcut').disabled=!ready
  }
  function commit(change,refresh=true){
    const before=snapshot()
    change();remember(before)
    if(refresh)rebuild()
    else sync()
    paint();save()
  }
  function remove(){
    if(!current())return
    commit(()=>{layers.splice(active,1);active=Math.min(active,layers.length-1)})
  }
  function add(mark,replace=false){
    const data=normalizeSealMark(mark)
    if(!data){notify('这枚印记的资料不完整，请重新生成。');return false}
    if(!replace&&layers.length>=max){notify('一份文书可贴 12 枚印记，请先移除一枚或选择替换。');return false}
    commit(()=>{
      if(replace && current())current().mark=data
      else{
        const item={mark:data}
        active=layers.length
        reset(item,active)
        layers.push(item)
      }
    })
    showActive()
    if(!$('body').value.trim())notify('已贴到示例预览。填写正文或点「填入示例」后即可导出。',4500)
    return true
  }
  function open(replace){
    if(!ready)return
    if(!replace&&layers.length>=max)return notify('已贴满 12 枚印记。请选择一枚替换或移除。')
    openSealPicker({incoming,replace,onChoose:mark=>add(mark,replace),beforeMake:()=>{
      if(save())return true
      notify('草稿无法保存，已留在当前页。可直接选用预设印记，或检查浏览器存储权限。',5000)
      return false
    }})
  }

  // Track pointer geometry in the displayed sheet's coordinates. The center
  // stays fixed when either of the two handles moves.
  function begin(e,i,el){
    if(gesture||e.button!==0||!ready)return
    e.preventDefault()
    const editing=active>=0
    select(i)
    if(!editing){showActive();return}
    const rect=proof.getBoundingClientRect(),start={...current()}
    const x=e.clientX-rect.left,y=e.clientY-rect.top
    const dx=x-rect.width*start.x/100,dy=y-rect.height*start.y/100
    const mode=e.target.closest('.seal-rotate')?'rotate':e.target.closest('.seal-resize')?'resize':'move'
    gesture={id:e.pointerId,el,mode,x,y,initial:Math.atan2(dy,dx),distance:Math.max(1,Math.hypot(dx,dy)),
      start,before:snapshot()}
    el.setPointerCapture(e.pointerId)
    el.focus({preventScroll:true})
    el.classList.add('dragging')
  }
  function move(e){
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    const rect=proof.getBoundingClientRect(),item=current()
    const x=e.clientX-rect.left,y=e.clientY-rect.top
    const dx=x-rect.width*g.start.x/100,dy=y-rect.height*g.start.y/100
    if(g.mode==='rotate'){
      const angle=g.start.angle+(Math.atan2(dy,dx)-g.initial)*180/Math.PI
      item.angle=round('angle',(angle+540)%360-180)
    }else if(g.mode==='resize'){
      item.size=round('size',range('size',g.start.size*Math.hypot(dx,dy)/g.distance))
    }else{
      item.x=round('x',range('x',g.start.x+100*(x-g.x)/rect.width))
      item.y=round('y',range('y',g.start.y+100*(y-g.y)/rect.height))
    }
    sync();queuePaint()
  }
  function stop(e){
    const g=gesture
    if(!g||g.id!==e.pointerId)return
    gesture=null
    g.el.classList.remove('dragging')
    if(g.el.hasPointerCapture(g.id))g.el.releasePointerCapture(g.id)
    if(current() && Object.keys(limits).some(k=>g.start[k]!==current()[k])){
      remember(g.before);paint();save()
    }
  }
  for(const [id,key] of Object.entries(controls)){
    const input=$(id)
    let editing=null
    input.oninput=()=>{
      const value=input.valueAsNumber,item=current()
      if(!item||!Number.isFinite(value))return
      const n=round(key,range(key,value))
      if(n===item[key])return
      if(editing!==item){remember(snapshot());editing=item}
      item[key]=n
      sync(id);queuePaint();save()
    }
    input.onchange=input.onblur=()=>{editing=null;sync()}
  }
  choice.onchange=()=>{select(choice.selectedIndex);showActive()}
  $('addSeal').onclick=$('sealShortcut').onclick=()=>open(false)
  $('replaceSeal').onclick=()=>open(true)
  $('frontSeal').onclick=()=>commit(()=>{
    layers.push(layers.splice(active,1)[0])
    active=layers.length-1
  })
  $('removeSeal').onclick=remove
  $('finishSeal').onclick=()=>select(-1)
  $('editSeals').onclick=()=>{select(layers.length-1);showActive()}
  $('centerSeal').onclick=()=>{
    commit(()=>{current().x=current().y=50},false);showActive()
  }
  $('resetSeal').onclick=()=>{
    commit(()=>reset(current(),active),false);showActive()
  }
  $('undoSeals').onclick=()=>{
    if(!history.length||!ready)return
    const before=history.pop()
    layers=before.layers;active=before.active
    rebuild();paint();save()
  }

  function hydrate(data){
    history.length=0
    layers=[]
    if(Array.isArray(data)){
      for(const entry of data){
        const mark=normalizeSealMark(entry?.mark)
        if(!mark||!Object.keys(limits).every(k=>Number.isFinite(entry[k])))continue
        const item={mark}
        for(const key of Object.keys(limits))item[key]=round(key,range(key,entry[key]))
        layers.push(item)
        if(layers.length===max)break
      }
    }
    active=layers.length-1
  }
  function pageChanged(ok){
    ready=false
    if(gesture)stop({pointerId:gesture.id})
    ready=ok
    release()
    rebuild();paint()
  }
  function acceptPending(){
    const url=new URL(location.href),token=url.searchParams.get('attach')
    if(!token)return
    let transfer
    try{transfer=JSON.parse(sessionStorage.getItem(pendingKey))}catch{
      return notify('无法读取暂存的印记，请在本机档案中选取。')
    }
    if(transfer?.token!==token)return
    if(!ready)return notify('正文超长，请先缩短正文，再刷新以贴上印记。')
    if(!add(transfer.mark))return
    try{sessionStorage.removeItem(pendingKey)}catch{}
    url.searchParams.delete('attach')
    try{window.history.replaceState(null,'',url)}catch{}
  }
  return {serialize:()=>layers,hydrate,pageChanged,acceptPending,flush:()=>{if(frame)paint()}}
}
