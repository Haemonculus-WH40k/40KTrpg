function dispatchLines(ctx,text,width){
 const lines=[],limit=256
 const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh',{granularity:'grapheme'}):null
 const widths=new Map()
 // Keep small words and paired punctuation together. Split oversized tokens at grapheme boundaries.
 for(const paragraph of text.replace(/\r\n?/g,'\n').replace(/\t/g,'　　').split('\n')){
  let s='',w=0
  const units=segmenter?segmenter.segment(paragraph):paragraph
  for(const part of units){
   const letter=part.segment??part
   if(!widths.has(letter))widths.set(letter,ctx.measureText(letter).width)
   const advance=widths.get(letter)
   if(s&&w+advance>width){
    let carry=''
    const word=s.match(/[a-zA-Z0-9_]+$/)?.[0]
    if(word&&word!==s&&/[a-zA-Z0-9_]/.test(letter))carry=word
    else if(/^[。、，：；？！）》」』”’…】]/.test(letter)||/[《（「『“‘【]$/.test(s)){
     carry=Array.from(s).at(-1)
    }
    lines.push((carry?s.slice(0,-carry.length):s).trimEnd())
    if(lines.length>=limit)return null
    s=carry;w=ctx.measureText(carry).width
   }
   s+=letter;w+=advance
  }
  lines.push(s.trimEnd())
  if(lines.length>limit)return null
 }
 return lines
}

// Keep the two columns in reading order. Prefer a paragraph break near the
// middle, without moving a single long opening paragraph into the right column.
function dispatchColumns(lines){
 if(lines.length<2)return [lines]
 const mid=Math.ceil(lines.length/2)
 let split=mid
 const range=Math.min(mid-1,Math.max(1,Math.floor(lines.length*.12)))
 for(let d=0;d<=range;d++){
  const gap=[mid+d,mid-d].find(i=>i>0&&i<lines.length-1&&!lines[i].trim())
  if(gap!==undefined){split=gap;break}
 }
 const a=lines.slice(0,split),b=lines.slice(split)
 while(a.length&&!a.at(-1).trim())a.pop()
 while(b.length&&!b[0].trim())b.shift()
 return a.length&&b.length?[a,b]:[lines]
}

function drawDispatch(canvas,text,design={}){
 const style={...dispatchDefaults(),...design}
 const c=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 const fonts={
  kai:'"KaiTi","Kaiti SC","STKaiti","FangSong","SimSun",serif',
  song:'"SimSun","Songti SC","Noto Serif CJK SC",Georgia,serif',
  fang:'"FangSong","STFangsong","Songti SC","SimSun",serif',
  mono:'Consolas,"Courier New","SimHei","PingFang SC",sans-serif'
 }
 const size={small:26,medium:30,large:35}[style.size]
 const script=size+'px '+fonts[style.face]
 const step=Math.round(size*{compact:1.45,normal:1.7,wide:2}[style.spacing])
 const subject=redact(style.subject).trim(),serial=redact(style.serial).trim()
 const sender=redact(style.sender).trim(),motto=redact(style.motto).trim()
 const layout=style.layout
 const classic=layout==='classic'
 const extras=(serial?32:0)+(subject?57:0)-(motto?0:33)
 // Page width, minimum height, left inset, column width, top rule, footer.
 const formats={
  classic:[900,1045,110,680,358+extras,221],
  registry:[900,1070,266,532,245+extras,200],
  signal:[1120,650,175,815,215+(subject?55:0),148],
  chapel:[900,1290,146,608,516+extras,245],
  folio:[1290,830,106,503,277+(subject?56:0),228],
  warrant:[900,1100,110,680,404+extras,228]
 }
 const [W,minHeight,inset,measure,head,foot]=formats[layout]||formats.classic
 c.font=script
 const lines=dispatchLines(c,text,measure)
 if(!lines)return false
 const columns=layout==='folio'?dispatchColumns(lines):[lines]
 const depth=Math.max(...columns.map(col=>col.length))*step
 const H=Math.max(minHeight,head+foot+(classic?101:76)+depth)
 const scale=Math.min(1.6,14600/H,Math.sqrt(14500000/(W*H)))
 canvas.width=Math.floor(W*scale);canvas.height=Math.floor(H*scale)
 c.scale(canvas.width/W,canvas.height/H)
 const palette=dispatchPalette(style.paper),{ink,red,gold,cream}=palette
 const fill=(path,color)=>{c.fillStyle=color;c.fill(new Path2D(path))}
 const pen=(path,color,width=1)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path))}
 const circle=(x,y,r,color,stroke='',weight=1)=>{
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  if(color){c.fillStyle=color;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=weight;c.stroke()}
 }
 const draw=(x,y,sx,sy,fn)=>{c.save();c.translate(x,y);c.scale(sx,sy);fn();c.restore()}
 const label=(t,x,y,font,color,tracking=0,maximum=W)=>{
  c.save();c.font=font;c.textAlign='center';c.fillStyle=color
  if('letterSpacing' in c)c.letterSpacing=tracking+'px'
  c.fillText(t,x,y,maximum);c.restore()
 }
 const mirrored=fn=>{for(const d of [-1,1])draw(0,0,d,1,fn)}
 let seed=937
 const random=()=>((seed=seed*16807%2147483647)/2147483647)
 function corner(){
  fill('M0 0H123L96 9H52Q12 12 9 52V96L0 123Z',red)
  fill('M7 9L54 9 22 22 9 54Z',gold)
  pen('M0 118V0H118M15 142V83Q14 55 50 40T85 18Q100 8 137 14M142 15H83Q55 14 40 50T18 85Q8 100 14 137',ink,1.6)
  pen('M97 30C67 27 49 55 41 83C37 104 19 116 18 100C17 89 34 88 31 98M30 97C27 67 55 49 83 41C104 37 116 19 100 18C89 17 88 34 98 31',red,2)
  fill('M16 16Q47 19 31 31Q19 47 16 16M45 45C27 19 48 6 52 17Q55 25 44 24L45 45Q59 18 70 30Q77 44 45 45M98 14L124 8 157 15 124 21Z M14 98L8 124 15 157 21 124Z',red)
  pen('M24 24L66 66M42 69L68 43M28 58Q42 39 60 29M56 12L73 12',gold,2)
  for(const [x,y,r] of [[13,13,5],[39,39,4],[73,73,3],[124,15,3],[15,124,3]])circle(x,y,r,cream,ink,1.7)
  fill('M54 54Q60 57 68 53Q65 66 54 54M61 91Q59 78 66 74Q71 87 61 91M91 61Q78 59 74 66Q87 71 91 61',red)
 }
 function archCorner(){
  fill('M-6 -6H127L120 1H1V120L-6 127Z',red)
  fill('M0 0H82L57 10 42 8 20 18 9 46 10 57 0 82Z',gold)
  pen('M4 128V4H128M10 132V41Q13 14 41 10H132M15 148V82Q16 44 55 28Q43 49 27 54Q40 20 82 15H148',ink,1.4)
  for(const sign of [1,-1]){
   c.save()
   if(sign<0)c.transform(0,1,1,0,0,0)
   pen('M16 133Q48 88 28 62Q11 89 16 133M16 133Q38 113 27 90Q21 92 16 133M21 119L28 70M23 87Q29 77 33 86',gold,1.8)
   fill('M15 102L20 133 15 159 10 133Z',red)
   circle(15,132,3,cream)
   c.restore()
  }
  circle(25,25,18,red,ink,1.4)
  for(let i=0;i<8;i++){
   c.save();c.translate(25,25);c.rotate(Math.PI*i/4)
   fill('M0 -16Q7 -10 0 -3Q-7 -10 0 -16',cream)
   c.restore()
  }
  circle(25,25,4,gold,ink)
 }
 function frame(){
  if(style.border==='plain')return
  if(style.border==='line'){
   for(const d of [27,35]){
    c.lineWidth=d===27?3:1.5;c.strokeStyle=d===27?ink:gold
    c.strokeRect(d,d,W-2*d,H-2*d)
   }
   for(let x of [0,1])for(let y of [0,1])draw(x?W-27:27,y?H-27:27,x?-1:1,y?-1:1,()=>{
    fill('M-5 -5H70L56 4H4V56L-5 70Z',red)
    pen('M9 46H27V27H46V9M9 9L35 35M9 30H21V21H30V9',gold,2)
    fill('M31 31L49 40 58 58 40 49Z',red)
   })
   return
  }
  for(const [inset,width,color] of [[17,2,ink],[23,5,red],[29,1.2,ink],[39,1.3,gold],[43,1.1,red],[50,2,gold]]){
   c.strokeStyle=color;c.lineWidth=width;c.strokeRect(inset,inset,W-inset*2,H-inset*2)
  }
  c.save();c.setLineDash([1.7,4]);c.strokeStyle=ink;c.lineWidth=2;c.strokeRect(34,34,W-68,H-68);c.restore()
  for(let x of [0,1])for(let y of [0,1])draw(x?W-23:23,y?H-23:23,x?-1:1,y?-1:1,style.border==='gothic'?archCorner:corner)
  for(const x of [43,W-43]){
   for(let i=1,n=Math.floor(H/275);i<n;i++)draw(x,i*H/n,1,1,()=>{
    fill('M0 -57L5 -19 16 0 5 19 0 57 -5 19 -16 0 -5 -19Z',red)
    fill('M0 -28L10 0 0 28 -10 0Z',gold)
    pen('M0 -18L6 0 0 18 -6 0Z',cream,1.5)
    circle(0,0,3,ink)
   })
  }
 }
 function rule(y,span,x=W/2){
  draw(x,y,1,1,()=>{
   mirrored(()=>{
    pen('M12 0H'+span+'M50 -5H'+(span-25)+'M50 5H'+(span-25),gold,1.2)
    fill('M8 0L23 -6 58 0 23 6Z',red)
    draw(span,0,1,1,()=>fill('M-40 0L-5 -5 11 0 -5 5Z',red))
    pen('M20 0C29 -25 55 -5 63 -8S76 -18 93 -11M20 0C29 25 55 5 63 8S76 18 93 11',red,1.6)
   })
   fill('M0 -14L10 0 0 14 -10 0Z',red)
   circle(0,0,3,cream)
  })
 }
 function skull(base,cut){
  fill('M-26 -4C-26 -38 26 -38 26 -4L23 6 14 11 11 23H-11L-14 11 -23 6Z',base)
  mirrored(()=>{
   fill('M4 1L19 -6Q21 9 7 7ZM2 6L5 13H0Z',cut)
   pen('M4 17V23M9 17V23',cut,2)
  })
  pen('M0 16V23',cut,2)
 }
 function insignia(){
  for(let i=0;i<48;i++){
   const rad=2*Math.PI*i/48
   c.save();c.rotate(rad);pen('M0 38V'+(i%2?48:54),gold,i%2?1:2.5);c.restore()
  }
  circle(0,0,42,red,ink,2);circle(0,0,38,'',cream,1)
  mirrored(()=>{
   fill('M28 -15L72 -25 152 -39 138 -24 75 -11 60 -4 135 -17 118 -3 66 3 47 11 111 3 96 17 47 19 80 24 62 33 22 15Z',ink)
   pen('M35 -11L76 -21 140 -34M60 1L120 -12M57 13L96 9M42 21L64 25',gold,2)
   pen('M33 -4L79 -14 M39 7L54 2',cream,2)
   pen('M65 32Q142 43 171 -1Q196 -44 227 -21C250 -2 216 25 202 7Q193 -8 210 -11',red,2.3)
   pen('M129 22Q161 8 161 -29C149 -12 177 -31 185 -35M151 4Q169 26 192 12Q169 9 165 3M231 0Q273 -16 325 0Q275 -3 247 7',gold,1.9)
   fill('M208 9Q216 3 229 2Q219 18 208 9M169 -9Q186 -13 192 -26Q168 -19 169 -9M144 14Q131 4 120 13Q130 24 144 14M297 0L321 -6 352 0 321 6Z',red)
   for(const x of [153,191,239,286])circle(x,0,2.5,ink)
  })
  fill('M0 -58L8 -35 0 -26 -8 -35ZM-18 -33H18L11 -24H-11ZM-18 33H18L11 24H-11Z',cream)
  draw(0,0,.91,.91,()=>skull(cream,ink))
 }
 // The title is hand-lettered as paths. It needs no fonts or network access.
 function title({ink,red,gold,cream}=palette){
  const type={
   m:[88,'M-3 9L10 -1 20 8 35 -1 49 8 66 -1 81 10 80 44 87 51 74 61 65 52 66 16 59 10 50 15 50 52 43 61 34 52 35 16 27 10 20 15 20 52 12 61 3 53 4 16Z'],
   p:[55,'M-3 9L10 -1 20 8 35 -1 50 10 49 49 29 61 19 56 19 72 30 84 1 78 4 68 4 16ZM20 15V46L33 54 35 16 27 10Z'],
   e:[49,'M2 12L26 -1 46 17 17 37 17 44 33 51 44 43 47 47 26 62 2 51ZM17 7V31L32 21Z'],
   r:[42,'M-3 9L10 -1 20 9 31 -2 42 5 34 19 24 13 20 17 20 44 30 50 15 61 4 52 4 16Z'],
   I:[78,'M-15 -9C-4 -46 39 -15 54 -27Q79 -39 87 -24Q77 -28 64 -20L58 36Q56 60 32 62C20 62 14 53 5 54L-10 62C-4 38 19 40 32 49Q40 55 40 38L43 -13C20 -5 2 -32 -15 -9ZM18 38Q5 28 22 17Q29 11 26 -7L39 -5Q41 12 26 19Q13 25 18 38M61 8L76 0 69 13 60 18ZM63 21L72 23 62 33Z'],
   n:[57,'M-3 9L10 -1 20 8 35 -1 50 10 49 44 56 51 43 61 34 52 35 16 27 10 20 15 20 52 12 61 3 53 4 16Z'],
   q:[54,'M2 11L23 -1 38 5 49 0 49 72 65 85 39 80 34 75 34 52 18 61 2 51ZM17 6V45L28 51 34 46V13Z'],
   u:[57,'M-2 8L11 -1 21 8 18 44 26 51 35 45 36 9 44 -1 54 8 50 43 57 51 44 61 34 52 18 61 3 51 5 16Z'],
   i:[29,'M-2 10L11 -1 21 8 19 44 27 51 14 61 4 52 6 16ZM5 -12L16 -23 26 -14 15 -3Z'],
   s:[49,'M2 12L20 0Q33 9 47 -1L43 11Q35 21 17 9V22L25 27 44 15 46 19 37 27 44 32V48L24 61Q16 56 0 60L5 48Q16 40 30 49V37L24 34 3 47 1 43 13 34 1 29Z'],
   t:[38,'M9 -9L24 -24 23 4 36 2 30 12H23L22 44 32 49 38 46 36 51 17 61 6 53 8 12H-2L2 5H9Z'],
   o:[54,'M2 12L25 -1 48 10 47 49 25 61 2 51ZM17 7V45L32 54V15Z']
  }
  let x=-233
  for(const char of style.heading==='ordo'?'Inquisitio':'Imperium'){
   const [advance,path]=type[char]
   draw(x,0,1,1,()=>{
    c.fillStyle=char==='I'?red:ink;c.fill(new Path2D(path),'evenodd')
    if(char==='I'){
     pen('M-14 -11Q-25 9 -8 7C7 6 0 -12 -6 -5M25 54Q64 88 109 70Q130 60 148 74M33 0C19 -4 -4 38 -39 16Q-60 2 -48 -10Q-34 -19 -30 -5Q-29 2 -36 4',red,1.6)
     pen('M52 -15L48 38M14 -16L30 -12M4 50L23 53',cream,1.1)
     fill('M-60 12Q-29 17 -19 36Q-56 28 -60 12M-7 22Q-36 37 -39 50Q-11 45 -7 22',red)
    }
   })
   x+=advance
  }
  pen('M219 56Q241 70 264 47C301 10 267 -12 251 9Q244 25 260 24C265 24 266 18 263 15M224 55Q248 63 261 36',red,2)
  fill('M268 1Q270 -14 297 -18Q295 -5 268 1M266 58Q268 36 299 32Q296 48 266 58M264 60Q285 61 294 77Q276 78 264 60',red)
 }
 function seal(){
  const [light,tone,shade,gloss,deep]={
   ruby:['#ec7b46','#a32016','#721005','#c03c21','#580b04'],
   jade:['#71b69c','#126652','#083f3b','#398b72','#052422'],
   indigo:['#739ddf','#294d8e','#12234a','#456aa9','#10182f'],
   violet:['#cf88c4','#712f73','#45153d','#9e4e95','#2d0e2a'],
   amber:['#ffdf87','#bd7124','#78421a','#e29c38','#4d2109']
  }[style.wax]
  const foil=style.wax==='amber'?'#fff2b6':'#ffd58a'
  c.rotate(style.position==='left'?.15:-.15)
  c.shadowColor='#210b066b';c.shadowBlur=10;c.shadowOffsetY=5
  mirrored(()=>{
   fill('M1 44L44 37 71 140 41 120 22 144Z',shade)
   pen('M11 58L26 129 40 111 64 130 42 54',foil,2.2)
   fill('M17 47L39 50 56 118 39 107 29 120Z',tone)
   pen('M23 64L28 95M37 65L47 98',gloss,2)
  })
  const wax=new Path2D()
  for(let i=0;i<72;i++){
   const a=i*Math.PI/36,r=84+Math.sin(a*6)*3+Math.sin(a*9)+random()*4
   wax.lineTo(r*Math.cos(a),r*Math.sin(a))
  }
  wax.closePath()
  const waxTone=c.createRadialGradient(-31,-40,13,0,0,91)
  ;[[0,light],[.48,tone],[.77,shade],[.9,gloss],[1,deep]].forEach(([p,color])=>waxTone.addColorStop(p,color))
  c.fillStyle=waxTone;c.fill(wax)
  c.shadowColor='transparent';c.shadowOffsetY=0
  circle(0,0,73,shade,light,2)
  circle(0,1,68,waxTone,deep,2);circle(0,0,52,shade,light,2)
  for(let i=0;i<40;i++){
   const arg=i*Math.PI/20,x=61*Math.cos(arg),y=61*Math.sin(arg)
   circle(x,y,2.3,foil,shade)
  }
  if(style.arms==='wings'){
   fill('M-24 -43H24L18 -35H11V-19H32V-12H11V-4H36V4H11V12H32V19H11V35H18L24 43H-24L-18 35H-11V19H-32V12H-11V4H-36V-4H-11V-12H-32V-19H-11V-35H-18Z',foil)
   circle(0,0,23,shade,foil,2)
   draw(0,1,.66,.66,()=>skull(foil,shade))
  }else dispatchArms(c,style.arms,{ink:foil,red:light,gold:gloss,cream:deep},true)
 }
 const cx=W/2,cy=H-foot,mid=layout==='registry'?inset+measure/2:cx
 const stamped=style.wax!=='none',left=style.position==='left'
 const office=style.heading==='ordo'?'O R D O    ·    C A L I X I S':'I M P E R I U M    ·    H O M I N I S'
 const subjectFont='bold 35px "KaiTi","Kaiti SC","SimSun",serif'
 const codeFont='bold 19px Consolas,"SimSun",monospace'
 const mottoFont='bold 18px Georgia,serif'
 function lettering(x,y,s=1,colors=palette){
  if(style.script==='gothic')draw(x,y-30*s,s*1.12,s*1.12,()=>title(colors))
  else draw(x,y,s,s,()=>dispatchLettering(c,style.script,colors,style.heading))
 }
 function crest(x,y,s){
  draw(x,y,s,s,()=>style.arms==='wings'?insignia():dispatchArms(c,style.arms,palette))
 }
 function roundel(x,y,s){
  draw(x,y,s,s,()=>{
   circle(0,0,57,cream,ink,2)
   circle(0,0,53,'',red,3)
   for(let i=0;i<32;i++){
    c.rotate(Math.PI/16);pen('M0 45V50',gold,i%4?1:3)
   }
   if(style.arms==='wings'){
    mirrored(()=>fill('M14 -9L43 -15 35 -5 17 0 38 -4 30 5 14 9 29 9 20 16 10 11Z',red))
    draw(0,0,.75,.83,()=>skull(ink,cream))
   }else dispatchArms(c,style.arms,palette,true)
  })
 }
 function captions(span){
  if(motto)label(motto,mid,head-27-(subject?57:0)-(serial?32:0),mottoFont,red,3.5,Math.min(span,638))
  if(serial)label(serial,mid,head-29-(subject?57:0),codeFont,ink,1.8,Math.min(span,630))
  if(subject)label(subject,mid,head-28,subjectFont,ink,2,Math.min(span,660))
 }
 function spine(){
  // A bookbinder's recessed title panel and two brass clasps.
  const base=H-101
  fill('M99 119L121 97H178L200 119V'+(base-22)+'L178 '+base+'H121L99 '+(base-22)+'Z',ink)
  pen('M109 125L126 108H173L190 125V'+(base-27)+'L173 '+(base-10)+'H126L109 '+(base-27)+'Z',gold,2)
  for(const y of [220,base-104]){
   draw(149.5,y,1,1,()=> {
    fill('M-61 -7H61V7H-61Z',gold)
    pen('M-58 0H58',cream,1.3)
    for(const x of [-44,44])circle(x,0,4,cream,ink)
   })
  }
  roundel(149,163,.62)
  const center=(220+base-104)/2
  c.save();c.translate(149,center);c.rotate(-Math.PI/2)
  lettering(0,0,.53,{ink:cream,red:cream,gold,cream:ink})
  for(const d of [-1,1])draw(0,0,d,1,()=> {
   pen('M206 0H'+(base/2-187),gold,1.5)
   fill('M188 0L211 -6 230 0 211 6Z',cream)
  })
  c.restore()
  label(style.heading==='ordo'?'INQ':'IMP',149,base-46,'bold 22px Georgia,serif',cream,3)
  pen('M231 111V'+(H-111)+'M236 111V'+(H-111),red,1.1)
  crest(mid,143,.74);captions(measure)
  rule(head,measure/2-8,mid);rule(cy,measure/2-8,mid)
 }
 function transmission(){
  // Continuous feed paper, crop marks and a numbered line channel.
  for(const sign of [-1,1])draw(cx,0,sign,1,()=>{
   for(let y=156;y<=H-156;y+=32){
    circle(cx-85,y,5,cream,gold,1.5)
    circle(cx-85,y,2.8,ink)
   }
   pen('M'+(cx-102)+' 129V'+(H-129),gold)
  })
  c.save();c.setLineDash([9,6])
  for(const y of [head,cy])pen('M117 '+y+'H'+(W-117),ink,2)
  c.restore()
  roundel(190,150,.8)
  lettering(437,144,.55)
  pen('M648 104V185M656 104V185',gold,2)
  label(serial||'VOX   /   TRANSMISSIO',829,motto?137:157,codeFont,ink,1.5,306)
  if(motto)label(motto,829,172,mottoFont,red,1.4,312)
  if(subject)label(subject,cx,head-20,subjectFont,ink,1.4,W-300)
  pen('M155 '+(head+9)+'V'+(cy-9),gold,1.4)
  const stampX=left?209:W-209
  label(sender||office,cx,cy+62,sender?subjectFont:codeFont,ink,1,540)
  if(stamped)draw(stampX,cy+39,.39,.39,seal)
  draw(left?W-259:168,cy+29,1,1,()=>{
   let offset=0
   while(offset<88){
    const width=1+Math.floor(random()*4)
    c.fillStyle=ink;c.fillRect(offset,0,width,33)
    offset+=width+1+Math.floor(random()*3)
   }
  })
 }
 function chapel(){
  // A lancet window with a rose above the text and twin colonnettes.
  draw(cx,0,1,1,()=>mirrored(()=>{
   for(const [offset,color,weight] of [[0,red,5],[10,gold,2],[20,ink,1.4]]){
    const x=350-offset
    pen('M0 '+(82+offset)+'Q'+x+' '+(157+offset)+' '+x+' 401V'+(cy+20),color,weight)
   }
   for(const y of [405,cy])draw(340,y,1,1,()=>{
    fill('M-19 -9H19L13 9H-13Z',red)
    pen('M-21 -11H21M-16 12H16',gold,3)
   })
  }))
  draw(cx,241,1,1,()=>{
   for(let i=0;i<24;i++){
    c.rotate(Math.PI/12)
    if(i%2)fill('M0 112Q-28 76 0 55Q28 76 0 112',gold)
    else pen('M0 78V115M-6 97L0 107 6 97',red,2)
   }
   for(const r of [114,120])circle(0,0,r,'',red,r===114?1:3)
  })
  roundel(cx,241,1.32);lettering(cx,420,.85)
  captions(measure);rule(head,293);rule(cy,293)
 }
 function gazette(){
  lettering(cx,153,1.08)
  for(const x of [188,W-188])roundel(x,154,.95)
  const y=head-(subject?56:0)-36
  if(motto)label(motto,serial?421:cx,y,mottoFont,red,2.6,serial?520:920)
  if(serial)label(serial,motto?932:cx,y,codeFont,ink,1.5,motto?376:920)
  if(subject)label(subject,cx,head-25,subjectFont,ink,2,1000)
  for(const y of [head,cy]){
   pen('M103 '+y+'H'+(W-103),ink,3.8)
   pen('M103 '+(y+7)+'H'+(W-103),gold,1.2)
   for(const x of [102,W-102])draw(x,y,1,1,()=>fill('M-8 0L0 -8 8 0 0 8Z',red))
  }
  if(columns.length===2){
   pen('M'+cx+' '+(head+30)+'V'+(cy-26),gold,1.5)
   for(const y of [head+35,cy-32])draw(cx,y,1,1,()=>fill('M0 -13L5 0 0 13 -5 0Z',red))
  }
 }
 function banner(){
  draw(cx,0,1,1,()=>mirrored(()=>{
   fill('M290 124H373L344 190 373 247H300L260 213Z',ink)
   fill('M307 147H345L322 190 344 225H303Z',gold)
   pen('M309 151V219',cream,2)
  }))
  fill('M135 92H765V221H566L450 295 334 221H135Z',red)
  pen('M144 101H756V212H562L450 283 338 212H144Z',cream,1.6)
  lettering(cx,159,.85,{ink:cream,red:cream,gold:cream,cream:red})
  roundel(cx,279,1.22)
  draw(cx,279,1,1,()=>mirrored(()=>{
   pen('M89 0H316M112 8H286',gold,2)
   fill('M78 0L115 -7 174 0 115 7ZM275 0L302 -5 326 0 302 5Z',red)
  }))
  captions(measure)
  for(const y of [head,cy]){
   pen('M103 '+y+'H797',red,4)
   pen('M103 '+(y+8)+'H797',gold,1.5)
  }
 }
 paintDispatchPaper(c,style.paper,W,H)
 frame()
 if(layout==='registry')spine()
 else if(layout==='signal')transmission()
 else if(layout==='chapel')chapel()
 else if(layout==='folio')gazette()
 else if(layout==='warrant')banner()
 else{
  crest(450,115,1)
  if(style.script==='gothic')draw(450,203,1.16,1.16,title)
  else draw(450,239,1,1,()=>dispatchLettering(c,style.script,palette,style.heading))
  captions(measure);rule(head,334);rule(cy,334)
 }
 if(style.watermark){
  const y=(head+cy)/2,s=Math.min(3.05,(cy-head)/120)
  draw(mid,y,s,s,()=>{
   c.globalAlpha=.087
   circle(0,0,51,'',ink,1)
   circle(0,0,54,'',ink,.5)
   for(let k=0;k<48;k++){
    c.rotate(Math.PI/24);pen('M0 45V49',ink,1)
   }
   if(style.arms==='wings')draw(0,0,1.4,1.4,()=>skull(ink,cream))
   else dispatchArms(c,style.arms,palette,true)
  })
 }
 c.fillStyle=ink;c.font=script;c.textBaseline='alphabetic'
 const first=classic?head+69+Math.max(0,(cy-head-101-depth)/2):head+(cy-head-depth+step)/2+size*.36
 const centered=style.align==='center'
 c.textAlign=centered?'center':'left'
 columns.forEach((col,index)=>{
  const x=layout==='folio'&&columns.length===1?cx-measure/2:index?W-inset-measure:inset
  col.forEach((line,i)=>{
   const y=first+i*step
   if(layout==='signal'&&line)label(String(i+1).padStart(3,'0'),131,y-2,'15px Consolas,monospace',red,0,37)
   c.fillText(line,centered?x+measure/2:x,y,measure)
  })
 })
 if(layout!=='signal'){
  const side=left?1:-1,bound=layout==='registry'
  const offset=bound?73:110
  const center=mid+(stamped?side*offset:0)
  const width=bound&&stamped?314:stamped?443:Math.min(measure,610)
  label('Imperator protegit',center,H-133,'italic bold 41px "Gabriola","Palatino Linotype",Georgia,serif',red,0,Math.min(326,width))
  if(!bound)draw(center,H-137,1,1,()=>mirrored(()=>pen('M170 0Q194 -6 225 0',gold,1.6)))
  label(sender||'✦   '+office+'   ✦',center,H-94,sender?'bold 23px "KaiTi","SimSun",serif':'bold 16px Georgia,serif',ink,sender?1:0,width)
  const waxScale=bound ? .62 : classic ? .95 : .83
  if(stamped)draw(mid-side*(bound?194:230),H-(bound?153:182),waxScale,waxScale,seal)
 }
 return true
}
