// The four colours are also used for lettering, illuminated capitals and the arms.
const dispatchStocks={
 vellum:{ink:'#372015',red:'#76271a',gold:'#955c21',cream:'#f8de9f',
  base:['#a16a39','#d6a763','#ebc888','#f6da9f','#edc989','#d69f54','#985c2e'],shade:'#763805'},
 ivory:{ink:'#26232d',red:'#67304c',gold:'#a27a3e',cream:'#fff4d7',
  base:['#c2ae8e','#ede2c8','#f6eedb','#fffaf0','#f7efdc','#ecdec3','#baa687'],shade:'#94703a'},
 ash:{ink:'#291c13',red:'#6e2016',gold:'#895521',cream:'#f1ce91',
  base:['#4a2617','#a46b36','#d5ac71','#eacb95','#dcb37e','#a36731','#4d2e1d'],shade:'#4b210d'},
 night:{ink:'#fae8bf',red:'#eebc65',gold:'#b98a47',cream:'#1b1c22',
  base:['#0d0b10','#19151c','#24202a','#302933','#26202b','#1a171c','#100d12'],shade:'#010005'},
 grid:{ink:'#102e40',red:'#154965',gold:'#447083',cream:'#d8eef0',
  base:['#778e9a','#b5cdd1','#ccdfe1','#dfecef','#cddfe1','#b1cacf','#75929e'],shade:'#163c54'},
 ledger:{finish:'ledger',ink:'#192f29',red:'#752c24',gold:'#5d502b',cream:'#f8f2d8',
  base:['#8c7951','#c5bd91','#e1e2bd','#f3efd3','#e8e6c5','#cfc799','#9d895d'],shade:'#745422'},
 blood:{finish:'blood',ink:'#fff0d1',red:'#ffcf83',gold:'#d9a35e',cream:'#400b17',
  base:['#24060b','#460916','#681426','#791d2e','#641124','#410b17','#210409'],shade:'#1c0008'},
 slate:{finish:'slate',ink:'#cbffdf',red:'#89efad',gold:'#55c6a2',cream:'#03201b',
  base:['#010f10','#041c1c','#062f29','#0e3e32','#062f29','#031e1c','#010f10'],shade:'#000907'},
 frost:{finish:'frost',ink:'#18243d',red:'#2d4068',gold:'#465875',cream:'#f1f7fc',
  base:['#8591a6','#bdc8d7','#dce5ee','#f3f6fa','#dce3ed','#c1cbd8','#8795a8'],shade:'#445776'}
}
function dispatchStock(key){
 return Object.hasOwn(dispatchStocks,key)?dispatchStocks[key]:dispatchStocks.vellum
}
function dispatchPalette(key){
 const {ink,red,gold,cream}=dispatchStock(key)
 return {ink,red,gold,cream}
}

// A seamless, seeded tile avoids per-pixel processing of the full long document.
const dispatchGrains=new Map()
function dispatchGrain(stock){
 if(dispatchGrains.has(stock))return dispatchGrains.get(stock)
 const tile=document.createElement('canvas'),size=512
 tile.width=tile.height=size
 const ctx=tile.getContext('2d'),image=ctx.createImageData(size,size)
 const leather=stock===dispatchStocks.night,laid=stock===dispatchStocks.ivory
 const rough=stock===dispatchStocks.ash,clean=stock===dispatchStocks.grid
 let seed=3119
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 // The interpolation wraps on both axes so no seams appear on long pages.
 function noise(nx,ny){
  const v=Float32Array.from({length:nx*ny},()=>rand()*2-1)
  return (x,y)=>{
   const u=x*nx/size,t=y*ny/size,a=Math.floor(u),b=Math.floor(t)
   const right=(a+1)%nx,row=b*nx,below=((b+1)%ny)*nx
   const dx=u-a,dy=t-b
   return (v[row+a]*(1-dx)+v[row+right]*dx)*(1-dy)+(v[below+a]*(1-dx)+v[below+right]*dx)*dy
  }
 }
 if(stock.finish){
  dispatchSurfaceGrain(stock.finish,ctx,image,size,noise,rand)
  dispatchGrains.set(stock,tile)
  return tile
 }
 const cloud=noise(11,9),fibre=noise(52,41),grain=noise(120,96)
 for(let y=0,p=0;y<size;y++)for(let x=0;x<size;x++,p+=4){
  const high=grain(x,y)
  let k=cloud(x,y)*.68+fibre(x,y)*.42+high*.26+rand()*1.45-.725
  if(leather)k+=(high-grain((x+1)%size,(y+2)%size))*.85
  if(laid)k+=(y%4===0?-.48:y%4===1?.5:0)+(x%64===0?-.4:0)
  const pale=k>0
  image.data[p]=pale?255:leather?0:44
  image.data[p+1]=pale?clean?255:239:leather?0:30
  image.data[p+2]=pale?clean?255:207:leather?0:21
  image.data[p+3]=Math.abs(k)*(rough?34:clean?9:laid?14:leather?(pale?12:48):23)
 }
 ctx.putImageData(image,0,0)
 for(let i=0;i<(leather?1900:clean?120:790);i++){
  const x=rand()*size,y=rand()*size,len=leather?5:rand()*14+4,theta=rand()*Math.PI
  const dx=len*Math.cos(theta),dy=len*Math.sin(theta)*(laid ? .18 : 1)
  ctx.strokeStyle=rand()>.45?'#fff8da38':leather?'#08030775':'#6e42221f'
  ctx.lineWidth=rand()*.75+.3
  ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.45+1,y+dy*.55-1,x+dx,y+dy);ctx.stroke()
 }
 dispatchGrains.set(stock,tile)
 return tile
}

// All microscopic detail is drawn once per stock, in a periodic 512px square.
// Keep this independent of the drawing scale and of any surrounding seal clip.
function dispatchSurfaceGrain(kind,c,image,size,noise,rand){
 const leather=kind==='blood',ledger=kind==='ledger',glass=kind==='slate'
 const cloud=noise(7,9),grain=noise(83,92),fibre=noise(17,196),pixels=image.data
 const tau=Math.PI*2,raster=[-36,-8,9,2]
 // A slightly warped, wraparound field of pores. The narrow valleys and
 // raised lips between neighbouring cells give the hide its pebbled relief.
 const cols=52,rows=64
 const pores=leather?Float32Array.from({length:cols*rows*2},()=>rand()*.84+.08):null
 function crease(x,y){
  const u=cols*(1+x/size)+grain(x,y)*.22,v=rows*(1+y/size)+cloud(x,y)*.86
  const a=Math.floor(u),b=Math.floor(v)
  let near=9,next=9
  for(let j=b-1;j<=b+1;j++)for(let i=a-1;i<=a+1;i++){
   const n=2*((j%rows)*cols+i%cols)
   const dx=u-i-pores[n],dy=v-j-pores[n+1],d=dx*dx+dy*dy
   if(d<near){next=near;near=d}else if(d<next)next=d
  }
  const edge=Math.sqrt(next)-Math.sqrt(near)
  return edge<.105?edge*12-1.26:Math.max(0,1-Math.abs(edge-.155)*10)*.44
 }
 for(let y=0,p=0;y<size;y++)for(let x=0;x<size;x++,p+=4){
  const dust=rand()-.5
  let k
  if(ledger){
   // Cross-laid rag paper, with long pulp fibres and wider wire marks.
   k=cloud(x,y)*6+grain(x,y)*3+fibre(x,y)*6+dust*18+(x%32===0?-6:0)
  }else if(leather){
   k=crease(x,y)*23+cloud(x,y)*11+fibre(x,y)*5+dust*25
  }else if(glass){
   // The slight vertical aperture mask is quieter than the horizontal raster.
   k=raster[y%4]+(x%4===0?-6:0)+dust*9+cloud(x,y)*3
  }else{
   const thread=(x+y)%8
   k=(thread<2?6:thread===4?-4:0)+fibre(x,y)*4+dust*11
  }
  const lit=k>0
  pixels[p]=lit?(glass?73:255):(leather?23:glass?0:ledger?95:38)
  pixels[p+1]=lit?(leather?165:255):(glass?8:leather?0:ledger?81:64)
  pixels[p+2]=lit?(leather?117:glass?154:ledger?227:255):(leather?9:glass?9:ledger?43:108)
  pixels[p+3]=Math.abs(k)
 }
 c.putImageData(image,0,0)
 if(ledger){
  for(let i=0;i<670;i++){
   const x=rand()*size,y=rand()*size,len=rand()*19+3,slope=(rand()-.5)*5
   c.lineWidth=rand()*.8+.3;c.strokeStyle=i%3?'#816b4122':'#fffff06b'
   c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+len*.5,y+slope*.5+rand()*2,x+len,y+slope);c.stroke()
  }
 }else if(kind==='frost'){
  // Opposed banks of fine, phase-shifted curves form a guilloche. Drawing
  // beyond both ends of the tile keeps the joins at the repeat invisible.
  for(const sign of [-1,1]){
   c.beginPath()
   for(let line=-8;line<72;line++){
    for(let x=-2;x<=size+2;x+=2){
     const a=tau*x/size
     const y=line*8+sign*(18*Math.sin(4*a+line*tau/32)+5*Math.sin(8*a-line*tau/16))
     if(x===-2)c.moveTo(x,y);else c.lineTo(x,y)
    }
   }
   c.strokeStyle=sign<0?'#48659b22':'#597b9a1f';c.lineWidth=.85;c.stroke()
  }
 }
}

// Registration marks and edge treatments follow the physical page. The
// long axis can exceed 14,000 units, so avoid additional full-size buffers.
function dispatchSurface(c,kind,W,H){
 const size=Math.min(W,H),small=size<500
 if(kind==='ledger'){
  const margin=small?Math.min(11,W*.046):Math.min(76,W*.105),step=small?23:34
  const fold=c.createLinearGradient(0,0,margin,0)
  for(const [at,tint] of [[0,'#4e33112e'],[.36,'#71432234'],[.47,'#fffae447'],[1,'#fffae400']])fold.addColorStop(at,tint)
  c.fillStyle=fold;c.fillRect(0,0,margin,H)
  for(let i=0,y=step/2;y<H;y+=step,i++){
   c.fillStyle=i%5?'#44756632':'#335e5352'
   c.fillRect(0,y,W,i%5 ? .9 : 1.3)
  }
  if(!small){
   c.fillStyle='#45735b2f'
   for(const ratio of [.68,.79,.895])c.fillRect(W*ratio,0,1,H)
   c.fillRect(W*.68+3,0,.8,H)
  }
  c.fillStyle='#9c302a85';c.fillRect(margin,0,small?1:1.7,H)
  c.fillStyle='#a1403460';c.fillRect(margin+(small?3:5),0,1,H)
 }else if(kind==='blood'){
  // Bookbinder's blind tooling and the polished ridge just inside the seam.
  const d=Math.min(10,size*.032)
  if(d>=2){
   c.save()
   c.lineJoin='round'
   for(const [offset,colour,width] of [[-2,'#17010783',2.5],[1,'#ffbd8169',.8],[3,'#26000995',1.5]]){
    const b=d+offset
    c.strokeStyle=colour;c.lineWidth=width;c.strokeRect(b,b,W-b*2,H-b*2)
   }
   c.setLineDash([d*.64,d*.5]);c.lineWidth=1.4;c.strokeStyle='#e5a1618c'
   c.strokeRect(d,d,W-d*2,H-d*2);c.restore()
  }
  for(let i=0;i<H;i+=520){
   const x=W*(.48+.28*Math.sin(i*.003)),y=i+115,r=Math.min(W*.52,420)
   const polish=c.createRadialGradient(x,y,0,x,y,r)
   polish.addColorStop(0,'#ef905315');polish.addColorStop(1,'#ef905300')
   c.fillStyle=polish;c.fillRect(x-r,y-r,2*r,2*r)
  }
 }else if(kind==='slate'){
  // Diffuse reflection on the glass and the two banks of phosphor ticks.
  const shine=c.createLinearGradient(0,0,W*.32,W*.56)
  shine.addColorStop(0,'#a8ffde15');shine.addColorStop(.56,'#5afec109');shine.addColorStop(1,'#5afec100')
  c.fillStyle=shine;c.fillRect(0,0,W,Math.min(H,W))
  if(!small){
   for(let y=20,i=0;y<H-18;y+=11,i++){
    const n=i%8?i%4?3:6:10
    c.fillStyle=i%8?'#72eda85c':'#89fdb6a5'
    c.fillRect(4,y,n,1.25);c.fillRect(W-4-n,y,n,1.25)
   }
  }
 }else if(kind==='frost'){
  // Broad satin highlights cross the fine engraved threads on the bias.
  const span=Math.max(210,W*.88)
  for(let i=-1;i*span<H;i++){
   const y=i*span,tilt=W*.28
   const silk=c.createLinearGradient(0,y,-tilt,y+span)
   for(const [at,tint] of [[0,'#4b619400'],[.18,'#5770a61b'],[.37,'#ffffff77'],[.43,'#ffffff24'],[.72,'#5771a312'],[1,'#5771a300']])silk.addColorStop(at,tint)
   c.fillStyle=silk;c.fillRect(0,y,W,span+tilt+tilt*tilt/span)
  }
 }
}

function paintDispatchPaper(c,key,W,H){
 if(!(W>0&&H>0))return
 const stock=dispatchStock(key),ash=stock===dispatchStocks.ash,night=stock===dispatchStocks.night
 let seed=72893
 const rand=()=>((seed=seed*16807%2147483647)/2147483647)
 c.save()
 const base=c.createLinearGradient(0,0,W,0)
 ;[0,.038,.135,.56,.86,.965,1].forEach((p,i)=>base.addColorStop(p,stock.base[i]))
 c.fillStyle=base;c.fillRect(0,0,W,H)
 const edge=c.createLinearGradient(0,0,0,H)
 edge.addColorStop(0,stock.shade+'a0');edge.addColorStop(Math.min(.15,98/H),stock.shade+'00')
 edge.addColorStop(1-Math.min(.2,126/H),stock.shade+'00');edge.addColorStop(1,stock.shade+'a8')
 c.fillStyle=edge
 if(stock.finish&&H>300){
  // The gradient is fully transparent between these bands.
  c.fillRect(0,0,W,98);c.fillRect(0,H-126,W,126)
 }else c.fillRect(0,0,W,H)
 if(stock.finish){
  // A second sheet may sit immediately above or below this one on a shared canvas.
  const bounds=new Path2D();bounds.rect(0,0,W,H);c.clip(bounds)
  dispatchSurface(c,stock.finish,W,H)
 }else if(stock===dispatchStocks.grid){
  // The mechanical stock uses a half-weight drafting grid with punched intersections.
  for(const [step,colour,width] of [[20,'#355e741b',1],[100,'#23516a38',1.6]]){
   c.fillStyle=colour
   for(let x=50%step;x<W;x+=step)c.fillRect(x-width/2,0,width,H)
   for(let y=50%step;y<H;y+=step)c.fillRect(0,y-width/2,W,width)
  }
  c.fillStyle='#224a6348'
  for(let y=50;y<H;y+=100)for(let x=50;x<W;x+=100){
   c.fillRect(x-4,y-.6,8,1.2);c.fillRect(x-.6,y-4,1.2,8)
  }
 }else if(stock!==dispatchStocks.ivory){
  // Broad changes of tone do not repeat with the grain.
  for(let i=0;i<H/16;i++){
   const x=rand()*W,y=rand()*H,r=35+rand()*140
   const tone=rand()<.5?stock.shade:night?'#927650':'#fff5bb'
   const g=c.createRadialGradient(x,y,0,x,y,r)
   g.addColorStop(0,tone+(ash?'27':night?'12':'1a'));g.addColorStop(1,tone+'00')
   c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
  }
  // Foxing tends to cluster along exposed edges. Leave the writing area quiet.
  const spots=new Path2D()
  for(let i=0;i<H*(ash ? .86 : .34);i++){
   const x=rand()**2*W*.5,y=rand()*H
   const r=(.4+rand()**4*(ash?3:1.5))*(x<100?1.5:1)
   const px=rand()<.5?x:W-x
   spots.moveTo(px+r,y);spots.arc(px,y,r,0,Math.PI*2)
  }
  c.fillStyle=night?'#f4cb7855':ash?'#5e260b33':'#74360929';c.fill(spots)
 }
 if(ash){
  // Scalloped scorch fronts, each slightly more uneven toward the charred rim.
  for(const [x,y,angle,len] of [[0,0,0,W],[W,0,Math.PI/2,H],[W,H,Math.PI,W],[0,H,-Math.PI/2,H]]){
   c.save();c.translate(x,y);c.rotate(angle)
   const lobes=Array.from({length:Math.ceil(len/54)+1},()=>rand()**3*28)
   for(const [depth,tint] of [[1.8,'#7d351757'],[1.2,'#74311280'],[.81,'#462412bb'],[.49,'#1b110bf0']]){
    const path=new Path2D();path.moveTo(0,0)
    for(let u=0;u<len;u+=2){
     const j=Math.floor(u/54),s=u/54-j
     const rim=5+lobes[j]*(1-s)+lobes[j+1]*s+3*Math.sin(u*.17)+rand()*4
     path.lineTo(u,Math.max(1,rim*depth))
    }
    path.lineTo(len,0);path.closePath();c.fillStyle=tint;c.fill(path)
   }
   c.restore()
  }
 }
 c.fillStyle=c.createPattern(dispatchGrain(stock),'repeat')
 c.fillRect(0,0,W,H)
 c.restore()
}
