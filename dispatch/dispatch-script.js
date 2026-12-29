// Hand-drawn Latin headings, centred on the current canvas origin.
function dispatchLettering(c,key,{ink,red,gold,cream},heading){
 const fill=(d,color=ink)=>{c.fillStyle=color;c.fill(new Path2D(d),'evenodd')}
 const line=(d,color=ink,w=1.6)=>{
  c.strokeStyle=color;c.lineWidth=w;c.stroke(new Path2D(d))
 }
 const at=(x,y,fn)=>{c.save();c.translate(x,y);fn();c.restore()}
 const dot=(x,y,r,color)=>{
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()
 }
 const glint=(x,y,r,color)=>at(x,y,()=>{
  c.scale(r/8,r/8);fill('M0 -9 Q1 -1 6 0 Q1 1 0 9 Q-1 1 -6 0 Q-1 -1 0 -9',color)
 })
 function roman(){
  // Each glyph has its own advance. Fine hairlines meet broad, flared downstrokes.
  const oval='M34 -35 C-9 -35 -11 35 34 35 C79 35 77 -35 34 -35 Z M32 -32 C59 -32 61 32 36 32 C9 32 7 -32 32 -32 Z'
  const letters={
   M:[83,'M0 -34H21L43 16 62 -34H82V-32Q74 -32 74 -25V25Q74 32 82 32V34H53V32Q62 32 62 25V-24L39 35H36L13 -21V22Q13 32 23 32V34H0V32Q9 32 9 22V-25Q9 -32 0 -32Z'],
   P:[53,'M1 -34H26C59 -34 59 6 26 6H21V25Q21 32 29 32V34H1V32Q9 32 9 25V-25Q9 -32 1 -32ZM21 -30V2H25C43 2 43 -30 25 -30Z'],
   E:[53,'M1 -34H47L49 -18H47Q45 -30 33 -30H21V-3H32Q40 -3 40 -12H42V11H40Q40 1 32 1H21V26Q21 30 27 30H34Q46 30 50 17H52L48 34H1V32Q9 32 9 25V-25Q9 -32 1 -32Z'],
   R:[60,'M1 -34H26C58 -34 60 -3 35 2L51 25Q56 32 60 32V34H42L23 4H21V25Q21 32 29 32V34H1V32Q9 32 9 25V-25Q9 -32 1 -32ZM21 -30V0H25C43 0 43 -30 25 -30Z'],
   I:[30,'M1 -34 H29 V-32 Q21 -32 21 -25 V25 Q21 32 29 32 V34 H1 V32 Q9 32 9 25 V-25 Q9 -32 1 -32 Z'],
   N:[65,'M1 -34 H20 L51 12 V-23 Q51 -32 42 -32 V-34 H64 V-32 Q55 -32 55 -23 V35 H52 L14 -21 V22 Q14 32 24 32 V34 H0 V32 Q10 32 10 22 V-25 Q6 -32 1 -32 Z'],
   Q:[68,oval],O:[68,oval],
   U:[65,'M0 -34 H29 V-32 Q21 -32 21 -25 V9 C21 37 52 37 52 10 V-22 Q52 -32 43 -32 V-34 H65 V-32 Q56 -32 56 -22 V10 C56 44 9 44 9 11 V-25 Q9 -32 0 -32 Z'],
   S:[49,'M42 -35 L43 -15 H41 C36 -41 11 -35 12 -20 C13 -7 46 -6 46 15 C46 31 31 39 15 33 Q7 29 6 35 H4 L3 13 H5 C10 40 38 35 37 19 C36 4 4 5 4 -17 C4 -31 19 -39 33 -33 Q39 -30 40 -35 Z'],
   T:[57,'M1 -34 H56 L57 -17 H55 Q53 -31 40 -31 H34 V25 Q34 32 44 32 V34 H13 V32 Q22 32 22 25 V-31 H17 Q4 -31 2 -17 H0 Z']
  }
  const word=heading==='ordo'?'INQUISITIO':'IMPERIUM',tracking=5
  const width=[...word].reduce((w,ch)=>w+letters[ch][0]+tracking,-tracking)
  let x=-width/2
  for(const ch of word){
   const [advance,d]=letters[ch]
   at(x,0,()=>{
    const initial=x===-width/2
    if(initial)c.scale(1.13,1.19)
    fill(d,initial?red:ink)
    if(ch==='I')line('M11 -27 V27',initial?cream:gold,1)
    if(ch==='Q'){
     fill('M25 27 C46 23 52 51 96 42 C77 54 52 51 37 36 Q30 29 25 28 Z',red)
     line('M44 40 Q56 52 87 52',gold,1.2)
    }
   })
   x+=advance+tracking
  }
  for(const side of [-1,1]){
   c.save();c.scale(side,1)
   line('M13 -48 H222 L244 -51 M13 -44 H154 M-1 48 H58 M221 48 H259',gold,1.2)
   fill('M8 -48 L25 -52 71 -48 25 -44 Z M182 -48 L217 -51 235 -48 217 -45 Z',red)
   line('M275 0 C304 0 325 -9 319 -29 C314 -46 289 -43 292 -25 C293 -17 303 -17 304 -24 M278 0 C301 4 307 13 308 29 Q310 47 285 48',gold,1.8)
   fill('M276 0 C292 -2 293 -19 283 -27 Q285 -11 276 0 M296 3 Q294 23 279 25 Q280 12 296 3 M312 -2 Q331 -5 333 -25 Q319 -17 312 -2 M311 4 Q330 5 329 27 Q314 20 311 4',red)
   line('M275 0 H343 M311 0 L323 -4 L335 0 L323 4 Z',ink,1.3)
   fill('M278 0 L292 -5 307 0 292 5 Z',red)
   dot(292,0,2.3,cream);dot(304,-24,2.7,red)
   glint(282,-37,6,gold);glint(290,36,5,red)
   c.restore()
  }
  glint(0,-47,10,red)
  line('M-56 48 H174 M-208 48 H-163',gold,1.2)
  fill('M-59 48 L-39 44 0 48 -39 52 Z M136 48 L157 44 188 48 157 52 Z',red)
 }
 function quill(){
  // Shear the letter skeleton, retaining upright swashes at the two ends.
  c.save();c.transform(1,0,-.42,1,0,0)
  fill('M-242 -46 C-209 -35 -177 -54 -165 -50 Q-185 -48 -186 -20 L-189 8 C-190 36 -251 34 -250 10 C-249 -3 -232 -3 -233 7 C-234 16 -244 12 -245 8 C-251 25 -204 33 -202 6 L-199 -24 Q-198 -40 -184 -45 C-210 -38 -236 -35 -242 -46 Z',red)
  line('M-166 -50 C-188 -39 -235 -64 -259 -45 C-289 -22 -255 -6 -238 -21 C-227 -32 -245 -37 -251 -28 M-211 19 Q-176 9 -163 -16',red,1.9)
  line('M-192 -33 Q-196 -6 -196 5',gold,1)
  const join='M38 14 Q44 28 57 -1'
  function m(x){
   at(x,0,()=>{
    fill('M-2 -1Q16 -33 15 -10V-5C26 -25 49 -25 46 -6C56 -25 77 -25 76 -8L74 12Q73 19 79 17Q66 26 64 15L66 -9C67 -22 47 -9 45 4L44 20H34L36 -9C37 -23 16 -11 15 4L14 20H4L6 -10Q6 -20 -2 -1Z')
    line('M70 14Q76 28 84 -1')
   })
  }
  if(heading==='imperium'){
   m(-166)
   at(-82,0,()=>{
    fill('M-2 -1Q13 -31 15 -10C33 -32 51 -14 43 7Q35 26 13 18L11 55 0 58 6 -9Q4 -11 -2 -1ZM14 -2L13 13C31 32 46 -28 24 -13Q19 -12 14 -2Z')
    line('M28 19Q44 20 54 -1M5 45C-5 27 -17 54 0 56')
   })
   at(-28,0,()=>{
    fill('M10 4Q10 23 26 17C-10 36 -6 -16 23 -20C44 -22 37 2 10 4ZM10 1C37 -2 30 -30 16 -12Q12 -7 10 1Z')
    line('M20 20Q29 20 40 -1')
   })
   at(12,0,()=>{
    fill('M-2 -1Q4 -13 7 -18L17 -20 14 -5Q20 -18 27 -19C41 -21 35 3 26 -9C20 -13 13 0 13 11L12 20H2L7 -13Z')
    line('M26 -11Q33 15 43 -1')
   })
   i(55)
   u(86)
   m(143)
   line('M218 15Q229 13 236 0')
  }else{
  at(-166,0,()=>{
   fill('M-2 -1 C3 -17 14 -26 16 -12 L15 -4 C24 -25 48 -25 46 -7 L44 12 Q43 19 48 17 Q37 26 34 15 L36 -9 C37 -25 16 -11 15 4 L14 20 H4 L6 -10 Q6 -20 -2 -1 Z')
   line(join)
  })
  at(-109,0,()=>{
   fill('M35 -13 C29 -30 2 -16 1 7 C0 26 21 26 34 10 L35 44 C35 69 65 60 59 41 Q55 32 45 34 L45 -20 L36 -17 Z M34 -7 C31 -34 8 -6 12 12 C15 29 36 9 34 -7 Z M45 36 C68 34 56 66 46 52 Z')
   line('M44 12 Q48 17 57 -1')
  })
  u(-52)
  i(5)
  at(36,0,()=>{
   fill('M33 -13 C24 -25 6 -17 18 -7 C26 -1 40 1 34 13 C29 25 3 25 1 12 Q0 5 6 6 Q12 6 10 12 Q7 17 4 13 C7 23 33 22 25 9 C20 3 3 0 8 -12 C13 -24 35 -24 37 -14 C39 -6 26 -6 28 -13 Q30 -17 33 -13 Z')
   line('M-2 2 Q2 -5 9 -11 M25 18 Q39 14 47 -1')
  })
  i(83)
  at(114,0,()=>{
   fill('M4 -2 L8 -36 L18 -40 L14 9 Q13 19 20 17 C13 23 3 21 4 9 Z')
   fill('M-4 -15 L31 -18 30 -15 -5 -13 Z')
   line('M-1 1 L10 -13 M12 14 Q17 27 33 -1')
  })
  i(147)
  at(178,0,()=>{
   fill('M38 -3 C40 -30 0 -23 0 5 C0 31 37 25 38 -3 Z M33 -7 C32 17 9 30 11 8 C12 -11 33 -28 33 -7 Z')
   line('M32 0 C18 -15 43 -22 52 -12 Q55 -6 47 -7 M34 -3 Q46 6 66 -7')
  })
  }
  function u(x){at(x,0,()=>{
   fill('M-4 8 Q4 -21 16 -19 L13 10 C12 28 34 12 35 -4 L36 -18 L46 -20 L44 10 Q43 19 48 17 Q35 27 34 10 C23 28 1 24 3 7 L6 -10 Q2 -6 -4 8 Z')
   line(join)
  })}
  function i(x){
   at(x,0,()=>{
    fill('M-4 8 Q4 -21 16 -19 L14 11 Q13 20 19 17 C13 24 3 21 4 10 L6 -9 Q1 -4 -4 8 Z M5 -33 L10 -39 17 -34 12 -28 Z')
    line('M9 13 Q14 29 31 -1')
   })
  }
  c.restore()
  line('M-244 -23 C-297 -19 -271 36 -316 21 C-339 12 -333 -18 -313 -14 C-294 -10 -307 10 -315 1 M-238 -12 C-293 3 -264 45 -331 31',red,1.7)
  fill('M-316 -20 Q-292 -31 -287 -13 Q-302 -8 -316 -20 M-286 15 C-314 8 -278 -14 -286 15 M-318 36 Q-291 49 -279 32 Q-295 30 -318 36',gold)
  line('M-250 17 C-214 42 -179 23 -165 39 C-152 54 -203 61 -201 43 C-199 30 -179 27 -140 31',red,1.5)
  fill('M-230 24 Q-188 26 -163 35 Q-148 42 -139 36 Q-159 50 -172 39 Q-187 30 -230 24',red)
  line('M233 -2 C282 -20 289 -52 324 -34 C347 -21 333 6 315 -3 C296 -14 321 -28 321 -16 M205 18 Q264 10 284 -11 Q303 -30 302 -15 C302 -3 254 10 251 29 C248 49 288 45 287 29 Q285 21 277 26',red,1.7)
  fill('M234 1 C270 -19 288 -46 319 -36 C284 -40 277 -11 234 1 M284 8 Q305 -9 326 14 Q301 16 284 8 M285 16 Q322 12 329 36 Q304 34 285 16',red)
  fill('M289 -3 Q311 -23 284 -26 Q293 -16 289 -3 M237 7 Q260 -8 278 -7 Q260 7 237 7',gold)
  line('M-49 32 C34 43 131 27 213 34 C232 36 213 50 192 40 C135 14 87 55 20 46',gold,1.4)
  fill('M-42 33 C23 45 88 26 160 33 C102 32 47 48 -42 33 Z M170 34 Q230 28 213 39 Q211 33 170 34 Z',red)
  glint(-331,-27,6,gold);glint(-275,-33,9,red);glint(278,-34,8,gold);glint(339,13,6,gold)
 }
 c.save();c.lineCap='round';c.lineJoin='round'
 if(key==='roman')roman()
 else quill()
 c.restore()
}
