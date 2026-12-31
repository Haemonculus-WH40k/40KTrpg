// Metalwork only. The caller lays the wax and its impression over the open bezel.
function drawPurityMount(ctx, kind, wax) {
  'use strict'
  const c = ctx, pi = Math.PI
  const [dark,mid,light,shine] = wax
  const cut = '#181318', recess = '#261c1c', brass = '#b98036', gleam = '#ffe8a5'
  const gilt = ['#643417','#d69643','#fff0ae','#bc792c','#824119','#f2c473','#643016']
  const silver = ['#273342','#798993','#f5faff','#aab6c3','#4b5767','#abb9bd','#303947']
  const bronze = ['#331823','#96442d','#f8ad65','#99472e','#57222b','#e28e52','#3c1b20']
  const iron = ['#080e16','#202a36','#4c5966','#1d2735','#10161f','#384351','#080e15']
  const metal = kind === 'thorns' ? bronze : kind === 'swords' ? silver : gilt
  const ramp = (x,y,u,v,tones) => {
    const g = c.createLinearGradient(x,y,u,v)
    tones.forEach((color,i)=>g.addColorStop(i/(tones.length-1),color))
    return g
  }
  const path = (d,fill,stroke=cut,w=1.5) => {
    const p = typeof d === 'string' ? new Path2D(d) : d
    if(fill){c.fillStyle=fill;c.fill(p,'evenodd')}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
  }
  const line = (d,stroke,w=1) => path(d,null,stroke,w)
  const disk = (x,y,r,fill,stroke=cut,w=1.2) => {
    const p=new Path2D()
    p.arc(x,y,r,0,2*pi)
    path(p,fill,stroke,w)
  }
  function place(x,y,angle,sx,sy,fn){
    c.save()
    c.translate(x,y)
    c.rotate(angle)
    c.scale(sx,sy)
    fn()
    c.restore()
  }
  function pair(fn){
    for(const side of [-1,1])place(0,0,0,side,1,fn)
  }
  function radial(n,fn,phase=0){
    for(let i=0;i<n;i++)place(0,0,phase+i*2*pi/n,1,1,()=>fn(i))
  }
  function stud(x,y,r){
    disk(x,y,r,ramp(x-r,y-r,x+r,y+r,['#ffefbf','#ce9448','#512718']),cut,1.1)
    disk(x-r*.27,y-r*.36,r*.34,'#fff8c8',null)
  }
  function jewel(x,y,r){
    disk(x,y,r+2,ramp(x-r,y-r,x+r,y+r,gilt),cut,1.4)
    const g=c.createRadialGradient(x-r*.22,y-r*.32,0,x,y,r)
    const tones=[shine,light,mid,dark]
    tones.forEach((tone,i)=>g.addColorStop([0,.23,.58,1][i],tone))
    disk(x,y,r,g,cut,1.1)
    disk(x-r*.31,y-r*.38,r*.16,'#fff8dd',null)
    line('M'+(x+r*.32)+' '+(y+r*.72)+'q'+(r*.42)+' '+(-r*.2)+' '+(r*.42)+' '+(-r*.57),light,.9)
  }
  function bezel(){
    const band=ramp(-88,-92,100,94,metal)
    const glint=kind==='swords'?'#f0faff':gleam
    // Each annulus is a stroke. The plate never paints over the centre.
    disk(0,0,103,null,cut,19)
    disk(0,0,103,null,band,15.5)
    disk(0,0,110,null,glint,1.2)
    disk(0,0,107.7,null,recess,1.3)
    disk(0,0,101.2,null,recess,2.4)
    disk(0,0,99,null,glint,1.5)
    if(kind==='chapel'){
      radial(80,()=>path('M-2 -103L0 -107 2 -103Z',cut,null))
    }else{
      radial(96,i=>{
        line(i%2?'M-1 -103L1 -106':'M0 -102V-107',recess,1.2)
        line('M1 -103L2 -105',glint,.8)
      })
    }
    radial(12,i=>{
      if(i%3===0){
        path('M-13 -103L0 -118 13 -103 0 -97Z',band,cut,1.4)
        jewel(0,-108,4.9)
      }else stud(0,-105,3.8)
    })
  }

  // Swept primaries are made from two folded vanes. All shafts lead back
  // to the same shoulder, including the shorter secondaries underneath it.
  function wings(){
    const gold = ramp(90,-100,150,51,gilt)
    function feather(x,y,u,v,w,lightSide){
      const dx=u-x,dy=v-y,len=Math.hypot(dx,dy)
      place(x,y,Math.atan2(dy,dx),len/100,w/20,()=>{
        const p='M-4 0Q12 -18 54 -13Q78 -11 100 -13Q72 9 36 11Q4 14 -4 0Z'
        // The shoulder overlaps this root, leaving the barbs clear at the tip.
        path(p,ramp(0,-15,0,13,iron),'#080b12',2.6)
        path('M0 0Q42 -4 100 -13Q76 7 36 11Q9 13 0 0Z',ramp(0,-7,1,16,
          ['#050c16','#111c2a','#24313e','#101722']),null)
        line('M3 -6Q20 -15 54 -12Q82 -10 100 -13',lightSide?'#e7ce86':'#a5b3bc',1.55)
        line('M4 1Q42 -3 96 -12','#8595a1',1.75)
        line('M11 3Q45 0 85 -9','#070b13',1)
        c.save();c.clip(new Path2D(p))
        for(let i=0;i<8;i++){
          const a=22+i*7.8,b=1-a*.074-a*a*.00065
          line('M'+a+' '+b+'l'+(8-i*.39)+' '+(-10+i*.77),'#b7cad25e',1.1)
          line('M'+(a+1)+' '+(b+1)+'l'+(8-i*.47)+' '+(8-i*.51),'#90a0ad69',1)
        }
        c.restore()
        line('M37 10Q71 8 99 -13','#c29757',1.35)
      })
    }
    pair(()=>{
      // A deep fan of separate, overlapping flight feathers.
      const primaries=[
        [76,30,111,101,20],[76,24,137,90,22],[78,18,160,74,23],
        [80,10,180,55,25],[79,2,197,33,25],[80,-6,210,8,26],
        [80,-16,217,-19,27],[80,-25,222,-48,26],[76,-32,224,-77,27],
        [70,-36,221,-108,28],[68,-38,208,-126,28]
      ]
      primaries.forEach((p,i)=>feather(...p,i>=8))
      path('M66 -69Q102 -85 116 -70Q146 -75 189 -114Q181 -84 155 -65L170 -66Q154 -42 128 -34L143 -31Q135 -13 104 -6L75 10Z',
        ramp(89,-61,131,-22,iron),cut,2.2)
      for(let i=0;i<5;i++){
        feather(79,-19-i*7,131+i*9,18-i*21,17,i===4)
      }
      // Chased brass leading edge, with a hinged black-enamel pauldron.
      path('M58 -74Q102 -70 123 -81Q157 -87 205 -130Q178 -93 147 -80L153 -79Q123 -60 91 -54L70 -46Z',gold,cut,2.4)
      line('M79 -72Q139 -73 191 -117M112 -60Q139 -69 147 -77',gleam,1.7)
      path('M77 -65L108 -77 133 -59 128 -24 104 2 83 -9Z',gold,cut,2)
      path('M89 -62L108 -70 126 -56 121 -29 106 -10Z',ramp(84,-60,125,-20,iron),cut)
      line('M106 -66L122 -54 118 -30 108 -18','#b6c5ce',1.2)
      jewel(111,-48,7)
      stud(116,-30,2.6)
      path('M96 3Q124 16 137 41L125 37 127 51 113 43 111 54 94 23Z',gold,cut,2)
      line('M109 16Q122 24 132 37M108 26L123 45',gleam,1.25)
    })
    // The upper and lower flares remain visible above the wax rim.
    for(const angle of [0,pi])place(0,0,angle,1,1,()=>{
      pair(()=>{
        path('M0 -95L58 -88 40 -104 42 -115 20 -111 10 -130 -1 -115Z',gold,cut,1.6)
        line('M9 -116L21 -106 36 -110',gleam,1.25)
      })
      path('M0 -141L11 -117 0 -100 -11 -117Z',gold,cut,2)
      path('M0 -136V-111L-6 -118Z',gleam,null)
    })
  }

  // Twin traceried towers, flying buttresses and a vaulted crown.
  function chapel(){
    const fascia=ramp(0,-122,0,120,gilt)
    const windowGlass=ramp(-10,-49,13,47,[dark,mid,light,mid,dark])
    function finial(x,y,s){
      place(x,y,0,s,s,()=>{
        path('M0 -26L6 -10 4 -4 11 1 7 5 13 11H-13L-7 5 -11 1 -4 -4 -6 -10Z',ramp(-12,0,10,2,gilt),cut,2)
        line('M0 -22V-4M-6 0H6M-8 7H8',gleam,1.5)
      })
    }
    function lancet(x,y,s){
      place(x,y,0,s,s,()=>{
        const pier=ramp(-25,0,25,0,gilt)
        path('M-27 69V-43Q-14 -55 0 -90Q15 -55 27 -43V69Z',pier,cut,2)
        path('M-20 54V-37Q-20 -49 0 -72Q20 -49 20 -37V54Z',recess,gleam,1.1)
        path('M-15 49V-31Q-15 -46 0 -63Q15 -46 15 -31V49Z',windowGlass,'#080c14',2)
        // Diamond-leading, with a small trefoil in the pointed head.
        c.save()
        c.clip(new Path2D('M-15 49V-31Q-15 -46 0 -63Q15 -46 15 -31V49Z'))
        for(let j=-50;j<=64;j+=19){
          line('M-17 '+j+'l34 -34M17 '+j+'l-34 -34','#160e1aa3',1.7)
        }
        c.restore()
        line('M0 50V-12Q0 -21 15 -26M0 -12Q0 -21 -15 -26',cut,5)
        line('M0 50V-12Q0 -21 15 -26M0 -12Q0 -21 -15 -26',gleam,2.4)
        for(const [u,v] of [[-7,-30],[7,-30],[0,-42]])disk(u,v,6.4,dark,brass,1.8)
        jewel(0,-34,3.1)
        for(const y of [-51,54,63])place(0,y,0,1,1,()=>{
          path('M-30 -3H30L27 4H-27Z',fascia,cut,1.7)
          line('M-29 -2H29',gleam,1.4)
        })
        for(const x of [-23,23])line('M'+x+' -43V50',gleam,1.3)
        finial(0,-88,1)
        for(const x of [-23,23])finial(x,-59,.52)
        path('M-22 70L0 98 22 70Z',pier,cut,2)
        jewel(0,77,5)
      })
    }
    pair(()=>{
      path('M0 -129Q40 -129 94 -96L119 -110 150 -57 157 -16 188 21 176 78 113 78 78 109 49 117 0 123V95L72 41 74 -60 0 -92Z',
        fascia,cut,2.8)
      path('M6 -122Q73 -112 120 -53V56Q64 108 0 116V99L87 21 74 -61 0 -100Z',recess,gleam)
      for(let i=0;i<5;i++)place(0,0,.23+i*.135,1,1,()=>{
        path('M-5 -103Q-9 -112 0 -119Q9 -112 5 -103Z',mid,brass,1.3)
      })
      path('M144 -60Q154 -12 189 9V25Q163 15 138 -17Z',fascia,cut,2.3)
      line('M149 -42Q163 -5 185 9',gleam,1.4)
      line('M23 -121Q67 -113 97 -86M26 116Q61 108 99 82',gleam,1.5)
      for(const [x,y] of [[46,-112],[58,-107],[85,-94],[76,103],[85,98],[94,92]])stud(x,y,2.6)
      lancet(176,22,.63)
      lancet(124,-7,1.02)
      finial(70,-93,.84)
      path('M48 94L76 86 75 112 60 126 48 113Z',fascia,cut)
      jewel(61,109,5.2)
    })
    path('M-58 -103L0 -138 58 -103 0 -88Z',fascia,cut,2)
    path('M-39 -105L0 -130 39 -105 0 -100Z',dark,gleam,1.3)
    finial(0,-121,.86)
    place(0,123,pi,1,.74,()=>finial(0,0,1))
    jewel(0,123,7.5)
  }

  // Two swords continue across the empty centre. The guard and pommel
  // belong to the blade on the opposite side of the mount.
  function swords(){
    const edge=ramp(0,-132,0,130,gilt)
    pair(()=>{
      path('M0 -124Q52 -131 97 -87L132 -59 124 -19 148 0 124 19 132 59 97 87Q44 131 0 124V92L81 25 60 -64 0 -93Z',
        ramp(0,-119,19,119,iron),brass,2)
      line('M0 -120Q64 -122 96 -78L127 -54 118 -15 139 0 118 15 127 54 96 78Q57 123 0 120',gleam,1.6)
      for(let j=0;j<7;j++)place(0,0,(j-3)*.115,1,1,()=>{
        path('M102 -5L'+(j===3?161:134-Math.abs(3-j)*5)+' 0 102 5Z',j===3?edge:brass,cut,1.5)
      })
      jewel(126,0,6)
    })
    for(const side of [-1,1])place(0,0,0,side,1,()=>{
      place(0,0,-.564,1,1,()=>{
        // Forged central ridge, inlaid fuller, honed lower edge.
        path('M69 -20L137 -23 201 -18 252 0 201 18 137 23 69 20Z',
          ramp(0,-23,0,23,silver),cut,2.8)
        path('M73 -17L136 -20 200 -15 245 0H70Z',
          ramp(104,0,210,-32,['#263343','#96acbb','#e4eff1','#879bad','#ffffff']),null)
        path('M70 0H246L200 14 138 18 70 16Z',
          ramp(130,23,186,-18,['#263444','#567080','#253446','#859cac']),null)
        line('M84 -17L138 -20 200 -15 244 -1M86 1L239 0','#f3ffff',1.55)
        path('M96 0L134 -6 213 0 134 6Z',ramp(0,-6,0,6,gilt),cut,1)
        path('M113 0L135 -3 198 0 135 2Z',recess,null)
        for(let i=0;i<4;i++)line('M'+(145+i*9)+' -15l-4 5','#586e82',1.3)
        path('M-212 -11H-128V11H-212Z',ramp(0,-12,0,11,[cut,dark,light,mid,dark,cut]),cut,2)
        for(let i=0;i<7;i++)place(-199+i*8,0,0,1,1,()=>{
          path('M-8 -11H-3L7 11H2Z',ramp(0,-11,0,11,gilt),cut,1)
          line('M-5 -10L5 10',gleam,.8)
        })
        const guard=ramp(-163,0,-122,0,gilt)
        for(const sign of [-1,1])place(-140,0,0,1,sign,()=>{
          path('M-13 6Q-22 40 15 65L35 63 29 50Q9 55 9 30L15 10 9 3Z',
            ramp(-15,5,15,64,gilt),cut,2.2)
          path('M-8 8Q-11 49 21 57Q-4 43 5 11Z',recess,brass,1.4)
          line('M-13 9Q-17 44 16 62L29 61',gleam,1.4)
          stud(22,56,4)
        })
        path('M-159 -10L-143 -24 -117 -16 -106 0 -117 16 -143 24 -159 10Z',guard,cut,2.4)
        jewel(-137,0,11)
        for(const x of [-207,-157])path('M'+x+' -15h7v30h-7Z',ramp(0,-14,0,14,gilt),cut)
        path('M-205 -11L-223 -19 -239 0 -223 19 -205 11Z',ramp(0,-16,0,14,silver),cut,2)
        line('M-208 -9L-222 -16 -235 0','#f8fcff',1.5)
        jewel(-221,0,8)
      })
    })
  }

  function thorns(){
    const copper=ramp(-115,-119,132,98,bronze)
    // Three vines weave through one another. Each node uses the tangent
    // of its own ellipse, so even the longest barbs grow out of the stem.
    function briar(phase,lift){
      const points=Array.from({length:32},(_,i)=>{
        const a=(i+phase)*pi/16, r=lift+6*Math.sin(7*a+phase*8)
        return [(136+r)*Math.sin(a),-(112+r)*Math.cos(a)]
      })
      const curve=new Path2D()
      const last=points[31]
      curve.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2)
      for(const [i,[x,y]] of points.entries()){
        const [u,v]=points[(i+1)%points.length]
        curve.quadraticCurveTo(x,y,(x+u)/2,(y+v)/2)
      }
      line(curve,cut,10)
      line(curve,copper,7)
      c.save();c.translate(-1.2,-1.6);line(curve,'#f6b370',1.35);c.restore()
      for(let i=0;i<32;i++){
        const [x,y]=points[i],a=Math.atan2(x,-y)
        const height=Math.min(144-Math.abs(y),20+31*Math.sin(a)**2+6*Math.cos(i*4))
        place(x,y,a,i%2?-1:1,height/36,()=>{
          path('M-8 1Q5 -5 8 -36Q-5 -18 -17 -5L-11 -4 -9 3Z',ramp(-12,-3,7,-5,bronze),cut,1.5)
          line('M-12 -6Q2 -17 6 -30','#ffbf78',1.4)
          line('M-9 -4L-3 -9M-7 -9L0 -14','#64242a',1.1)
        })
      }
    }
    briar(.37,-5)
    briar(.94,4)
    briar(-.26,-10)
    function rose(x,y,s){
      place(x,y,0,s,s,()=>{
        radial(7,()=>{
          path('M-6 -8Q-19 -14 -14 -28Q-8 -32 0 -29Q12 -34 16 -22Q13 -10 4 -6Z',
            ramp(-15,-13,12,-27,[dark,mid,light,mid,dark]),cut,2.1)
          line('M-12 -23Q-10 -28 0 -25Q6 -30 12 -23',shine,1.4)
        })
        radial(5,()=>{
          path('M-8 1C-22 -16 -1 -23 13 -13Q3 -13 6 -1Z',ramp(-7,-15,6,-3,[light,mid,dark]),cut,1.55)
          line('M-12 -9Q-10 -17 5 -15',shine,1.1)
        },.43)
        stud(0,0,6)
      })
    }
    pair(()=>{
      for(const sign of [-1,1])place(130,0,0,1,sign,()=>{
        const leaf='M9 8Q35 -27 81 -55L72 -30 57 -28 63 -22 41 -12 46 -9Q22 4 9 8Z'
        path(leaf,
          ramp(16,0,61,-55,['#0c181b','#38463a','#847943','#293125','#6c6637']),cut,2)
        c.save();c.clip(new Path2D(leaf))
        line('M8 4Q46 -22 78 -51M26 -9L36 -11M41 -20L52 -20M53 -31L53 -39M62 -38L70 -36',gleam,1.4)
        c.restore()
        path('M-6 -11Q24 -41 29 -95L37 -79 33 -67 42 -74 38 -49 47 -53Q31 -20 0 -1Z',
          ramp(-7,0,52,-60,bronze),cut,2)
        line('M1 -12Q31 -46 30 -87',gleam,1.3)
      })
      rose(139,1,1.04);rose(98,-83,.56);rose(89,90,.58)
    })
  }

  const designs={wings,chapel,swords,thorns}
  if(!Object.hasOwn(designs,kind))return
  c.save()
  c.lineJoin='round'
  c.lineCap='round'
  designs[kind]()
  bezel()
  c.restore()
}
