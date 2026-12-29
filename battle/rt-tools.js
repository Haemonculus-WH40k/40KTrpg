/* Each tool reads the same RT tables as the portal. These are GM rulings,
   separate from the mutable encounter and the pending attack. */
window.RTTools=(()=>{
  'use strict';
  const tables=window.tableLibrary.concat(window.PowerIndex?.tables()||[]);
  const table=k=>tables.find(t=>t.key===k);
  const link=(t,label=t.title)=>'<a target="_blank" rel="noopener" href="../tables/?system='+(isDW?'deathwatch':'roguetrader')+'&amp;id='+encodeURIComponent(t.id)+'">'+esc(label)+' ↗</a>';
  const header=(title,links)=>'<div class="line rtToolHead"><h2>'+title+'</h2><div class="cluster">'+links+'</div></div>';
  const submit=label=>'<button class="primary">'+label+'</button>';
  const output=id=>'<div class="rtResult" role="status" id="'+id+'"></div>';
  const roll=id=>str(id)===''?die():num(id);
  const name=(prefix,desc='检定人')=>pick(prefix+'Who',desc,[...state.units.map(u=>[u.id,u.name]),[0,'自填']],active()?.id||0,'double');
  const will=prefix=>field(prefix+'Base',prefix==='psy'?'意志 / 技能值':'意志',active()?.wp??30);
  const hint='<p class="note">骰点留空自动掷骰，00 请填 100。结果供 GM 裁定，角色状态由你调整。</p>';
  function result(t,n){
    // Rows such as 01–05, 100, 00 or 171+ all begin at a lower bound.
    const row=t.rows.slice(1).reverse().find(([s])=>n>=(parseInt(s,10)||100));
    if(!row)return '<p>超出表格范围，请查阅原表。</p>';
    return '<p><b>'+esc(t.title)+'　'+n+' 〔'+esc(row[0])+'〕</b></p><p>'+esc(row.slice(1).join(' · '))+'</p>';
  }
  function testText(t,automatic=false){
    const ok=!automatic&&t.ok;
    return '<div class="line"><strong class="'+(ok?'rtPass':'rtFail')+'">'+(automatic?'91+ 自动失败':ok?'通过 · 成功度 '+t.dos:'失败 · 失败度 '+t.dof)+'</strong><span>d100　'+t.roll+'　/　检定值 '+t.target+'</span></div>';
  }
  function watch(formId,outId,calc,update){
    const form=$(formId);
    form.oninput=()=>{$(outId).replaceChildren();update?.();};
    form.onsubmit=e=>{e.preventDefault();$(outId).innerHTML=calc();};
    update?.();
  }
  function bindActor(prefix){
    $(prefix+'Who').onchange=()=>{
      const u=find(num(prefix+'Who'));
      if(u)$(prefix+'Base').value=u.wp;
    };
  }
  const allCrit=()=>tables.filter(t=>t.key==='critical');
  function critical(host){
    const list=allCrit();
    const choices=k=>[...new Set(list.map(t=>t[k]))].map(x=>[x,x]);
    const u=state.units.find(x=>x.hp<0)||active();
    host.innerHTML=header('累计致命伤',isDW?DWCombat.book('0008-s04','致命伤规则'):bookRef(111,'致命伤规则'))+
      '<form id="critForm">'+grid(name('crit','受伤者')+field('critValue','累计致命伤',Math.max(0,-(u?.hp||0)),0,9999)+
        pick('critType','伤害类型',choices('damage'),'能量')+pick('critPart','命中部位',choices('limb'),'躯干'))+'</form>'+
      '<p class="note">从承伤负值读取累计致命伤。可改填本次受击后的总值，10 及以上查最后一行。查表不会重复扣血。</p>'+output('critOut');
    $('critWho').value=u?.id||0;
    function show(){
      if(!$('critForm').checkValidity())return $('critOut').replaceChildren();
      const t=list.find(t=>t.damage===str('critType')&&t.limb===str('critPart'));
      const reduction=isDW?DWSquad.effects(find(num('critWho'))).critical||0:0;
      const level=Math.max(1,num('critValue')-reduction);
      $('critOut').innerHTML=(num('critValue')?(reduction?'<p>坚忍典范 · 查表等级 −'+reduction+'，按 '+level+' 查表，累计值不变。</p>':'')+result(t,level):'<p>当前没有累计致命伤。</p>')+link(t,'查看整表');
    }
    $('critForm').oninput=e=>{
      if(e.target.id==='critWho')$('critValue').value=Math.max(0,-(find(num('critWho'))?.hp||0));
      show();
    };
    $('critForm').onsubmit=e=>e.preventDefault();
    show();
  }
  function previewCritical(index,hp,id){
    window.rtNavigate('critical');
    const t=isDW?allCrit().find(row=>row.damage===index.damage&&row.limb===index.limb):allCrit().find(row=>row.id==='core-bookmark111-'+index);
    if(!t)return;
    $('critWho').value=id;
    $('critType').value=t.damage;
    $('critPart').value=t.limb;
    $('critValue').value=hp;
    $('critValue').dispatchEvent(new Event('input',{bubbles:true}));
  }
  function fear(host){
    const ranks=table('fear').rows.slice(1).map(([k,m])=>[Number(m.replace(/[()]/g,'').replace(/[–−]/g,'-')),k+'　'+m]);
    host.innerHTML=header('恐惧检定',bookRef(137,'恐惧规则')+link(table('shock')))+
      '<form id="fearForm">'+grid(name('fear')+will('fear')+pick('fearRank','恐惧等级',ranks,0)+
        pick('fearScene','场景',[['combat','战斗中'],['other','非战斗']],'combat')+
        field('fearMod','其他修正',0,-200,200)+rollField('fearRoll','检定 d100')+rollField('shockRoll','震愕 d100'))+
        '<div class="rtToolFoot">'+hint+submit('检定恐惧')+'</div></form>'+output('fearOut');
    bindActor('fear');
    watch('fearForm','fearOut',()=>{
      const t=E.test(num('fearBase'),num('fearRank')+num('fearMod'),roll('fearRoll'));
      let html=testText(t);
      if(t.ok)return html+'<p>可继续正常行动。</p>';
      if(str('fearScene')==='other')return html+'<p>在恐惧来源附近，需要集中注意力的检定 −10。'+(t.dof>=3?'失败至少 30 点，另获 1d5 点错乱。':'')+'</p>';
      const d=roll('shockRoll');
      return html+'<p>震愕 d100　'+d+' + '+t.dof+' × 10</p>'+result(table('shock'),d+10*t.dof);
    },()=>{$('shockRoll').disabled=str('fearScene')!=='combat';});
  }
  function psy(host){
    const ph=table('phenomena'),per=table('perils');
    host.innerHTML=header('灵能聚焦',bookRef(42,'使用灵能')+link(ph)+link(per))+
      '<form id="psyForm">'+grid(name('psy')+will('psy')+field('psyRating','灵能等级 PR',3,1,30)+
        pick('psyKind','灵能者',[['bound','认证 / 星语者'],['rogue','变节 / 巫师']],'bound')+
        pick('psyLevel','施放强度',[['half','束缚'],['full','自由'],['push','引导']],'full')+
        field('psyPush','引导加级',1,1,3)+field('psyMod','其他检定修正',0,-200,200)+
        rollField('psyRoll','聚焦 d100')+rollField('phenRoll','现象 d100')+rollField('perilRoll','事故 d100')+
        field('phenMod','额外现象修正',0,-200,200))+
      disclosure('多重维持、特殊加值与规则裁定',grid(field('psyKeep','同时维持总数',1,1,30)+field('psyExtra','额外有效 PR',0,-30,30)+
        pick('psyRule','变节灵能者的现象修正',[['table','表 6-1 · 自由 +5/级，引导 +10/加级'],['text','聚焦正文 · 自由 +0，引导 +5/加级']],'table','double'))+
        '<p>多重维持时，有效 PR 减去维持总数，现象每多维持一项 +10。额外 PR 由 GM 输入，注意同类加值只取最高。变节者的现象修正在英文核心表 6-1 和勘误聚焦正文中有差异，默认用表中分项。</p>')+
      '<div class="rtToolFoot"><div id="psyHint"></div>'+submit('聚焦检定')+'</div>'+hint+'</form>'+output('psyOut')+
      '<p class="note">对抗检定还须比至少一位对手取得更多成功度。具体能力的特例和后续效果由 GM 判定。</p>';
    bindActor('psy');
    function stats(d){
      const level=str('psyLevel');
      return {level,...E.focusPower({level,rating:num('psyRating'),push:num('psyPush'),
        keep:num('psyKeep'),extra:num('psyExtra'),modifier:num('psyMod'),phenomena:num('phenMod'),
        renegadeTable:str('psyKind')==='rogue'&&str('psyRule')==='table'},d)};
    }
    watch('psyForm','psyOut',()=>{
      const d=roll('psyRoll'),{level,pr,bonus,mod,trigger,autoFail}=stats(d);
      if(pr<1)return '<p>有效 PR 不足 1，无法维持此能力。</p>';
      const t=E.test(num('psyBase'),bonus,d);
      let html=testText(t,autoFail);
      if(!trigger)return html+'<p>未触发灵能现象。</p>';
      const p=roll('phenRoll'),n=Math.max(1,p+mod);
      html+='<p>'+(level==='push'?'引导':'对子')+'触发现象　'+p+' '+sign(mod)+'</p>'+result(ph,n);
      return html+(n>=75?result(per,roll('perilRoll')):'');
    },()=>{
      const push=$('psyPush');
      push.max=str('psyKind')==='rogue'?4:3;
      if(+push.value>+push.max)push.value=push.max;
      push.disabled=str('psyLevel')!=='push';
      const {level,pr,bonus,mod}=stats();
      $('psyHint').textContent=pr<1?'有效 PR 不足 1':'有效 PR '+pr+'　检定值 '+E.test(num('psyBase'),bonus,1).target+'　'+
        (level==='half'?'不触发现象':(level==='full'?'对子触发':'必触发')+' · 现象修正 '+sign(mod));
      for(const id of ['phenRoll','perilRoll','phenMod'])$(id).disabled=level==='half';
    });
  }
  function dice(host){
    host.innerHTML=header('骰台','<a href="../tables/?system='+(isDW?'deathwatch':'roguetrader')+'" target="_blank" rel="noopener">完整速查 ↗</a>')+
      '<div class="cluster rtQuick">'+[5,10,100].map(s=>'<button data-die="'+s+'">掷 d'+s+'</button>').join('')+'</div>'+
      '<form id="diceForm">'+grid(field('diceCount','颗数',1,1,100)+field('diceSides','面数',100,2,1000)+field('diceMod','总值修正',0,-9999,9999)+submit('掷骰'))+
      '<label>手动骰点（可选）<input id="diceManual" maxlength="600" placeholder="留空自动掷骰。多颗以逗号或空格分隔"></label></form>'+
      output('diceOut')+'<div class="line"><h3>本次掷骰</h3>'+btn('diceClear','清空记录')+'</div><ol id="diceLog"></ol>'+
      '<div class="rtToolHead line"><h2>战斗查表</h2><input id="tableQuery" type="search" aria-label="检索战斗表" placeholder="搜索表名、动作或效果"></div>'+
      '<div id="tableMatches"></div>';
    const manual=$('diceManual');
    function record(n,s,mod,values){
      const rolls=values||diceList(n,s);
      const entry=n+'d'+s+(mod?sign(mod):'')+' = '+(sum(rolls)+mod)+(values?'　手填':'')+(n>1||mod?'　〔'+rolls.join(' · ')+'〕':'');
      $('diceOut').textContent=entry;
      const li=document.createElement('li');
      li.textContent=entry;
      const log=$('diceLog');
      log.prepend(li);if(log.childElementCount>20)log.lastChild.remove();
    }
    host.querySelectorAll('[data-die]').forEach(b=>b.onclick=()=>record(1,+b.dataset.die,0));
    $('diceClear').onclick=()=>{$('diceOut').replaceChildren();$('diceLog').replaceChildren();};
    $('diceForm').oninput=()=>manual.setCustomValidity('');
    $('diceForm').onsubmit=e=>{
      e.preventDefault();
      const n=num('diceCount'),s=num('diceSides'),x=manual.value.trim();
      const rolls=x?x.split(/[,，、\s]+/):null;
      if(rolls&&(rolls.length!==n||rolls.some(r=>!/^\d+$/.test(r)||+r<1||+r>s))){
        manual.setCustomValidity('请填 '+n+' 个 1 至 '+s+' 的整数。');manual.reportValidity();return;
      }
      record(n,s,num('diceMod'),rolls?.map(Number));
    };
    function lookup(){
      const q=str('tableQuery').trim().toLowerCase();
      $('tableMatches').innerHTML=tables.map(t=>{
        const full=t.title.toLowerCase().includes(q);
        const rows=t.rows.slice(1).filter(r=>full||r.join(' ').toLowerCase().includes(q));
        if(!rows.length)return '';
        return disclosure(esc(t.title)+'　·　'+rows.length,
          link(t,'前往速查')+'<table><thead><tr>'+t.rows[0].map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+
          rows.map(r=>'<tr>'+r.map(c=>'<td>'+esc(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'+
          (t.note?'<p class="note">'+esc(t.note)+'</p>':''),!!q&&rows.length<=6);
      }).join('')||'<p class="note">未找到匹配项。</p>';
    }
    $('tableQuery').oninput=lookup;
    lookup();
  }
  return {result,link,table,roll,header,testText,output,submit,draw:(view,host)=>({critical,psy,fear,dice})[view](host),previewCritical};
})();
