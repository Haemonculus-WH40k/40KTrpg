/* Deathwatch Core pp. 215–225, 228–230. Errata v1.1 pp. 2, 4–5, 9.
   Use the initiator's Rank when resolving the benefits of a squad ability. */
(function(scope){
  'use strict';
  const oaths={
    none:{name:'未宣誓',allowed:/.*/,req:'无',benefit:'不开放圣典战术。仍可使用本战团的战术。',keys:[]},
    astartes:{name:'阿斯塔特之誓',allowed:/战术|突击|毁灭|重火|tactical|assault|devastator/i,req:'战术、突击或毁灭者',benefit:'初始凝聚力 +2。',keys:['advance','bolter','spacing']},
    emperor:{name:'帝皇之誓',allowed:/战术|智库|典籍|药剂|tactical|librarian|apothecary/i,req:'战术、智库或药剂师',benefit:'全队意志检定 +10。',keys:['fire','regroup','strongpoint']},
    glory:{name:'荣耀之誓',allowed:/战术|突击|tactical|assault/i,req:'战术或突击',benefit:'完成主要或次要目标，亲自参与者每项目标另获 1 声望。',keys:['advance','bolter','charge']},
    knowledge:{name:'知识之誓',allowed:/智库|典籍|药剂|技术|科技|技师|librarian|apothecary|techmarine/i,req:'智库、药剂师或技术军士',benefit:'选定一种敌人，针对它的近战及射击检定 +10。智库可改为重掷灵能现象。',keys:['ground','dig','strongpoint']},
    loyalty:{name:'忠诚之誓',allowed:/战术|药剂|tactical|apothecary/i,req:'战术或药剂师',benefit:'凝聚挑战获得 1 点优势，按通过上限 +1 处理。队长抵御凝聚力损害的检定 +10。',keys:['spacing','regroup','soak']},
    endless:{name:'无尽远征之誓',allowed:/.*/,chapter:'templar',req:'黑色圣堂领队',benefit:'获得残暴冲锋。亲自参与突击并消灭主要或次要目标时，每次额外 +1 声望。Honour the Chapter p.16',keys:['bolter','charge','regroup']},
    duel:{name:'最终决斗之誓',allowed:/.*/,chapter:'storm',req:'风暴守望者领队',benefit:'单挑时武器技能 +10。Honour the Chapter p.25',keys:['charge','soak','tank']},
    weapon:{name:'武器之誓',allowed:/技术|科技|技师|毁灭|重火|techmarine|devastator/i,req:'技术军士或毁灭者',benefit:'个人武器无视卡壳效果，近战确认正义之怒时可重掷武器技能检定。',keys:['support','fire','tank']}
  };
  function oathKey(label){
    return Object.keys(oaths).find(k=>k!=='none'&&(label===k||String(label).includes(oaths[k].name.split('之誓')[0])))||'none';
  }
  const solo={
    speed:{name:'速度爆发',rank:1,limit:'session',action:'回合开始 · 自由',duration:r=>r,
      text:r=>'敏捷加值 +'+(r>=5?4:2)+'。'+(r>=3?'移动相关敏捷检定 +10。':'')+(r>=7?'险恶地形奔跑及冲锋免敏捷检定。':'')},
    strength:{name:'力量的壮举',rank:1,limit:'day',action:'回合开始 · 自由',duration:r=>r*(r>=5?2:1),
      text:r=>'非凡力量倍率提高 '+(r>=7?2:1)+' 级，已按基础力量计入近战 SB。'+(r>=3?'力量及相关技能检定 +10。':'')},
    vigour:{name:'恢复活力',rank:3,limit:'session',action:'回合开始 · 自由',duration:r=>r,
      text:r=>'忽略当前'+(r>=7?'全部':'一项')+'致命伤效果，断肢、死亡和后续新伤除外。'+(r>=5?'立即恢复 '+r+' 点承伤。':'')},
    endurance:{name:'极致耐力',rank:5,limit:'session',action:'自由 / 反应',duration:()=>-1,
      text:r=>r+' 小时内可重掷所有坚韧检定'+(r>=7?'，重掷 +20':'')+'。时满手动结束。'},
    fortress:{name:'精神壁垒',rank:5,limit:'session',action:'检定失败后',duration:()=>0,
      text:r=>'抵御灵能或意志操纵时，可重掷失败的意志检定'+(r>=7?'，重掷 +20':'')+'。'},
    grace:{name:'帝皇的恩惠',rank:7,limit:'session',action:'自由 / 反应',duration:r=>r,
      text:r=>'每次消费命运点掷 d10，≤ '+r+' 立即返还。燃烧命运除外。'},
    zeal:{name:'正义狂热',chapter:'templar',rank:1,limit:'combat',action:'回合开始 · 自由',duration:r=>r,
      text:r=>'近战攻击恶魔无视 TB。抵御恶魔、灵能及灵能武器伤害时 TB +'+(r>=5?8:4)+'。'+(r>=3?'近战对灵能生物命中 +10，伤害 +2。':'')+(r>=7?'免疫亚空间武器特质。':'')},
    frenzy:{name:'血怒',chapter:'blood',rank:1,limit:'combat',action:'回合开始 · 自由',duration:r=>Math.ceil(r/2),
      text:r=>'近战伤害骰可全部重掷一次。正义之怒 '+(r>=7?'8':'9')+'+ 触发'+(r>=3?'，近战穿甲 +'+(r>=5?4:2):'')+'。'},
    stoic:{name:'苦修防御',chapter:'dark',rank:1,limit:'combat',action:'回合开始 · 自由',duration:()=>-1,
      text:r=>'获得 '+(r>=7?18:r>=3?12:6)+' 点临时承伤，受击优先扣除。'+(r>=5?'每轮可移动敏捷加值米而不失效。':'移动上限为敏捷加值的一半，向上取整。')+'离开位置后手动结束。'},
    senses:{name:'狼之感官',chapter:'wolf',rank:1,special:{rank:7,limit:'session',title:'感知自动成功'},action:'单人模式 · 常驻',duration:()=>0,
      text:r=>'未戴密封盔甲头盔时获得黑暗视觉，可重掷失败的感知检定。'+(r>=3?'感知相关检定 +10。':'')+(r>=5?'非凡感知 ×2。':'')+(r>=7?'每场次一次可令感知检定自动成功，对抗按 01。':'')},
    thunder:{name:'雷霆之吼',chapter:'storm',rank:1,limit:'combat',action:'自由',duration:()=>-1,
      text:r=>'挑战能看见并听见你的'+(r>=7?'至多 '+r+' 名敌人':'一名敌人')+'。只接近或近战该敌且无友军攻击它时，WS +10。接战后敌对他人攻击 −'+(r>=5?'20，脱离需敏捷 −20':'10，脱离需敏捷 +0')+'。'+(r>=3?'可重掷对其闪避及格挡。':'')+'撤离或目标死亡后结束。'},
    favoured:{name:'宠儿',chapter:'ultra',rank:1,special:{rank:3,limit:'combat',title:'指挥自动成功'},action:'单人模式 · 常驻',duration:()=>0,
      text:r=>'与星际战士或帝国军人交涉可重掷交际检定。任队长时凝聚力 +'+(r>=7?2:1)+'，两种模式均有效。'+(r>=3?'每战斗一次指挥自动成功。':'')+(r>=5?'帝国部队和人员态度提高一级。':'')}
  };
  const tactics={};
  function tactic(key,name,cost,action,span,text,chapter='',defence=false){
    tactics[key]={key,name,cost,action,span,text,chapter,defence};
  }
  tactic('bolter','爆弹突击',3,'自由','turn',r=>'立即冲锋移动并用爆弹枪、爆弹手枪或风暴爆弹枪及变体作标准攻击，也可投掷手雷。'+(r>=4?'爆弹武器可改用半自动或全自动。':''));
  tactic('fire','火焰之力（Fire for Effect）',2,'半动作','mission',r=>'消耗反应，进行一次标准远程攻击。'+(r>=4?'可改用半自动或全自动。':''));
  tactic('support','火力支援',1,'半动作','mission',()=>'压制射击与守望时免除通常的 −20 命中罚值。');
  tactic('charge','狂怒冲锋',3,'自由','turn',r=>'立即冲锋移动并作标准近战攻击，可重掷伤害。'+(r>=5?'可改为多重攻击。':''));
  tactic('advance','小队推进',1,'半动作','mission',()=>'可消耗反应作一次战术推进。');
  tactic('tank','坦克破坏者',1,'自由','combat',r=>'对装甲车辆或工事指定重武器或炸药手，每名支援队友提供射击 +'+(r>=4?'10 或接近 5':'5 或接近 2')+' 米以安放炸弹。');
  tactic('holy','神圣复仇',2,'半动作','turn',()=>'标准近战命中后可用同一武器对同一目标免费追加标准攻击，命中可再追击，最多额外攻击敏捷加值次。','templar');
  tactic('fury','圣吉列斯之怒',3,'自由','turn',r=>'武器技能、力量和坚韧均 +'+(r>=4?20:10)+'，相应提高 SB 与 TB。','blood');
  tactic('suppress','持续抑制',2,'自由','mission',r=>'守望时可正常移动和攻击，但射击仅可单发或半自动。'+(r>=4?'敌人的压制豁免改为 −30。':''),'dark');
  tactic('tooth','牙和爪',2,'自由','mission',r=>'擒抱对抗可重掷。近战人数优势及闪避额外 +'+(r>=4?20:10)+'，近战格挡 +10。','wolf');
  tactic('lightning','闪电打击',2,'反应','turn',r=>'战斗开始双方均未受突袭时，先获一个突袭轮。'+(r>=3?'之后先攻掷两骰取高。':''),'storm');
  tactic('lead','以身作则',2,'自由','mission',(r,u)=>'所有检定 +'+(Math.floor(u.fel/10)*(r>=4?2:1))+'。每轮可指定一人重掷一次检定，仍含此加值。','ultra');
  const defend=(...args)=>tactic(...args.slice(0,6),args[6]||'',true);
  defend('dig','掘壕固守',3,'全动作','mission',r=>'掩体护甲翻倍。'+(r>=5?'允许移动。':'仅在原地保持静止时生效。'));
  defend('ground','转入地下（寻找掩体）',1,'反应','combat',r=>'中弹时结算第一击后，立即免费移动至多 '+(r>=4?'2':'1')+' 倍敏捷加值米寻找掩体，再结算后续命中。');
  defend('regroup','重新部署',2,'全动作','turn',r=>'任意方向移动 2 倍敏捷加值米，不触发守望或压制射击。'+(r>=4?'可一并装填只需半动作或自由动作的武器。':''));
  defend('soak','浸入火力（分摊命中）',2,'反应','combat',r=>'队友遭可闪避的半自动或全自动命中时，合格目标均分命中，原目标至少保留一击，分摊者不能闪避。'+(r>=4?'也可均分单发远程的伤害。':''));
  defend('strongpoint','强点',3,'全动作','mission',()=>'指定静止据点中心，可用自由或反应标记一名目标。中心支援范围内对标记目标 WS、BS +20，可重掷伤害及以反应作标准攻击。中心移动即结束。');
  defend('spacing','战术空间',1,'全动作','mission',r=>'可互相转让反应，包括天赋提供的反应。'+(r>=5?'维持时每人额外一次反应。':''));
  defend('faith','信仰之甲',2,'自由','mission',r=>'抵御灵能检定 +'+(r>=5?20:10)+'，抵御恶魔的物理攻击和灵能伤害时 TB +'+(r>=5?8:4)+'。','templar');
  defend('pain','不畏疼痛',3,'自由','turn',r=>'护甲和 TB 结算后伤害减半，向上取整。必须采取攻击类动作。'+(r>=5?'允许闪避和格挡。':'不能以反应闪避或格挡。'),'blood');
  defend('immovable','固定防御',2,'全动作','mission',r=>'静止时射击与闪避检定 +'+(r>=4?20:10)+'，所有部位护甲 +4。','dark');
  defend('pack','集群战略',2,'自由','combat',r=>'一名队友放弃未用反应以干扰单一目标，攻击者本回合对它的攻击无法被闪避或格挡。'+(r>=3?'对该目标近战 +10。':''),'wolf');
  defend('shield','盾与剑',2,'自由','mission',r=>'可以为 2 米内队友格挡，近战被命中时可用反应作标准近战反击。'+(r>=5?'格挡 +20。':''),'storm');
  defend('rally','战争口号',0,'自由','instant',(r,u)=>'本场次一次，立即恢复 '+Math.floor(u.fel/10)+' 凝聚力。','ultra');
  const chapters={};
  for(const [key,name,en,aliases] of [
    ['templar','黑色圣堂','Black Templars',['黑色圣殿','黑圣堂','Black Templar']],
    ['blood','圣血天使','Blood Angels',['血天使','Blood Angel']],
    ['dark','暗黑天使','Dark Angels',['黑暗天使','Dark Angel']],
    ['wolf','太空野狼','Space Wolves',['太空狼','Space Wolf']],
    ['storm','风暴守望者','Storm Wardens',['风暴守卫','风暴守护者','Storm Warden']],
    ['ultra','极限战士','Ultramarines',['Ultramarine']]
  ]){
    const keys=list=>Object.keys(list).filter(id=>list[id].chapter===key);
    chapters[key]={name,en,aliases,source:'Core Rulebook pp.217–219, 222–225',solo:keys(solo),tactics:keys(tactics)};
  }
  // Register primary chapters before applying supplements. Resolve descent
  // last so a successor inherits the complete list, never its parent's identity.
  const books=[scope.DWFounding,scope.DWHonour].filter(Boolean);
  for(const book of books){
    for(const [key,c] of Object.entries(book.chapters))chapters[key]={...c,solo:c.solo?.slice(),tactics:c.tactics?.slice()};
    Object.assign(solo,book.solo);
    Object.assign(tactics,book.tactics);
  }
  for(const book of books)for(const [key,c] of Object.entries(book.extra)){
    if(!chapters[key])continue;
    for(const type of ['solo','tactics'])chapters[key][type].push(...c[type]);
  }
  for(const [key,c] of Object.entries(chapters)){
    for(const [type,list] of [['solo',solo],['tactics',tactics]])for(const id of c[type]||[]){
      list[id].key=id;
      list[id].chapter||=key;
    }
  }
  const index=new Map();
  const norm=s=>String(s||'').normalize('NFKC').toLowerCase().replace(/[\s·’'.,—-]/g,'').replace(/(?:战团|chapter)$/,'');
  for(const [key,c] of Object.entries(chapters)){
    for(const type of ['solo','tactics'])c[type]??=chapters[c.parent]?.[type]?.slice()||[];
    for(const label of [c.name,c.en,...c.aliases||[]])index.set(norm(label),key);
  }
  function chapter(u){
    const raw=String(u?.chapter||'');
    for(const label of [raw,...raw.split(/[（()）【】\/|，,]/)]){
      const key=index.get(norm(label));
      if(key)return key;
    }
    return '';
  }
  chapters.templar.note='帝皇冠军挑战智力至少 15 的领袖或冠军时，立即退出小队模式，详见 Honour the Chapter p.14。';
  const variants={medusa:'hands',crimson:'fists',flesh:'blood',nova:'ultra'};
  function rulesOf(u){
    const key=chapter(u);
    return chapters[u?.chapterPath&&variants[key]===u.chapterPath?u.chapterPath:key];
  }
  const hasSolo=(u,k)=>!!solo[k]&&(!solo[k].chapter||!!rulesOf(u)?.solo.includes(k));
  const hasTactic=(u,k)=>!!rulesOf(u)?.tactics.includes(k);
  const actionOf=(t,r)=>t.actionAt?t.actionAt(r):((['support','advance'].includes(t.key)&&r>=3)||(t.key==='holy'&&r>=4))?'自由':t.action;
  const costOf=(t,r,u)=>chapter(u)==='flesh'&&u.chapterPath==='blood'&&['ground','charge'].includes(t.key)?(t.key==='charge'?1:3):t.costAt?t.costAt(r):t.cost;
  scope.DWAbilities={chapter,chapters,variants,rulesOf,hasSolo,hasTactic,oaths,oathKey,solo,tactics,actionOf,costOf};
})(typeof window==='object'?window:globalThis);
