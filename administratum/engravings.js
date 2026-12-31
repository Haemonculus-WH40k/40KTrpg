// These little plates are drawn in a 360 × 210 box. All ink comes from the selected
// stock, so the same engraving can also be printed in gold on a black ground.
function drawOfficePlate(c, kind, colors, rand) {
  c.save();
  const {ink,red,gold,cream}=colors;
  c.lineJoin='round';c.lineCap='round';
  const path=(d,fill,stroke=ink,width=1.6)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  };
  const line=(x,y,a,b,color=ink,w=1.6)=>path('M'+x+' '+y+'L'+a+' '+b,null,color,w);
  const disk=(x,y,r,fill=null,color=ink,w=1.6)=>{
    c.beginPath();c.arc(x,y,r,0,2*Math.PI);
    if(fill){c.fillStyle=fill;c.fill()}
    if(color){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
  };
  const shift=(x,y,angle,fn)=>{c.save();c.translate(x,y);c.rotate(angle);fn();c.restore()};
  const pair=fn=>{for(const sign of [-1,1]){c.save();c.scale(sign,1);fn();c.restore()}};
  const rays=(r,n,color=gold)=>{
    for(let i=0;i<n;i++)shift(0,0,i*2*Math.PI/n,()=>line(0,r,0,r+(i%6?4:10),color,i%6?1.3:2.4));
  };
  const arms=(key,z=1)=>{c.save();c.scale(z,z);dispatchArms(c,key,colors,true);c.restore()};
  const cross=(x,y,r)=>{line(x-r,y,x+r,y,gold);line(x,y-r,x,y+r,gold)};
  const wreath=()=>pair(()=>{
    path('M-12 83Q116 61 96 -45',null,gold,2.8);
    for(let j=0;j<9;j++)shift(98*Math.sin(.25+j*.17),-11+92*Math.cos(.25+j*.17),-j*.19,()=>{
      path('M0 0Q3 -18 20 -23Q19 -10 0 0 M0 0Q9 14 33 6Q18 -2 0 0',ink,ink,1);
    });
  });
  c.translate(180,105);
  switch(kind) {
    case 'npc': {
      // Fingerprint whorls. A slight drift in the ridges and the delta identify the record.
      pair(()=>{
        path('M128 -41V-70H99 M128 41V70H99',null,ink,3);
        for(let i=-4;i<=4;i++)line(118,i*9,i%2?128:135,i*9,gold);
      });
      c.rotate(-.14);
      const a=rand()*3,b=rand()*3;
      for(let i=1;i<21;i++){
        c.beginPath();
        const begin=1.95+Math.sin(.3*i+b)*.12;
        for(let t=begin;t<begin+Math.PI*2;t+=.022){
          const r=i+(t-begin)/(2*Math.PI);
          const x=r*3.45*Math.cos(t)+Math.sin(3*t+a)*r*.14+Math.sin(t*4+.16*i)*1.1;
          const y=r*4.4*Math.sin(t)-6+3.3*Math.sin(2*t+b)+Math.sin(3*t+a)*r*.18;
          if(t>3&&t<3.15&&i%6===1 || y>54-Math.abs(x)*.26 && x<6 && i>9) c.moveTo(x,y);
          else c.lineTo(x,y);
        }
        c.strokeStyle=ink;c.lineWidth=i%7?2.15:1.45;c.stroke();
      }
      for(let i=0;i<9;i++){
        const x=-57+i*4,y=44+i*4;
        path('M'+x+' '+y+' q20 0 '+(60-i*5)+' '+(10-i*.7),null,ink,1.9);
      }
      c.rotate(.14);
      line(-107,22,107,22,red,1);line(38,-88,38,84,red,1);disk(38,22,12,null,red,2);
      break;
    }
    case 'hive': {
      disk(-35,-11,70,null,gold);disk(-35,-11,65,null,gold);
      for(let j=-6;j<=6;j++) {
        const len=Math.sqrt(4250-j*j*100);
        line(-35-len,-11+j*10,-35+len,-11+j*10,gold,1);
      }
      for(let layer=0;layer<3;layer++) {
        const y=46+layer*19;
        line(-155,y,155,y,ink,2);
        for(let i=-7;i<=7;i++){
          const x=i*20+layer*3;
          const top=y-22-rand()*35-(115-Math.abs(i)*15)*(1-layer*.43)*.68;
          const h=Math.floor(top);
          line(x,h-16,x,h,ink);line(x-5,h-6,x-5,h+14,red,2);
          shift(x,h,0,()=>{
            path('M-10 '+(y-h)+'V16H-7V7H-3L0 -2L3 7H7V16H10V'+(y-h)+'Z',layer===1?ink:cream,ink,2);
            for(let k=17;k<=y-h-4;k+=9)for(const a of [-5,0,5])line(a,k,a,k+4,layer===1?cream:ink,1.6);
          });
        }
      }
      path('M-164 91H164 M-94 96H127 M-124 96H-100',null,red,2);
      break;
    }
    case 'ship': {
      disk(27,-3,78,null,gold);disk(27,-3,83,null,gold);
      for(let i=0;i<22;i++)cross(rand()*310-155,rand()*150-75,1+rand()*3);
      c.rotate(-.12);
      path('M-165 6L-127 -12L-99 -12L-83 -28H-41V-39H-26L-23 -53L-19 -39H-10L-2 -79L6 -43H18V-28H53L65 -17H109L117 -8H148L141 0V27L149 33H88L79 44H4L-13 63L-39 53L-49 40H-111Z',ink,ink,2);
      path('M-162 6H128M-133 19H110 M-106 29H80 M-26 -28V0H-2V-60 M6 -18H121 M-72 -12H-41',null,cream,2.5);
      path('M-159 6L-96 -9V32Z M121 -3V29H137V-3Z',red,gold,2);
      for(let i=-82;i<77;i+=11) {
        disk(i,12,2.6,cream,null);line(i,24,i+5,24,cream,1.8);
        line(i,-2,i,-7,gold,3);
      }
      for(const i of [-63,-49,12,26,42])path('M'+i+' -15v-18l4 -11l4 11v18',ink,gold);
      for(let i=0;i<4;i++)line(148,i*7,160+rand()*15,i*7,red,2.6);
      break;
    }
    case 'astro':
      for(let i=-168;i<168;i+=4){
        const h=2+rand()**2*(18+57*(1-Math.abs(i)/168));
        line(i,-h,i,h,gold,2);
      }
      for(const r of [70,78,86])disk(0,0,r,r===70?cream:null,ink);
      rays(87,60,red);
      path('M-65 0Q0 -72 65 0Q0 72 -65 0Z',null,ink,3);
      disk(0,0,28,ink);disk(0,0,21,null,gold,2);
      path('M0 -54L6 -6 39 0 6 6 0 54 -6 6 -39 0 -6 -6Z',red,cream,2);
      break;
    case 'machine': {
      const wheel=(x,y,r,n,mark)=>shift(x,y,.13,()=>{
        disk(0,0,r,ink);
        for(let j=0;j<n;j++)shift(0,0,j*2*Math.PI/n,()=>{
          path('M-6 '+(r-2)+'l1 10h10l1 -10',ink,ink);
        });
        disk(0,0,r-6,cream);disk(0,0,r-13,null,ink,3);
        if(mark)arms('cog',1.07);
        else {disk(0,0,7,ink);rays(r-21,8,red)}
      });
      for(let j=-3;j<=3;j++)line(-147,27*j,147,27*j,gold,1);
      wheel(-43,0,73,26,true);wheel(76,-36,41,15,false);wheel(80,48,31,12,false);
      for(const [x,y] of [[-43,0],[76,-36],[80,48]]){
        line(x,-90,x,90,red,1);line(-145,y,145,y,red,1);
      }
      break;
    }
    case 'relic':
      for(let j=0;j<44;j++)shift(0,0,j*Math.PI/22,()=>line(0,58,0,j%2?82:95,gold));
      pair(()=>{
        path('M0 -87L59 -37V70H0 M69 -36V72H80V84H0 M56 58H0',cream,ink,3);
        path('M0 -72Q51 -37 46 -18V58 M0 -65Q44 -35 40 -18V57 M60 -25L69 -60L73 -25Z',null,red,2);
        for(let i=-2;i<=2;i++)disk(64,i*18+12,2,ink);
      });
      line(0,-100,0,-82,ink,4);line(-9,-94,9,-94,ink,4);
      shift(0,9,0,()=>arms('chalice',.92));break;
    case 'petition':
      path('M-144 61L-62 -53L80 -36L5 79Z',cream,ink,2.5);
      for(let j=0;j<8;j++)line(-62-j*7,-32+j*11,42-j*8-rand()*28,-19+j*11,ink,2);
      path('M-20 58Q18 0 55 -50Q91 -93 154 -95L136 -66L107 -53L130 -53L84 -12L57 -9L76 -4L50 11L9 19Z',ink,ink,2);
      path('M-27 69Q52 -37 140 -88',null,gold,3);
      for(let j=0;j<6;j++)line(33+13*j,-9-11*j,43+12*j,-34-10*j,cream,1.7);
      path('M75 81V48L87 37V25H126V37L138 48V81Z',ink);line(85,62,128,62,cream,2);break;
    case 'death':
      wreath();rays(86,48);
      path('M-49 11Q-68 -5 -57 -42Q-45 -79 0 -78Q56 -77 60 -30Q63 2 49 11L50 25L31 34L25 58Q0 68 -25 58L-31 34L-50 25Z',cream,ink,3.5);
      pair(()=>{
        path('M10 -11Q58 -34 39 3Q14 26 10 -11 M3 11L11 30L2 27Z',ink);
        for(let j=0;j<4;j++)line(3+j*6,42,4+j*6,57-j,ink,1.8);
        path('M1 50L28 47 M26 36L36 25 M44 -37L20 -51L32 -53L23 -65',null,ink,2);
      });break;
    default:
      wreath();rays(88,60);
      disk(0,0,69,null,gold,2);disk(0,0,65,null,ink,2);
      arms(kind==='casefile'?'ordo':'blade',1.42);
  }
  c.restore();
}
