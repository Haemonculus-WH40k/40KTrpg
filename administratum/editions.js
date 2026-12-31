// The page design determines both text measures and ornament. All editions use
// the same public rows, and leave the last section free for seals and signatures.
const HandoutEditions=(()=>{
  'use strict';
  const styles={
    archive:{name:'内政部制式档案',short:'档案',start:330},
    chapel:{name:'圣堂彩绘敕令',short:'圣堂',start:472,stock:'blood'},
    watch:{name:'前线传令笺',short:'军令',start:256,stock:'ash'},
    gazette:{name:'双栏公报',short:'公报',start:334,stock:'vellum'},
    terminal:{name:'机魂终端',short:'终端',start:298,stock:'slate'},
    void:{name:'星图特许状',short:'星图',start:404,stock:'night'},
    ledger:{name:'稽核账簿',short:'账簿',start:312,stock:'ledger'},
    shrine:{name:'纪念碑铭',short:'碑铭',start:420,stock:'frost'}
  };

  function metrics(id,{heading,long,latin,classic},{chinese,serif,kai,mono}) {
    const type=(width,line,padding,font=classic)=>({width,line,padding,font});
    const script=(size,face)=>latin?'italic '+size+'px '+serif:size+'px '+face;
    switch(id){
      case 'chapel':return type(785,heading?67:54,heading?55:93,heading?'bold 46px '+chinese:script(35,kai));
      case 'watch':return type(842,heading?60:46,heading?30:76,heading?'bold 40px '+chinese:script(31,mono));
      case 'gazette':return heading?type(864,57,39):type(398,42,76,script(29,chinese));
      case 'terminal':return type(768,heading?56:46,77,script(heading?38:30,mono));
      case 'void':return heading?type(846,61,41):type(786,51,87,script(33,long?kai:chinese));
      case 'ledger':return type(626,heading?55:48,30,heading?'bold 37px '+chinese:script(30,chinese));
      case 'shrine':return type(738,heading?66:55,heading?56:99,heading?'bold 44px '+chinese:script(34,chinese));
      default:return type(long?844:707,heading?54:long?53:47,long?84:34);
    }
  }

  // Keep entries intact. The reading order is left column, then right column.
  // The subject line spans both columns, even with a very long custom title.
  function columns(blocks,y){
    const heading=blocks.find(b=>b.heading);
    if(heading){heading.y=y;y+=heading.height}
    const items=blocks.filter(b=>!b.heading);
    const total=items.reduce((h,b)=>h+b.height,0);
    let split=0,sum=0;
    for(const item of items){
      if(sum>0 && Math.abs(sum-total/2)<=Math.abs(sum+item.height-total/2))break;
      sum+=item.height;split++;
    }
    let left=y,right=y;
    items.forEach((item,i)=>{
      item.right=i>=split;
      item.y=item.right?right:left;
      if(item.right)right+=item.height;
      else left+=item.height;
    });
    return Math.max(left,right)+16;
  }

  function paint(ctx,page,p){
    const {rect,rule,put,colors,rand,index,count,chinese,serif,mono}=p;
    const {name,latin,tool,arms,serial,blocks,edition,height:H}=page;
    const {ink,red,gold,cream}=colors;
    const folio=String(index+1).padStart(2,'0')+' / '+String(count).padStart(2,'0');
    const base=H-222;
    const end=page.ribbon?.y??base;
    const caps='bold 20px '+serif;
    const key='bold 25px '+chinese;
    const code='bold 22px '+mono;
    const center=(s,y,f,col,max=850,space=1)=>put(s,540,y,f,col,max,'center',space);
    const line=(s,col=ink,w=2,fill)=>{
      const a=new Path2D(s);
      if(fill){ctx.fillStyle=fill;ctx.fill(a)}
      if(col){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke(a)}
    };
    const circle=(x,y,r,col=ink,w=2,fill)=>{
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);
      if(fill){ctx.fillStyle=fill;ctx.fill()}
      if(col){ctx.strokeStyle=col;ctx.lineWidth=w;ctx.stroke()}
    };
    const place=(x,y,z,fn,angle=0)=>{
      ctx.save();ctx.translate(x,y);ctx.rotate(angle);ctx.scale(z,z);fn();ctx.restore();
    };
    const mirror=fn=>{
      for(const side of [-1,1]){
        ctx.save();ctx.translate(540,0);ctx.scale(side,1);fn();ctx.restore();
      }
    };
    const emblem=(x,y,z)=>place(x,y,z,()=>dispatchArms(ctx,arms,colors,true));
    const plate=(x,y,z)=>place(x-180*z,y-105*z,z,()=>drawOfficePlate(ctx,tool,colors,rand));
    const words=(b,x,y,align='left',color=ink)=>{
      b.lines.forEach((s,i)=>put(s,x,y+i*b.line,b.font,b.latin?red:color,b.width,align));
    };
    const star=(x,y,size,col=gold)=>place(x,y,size,()=>{
      line('M0 -1L.17 -.17 1 0 .17 .17 0 1 -.17 .17 -1 0 -.17 -.17Z',null,0,col);
    });
    const strip=(x,y,width,col=ink)=>{
      for(let i=0;i<width-19;i+=23)line('M'+(x+i)+' '+y+'l10 -14h12l-10 14Z',null,0,col);
    };
    const ornateRule=y=>{
      mirror(()=>{
        rule(32,y,323,gold,1.5);rule(90,y+6,182,gold,1);
        for(const x of [30,355])star(x,y,7,red);
      });
      star(540,y,15);
    };

    if(edition==='chapel'){
      // Illuminated lancet, flanked by spires and a rose window.
      rect(41,40,998,H-80,gold,4);rect(51,50,978,H-100,red,1.6);
      mirror(()=>{
        line('M0 70Q287 141 367 313V404H402V187L433 81L465 187V430H490',gold,6);
        line('M0 82Q260 155 355 318V425H412V191L433 111L454 191V422',ink,2);
        line('M423 398V215Q423 194 433 179Q443 194 443 215V398Z',gold,2,red+'33');
        for(let i=0;i<3;i++){
          const x=170+i*72,y=112+i*5;
          circle(x,y,19,gold,1.8);star(x,y,14,red);
        }
        line('M463 453V'+(H-263),gold,4);
        for(let y=465;y<H-270;y+=59){
          line('M463 '+y+'q-22 20 0 38q22 -18 0 -38Z',gold,1.5);
          star(463,y+19,6,red);
        }
        rule(390,410,85,ink,4);rule(383,420,99,red,3);
      });
      place(540,192,1,()=>{
        for(let i=0;i<12;i++){
          ctx.rotate(Math.PI/6);
          line('M0 -95Q-32 -73 0 -37Q32 -73 0 -95Z',gold,2,red+'21');
          star(0,-75,8,red);
        }
        circle(0,0,96,gold,4);circle(0,0,101,ink,2);circle(0,0,55,red,3,cream);
      });
      emblem(540,192,1.16);
      center(name,338,'bold 62px '+chinese,ink,676,8);
      center(latin,398,caps,red,588,5);
      center(serial+'    ·    '+folio,437,code,gold,590);
      ornateRule(466);
      for(const b of blocks){
        if(!b.heading)center('✦   '+b.label+'   ✦',b.y+45,key,red,495,4);
        words(b,540,b.y+(b.heading?28:73)+b.line/2,'center',b.heading?red:ink);
        ornateRule(b.y+b.height);
      }
    }
    if(edition==='watch'){
      rect(48,47,984,H-94,ink,3);
      strip(66,83,951);strip(66,H-62,731);
      rect(68,103,658,107,ink);
      put(name,93,156,'bold 63px '+chinese,cream,608,'left',3);
      put(latin,76,233,code,red,558,'left',2);
      rect(745,103,257,107,ink,3);
      put('ORD.  /  '+folio,873,133,code,ink,235,'center');
      put(serial,873,178,code,red,229,'center');
      for(let x=624;x<1000;x+=12)rect(x,222,rand()>.6?8:3,22,ink);
      rule(70,256,940,ink,5);
      blocks.forEach((b,i)=>{
        if(!b.heading){
          rect(89,b.y+15,46,36,red);
          put(String(i+1).padStart(2,'0'),112,b.y+34,code,cream,40,'center');
          put(b.label,153,b.y+34,key,red,373,'left',1);
        }
        words(b,103,b.y+(b.heading?17:60)+b.line/2,'left',b.heading?red:ink);
        ctx.save();ctx.setLineDash([14,6]);line('M74 '+(b.y+b.height)+'h932',ink,b.heading?4:1.7);ctx.restore();
      });
      ctx.save();ctx.globalAlpha=.072;place(671,Math.max(368,end-216),6.4,()=>dispatchArms(ctx,arms,colors,true),-.24);ctx.restore();
    }
    if(edition==='gazette'){
      rule(76,58,928,ink,6);rule(76,69,928,ink,2);
      put('ACTA  IMPERIALIA',88,102,caps,ink,336,'left',4);
      put(serial+'     ◆     '+folio,992,102,code,ink,487,'right');
      rule(76,129,928,ink,2);
      emblem(167,222,1.68);emblem(913,222,1.68);
      center(name,199,'bold 74px '+chinese,ink,583,6);
      center(latin,276,caps,red,545,4);
      rule(76,310,928,ink,9);rule(76,325,928,ink,2);
      const top=334+(blocks.find(b=>b.heading)?.height||0);
      if(end>top+21)rect(539,top+18,2,end-top-33,ink);
      for(const b of blocks){
        if(b.heading){
          words(b,540,b.y+20+b.line/2,'center',red);
          rule(76,b.y+b.height,928,ink,4);
          continue;
        }
        const x=b.right?570:106;
        put(b.label,x,b.y+33,key,red,383,'left',3);
        rule(x,b.y+56,401,ink);
        words(b,x,b.y+67+b.line/2);
      }
      rule(76,end,928,ink,3);
    }
    if(edition==='terminal'){
      const d=H-132;
      line('M90 43H990L1038 91V'+d+'l-48 87H90l-48 -87V91Z',ink,3);
      line('M120 56H960L1025 121V'+d+'l-46 74H101l-46 -74V121Z',gold,1.5);
      rect(99,79,882,47,ink);
      put('+++  NOOSPHERE  /  '+folio,119,104,code,cream,460);
      for(let i=0;i<11;i++)rect(756+i*18,93,13,18,i<9?cream:gold);
      put(name,100,188,'bold 55px '+mono,ink,618);
      put(serial,103,245,code,red,460);
      for(let i=0;i<39;i++){
        const h=4+rand()**2*41;
        rect(753+i*6,202-h,3,h*2,ink);
      }
      rule(98,283,884,ink,3);
      let lineNo=1;
      for(const b of blocks){
        rect(97,b.y+6,886,42,ink+'19');
        put('> '+b.label,118,b.y+29,'bold 25px '+mono,red,495);
        put('['+String(b.lines.length).padStart(2,'0')+']',958,b.y+29,code,red,122,'right');
        const start=b.y+59+b.line/2;
        b.lines.forEach((s,i)=>put(String(lineNo++).padStart(3,'0'),115,start+i*b.line,'21px '+mono,gold,63));
        words(b,191,start);
      }
      for(let x=100;x<950;x+=32)rect(x,end-6,19,3,ink);
    }
    if(edition==='void'){
      rect(33,34,1014,H-68,gold,2);rect(46,47,988,H-94,ink,1.5);
      // The power issuing this writ is represented in the celestial sphere.
      for(let i=0;i<154;i++){
        const x=60+961*rand(),y=67+307*rand();
        if(y<207||Math.abs(x-540)>360)star(x,y,rand()**3*7+1,i%3?gold:ink);
      }
      mirror(()=>{
        line('M87 138Q302 214 407 107Q380 208 173 176T72 116',gold,1.6);
        line('M71 109Q291 31 345 152T469 321',gold,2.6);
        for(const [x,y,r] of [[223,95,13],[360,183,22],[296,169,7]]){
          circle(x,y,r,gold,1.8,cream);circle(x,y,3,red,2,red);
        }
        star(407,107,24,ink);
        line('M466 422v'+(base-454),gold,1.7);
        for(let y=465;y<base-85;y+=161)star(466,y,13,red);
      });
      place(540,147,1,()=>{
        circle(0,0,94,gold,1.3);circle(0,0,71,red,3,cream);
        for(let i=0;i<36;i++){ctx.rotate(Math.PI/18);rect(-1,75,2,i%3===0?17:7,gold)}
      });
      emblem(540,147,1.4);
      center(name,285,'bold 65px '+chinese,ink,801,7);
      center(latin,344,caps,red,712,5);
      center(serial+'   /   '+folio,379,code,ink,760);
      blocks.forEach((b,i)=>{
        if(b.heading){
          rect(93,b.y,894,b.height,red+'20');
          words(b,540,b.y+20+b.line/2,'center',red);
        }else{
          const x=120;
          star(x+10,b.y+40,11,red);
          put(b.label,x+40,b.y+41,key,red,420,'left',2);
          rule(x+65+Math.min(420,b.label.length*27),b.y+40,700-Math.min(420,b.label.length*27),gold,1);
          put((i+1).toString().padStart(2,'0'),941,b.y+41,code,gold,44,'right');
          words(b,156,b.y+68+b.line/2);
        }
      });
    }
    if(edition==='ledger'){
      rect(69,60,942,H-120,ink,2);
      rect(80,70,920,175,ink,2);
      rect(80,70,184,175,ink+'0d');
      rect(263,70,2,175,ink);rect(805,70,2,175,ink);
      plate(172,158,.50);
      center(name,137,'bold 58px '+chinese,ink,503,3);
      center(latin,204,caps,red,473,1);
      put('FOLIO',899,112,caps,ink,143,'center',3);
      put(folio,899,174,'bold 30px '+mono,red,145,'center');
      rect(80,255,920,57,ink);
      put('项次',119,284,key,cream,62,'center');
      put('登记栏目',238,284,key,cream,140,'center');
      put(serial,965,284,code,cream,592,'right',2);
      for(const x of [80,157,320,326,1000])rect(x,259,x===320?3:1.5,end-259,x===320||x===326?red:ink);
      blocks.forEach((b,i)=>{
        const middle=b.y+b.height/2;
        if(i%2===0)rect(81,b.y,918,b.height,ink+'08');
        put(String(i+1).padStart(2,'0'),119,middle,code,red,64,'center');
        put(b.label,240,middle,key,ink,145,'center');
        words(b,347,b.y+15+b.line/2,'left',b.heading?red:ink);
        rule(80,b.y+b.height,920,ink,b.heading?3:1.4);
      });
    }
    if(edition==='shrine'){
      // A tripartite lintel and descending border that frame the whole inscription.
      for(let i=0;i<3;i++){
        const k=i*13;
        line('M'+(52+k)+' '+(H-51-k)+'V156H'+(112+k)+'V'+(96+k)+'H'+(243+k)+'V'+(52+k)+'H'+(837-k)+'V'+(96+k)+'H'+(968-k)+'V156H'+(1028-k)+'V'+(H-51-k)+'Z',i===1?gold:ink,i===1?8:2);
      }
      mirror(()=>{
        for(let j=0;j<6;j++)rule(205+j*11,177+j*14,221-j*25,j%2?gold:ink,5);
        star(310,119,10,red);
      });
      plate(540,179,.94);
      center(name,315,'bold 58px '+chinese,ink,826,9);
      center(latin,374,caps,red,780,6);
      ornateRule(410);
      for(const b of blocks){
        if(!b.heading)center('❧   '+b.label+'   ❧',b.y+47,key,red,530,5);
        words(b,540,b.y+(b.heading?28:76)+b.line/2,'center',b.heading?red:ink);
        if(b.y+b.height!==end)rule(417,b.y+b.height,246,gold,1.5);
      }
      // Keep identification visible below the inscription, before any attached ribbon.
      center(serial+'   ·   '+folio,end-16,'18px '+mono,red,633);
    }
  }
  return {styles,metrics,columns,paint};
})();
