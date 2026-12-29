/* First Founding, printed pp.12–32 and 44–74. Rank is the initiator's. */
(function(scope){
  'use strict';
  const chapters={},extra={},solo={},tactics={};
  const src=p=>'First Founding · p.'+p;
  const add=(id,name,en,page,aliases=[])=>chapters[id]={name,en,source:src(page),aliases,solo:[],tactics:[]};
  add('hands','钢铁之手','Iron Hands',12,['铁手']);
  add('raven','暗鸦守卫','Raven Guard','17–18',['暗鸦守护','鸦卫']);
  add('salamanders','火蜥蜴','Salamanders','24–25',['火蜥蜴战团']);
  add('scars','白疤','White Scars','31–32',['白色伤疤']);
  const group=k=>chapters[k]||(extra[k]??={solo:[],tactics:[]});
  function ability(c,key,name,en,page,action,text,options={}){
    group(c).solo.push(key);
    solo[key]={name,en,source:src(page),rank:chapters[c]?1:3,action,duration:()=>0,text,...options};
  }
  function order(c,key,name,en,p,cost,action,span,defence,text,options={}){
    group(c).tactics.push(key);
    tactics[key]={name,en,source:src(p),cost,action,span,defence,text,...options};
  }
  const freeAt=(n,action='半动作')=>({actionAt:r=>r>=n?'自由':action});
  ability('hands','weakness','绝无软弱','Suffer No Weakness',12,'选择宿敌',r=>
    '本战选定一名敌人。对其获得仇恨，伤害加未修正智力加值的一半，向上取整。血肉苦弱每级计 1 件义体。'+
    (r>=3?'义体达 4 件获得稳固。':'')+(r>=5?'达 5 件时别人对你使用交际技能 −30。':'')+(r>=7?'达 6 件获得不死。':''),
    {limit:'combat',duration:()=>-1,target:true});
  order('hands','ruthless','无情进击','Ruthless Advance',12,2,'半动作','turn',false,()=>'参与者可消耗反应，向最近敌人全程移动。使用者在各自下回合开始前免疫压制。',{...freeAt(4),untilNext:true});
  order('hands','ironStrength','钢铁之力','Strength of Iron',12,2,'半动作','combat',true,r=>'抵御恐惧和凝聚力损害 +'+(r>=4?20:10)+'。抵御远程伤害的 TB +'+(r>=4?4:2)+'。',{keepCombat:true});
  ability('raven','shadows','阴影大师','Master of the Shadows',17,'被动',r=>'隐蔽、跟踪、潜行失败可重掷。'+(r>=3?'攻击受突袭目标穿甲 +'+(r>=7?4:2)+'。':'')+(r>=5?'上述三项检定 +20。':''));
  order('raven','exploit','利用弱点','Exploit Weakness',18,4,'半动作','combat',false,r=>'支援范围内一人用'+(r>=5?'自由':'半')+'动作标记唯一目标。至标记者下回合开始，全队对该目标可重掷伤害，必须采用新结果。',{keepCombat:true});
  order('raven','evasive','闪避移动','Evasive Manoeuvres',18,3,'全动作','mission',true,r=>'移动不触发敌方守望。'+(r>=3?'免疫压制。':'避免压制的检定 +20。'));
  ability('salamanders','fireBorn','火焰降生','Fire-Born',24,'被动',r=>'选一件制式或标志性装备武器，赋予久经考验（Proven 2），或移除不可靠、失衡、笨重中的一项。'+(r>=3?'无视自身着火的影响。':'')+(r>=5?'影响你的事件不再使小队损失凝聚力。':'')+(r>=7?'被你点燃的敌人每轮改受 2d10 伤害，无视护甲。':''));
  order('salamanders','intoFires','步入战火','Into the Fires of Battle',24,3,'自由','turn',false,r=>'立即半程移动，并用任意远程武器作两次标准攻击。'+(r>=3?'可用一次半自动或全自动替换这两次攻击。':''));
  order('salamanders','anvil','进入战砧','Unto the Anvil of War',25,3,'全动作','mission',true,r=>'TB +2。'+(r>=5?'免疫恐惧、压制和震慑，移动不减。':'计算移动时敏捷加值减半，向上取整。'));
  ability('scars','wind','风驰电掣','As Swift as the Wind',31,'射击后 · 每轮一次',r=>
    '射击后通过普通敏捷检定，载具改用驾驶或操纵。可免费'+(r>=7?'全程移动或让载具按战术速度移动。':'半程移动或让载具按半战术速度移动，向上取整。')+
    (r>=3?'攻击受突袭或未察觉的目标命中 +10、伤害 +2。':'')+(r>=5?'移动用敏捷加值 +1，载具战术速度 +1 米，小队模式仍有效。':''));
  order('scars','swiftAssault','迅捷攻击','Swift Assault',32,3,'自由','mission',false,r=>'本轮采取过移动类动作时，可再用一个半动作。含载具移动，不含闪避，不得重复同一动作。'+(r>=4?'敌人对参与者的攻击闪避、格挡 −10。':''));
  order('scars','sudden','陡然撤退','Sudden Withdrawal',32,2,'全动作','turn',true,()=>'指定自己或一名支援范围内队员压制射击。其余参与者随后立即向远离敌人的方向移动，最多 2 倍敏捷加值米。',{actionAt:r=>r>=5?'半动作':'全动作'});
  ability('blood','descent','天使降临','Descent of Angels',44,'战斗开始 · 喷气背包',r=>'需要喷气背包，获得飞行(18) '+r+' 轮，本战先攻骰视作 10。'+(r>=5?'本战首次攻击若至少 2 成功度，目标震慑 1 轮。':'')+(r>=7?'使用背包移动的轮次，敌人攻击你 −20。':''),{limit:'session',duration:r=>r});
  order('blood','crimsonTide','猩红浪潮','Crimson Tide',44,3,'全动作','mission',false,r=>'冲锋时获得恐惧(1)，已有恐惧则提高 1 级，至多 3。'+(r>=4?'冲锋距离改为敏捷加值的 4 倍。':''));
  order('blood','conviction','信念','Conviction','44–45',2,'自由','mission',true,r=>'敌人远程攻击发动者以外的杀戮小队成员 −20。'+(r>=4?'敌人冲锋队员前须通过普通意志检定，否则必须改为冲锋发动者。':''));
  ability('dark','stormVengeance','复仇风暴','Storm of Vengeance',52,'连射、守望或压制时',r=>'发动后本回合下一次半自动、全自动、守望或压制射击若命中，成功度 +'+(r>=7?3:2)+'。'+(r>=5?'针对该次攻击的闪避 −20。':''),{limit:'combat',duration:()=>1});
  order('dark','angelWrath','天使之怒','Angel’s Wrath',53,2,'全动作','mission',false,r=>'敌人对参与者的攻击闪避、格挡 −'+(r>=4?20:10)+'。');
  order('dark','lastBreath','至死方休','With Every Last Breath',53,2,'自由','mission',true,r=>'忽略疲劳且不会震慑。'+(r>=5?'无视未导致死亡或严重身体损毁的致命伤效果，失眼、断肢等仍生效。':''));
  ability('fists','indomitable','不屈防御','Indomitable Defense','55–56','回合开始 · 自由',r=>'非凡坚韧倍率提高 '+(r>=7?2:1)+' 级。'+(r>=5?'闪避与格挡 +10。':''),{limit:'session',duration:r=>r});
  order('fists','breach','突入缺口','Unto the Breach',56,3,'全动作','mission',false,r=>'接近敌方设防据点、发起强攻时使用。免疫恐惧，冲锋时移动减益降低一级。'+(r>=5?'此次强攻期间每人有 1 个额外命运点，期限由 GM 判定。':''));
  order('fists','exemplarStoic','坚忍典范','Exemplar of Stoicism',56,1,'自由','combat',true,r=>'发动者须身负致命伤仍在作战。查致命伤效果表时结果降低 '+r+' 级，最低 1 级，累计伤势不变。',{keepCombat:true});
  ability('wolf','saga','英雄传奇','Hero’s Saga','64, 66','任务宣誓时三选一',r=>
    '任务结束未完成誓约，声望 −1d5。熊之传奇可将单击减伤后的伤害减半上取整，共 '+Math.ceil(r/2)+' 次，须终结一名主宰或单独斩杀三名精英。天生战士可用 '+r+' 次，上一回合每杀一敌近战命中 +10、每削减一点规模 +1，须近战斩杀十敌，每三规模折算一敌。巨兽杀手可重掷 '+r+' 次针对巨大及以上或 TB≥10 目标的攻击骰，须亲手终结一名此类敌人。');
  order('wolf','hunt','狩猎','The Hunt',66,1,'自由','turn',false,r=>'战斗开始时宣告并占用首回合全动作。向敌人移动至多 '+(r>=4?2:1)+' 倍敏捷加值米，各作普通威吓。至发动者下回合开始，每位成功者使受攻击敌人闪避和格挡 −5。',{untilNext:true});
  order('wolf','counterCharge','反冲锋','Counter-Charge',66,3,'反应','turn',true,r=>'敌人冲锋队员时，可抢在其攻击前向其冲锋并标准攻击。'+(r>=5?'幸存敌人须通过普通坚韧检定，否则震慑并失去该次攻击。':''));
  ability('ultra','student','圣典研习者','Student of the Codex',73,'被动 · 投先攻时',r=>'全部战术技能视为基础。投先攻时通过 GM 选定的战术检定，本战可重掷检定的次数为成功度加'+(r>=5?'智力加值。':' 1。')+(r>=7?'可花 3 次重掷使一项技能检定自动成功，成功度等于智力加值。':''));
  order('ultra','synchronised','同步突击','Synchronised Assault',73,3,'自由','combat',false,r=>'投先攻时宣告。'+(r>=4?'本战每轮开始时':'首轮开始前')+'可自由交换参与者先攻，使用先攻序列箭头调整。',{keepCombat:true});
  order('ultra','coordinated','协同打击','Coordinated Strike',73,2,'自由','turn',false,r=>'至发动者下回合开始，攻击本战术中已被队员击中过的目标时伤害 +'+(r>=4?5:2)+'。',{untilNext:true});
  order('ultra','tacticalWithdrawal','战术撤退','Tactical Withdrawal',73,3,'反应','turn',true,r=>'受近战攻击后立即脱离并远离敌人，最多移动 '+(r>=5?2:1)+' 倍敏捷加值米。');
  order('ultra','considered','审慎防御','Considered Defence','73–74',3,'全动作','mission',true,r=>'三选一，掩体 +4 AP、免费移动敏捷加值米或多一次反应。改选需'+(r>=3?'自由':'半')+'动作。');
  scope.DWFounding={chapters,extra,solo,tactics};
})(typeof window==='object'?window:globalThis);
