'use strict';

// Centre dies only. All coordinates are local to the seal centre, in a
// 40-unit radius. Path2D also leaves a caller's unfinished canvas path alone.
function drawPurityDie(c, name, {ink, red, gold, cream}) {
  function carve(d, face=ink, edge=gold, width=1.35) {
    const path=typeof d==='string' ? new Path2D(d) : d;
    if(face) { c.fillStyle=face; c.fill(path); }
    if(edge) { c.lineWidth=width; c.strokeStyle=edge; c.stroke(path); }
  }
  const cut=(d, color=gold, width=1.25)=>carve(d,null,color,width);
  function disc(x,y,r,face,edge=null,width=1.2) {
    const p=new Path2D();
    p.arc(x,y,r,0,Math.PI*2);
    carve(p,face,edge,width);
  }
  function turn(x,y,theta,sx,sy,draw) {
    c.save();
    try {
      c.translate(x,y); c.rotate(theta); c.scale(sx,sy);
      draw();
    } finally { c.restore(); }
  }
  function pair(draw) {
    draw();
    turn(0,0,0,-1,1,draw);
  }
  function jewel(x,y,w,h,face=ink) {
    turn(x,y,0,w,h,()=>{
      carve('M0 -1L1 0 0 1 -1 0Z',face,null);
      carve('M0 -1L1 0 0 .66Z',red,null);
    });
  }

  function wings() {
    jewel(0,-25.5,3.6,12.7);
    pair(()=>{
      carve('M6 -18L12 -33 12 -21 9 -16ZM13 -16L22 -27 18 -16Z',ink,null);
      // Separate banks of pinions fan out behind the temples.
      carve('M9 -5Q13 -18 24 -18L33 -19Q30 -13 24 -10L11 1Z');
      carve('M10 -1L28 -12 37 -11Q32 -5 25 -2L11 5Z');
      carve('M11 4L27 -4 38 -3Q31 4 20 7L10 10Z');
      carve('M11 9L28 4 36 6Q29 12 19 13L10 15Z');
      carve('M11 14L24 12 31 15Q24 19 14 19L9 18Z');
      carve('M10 18L19 18 24 23Q14 23 8 21Z',red);
      cut('M14 -8Q20 -13 27 -15M15 0L29 -7M16 5L30 0M16 10L27 8M15 15L22 15',cream,1);
      carve('M10 -11Q20 -14 22 -8Q17 -8 17 -2L19 4 13 12 8 6Z',red);
      cut('M12 -8Q15 -10 18 -9M14 -6L16 5',ink,1.7);
    });
    jewel(0,28,4,10);
    carve('M-14 -2C-16 -11 -10 -18 0 -18S16 -11 14 -2L12 4 14 10 9 14 8 21 4 24H-4L-8 21 -9 14 -14 10 -12 4Z',ink,gold,1.9);
    pair(()=>{
      carve('M2 1Q4 1 11 -3Q12 3 9 6Q4 9 2 5Z',gold,null);
      carve('M12 6L12 9 8 12 5 12Q7 9 12 6Z',cream,null);
      cut('M8 -13Q13 -9 12 -5M9 15L5 16M2 17V22M5.5 16.5V21',cream,1.35);
    });
    carve('M0 6L3 13 0 12 -3 13Z',gold,null);
    cut('M-4 -17L-1 -12 -4 -10 -1 -6M-6 15Q0 17 6 15',gold,1.3);
  }

  function heart() {
    // The flame and the narrow channel in the heart are cut in opposite relief.
    carve('M-10 -11C-18 -21 -8 -24 -11 -30Q-5 -28 -5 -22C2 -26 -4 -33 3 -38C2 -30 11 -27 8 -21Q13 -22 14 -26Q18 -15 7 -10Z');
    carve('M-4 -12Q-9 -18 -2 -22Q-3 -18 0 -17Q5 -20 4 -26Q11 -16 4 -11Z',cream,null);
    carve('M0 -8C-13 -25 -31 -12 -26 2C-23 13 -7 22 0 31C7 22 23 13 26 2C31 -12 13 -25 0 -8Z',ink,gold,1.9);
    carve('M0 -3C12 -19 25 -11 22 1C19 11 5 19 0 24C8 13 15 7 16 0C17 -7 10 -10 0 -3Z',red,null);
    cut('M-21 -1Q-21 -11 -11 -11M-17 11L-4 22',cream,1.6);
    // A braided branch overlaps the shoulders, with alternating barbs.
    const vine='M-31 -5Q-33 7 -14 6C-1 5 13 -5 24 -4Q37 -3 29 5M-30 3Q-27 -4 -15 -2C0 -1 12 9 26 5Q32 3 31 -2';
    cut(vine,gold,5);
    cut(vine,red,2.25);
    cut('M-28 3Q-23 -2 -15 -1M4 1Q17 -4 25 -3M13 5Q22 8 27 4',ink,1.15);
    carve('M-28 -1L-34 -10 -23 -2ZM-23 6L-25 14 -17 6ZM-14 -2L-11 -9 -9 0ZM-10 6L-6 14 -4 4ZM5 1L8 -8 10 0ZM11 4L15 13 16 5ZM21 -4L26 -12 26 -3ZM26 4L34 9 30 1Z',ink,gold,1.1);
    jewel(0,2,3.4,4.6,gold);
    disc(0,2,1.4,ink);
    pair(()=>{
      jewel(27,-19,1.9,5.3);
      jewel(20,23,1.6,4.3);
    });
    jewel(0,35.1,2.1,3.5);
  }

  function book() {
    // A lamp with a pierced handle and a long wick sits above the binding.
    carve('M-6 -18C-13 -26 -3 -27 -1 -38C1 -34 11 -28 6 -20L3 -16Z');
    carve('M-2 -17Q-5 -22 1 -28Q1 -24 4 -22Q5 -19 1 -16Z',cream,null);
    cut('M10 -14C22 -25 24 -9 10 -9',gold,5);
    cut('M10 -14C22 -25 24 -9 10 -9',ink,2.6);
    carve('M-21 -17H14L11 -10Q9 -7 4 -7L6 -4H-7L-4 -7Q-11 -8 -13 -13Z');
    cut('M-11 -13.6H9M-8 -10.5H6',cream,1.3);
    pair(()=>{
      cut('M14 -27L19 -32M22 -22L29 -25M26 -14L34 -15',ink,1.8);
      carve('M0 4Q12 -3 32 -5L34 16Q13 18 1 28Z',red);
      carve('M0 3Q11 -5 29 -6L31 13Q15 14 0 24Z',ink,gold,1.3);
      carve('M0 2Q13 -7 26 -8L28 10Q14 11 0 20Z',ink);
      cut('M3 4Q14 -2 23 -3M4 15Q15 9 25 8',red,1.15);
      cut('M5 6Q14 1 23 0M6 10Q14 5 23 4',cream,1.3);
      cut('M2 23Q11 17 25 15',gold,.95);
    });
    carve('M-3 22L-3 36 0 33 4 36 3 21Z',ink);
    cut('M0 2V21',gold,2.3);
    disc(0,22,3.3,ink,gold,1.4);
    jewel(0,22,1.3,2.2,cream);
  }

  function eye() {
    // A long watch hand, two graduated fans and three hanging drops.
    jewel(0,-27,3.5,11.7);
    pair(()=>{
      for(const [a,r] of [[.32,35],[.64,37],[.96,34]]) {
        turn(0,0,a,1,1,()=>jewel(0,-(r+19)/2,2.3,(r-19)/2));
      }
      cut('M9 17V25M20 14V20',red,1.85);
      jewel(9,27,2.7,5.4);
      jewel(20,21,2.5,4.5);
    });
    jewel(0,28,4.3,10.6);
    carve('M-38 0Q0 -39 38 0Q0 37 -38 0Z',ink);
    carve('M-30 0Q0 -26 30 0Q0 24 -30 0Z',cream,null);
    pair(()=>{
      cut('M3 -16Q20 -15 34 -3M3 15Q19 14 33 3',red,1.45);
      carve('M16 -5L25 0 15 4Q17 -1 16 -5Z',ink,null);
    });
    disc(0,-.5,13.5,ink,gold,1.65);
    disc(0,-.5,10.5,red,cream,1.1);
    for(let i=0;i<16;i++)turn(0,-.5,i*Math.PI/8,1,1,()=>cut('M0 -10V-7.5',ink,1.2));
    carve('M0 -11Q10 -1 0 10Q-10 -1 0 -11Z',gold,null);
    disc(-3.5,-4,2.5,ink);
    disc(3,3.4,1,ink);
  }

  function fist() {
    // Broken, interlocked links on either side of a riveted shackle.
    pair(()=>{
      const link='M16 16L22 20A4 4 0 0 1 18 27L12 23A4 4 0 0 1 16 16Z';
      const broken='M34 10L30 14Q26 20 22 16Q19 13 24 8L29 4';
      for(const chain of [link,broken]){
        cut(chain,gold,6.5);
        cut(chain,ink,3.5);
      }
      cut('M29 11L34 6M30 0L36 -3M25 1L26 -6',ink,1.6);
    });
    carve('M-19 -12L-13 -19 14 -15 20 -6 17 4 10 16 -10 16 -19 5Z',red,gold,1.9);
    // The four knuckle plates step down in height toward the little finger.
    for(const [x,y,h] of [[-19,-19,15],[-11,-26,21],[-2,-29,22],[7,-25,17]]){
      turn(x,y,0,1,1,()=>{
        carve('M0 3L2 0H7L8.5 3V'+(h-2)+'L6 '+h+'H2L0 '+(h-3)+'Z',ink,gold,1.6);
        cut('M2 5H6.5M2 8H6',cream,1.2);
        cut('M2 '+(h-3)+'H6',red,1.4);
      });
    }
    carve('M20 -9L15 -13 4 -12 -3 -7Q-5 -3 -1 0L7 -1 -1 7 -3 13H10L18 5 21 -4Z',ink,gold,1.9);
    cut('M1 -7L6 -9 9 -5 7 -1M12 -9L17 -6 16 -2M-15 0L-12 5 -6 7',gold,1.6);
    cut('M3 8L10 3M-12 1L-7 4',ink,1.5);
    carve('M-14 13H14L15 22 11 29 0 35 -11 29 -15 22Z',ink,gold,1.8);
    carve('M-11 17H11L10 26 0 31 -10 26Z',cream,null);
    pair(()=>{
      cut('M5 21H11M6 24H10',ink,1.5);
      disc(10,15.5,1.1,gold);
    });
    jewel(0,23,4.8,7);
    jewel(0,23,1.8,3,gold);
    carve('M-9 -31L-14 -36 -14 -30M4 -32L8 -38 10 -31M17 -24L23 -28 19 -21Z',ink,null);
  }

  function raven() {
    // The unbroken brow, hooked bill and long shoulder read even at stamp size.
    cut('M-20 24Q-2 21 23 20',gold,4);
    cut('M-20 24Q-2 21 23 20',ink,2);
    cut('M-6 12L-8 21 -12 25M-8 21L-4 24M3 12L5 20 1 24M5 20L10 23',ink,2);
    carve('M-10 3L-27 23 -17 17 -21 30 -11 21 -13 34 -4 15Z',red,gold,1.4);
    carve('M-23 13Q-20 -2 -12 -12C-5 -22 -7 -29 5 -31Q14 -33 19 -24L24 -20 17 -13 14 -12 16 -5 13 -7C17 4 8 17 -2 17Q-11 17 -15 10Z',ink,gold,1.65);
    carve('M-1 -19Q7 -28 18 -23L19 -18 11 -13 13 -9 6 -12 6 -7 -3 -12Z',cream,null);
    carve('M16 -23Q30 -22 34 -13Q30 -15 22 -13L15 -15 11 -19Z',ink,gold,1.25);
    cut('M16 -17Q22 -18 30 -15',gold,1.2);
    carve('M2 -22L14 -21Q10 -14 6 -18Z',ink,null);
    disc(9.2,-19.8,1.35,gold);
    cut('M1 -25Q9 -29 14 -24',red,1.5);
    carve('M-10 -14C-26 -10 -28 -1 -34 8L-28 7 -32 17 -22 13 -23 20C-11 14 2 8 2 -5Q2 -13 -10 -14Z',ink,gold,1.65);
    carve('M-25 3Q-15 -12 -6 -10Q3 -6 -9 2L-8 -2 -17 4 -15 0Z',cream,null);
    cut('M-25 11L-14 5M-18 13L-8 6M6 -5Q11 3 2 10',gold,1.45);
    // A tiny funeral bell hangs clear of the bird's breast.
    cut('M28 -14L26 -3',ink,1.65);
    disc(26,-2,2,cream,ink,1.35);
    disc(26,13,2.6,ink,gold);
    carve('M18 11C22 8 19 0 26 0S30 7 34 11Z',ink,gold,1.4);
    cut('M21 9H31M28 3L29 7',cream,1.2);
    jewel(-21,-22,2.5,6.2);
    jewel(-29,-13,1.65,3.2);
  }

  function axe() {
    // One haft passes through both blades. The crescent hollows separate
    // the polished cutting edges from the darker cheeks of the axe.
    carve('M-4 -16H4V28L6 32 0 38 -6 32 -4 28Z',ink,gold,1.65);
    carve('M-2 2H2V28H-2Z',red,null);
    for(let y=5;y<26;y+=5)cut('M-3 '+y+'l6 -3',gold,1.65);
    cut('M-5 27H5',ink,2.4);
    jewel(0,32,2.1,3.3,gold);
    pair(()=>{
      carve('M3 -16C12 -13 20 -18 24 -28C37 -18 38 3 26 16Q23 2 5 -2Z',ink,gold,1.7);
      carve('M7 -13Q19 -14 23 -21C30 -11 31 -4 26 8Q20 0 7 -4Z',red,null);
      cut('M25 -22Q35 -7 27 10M8 -11Q17 -12 21 -16M10 -5Q21 -2 25 4',gold,1.25);
      carve('M9 -9L19 -12 24 -9 20 -6 12 -7Z',cream,null);
      jewel(19,-9,2.4,2.1);
      disc(25,-3,1.2,ink);
      jewel(14,16,1.6,4.5);
    });
    carve('M0 -38L6 -25 4 -19H7V0L0 5 -7 0V-19H-4L-6 -25Z',ink,gold,1.65);
    carve('M0 -34L3 -25 0 -21Z',cream,null);
    cut('M-5 -17H5M-5 -1H5',cream,1.3);
    jewel(0,-9,4.6,7,gold);
    jewel(0,-9,2.6,4.5);
  }

  function lancet() {
    // Pointed stonework, a six-petal rose and three recessed lancets.
    carve('M-23 23V-1Q-23 -20 0 -38Q23 -20 23 -1V23Z',ink,gold,1.7);
    carve('M-19 22V-1Q-19 -17 0 -32Q19 -17 19 -1V22Z',cream,gold,1.1);
    pair(()=>{
      carve('M22 -8L27 -18 30 -8 28 -6V14L31 18H22Z',ink,gold,1.35);
      cut('M25.5 -7V12M23 14H29',cream,1.5);
      cut('M22 -3Q16 -3 11 -8M19 5L10 -1',ink,1.7);
      carve('M8 19V9Q8 4 13 1Q18 4 18 9V19Z',ink);
      carve('M11 18V9L13 6 15 9V18Z',red,null);
      cut('M13 10V16',cream,1.6);
    });
    carve('M-7 22V9Q-7 3 0 -2Q7 3 7 9V22Z',ink,gold,1.4);
    carve('M-4.3 20V9Q-4 6 0 3Q4 6 4.3 9V20Z',cream,null);
    cut('M0 7V18M-3 11H3',ink,1.9);
    disc(0,-13.5,12,ink,gold,1.5);
    disc(0,-13.5,9.7,cream,null);
    for(let i=0;i<6;i++){
      turn(0,-13.5,i*Math.PI/3,1,1,()=>carve('M0 -9Q5 -5 0 -2Q-5 -5 0 -9Z',ink,null));
    }
    disc(0,-13.5,2.7,red,gold,1.1);
    jewel(0,-29,1.7,3,ink);
    carve('M-27 21H27L23 26H-23Z',ink,gold,1.4);
    cut('M-20 23.5H20',cream,1.1);
    pair(()=>carve('M5 27H19L10 32Z',red,gold,1));
    jewel(0,31,4.2,7.5);
  }

  const dies={'翼骷髅':wings,'荆棘圣心':heart,'燃灯圣经':book,'守夜之眼':eye,
    '断链铁拳':fist,'报丧鸦':raven,'双刃战斧':axe,'圣堂花窗':lancet};
  if(!Object.hasOwn(dies,name))return;
  c.save();
  try {
    c.lineCap='round'; c.lineJoin='round'; c.setLineDash([]);
    // Relief is engraved into the paths. Reapplying the caller's outer shadow
    // to every tiny recess would obscure the fine cuts on a reduced seal.
    c.shadowColor='transparent';
    dies[name]();
  } finally { c.restore(); }
}
