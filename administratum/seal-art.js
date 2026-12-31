// All variants share a 480-unit transparent canvas, with a clear writing area
// between x=145 and x=335. The mounts and foil are redrawn at export resolution.
function purityArtwork(c,kind,wax,stock,palette) {
  'use strict';
  const [dark,mid,light,shine]=wax;
  const steel=['gear','swords','wings','requiem'].includes(kind);
  const metal=steel?['#171b26','#535968','#a1aebb','#faf8e3']:['#361b11','#895119','#dd9f3f','#fff0b4'];
  const [deep,bronze,bright,glint]=metal;
  const TAU=2*Math.PI;
  c.lineJoin='round';c.lineCap='round';
  const paint=(p,fill,edge,w=1)=>{
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
  };
  const path=(d,fill,edge,w)=>paint(new Path2D(d),fill,edge,w);
  const line=(x,y,u,v,tone,w=1)=>{
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=tone;c.stroke();
  };
  const ring=(x,y,r,fill,edge,w=1)=>{
    const p=new Path2D();p.arc(x,y,r,0,TAU);paint(p,fill,edge,w);
  };
  const place=(x,y,a,draw,s=1)=>{
    c.save();c.translate(x,y);c.rotate(a);c.scale(s,s);draw();c.restore();
  };
  const pair=draw=>{for(const d of [-1,1]){c.save();c.scale(d,1);draw();c.restore()}};
  const mirror=draw=>place(240,0,0,()=>pair(draw));
  const gradient=(x,y,u,v,...colors)=>{
    const g=c.createLinearGradient(x,y,u,v);
    colors.forEach((t,i)=>g.addColorStop(i/(colors.length-1),t));
    return g;
  };
  const gilt=(x,y,u,v)=>gradient(x,y,u,v,deep,bright,glint,bronze,bright,deep);
  const shadow=(depth=6)=>{
    c.shadowColor=depth?'#1a0c04a0':'transparent';c.shadowOffsetY=depth;c.shadowBlur=depth*1.65;
  };
  const stud=(x,y,r=5)=>{
    ring(x,y,r,gradient(x-r,y-r,x+r,y+r,glint,bright,bronze,deep),deep,1.1);
    line(x-r*.46,y-r*.38,x-r*.14,y-r*.58,glint,1.3);
  };
  const gem=(x,y,r)=>{
    place(x,y,0,()=>{
      path('M0 -1L.72 0 0 1 -.72 0Z',gradient(-.6,-1,.4,1,shine,light,mid,dark),deep,.18);
      path('M-.55 0L0 -.78 0 .16Z',shine);
    },r);
  };
  const star=(x,y,r,col)=>place(x,y,0,()=>{
    path('M0 -1L.2 -.2 1 0 .2 .2 0 1 -.2 .2 -1 0 -.2 -.2Z',col);
  },r);
  const tick=(n,fn)=>{for(let i=0;i<n;i++)place(0,0,TAU*i/n,()=>fn(i))};
  const block=(x,y,w,h,fill)=>{c.fillStyle=fill;c.fillRect(x,y,w,h)};

  // The longest part of every cut is below the last possible line of text.
  function tail(h,w,cut,material,back=false){
    const half=w/2,tip=h-58;
    const p=new Path2D();
    const wave=y=>cut==='torn'?Math.sin(y*.08)*2+Math.sin(y*.35)*1.6:cut==='swallow'?1.6*Math.sin(.064*y):0;
    p.moveTo(-half,0);p.lineTo(half,0);
    for(let y=9;y<h-70;y+=9)p.lineTo(half+wave(y),y);
    if(cut==='point'){
      p.lineTo(half,tip);p.lineTo(0,h);p.lineTo(-half,tip);
    }else if(cut==='torn'){
      for(let i=0;i<=48;i++)p.lineTo(half-i*w/48,h-22-21*Math.sin(i*.06)+Math.sin(2*i)*9+Math.sin(i*.47)*6);
    }else if(cut==='ticket'){
      p.lineTo(half,h-15);p.lineTo(half-15,h);p.lineTo(16,h);
      p.arc(0,h,16,0,Math.PI,true);p.lineTo(-half+15,h);p.lineTo(-half,h-15);
    }else if(cut==='shield'){
      p.quadraticCurveTo(half,h-8,0,h);p.quadraticCurveTo(-half,h-8,-half,h-70);
    }else if(cut==='square'){
      p.lineTo(half,h);p.lineTo(-half,h);
    }else{
      p.lineTo(half,h);p.lineTo(0,tip+5);p.lineTo(-half,h-3);
    }
    for(let y=h-70;y>0;y-=9)p.lineTo(-half+wave(y+32),y);
    p.closePath();
    c.save();shadow(6);paint(p,'#74451f','#351e10',1.7);shadow(0);c.clip(p);
    c.translate(-half,0);
    if(back){
      block(0,0,w,h,gradient(0,0,w,0,deep,mid,light,mid,dark));
      block(0,0,w,h,gradient(0,0,0,h,'#130500a8','#0000','#00000049','#fff5bf18','#0a080866'));
      for(const x of [5,8,w-5,w-8])line(x,0,x,h,glint,1);
      for(let y=105;y<h-44;y+=41)star(w/2,y,Math.min(w/5,8),glint);
    }else{
      paintDispatchPaper(c,material,w,h);
      block(0,0,w,h,gradient(0,0,w,0,'#200b0090','#66280012','#ffde930e','#74461905','#2910088f'));
    }
    c.restore();
  }

  function roll(y,r){
    place(240,y,0,()=>{
      const bar=gilt(0,-r,0,r);
      block(-160,-r,320,r*2,bar);
      pair(()=>{
        path('M143 -10H162L182 0L162 10H143Z',bar,deep,1.4);
        block(134,-r-4,12,r*2+8,gilt(134,0,146,0));
        stud(157,0,5);
      });
    });
  }

  function chain(x,start,drop){
    const count=Math.max(3,Math.floor(drop/13));
    for(let i=0;i<count;i++){
      place(x+Math.sin(i*Math.PI/count)*7,start+i*13,0,()=>{
        c.scale(i%2?1:.67,1);
        const p=new Path2D();p.ellipse(0,0,5.7,9,0,0,TAU);
        paint(p,null,deep,4.6);paint(p,null,gilt(-7,-8,7,8),2.9);
      });
    }
    place(x,start+count*13+14,0,()=>{
      path('M0 -22L6 -9 14 0 6 10 0 28 -7 10 -14 0 -6 -9Z',gilt(-15,-8,14,16),deep,2);
      gem(0,0,9);
    });
  }
  function strips(height){
    const y0=168, h=height-y0-28;
    const cut={classic:'swallow',sun:'point',shrine:'shield',gear:'ticket',wings:'point',chapel:'point',
      swords:'torn',thorns:'shield',compass:'swallow',requiem:'square',standard:'swallow',scroll:'square'}[kind];
    const center=draw=>place(240,y0,0,draw);
    if(kind==='classic'){
      place(233,y0,Math.min(.16,122/h),()=>tail(h-26,154,'swallow',stock));
    }else if(['sun','wings','thorns','swords','standard'].includes(kind)){
      mirror(()=>{
        const long=kind==='standard'||kind==='wings';
        const len=h*(long ? .93 : .7);
        place(94,y0,-Math.atan(81/len),()=>tail(len,long?61:49,kind==='swords'?'torn':'swallow',stock,true));
      });
    }else if(kind==='compass'){
      mirror(()=>place(78,y0,-Math.atan(95/(h*.72)),()=>tail(h*.72,71,'point',stock,true)));
    }else if(kind==='requiem'){
      mirror(()=>place(110,y0,-.025,()=>tail(h-40,49,'point',stock,true)));
    }
    const width=kind==='standard'?282:kind==='scroll'?267:kind==='gear'?260:238;
    const half=width/2;
    center(()=>tail(h,width,cut,stock));
    mirror(()=>{
      const end=height-(cut==='square'?31:cut==='ticket'?57:cut==='shield'?91:102);
      const x=half-11;
      line(x,y0,x,end,palette.red,2);
      line(x-5,y0,x-5,end,palette.gold,1.2);
      if(kind==='gear'){
        for(let y=247;y<end-25;y+=26){
          block(x-8,y,8,12,palette.ink);block(x-10,y+3,12,5,palette.gold);
        }
      }else if(['sun','chapel','compass','shrine','standard'].includes(kind)){
        for(let y=274;y<end-20;y+=66){
          star(x-2,y,5,palette.red);
          line(x-2,y+10,x-2,y+36,palette.gold,1.3);
        }
      }else if(kind==='thorns'){
        for(let y=264;y<end-49;y+=44){
          path('M110 '+y+'q-16 10 0 22t0 22',null,palette.red,1.5);
          path('M104 '+(y+10)+'l-7 -8 6 14Z',palette.red);
        }
      }
      if(cut==='point')line(x,end,0,height-45,palette.gold,2);
      if(cut==='shield')path('M'+x+' '+end+'Q'+(x-8)+' '+(height-67)+' 0 '+(height-41),null,palette.red,1.8);
    });
    if(kind==='shrine')mirror(()=>chain(153,193,Math.min(h*.75,434)));
    if(kind==='chapel')mirror(()=>{
      line(133,175,133,366,deep,5);
      line(133,175,133,366,bright,2);
      gem(133,375,14);
    });
    if(kind==='gear'){
      block(126,height-74,228,18,bronze);
      for(let i=0;i<12;i++)path('M'+(126+i*19)+' '+(height-56)+'l8 -18h11l-8 18Z',deep);
    }
    if(kind==='standard'){
      roll(226,7);
      block(106,211,268,29,gradient(0,208,0,242,dark,light,mid,dark));
      for(let i=0;i<9;i++)stud(118+i*30.5,225,4);
    }
    if(kind==='scroll'){
      roll(220,13);roll(height-39,13);
      for(const y of [239,height-78]){
        block(111,y,258,22,gradient(0,y,0,y+22,deep,bronze,bright,glint,bronze,deep));
      }
    }
    if(kind==='requiem'){
      block(128,height-94,224,54,deep);
      for(let i=0;i<25;i++){
        const x=132+i*9;
        line(x,height-89,x,height-22-(i%3)*3,gilt(x,height-90,x,height-19),4);
      }
      block(126,height-97,228,11,gilt(0,height-97,0,height-85));
    }
  }
  // Mounts are cast separately from the wax. All centre dies fit the same socket.
  function mount(){
    const rim=gilt(-132,-123,93,134);
    if(['wings','chapel','swords','thorns'].includes(kind)){
      drawPurityMount(c,kind,wax);return;
    }
    if(kind==='sun'){
      tick(32,i=>{
        const y=i%2?123:(i%4?139:149);
        path('M-12 -91L0 -'+y+'L12 -91Z',gradient(-10,-101,5,-144,deep,bright,glint),deep,1.8);
        path('M0 -'+y+'L11 -93L0 -99Z',bronze);
      });
      ring(0,0,113,rim,deep,3);ring(0,0,107,dark,glint,1.5);
      tick(24,()=>stud(0,102,4.2));
    }else if(kind==='shrine'){
      path('M0 -147L112 -99 146 -20 136 102 0 141 -136 102 -146 -20 -112 -99Z',rim,deep,3);
      path('M0 -135L102 -91 133 -16 122 91 0 127 -122 91 -133 -16 -102 -91Z',dark,glint,2);
      pair(()=>{
        path('M9 -124L95 -83 124 -11 114 87 30 107 91 41 86 -54Z',gilt(89,-96,136,107),glint,1.4);
        for(let y=-38;y<=54;y+=23)stud(114,y,5);
        path('M78 -89Q140 -111 156 -10L155 45Q158 60 147 72Q131 65 136 50',null,deep,9);
        path('M78 -89Q140 -111 156 -10L155 45Q158 60 147 72Q131 65 136 50',null,bright,4);
        gem(101,-67,12);gem(103,73,12);
      });
      ring(0,0,107,rim,deep,3);ring(0,0,101,bronze,glint,1.4);
      gem(0,-119,13);gem(0,117,12);
    }else if(kind==='gear'){
      tick(16,()=>{
        path('M-19 -101L-14 -140H14L19 -101Z',gilt(-15,-136,19,-114),deep,3);
        line(-11,-136,12,-136,glint,2);
      });
      ring(0,0,119,rim,deep,4);ring(0,0,111,deep,glint,2);
      tick(16,i=>{
        if(i%2)path('M-11 -108H11V-99H-11Z',bronze,deep);
        else{stud(0,-103,6);line(-3,-100,3,-106,deep,2)}
      });
    }else if(kind==='compass'){
      ring(0,0,133,null,deep,11);ring(0,0,133,null,rim,7);
      tick(8,i=>{
        const r=i%2?141:152;
        path('M0 -'+r+'L30 -79H-30Z',rim,deep,2);
        path('M0 -'+r+'L28 -81H0Z',mid,deep,1);
        line(0,-r,0,-93,glint,2);
      });
      pair(()=>{
        path('M95 -6L211 0L95 9Z',gilt(95,-4,184,4),deep,2);
        gem(160,0,13);star(218,0,10,bright);
      });
      ring(0,0,114,deep,rim,5);
      tick(60,i=>line(0,-107,0,i%5?-101:-96,glint,i%5?1.7:3));
    }else if(kind==='requiem'){
      c.scale(.82,1);
      ring(0,0,139,deep,rim,4);
      ring(0,0,125,bronze,gilt(-40,-95,61,106),7);
      tick(52,()=>stud(0,132,5.9));
      c.scale(1/.82,1);
      pair(()=>{
        path('M5 130Q154 115 127 -59',null,deep,7);
        path('M5 130Q154 115 127 -59',null,bright,2.3);
        for(let i=0;i<10;i++)place(133*Math.sin(.35+i*.18),3+128*Math.cos(.35+i*.18),-.35-i*.18,()=>{
          path('M0 0Q-1 -23 27 -34Q23 -10 0 0M0 0Q19 19 52 7Q19 -8 0 0',deep,bronze,1.5);
          line(0,0,36,7,bright,1.4);line(0,0,19,-24,bright,1.4);
        });
      });
    }else if(kind==='standard'){
      path('M-126 -116L0 -134 126 -116V-10Q126 89 0 146Q-126 89 -126 -10Z',rim,deep,3);
      path('M-114 -104L0 -120 114 -104V-10Q114 80 0 129Q-114 80 -114 -10Z',gradient(-115,-35,75,55,mid,light,mid,dark),deep,2);
      pair(()=>{
        for(let i=0;i<4;i++)line(82,-80+i*17,112,-54+i*17,bright,5);
        stud(105,-97,6);stud(113,3,6);
        path('M33 102L170 -49 203 -38 175 -25 183 -1 122 11Z',gilt(140,-61,159,8),deep,2);
        path('M127 -13L172 -38L157 -13Z',mid);
      });
      star(0,108,12,glint);
    }else if(kind==='scroll'){
      ring(0,0,125,rim,deep,3);
      tick(24,()=>{
        ring(0,-121,14,gilt(-5,-139,6,-111),deep,1.5);
        stud(0,-127,5);
      });
      ring(0,0,116,bronze,glint,2);
    }
  }
  function impression(oldDie,die){
    place(240,158,0,()=>{
      mount();
      const radius={classic:135,sun:90,shrine:93,gear:90,wings:99,chapel:99,swords:99,thorns:99,
        compass:85,requiem:110,standard:94,scroll:106}[kind];
      c.scale(radius/135*(kind==='requiem' ? .81 : 1),radius/135);
      const waxRim=new Path2D();
      for(let i=0;i<=360;i++){
        const a=i*Math.PI/180;
        const r=135+(kind==='classic'?1:.59)*(6*Math.sin(5*a)+3*Math.cos(9*a)+2*Math.sin(17*a)+1.8*Math.cos(31*a));
        waxRim.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      waxRim.closePath();
      const shell=c.createRadialGradient(-24,-32,24,0,0,145);
      [mid,dark,mid,light,mid,dark].forEach((tone,i)=>shell.addColorStop([0,.6,.73,.83,.92,1][i],tone));
      shadow(kind==='classic'?6:3);paint(waxRim,shell,dark,1.7);shadow(0);
      const face=gradient(-57,-110,76,107,dark,mid,light);
      ring(0,0,115,face,dark,4);ring(0,0,111,null,shine,2);
      ring(0,0,96,null,dark,3);ring(0,0,93,null,light,1.8);
      if(['classic','gear','compass','standard'].includes(kind)){
        tick(60,j=>line(0,100,0,j%5===0?109:105,shine,j%5===0?2.8:1.6));
      }else{
        tick(32,j=>{if(j%4===0)star(0,103,6,shine);else ring(0,103,2.2,shine,dark,1)});
      }
      // Low-relief die over the concave surface. Bone wax needs a dark imprint.
      const dieColors=mid==='#debf93'
        ?{ink:'#543220',red:'#864622',gold:'#f5d098',cream:'#ead0a1'}
        :{ink:shine,red:light,gold:dark,cream:mid};
      c.scale(2.08,2.08);
      c.shadowColor=dark;c.shadowOffsetY=2;c.shadowBlur=2;
      if(oldDie)dispatchArms(c,oldDie,dieColors,true);
      else drawPurityDie(c,die,dieColors);
    });
  }
  return {strips,line,impression};
}
