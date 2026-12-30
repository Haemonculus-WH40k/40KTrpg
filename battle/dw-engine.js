/* DW01 ch. V, VI, VIII and XIII. The shared kernel has no character state.
   All rolls are inputs, including any extra dice used in the preview. */
(function(scope){
  'use strict';
  const {test,dice,hitLocation,part,region,jam,range,wounds}=scope.RTEngine;
  function focusPower({rating,level,push=0,keep=0,modifier=0,phenomena=0},roll){
    const doubles=roll===100||roll%11===0;
    const pr=(level==='half'?Math.ceil(rating/2):rating+(level==='push'?push:0))-(keep>=2?keep:0);
    return {pr,bonus:pr*5+modifier,autoFail:roll>=91,mod:phenomena+(keep>=2?10*keep:0),
      trigger:pr>0&&(level==='push'||level==='full'&&doubles),fatigue:level==='push'&&doubles};
  }
  function attack({w,base,mod,roll,mode,untrained,reliability=10,immune,degree=0,scatter=false,storm=false}){
    const burst=mode==='semi'||mode==='full',rule=jam(w,burst,untrained);
    // The weapon oath ignores the jam, not the automatic miss (DW01 p.249).
    const failed=roll>=rule.at;
    const t=test(base,mod,roll),ok=t.ok&&!failed;
    const dos=ok?t.dos+degree:0;
    const hits=!ok?0:((burst?Math.min(w[mode],1+Math.floor(dos/(mode==='semi'?2:1))):1)
      +(scatter?Math.floor(dos/2):0))*(storm?2:1);
    return {...t,ok,dos,hits,failed,jammed:failed&&!rule.immune&&!immune&&!rule.heat&&(!rule.reliable||reliability===10),heat:failed&&rule.heat};
  }
  function damage({rolls,tearing=false,proven=1,dos=0,bonus=0,furyAt=10}){
    const kept=rolls.slice().sort((a,b)=>a-b);
    if(tearing&&kept.length>1)kept.shift();
    const fury=kept.some(x=>x>=furyAt);
    const adjusted=kept.map(x=>Math.max(x,proven));
    adjusted[0]=Math.max(adjusted[0],dos);
    return {kept,adjusted,fury,power:adjusted.reduce((a,b)=>a+b,bonus)};
  }
  function soak({temp=0,hp,grit,half,...args}){
    const raw=wounds({...args,hp,grit:false});
    if(half)raw.loss=Math.ceil(raw.loss/2);
    const absorbed=Math.min(temp,raw.loss);
    const net=raw.loss-absorbed;
    const crit=Math.max(0,net-Math.max(0,hp));
    const loss=net-(grit?Math.floor(crit/2):0);
    return {...raw,absorbed,loss,hp:hp-loss,temp:temp-absorbed};
  }
  scope.DWEngine={test,dice,hitLocation,part,region,jam,range,focusPower,attack,damage,soak};
})(typeof window==='object'?window:globalThis);
