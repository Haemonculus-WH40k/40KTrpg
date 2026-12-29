// One die for each letterhead and its wax impression. The small dies fit a 41-unit radius.
function dispatchArms(c,key,{ink,red,gold,cream},compact=false){
 c.save()
 c.lineJoin='round';c.lineCap='round'
 function path(d,fill,stroke,w=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
 }
 const cut=(d,tone=gold,w=1)=>path(d,null,tone,w)
 function dot(x,y,r,fill,stroke,w=1){
  c.beginPath();c.arc(x,y,r,0,2*Math.PI)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
 }
 function place(x,y,rotation,scaleX,scaleY,paint){
  c.save();c.translate(x,y);c.rotate(rotation);c.scale(scaleX,scaleY);paint();c.restore()
 }
 function pair(paint){for(const side of [1,-1])place(0,0,0,side,1,paint)}
 function radial(count,paint){
  for(let i=0;i<count;i++)place(0,0,Math.PI*2*i/count,1,1,()=>paint(i))
 }
 function lozenge(x,y,w,h,color){
  place(x,y,0,w,h,()=>path('M-1 0L0 -1 1 0 0 1Z',color))
 }
 function glint(x,y,r,tone=gold){
  place(x,y,0,r,r,()=>path('M0 -1Q.1 -.1 .77 0Q.1 .1 0 1Q-.1 .1 -.77 0Q-.1 -.1 0 -1Z',tone))
 }
 function cranium(){
  path('M-13 -2C-15 -20 15 -20 13 -2L12 4 7 7 6 13H-6L-7 7 -12 4Z',cream,ink,1.3)
  pair(()=>{
   path('M2 0L11 -4Q11 5 5 4Q2 4 2 0M0 3L2 8H0Z',ink)
   cut('M1.6 9V13M4.4 9V13M6 6L9 5',ink,1)
   cut('M4 -11Q9 -10 10 -6',gold,1)
  })
  cut('M-1 -14L1 -11 -2 -9 0 -6',ink,.9)
 }
 function leaf(){
  path('M0 0Q3 -13 25 -12Q16 1 0 0',red)
  cut('M0 0Q8 -6 19 -10',gold,1)
 }
 function ordo(){
  if(!compact)pair(()=>{
   // The three banks of quills sit under a swept outer wing.
   path('M27 -12Q43 -31 80 -26Q128 -21 180 -42L159 -22Q114 -10 75 -14Q44 -16 34 -2Z',ink)
   cut('M34 -13Q49 -26 79 -22T160 -32M58 -17Q98 -10 146 -22',gold,1.6)
   path('M33 -2Q50 -15 79 -11T152 -17L131 -3Q101 3 78 -1T36 6ZM30 8Q47 -1 76 3T124 2L102 14Q81 14 67 10T32 16ZM26 17Q46 9 68 14L92 19 73 24Q54 17 28 24ZM23 25Q44 20 65 27L48 33 23 30Z',ink)
   cut('M42 0Q56 -10 80 -7T136 -12M40 10Q55 4 73 7L106 9M34 19Q52 15 71 20M32 26L50 28',gold,1.25)
   cut('M45 38C99 32 131 14 169 -15C189 -30 214 -24 209 -8C201 9 178 -4 191 -10M104 24C148 -1 186 22 211 9Q234 -3 253 0H313',red,1.7)
   cut('M124 21Q155 10 179 20T220 13M226 -2Q249 -14 282 -5M148 5L169 -8',gold,1.2)
   place(143,6,-.7,1,1,leaf);place(177,13,.9,1,1,leaf)
   place(221,1,-.25,1,1,leaf)
   lozenge(300,0,27,5,red);lozenge(300,0,12,2,gold)
   for(const x of [253,262,271])dot(x,0,2,ink)
  })
  place(0,0,0,compact?1:1.35,compact?1:1.35,()=>{
   if(!compact)radial(32,i=>cut(i%2?'M0 -30V-34':'M0 -30V-38',gold,i%2?1:1.8))
   dot(0,0,30,cream,ink,1.6);dot(0,0,27.6,red,gold,1.5)
   path('M-16 -36H16L11 -30H7V30H11L16 36H-16L-11 30H-7V-30H-11Z',gold,ink,1.6)
   cut('M0 -33V32M-10 -33H10M-10 33H10',cream,1.4)
   for(const y of [-9,0,9])place(0,y,0,1,1,()=>path('M-32 -3H32L28 0 32 3H-32L-28 0Z',gold,ink,1.1))
   dot(0,0,17.7,ink,cream,1.5)
   cranium()
  })
 }
 function cog(){
  if(!compact)pair(()=>{
   path('M34 -17H75L88 -29H163L175 -17H196L210 -3H69L55 -9H34ZM34 14H104L115 24H152L164 12H195L208 0H262L249 10H216L203 23H174L162 34H111L98 22H34Z',ink)
   cut('M54 -14H78L91 -26H157L170 -14H194L201 -7H125M58 18H101L114 30H159L171 18H201L215 5H241',gold,1.6)
   cut('M0 1H110L119 10H156L172 1H211M66 -20H76L89 -34H164L177 -21H217L233 -6H276L285 3H319M176 28H210L225 14H273L282 5H309',red,1.6)
   for(let i=0;i<6;i++)place(91+i*10,-19,0,1,1,()=>path('M5 0H11L6 10H0Z',i%2?cream:gold))
   for(const [x,y] of [[63,-20],[62,1],[122,10],[155,10],[177,28],[210,28],[217,-21],[249,14],[274,-6],[321,3]])dot(x,y,3.6,cream,red,1.8)
   for(const x of [71,170])place(x,4,0,1,1,()=>{
    dot(0,0,12,ink,gold,2);dot(0,0,8,red,cream,1.5)
    path('M-5 0L-2 -4H2L5 0 2 4H-2Z',gold)
   })
   lozenge(294,-6,12,4,ink);lozenge(294,13,12,4,ink)
  })
  place(0,0,0,compact?1:1.36,compact?1:1.36,()=>{
   radial(14,()=>path('M-6 -30L-4 -39H4L6 -30Z',ink,ink,1.4))
   dot(0,0,33,ink,ink);dot(0,0,30,red,gold,1.6)
   radial(14,()=>dot(0,-26,1.7,cream))
   dot(0,0,22,ink,cream,1.3)
   place(-1,0,0,1.23,1.23,cranium)
   path('M0 -17L8 -15 14 -9 15 -2 18 1 14 7 10 7 9 15H0Z',gold,ink,1.4)
   cut('M0 -16V16M3 -13V-8L8 -4M3 14V6H7V12',ink,1.6)
   dot(8,-1,6,red,ink,1.5);dot(8,-1,3.2,ink,cream,1.2)
   dot(7,-2,1.2,cream)
  })
 }
 function chalice(){
  if(!compact)pair(()=>{
   cut('M19 35C82 50 69 -33 123 -24C154 -18 144 10 130 6C116 2 119 -13 129 -10M64 15C80 -4 96 18 121 20C157 24 174 -17 209 -18C242 -19 232 15 218 9C208 6 212 -6 219 -3M144 16C172 12 180 29 216 15C263 -4 281 9 320 0',red,2)
   cut('M23 41Q64 43 81 9T118 -18M93 17Q143 43 178 3T222 -13M168 19Q186 33 216 22T267 9',gold,1.3)
   for(const [x,y,a,s] of [[48,31,-1.1,1],[67,7,-1.6,1],[77,-5,-.7,1],[77,6,.85,1],[106,16,.94,.85],[145,13,-.8,1],[172,0,-1.5,1],[185,-11,-.5,.9],[185,18,.03,.85],[235,8,-.4,.85]])place(x,y,a,s,s,leaf)
   place(283,3,0,1,1,()=>{
    path('M-12 0L0 -5Q9 -22 20 -13Q22 -5 9 -8L3 -3Q18 -7 42 -3Q23 4 3 2L10 6Q19 1 20 9Q10 20 0 4Z',red)
    lozenge(20,-2,15,1.7,gold)
   })
   for(const [x,y] of [[50,-7],[111,-35],[148,2],[201,3],[263,4]])glint(x,y,7,ink)
  })
  place(0,0,0,compact?1:1.35,compact?1:1.35,()=>{
   if(!compact){
    dot(0,-7,27,null,gold,1.5)
    for(let i=-6;i<=6;i++)place(0,-7,i*.29,1,1,()=>cut(i%2?'M0 -27V-32':'M0 -27V-30',gold,1.5))
   }
   path('M-6 -9C-19 -16 -9 -22 -12 -29Q-5 -26 -5 -20C1 -23 -7 -30 5 -39Q3 -30 9 -24Q12 -21 11 -18L16 -25Q18 -14 9 -9Z',red)
   path('M-2 -8Q-8 -14 -4 -18L0 -14 3 -26Q11 -13 5 -8Z',gold)
   pair(()=>cut('M22 -5C40 -21 36 10 15 7',ink,3))
   path('M-24 -7H24Q22 10 5 14L3 24L9 29L17 32V35H-17V32L-9 29L-3 24L-5 14Q-22 10 -24 -7Z',gold,ink,2)
   path('M-20 -3H20Q12 10 0 11Q-14 8 -20 -3',red)
   path('M-27 -10H27L24 -5H-24Z',gold,ink,1.6)
   glint(0,2,8,cream);lozenge(0,19,7,4,red)
   cut('M-10 31H10M-15 -8H16',cream,1.3)
  })
 }
 function star(){
  if(!compact)pair(()=>{
   cut('M34 -19Q105 37 180 -3Q237 -31 286 0M34 19Q105 -37 180 3Q237 31 286 0',gold,1.4)
   cut('M42 0H325M55 -6Q163 -29 273 0Q163 29 55 6',red,1.3)
   cut('M61 -29Q103 22 160 23M61 29Q103 -22 160 -23',ink,1)
   for(const x of [72,119,174,193,244,274])dot(x,0,2.1,ink)
   for(const [x,r] of [[94,10],[144,15],[221,9],[292,5]]){
    dot(x,0,r,cream,red,1.8);glint(x,0,r*1.7,ink);dot(x,0,r*.27,gold)
   }
   for(const [x,y] of [[57,31],[88,-20],[129,31],[163,-24],[182,15],[237,-19],[264,14],[316,0]])glint(x,y,6,red)
   for(let i=0;i<36;i++)dot(63+i*5.7,(i%2?1:-1)*(13+Math.sin(i/9)*15),i%3?1:1.65,gold)
  })
  place(0,0,0,compact?1:1.36,compact?1:1.36,()=>{
   dot(0,0,31,ink,red,2);dot(0,0,25,null,gold)
   radial(32,i=>cut(i%2?'M0 -27V-29':'M0 -25V-30',cream,1))
   radial(8,i=>place(0,0,0,1,i%2?.73:1,()=>{
    path('M0 -39L7 -7 0 0 -7 -7Z',i%2?gold:red,ink,1.3)
    path('M0 -37V0L-6 -8Z',cream)
    cut('M0 -39L7 -7',gold,1.1)
   }))
   dot(0,0,9,ink,gold,2);dot(0,0,5,red,cream);glint(0,0,4.5,cream)
  })
 }
 function blade(){
  pair(()=>{
   if(!compact){
    path('M39 25L63 -4 67 -29 72 -6 85 4 103 -12 106 -31 110 -14 122 -5 139 -32 142 -15 164 -6 179 -9 172 3 121 8 89 17Z',ink)
    cut('M47 20L67 6 81 12 106 -6 119 0 140 -20 146 -9 164 -2M60 14L67 -13 75 10M103 -5L106 -18 110 -7M138 -14L140 -4',gold,1.4)
    cut('M22 41Q88 14 153 11C205 9 205 -30 241 -18C255 -12 251 8 240 6Q230 4 236 -5M161 11Q200 -1 240 13Q277 18 318 0',red,1.9)
    cut('M70 29Q123 12 151 17T196 6M195 5Q227 3 253 9T315 0',gold,1.5)
    for(const [x,y,a] of [[67,25,1.06],[95,20,.8],[123,15,.75],[159,11,-.9],[180,5,-.73],[196,-4,-.68],[206,7,.85],[222,9,.5],[258,13,-.3]])place(x,y,a,.95,.95,leaf)
    lozenge(307,1,21,5,ink);lozenge(307,1,14,1.6,gold);glint(282,7,6,red)
   }
  })
  place(0,0,0,compact?1:1.35,compact?1:1.35,()=>{
   pair(()=>{
    cut('M-6 31Q26 22 24 -6',gold,2.3)
    for(let i=0;i<5;i++)place(0,-1,-i*.38,1,1,()=>{
     path('M23 4Q24 -5 35 -11Q34 -2 23 4',ink)
     path('M23 3Q15 0 16 -10Q23 -7 23 3',red)
    })
   })
   path('M0 -39L7 -22 4 10 0 15 -4 10 -7 -22Z',cream,ink,2)
   path('M0 -37L6 -22 3 9H0Z',gold);cut('M0 -28V9',ink,1.3)
   path('M-18 15L-14 8 -4 11H4L14 8 18 15 5 14 3 29H-3L-5 14Z',gold,ink,1.6)
   cut('M-3 19L3 17M-3 23L3 21M-3 27L3 25',red,1.4)
   lozenge(0,12,6,5,red);dot(0,12,2,cream)
   dot(0,33,5,red,ink,1.7);dot(0,33,2,gold)
  })
 }
 const designs={ordo,cog,chalice,star,blade}
 ;(Object.hasOwn(designs,key)?designs[key]:ordo)()
 c.restore()
}
