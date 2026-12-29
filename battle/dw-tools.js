/* DW01 pp. 185–188 & 277–278. Reuse the same Chinese lookup library as
   the portal, including the corrected Fear / Focus Power exception. */
window.DWTools=(()=>{
  'use strict';
  const {result,link,table,roll,header,testText,output,submit}=RTTools;
  const who=(id,u)=>pick(id,'检定角色',[...state.units.map(v=>[v.id,v.name]),[0,'自填']],u?.id||0,'double');
  const bonus=fieldId=>field(fieldId,'GM 修正',0,-200,200);
  function psy(host,u=active()){
    const fx=DWSquad.effects(u),powers=u?.powers||[],ph=table('phenomena'),peril=table('perils');
    host.innerHTML=header('聚焦灵能',btn('dwFindPower','查此灵能')+DWCombat.book('0006','灵能规则')+link(ph)+link(peril))+
      '<form id="dwPsyForm">'+grid(who('psyWho',u)+field('psyBase','意志 WP',u?.wp??40)+field('psyRating','基础 PR',u?.pr??3,0,30)+
      (powers.length?pick('powerName','已知灵能',powers.map((v,i)=>[i,v]),0,'double'):txt('powerName','灵能名称（可选）','','double',false))+
      pick('psyLevel','出力', [['half','抑制 · PR 减半'],['full','正常 · 同点触发'],['push','推力 · 必定触发']],'full')+
      field('psyPush','推力增加 PR',3,1,3)+bonus('psyMod')+rollField('psyRoll','聚焦 d100')+
      field('psyKeep','同时维持总数',0,0,20)+tick('psyScale','每点 PR +5',true))+
      disclosure('对抗检定与自填现象骰',grid(tick('opposed','对抗意志')+field('oppWP','对手 WP',40)+bonus('oppMod')+
      rollField('oppRoll','对抗 d100')+rollField('phenRoll','灵能现象 d100')+field('phenMod','现象修正',0,-100,100)+rollField('perilRoll','险象 d100')))+
      '<div class="line sub"><strong id="psyGoal"></strong>'+submit('聚焦检定')+'</div></form>'+output('psyResult')+
      '<p class="note">抑制向上取整。推力同点另加 1 疲劳。维持两项以上时每项 PR 减去维持总数，现象骰每项加 10。每轮维持需半动作。聚焦不受单人模式的恐惧惩罚。按灵能说明选择是否加入 PR 加值与对抗，持续效果由 GM 记录。</p>';
    $('dwFindPower').onclick=()=>PowerIndex.lookup(powers.length?powers[num('powerName')]:str('powerName'));
    const check=r=>{
      const f=E.focusPower({rating:num('psyRating'),level:str('psyLevel'),push:num('psyPush'),keep:num('psyKeep'),phenomena:num('phenMod'),modifier:num('psyMod')+fx.will},r);
      const t=E.test(num('psyBase'),f.bonus-(yes('psyScale')?0:f.pr*5),r);
      return {f,t};
    };
    function update(){
      $('psyPush').disabled=str('psyLevel')!=='push';
      const {f,t}=check(1);$('psyResult').replaceChildren();
      $('psyGoal').textContent='有效 PR '+f.pr+'　检定值 '+t.target+(fx.will?'　含誓言 +'+fx.will:'');
    }
    $('psyWho').onchange=()=>psy(host,find(num('psyWho'))||null);
    $('dwPsyForm').oninput=update;update();
    $('dwPsyForm').onsubmit=e=>{
      e.preventDefault();
      const {f,t}=check(roll('psyRoll'));
      if(f.pr<1){$('psyResult').textContent='有效 PR 不足 1，无法显现或维持。';return;}
      const ok=t.ok&&!f.autoFail;
      let line=testText(t,f.autoFail);
      if(yes('opposed')&&ok){
        const opp=E.test(num('oppWP'),num('oppMod'),roll('oppRoll'));
        line+='<p>对手掷出 '+opp.roll+' / '+opp.target+' · '+(opp.ok?'成功度 '+opp.dos:'失败')+
          (!opp.ok||t.dos>opp.dos?'，灵能生效。':'，未胜过对手，灵能无效。')+'</p>';
      }
      if(f.fatigue)line+='<p class="warn">推力同点 · 获得 1 点疲劳。</p>';
      if(f.trigger){
        const n=roll('phenRoll')+f.mod;
        line+=result(ph,Math.max(1,n));
        if(n>=75)line+=result(peril,roll('perilRoll'));
      }else line+='<p>未引发灵能现象。</p>';
      $('psyResult').innerHTML=line;
    };
  }
  function fear(host,u=active()){
    const shock=table('shock'),marine=u?.kind==='marine',team=marine&&u.mode==='squad',solo=marine&&!team,horde=u?.kind==='horde';
    const leader=team?DWSquad.leader():null,v=team?leader:u,fx=DWSquad.effects(v);
    const immune=DWSquad.effects(u).fearless;
    host.innerHTML=header('恐惧与震惊',link(table('fear'))+link(shock))+
      '<form id="dwFearForm">'+grid(who('fearWho',u)+pick('fearLevel','恐惧等级',[[1,'1 · 不安'],[2,'2 · 恐惧'],[3,'3 · 惊恐'],[4,'4 · 魂飞魄散']],1)+tick('fearHorde','来源为集群')+
      (solo?'':field('fearBase',team?'队长 WP':'意志 WP',v?.wp??30)+bonus('fearMod')+rollField('fearRoll','检定 d100')+(!team&&!horde?rollField('shockRoll','震惊 d100'):'')))+
      '<div class="stats" id="fearGoal"></div>'+(solo?'':submit(horde?'检定并更新集群':'恐惧检定'))+'</form>'+output('fearResult')+
      '<p class="note">同轮只看最强恐惧来源。战斗兄弟不查普通震惊表。小队每次遭遇同一恐惧来源只结算一次凝聚力损害，勘误指定按表 9–6 修正队长检定。集群作为受检方时加当前规模。特殊免疫与脱战效果由 GM 裁定。</p>';
    function calculate(r){
      const level=num('fearLevel')+Number(yes('fearHorde'));
      const mod=num('fearMod')+fx.will+fx.resist;
      const t=E.test(num('fearBase'),mod-10*(level-1)+(horde?u.hp:0),r);
      return {level,mod,t};
    }
    function update(){
      $('fearResult').replaceChildren();
      const {level,t}=calculate(1);
      $('fearGoal').textContent=immune?'进入战砧 · 此成员免疫恐惧。若队内其他成员受影响，选择该成员再检定。':solo?'单人模式 · 威胁附近的意志检定 −'+level*10+'，聚焦灵能除外。无需另掷恐惧。':
        (team?'小队模式 · 队长 '+(v?.name||'未指定')+' · 失败损失 '+level+' 凝聚力':horde?'集群 · 失败时溃散':'普通单位 · 战斗中失败查震惊')+
        '　检定值 '+t.target+(level>4?' · 超出难度表，请 GM 裁定':'');
    }
    $('fearWho').onchange=()=>fear(host,find(num('fearWho'))||null);
    $('dwFearForm').oninput=update;update();
    if(immune)$('dwFearForm').querySelector('button').disabled=true;
    $('dwFearForm').onsubmit=e=>{
      e.preventDefault();if(solo||immune)return;
      const {level,mod,t}=calculate(roll('fearRoll'));
      if(team&&!v){$('fearResult').textContent='请先在小队面板指定队长。';return;}
      if(horde){
        let message;
        change(()=>{message=u.name+' · '+DWHorde.fear(u,t.roll,Math.min(4,level),mod+num('fearBase')-u.wp);log(message);});
        report(message);return;
      }
      $('fearResult').innerHTML=testText(t)+(t.ok?'':team?btn('fearTake','扣除 '+level+' 凝聚力','gold'):result(shock,roll('shockRoll')+10*t.dof));
      if($('fearTake'))$('fearTake').onclick=()=>{
        const msg=v.name+' · 恐惧检定 '+t.roll+' / '+t.target+'，凝聚力 −'+level;
        change(()=>{DWSquad.loss(level,'恐惧');log(msg);});report(msg);
      };
    };
  }
  return {draw:(view,host)=>(view==='psy'?psy:fear)(host)};
})();
