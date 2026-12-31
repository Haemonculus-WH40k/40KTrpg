(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  const params = new URLSearchParams(location.search);
  const id = params.get('tool');
  const returnToDispatch = id==='seal' && params.get('return')==='dispatch';
  const returnToHandout = returnToDispatch && params.get('from')==='administratum';
  const cards = new Map(Array.from(document.querySelectorAll('#offices a'), a => [a.dataset.id,a]));
  const title = key => cards.get(key)?.querySelector('h3').textContent;
  const storageKey = '40ktrpg.administratum.files.v1';
  const transferKey = '40ktrpg.dispatch.handout.v1';
  const pendingSealKey = '40ktrpg.dispatch.pendingSeal.v1';
  const tool = cards.has(id) && id !== 'dispatch' && window.ImperialTools?.[id];
  let timer;
  function notify(message) {
    $('notify').textContent=message;
    clearTimeout(timer);
    timer=setTimeout(()=>{ $('notify').textContent=''; },3600);
  }
  function getFiles() {
    try {
      const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
      if (Array.isArray(data)) return data.filter(entry =>
        entry && cards.has(entry.tool) && entry.tool !== 'dispatch' && typeof entry.key==='string' &&
        Array.isArray(entry.rows) && entry.rows.some(row=>row.hero && !row.secret) &&
        entry.rows.every(row=>row && typeof row.id==='string' && typeof row.text==='string' && typeof row.label==='string'));
    } catch { /* Browsing and rolling are also available without storage. */ }
    return [];
  }
  function writeFiles(data) {
    try {
      localStorage.setItem(storageKey,JSON.stringify(data));
      $('total').textContent=data.length;
      return true;
    } catch {
      if ($('drawer').open) $('drawer').close();
      notify('无法写入本机档案。请检查存储权限或可用空间。');
      return false;
    }
  }
  function showFiles() {
    const list = $('files'), files = getFiles();
    list.replaceChildren();
    if (!files.length) list.append(el('p','还没有存档。生成满意的结果后，点「存入本机档案」。'));
    for (const file of files) {
      const line=el('div',null,'saved'),open=el('a'),remove=el('button','删除','link');
      const target=new URLSearchParams({tool:file.tool,record:file.key});
      if(returnToDispatch && file.tool==='seal'){
        target.set('return','dispatch');
        if(returnToHandout)target.set('from','administratum');
      }
      open.href='?'+target;
      const subject = {death:'name',petition:'memo',casefile:'subject',seal:'style'}[file.tool];
      const topic = file.rows.find(row=>row.id===subject && !row.secret);
      const heading = (topic ? topic.text+' · ' : '') + file.rows.find(row=>row.hero && !row.secret).text;
      open.append(el('strong',heading),el('small',title(file.tool)+' · '+new Date(file.created).toLocaleString('zh-CN',{hour12:false})));
      remove.setAttribute('aria-label','删除存档 '+heading);
      remove.onclick=()=>{
        if (confirm('删除本机存档「'+heading+'」？') && writeFiles(getFiles().filter(item=>item.key!==file.key))) showFiles();
      };
      line.append(open,remove);list.append(line);
    }
    if (!$('drawer').open) $('drawer').showModal();
  }
  $('total').textContent=getFiles().length;
  window.addEventListener('pageshow',()=>$('total').textContent=getFiles().length);
  window.addEventListener('storage',event=>{
    if(event.key===storageKey || !event.key) {
      $('total').textContent=getFiles().length;
      if($('drawer').open) showFiles();
    }
  });
  $('records').onclick=showFiles;
  $('close').onclick=()=>$('drawer').close();
  if (!tool) {
    if (id) notify('未找到该工具，请从清单中选择。');
    return;
  }

  $('catalogue').hidden=true;
  $('workspace').hidden=false;
  $('back').href=returnToDispatch ? '../dispatch/index.html'+(returnToHandout?'?from=administratum':'') : 'index.html';
  $('back').querySelector('span').textContent=returnToDispatch?'返回文书局':'帝国内政部';
  $('name').textContent=title(id);
  $('summary').textContent=cards.get(id).querySelector('p').textContent;
  if(id==='seal') $('help').textContent='点缩略图即可换装，箴言和锁定项都会保留。选好新箴言后点「重新生成」。自拟中文未附拉丁文时只印中文。';
  if(id==='astro') $('help').textContent='留空可随机抽取原讯。锁住「原始讯息」即可重复接收同一份电文。';
  $('toolIcon').setAttribute('href',cards.get(id).querySelector('use').getAttribute('href'));
  $('code').textContent='Administratum  /  '+String([...cards.keys()].indexOf(id)+1).padStart(2,'0');
  document.title=title(id)+' · 帝国内政部';
  $('folio').textContent=({npc:'Registrum',hive:'Cartographia',ship:'Navis',astro:'Astropathica',
    petition:'Rescriptum',casefile:'Inquisitio',relic:'Reliquiae',seal:'Sigillum',death:'Mortis',machine:'Mechanicus'})[id];
  const inputs = new Map();
  for (const f of tool.fields) {
    const label=el('label',f.label);
    const field=el(f.options?'select':f.type==='textarea'?'textarea':'input');
    if (f.options) {
      if (!f.noRandom) field.add(new Option('随机',''));
      for (const item of f.options) field.add(new Option(item,item,f.default===item,f.default===item));
    } else {
      field.placeholder=f.placeholder || '留空随机';
      field.maxLength=f.maxLength || 60;
      field.defaultValue=f.default || '';
      label.className='wide';
      if (field.tagName==='TEXTAREA') field.rows=5;
    }
    field.name=f.id;label.append(field);$('fields').append(label);inputs.set(f.id,field);
  }
  function listVerses(theme,selected=''){
    const verse=inputs.get('verse');
    verse.replaceChildren(new Option('随机选读',''));
    for(const line of tool.verses(theme)) verse.add(new Option(line,line));
    verse.value=selected;
    if(verse.selectedIndex<0)verse.selectedIndex=0;
  }
  if(id==='seal'){
    $('fields').classList.add('seal-fields');
    $('sealGallery').hidden=false;
    for(const style of tool.styles){
      const button=el('button'),thumb=el('canvas'),preset=tool.preset(style);
      button.type='button';button.dataset.style=style;button.setAttribute('aria-pressed','false');
      button.title=style+' · '+[preset.wax,preset.arms,preset.paper].join(' / ');
      thumb.setAttribute('aria-hidden','true');
      tool.draw(thumb,{...preset,oath:'帝皇庇佑'},true);
      button.append(thumb,el('span',style));$('sealChoices').append(button);
      button.onclick=()=>changeSeal('style',style);
    }
    for(const key of ['style','wax','arms','paper']){
      inputs.get(key).onchange=event=>changeSeal(key,event.target.value);
    }
    inputs.get('verse').parentElement.className='wide';
    inputs.get('theme').onchange=event=>listVerses(event.target.value);
    listVerses('');
  }
  const values = () => Object.fromEntries([...inputs].map(([key,field])=>[key,field.value.trim()]));
  function fill(fields) {
    if(id==='seal')listVerses(fields?.theme,fields?.verse);
    for (const [key,field] of inputs) if(typeof fields?.[key]==='string') field.value=fields[key];
  }
  const previous=[];
  let rows=[], applied={}, locks=new Set();
  const manualCopy=async text=>{
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const field=el('textarea');field.value=text;field.readOnly=true;
      field.style.cssText='position:fixed;left:-9999px;top:0';
      document.body.append(field);field.select();
      let ok=false;
      try { ok=document.execCommand('copy'); } finally { field.remove(); }
      if(!ok) throw Error('Copy unavailable');
    }
  };
  const textOf = (includeSecrets=false) => rows
    .filter(row=>id!=='seal' || !['style','format'].includes(row.id))
    .filter(row=>includeSecrets || !row.secret)
    .map(row=>(row.secret?'〔仅 GM〕':'')+row.label+'　'+row.text).join('\n');
  async function copy(includeSecrets) {
    try {
      await manualCopy(textOf(includeSecrets));
      notify(includeSecrets?'已复制全部内容，含 GM 情报。':'已复制公开内容。');
    } catch { notify('复制失败，请手动选取要复制的内容。'); }
  }
  function lockIcon(button,row) {
    const active = locks.has(row.id);
    button.setAttribute('aria-pressed',String(active));
    button.title=(active?'解锁':'锁定')+'「'+row.label+'」';
    button.setAttribute('aria-label',button.title);
    button.querySelector('use').setAttribute('href',active?'#pin':'#unpin');
    $('unlock').disabled=locks.size===0;
  }
  function item(row) {
    const group=el('div',null,'entry'+(row.hero?' headline':''));
    const dd=el('dd',row.text);
    group.dataset.id=row.id;
    group.append(el('dt',row.label),dd);
    if (!row.noLock) {
      const button=el('button',null,'lock');
      button.type='button';button.dataset.field=row.id;
      button.innerHTML='<svg class="icon" aria-hidden="true"><use/></svg>';
      button.onclick=()=>{
        if (locks.has(row.id)) locks.delete(row.id);
        else locks.add(row.id);
        lockIcon(button,row);
      };
      dd.append(button);
      lockIcon(button,row);
    }
    return group;
  }
  // The preview and the transfer share the same public, already rolled values.
  // Old saves predate the style gallery and the separate inscription format.
  function sealMark() {
    const {style,arms,paper,wax,format,oath,latin}=Object.fromEntries(
      rows.filter(r=>!r.secret).map(r=>[r.id,r.text]));
    const base=tool.preset(tool.styles[0]);
    const mark={style:style||base.style,arms:arms||base.arms,paper:paper||base.paper,wax:wax||base.wax,
      format:format||(latin?'中拉对照':'中文竖排'),oath:oath||''};
    if(latin)mark.latin=latin;
    return mark;
  }
  function render() {
    const output=$('output'), list=el('dl');
    output.replaceChildren();
    list.append(...rows.filter(row=>!row.secret).map(item));
    if(tool.draw) {
      const group=el('div',null,'seal-view'),canvas=el('canvas');
      canvas.id='preview';canvas.setAttribute('aria-label','纯洁印记预览');
      const current=id==='seal'?sealMark():Object.fromEntries(rows.map(row=>[row.id,row.text]));
      tool.draw(canvas,current);
      const style=current.style||tool.styles[0];
      for(const btn of $('sealChoices').children)btn.setAttribute('aria-pressed',String(btn.dataset.style===style));
      const zoom=el('button',null,'seal-art');
      zoom.type='button';zoom.setAttribute('aria-label','放大查看'+style);
      zoom.append(canvas,el('span','放大查看'));
      zoom.onclick=()=>{
        const big=$('zoomedSeal');
        $('largeSealName').textContent=style;
        big.width=canvas.width;big.height=canvas.height;
        big.getContext('2d').drawImage(canvas,0,0);
        big.classList.remove('full');$('sealZoom').showModal();big.parentElement.scrollTo(0,0);
      };
      group.append(zoom,list);output.append(group);$('png').hidden=false;
    } else output.append(list);
    const secrets=rows.filter(row=>row.secret);
    if (secrets.length) {
      const details=el('details',null,'secrets'),privateList=el('dl');
      const copyAll=el('button','复制全部（含 GM 情报）','copy-secret');
      copyAll.type='button';copyAll.onclick=()=>copy(true);
      privateList.append(...secrets.map(item));
      details.append(el('summary',id==='astro'?'查看原讯 · 仅 GM':'隐秘情报 · 仅 GM'),privateList,copyAll);
      output.append(details);
    }
    $('privacy').textContent=secrets.length?'出图、公开复制和文书局来稿都不含 GM 情报。存入本机档案会保留全部内容。':
      id==='seal'?'「贴到文书上」将当前预览的印记贴到文书局的'+(returnToHandout?'内政部来稿':'草稿')+'，保留原有正文。':'可直接生成文书图片，或从本机档案中选取多份合卷。';
    $('undo').disabled=!previous.length;
    $('unlock').disabled=!locks.size;
  }
  function commitRows(result,next){
    if (rows.length) {
      previous.push({rows,applied,locks:new Set(locks)});
      if(previous.length>15) previous.shift();
    }
    locks=new Set(result.filter(row=>locks.has(row.id)).map(row=>row.id));
    rows=result;applied=next;render();
  }
  function generate() {
    const next=values();
    const bound=new Set(rows.filter(r=>locks.has(r.id)).flatMap(r=>r.bind||[]));
    const locked=Object.fromEntries(rows.filter(row=>locks.has(row.id)||bound.has(row.id)).map(row=>[row.id,row.text]));
    const result=tool.generate(next,locked).map(row=>Object.hasOwn(locked,row.id)?{...row,text:locked[row.id]}:row);
    commitRows(result,next);
  }
  function changeSeal(key,value){
    const current=Object.fromEntries(rows.map(row=>[row.id,row.text]));
    if(locks.has(key)){
      inputs.get(key).value=current[key];
      return notify('已锁定「'+rows.find(r=>r.id===key).label+'」，解锁后即可更换。');
    }
    const choices=tool.fields.find(f=>f.id===key).options;
    const picked=value||choices[Math.floor(Math.random()*choices.length)];
    const patch=key==='style' && $('matchSeal').checked?tool.preset(picked):{[key]:picked};
    const next={...applied};
    for(const [field,choice] of Object.entries(patch)){
      if(locks.has(field))continue;
      current[field]=choice;
      next[field]=inputs.get(field).value=field===key?value:choice;
    }
    // Reuse the existing verse verbatim, including those from pre-gallery archives.
    const decorated=tool.generate(current,{oath:current.oath,latin:current.latin});
    const result=[...rows.filter(row=>!tool.decoration.includes(row.id)),
                  ...decorated.filter(row=>tool.decoration.includes(row.id))];
    if(JSON.stringify(result)!==JSON.stringify(rows))commitRows(result,next);
  }
  $('controls').onsubmit=event=>{
    event.preventDefault();generate();
    notify(locks.size?'已生成，保留了 '+locks.size+' 项。':'已生成新结果。');
    if(matchMedia('(max-width:810px)').matches) document.querySelector('.sheet').scrollIntoView({block:'start'});
  };
  $('controls').onreset=()=>{
    if(id==='seal')listVerses('');
    locks.clear();render();notify('选项已恢复默认，已解除锁定。');
  };
  $('undo').onclick=()=>{
    if(!previous.length)return;
    ({rows,applied,locks}=previous.pop());fill(applied);render();
  };
  $('unlock').onclick=()=>{locks.clear();render();};
  $('copy').onclick=()=>copy(false);
  $('keep').onclick=()=>{
    const files=getFiles();
    if (files.length>=100) return notify('本机档案已满 100 份，请先删除不再需要的档案。');
    if(files.some(file=>file.tool===id && JSON.stringify(file.rows)===JSON.stringify(rows))) return notify('这份结果已经存入本机档案。');
    const created=Date.now();
    files.unshift({tool:id,created,key:created.toString(36)+'-'+Math.random().toString(36).slice(2,8),values:applied,rows});
    if(writeFiles(files)) notify('已存入本机档案。');
  };
  $('send').onclick=()=>{
    // The prop should read like a document from the setting, without UI labels.
    const subjects={npc:'帝国户籍摘录',hive:'巢都街区勘察录',ship:'舰籍登记簿',astro:'星语译电',
      petition:'公文批复',casefile:'审判庭案件卷宗',relic:'遗物鉴定记录',seal:'纯洁誓言',
      death:'死亡查验回执',machine:'机魂检修记录'};
    const handout={body:textOf(),design:{subject:subjects[id]}};
    if(id==='casefile')handout.design.heading='ordo';
    const serialField={casefile:'title',death:'number',astro:'title'}[id];
    const serial=rows.find(row=>row.id===serialField && !row.secret);
    if(serial)handout.design.serial=serial.text.slice(0,38);
    if(id==='astro'||id==='machine')Object.assign(handout.design,{paper:'grid',face:'mono',arms:'cog',wax:'indigo',border:'line'});
    if(id==='ship')handout.design.arms='star';
    try {
      const existing=JSON.parse(sessionStorage.getItem(transferKey)||'null');
      if(existing?.body && existing.body!==handout.body && !confirm('替换本标签页上一次的内政部来稿？文书局的常规草稿会保留。')) return;
      sessionStorage.setItem(transferKey,JSON.stringify(handout));
      location.href='../dispatch/index.html?from=administratum';
    } catch { notify('浏览器不允许暂存来稿，请复制公开内容后到帝国文书局粘贴。'); }
  };
  function saveImage(canvas,filename,format='png'){
    const ctl=canvas.id==='proof'?$(format==='jpg'?'jpeg':'download'):$('png');
    const label=ctl.textContent;
    ctl.disabled=true;ctl.textContent='生成中…';
    canvas.toBlob(blob=>{
      ctl.disabled=false;ctl.textContent=label;
      if(!blob){
        if($('press').open) $('printError').textContent='图片生成失败，请缩短正文或减少附件。';
        else notify('图片生成失败，请重新生成。');
        return;
      }
      const a=el('a');
      const ext=blob.type==='image/jpeg'?'jpg':'png';
      a.download=filename+'-'+Date.now()+'.'+ext;a.href=URL.createObjectURL(blob);a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),5000);
    },format==='jpg'?'image/jpeg':'image/png',.9);
  }
  $('png').onclick=$('getSeal').onclick=()=>saveImage($('preview'),'纯洁印记-'+($('sealChoices').querySelector('[aria-pressed=true]')?.dataset.style||'传统双尾'));
  $('closeSeal').onclick=()=>$('sealZoom').close();
  $('sealZoom').onclose=()=>{$('zoomedSeal').width=1};
  $('zoomedSeal').onclick=()=>$('zoomedSeal').classList.toggle('full');
  $('zoomedSeal').onkeydown=e=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();$('zoomedSeal').click()}
  };
  $('compose').onclick=$('printTop').onclick=()=>openPress(id,rows,getFiles(),saveImage);
  if(id==='seal'){
    $('compose').textContent='制作誓约书';
    $('compose').classList.remove('primary');
    $('png').classList.remove('primary');
    $('send').textContent='送至文书局（仅文字）';
    $('attachSeal').hidden=false;
    $('attachSeal').onclick=()=>{
      const mark=sealMark();
      if(!mark.oath.trim())return notify('这枚印记缺少箴言，请重新生成后再贴到文书上。');
      const token=Date.now().toString(36)+Math.random().toString(36).slice(2,12);
      try {
        sessionStorage.setItem(pendingSealKey,JSON.stringify({token,mark}));
      } catch {
        return notify('无法暂存印记，请检查浏览器的存储权限或可用空间。文书正文未改动。');
      }
      location.href='../dispatch/index.html?attach='+token+(returnToHandout?'&from=administratum':'');
    };
  }
  const record=params.get('record');
  const file=record && getFiles().find(f=>f.tool===id && f.key===record);
  if(file){
    rows=file.rows;applied=file.values;fill(applied);render();
  } else {
    if(record) notify('未找到这份存档，当前显示新生成的结果。');
    generate();
  }
})();
