// Layout in print units first, then paint the whole packet at one bounded resolution.
const ImperialPrint=(()=>{
  'use strict';
  const forms={
    npc:['帝国户籍摘录','REGISTRUM CIVIUM','CIV','ivory','户籍核验处','blade'],
    hive:['巢都街区勘察录','DESCRIPTIO URBIS','URB','vellum','下辖区勘测署','star'],
    ship:['星舰船籍证书','TABULAE NAVIUM','NAV','night','星港船籍处','star'],
    relic:['遗物鉴定书','EXAMEN RELIQUIARUM','REL','ash','圣物鉴证处','chalice'],
    astro:['星语译电','ASTROPATHICA','AST','grid','星语唱诗班','star'],
    seal:['宣誓见证书','TESTIMONIUM IURIS IURANDI','VOT','ivory','随军告解室','blade'],
    machine:['机魂检修工单','OFFICIUM MECHANICUM','MEC','grid','铸造区祓修所','cog'],
    petition:['政务批复单','RESCRIPTUM','ADM','ivory','内政部收发室','blade'],
    casefile:['审判庭案卷','ACTA INQUISITIONIS','INQ','night','审判庭档案室','ordo'],
    death:['死亡证明书','TESTIMONIUM MORTIS','MOR','ivory','亡者登记处','chalice']
  };
  const W=1080, inner=904, pad=88;
  const chinese='"SimSun","Songti SC","Noto Serif CJK SC",serif';
  const serif='Georgia,"Times New Roman",serif';
  const kai='"KaiTi","STKaiti","FangSong",'+chinese;
  const mono='Consolas,"Courier New","SimHei",monospace';
  const fields={npc:{look:'辨识特征',voice:'问询笔录',request:'交涉记录'},hive:{control:'辖区势力',rival:'外围势力',rumour:'访谈记录'},
    machine:{name:'检修事由'},astro:{received:'译电正文'},death:{title:'核定结果'}};
  const title=key=>forms[key][0];
  const asObject=rows=>Object.fromEntries(rows.filter(r=>!r.secret).map(r=>[r.id,r.text]));
  function digest(text){
    let seed=179;
    for(const ch of text)seed=(seed*31+ch.codePointAt(0))%2147483647;
    return seed||1;
  }
  function wrap(ctx,font,text,width){
    ctx.font=font;
    const lines=dispatchLines(ctx,text,width);
    if(!lines)throw new Error('段落过长，请减少空行或缩短文字。');
    return lines;
  }

  function layout(ctx,doc,stock,mark,edition,die) {
    const {tool}=doc;
    const [name,latin,prefix,paper,sign,arms]=forms[tool];
    const rows=doc.rows.filter(r=>!r.secret && !r.skip && r.text.trim());
    const hero=rows.find(r=>r.hero);
    if(!hero)throw new Error('请填写文书主项。');
    const identity=rows.find(r=>r.id===({death:'number',petition:'receipt'})[tool]);
    const seed=digest(prefix+(identity?.text||hero.text));
    // Reuse the actual register number where one exists, including on later copies.
    const serial=identity?.text.match(/(?:MOR|ADM)-[0-9]+\/[0-9]+/)?.[0] ||
      prefix+' / '+String(seed%10000000).padStart(7,'0')+' · M41';
    const technical=tool==='machine'||tool==='astro';
    const sealPage=tool==='seal';
    const blocks=[];
    const design=HandoutEditions.styles[edition];
    let y=design.start;
    for(const row of rows){
      if(sealPage && window.ImperialTools.seal.decoration.includes(row.id))continue;
      const label=fields[tool]?.[row.id]||row.label;
      const heading=row.hero && !sealPage;
      const long=sealPage || ['voice','received','statement','rumour','prayer','legend','note'].includes(row.id);
      const latin=row.id==='latin';
      const classic=heading?'bold 39px '+chinese:latin?'italic 32px '+serif:
        long&&row.id!=='received'?'34px '+kai:'30px '+(technical?mono:chinese);
      const {font,width,line,padding}=HandoutEditions.metrics(edition,{heading,long,latin,classic}, {chinese,serif,kai,mono});
      const lines=wrap(ctx,font,row.text,width);
      const height=lines.length*line+padding;
      blocks.push({lines,font,line,width,heading,label,long,latin,y,height});
      y+=height;
    }
    if(edition==='gazette')y=HandoutEditions.columns(blocks,design.start);
    const seal=sealPage?asObject(rows):mark;
    let ribbon;
    if(seal?.oath){
      const canvas=document.createElement('canvas');
      window.ImperialTools.seal.draw(canvas,seal);
      const text=sealPage?[]:wrap(ctx,'29px '+kai,seal.oath,544);
      const gloss=sealPage||!seal.latin?[]:wrap(ctx,'italic 24px '+serif,seal.latin,544);
      const h=Math.max(560,176+text.length*44+gloss.length*32);
      ribbon={canvas,text,gloss,h,y};
      y+=h;
    }
    return {tool,name,latin,serial,sign,seed,arms:die||arms,technical,stock:stock||design.stock||paper,blocks,ribbon,edition,
      height:y+222};
  }

  function paint(ctx,page,index,count){
    const {name,latin,serial,sign,arms,seed,stock,tool,height:H,technical,blocks,ribbon}=page;
    let state=seed;
    const rand=()=>((state=state*16807%2147483647)/2147483647);
    const colors=dispatchPalette(stock);
    if(stock==='ivory')Object.assign(colors,{red:tool==='death'?'#443937':'#822d24',gold:'#93723f'});
    if(tool==='death' && stock==='ivory')colors.ink='#211f1c';
    const {ink,red,gold,cream}=colors;
    const rect=(x,y,w,h,color,weight=0)=>{
      if(weight){ctx.strokeStyle=color;ctx.lineWidth=weight;ctx.strokeRect(x,y,w,h)}
      else {ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
    };
    const put=(text,x,y,font,color,width,align='left',space=0)=>{
      ctx.save();ctx.font=font;ctx.textBaseline='middle';ctx.textAlign=align;ctx.fillStyle=color;
      if(space)ctx.letterSpacing=space+'px';
      ctx.fillText(text,x,y,width);ctx.restore();
    };
    const rule=(x,y,w,color=gold,thick=1.5)=>rect(x,y,w,thick,color);
    paintDispatchPaper(ctx,stock,W,H);
    if(page.edition!=='archive'){
      HandoutEditions.paint(ctx,page,{rect,put,rule,colors,rand,chinese,serif,kai,mono,index,count});
    }else{
    // Printed edges and registration crosses are independent of the user's text.
    rect(38,38,W-76,H-76,ink,tool==='death'?10:3);
    rect(48,48,W-96,H-96,gold,1.5);
    for(const x of [48,W-48])for(const y of [48,H-48]){
      ctx.save();ctx.translate(x,y);ctx.rotate(Math.PI/4);
      rect(-9,-9,18,18,red);rect(-4,-4,8,8,cream);ctx.restore();
    }
    if(technical){
      for(let y=100;y<H-80;y+=28)for(const x of [63,W-63]){
        rect(x-4,y,8,8,ink+'9a');
      }
    }
    put('ADEPTUS  ·  ADMINISTRATUM',pad,87,'bold 19px '+serif,ink,433,'left',3);
    put('FOL.  '+String(index+1).padStart(2,'0')+'   /   '+String(count).padStart(2,'0'),W-pad,87,'bold 22px '+mono,ink,246,'right');
    rule(pad,110,inner,ink,2.3);
    put(latin,pad,156,'bold 24px '+serif,red,504,'left',3);
    put(name,pad-3,222,'bold 67px '+chinese,ink,529,'left',6);
    put(serial,pad,287,'bold 23px '+mono,red,365,'left',1);
    for(let i=0;i<41;i++)rect(419+i*5,274,rand()>.56?4:1.8,25,ink);
    ctx.save();ctx.translate(640,117);ctx.scale(.96,.96);
    drawOfficePlate(ctx,tool,colors,rand);ctx.restore();
    rule(pad,321,inner,ink,4);rule(pad,329,inner,ink,1.5);

    for(const b of blocks){
      const {label,y,width,height,line,lines,font,long,heading}=b;
      if(long){
        rect(pad,y,inner,height,red+'0c');
        rect(pad,y+12,5,height-24,red);
        put(label,pad+29,y+38,'bold 24px '+chinese,red,300,'left',2);
        rule(pad+44+Math.min(300,label.length*26),y+38,inner-76-Math.min(300,label.length*26),gold,1);
      }else{
        if(heading)rect(pad,y,inner,height,gold+'16');
        put(label,pad+12,y+height/2,'bold 26px '+chinese,red,151,'left',1);
        rect(pad+170,y+15,1.5,height-30,gold);
      }
      const x=long?pad+29:pad+189;
      const first=y+(long?60:17)+line/2;
      lines.forEach((s,i)=>put(s,x,first+i*line,font,heading||b.latin?red:ink,width));
      rule(pad,y+height,inner,heading?ink:gold,heading?2.3:1);
    }
    }
    if(ribbon) {
      const {canvas,text,gloss,y,h}=ribbon;
      const z=Math.min(328/canvas.width,(h-28)/canvas.height);
      const dx=W-pad-163-canvas.width*z/2,dy=y+(h-canvas.height*z)/2;
      ctx.drawImage(canvas,dx,dy,canvas.width*z,canvas.height*z);
      if(tool==='seal'){
        put('誓　者',pad+20,y+123,'bold 29px '+chinese,red,152);
        put('见证人',pad+20,y+239,'bold 29px '+chinese,red,152);
        put('立誓地',pad+20,y+355,'bold 29px '+chinese,red,152);
        for(let i=0;i<3;i++)rule(pad+144,y+142+i*116,401,ink);
        put('CORAM  IMPERATORE',pad+18,y+467,'bold 26px '+serif,gold,518,'left',5);
      }else{
        const top=y+(h-100-text.length*44-gloss.length*32)/2;
        put('纯洁印记    /    SIGILLUM',pad+12,top+28,'bold 26px '+chinese,red,524,'left',2);
        text.forEach((s,i)=>put(s,pad+12,top+90+i*44,'29px '+kai,ink,544));
        gloss.forEach((s,i)=>put(s.trim(),pad+12,top+102+text.length*44+i*32,'italic 24px '+serif,red,544));
      }
    }
    rule(pad,H-222,inner,ink,2.4);rule(pad,H-215,inner,ink,1);
    put(sign,pad+7,H-153,'bold 33px '+chinese,ink,425,'left',4);
    put('EX  TABULARIO    ·    '+serial.split(/[ /-]/)[0],pad+7,H-100,'bold 18px '+serif,red,423,'left',3);
    // A dry docket stamp to the right of the issuing office.
    ctx.save();ctx.translate(639,H-132);ctx.rotate(-.082);
    rect(-107,-39,214,78,red,4);rect(-100,-32,200,64,red,1.5);
    put('副 本 核 发',0,0,'bold 32px '+kai,red,181,'center',3);ctx.restore();
    ctx.save();ctx.translate(893,H-134);ctx.rotate(.12);
    for(const r of [72,66,54]){
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.strokeStyle=red;ctx.lineWidth=r===72?4:1.8;ctx.stroke();
    }
    for(let i=0;i<44;i++){ctx.rotate(Math.PI/22);rect(-1,57,2,i%4?4:7,red)}
    ctx.scale(1.12,1.12);dispatchArms(ctx,arms,{ink:red,cream,gold:red,red:gold},true);ctx.restore();
  }
  function render(canvas,docs,stock,seal,edition='archive',die=''){
    const ctx=canvas.getContext('2d',{alpha:false});
    const pages=docs.map((doc,i)=>layout(ctx,doc,stock,i===0?seal:null,edition,die));
    const gap=22;
    const h=pages.reduce((n,p)=>n+p.height+gap,-gap);
    const z=Math.min(1.6,14200/h,Math.sqrt(13500000/(W*h)));
    if(z<.78) throw new Error('合卷太长，请删减正文或附件后再导出。');
    canvas.width=Math.floor(W*z);canvas.height=Math.floor(h*z);
    ctx.fillStyle='#221d18';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.scale(canvas.width/W,canvas.height/h);
    pages.forEach((page,i)=>{
      ctx.save();paint(ctx,page,i,pages.length);ctx.restore();
      ctx.translate(0,page.height+gap);
    });
  }
  function miniature(canvas,edition){
    const ctx=canvas.getContext('2d');
    const doc={tool:'casefile',rows:[
      {id:'title',label:'案卷编号',hero:true,text:'INQ · 117 / M41'},
      {id:'subject',label:'案由',text:'圣堂钟楼案'},
      {id:'statement',label:'口供',text:'十字巷那口钟，该是无声的。钟舌早在三年前就给人拆去了。'},
      {id:'grade',label:'密级',text:'限阅'}
    ]};
    const page=layout(ctx,doc,edition==='archive'?'ivory':'',null,edition);
    canvas.width=148;canvas.height=182;
    ctx.scale(canvas.width/W,canvas.height/page.height);
    paint(ctx,page,0,1);
  }
  return {render,title,miniature};
})();
