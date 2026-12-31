'use strict';

// The picker only supplies a public impression. Placement and draft state belong to the editor.
function openSealPicker({onChoose, beforeMake, incoming=false, replace=false}) {
  const seal=window.ImperialTools.seal;
  const allowed=new Set(['oath','latin','style','wax','arms','paper','format']);
  function markFromRows(rows) {
    const raw={};
    for(const row of rows) {
      if(!row || row.secret || !allowed.has(row.id) || typeof row.text!=='string')continue;
      raw[row.id]=row.text;
    }
    return normalizeSealMark(raw);
  }
  function readMarks() {
    try {
      const files=JSON.parse(localStorage.getItem('40ktrpg.administratum.files.v1') || '[]');
      if(!Array.isArray(files))return [];
      // Newest first, as in the archive. Never copy form inputs or other tools' rows.
      return files.filter(f=>f?.tool==='seal' && !f.secret && Array.isArray(f.rows))
        .map(f=>markFromRows(f.rows)).filter(Boolean);
    } catch { return []; }
  }

  const existing=document.getElementById('sealPicker');
  if(existing?.open)return;
  existing?.remove();
  const saved=readMarks();
  const action=replace?'替换':'添加';
  const node=(tag,cls,text)=>{
    const item=document.createElement(tag);
    if(cls)item.className=cls;
    if(text!=null)item.textContent=text;
    if(tag==='button')item.type='button';
    return item;
  };
  const dialog=node('dialog');
  dialog.id='sealPicker';
  dialog.setAttribute('aria-labelledby','sealPickerTitle');
  const titleBar=node('div','sp-head');
  const title=node('h2',null,action+'纯洁印记');
  title.id='sealPickerTitle';
  const make=node('a',null,replace?'另制一枚（追加）':'去制作印记');
  make.id='sealPickerMake';
  if(replace)make.title='新制的印记贴回文书时会追加一枚，保留原印记。';
  make.href='../administratum/index.html?tool=seal&return=dispatch'+(incoming?'&from=administratum':'');
  make.onclick=event=>{
    if(!beforeMake())event.preventDefault();
    dialog.close();
  };
  const close=node('button',null,'×');
  close.id='sealPickerClose';
  close.setAttribute('aria-label','关闭');
  close.onclick=()=>dialog.close();
  titleBar.append(title,make,close);

  const bar=node('div','sp-bar');
  const tabs=node('div','sp-tabs');
  tabs.setAttribute('role','tablist');
  tabs.setAttribute('aria-label','印记来源');
  const hint=node('span','sp-hint');
  bar.append(tabs,hint);
  const scroll=node('div','sp-scroll');
  const sources=['Saved','Preset'].map((key,index)=>{
    const panel=node('div');
    panel.id='sealPicker'+key;
    panel.setAttribute('role','tabpanel');
    const tab=node('button',null,index?'快速选用':'本机档案');
    tab.id=panel.id+'Tab';
    tab.setAttribute('role','tab');
    tab.setAttribute('aria-controls',panel.id);
    panel.setAttribute('aria-labelledby',tab.id);
    tab.append(node('span',null,index?seal.styles.length:saved.length));
    tab.onclick=()=>activate(index);
    tabs.append(tab);
    scroll.append(panel);
    return {tab,panel};
  });
  function activate(index) {
    sources.forEach(({tab,panel},i)=>{
      panel.hidden=i!==index;
      tab.tabIndex=i===index?0:-1;
      tab.setAttribute('aria-selected',String(i===index));
    });
    scroll.scrollTop=0;
    hint.textContent=index?'点选式样即可'+action:saved.length?'点选印记即可'+action:'';
  }
  tabs.onkeydown=event=>{
    const current=sources.findIndex(s=>s.tab===event.target);
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const index=event.key==='Home'?0:event.key==='End'?1:1-current;
    event.preventDefault();
    activate(index);
    sources[index].tab.focus();
  };

  // The gallery renderer uses a fixed-size sample ribbon. Only draw nearby
  // thumbnails, even when all 100 slots in the local archive hold seals.
  const pending=new Map();
  const observer=window.IntersectionObserver && new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      if(!isIntersecting || !pending.has(target))continue;
      observer.unobserve(target);
      seal.draw(target,pending.get(target),true);
      pending.delete(target);
    }
  },{root:scroll,rootMargin:'160px 0px'});
  function sample(mark) {
    const canvas=node('canvas');
    canvas.setAttribute('aria-hidden','true');
    if(observer) {
      pending.set(canvas,mark);
      observer.observe(canvas);
    } else seal.draw(canvas,mark,true);
    return canvas;
  }
  function latinText(text) {
    const line=node('span','sp-latin',text);
    line.lang='la';
    return line;
  }
  function choose(mark) {
    if(!dialog.open || !mark)return;
    dialog.close();
    onChoose(mark);
  }

  const archive=sources[0].panel;
  if(!saved.length)archive.append(node('p','sp-empty','还没有存档。在内政部制作印记后，点「存入本机档案」即可在这里选用。'));
  saved.forEach((mark,index)=>{
    const button=node('button','sp-saved');
    button.dataset.saved=index;
    const info=node('span','sp-info');
    info.append(node('span','sp-name',mark.style),node('span','sp-meta',[mark.wax,mark.arms,mark.paper,mark.format].join(' · ')));
    info.append(node('span','sp-oath',mark.oath));
    if(mark.latin && mark.format!=='中文竖排')info.append(latinText(mark.latin));
    button.append(sample(mark),info);
    button.onclick=()=>choose(mark);
    archive.append(button);
  });

  const quick=sources[1].panel;
  const field=node('label','sp-verse');
  const select=node('select');
  select.id='sealPickerVerse';
  select.setAttribute('aria-label','纸带箴言');
  for(const theme of seal.fields.find(f=>f.id==='theme').options){
    const group=node('optgroup');
    group.label=theme;
    for(const line of seal.verses(theme))group.append(new Option(line,line));
    select.append(group);
  }
  const excerpt=node('span','sp-info');
  excerpt.setAttribute('aria-hidden','true');
  const oath=node('span','sp-oath'),latin=latinText();
  excerpt.append(oath,latin);
  const pick=node('span','sp-change','换箴言');
  pick.setAttribute('aria-hidden','true');
  field.append(excerpt,pick,select);
  const readVerse=()=>markFromRows(seal.generate({verse:select.value,style:seal.styles[0]}));
  select.oninput=select.onchange=()=>{
    const mark=readVerse();
    oath.textContent=mark.oath;
    latin.textContent=mark.latin || '';
  };
  select.onchange();
  const grid=node('div','sp-grid');
  for(const style of seal.styles){
    const button=node('button','sp-style');
    const preset=seal.preset(style);
    button.dataset.style=style;
    button.title=[preset.wax,preset.arms,preset.paper].join(' · ');
    button.append(sample({...preset,oath:'帝皇庇佑'}),node('span','sp-name',style));
    button.onclick=()=>choose({...readVerse(),...preset});
    grid.append(button);
  }
  quick.append(field,grid);
  dialog.append(titleBar,bar,scroll);
  dialog.onclose=()=>{
    observer?.disconnect();
    pending.clear();
    dialog.remove();
  };
  dialog.onclick=event=>{
    if(event.target!==dialog)return;
    const rect=dialog.getBoundingClientRect();
    if(event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom)dialog.close();
  };
  document.body.append(dialog);
  const initial=saved.length?0:1;
  activate(initial);
  sources[initial].tab.autofocus=true;
  dialog.showModal();
}
