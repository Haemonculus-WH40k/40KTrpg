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
  base:['#778e9a','#b5cdd1','#ccdfe1','#dfecef','#cddfe1','#b1cacf','#75929e'],shade:'#163c54'}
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

function paintDispatchPaper(c,key,W,H){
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
 c.fillStyle=edge;c.fillRect(0,0,W,H)
 // The mechanical stock uses a half-weight drafting grid with punched intersections.
 if(stock===dispatchStocks.grid){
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
