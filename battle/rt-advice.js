/* Rogue Trader Core Rulebook (v1.4 errata). References use printed page numbers.
   Names follow the RT card generator and the Chinese handbook. */
(function (scope) {
  'use strict';

  const careers = [];
  const byCareer = new Map();
  const byName = new Map();
  const normal = text => text.normalize('NFKC').toLowerCase().replace(/[\s‐‑‒–—−-]/gu, '');

  function register(table, labels, name, page, rule) {
    const entry = Object.freeze({name, rule, page: String(page)});
    for (const alias of labels.split('|')) table.set(normal(alias), entry);
    return entry;
  }

  function career(labels, title, page, rule) {
    const careerName = labels.split('|')[0];
    careers.push(careerName);
    return register(byCareer, labels, careerName + ' · ' + title, page, rule);
  }

  function advice(labels, page, rule) {
    return register(byName, labels, labels.split('|')[0], page, rule);
  }

  const faith = '免疫恶魔威压。花 1 命运，本次遭遇免恐惧检定且不再获得错乱点、腐化点。燃烧 1 命运可抵消一次恶魔或灵能攻击。';
  career('行商浪人|Rogue Trader', '卓越领袖', 72,
    '每轮一次自由动作，令一名你能看见、且能听见你的盟友在一次检定中 +10。不能自用。舰战每战略回合一次，盟友须能看见并听见你。');
  career('首席武装员|Arch-Militant', '武器大师', 72,
    '只对预选的一类武器生效。使用时命中 +10、伤害 +2、先攻 +2，先确认是近战、投掷、手枪、基础还是重型。');
  career('超然星语者|超凡星语者|星语者|Astropath Transcendent|Astropath', '灵魂绑定与盲眼之视', '72, 159',
    '抵抗附体、对抗恶魔或其效果时意志 +20。亚空间危险多掷一枚 d10 后弃任一枚。聚能可花 1 命运提高本次灵能等级 1 点。免受针对视觉的效果，无法看见不可接触者。');
  career('勘探者|Explorator', '勘探者植入物', '72, 147, 366',
    '核对机械教植入物和所选仿生部件的具体能力。初始可另选至多两件普通工艺植入物，按所装部位和工艺判定。');
  const missionary = career('传教士|Missionary', '纯洁信仰', '72, 104', faith);
  career('导航者|导航员|Navigator', '无睑凝视', '72, 180',
    '全动作，一次意志分别对抗 15 米内看向第三眼的敌友，雾中 5 米。初阶胜出造成 1d10＋意志加值的能量伤害，无视护甲和 TB，眩晕 1 轮。自身疲劳 +1，失败至少一级改为 +2。进阶和免疫见原表。');
  career('管家|Seneschal', '知识探求者', 72,
    '花 1 命运，以最短所需时间自动通过一次密语、知识或逻辑检定。商业、探询或估价成功时另加一成功度。');
  career('虚空伍长|Void-master', '专精重投', 72,
    '只重投已选专精的失败检定。可选星舰机动动作、舰载射击动作、舰上探测或小型飞船驾驶之一。炮术专精不适用于个人射击。');

  // Talents. An alias only changes lookup, never the text shown to the GM.
  advice('气势威严|Air of Authority', 94, '指挥检定成功时，可影响 1d10＋交际加值名非敌对 NPC。');
  advice('双巧手|双手灵巧|Ambidextrous', 94,
    '免副手 −20。配合双持客同时用两把武器时，两手各 −10。');
  advice('傲慢护甲|Armour of Contempt|Armor of Contempt', 94,
    '每次获得的腐化点减 1，最低为 0。自由动作意志成功可忽略累积腐化的影响 1 轮。');
  advice('杀手打击|刺客打击|Assassin Strike', 94,
    '每轮一次，近战攻击后特技检定成功可自由移动半速，不引发对手的借机攻击。');
  advice('自动血浆|Autosanguine', 94, '接受治疗时一律视为轻伤，每天自然恢复 2 点伤害。');
  advice('意志堡垒|Bastion of Iron Will', 94, '涉及灵能感知或灵能技巧的对抗检定中，防御方的灵能等级翻倍。');
  advice('战斗狂怒|Battle Rage', 94, '处于狂暴时仍可招架。');
  advice('狂战士冲锋|Berserk Charge', 94, '冲锋的武技加值改为 +20。');
  advice('剑术大师|Blademaster', 94, '每轮可重投一次刃类武器的失手攻击，含链锯武器、动力剑和动力斧。');
  advice('盲斗|Blind Fighting', 95, '雾、烟、黑暗等视野受阻造成的减值减半。');
  advice('稳健肌肉|稳定肌肉|Bulging Biceps', 95, '未架设重武器也能半自动或全自动射击，免未架设的 −30。');
  advice('轻身坠|Catfall', 95, '坠落时可用自由动作检定敏捷。成功及每一成功度各使计算伤害的高度减少敏捷加值米。');
  advice('清扫与净化|Cleanse and Purify', 95, '目标为避开你的喷火武器进行敏捷检定时 −20。');
  advice('战斗队形|Combat Formation', 95, '掷先攻前，队伍中其他成员可选择用你的智力加值代替自己的敏捷加值。');
  advice('格斗大师|Combat Master', 96, '近战中敌方无法靠人数优势获得围攻加值。');
  advice('战斗直觉|Combat Sense', 96, '掷先攻时可用感知加值代替敏捷加值。');
  advice('反戈一击|反击|Counter Attack', 96, '招架成功后可立即用招架武器反击原攻击者，属自由动作，武技 −20。');
  advice('致命射击|Crack Shot', 96, '远程攻击已经造成致命伤时，此击伤害再 +2。');
  advice('断裂打击|Crippling Strike', 96, '近战攻击已经造成致命伤时，此击伤害再 +4。');
  advice('粉碎打击|Crushing Blow', 96, '近战伤害 +2。');
  const deadeye = advice('死眼神射|Deadeye Shot', 96, '远程指定部位攻击的减值改为 −10。');
  advice('命硬|Die Hard', 96, '因失血判定是否死亡时可掷两次，取有利结果。');
  advice('缴械|Disarm', 96, '近战全动作，对抗武技。胜出时敌人丢下武器，达到三成功度可直接夺到手中。');
  advice('骇人语调|Disturbing Voice', 96, '主动使用时，恐吓和审讯 +10，非威胁性的交际检定 −10。');
  advice('双人战队|Double Team', 97, '围攻时武技额外 +10。若双方队友都有此天赋，各额外 +20。');
  advice('双重射击|Dual Shot', 97,
    '双手枪全动作合击，可瞄准，免双持 −20。一次射击检定决定两枪，分别扣护甲后合计只扣一次 TB。一次成功闪避避开两击。');
  advice('双重打击|Dual Strike', 97,
    '双近战全动作合击，可瞄准，免双持 −20。一次武技检定决定两击，分别扣护甲后合计只扣一次 TB。一次成功闪避或招架挡下两击。');
  advice('至死方休|Duty Unto Death', 97, '战斗结束前忽略伤势、疲劳与眩晕的影响。照常记录伤害，致死效果仍会生效。');
  advice('电能救助|Electrical Succour', 97, '接触运作中的供电机器或满电电池，冥想 1 分钟后检定坚韧 +10。成功移除 1 疲劳，每成功度再移除 1。');
  advice('电子接口使用|Electro Graft Use', 97, '连接数据端口时，基础知识、探询或科技使用检定 +10。');
  advice('能量缓冲|Energy Cache', 97, '使用流明充能、流明震击或流明爆裂时免除其疲劳代价。');
  const stabilised = '重武器总视为已架设。半自动和全自动均可用半动作，且免移动连射减值。';
  const bionic = advice('增强型生化骨架|Enhanced Bionic Frame', '98, 364', '获得自动稳定。' + stabilised);
  advice('亚空间的青睐|Favoured by the Warp|Favored by the Warp', 98, '掷灵能现象时掷两次，选择较有利的结果。');
  advice('无所畏惧|Fearless', 98, '免疫恐惧和压制。要撤退或脱离战斗，须先通过意志检定。');
  advice('反馈尖叫|Feedback Screech', 98, '30 米内能听见且无防护的生物都须检定意志，失败者下回合失去半动作。');
  advice('狂暴|Frenzy', '98–99',
    '整轮激怒自己，下轮起武技、力量、坚韧、意志 +10，射击、智力 −20。优先全力近战最近敌人，通常不能招架或撤退，免恐惧、压制、眩晕和疲劳。');
  advice('狂怒突击|Furious Assault', 99, '全力攻击命中后可花本轮反应，以相同修正向同一目标追加一次攻击。');
  advice('守护者|Guardian', 99, '每场战斗一次，可打断动作，放弃下轮全部动作，与 2 米内无阻挡的盟友换位，代其承受攻击。');
  advice('赐福枪械|Gun Blessing', 99, '全动作，智力检定成功可为 10 米内至多等于智力加值数量的枪械排除卡壳。');
  advice('快枪手|Gunslinger', 99, '双持手枪射击时两手各 −10，另有双巧手则两手均免罚。');
  advice('难以瞄准|Hard Target', 99, '冲锋或奔跑后，敌人射击你时 −20，持续到你的下回合开始。');
  advice('强韧体魄|Hardy', 99, '接受治疗时一律视为轻伤。');
  advice('宿敌|仇恨|Hatred', 99, '只对选定的敌人群体生效，近战武技 +10。');
  advice('敏锐感官|Heightened Senses', 100, '专门使用所选感官的检定 +10，例如依赖视觉的警觉。普通射击、武技检定不适用。');
  advice('胯射|Hip Shooting', 100, '全动作可在完整移动中使用远程武器单发射击一次。');
  advice('能手飞行员|Hotshot Pilot', 100, '已掌握的飞控技能 +10，其他飞控技能视为基础技能。');
  const improvedWarpSense = advice('进阶亚空间感知|Improved Warp Sense', 100, '可用自由动作进行灵能感知。');
  advice('独立瞄准|Independent Targeting', 100, '双枪可各自瞄准相距超过 10 米的两个目标。连射分配命中的范围规则照常。');
  advice('赴汤蹈火|Into the Jaws of Hell', 100, '看得见你的随从免恐惧和压制。船员知道你在船上时，士气 +5。');
  advice('纪律严明|Iron Discipline', 100, '能看见你的下属可重投恐惧和压制检定，人数上限为意志加值。率领跳帮时指挥 +10。');
  advice('铁下巴|Iron Jaw', 100, '受到眩晕时，坚韧检定成功即可忽略。');
  advice('见怪不怪|Jaded', 100, '寻常恐怖不会引起恐惧检定或错乱点，亚空间等超自然恐怖仍生效。');
  advice('鲤鱼打挺|Leap Up', 100, '从卧倒起身只需自由动作。');
  advice('最后生还者|Last Man Standing', 101, '免疫手枪及基础武器的压制。抵挡远程攻击时，保护你的掩体 AP +1。');
  const lightning = advice('闪电快攻|闪电攻击|Lightning Attack', 101,
    '全动作可做三次近战攻击，取代迅捷攻击，不能与双重打击合用。有对应双持天赋时仅一手多击，另一手一击。');
  advice('闪电反射|Lightning Reflexes', 101, '先攻使用双倍敏捷加值。已有非自然敏捷时将其倍数提高 1。');
  advice('浅睡者|Light Sleeper', 101, '处理警觉检定和突袭时，睡眠中的角色也视为清醒。');
  advice('仇恨连祷|Litany of Hate', 101, '全动作，魅力检定成功后选择附近盟友，人数上限为交际加值。本次遭遇中，他们近战对抗你的宿敌时武技 +10。');
  advice('逻辑植入物|Logis Implant', 101, '花本轮反应，科技使用成功则武技、射击 +10，持续到下回合结束。另做坚韧检定，失败得 1 疲劳。');
  advice('流明爆裂|Luminen Blast', 101, '半动作攻击，射击命中 10 米内单个目标造成 1d10＋意志加值的能量伤害。使用者坚韧失败得 1 疲劳。');
  advice('流明震击|Luminen Shock', '101–102', '半动作攻击，近战武技或擒抱成功造成 1d10+3 能量伤害，附带电击。使用者坚韧失败得 1 疲劳。');
  advice('机械师阵列|Machinator Array', 102, '力量、坚韧各 +10，敏捷、交际各 −5。检查角色卡是否已计入。体重变为三倍，无法游泳或漂浮。');
  advice('磁力优雅|Maglev Grace', 102, '半动作启动，每轮半动作维持，悬浮 1d10＋坚韧加值分钟。可将坠落伤害改为 1d10+3 冲击，需重新充能才能再用。');
  advice('磁力腾跃|Maglev Transcendence', 102, '半动作启动，每轮半动作维持，悬浮 2d10＋坚韧加值分钟。移动时可达奔跑速度，启用期间免坠伤，每次耗半数电力。');
  advice('狙击手|Marksman', 102, '忽略远距离和极远距离的射击减值，射程上限不变。');
  advice('领主和指挥官|Master and Commander|Master & Commander', 102, '用半动作指挥盟友化解敌方围攻优势，持续到自己的下回合。防御跳帮时可用半动作给予守军 +10。');
  advice('外科专家|Master Chirurgeon', 102, '医疗检定 +10。对重伤或致命伤患者，急救成功恢复 2 点。患者避免失去肢体的坚韧检定 +20。');
  advice('强力射击|Mighty Shot', 103, '远程伤害 +2。');
  advice('钢铁神经|Nerves of Steel', 103, '避免或解除压制的意志检定失败时可重投。');
  advice('偏执狂|Paranoia', 103, '先攻 +2。');
  advice('精密打击|Precise Blow', 104, '近战指定部位攻击免 −20。');
  const pureFaith = advice('纯洁信念|纯洁信仰|纯净信仰|Pure Faith', 104, faith);
  advice('清除不洁|Purge the Unclean', '104–105', '花 1 命运对抗亚空间实体的意志，可用半动作将其驱离意志加值的两倍米数，2d5 轮内不得靠近。也可用全动作驱除附体。燃烧命运造成伤害另见第 105 页。');
  advice('快手拔枪|快速拔枪|Quick Draw', 105, '可用自由动作准备手枪、基础远程武器或单手近战武器。');
  advice('快速反应|Rapid Reaction', 105, '遭到突袭时，敏捷检定成功可正常行动。');
  advice('快速装弹|快速装填|Rapid Reload', 105, '装填时间减半，向下取整。原为半动作则改为自由动作。');
  advice('抵抗|Resistance', 105, '抵抗所选效果时检定 +10，先核对括号内的适用类别。');
  advice('敬畏仪式|Rite of Awe', 105, '吟唱 2 分钟，期间不能交流。50 米内人类无论能否听见，意志失败者的下次技能检定 −10。');
  advice('恐惧仪式|Rite of Fear', 105, '吟唱 2 分钟，期间不能交流。50 米内人类无论能否听见，都将你视为恐惧 1。');
  advice('纯净思维仪式|Rite of Pure Thought', 105, '免疫恐惧、压制及由情绪波动引发的效果。');
  advice('认可仪式|Rite of Sanctioning', 105, '可以预选的普通灵能现象替换掷出的普通现象，不能替换亚空间危险。');
  const sharp = advice('神射手|Sharpshooter', 106, '远程指定部位攻击免 −20，取代死眼神射。');
  advice('皮糙肉厚|Sound Constitution', 106, '每取得一次承伤上限 +1，先核对角色卡是否已计入。');
  advice('冲刺|Sprint', 106, '完整移动可多走等于敏捷加值的米数，奔跑可翻倍 1 轮。连续两回合使用得 1 疲劳。');
  advice('灵活侧步|侧步|Step Aside', 106, '每轮多一次只能用于闪避的反应。同一次攻击不能闪避两次。');
  advice('顽固心智|Strong Minded', 106, '抵抗影响心智的灵能时可重投失败的意志检定，纯物理效果除外。');
  advice('准确打击|Sure Strike', 106, '近战命中部位可从原骰值和倒序值中任选其一。');
  const swift = advice('迅捷攻击|Swift Attack', 106, '全动作可做两次近战攻击。有对应双持天赋时仅一手多击，另一手一击。');
  advice('撂倒|Takedown', 107, '半动作，武技检定前宣告。若本应造成至少 1 点伤害，改为无伤害，目标坚韧失败则眩晕 1 轮。另可免击晕动作的 −20。');
  advice('才华横溢|Talented', 107, '仅所选技能的检定 +10。先核对卡面最终检定值是否已经计入。');
  advice('一敲就好|Technical Knock', 107, '半动作，触碰一把枪即可排除卡壳，每轮限一把。');
  advice('帝皇护佑|The Emperor Protects', 107, '花 1 命运，本遭遇自己与至多意志加值名盟友免恐惧、压制，敌方攻击你们时 −10。命中后掷伤害前可燃烧 1 命运替盟友抵消一击。');
  advice('血肉苦弱|The Flesh is Weak|Flesh is Weak', '107, 365–366', '获得机械特质。每次购入增加 1 点全身护甲，核对卡面，避免与同一来源的机械护甲重复。');
  advice('硬茬|True Grit', 107, '本次新受的致命伤减半，向上取整。普通伤害和原有致命伤不减。');
  advice('双持客|双持者|Two-Weapon Wielder', '107, 246', '全动作各攻击一次，通常两手各 −20。枪剑混用须兼有射击、近战两类双持。副手招架不受副手减值。');
  const unarmedMaster = advice('徒手大师|Unarmed Master', 107, '徒手伤害改为 1d10＋力量加值的冲击伤害，移除原始属性。');
  const unarmedWarrior = advice('徒手战士|Unarmed Warrior', '107–108', '徒手伤害改为 1d10−3＋力量加值的冲击伤害，仍属原始。对持械敌人免徒手攻击减值。');
  advice('不屈信念|Unshakable Faith|Unshakeable Faith', 108, '恐惧检定失败可重投。');
  advice('虚空战术家|Void Tactician', 108, '使用星舰武器时射击 +10。');
  advice('铜墙铁壁|Wall of Steel', 108, '每轮多一次只能用于招架的反应。同一次攻击不能招架两次。');
  advice('亚空间亲和|Warp Affinity', 108, '掷灵能现象后可放弃结果，承受 1d5 腐化点并无修正重投。与认可仪式互斥。');
  advice('亚空间导管|Warp Conduit', 108, '推动灵能时灵能等级再提高 1，灵能现象骰值 −10。');
  const warpSense = advice('亚空间感知|Warp Sense', 108, '进行灵能感知只需半动作。');
  advice('正义之怒|Wrath of the Righteous', 108, '此为信仰天赋。攻击时花 1 命运额外造成 1d5 伤害。也可燃烧 1 命运，使一次成功攻击造成武器最大伤害再加 1d10，掷出 10 可继续。');

  // Creature traits, including traits recorded under talents in exported cards.
  const auto = advice('自动稳定|自动稳定器|Auto-Stabilised|Auto-Stabilized', 364, stabilised);
  advice('目盲|盲目|Blind', 364, '视觉检定和射击检定自动失败。武技以及大多数依靠视觉的其他检定 −30。');
  advice('残暴冲锋|狂暴冲锋|Brutal Charge', 364, '冲锋命中时伤害 +3。');
  advice('爬行者|Crawler', 364, '基础移动使用敏捷加值的一半，向上取整，穿越困难地形免罚。');
  advice('恶魔|Daemonic|Demonic', 364, '通常受击时 TB 翻倍。灵能武器、灵能、神圣攻击或其他具恶魔特质者造成的伤害除外。免疫疾病和毒素。');
  advice('夜视能力|夜视|黑暗视觉|Dark-sight', 364, '黑暗中也可正常视物，免光照不足造成的减值。');
  advice('虚体|Incorporeal', '364–365', '普通武器无效，通常也不能伤害实体。恶魔、亚空间生物、虚体、灵能和灵能武器可正常伤害虚体。');
  advice('恐惧|Fear', '365, 294–295', '恐惧 1 至 4 的意志修正依次为 0、−10、−20、−30。战斗中失败掷 1d100，每失败度再 +10，查表 10-4。');
  advice('超然物外|From Beyond', 365, '免疫恐惧、压制、错乱点及影响心智的灵能。');
  advice('机械|Machine', '365–366', '各部位按特质等级获得 AP，护甲可抵御火焰伤害。无需呼吸，免疫真空、严寒和影响心智的灵能。');
  advice('多臂|Multiple Arms', 366, '坚韧 +10，攀爬、游泳等涉及移动的力量检定 +10。可用多重攻击动作攻击两次。');
  advice('天然护甲|自然护甲|Natural Armour|Natural Armor', 366, '每个部位均获得特质标明的护甲点，检查是否已经计入卡面 AP。');
  advice('天然武器|自然武器|天生武器|Natural Weapons|Natural Weapon', 366, '视作持械，用武技攻击，默认伤害 1d10＋力量加值，属原始。不能用天然武器招架，不能被普通缴械。');
  advice('再生|Regeneration', 367, '每轮自己回合开始时做坚韧检定，成功恢复 1 点伤害。死亡后不再生效。');
  advice('健壮|稳固|Sturdy', 368, '抵抗擒抱和撂倒天赋的检定 +20。');
  advice('奇异生理|Strange Physiology', 368, '所有部位按躯干结算。累计伤害达到或超过承伤上限即死亡。');
  advice('噩梦造物|The Stuff of Nightmares|Stuff of Nightmares', 368, '通常免疫流血、眩晕、中毒、疾病和不直接致死的致命伤效果。灵能、灵能武器和神圣攻击除外。');
  advice('毒性|Toxic', 368, '被天然武器命中后做坚韧检定，失败通常受 1d10 伤害，无视护甲。特殊传播和毒效以生物条目为准。');
  const stats = ['武技', '近战', '射击', '弹道技能', '力量', '坚韧', '敏捷', '智力', '感知', '意志', '意志力', '社交', '交际', '魅力'];
  const statsEN = ['Weapon Skill', 'Ballistic Skill', 'Strength', 'Toughness', 'Agility', 'Intelligence', 'Perception', 'Willpower', 'Fellowship'];
  advice(['非自然属性', '超自然属性', 'Unnatural Characteristic', ...stats.map(s => '非自然' + s),
    ...stats.map(s => '超自然' + s), ...statsEN.map(s => 'Unnatural ' + s)].join('|'), 368,
    '对应属性加值初次 ×2，重复取得时倍数逐次加 1。该属性对抗检定成功时，成功度加上该倍数。移动力仍看未调整的敏捷加值。');
  advice('非自然速度|Unnatural Speed', 368, '计算移动力时，将体型等调整后的敏捷加值翻倍。');
  advice('亚空间不稳定性|Warp Instability', 368, '受伤后截至自己下回合结束若未使别人受伤或获得错乱点，做意志检定。失败受 1 伤害，每失败度再 +1，达到承伤上限则放逐。');
  advice('亚空间武器|Warp Weapon', 368, '无视普通实体护甲和掩体。神圣护甲、灵能活性材料及力场仍可防护。');

  // Only include skills with a concrete use at the table.
  advice('特技|杂技|Acrobatics', 77, '脱离近战时通过特技检定，可把脱离动作缩短为半动作。');
  advice('魅力|Charm', 78, '处于领导地位时可激励所属团体。成功后该团体下次技能检定 +10。');
  advice('柔术|Contortionist', 80, '被擒抱时可用柔术对抗控制者的力量。胜出即可脱离，失败仍处于擒抱中。');
  advice('闪避|Dodge', '81, 239', '用一次反应闪避近战或远程攻击。对半自动和全自动射击，成功避开一发，每成功度再避开一发。');
  advice('医疗|医疗学|Medicae', 83, '急救用全动作，一次检定处理多处未治疗伤。成功时轻伤恢复智力加值点，重伤或致命伤恢复 1 点。无论成败，不得对同一伤势再次急救。');
  advice('灵能感知|Psyniscience', 84, '全动作感知亚空间异常。星语者也可对抗干扰通信，干扰方每相距 1 虚空单位 −10，胜出可阻断目标舰星语收发。');

  function lookup(table, value) {
    if (typeof value !== 'string') return;
    // Drop specialisations, skill advances and numeric trait ranks, never
    // search their contents. E.g. “密语（行商浪人）” is not a career.
    const title = value.normalize('NFKC').split(/[(【\[:+×*]/, 1)[0]
      .replace(/\s*[xX]?\s*\d+\s*%?\s*$/, '').trim();
    const match = table.get(normal(title));
    if (match) return match;
    // A bilingual card may print both names with no punctuation.
    const pair = title.match(/^([\u3400-\u9fff]+)\s*([a-z].*)$/i);
    if (pair) {
      const first = table.get(normal(pair[1]));
      if (first && first === table.get(normal(pair[2]))) return first;
    }
  }

  function forUnit(unit) {
    const result = new Set();
    if (!unit) return [];
    const profession = lookup(byCareer, unit.career);
    if (profession) result.add(profession);
    for (const field of [unit.talents, unit.traits, unit.skills]) {
      if (!Array.isArray(field)) continue;
      for (const value of field) {
        const match = lookup(byName, value);
        if (match) result.add(match);
      }
    }
    for (const [higher, lower] of [[missionary, pureFaith], [lightning, swift], [improvedWarpSense, warpSense],
      [sharp, deadeye], [unarmedMaster, unarmedWarrior], [bionic, auto]]) {
      if (result.has(higher)) result.delete(lower);
    }
    return [...result];
  }

  scope.RTAdvice = Object.freeze({careers: Object.freeze(careers), forUnit});
})(typeof window === 'object' ? window : globalThis);
