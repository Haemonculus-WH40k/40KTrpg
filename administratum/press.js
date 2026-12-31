// The print editor owns a separate copy of public rows, never the archive's originals.
const openPress=(()=>{
  'use strict';
  const $=id=>document.getElementById(id);
  const make=(tag,text,cls)=>{
    const element=document.createElement(tag);
    if(text)element.textContent=text;
    if(cls)element.className=cls;
    return element;
  };
  const slip=({tool,rows,key})=>({
    key,tool,rows:rows.filter(r=>!r.secret).map(({id,text,label,hero})=>({id,text,label,hero,skip:id==='alternatives'}))
  });
  const label=file=>{
    const key={death:'name',petition:'memo',casefile:'subject'}[file.tool];
    const text=(file.rows.find(r=>r.id===key)||file.rows.find(r=>r.hero)).text;
    return ImperialPrint.title(file.tool)+' · '+Array.from(text).slice(0,30).join('')+(Array.from(text).length>30?'…':'');
  };
  const toSeal=rows=>Object.fromEntries(rows.map(r=>[r.id,r.text]));
  const button=(text,fn)=>{
    const b=make('button',text,'link');b.type='button';b.onclick=fn;return b;
  };
  const checkbox=(label,checked,change)=>{
    const wrap=make('label',null,'check'),field=make('input');
    field.type='checkbox';field.checked=checked;field.onchange=()=>change(field.checked);
    wrap.append(field,document.createTextNode(label));return wrap;
  };

  return function openPress(tool,rows,archive,save){
    const main=slip({tool,rows}),files=archive.map(slip);
    const chosen=[], stamps=new Map();
    const dialog=$('press'),proof=$('proof'),stock=$('stock'),stamp=$('insignia');
    const scroll=proof.parentElement, gallery=$('editions'),die=$('dieChoice');
    const seal=window.ImperialTools.seal, pattern=$('stampPattern');
    pattern.replaceChildren(new Option('沿用印记原样',''));
    for(const style of seal.styles)pattern.add(new Option(style,style));
    let timer,edition='archive';
    function chooseEdition(id){
      edition=id;
      for(const button of gallery.children)button.setAttribute('aria-pressed',String(button.dataset.edition===id));
      $('editionName').textContent=HandoutEditions.styles[id].name;
    }
    if(!gallery.childElementCount){
      for(const [id,style] of Object.entries(HandoutEditions.styles)){
        const btn=make('button'),sample=make('canvas');
        sample.setAttribute('aria-hidden','true');
        btn.type='button';btn.dataset.edition=id;btn.title=style.name;btn.setAttribute('aria-label',style.name);
        ImperialPrint.miniature(sample,id);
        btn.append(sample,make('span',style.short));
        gallery.append(btn);
      }
    }
    chooseEdition('archive');die.value='';
    const redraw=()=>{
      clearTimeout(timer);
      try {
        const mark=stamps.get(stamp.value);
        $('patternChoice').hidden=!mark;
        const impression=mark && pattern.value ? {...mark,...seal.preset(pattern.value)} : mark;
        ImperialPrint.render(proof,[main,...chosen],stock.value,impression,edition,die.value);
        $('printError').textContent='';
        $('pixels').textContent=(chosen.length+1)+' 份 · '+proof.width+' × '+proof.height;
        proof.hidden=false;$('download').disabled=$('jpeg').disabled=$('zoom').disabled=false;
      } catch(err) {
        $('pixels').textContent='';proof.hidden=true;$('download').disabled=$('jpeg').disabled=$('zoom').disabled=true;
        $('printError').textContent=err.message||'未能排版，请检查输入。';
      }
    };
    function schedule(){
      clearTimeout(timer);$('download').disabled=$('jpeg').disabled=true;
      timer=setTimeout(redraw,160);
    }
    function controls(){
      const ordered=$('ordered'),list=$('available');
      ordered.replaceChildren();list.replaceChildren();
      $('extraCount').textContent=chosen.length?'（'+chosen.length+'）':'';
      $('bindHelp').textContent=files.length?'最多追加三份，勾选后可调整次序。':'先在其他工具点击「存入本机档案」，再回来勾选附件。';
      chosen.forEach((file,i)=>{
        const line=make('div');
        line.append(make('span',String(i+1)+'  '+label(file)));
        if(i)line.append(button('上移',()=>{chosen.splice(i-1,0,chosen.splice(i,1)[0]);controls();redraw()}));
        line.append(button('移除',()=>{chosen.splice(i,1);controls();redraw()}));
        ordered.append(line);
      });
      for(const file of files){
        const selected=chosen.includes(file);
        const field=checkbox(label(file),selected,on=>{
          if(on)chosen.push(file);
          else chosen.splice(chosen.indexOf(file),1);
          controls();redraw();
        });
        field.firstChild.disabled=!selected&&chosen.length>=3;
        list.append(field);
      }
    }
    $('pressTitle').textContent=ImperialPrint.title(tool);
    $('printFields').replaceChildren();
    $('editPage').open=$('enclosures').open=false;
    stock.value='';
    stamps.set('',null);
    stamp.replaceChildren(new Option('仅盖签发章',''));
    $('stampChoice').hidden=tool==='seal';
    if(tool!=='seal'){
      for(const f of files.filter(f=>f.tool==='seal')){
        const mark=toSeal(f.rows);
        stamps.set(f.key,mark);
        stamp.add(new Option('存档 · '+(mark.style||seal.styles[0])+' · '+mark.oath,f.key));
      }
      for(const theme of seal.fields.find(f=>f.id==='theme').options) {
        stamps.set(theme,toSeal(seal.generate({theme,style:seal.styles[0]},{})));
        stamp.add(new Option('随附 · '+theme+'箴言',theme));
      }
    }
    main.rows.push({id:'note',label:'附记',text:''});
    for(const row of main.rows) {
      if(tool==='seal' && seal.decoration.includes(row.id))continue;
      const field=make('textarea');
      field.value=row.text;
      field.rows=Math.min(6,Math.max(2,Math.ceil(row.text.length/16)));
      field.maxLength=tool==='seal'&&row.id==='oath'?84:tool==='seal'&&row.id==='latin'?220:1200;
      field.placeholder=row.id==='note'?'可写签发人、日期或手批，留空不印。':'留空不印';
      field.disabled=!!row.skip;
      field.setAttribute('aria-label',row.label);field.dataset.row=row.id;
      field.oninput=()=>{row.text=field.value;schedule()};
      const check=checkbox(row.label,!row.skip,on=>{row.skip=!on;field.disabled=!on;redraw()});
      if(row.hero || row.id==='note')check.firstChild.remove();
      check.htmlFor=field.id='edit-'+row.id;
      if(check.querySelector('input'))check.removeAttribute('for');
      $('printFields').append(check,field);
    }
    gallery.onclick=event=>{
      const button=event.target.closest('button[data-edition]');
      if(button){
        chooseEdition(button.dataset.edition);
        redraw();scroll.scrollTop=0;
      }
    };
    stock.onchange=pattern.onchange=die.onchange=redraw;
    stamp.onchange=()=>{pattern.value='';redraw()};
    $('exitPress').onclick=()=>dialog.close();
    const zoom=()=>{
      $('zoom').textContent=proof.classList.contains('full')?'适应宽度':'查看原大';
      scroll.scrollLeft=scroll.scrollTop=0;
    };
    proof.classList.remove('full');zoom();
    $('zoom').onclick=()=>{proof.classList.toggle('full');zoom();scroll.scrollIntoView({block:'nearest'})};
    $('download').onclick=$('jpeg').onclick=event=>{
      const subject=main.rows.find(r=>r.hero).text.trim().replace(/[<>:"/\\|?*\x00-\x1f]/g,'');
      save(proof,ImperialPrint.title(tool)+'-'+Array.from(subject).slice(0,18).join('')+(chosen.length?'-合卷':''),event.currentTarget.id==='jpeg'?'jpg':'png');
    };
    dialog.onclose=()=>{clearTimeout(timer);proof.width=proof.height=1};
    controls();redraw();dialog.showModal();
    scroll.parentElement.scrollTop=$('printFields').parentElement.parentElement.scrollTop=0;
  };
})();
