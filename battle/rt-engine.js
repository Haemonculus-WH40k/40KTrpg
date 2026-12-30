/* Rogue Trader core chapters VI, VIII–X and Errata v1.4. Deterministic resolution:
   rolling and committing state are separate steps in the terminal. */
(function (scope) {
  'use strict';
  const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
  const test=(base,bonus,roll)=>{
    const target=base+cap(bonus,-60,60);
    const ok=roll<=target;
    return {target,roll,ok,dos:ok?Math.floor((target-roll)/10):0,dof:ok?0:Math.floor((roll-target)/10)};
  };
  // Core pp. 157–158, table 6-1 and Errata v1.4 p. 4. For renegades the
  // table and Focus Power prose differ. Expose the adjudication to the GM.
  function focusPower({level,rating,push=0,keep=1,extra=0,renegadeTable=false,
                       modifier=0,phenomena=0},roll){
    const boost=level==='push'?push:0, sustained=keep>1?keep:0;
    const pr=(level==='half'?Math.ceil(rating/2):rating+boost)+extra-sustained;
    const risk=boost?boost*(renegadeTable?10:5):renegadeTable?5*pr:0;
    const mod=risk+10*Math.max(0,keep-1)+phenomena;
    const doubles=roll===100||roll%11===0;
    const trigger=pr>0&&(level==='push'||(level==='full'&&doubles));
    return {pr,bonus:pr*5+modifier,mod,trigger,autoFail:roll>=91};
  }
  const hitLocation=n=>{
    const r=(n%10)*10+Math.floor((n%100)/10)||100;
    return r<=10?'head':r<=20?'rightArm':r<=30?'leftArm':r<=70?'body':r<=85?'rightLeg':'leftLeg';
  };
  const region=p=>p.endsWith('Arm')?'arm':p.endsWith('Leg')?'leg':p;
  const sequence={
    head:['head','head','arm','body','arm','body'],
    arm:['arm','arm','body','head','body','arm'],
    body:['body','body','arm','head','arm','body'],
    leg:['leg','leg','body','arm','head','body']
  };
  function part(first,i) {
    const hit=sequence[region(first)][Math.min(i,5)];
    return hit===region(first)?first:hit;
  }
  function dice(expr) {
    const m=/^(\d{1,2})d(5|10)([+-]\d{1,3})?$/i.exec(String(expr).replace(/\s/g,'').replace(/[−–]/g,'-'));
    return m&&+m[1]>0&&+m[1]<=20?{n:+m[1],s:+m[2],add:+(m[3]||0)}:null;
  }
  function range(w,d,engaged=false) {
    if(w.melee||!w.range||engaged)return 0;
    if(d>4*w.range)return null;
    if(!engaged&&d<=2&&(w.range/2>=3||d<=w.range/2-1))return 30;
    return d<w.range/2?10:d>w.range*3?-30:d>w.range*2?-10:0;
  }
  function jam(w,burst,untrained=false) {
    const q=w.qualities;
    if(w.melee||w.category==='投掷')return {at:101};
    if(w.grade===2)return {at:/过热|overheats|不可靠|unreliable/i.test(q)||untrained?91:burst?94:96,immune:true};
    if(/过热|overheats/i.test(q))return {at:91,heat:true};
    if(w.grade===-1||untrained||/不可靠|unreliable/i.test(q))return {at:91};
    return {at:burst?94:96,reliable:w.grade===1&&!w.cancelUnreliable||/可靠|reliable/i.test(q)};
  }
  function strike({w,mode,base,mod,roll,shots=1,reliability=10,untrained=false,addedDegree=false}) {
    const burst=['semi','full'].includes(mode);
    const rule=jam(w,burst,untrained);
    const failed=roll>=rule.at;
    const heat=failed&&rule.heat;
    const jammed=failed&&!rule.immune&&!heat&&(!rule.reliable||reliability===10);
    const check=test(base,mod,roll);
    const ok=!failed&&check.ok;
    const dos=ok?check.dos+Number(addedDegree):0;
    const hits=ok?(burst?Math.min(shots,w[mode],1+Math.floor(dos/(mode==='semi'?2:1))):1):0;
    return {...check,dos,ok,heat,jammed,failed,hits};
  }
  // One penetration pool per hit. Apply it to cover first, then worn armour.
  function wounds({power,ap,tb,pen,cover=0,hp,grit=false}) {
    const shield=Math.max(0,cover-pen);
    const plate=Math.max(0,ap-Math.max(0,pen-cover));
    const net=Math.max(0,power-shield-plate-tb);
    const critical=Math.max(0,net-Math.max(0,hp));
    const loss=net-(grit?Math.floor(critical/2):0);
    return {loss,shield,plate,breach:cover>0&&power>shield,hp:hp-loss};
  }

  // Strategic turns. Angles are clockwise from north. Side arcs own ties.
  const large=ship=>/巡洋|战列|战舰|cruiser|battleship/i.test(ship.kind);
  function arc(angle) {
    const n=(angle%360+360)%360;
    return n<45||n>315?'prow':n<=135?'starboard':n>=225?'port':'aft';
  }
  function bears(ship,mount,side) {
    return mount==='keel'||mount===side||
      ((mount==='dorsal'||mount==='prow'&&large(ship))&&side!=='aft');
  }
  function relative(a,b) {
    const x=b.x-a.x,y=b.y-a.y;
    const theta=Math.atan2(x,-y)*180/Math.PI;
    return {distance:Math.round(Math.hypot(x,y)*1000)/1000,side:arc(theta-a.heading),facing:arc(theta+180-b.heading)};
  }
  function move(ship,distance,angle,first=distance) {
    const p={x:ship.x,y:ship.y,heading:ship.heading};
    function forward(n) {
      const a=p.heading*Math.PI/180;
      p.x+=Math.sin(a)*n;p.y-=Math.cos(a)*n;
    }
    forward(first);
    p.heading=(p.heading+angle+360)%360;
    forward(distance-first);
    return p;
  }
  function status(s) {
    const crippled=s.hp<=0||s.crew<20;
    const disabled=s.crew<=0;
    const severe=s.morale<10?-10:0;
    return {crippled,disabled,
      speed:Math.max(0,Math.ceil((s.speed+severe)/(crippled?2:1))),
      manoeuvre:s.manoeuvre+severe-(s.crew<50?10:0)-(s.morale<40?10:0)-(crippled?10:0)+(s.helmBoost||0),
      detection:s.detection+severe-(crippled?10:0)+(s.detectBoost||0),
      gunnery:(s.gunnery||0)-(s.morale<40?10:s.morale<60?5:0)+(s.evasion||0),
      command:s.morale<10?-30:s.morale<50?-15:s.morale<80?-5:0,
      repairs:s.crew<10?-25:s.crew<60?-5:0};
  }
  function voidShot(s,w,dist,bs,mod,roll) {
    const stats=status(s);
    if(dist>2*w.range)return null;
    const shift=dist<=w.range/2?10:dist>w.range?-10:0;
    const t=test(bs,stats.gunnery+mod+shift,roll);
    const strength=stats.crippled?Math.ceil(w.strength/2):w.strength;
    const hits=t.ok?Math.min(strength,1+Math.floor(t.dos/(w.kind==='lance'?3:1))):0;
    return {...t,shift,hits,crit:hits>0&&w.crit>0&&t.dos>=w.crit};
  }
  // Inputs in GM-selected impact order. Only batteries in a declared salvo
  // pool damage. Void shields are scoped to ONE attacking ship's shooting.
  function volley(attacks,defender,armor,combine) {
    let shields=defender.shields;
    const hits=attacks.map(a=>{
      const blocked=Math.min(shields,a.hits);
      shields-=blocked;
      return {...a,blocked,through:a.hits-blocked};
    });
    const groups=[];
    let salvo;
    for(const hit of hits) {
      const lance=hit.w.kind==='lance';
      if(lance){
        for(let i=0;i<hit.through;i++)groups.push({members:[{...hit,through:1,offset:i}],lance:true,crit:i===0&&hit.crit});
        if(!hit.through)groups.push({members:[hit],lance:true,crit:hit.crit});
      } else if(combine) {
        if(!salvo){salvo={members:[],crit:false};groups.push(salvo);}
        salvo.members.push(hit);
        salvo.crit=salvo.crit||hit.crit;
      } else groups.push({members:[hit],crit:hit.crit});
    }
    return {hits,shields,groups:groups.map(g=>({...g,armor:g.lance?0:armor}))};
  }
  function hullDamage(target,groups) {
    let {hp,crew,morale}=target;
    const events=groups.map(g=>{
      const past=Math.max(0,g.power-g.armor);
      const critical=hp<=0||crew<20?past:0;
      const lost=Math.min(hp,Math.max(g.crit?1:0,past));
      hp-=lost;
      crew=Math.max(0,crew-lost);
      morale=Math.max(0,morale-lost);
      return {lost,critical,past};
    });
    return {hp,crew,morale,events};
  }
  scope.RTEngine={test,focusPower,dice,hitLocation,region,part,range,jam,strike,wounds,large,arc,bears,relative,move,status,voidShot,volley,hullDamage};
})(typeof window==='object'?window:globalThis);
