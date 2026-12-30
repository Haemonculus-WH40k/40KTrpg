// Black Crusade Core pp. 75, 206–211, 268, 289–308. BCP01 errata v1.0 pp. 4–6.
'use strict';
const BCChaos=(()=>{
  const modes={chaos:['恶名与堕落','INFAMY'],gifts:['诸神的赠礼','GIFTS OF THE GODS'],powers:['灵能速查','THE WARP'],requisition:['获取与交易','ACQUISITION'],compact:['战帮契约','COMPACTS']};
  const patrons={'恐虐':'khorne','纳垢':'nurgle','色孽':'slaanesh','奸奇':'tzeentch'};
  const gods=Object.keys(patrons);
  const table=id=>globalThis.BC_TABLES.find(t=>t.id===id);
  const cap=a=>Math.max(0,Math.floor(a.infamy/10));
  const tier=a=>a.corruption>=61?3:a.corruption>=21?2:1;
  const ranks=a=>a.kind==='marine'?[10,30,60,90]:[10,20,40,60,80];
  const tally=counts=>gods.find(g=>gods.every(h=>h===g||(+counts?.[g]||0)-(+counts?.[h]||0)>=5))||'无分';
  const format=x=>x>0?'+'+x:String(x);
  const num=x=>Number(x)||0;
  function integer(x,min,max){
    if(x===''||!Number.isInteger(+x)||+x<min||+x>max)throw Error('请填写 '+min+' 至 '+max+' 之间的整数');
    return Number(x);
  }
  const die=(x,sides=100)=>x===undefined||x===''?Math.floor(Math.random()*sides)+1:
    (x==='00'&&sides===100?100:integer(x,1,sides));
  function hit(t,n){
    const index=t.rows.slice(1).findIndex(r=>{
      const [,lo,hi,more]=r[0].match(/^(\d+)(?:[-–](\d+)|(\+))?$/)||[];
      const val=s=>s==='00'?100:+s;
      return n>=val(lo)&&n<=(more?Infinity:val(hi||lo));
    });
    if(index===-1)throw Error('超出表格范围');
    const row=t.rows[index+1];
    return {n,name:row[1],text:row.slice(1).join(' · '),url:t.rowLinks?.[index]||t.url};
  }
  function corruption(a,value,failing){
    const prev=a.corruption;
    a.corruption=Math.min(100,Math.max(0,value));
    const crossed=x=>prev<x&&x<=a.corruption;
    const awards=ranks(a).filter(crossed);
    const pending=a.pendingGifts??=[];
    for(const threshold of awards)if(!pending.some(r=>r.threshold===threshold))pending.push({threshold,failing});
    const lines=['堕落 '+prev+' → '+a.corruption+(failing?'（失败）':'')];
    if(Math.floor(a.corruption/10)>Math.floor(prev/10))lines.push('跨过十点节点，请按已购买进阶核对阵营。');
    if(awards.length)lines.push('幕间待处理赠礼 · '+awards.join('、'));
    if(crossed(100))lines.push('达到最终命运，依本团恶名门槛裁定飞升或混沌卵。');
    return lines;
  }
  function changeInfamy(a,value){
    const old=cap(a);
    a.infamy=Math.max(0,value);
    // Loss of a bonus starts with unspent points, even if the pool is partly spent.
    a.ip=Math.max(0,Math.min(cap(a),a.ip+cap(a)-old));
  }
  function abilities(a){
    const k=tier(a),g=a.alignment;
    const r={heal:'治疗 '+(k===1?'1D5':k===2?'1D5+1':'1D10')+(g==='纳垢'?' 取最大':g==='恐虐'?' −2（最低 1）':''),fatigue:'清空疲劳'};
    if(g!=='奸奇')r.bonus='掷前检定 +10';
    if(k>=2&&g!=='纳垢')r.retry='失败属性检定重掷一次';
    if(k>=2||g==='奸奇')r.degree=g==='奸奇'&&k>=2?'成功度 +1D5':'成功度 +1';
    if(k>=2&&g==='恐虐')r.khorne='掷前 WS / BS 自动 1 成功度';
    if(k>=2&&g==='色孽')r.ignore='忽略本次部分致命效果';
    if(k>=3)r.init='先攻骰取 10';
    if(k>=3&&g!=='色孽')r.stun='解除眩晕';
    return r;
  }
  function spend(a,key,input,units=[a]){
    const k=tier(a),options=abilities(a);
    if(a.ip<1)throw Error('没有剩余恶名点');
    if(!Object.hasOwn(options,key))throw Error('该阵营或堕落阶段不能选此能力');
    let msg=options[key];
    if(key==='heal'){
      if(a.dead||a.retired)throw Error('先裁定是否牺牲恶名求生');
      const sides=k===3?10:5,v=a.alignment==='纳垢'?sides:die(input,sides);
      const bonus=Math.max(1,v+(k===2?1:0)-(a.alignment==='恐虐'?2:0));
      a.wounds=Math.min(a.maxWounds,Math.max(0,a.wounds)+bonus);
      msg+='，骰值 '+v+'，现有 '+a.wounds+' / '+a.maxWounds+'。已造成的致命效果保留。';
    }
    if(key==='fatigue')a.fatigue=0;
    if(key==='stun')a.stunned=false;
    if(key==='init'){a.init=globalThis.BCRules?.initiative(a,units,10,10)??(10+Math.floor(a.ag/10));msg+='，基础先攻 '+a.init+'，额外加值和顺序可在先攻页调整';}
    if(key==='degree'&&a.alignment==='奸奇'&&k>=2)msg+='，实际 +'+die(input,5);
    if(key==='ignore')msg+='，永久肢体损失、死亡和眩晕除外';
    a.ip--;
    return msg+' · 剩余 '+a.ip+' 点';
  }
  function survive(a,retire,lossRoll,cpRoll){
    const loss=(retire?10:8)+die(lossRoll,10),cp=die(cpRoll,10);
    changeInfamy(a,a.infamy-loss);
    const lines=['牺牲 '+loss+' 恶名，剩余 '+a.infamy];
    a.dead=a.infamy<=0;
    if(a.dead)return lines.concat('恶名归零，永久死亡，无法复生。');
    a.retired=retire;
    if(retire){a.spent=2;a.reactions=0;lines.push('本场余下时间退出战斗与场景，不会再次死亡。');}
    else {a.wounds=1;lines.push('保留 1 点承伤继续战斗，仍可能再次死亡。');}
    return lines.concat(corruption(a,a.corruption+cp,true));
  }
  function draw(a,reason,check,x,y){
    const fail=reason==='failure',unbound=!gods.includes(a.alignment);
    const test=!fail&&!unbound&&reason!=='ordinary'?die(check):null;
    const rewarded=test!=null&&(test===1||test<=a.infamy&&test!==100);
    const t=table(rewarded?patrons[a.alignment]:'gifts');
    const dice=[die(x)];
    if(!fail&&unbound)dice.push(die(y));
    const shift=fail||rewarded?0:Math.min(99,cap(a));
    const choices=dice.flatMap(n=>Array.from({length:shift*2+1},(_,i)=>i-shift).filter(d=>n+d>0&&n+d<=100)
      .map(d=>({...hit(t,n+d),d,duplicate:false})).map(v=>({...v,duplicate:/印记$/.test(v.name)&&[...(a.gifts||[]),String(a.talents)].some(t=>t.includes(v.name))})));
    return {test,rewarded,title:t.title,dice,choices,shift};
  }
  function acquire(a,o){
    const total=o.rarity+o.amount+o.quality+(o.imperial?-10:0)+o.extra;
    const target=a.infamy+total;
    const threshold=o.byTarget?target:total;
    if(threshold<0)return {total,target,msg:'不可获取',ok:false};
    if(threshold>100)return {total,target,msg:'自动取得',ok:true};
    const roll=die(o.roll),ok=roll===1||roll<=target&&roll<100;
    return {total,target,roll,ok,msg:'D100 '+roll+' · '+(ok?'取得':'失败，情形改变后再试')};
  }
  function psychic(o){
    const bounded=o.kind==='bound',demon=o.kind==='daemon',soft=o.level==='soft',push=o.level==='push';
    if(soft&&(demon||o.corrupt))throw Error('恶魔与堕落灵能不可使用束缚强度');
    const add=push?integer(o.add,1,bounded?3:demon?4:5):0;
    if(o.chant&&o.reaction)throw Error('反应灵能不能使用渎神之咒');
    const pr=(soft?Math.ceil(o.pr/2):o.pr+add)+(o.chant?1:0)-(o.maintain>=2?o.maintain:0);
    if(pr<1)throw Error('有效灵能等级不足 1，请检查基础等级与维持数量');
    const target=o.base+Math.min(60,Math.max(-60,pr*5+o.mod));
    const v=die(o.roll),ok=v<=90&&(v===1||v<=target);
    const degrees=Math.max(1,1+Math.floor((ok?target-v:v-target)/10));
    const doubles=v%11===0||v===100,trigger=push||(!soft&&doubles);
    const extra=10*Math.max(0,o.maintain-1)+(push?(bounded?10:add*(demon?10:5)):(bounded?0:10))+(o.chant?20:0)+o.extra;
    const p=trigger?die(o.phen):0;
    const phenomenon=trigger?hit(table('phenomena'),Math.max(1,p+extra)):null;
    const peril=(o.chant&&v>=91)||phenomenon?.n>=75?hit(table('perils'),die(o.peril)):null;
    return {target,pr,v,ok,degrees,p,extra,phenomenon,peril,fatigue:push&&doubles};
  }
  const esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const ref=(id,label)=>'<a target="_blank" rel="noopener" href="../tables/index.html?system=blackcrusade&amp;id='+encodeURIComponent(id)+'">'+esc(label)+' ↗</a>';
  const book=(url,label)=>'<a target="_blank" rel="noopener" href="../blackcrusade/index.html?doc='+encodeURIComponent(url)+'">'+esc(label)+' ↗</a>';
  const row=html=>'<div class="bcRow">'+html+'</div>';
  const hint=s=>'<p class="bcHint">'+s+'</p>';
  const box=(name,body,links='')=>'<section class="bcCard"><div class="bcHeading"><h2>'+name+'</h2>'+links+'</div>'+body+'</section>';
  const fold=(name,body)=>'<details><summary>'+name+'</summary>'+body+'</details>';
  const btn=(action,label,primary=false)=>'<button type="button" data-c="'+action+'"'+(primary?' class="primary"':'')+'>'+esc(label)+'</button>';
  const text=(key,name,value='',placeholder='自动')=>'<label>'+name+'<input data-k="'+key+'" type="text" inputmode="numeric" autocomplete="off" value="'+esc(value)+'" placeholder="'+placeholder+'"></label>';
  const pick=(key,label,items,v)=>'<label>'+label+'<select data-k="'+key+'">'+items.map(t=>{
    const [id,name]=Array.isArray(t)?t:[t,t];
    return '<option value="'+esc(id)+'"'+(String(v)===String(id)?' selected':'')+'>'+esc(name)+'</option>';
  }).join('')+'</select></label>';
  const check=(k,title)=>'<label class="bcCheck"><input data-k="'+k+'" type="checkbox">'+title+'</label>';
  function chaos(a){
    const upcoming=ranks(a).find(x=>x>a.corruption);
    const reminder=(a.pendingGifts||[]).length;
    const levels=['一','二','三'];
    const t=table('patron').rows.find(r=>r[0]===a.alignment);
    const info=t?t[1]+'。'+t[2]+'。':'无分使用通用能力，保留各阶基本选项。';
    return box('恶名点　'+a.ip+' / '+cap(a),hint('第'+levels[tier(a)-1]+'阶 · '+esc(info))+
      row(pick('effect','消耗 1 点',Object.entries(abilities(a)))+text('spendRoll','治疗或成功度骰')+btn('spend','使用能力',true))+
      hint('治疗、疲劳、眩晕和先攻会直接更新。检定类能力记入日志，在对应检定中应用。')+
      row(btn('refresh','新团次 · 恢复本角色点数')),ref('infamy','能力表'))+
      box('堕落轨迹', '<div class="bcPath" role="img" aria-label="堕落进度 '+a.corruption+' / 100"><span style="width:'+Math.max(0,Math.min(100,num(a.corruption)))+'%"></span></div>'+
        hint('当前 '+a.corruption+' / 100　·　'+(upcoming?'下次赠礼 '+upcoming:'已过最后一个赠礼节点')+'　·　'+(reminder?'<a href="?mode=gifts">'+reminder+' 项待处理</a>':'暂无待处理赠礼'))+
        row(text('infamy','恶名属性',a.infamy)+text('cp','堕落点',a.corruption)+pick('reason','堕落来源',[['service','服务混沌'],['failure','失败惩罚']])+btn('adjust','更新记录',true))+
        hint('每 10 点核对阵营。'+(a.kind==='marine'?'军团战士':'混沌信徒')+'在 '+ranks(a).join('、')+' 点获得赠礼，幕间处理。')+
        fold('进阶计数与阵营',hint('只计已购买的进阶。领先所有其他神祇各 5 项才认定献身。起始原型特例和失去印记由 GM 复核。')+
          row(gods.map((g,i)=>text('count'+i,g,a.counts?.[g]||0)).join(''))+
          row(btn('infer','按进阶推算')+pick('align','确认阵营',['无分',...gods],a.alignment)+btn('align','登记阵营')))+
        fold('最终命运',row(text('goal','本团飞升门槛',a.ascensionGoal??90)+btn('goal','核对最终命运'))+hint('GM 自定目标，英文核心第 268 页建议 75、90 或 100。堕落达到 100 时核对恶名，未达标则沦为混沌卵。')),ref('patron','阵营表'))+
      box('牺牲恶名求生',hint('适用于死亡判定。永久扣减恶名并按失败获得 1D10 堕落。恶名降至 0 则永久死亡。亚空间事故 00 等禁止复生的效果优先。')+
        row(pick('sacrifice','选择代价',[['stay','8 + D10 · 余 1 承伤继续战斗'],['retire','10 + D10 · 本次余下时间退场']])+text('burn','恶名损失骰')+text('failCP','堕落骰'))+
        row(check('confirm','已确认允许以恶名求生')+btn('survive','结算求生')));
  }
  function giftPanel(a){
    const pending=a.pendingGifts||[],selected=pending[0],dedicated=gods.includes(a.alignment);
    const gifts=(a.gifts||[]).map(s=>{
      for(const id of ['gifts',...Object.values(patrons)]){
        const t=table(id),i=t.rows.findIndex(r=>r[1]===s);
        if(i>0)return book(t.rowLinks[i-1],s);
      }
      return esc(s);
    });
    return box('幕间赠礼',hint('已有　'+(gifts.join('　')||'暂无'))+
      hint(pending.length?'待处理　'+pending.map(x=>esc(x.threshold)+(x.failing?'（失败）':'')).join('、'):'没有待处理的堕落节点，可单独掷骰或处理外来效果。')+
      row(pick('giftSource','来源',[['service','正常节点'],['failure','失败惩罚'],['ordinary','指定获得普通赠礼']],selected?.failing?'failure':'service')+
        (dedicated?text('patronTest','恶名检定 D100'):''))+
      row(text('one','赠礼或赐福 D100')+(!dedicated?text('two','无分第二骰 D100'):'')+btn('draw','投掷并查看',true))+
      hint('无分投两次择一，献身者先尝试恶名检定。仅普通赠礼可在 ±'+cap(a)+' 内调整。因失败越过节点时只投一次，不修正，不求赐福。')+
      '<div id="bcGiftResult" aria-live="polite"></div>',ref('gifts','赠礼表'))+
      box('黑暗诸神的赐福',row(gods.map(g=>ref(patrons[g],g)).join(''))+hint('已持有相同印记时重掷。登记后保留名称、骰点和规则链接，属性与条件效果由 GM 确认后调整。'))+
      box('恶魔武器',row(['无分',...gods].map((g,i)=>ref('daemon-'+i,g)).join(''))+hint('按武器所属阵营及修正后的点数查属性。'));
  }
  const scopes=[[3,'任务',4,6],[6,'行动',6,8],[12,'事业',8,12]];
  const dedications=['WS 或 BS +5','坚韧 +5','交际 +5','智力或意志加值 +5（按原文，GM 核定）'];
  function compactPanel(a,units,c){
    const checkUnit=(u,i)=>'<label class="bcCheck"><input type="checkbox" data-k="member'+i+'"'+(u.heretic?' checked':'')+'>'+esc(u.name)+'</label>';
    const setup=()=>box('召集战帮',
      '<label>首要目标<input data-k="primary" maxlength="140" placeholder="例如，夺取失落的巡洋舰"></label>'+
      row(pick('scope','契约范围',scopes.map(([v,n,lo,hi])=>[v,n+' · '+lo+'–'+hi+' 项 · 恶名 +'+v]))+
        '<label>受膏者<input data-k="leader" maxlength="60" placeholder="主持契约者的名字"></label>')+
      '<label>次要目标，每行一项<textarea rows="5" data-k="objectives" maxlength="1500" placeholder="取得星图&#10;招募船员&#10;突破封锁&#10;夺回舰桥"></textarea></label>'+
      hint('参与者')+row(units.map(checkUnit).join(''))+
      hint('献给诸神 · 允许多选或不选')+row(gods.map((g,i)=>check('god'+i,g)).join(''))+
      row(btn('convene','订立契约',true)),book('c6733.html#h6925','契约范围'));
    if(!c)return setup();
    const members=units.filter(u=>c.members.includes(u.id)),remaining=c.goals.filter(g=>!g.done).length;
    const roster=members.map(u=>esc(u.name)).join('、')||'尚无参与者在场';
    const godsInfo=c.gods.map(g=>esc(g)+' · '+dedications[gods.indexOf(g)]).join('　');
    const title=box(esc(c.primary),hint(esc(scopes.find(s=>s[0]===c.scope)?.[1])+'　·　受膏者 '+esc(c.leader||'未指定')+'　·　'+roster)+
      (godsInfo?hint(godsInfo+'。契约存续期间的临时修正由 GM 应用。'):'')+
      hint('次要目标 '+(c.goals.length-remaining)+' / '+c.goals.length+'　·　各项完成时全员恶名 +2。')+
      c.goals.map((g,i)=>row('<span>'+esc(g.name)+'</span>'+(g.done?'✓ 已结算':c.closed?'未达成':btn('goal'+i,'完成并发放')))).join(''),
      book('c6798.html','目标说明'));
    if(c.closed)return title+hint(c.closed==='win'?'契约已完成。':'契约失败。')+fold('订立下一份契约',setup());
    const chosen=c.members.includes(a.id);
    return title+
      box('个人或第三目标',hint('选择相应异端。个人目标内容由 GM 私下记录，完成时额外获得 1D5 恶名。')+
        row(c.personal.map(id=>esc(units.find(u=>u.id===id)?.name||'已离场')+' ✓').join('　'))+
        (!chosen?hint('当前角色未参与此契约。'):c.personal.includes(a.id)?hint('已领取。'):row(text('personalDie','个人奖励 D5')+btn('personal','发放给 '+a.name))))+
      box('裁定契约结果',hint('成功时每人恶名 +'+c.scope+'。次要目标与个人奖励已分别记账，不重复计算。若人员有变动，先核对上方名单。')+
        (c.gods.length?hint('有献神时，成功另加 1D5 恶名，失败倒扣 1D5 恶名。均获 1D5 堕落，失败按惩罚处理。每人分别掷骰。')+
          members.map((u,i)=>row(text('infDie'+i,esc(u.name)+' · 恶名 D5')+text('cpDie'+i,'堕落 D5'))).join(''):'')+
        row(check('verdict','GM 已确认最终结果')+(remaining?'尚余 '+remaining+' 项':btn('win','成功',true))+btn('lose','失败')),
        book('c6752.html#h6787','献给诸神'));
  }
  function settle(c,units,success,read){
    if(c.closed)throw Error('此契约已经结算');
    if(success&&c.goals.some(g=>!g.done))throw Error('还有未完成的次要目标');
    const members=units.filter(u=>c.members.includes(u.id));
    if(!members.length)throw Error('本场没有可结算的参与者');
    const lines=[c.primary+' · '+(success?'成功':'失败')];
    members.forEach((u,i)=>{
      const delta=(success?c.scope:0)+(c.gods.length?(success?1:-1)*die(read('infDie'+i),5):0);
      changeInfamy(u,u.infamy+delta);
      const result=c.gods.length?corruption(u,u.corruption+die(read('cpDie'+i),5),!success):[];
      lines.push(u.name+' 恶名 '+format(delta)+' 至 '+u.infamy+' '+result.join(' '));
    });
    c.closed=success?'win':'lose';
    return lines;
  }
  function acquisitionPanel(){
    const options=g=>table('acquisition').rows.filter(r=>r[0]===g).map(r=>[+r[2],r[1]+' '+r[2]]);
    return box('获取物品与服务',
      '<label>物品或服务<input type="text" data-k="goods" maxlength="90" placeholder="填写名称，方便战后查阅"></label>'+
      row(pick('rarity','稀有度',options('稀有度'),0)+pick('amount','数量',options('数量'),10)+pick('quality','工艺',options('工艺'),0))+
      row(text('extra','GM 修正',0)+text('acqRoll','恶名检定 D100')+check('imperial','帝国世界 −10'))+
      row(pick('limits','越界判定',[['total','按修正总和（原文）'],['target','按修正后目标值（GM 裁定）']])+btn('acquire','进行获取检定',true))+
      '<p id="bcPrice" class="bcHint" aria-live="polite"></p>'+
      hint('先由 GM 确认能够取得。英文核心第 306 页以修正总和判断低于 0 或高于 100 的情形。失败后条件改变才能重试，获取不会消耗恶名点。')+
      hint('官方勘误保留稀有度、数量、工艺三项基本修正。物品本身和具体服务仍由 GM 录入。'),ref('acquisition','获取表'))+
      box('战帮代领 · 可选规则',hint('选择实际收礼者再操作。收礼者进行无修正恶名检定，失败永久损失 1 点恶名。')+row(text('dependRoll','D100')+btn('depend','收礼检定')));
  }
  function powers(a){
    const school=[...new Set(table('powers').rows.slice(1).map(r=>r[0]))];
    return box('灵能索引',row('<label>搜索灵能<input data-k="query" type="search" placeholder="名称、学派或检定"></label>'+pick('school','学派',['全部',...school])+check('known','限已掌握'))+
      hint('点击名称查原文，点「带入」填写聚焦属性和难度。已掌握　'+esc((a.powers||[]).join('、')||'未记录'))+'<div id="bcPowersList"></div>',ref('powers','全表'))+
      box('灵能聚焦','<p id="bcFocus" class="bcHint">可直接输入数值。效果、对抗和动作消耗由 GM 应用。</p>'+
        row(pick('kind','灵能者类别',[['bound','束缚者'],['unbound','未束缚者'],['daemon','恶魔']],a.kind==='marine'||/束缚灵能者/.test(a.talents)?'bound':'unbound')+
          pick('level','强度',[['soft','束缚'],['normal','自由'],['push','引导']],'normal')+text('pr','灵能等级',a.pr)+text('push','引导加值',1))+
        row(text('base','检定属性',a.wp)+text('mod','难度与修正',0)+text('maintain','同时维持数',0)+check('corrupt','堕落灵能'))+
        fold('可选规则与修正',row(check('chant','渎神之咒')+text('degrees','额外成功度',0))+
          hint('经 GM 同意，渎神之咒增加半动作，强度确定后 PR +1，现象 +20，聚焦骰 91–00 直接触发事故。反应不可使用。超自然属性等额外成功度请手填。'+book('c4878.html#h4880','获得力量的途径')))+
        row(text('roll','聚焦 D100')+text('phen','现象 D100')+text('bonus','额外现象修正',0)+text('peril','事故 D100'))+
        row(btn('psy','聚焦并查表',true)+ref('strength','强度')+ref('phenomena','灵能现象')+ref('perils','亚空间事故'))+
        hint('91–00 必定失败。自由强度的双数码、引导强度均触发现象，检定失败也照常查表。引导掷出双数码自动登记 1 疲劳。恶魔仅免受普通现象对本人的影响。堕落灵能不可束缚，另查专属现象。'));
  }
  function mount(el,{mode,actor:a,units,compact,update,notice}){
    const field=k=>el.querySelector('[data-k="'+k+'"]');
    const read=k=>field(k)?.value.trim()??'';
    const val=(k,min=-999,max=999)=>integer(read(k),min,max);
    const checked=k=>field(k)?.checked;
    const change=fn=>update((b,units,s)=>{
      const msg=fn(b,units,s);
      b.chaosMode=mode;
      b.chaosNote=(Array.isArray(msg)?msg:[msg]).join('　');
      return {lines:[b.name+' · '+modes[mode][0],...[msg].flat()]};
    });
    const counts=()=>Object.fromEntries(gods.map((g,i)=>[g,val('count'+i,0)]));
    const acquireData=()=>({rarity:val('rarity'),amount:val('amount'),quality:val('quality'),imperial:checked('imperial'),extra:val('extra'),roll:read('acqRoll'),byTarget:read('limits')==='target'});
    const screen={chaos,compact:()=>compactPanel(a,units,compact),gifts:giftPanel,powers,requisition:acquisitionPanel};
    el.innerHTML=(a.chaosMode===mode&&a.chaosNote?'<div role="status" class="bcLast">'+esc(a.chaosNote)+'</div>':'')+screen[mode](a);
    let draft=null,focus=null;
    function loadPower(index){
      const t=table('powers');
      focus=t.rows[index+1];
      if(!focus)return;
      const [,name,action,effect]=focus;
      const corrupt=effect.includes('堕落');
      const check=corrupt?'corruption':effect.includes('灵能感知')?'psyniscience':effect.includes('感知')?'per':'wp';
      const n=effect.match(/（([+–−-]?\d+)）/);
      field('corrupt').checked=corrupt;
      field('base').value=a[check]??(check==='psyniscience'?a.per-20:a.wp);
      field('mod').value=n?Number(n[1].replace(/[–−]/,'-')):'';
      if(corrupt&&read('level')==='soft')field('level').value='normal';
      for(const k of ['roll','phen','peril'])field(k).value='';
      const panel=el.querySelector('#bcFocus');
      panel.innerHTML=book(t.rowLinks[index],name)+'　'+esc(action)+'　'+esc(effect)+'。'+(n?'请核对情境修正、对抗与动作消耗。':'请按条文填写修正。');
      panel.scrollIntoView({block:'center'});
    }
    function preview(){
      if(mode==='powers'){
        const list=table('powers'),q=read('query').toLowerCase();
        const items=list.rows.slice(1).map(([s,n,action,effect],i)=>{
          if(read('school')!=='全部'&&read('school')!==s||checked('known')&&!a.powers?.includes(n)||![s,n,action,effect].join('').toLowerCase().includes(q))return '';
          return '<div><span>'+esc(s)+'</span>'+book(list.rowLinks[i],n)+'<span>'+esc(action)+'</span><span>'+esc(effect)+'</span><button type="button" data-use="'+i+'" aria-label="带入'+esc(n)+'">带入</button></div>';
        }).filter(Boolean);
        el.querySelector('#bcPowersList').innerHTML=items.join('')||hint('核心与《命运之书》索引中没有匹配项。可在规则书中搜索其他译名。');
      }
      if(mode==='requisition'){
        const price=el.querySelector('#bcPrice');
        try{
          const res=acquire(a,{...acquireData(),roll:1});
          price.textContent='恶名 '+a.infamy+'　修正 '+format(res.total)+'　目标 '+res.target+(res.roll?'':'　'+res.msg);
        }catch{price.textContent='请输入有效修正。';}
      }
    }
    function choices(){
      const data=draft;
      if(!data)return;
      const msg=(data.test===null?'':'恶名检定 '+data.test+' / '+a.infamy+' · ')+(data.rewarded?'赐福':'赠礼')+'　D100 '+data.dice.join('、');
      const list=data.choices.map((v,index)=>[index,(v.n-v.d)+(v.d?' '+format(v.d)+' → '+v.n:'')+' · '+v.name+(v.duplicate?'（重掷）':'')]);
      el.querySelector('#bcGiftResult').innerHTML=hint(msg)+row(pick('result','选择结果',list,data.shift?data.choices.findIndex(v=>!v.d):0)+btn('take','登记到角色',true))+'<div id="bcChosen"></div>';
      chosen();
    }
    function chosen(){
      const g=draft.choices[val('result',0)];
      el.querySelector('#bcChosen').innerHTML=hint(book(g.url,g.name)+(g.duplicate?'　已有该印记，请保留成功的恶名检定并重掷赐福。':''));
    }
    el.oninput=e=>{
      if(mode==='powers'&&['query','school','known'].includes(e.target.dataset.k)||mode==='requisition')preview();
      if(mode==='gifts'&&draft){
        if(e.target===field('result'))chosen();
        else{draft=null;el.querySelector('#bcGiftResult').replaceChildren();}
      }
      if(mode==='powers'&&e.target===field('corrupt'))field('base').value=checked('corrupt')?a.corruption:a.wp;
    };
    el.onclick=e=>{
      if(mode==='powers'&&e.target.hasAttribute('data-use'))return loadPower(+e.target.dataset.use);
      const action=e.target.closest('[data-c]')?.dataset.c;
      if(!action)return;
      try{
        if(mode==='compact'&&/^goal\d+$/.test(action))return change((b,all,s)=>{
          const c=s.compact,g=c.goals[+action.slice(4)],members=all.filter(u=>c.members.includes(u.id));
          if(c.closed||!g||g.done||!members.length)throw Error('当前不能发放次要奖励');
          g.done=true;
          for(const u of members)changeInfamy(u,u.infamy+2);
          return '完成 '+g.name+' · 恶名各 +2 · '+members.map(u=>u.name).join('、');
        });
        switch(action){
          case 'convene':change((b,all,s)=>{
            const primary=read('primary'),scope=val('scope'),leader=read('leader');
            const goals=read('objectives').split(/\r?\n/).map(v=>v.trim()).filter(Boolean).map(name=>({name,done:false}));
            const members=all.filter((u,i)=>checked('member'+i)).map(u=>u.id);
            const [,,lo,hi]=scopes.find(row=>row[0]===scope);
            if(!primary||!members.length)throw Error('请填写首要目标并选择参与者');
            if(goals.length<lo||goals.length>hi)throw Error('本范围需要 '+lo+'–'+hi+' 项次要目标，每行一项');
            s.compact={primary,scope,leader,goals,members,gods:gods.filter((g,i)=>checked('god'+i)),personal:[],closed:''};
            return '订立契约 · '+primary+' · '+members.length+' 名参与者';
          });break;
          case 'personal':change((b,all,s)=>{
            const c=s.compact;
            if(c.closed||!c.members.includes(b.id)||c.personal.includes(b.id))throw Error('当前不能领取此奖励');
            const v=die(read('personalDie'),5);
            changeInfamy(b,b.infamy+v);c.personal.push(b.id);
            return '达成个人目标 · 恶名 +'+v+' 至 '+b.infamy;
          });break;
          case 'win':case 'lose':
            if(!checked('verdict'))throw Error('请先确认最终结果');
            change((b,all,s)=>settle(s.compact,all,action==='win',read));break;
          case 'spend':change((b,units)=>spend(b,read('effect'),read('spendRoll'),units));break;
          case 'refresh':change(b=>{
            b.ip=cap(b);if(b.retired){b.retired=false;b.reactions=1;b.spent=0;}
            return '新团次，恶名点恢复至 '+b.ip;
          });break;
          case 'adjust':change(b=>{
            changeInfamy(b,val('infamy',0));
            return ['恶名 '+b.infamy+'，余 '+b.ip+' 点',...corruption(b,val('cp',0,100),read('reason')==='failure')];
          });break;
          case 'infer':field('align').value=tally(counts());notice('推算结果为'+read('align')+'，核对起始原型后再登记');break;
          case 'align':change(b=>{
            b.counts=counts();b.alignment=read('align');
            return '登记 '+b.alignment+' · '+gods.map(g=>g+' '+b.counts[g]).join('，');
          });break;
          case 'goal':change(b=>{
            b.ascensionGoal=val('goal',1);
            return '目标恶名 '+b.ascensionGoal+' · '+(b.corruption<100?'尚未抵达终点':b.infamy>=b.ascensionGoal?'达到飞升条件':'沦为混沌卵');
          });break;
          case 'survive':
            if(!checked('confirm'))throw Error('请确认死因允许求生。此举会永久消耗恶名。');
            change(b=>survive(b,read('sacrifice')==='retire',read('burn'),read('failCP')));break;
          case 'draw':{
            const pending=a.pendingGifts?.[0];
            if(pending?.failing&&read('giftSource')!=='failure')throw Error('首项待处理节点由失败产生，必须按失败惩罚投掷。');
            draft=draw(a,read('giftSource'),read('patronTest'),read('one'),read('two'));
            if(draft.test!==null)field('patronTest').value=draft.test;
            choices();break;
          }
          case 'take':change(b=>{
            const v=draft?.choices[val('result',0)];
            if(!v||v.duplicate)throw Error('请重新投掷，已拥有相同印记。');
            (b.gifts??=[]).push(v.name);
            const pending=b.pendingGifts?.shift();
            return (pending?pending.threshold+' 堕落 · ':'')+draft.title+' · '+draft.dice.join('、')+' → '+v.n+' '+v.name+'。效果请在属性与装备中核对。';
          });break;
          case 'acquire':change(b=>{
            const r=acquire(b,acquireData());
            return (read('goods')||'物品或服务')+' · 恶名 '+b.infamy+' 修正 '+format(r.total)+' → '+r.target+'，'+r.msg;
          });break;
          case 'depend':change(b=>{
            const v=die(read('dependRoll')),ok=v===1||v<=b.infamy&&v!==100;
            if(!ok)changeInfamy(b,b.infamy-1);
            return '收礼 D100 '+v+(ok?' 成功，无损失':' 失败，恶名减 1 至 '+b.infamy);
          });break;
          case 'psy':change(b=>{
            const r=psychic({chant:checked('chant'),reaction:/反应|反射/.test(focus?.[2]),kind:read('kind'),level:read('level'),pr:val('pr',1,99),mod:val('mod'),base:val('base',0),add:read('push'),corrupt:checked('corrupt'),maintain:val('maintain',0,99),roll:read('roll'),phen:read('phen'),peril:read('peril'),extra:val('bonus',-100,100)});
            const bonus=val('degrees',0,99);
            const lines=[(focus?focus[1]+' · ':'')+'有效 PR '+r.pr+' · D100 '+r.v+' / '+r.target+' · '+(r.ok?'成功':'失败')+' '+(r.degrees+(r.ok?bonus:0))+' 级'];
            if(r.fatigue){b.fatigue=num(b.fatigue)+1;lines.push('引导双数码，疲劳 +1 至 '+b.fatigue);}
            if(checked('chant')&&r.v>=91)lines.push('渎神之咒触发亚空间事故');
            if(r.phenomenon)lines.push('现象 '+r.p+' '+format(r.extra)+' · '+r.phenomenon.text);
            if(r.peril)lines.push('事故 '+r.peril.n+' · '+r.peril.text);
            return lines;
          });break;
        }
      }catch(err){notice(err.message);}
    };
    preview();
  }
  return {modes,mount,cap,tier,ranks,tally,changeInfamy,corruption,abilities,spend,survive,draw,acquire,psychic,hit,settle};
})();
globalThis.BCChaos=BCChaos;
if(typeof module!=='undefined')module.exports=BCChaos;
