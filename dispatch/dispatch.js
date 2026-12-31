function dispatchOptions(){
 return {
  heading:{imperium:'帝国 Imperium',ordo:'审判庭 Inquisitio'},
  layout:{classic:'正中敕书',registry:'竖脊卷宗',signal:'横式电报',chapel:'尖拱圣龛',folio:'双栏公报',warrant:'绶带军令'},
  paper:{vellum:'羊皮纸',ivory:'象牙笺',ash:'焦边旧纸',night:'黑金皮卷',grid:'蓝灰机械纸',ledger:'旧账簿',blood:'绯红皮卷',slate:'墨绿终端',frost:'银灰缎纹'},
  script:{gothic:'哥特黑体',quill:'鹅毛笔花体',roman:'罗马碑铭'},
  arms:{wings:'翼骷髅',ordo:'审判庭圣印',cog:'齿轮机魂',chalice:'圣杯',star:'星炬罗盘',blade:'宝剑与月桂'},
  face:{kai:'楷书',song:'宋体',fang:'仿宋',mono:'电报体'},
  size:{small:'小号',medium:'标准',large:'大号'},
  border:{floral:'卷叶花边',gothic:'尖拱花窗',line:'双线细框',plain:'无边饰'},
  wax:{ruby:'朱红',jade:'墨绿',indigo:'靛蓝',violet:'紫晶',amber:'琥珀',none:'无封蜡'},
  position:{right:'右侧',left:'左侧'},
  align:{start:'靠左',center:'居中'},
  spacing:{compact:'紧凑',normal:'标准',wide:'宽松'}
 }
}
function validDispatchDesign(d){
 if(d===undefined)return true
 if(!d||typeof d!=='object'||Array.isArray(d))return false
 const enums=dispatchOptions(),limits={subject:36,serial:38,sender:38,motto:56}
 return Object.entries(d).every(([k,v])=>Object.hasOwn(enums,k)?typeof v==='string'&&Object.hasOwn(enums[k],v):
  k==='watermark'?typeof v==='boolean':Object.hasOwn(limits,k)&&typeof v==='string'&&v.length<=limits[k])
}
const dispatchSets=[
 ['帝国公文','vellum','gothic','wings','kai','floral','ruby',false],
 ['行商特许','ivory','quill','star','fang','floral','amber',true],
 ['守望战令','night','roman','blade','song','line','ruby',true],
 ['审判敕令','vellum','gothic','wings','kai','floral','ruby',false,'ordo'],
 ['圣堂谕示','ivory','quill','chalice','fang','gothic','violet',true],
 ['前线急报','ash','roman','blade','song','line','jade',false],
 ['密封诏书','night','quill','ordo','kai','gothic','amber',true,'ordo'],
 ['机魂电讯','grid','roman','cog','mono','line','indigo',true],
 ['星航通牒','ivory','gothic','star','song','floral','indigo',false],
 ['税务底册','ledger','roman','wings','fang','line','jade',false,'imperium','registry'],
 ['密探卷宗','ash','gothic','ordo','song','plain','ruby',true,'ordo','registry'],
 ['铸造工单','grid','roman','cog','mono','line','indigo',false,'imperium','registry'],
 ['星语译电','slate','roman','star','mono','plain','none',false,'imperium','signal'],
 ['舰桥急令','grid','roman','blade','mono','line','ruby',false,'imperium','signal'],
 ['净化圣谕','blood','gothic','chalice','kai','gothic','amber',true,'imperium','chapel'],
 ['圣徒列传','ivory','quill','wings','fang','floral','violet',false,'imperium','chapel'],
 ['远征公报','frost','roman','blade','song','line','indigo',false,'imperium','folio'],
 ['王朝邸报','ledger','quill','star','fang','floral','amber',true,'imperium','folio'],
 ['庭审纪要','ivory','gothic','ordo','song','plain','ruby',false,'ordo','folio'],
 ['战团征召','night','gothic','blade','kai','line','ruby',true,'imperium','warrant'],
 ['审判通缉','blood','roman','ordo','song','plain','amber',false,'ordo','warrant']
]
function dispatchSet(i){
 const [,paper,script,arms,face,border,wax,watermark,heading='imperium',layout='classic']=dispatchSets[i]
 return {paper,script,arms,face,border,wax,watermark,heading,layout}
}
function dispatchDefaults(){
 return {...dispatchSet(0),position:'right',size:'medium',align:'start',spacing:'normal',subject:'',serial:'',sender:'',motto:'EX AVCTORITATE IMPERATORIS'}
}
function redact(s){return s.replace(/\[\[[\s\S]*?(?:\]\]|$)/g,'██████')}
const $=id=>document.getElementById(id)
// A handout from the tool catalogue must never replace a user's working letter.
const incoming=new URLSearchParams(location.search).get('from')==='administratum'
const draftKey=incoming?'40ktrpg.dispatch.handout.v1':'40ktrpg.dispatch.v1'
const draftStore=()=>incoming?sessionStorage:localStorage
$('transferNote').hidden=!incoming
const box=$('body'), proof=$('proof'), style=dispatchDefaults(), opts=dispatchOptions()
const exportsUI=[$('dispatchSave'),$('docSaveBottom'),$('docCopy')]
const example='致第七码头值夜官：\n\n请在第十三声晚钟敲响前封锁栈桥。查验所有离港船只的货单，留意那些没有登记姓名的乘客。\n\n若听见有人呼唤你的名字，切勿回头。'
let frame=0,noticeTimeout
function notify(message,duration=3200){
 $('notice').textContent=message
 clearTimeout(noticeTimeout)
 if(duration)noticeTimeout=setTimeout(()=>$('notice').textContent='',duration)
}
const seals=createSealLayer(proof,()=>saveDraft(),notify,incoming)
function update(){
 frame=0
 const text=redact(box.value).trim()
 const ok=drawDispatch(proof,text||example,style)
 proof.hidden=!ok
 seals.pageChanged(ok)
 $('dispatchError').hidden=ok
 $('dispatchInfo').textContent=!ok?'超出容量':text?proof.width+' × '+proof.height+' px':'示例预览'
 $('enlarge').disabled=!ok
 $('useExample').hidden=!!box.value
 for(const button of exportsUI)button.disabled=!text||!ok
 for(const b of $('presets').children){
  const preset=dispatchSet(+b.dataset.dispatch)
  b.setAttribute('aria-pressed',Object.entries(preset).every(([k,v])=>style[k]===v))
 }
 $('styleName').textContent=$('presets').querySelector('[aria-pressed=true]')?.textContent || '自定搭配'
 $('doc-position').disabled=style.wax==='none'
}
function saveDraft(clear=false){
 try{
  if(clear)draftStore().removeItem(draftKey)
  else draftStore().setItem(draftKey,JSON.stringify({body:box.value,design:style,seals:seals.serialize()}))
  $('status').textContent=clear?'已清空当前草稿。':incoming?'本标签页已保存来稿，含未遮盖的原文。':'本机已保存草稿，含未遮盖的原文。'
  return true
 }catch{
  $('status').textContent=clear?'无法删除本机草稿。':'本机存储不可用，草稿未保存。'
  return false
 }
}
function changed(clear=false){
 saveDraft(clear)
 for(const button of exportsUI)button.disabled=true
 if(!frame)frame=requestAnimationFrame(update)
}
function syncFields(){
 for(const [key,value] of Object.entries(style)){
  const field=$('doc-'+key)
  if(typeof value==='boolean')field.checked=value
  else field.value=value
 }
}
function apply(fields){
 Object.assign(style,fields)
 syncFields()
 changed()
}
for(const [key,choices] of Object.entries(opts)){
 for(const [value,label] of Object.entries(choices))$('doc-'+key).add(new Option(label,value))
}
function showSets(extra){
 $('morePresets').setAttribute('aria-expanded',String(extra))
 $('morePresets').textContent=extra?'收起新增样式':'展开其余 '+(dispatchSets.length-9)+' 套'
 for(const b of $('presets').children)b.hidden=!extra && +b.dataset.dispatch>=9
}
$('morePresets').onclick=()=>showSets($('morePresets').getAttribute('aria-expanded')!=='true')
for(const [i,[name,paper]] of dispatchSets.entries()){
 const b=document.createElement('button'),swatch=document.createElement('i')
 b.dataset.dispatch=i
 b.title=opts.layout[dispatchSet(i).layout]+' · '+opts.paper[paper]
 swatch.setAttribute('aria-hidden','true')
 swatch.className='paper-'+paper
 b.append(swatch,name)
 b.onclick=()=>apply(dispatchSet(i))
 $('presets').append(b)
}
const editor=document.querySelector('.editor')
// Long documents can exceed the viewport by several screens. Keep the last
// controls reachable before the editor sticks beside a tall preview.
if(window.ResizeObserver){
 new ResizeObserver(()=>editor.style.setProperty('--editor-height',editor.offsetHeight+'px')).observe(editor)
}
editor.oninput=e=>{
 const field=e.target
 if(field.id.startsWith('doc-'))style[field.id.slice(4)]=field.type==='checkbox'?field.checked:field.value
 else if(field!==box)return
 changed()
}
$('useExample').onclick=()=>{
 if(!box.value){box.value=example;changed();box.focus()}
}
$('docShuffle').onclick=()=>{
 const keys=['layout','paper','script','arms','border','face','wax']
 apply(Object.fromEntries(keys.map(k=>{
  const values=Object.keys(opts[k]).filter(v=>v!==style[k])
  return [k,values[Math.floor(Math.random()*values.length)]]
 })))
}
$('docReset').onclick=()=>{
 const {subject,serial,sender,motto,...appearance}=dispatchDefaults()
 apply(appearance)
}
$('clearDraft').onclick=()=>{
 if(!confirm('清除当前草稿的正文、署名、纯洁印记和全部样式？'))return
 box.value=''
 seals.hydrate([])
 Object.assign(style,dispatchDefaults())
 syncFields()
 changed(true)
 box.focus()
}
function enlarge(){
 if(frame){cancelAnimationFrame(frame);update()}
 if(proof.hidden)return
 seals.flush()
 const copy=$('largeDispatch')
 copy.width=proof.width;copy.height=proof.height
 copy.getContext('2d').drawImage(proof,0,0)
 $('pop').showModal()
 $('scrollArea').scrollTo(0,0)
}
proof.onclick=$('enlarge').onclick=enlarge
proof.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();enlarge()}}
$('close').onclick=()=>$('pop').close()
function setZoom(full){
 $('scrollArea').classList.toggle('full',full)
 $('zoom').textContent=full?'适应宽度':'原图大小'
 $('zoom').setAttribute('aria-pressed',String(full))
}
$('zoom').onclick=$('largeDispatch').onclick=e=>{
 const area=$('scrollArea'),rect=$('largeDispatch').getBoundingClientRect()
 const point=e.target===$('largeDispatch')
 const x=point?e.clientX-rect.left:area.scrollLeft+area.clientWidth/2
 const y=point?e.clientY-rect.top:area.scrollTop+area.clientHeight/2
 setZoom(!area.classList.contains('full'))
 const ratio=$('largeDispatch').getBoundingClientRect().width/rect.width
 area.scrollTo(x*ratio-area.clientWidth/2,y*ratio-area.clientHeight/2)
}
$('pop').onclose=()=>{setZoom(false);$('largeDispatch').width=0}
$('docCopy').onclick=async()=>{
 if(frame||$('docCopy').disabled)return
 seals.flush()
 if(!navigator.clipboard?.write||!window.ClipboardItem)return notify('此浏览器不支持复制图片，请导出 PNG。')
 try{
  const png=new Promise((resolve,reject)=>proof.toBlob(b=>b?resolve(b):reject(Error()),'image/png'))
  await navigator.clipboard.write([new ClipboardItem({'image/png':png})])
  notify('文书图片已复制，可粘贴到聊天窗口。')
 }catch{notify('浏览器未能复制图片，请导出 PNG。')}
}
$('dispatchSave').onclick=$('docSaveBottom').onclick=async()=>{
 if(frame||$('dispatchSave').disabled||$('dispatchSave').hasAttribute('aria-busy'))return
 seals.flush()
 const buttons=[$('dispatchSave'),$('docSaveBottom')]
 for(const button of buttons)button.setAttribute('aria-busy','true')
 notify('正在生成 PNG 图片…',0)
 try{
  const blob=await new Promise(resolve=>proof.toBlob(resolve,'image/png'))
  if(!blob)throw new Error('PNG')
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download='帝国文书-'+new Date().toISOString().replace(/\D/g,'').slice(0,14)+'.png'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),5000)
  notify('图片已生成，已请求浏览器下载。',1800)
 }catch{
  notify('图片生成失败，请缩短正文后重试。')
 }finally{
  for(const button of buttons)button.removeAttribute('aria-busy')
 }
}
try{
 const draft=JSON.parse(draftStore().getItem(draftKey))
 if(typeof draft?.body==='string'&&validDispatchDesign(draft.design)){
  box.value=draft.body
  Object.assign(style,draft.design)
  seals.hydrate(draft.seals)
  if(incoming)$('status').textContent='本标签页已保存来稿，原有文书草稿不受影响。'
 }
}catch{
 $('status').textContent='无法读取本机草稿。'
}
syncFields()
showSets(style.layout!=='classic')
update()
seals.acceptPending()
