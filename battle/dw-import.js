// 死亡守望 · 战锤40K人物卡生成器 D100 1.0.2。TXT/MD 为最终卡，JSON 为开卡草稿。
(function (root) {
'use strict';
const kit=typeof D100Kit!=='undefined'?D100Kit:require('./d100-kit.js');
const stats = {WS:'武器技能',BS:'射击技能',S:'力量',T:'坚韧',Ag:'敏捷',Int:'智力',Per:'感知',WP:'意志',Fel:'交际'};
const clean = v => typeof v==='string' ? v.trim() : '';
const norm = v => clean(v).normalize('NFKC').replace(/[−–—]/g,'-');
const list = v => Array.isArray(v) ? v : [];
const own = (o,k) => o!=null && Object.prototype.hasOwnProperty.call(o,k);
const names = s => s.split(/[、，,；;](?![^（）()]*[）)])/).map(clean).filter(v=>v && !/^(无|—|-)$/.test(v));
const bonus = n => Math.floor(n/10);
const fields = v => v.split(/　+|\s{2,}/).map(clean);
function check(valid,message) { if(!valid)throw new Error(message); }
function number(v,label,lo=0,hi=999) {
  const s=typeof v==='number' ? String(v) : norm(v);
  check(/^[+-]?\d+$/.test(s) && +s>=lo && +s<=hi,'请检查死亡守望角色卡中的「'+label+'」。');
  return +s;
}
function health(u,hp,fate) {
  const [current,max=current]=String(hp??'').split('/');
  const [left,total=left]=String(fate??'').split('/');
  u.max=number(max,'承伤上限',1);
  u.hp=number(current,'当前承伤',-999,u.max);
  u.maxFate=number(total,'命运上限');
  u.fate=number(left,'命运',0,u.maxFate);
}
const skillMap=new Map([
  ['指挥',['command','fel']],['闪避',['dodge','ag']],['警觉',['awareness','per']],
  ['灵能感知',['psyniscience','per']],['医疗',['medicae','int']],['技术应用',['tech','int']],
  ['恐吓',['intimidate','s']],['躲藏',['concealment','ag']],['潜行',['silentMove','ag']]
]);
function skill(u,label,training,total) {
  const trained=!/未受训|未训练/.test(training);
  const level=Number(norm(training).match(/\+?(10|20)\b/)?.[1]||0);
  if(trained)u.skills.push(label+(level?'+'+level:''));
  const entry=skillMap.get(label);
  if(!entry)return;
  const [key,attr]=entry;
  if(key==='command') {
    u.commandTrained=trained;
    u.command=trained?level:0;
  }
  u.skillTotals[key]=total==null ? u[attr]+level : number(total,label,-999);
}

const categories=new Map([['Melee','近战'],['Melee/Thr','近战'],['Pistol','手枪'],['Basic','基础'],['Heavy','重型'],['Thrown','投掷']]);
// 解析武器本行的伤害。近战预览另列含 SB 的结果，战斗时才加 SB。
function weapon(u,name,carried,qty,profile,noSB=false) {
  if(!profile)return;
  const [,key,dmg,pen,qualities='',rng='',rof='',size=0,reload='']=profile;
  const category=categories.get(key), melee=category==='近战', thrown=category==='投掷';
  const hit=/^(\d{1,2})d(10|5)([+-]\d{1,3})?([IERX])$/i.exec(dmg);
  const rate=/^([S-])\/(\d+|-)\/(\d+|-)$/i.exec(rof);
  const reach=/^(?:(\d+)|SB[x×](\d+))m?$/i.exec(rng);
  const clip=melee?0:thrown?qty:+size;
  if(!category || !hit || !+hit[1] || +hit[1]>20 || !/^\d+$/.test(pen))return;
  if(!melee && (!rate||!reach||!(clip>0)))return;
  const single=melee || rate[1].toUpperCase()==='S',semi=melee?0:+rate[2]||0,full=melee?0:+rate[3]||0;
  if(!single&&!semi&&!full)return;
  return {name,melee,category,type:hit[4].toUpperCase(),damage:hit[1]+'d'+hit[2]+(hit[3]||''),
    pen:+pen,range:melee?0:reach[1]?+reach[1]:u.sb*reach[2],single,semi,full,clip,ammo:clip,
    reload,qualities,carried,noSB};
}
function specialWeapon(u,name,carried) {
  if(name==='提取器')return weapon(u,name,carried,1,['','Melee','1d10+2R',10,'不加力量'],true);
  if(name==='阿斯塔特伺服臂')return weapon(u,name,carried,1,['','Melee','2d10+14I',10,'固定力量，每轮一次，反应或标准攻击'],true);
}
function textGear(u,cells,warnings) {
  const [label,status,, ,description]=cells;
  if(!description||label==='装备'||/^[-:]+$/.test(label))return;
  const name=label.replace(/\s*×\s*\d+$/,'');
  const qty=+(label.match(/×\s*(\d+)$/)?.[1]||1),carried=!/已穿戴|已装备/.test(status);
  const d=norm(description.split('\n')[0]);
  let item=specialWeapon(u,name,carried);
  if(!item && d.includes('类别')) {
    const profile=['',d.match(/类别\s*([a-z/]+)/i)?.[1],
      d.match(/伤害\s*(\d+d(?:10|5)(?:[+-]\d+)?\s*[IERX])\b/i)?.[1]?.replace(/\s/g,''),
      d.match(/穿甲\s*(\d+)\b/)?.[1],d.match(/特性\s*(.+?)(?=\s+(?:重量|网站参照|工艺|征用|含力量)|$)/)?.[1]||'',
      d.match(/射程\s*(\S+)/)?.[1],d.match(/射速\s*(\S+)/)?.[1],d.match(/弹匣\s*(\d+)\b/)?.[1],
      d.match(/装填\s*(\S+)/)?.[1]];
    if(description.includes('已计入伤害与穿甲')){
      if(!profile[4].includes('Force'))profile[4]='Force, '+profile[4];
      profile[4]+='（已含PR）';
    }
    item=weapon(u,name,carried,qty,profile);
    if(!item)warnings.push(name+' 的武器参数不全或有多种用法，请手动核对。');
  }
  if(!item && name==='萨克里斯大剑')item=weapon(u,name,carried,qty,profiles[3378]);
  if(item)u.weapons.push(item);
  else u.gearNotes.push(label+' · '+status+' · '+description);
}

function parseText(u,src,warnings) {
  const title=src.split(/\r?\n/,1)[0];
  // 首行方括号内也可能是玩家自定义的战役名。用 DW 专属栏目判定规则。
  check(/^(?:#\s*)?【.+?】/.test(title) && /^(?:##\s+守望履历|【守望履历】)\s*$/m.test(src) &&
    /[|│]\s*战团与专长\s*[|│]/.test(src),'仅支持生成器导出的死亡守望角色卡（JSON、TXT、MD）。');
  u.rank=number(title.match(/(?:^|\s)R(\d+)\s*$/i)?.[1],'等级',1,8);
  let section='',init;
  const gear=[];
  const info=new Map();
  for(const line of src.split(/\r?\n/).map(clean)) {
    if(!line)continue;
    const h=/^##\s+(.+)$|^【([^】]+)】$/.exec(line);
    if(h){section=h[1]||h[2];continue;}
    if(/^[|│]/.test(line)){
      const cells=line.slice(1,-1).split(/(?<!\\)[|│]/).map(s=>s.replace(/<br\s*\/?>|\\n/ig,'\n').replace(/\\\|/g,'|').trim());
      const [key,val,training,source,total,final]=cells;
      if(!key||/^[-:]+$/.test(key))continue;
      if(section==='守望履历')info.set(key,val);
      if(section==='人物属性'){
        const attr=key.split(/\s+/).pop();
        if(own(stats,attr))u[attr.toLowerCase()]=number(final,attr,0,300);
      }
      if(section==='技能'&&key!=='技能')skill(u,key,training,total);
      if(section==='固定配发与标志性装备'||section==='任务征用清单')gear.push(cells);
      if(/^(?:战团|通用)(?:个人|小队)能力$/.test(section)&&!key.startsWith('能力与')&&cells.length===4) {
        const [ability,condition='']=key.split('\n');
        u.abilities.push({name:ability,group:section,condition,action:val,effect:training,source});
      }
    }else if(section==='专长、天赋与特质'){
      if(/^天赋\s/.test(line))u.talents=names(line.slice(2));
      if(/^特质\s/.test(line))u.traits=names(line.slice(2));
      const psy=/^灵能等级\s*(\d+)\s*(.*)/.exec(line);
      if(psy){u.pr=+psy[1];u.powers=names(psy[2]);}
    }else if(section==='个人与小队模式'){
      const m=/^(.+?)\s+队长\s+(.+?)\s+凝聚力\s+(.+?)\s+誓言\s+(.+)/.exec(line);
      if(m)u.mission={name:m[1],leader:m[2]==='待定'?'':m[2],cohesion:m[3].match(/^\d+/)?.[0]||'',oath:m[4]==='未选择'?'':m[4]};
    }
  }
  u.name=fields(info.get('姓名与小队')||'')[0];
  [u.chapter,u.specialty,,u.ability='']=fields(info.get('战团与专长')||'');
  const hp=norm(info.get('承伤与命运'));
  health(u,hp.match(/承伤\s*(-?\d+(?:\/\d+)?)/)?.[1],hp.match(/命运\s*(\d+(?:\/\d+)?)/)?.[1]);
  const armor=norm(info.get('护甲与加值'));
  for(const [k,label] of Object.entries({head:'头',body:'躯干',sb:'力量加值',tb:'坚韧加值'})){
    u[k]=number(armor.match(new RegExp(label+'\\s*(\\d+)'))?.[1],label);
  }
  for(const [k,label] of Object.entries({leftArm:'左臂',rightArm:'右臂',leftLeg:'左腿',rightLeg:'右腿'})){
    const zone=armor.includes(label)?label:label.endsWith('臂')?'手臂':'腿';
    u[k]=number(armor.match(new RegExp(zone+'\\s*(\\d+)'))?.[1],zone);
  }
  const bodyTB=armor.match(/坚韧加值\s*\d+\s*\(躯干\s*(\d+)/);
  if(bodyTB)u.bodyTB=+bodyTB[1];
  init=norm(info.get('移动与先攻')).match(/先攻\s*1d10\s*([+-]\d+)/i);
  if(init)u.bonus=+init[1]-bonus(u.ag);
  u.armorMark=(info.get('动力甲型号')||'').split('·')[0].trim();
  u.renown=+(norm(info.get('声望与任务')).match(/^\d+/)?.[0]||0);
  if(info.has('动力甲历史'))u.gearNotes.push(info.get('动力甲历史'));
  for(const cells of gear)textGear(u,cells,warnings);
}

const chapters={
  "黑色圣堂": {"mods":{"WS":5,"WP":5}},
  "圣血天使": {"mods":{"WS":5,"Ag":5}},
  "暗黑天使": {"mods":{"BS":5,"Int":5}},
  "太空野狼": {"mods":{"Per":5,"Fel":5},"talents":["强化感官（嗅觉）","反击"]},
  "风暴守望者": {"mods":{"S":5},"wounds":2},
  "极限战士": {},
  "帝国之拳": {"mods":{"WP":10}},
  "钢铁之手": {"mods":{"BS":5,"T":5}},
  "暗鸦守卫": {"mods":{"Ag":5,"Per":5}},
  "火蜥蜴": {"mods":{"T":5,"Int":5},"talents":["抵抗（高温）"]},
  "白疤": {"mods":{"Ag":5,"WP":5}},
  "血鸦": {"mods":{"Int":5}},
  "红蝎": {"mods":{"WP":5},"talents":["抵抗（变异）"]},
  "游侠战士": {"mods":{"Ag":5,"S":5},"skills":["常识（帝国海军）"]},
  "撕肉者": {"mods":{"WS":5,"Ag":5,"Fel":-15},"talents":["血肉撕裂者"]},
  "绯红之拳": {"mods":{"WP":10},"talents":["异形猎手（仅兽人）"]},
  "咆哮狮鹫": {"mods":{"WS":5},"skills":["禁忌知识（叛徒军团）"],"talents":["憎恨（怀言者）"]},
  "新星战士": {"skills":["禁忌知识（异形）"]},
  "猛禽": {"mods":{"Ag":5,"Per":5}},
  "噬人鲨": {"mods":{"WS":5,"WP":5},"skills":["听说语言（高哥特语）"]},
  "圣典战团": {},
  "白色执政官": {"skills":["常识（星界军）"]},
  "黑色执政官": {"talents":["最后屹立者"]},
  "死亡铸造者": {"talents":["盲战","冥想"]},
  "创世战团": {"talents":["同伴（极限战士）"]},
  "奉献者": {"mods":{"BS":5,"Int":5}},
  "救赎天使": {"mods":{"BS":5,"Int":5}},
  "赦罪天使": {"mods":{"BS":5,"Int":5}},
  "恸哭者": {"mods":{"WS":5,"Ag":5}},
  "饮血者": {"mods":{"WS":5,"Ag":5}},
  "血骑士": {"mods":{"WS":5,"Ag":5}},
  "多恩之锤": {"mods":{"WP":10},"talents":["竞争者（极限战士）","憎恨（怀言者）"]},
  "征服者": {"mods":{"WP":10}},
  "猩红天使": {"mods":{"WS":5,"Ag":5},"talents":["自动凝血"]},
  "血色天使": {"mods":{"WS":5,"Ag":5}},
  "朱红天使": {"mods":{"WS":5,"Ag":5},"talents":["正统代理","竞争者（圣血天使与其子团）"]},
  "复仇天使": {"mods":{"BS":5,"Int":5},"talents":["至死尽责","竞争者（阿斯塔特以外帝国机构）"]},
  "卡利班门徒": {"mods":{"BS":5,"Int":5},"skills":["调查"]},
  "圣约守护者": {"mods":{"BS":5,"Int":5},"talents":["灌输知识"]},
  "末日之鹰": {"mods":{"Ag":5,"WP":5},"talents":["从天而降"]},
  "火焰天使": {"mods":{"WS":5,"BS":5},"talents":["同伴（国教）","竞争者（不知帝国信条的人类）"]},
  "银色颅骨": {"mods":{"Int":5},"fate":1},
  "渡鸦骑士": {"mods":{"Ag":5,"Int":5}},
  "美杜莎之子": {"mods":{"WS":5,"BS":5},"talents":["净化异端"]},
  "火鹰": {"mods":{"WS":5,"BS":5},"talents":["良好声誉（国教）"]},
  "星辰之爪": {"mods":{"S":5,"WP":5},"talents":["竞争者（审判庭）"]},
  "驱魔者": {"mods":{"Int":5,"WP":5},"skills":["禁忌知识（恶魔学）"],"talents":["竞争者（国教）"]},
  "火焰领主": {"mods":{"T":5,"S":5},"talents":["净化与焚烧"]},
  "牛头人": {"mods":{"S":5,"T":5,"WP":5},"talents":["竞争者（非本团及死亡守望的阿斯塔特）","敌人（阿斯塔特以外帝国机构）"]},
  "星辰幻影": {"mods":{"WP":10}},
  "入侵者": {"mods":{"WS":5,"Ag":5},"talents":["憎恨（灵族）"]}
};
const specialties={
  "药剂师": {"skills":["医疗"]},
  "突击陆战队员": {"skills":["航行（个人）"],"talents":["迅捷攻击"],"traits":["死亡天使"]},
  "毁灭者": {},
  "智库": {"skills":["灵能感知"],"traits":["灵能者","战斗灵能者"],"pr":3},
  "战术陆战队员": {"skills":["指挥"]},
  "技术军士": {"skills":["听说语言（机械语）","技术应用"],"talents":["电子接口","机械附肢（伺服臂）"],"traits":["机械植入物","改进掩体","欧姆尼西亚祝福"]}
};
const baseSkills=["警觉","暗码（战团符文）","攀爬","闪避","常识（阿斯塔特修会）","常识（帝国）","常识（战争）","躲藏","驾驶（地面载具）","恐吓","读写","导航（地表）","学术知识（阿斯塔特圣典）","潜行","听说语言（高哥特语）","听说语言（低哥特语）","追迹","常识（死亡守望）","禁忌知识（异形）"];
const baseTalents=["双手灵巧","阿斯塔特武器训练","稳健肌肉","强化感官（听觉）","强化感官（视觉）","杀戮打击","钢铁意志","即时备战","抵抗（灵能）","皮糙肉厚","徒手战士","徒手大师","死亡守望训练"];

// 草稿只保存配发来源和征用 ID，不保存最终武器行。
// D100 1.0.2 · [型号, 类别, 基础伤害, 穿甲, 特性, 射程, 射速, 弹匣, 装填]。
// 相同资料行共享 ID 映射。appendix 仅在卡片选择勘误附录 I 时启用。
const profiles={
  "3242": ["Astartes Lascannon","Heavy","6d10+10E",10,"","300","S/-/-",6,"2Full"],
  "3243": ["Lasgun","Basic","1d10+3E",0,"Reliable","100","S/3/-",60,"Full"],
  "3244": ["Laspistol","Pistol","1d10+2E",0,"Reliable","30","S/-/-",30,"Full"],
  "3246": ["Astartes Shotgun","Basic","2d10+3I",0,"Scatter, Reliable","30","S/2/-",18,"Full"],
  "3247": ["Autogun","Basic","1d10+3I",0,"","90","S/3/10",30,"2Full"],
  "3248": ["Autopistol","Pistol","1d10+2I",0,"","30","S/-/6",18,"Full"],
  "3249": ["Astartes Assault Shotgun","Basic","2d10+4I",0,"Scatter, Reliable","30","S/3/5",20,"Full"],
  "3251": ["Shotgun, \"Raven\"-Pattern","Basic","1d10+6I",0,"Scatter, Reliable","30","S/-/-",18,"Full"],
  "3252": ["Candau’s Doom","Basic","1d10+10E",6,"Accurate, Felling (1), Razor Sharp","120","S/-/-",100,"3Full"],
  "3253": ["Linebreaker","Basic","1d10+12I",6,"Scatter, Felling (1)","30","S/2/-",18,"2Full"],
  "3254": ["Astartes Bolt Pistol","Pistol","2d10+5X",5,"Tearing","30","S/3/-",14,"Full"],
  "3255": ["Astartes Bolter, Godwyn-Pattern","Basic","2d10+5X",5,"Tearing","100","S/2/4",28,"Full"],
  "3256": ["Astartes Boltgun, Stalker-Pattern","Basic","2d10+5X",5,"Tearing, Accurate","200","S/-/-",24,"Full"],
  "3257": ["Astartes Combi-Weapon","Basic","2d10+5X",5,"Tearing","100","S/2/4",28,"Full"],
  "3258": ["Astartes Heavy Bolter","Heavy","2d10+10X",6,"Tearing","150","-/-/10",60,"Full"],
  "3259": ["Astartes Storm Bolter","Basic","2d10+5X",5,"Tearing, Storm","100","S/2/4",60,"2Full"],
  "3260": ["Skapulan Bolter","Basic","2d10+9X",7,"Tearing, Accurate, Special","120","S/2/4",28,"Full"],
  "3261": ["Bolter, Hesh-Pattern","Basic","2d10+5X",5,"Tearing, Accurate, Reliable","50","S/2/4",28,"Full"],
  "3262": ["Furious Vengeance","Basic","2d10+5X",8,"Tearing, Felling (1)","100","S/2/4",28,"Full"],
  "3263": ["Guardian Bolt Pistol","Pistol","2d10+5X",5,"Tearing, Accurate, Reliable","30","S/3/-",14,"Full"],
  "3264": ["Octavio's Burden","Basic","2d10+5X",5,"Tearing","100","S/2/4",28,"Full"],
  "3265": ["Redemption of St. Sulech","Heavy","2d10+12X",6,"Tearing","160","-/-/12",60,"Full"],
  "3266": ["Urion's Doom","Basic","2d10+5X",5,"Tearing, Storm","120","S/2/4",60,"2Full"],
  "3267": ["Angelus Bolter","Basic","1d10+9X",6,"Tearing","50","S/3/-",36,"2Full"],
  "3268": ["Gilded Boltgun","Basic","1d10+9X",4,"Tearing","100","S/2/4",30,"Full"],
  "3269": ["Anmael’s Reach","Basic","1d10+11X",5,"Tearing, Storm","110","S/4/-",60,"2Full"],
  "3270": ["Gate Maker (Boltgun)","Basic","1d10+11X",4,"Tearing","100","S/3/-",28,"Full"],
  "3271": ["Silent Cry","Basic","1d10+12X",5,"Tearing, Accurate, Felling (2), Razor Sharp","250","S/-/-",24,"Full"],
  "3272": ["Eternity Gate Boltgun","Basic","2d10+5X",5,"Tearing","100","S/2/4",28,"Full"],
  "3273": ["Glaucus’s Heavy Bolter","Heavy","1d10+14X",7,"Tearing, Gyro-Stabilised","150","-/-/8",60,"Full"],
  "3274": ["Wrathful Augment","Basic","1d10+11X",4,"Tearing","100","S/3/-",28,"Full"],
  "3275": ["Lokheira","Basic","2d10+7X",8,"Tearing, Accurate, Reliable","300","S/-/-",10,"Full"],
  "3276": ["Astartes Infernus Pistol","Pistol","2d10+8E",13,"Melta","10","S/-/-",4,"Full"],
  "3277": ["Astartes Meltagun, Vulkan-Pattern","Basic","2d10+8E",13,"Melta","20","S/-/-",6,"2Full"],
  "3278": ["Astartes Multi-Melta, Maxima-Pattern","Heavy","4d10+6E",13,"Melta, Blast (1)","60","S/-/-",12,"2Full"],
  "3279": ["Conflagration Infernus Pistol","Pistol","2d10+10E",15,"Melta","10","S/-/-",2,"Full"],
  "3280": ["Conflagration Meltagun","Basic","2d10+10E",15,"Melta","20","S/-/-",4,"2Full"],
  "3281": ["Firestorm Multi-Melta","Heavy","5d10+5E",15,"Melta, Blast (2), Recharge, Volatile","100","S/2/-",6,"2Full"],
  "3282": ["Death of Steel","Basic","2d10+16E",14,"Melta, Blast (1)","35","S/-/-",6,"2Full"],
  "3283": ["Gate Maker (Melta)","Basic","2d10+16E",12,"Melta, Blast (3)","30","S/-/-",5,"2Full"],
  "3284": ["Astartes Plasma Cannon","Heavy","2d10+11E",10,"Blast (1), Volatile","150","S/-/-",16,"5Full"],
  "3286": ["Astartes Plasma Gun, Ragefire-Pattern","Basic","1d10+9E",8,"Volatile","100","S/2/-",40,"4Full"],
  "3288": ["Astartes Plasma Pistol","Pistol","1d10+8E",8,"Volatile","30","S/2/-",12,"3Full"],
  "3290": ["Deathroar","Pistol","2d10+13E",10,"Blast (1), Felling (1), Volatile","40","S/-/-",10,"3Full"],
  "3292": ["Barrage Plasma Gun","Basic","1d10+7E",8,"Overheats, Volatile","120","S/3/5",30,"4Full"],
  "3293": ["Barrage Plasma Pistol","Pistol","1d10+6E",8,"Overheats, Volatile","40","S/3/-",9,"3Full"],
  "3294": ["Plasma Gun 438","Basic","1d10+12E",9,"Volatile","120","S/2/-",40,"4Full"],
  "3296": ["Radiant Arrow","Basic","1d10+14E",10,"Volatile","120","S/2/-",24,"4Full"],
  "3297": ["Storm of Vass","Basic","1d10+10E",6,"Flame","20","S/-/-",6,"2Full"],
  "3298": ["Astartes Flamer","Basic","2d10+2E",3,"Flame","20","S/-/-",6,"2Full"],
  "3299": ["Astartes Hand Flamer","Pistol","2d10+2E",3,"Flame","10","S/-/-",4,"2Full"],
  "3300": ["Astartes Heavy Flamer","Heavy","2d10+6E",6,"Flame","30","S/-/-",10,"2Full"],
  "3301": ["Balefire Gun","Basic","2d10+2E",3,"Flame, Toxic","20","S/-/-",6,"2Full"],
  "3303": ["Triflame Vambrace","Basic","2d10+4E",5,"Flame","30","S/-/-",12,"3Full"],
  "3304": ["Hellfire Flamer","Basic","1d10+9E",5,"Flame, Tearing","20","S/-/-",6,"2Full"],
  "3305": ["Surtur's Breath","Heavy","1d10+12E",5,"Flame","40","S/-/-",8,"2Full"],
  "3306": ["Light of Castigation","Basic","1d10+11E",4,"Flame, Sanctified","25","S/-/-",6,"2Full"],
  "3307": ["The Torch of the Vigil","Heavy","1d10+14E",6,"Flame","35","S/-/-",10,"2Full"],
  "3312": ["Astartes Frag Grenade","Thrown","2d10X",0,"Blast (5)","SBx3","S/-/-"],
  "3314": ["Astartes Incendiary Grenade","Thrown","1d10+4E",0,"Blast (3)","SBx3","S/-/-"],
  "3316": ["Astartes Krak Grenade","Thrown","3d10+4X",6,"","SBx3","S/-/-"],
  "3318": ["Astartes Nova Grenade","Thrown","1d10E",0,"Blast (3)","SBx3","S/-/-"],
  "3319": ["Astartes Plasma Grenade","Thrown","1d10+12E",8,"Blast (1), Special, Volatile","SBx3","S/-/-"],
  "3326": ["Astartes Anti-Plant Grenade","Thrown","3d10E",0,"Blast (3)","SBx3","S/-/-"],
  "3328": ["Concussion Grenade","Thrown","4d10I",3,"Blast (3), Concussive","SBx3","S/-/-"],
  "3334": ["Monoball Grenade","Thrown","5d10+5R",6,"Blast (3), Tearing","SBx3","S/-/-"],
  "3335": ["Blight Grenade","Thrown","3d10+5I",0,"Blast (X), Devastating(3), Toxic","SBx3","S/-/-"],
  "3337": ["Astartes Digital Flamer","Pistol","2d10+2E",3,"Flame","4","S/-/-",1,"*"],
  "3338": ["Astartes Digital Laser","Pistol","1d10+4E",7,"Reliable","4","S/-/-",1,"*"],
  "3339": ["Astartes Digital Melta","Pistol","2d10+5E",12,"","4","S/-/-",1,"*"],
  "3340": ["Astartes Sniper Rifle","Basic","1d10R",0,"Accurate, Felling (1), Toxic","200","S/-/-",6,"2Full"],
  "3341": ["Atomizer Cannon","Heavy","4d10+4E",8,"Blast (5), Devastating (4), Volatile, Toxic","50","S/-/-",25,"3Full"],
  "3343": ["Mk.IX Ultra-Pattern Sharpshooter's Rifle","Basic","1d10+2R",0,"Accurate, Felling (1), Toxic","250","S/-/-",5,"Full"],
  "3345": ["Techxorcism Gun","Basic","1d10+4E",4,"Shocking, Special","80","S/3/-",30,"Full"],
  "3350": ["Kroot Bolt Thrower","Heavy","2d10+10X",2,"Blast (3), Mounted","150","S/-/-",20,"Full"],
  "3351": ["Kroot Bow","Basic","1d10+3R",3,"Tearing, Toxic","40","S/4/8",20,"2Full"],
  "3352": ["Kroot Gun","Heavy","3d10+8I",6,"","150","S/2/-",10,"Full"],
  "3353": ["Kroot Rifle","Basic","1d10+5E",1,"","110","S/2/-",6,"2Full"],
  "3354": ["Kroot Rifle (Melee)","Melee","1d10R",0,"Balanced"],
  "3355": ["Kroot Hunting Rifle","Basic","1d10+5E",3,"Accurate","150","S/-/-",8,"Full"],
  "3357": ["Tau Rail Rifle","Heavy","2d10+10I",9,"Devastating (1), Overheats","150","S/-/-",16,"Full"],
  "3376": ["Astartes Combat Knife","Melee","1d10+2R",2],
  "3377": ["Ceremonial Sword","Melee","1d10+3R",2,"Balanced"],
  "3378": ["Sacris Claymore","Melee","2d10+2R",2,"Unbalanced"],
  "3379": ["Astartes Combat Shield","Melee","1d5+1I",0,"Balanced"],
  "3380": ["Astartes Storm Shield","Melee","1d10I",0,"Defensive"],
  "3381": ["Sword of the Remorseless Crusader","Melee","1d10+8R",6,"Sanctified"],
  "3382": ["Primitive Weapons","Melee","1d10I",0,"Primitive"],
  "3383": ["Improvised Weapons","Melee","1d10-2I",0,"Primitive, Unbalanced"],
  "3384": ["Duty's End","Melee","1d10I",0,"Defensive"],
  "3385": ["The Corroded Falchion","Melee","1d10+5R",3,"Balanced, Devastating (1), Toxic"],
  "3386": ["Remembrance Shield","Melee","1d5+1I",0,"Balanced"],
  "3387": ["Salvation of Correus","Melee","1d10+3R",2,"Devastating (2)"],
  "3388": ["Cruciform of the Crusade","Melee","2d10+5I",0,"Concussive, Unwieldy"],
  "3389": ["Duelling Tulwar","Melee","1d10+2R",0,"Primitive, Balanced"],
  "3390": ["Tau Staff of Office","Melee","1d10I",0,"Balanced"],
  "3391": ["Tau Honour Blade","Melee","1d10R",2,"Balanced"],
  "3392": ["Kroot-Crafted Hunting Knife","Melee","1d10R",2,"Balanced"],
  "3393": ["Eternal Vigilance","Melee","2d10+5R",3,"Proven (3), Razor Sharp"],
  "3394": ["Primarch’s Edge","Melee","1d10+2R",3,"Sanctified"],
  "3395": ["Astartes Chainsword","Melee","1d10+3R",4,"Tearing, Balanced"],
  "3396": ["Witchbane","Melee","1d10+5R",4,"Tearing, Balanced"],
  "3397": ["Jaw of Bloodcharn","Melee","1d10+3R",4,"Tearing, Balanced"],
  "3398": ["The Krixian Chainglaive","Melee","1d10+8R",4,"Tearing"],
  "3400": ["Berzerker Axe","Melee","1d10+4R",4,"Tearing"],
  "3401": ["Memor Nihilis","Melee","2d10+5R",5,"Tearing, Unwieldy"],
  "3402": ["Scipio’s Regret","Melee","1d10+5R",5,"Tearing, Balanced, Razor Sharp"],
  "3403": ["Astartes Chainfist","Melee","2d10E",10,"Power Field, Tearing"],
  "3404": ["Astartes Lightning Claw","Melee","1d10+6E",8,"Power Field, Special, Tearing"],
  "3405": ["Astartes Power Axe","Melee","1d10+8E",6,"Power Field, Unbalanced"],
  "3406": ["Astartes Power Fist","Melee","2d10E",9,"Power Field, Unwieldy"],
  "3407": ["Astartes Power Sword","Melee","1d10+6E",6,"Power Field, Balanced"],
  "3408": ["Astartes Thunder Hammer","Melee","2d10+5E",8,"Power Field, Concussive, Unwieldy"],
  "3409": ["Omnissian Axe (Astartes-Pattern)","Melee","2d10+6E",6,"Power Field, Unbalanced"],
  "3410": ["Frost Blade","Melee","1d10+11E",9,"Power Field, Balanced, Tearing"],
  "3411": ["Deathwatch Relic Blade","Melee","2d10+7E",9,"Power Field, Special"],
  "3412": ["Breaching Auger","Melee","4d10+3R",7,"Power Field, Tearing, Unwieldy"],
  "3413": ["Bulkhead Shears","Melee","4d10+5R",6,"Tearing, Unwieldy"],
  "3414": ["Crozius Arcanum","Melee","1d10+7E",7,"Power Field, Balanced"],
  "3415": ["Astartes Executioner Axe","Melee","2d10+8E",6,"Power Field, Unwieldy, Felling (1)"],
  "3416": ["Fist of Dragos","Melee","2d10+4E",9,"Power Field, Unwieldy, Overheats"],
  "3417": ["Astartes Power Claymore","Melee","2d10+6E",6,"Power Field, Unwieldy, Devastating (1)"],
  "3418": ["Astartes Power Falchion","Melee","1d10+4E",5,"Power Field, Razor Sharp"],
  "3419": ["Astartes Power Spear","Melee","1d10+6E",7,"Power Field"],
  "3420": ["Skybolt","Melee","1d10+4E",8,"Power Field, Felling (2)"],
  "3421": ["Teeth of the Blizzard","Melee","1d10+12E",9,"Power Field, Balanced, Tearing"],
  "3423": ["The Dragon’s Fang","Melee","2d10+8E",10,"Power Field, Felling (2)"],
  "3424": ["Bloodfist","Melee","2d10+10E",6,"Power Field, Tearing"],
  "3425": ["Blood Talon","Melee","2d10+5E",6,"Power Field, Tearing, Devastating (2)"],
  "3426": ["Artificer Omnissian Axe","Melee","1d10+9E",7,"Power Field, Unbalanced"],
  "3427": ["Chogoris Lightning Blade","Melee","1d10+7E",10,"Power Field, Balanced"],
  "3428": ["Glaive Encarmine","Melee","2d10+2E",6,"Power Field, Balanced"],
  "3429": ["Honor Blades","Melee","1d10+5E",6,"Power Field, Balanced"],
  "3430": ["The Needle of Truth","Melee","1d10+7E",6,"Power Field, Balanced"],
  "3431": ["Power Lance","Melee","1d10+6E",7,"Power Field"],
  "3432": ["The Righteous Fist","Melee","2d10E",9,"Power Field, Unwieldy"],
  "3433": ["The Shadow in the Sky","Melee","1d10+5E",6,"Power Field, Balanced"],
  "3434": ["Shard of Bekrin","Melee","1d10+4E",5,"Power Field, Unwieldy"],
  "3435": ["The Black Sword (1h)","Melee","1d10+6E",6,"Power Field, Balanced"],
  "3436": ["The Black Sword (2h)","Melee","2d10+6E",6,"Power Field, Balanced"],
  "3437": ["Chimeric Talons","Melee","1d10+8E",9,"Power Field, Proven (4)"],
  "3438": ["The Everburning Brand","Melee","1d10+9E",7,"Power Field, Volatile"],
  "3439": ["Gauntlet of Sabatine","Melee","2d10+2E",9,"Power Field, Sanctified, Unwieldy"],
  "3440": ["The Hand of Retribution","Melee","2d10+2E",9,"Power Field"],
  "3441": ["Lorgar’s Bane","Melee","1d10+10E",8,"Felling (1), Sanctified, Unbalanced"],
  "3442": ["Red Dawn","Melee","1d10+10E",10,"Power Field, Tearing, Unbalanced, Volatile"],
  "3443": ["Redemption’s Lament","Melee","1d10+8E",6,"Balanced, Felling (1), Sanctified"],
  "3444": ["Remembrance","Melee","2d10+7E",10,"Power Field, Devastating (2), Concussive, Tearing, Unwieldy"],
  "3445": ["The Scyphus Vitae","Melee","1d10+13E",8,"Power Field, Devastating (1), Unwieldy"],
  "3446": ["Tears of the Scorpion","Melee","1d10+7E",8,"Power Field, Balanced"],
  "3447": ["Victory’s Price","Melee","1d10+8E",7,"Power Field, Devastating (2), Felling (2), Tearing"],
  "3448": ["Unmaker’s Touch","Melee","2d10+2R",10,"Power Field, Tearing, Unwieldy"],
  "3449": ["Weight of Duty","Melee","1d10+10E",5,"Power Field, Concussive, Tearing, Unbalanced"],
  "3450": ["Bladed Skull","Melee","1d10+8E",6,"Power Field"],
  "3451": ["Hammer of Balthazar","Melee","2d10+7E",9,"Power Field, Concussive, Unwieldy"],
  "3452": ["Broken Spear","Melee/Thr","1d10+8E",7,"Power Field","SBx3"],
  "3453": ["Crozius of Nolasco","Melee","1d10+9E",7,"Power Field, Balanced, Concussive"],
  "3454": ["Orphaned Blade","Melee","1d10+7E",7,"Power Field, Balanced, Special"],
  "3455": ["Nazartheth’s Talon","Melee","1d10+7E",6,"Power Field"],
  "3456": ["Wrath of Kato","Melee","1d10+15E",8,"Power Field, Balanced, Special"],
  "3457": ["Ceremonial Maul","Melee","1d10I",4,"Shocking"],
  "3458": ["Improvised Reductor","Melee","1d10+2R",10],
  "3459": ["Plasma Scythe","Melee","1d10+6E",7,"Defensive, Felling, Power Field"],
  "3460": ["Axe of Khorne","Melee","3d10R",10,"Felling(2), Devastating(3), Razor Sharp, Unbalanced"],
  "3461": ["Whip of Khorne","Melee","1d10R",8,"Snare, Tearing","10"],
  "3462": ["Plagueblade","Melee","2d10+1R",6,"Felling(2), Toxic"],
  "3463": ["Etherblade","Melee","2d10R",8,"Unwieldy, Warp Weapon"],
  "3467": ["Plague Knife","Melee","1d10R",2,"Toxic"],
  "3468": ["Aeonstave","Melee","1d10+4I",0],
  "3469": ["Eldritch Lance (melee)","Melee","1d10+4E",6,"Felling (1), Power Field"],
  "3470": ["Voltaic Staff (melee)","Melee","1d10+5E",0,"Haywire (1), Shocking"],
  "3471": ["Astartes Force Staff","Melee","1d10+1I",0,"Balanced, Special"],
  "3472": ["Astartes Force Sword","Melee","1d10+2R",2,"Balanced, Special"],
  "3473": ["Dreadnought Force Halberd","Melee","2d10+2E",4,"Balanced, Special"],
  "3474": ["Rune Staff","Melee","1d10+1I",0,"Balanced"],
  "3475": ["Lucian’s Rod","Melee","1d10+3I",0,"Balanced"],
  "3476": ["Serpent Staff of Sabazius","Melee","1d10+13I",0,"Balanced, Special"],
  "3792": ["Astartes Lascannon","Heavy","5d10+10E",10,"Proven (3)","300","S/-/-",6,"2Full"],
  "3794": ["Laspistol","Pistol","1d10+3E",0,"Reliable","30","S/-/-",30,"Full"],
  "3796": ["Astartes Shotgun","Basic","1d10+9I",4,"Scatter, Reliable","30","S/2/-",18,"Full"],
  "3797": ["Autogun","Basic","1d10+3I",0,"","100","S/3/-",30,"2Full"],
  "3798": ["Autopistol","Pistol","1d10+3I",0,"","30","S/2/-",18,"Full"],
  "3799": ["Astartes Assault Shotgun","Basic","1d10+10I",4,"Scatter, Reliable","30","S/3/5",20,"Full"],
  "3800": ["Astartes Bolt Pistol","Pistol","1d10+9X",4,"Tearing","30","S/2/-",14,"Full"],
  "3801": ["Astartes Bolter, Godwyn-Pattern","Basic","1d10+9X",4,"Tearing","100","S/3/-",28,"Full"],
  "3802": ["Astartes Boltgun, Stalker-Pattern","Basic","1d10+9X",4,"Accurate, Tearing","200","S/-/-",24,"Full"],
  "3803": ["Astartes Combi-Weapon","Basic","1d10+9X",4,"Tearing","100","S/4/-",28,"Full"],
  "3804": ["Astartes Heavy Bolter","Heavy","1d10+12X",5,"Tearing","150","-/-/6",60,"Full"],
  "3805": ["Astartes Storm Bolter","Basic","1d10+9X",4,"Tearing, Storm","100","S/4/-",60,"2Full"],
  "3807": ["Bolter, Hesh-Pattern","Basic","1d10+9X",4,"Tearing, Accurate, Reliable","50","S/3/-",28,"Full"],
  "3809": ["Guardian Bolt Pistol","Pistol","1d10+9X",4,"Tearing, Accurate, Reliable","30","S/2/-",14,"Full"],
  "3813": ["Astartes Infernus Pistol","Pistol","2d10+12E",12,"Melta","10","S/-/-",4,"Full"],
  "3814": ["Astartes Meltagun, Vulkan-Pattern","Basic","2d10+14E",12,"Melta","30","S/-/-",6,"2Full"],
  "3815": ["Astartes Multi-Melta, Maxima-Pattern","Heavy","2d10+16E",12,"Melta, Blast (1)","60","S/-/-",12,"2Full"],
  "3816": ["Conflagration Infernus Pistol","Pistol","2d10+14E",14,"Melta","10","S/-/-",2,"Full"],
  "3817": ["Conflagration Meltagun","Basic","2d10+14E",14,"Melta","20","S/-/-",4,"2Full"],
  "3818": ["Firestorm Multi-Melta","Heavy","2d10+20E",14,"Melta, Blast (2), Recharge, Volatile","100","S/2/-",6,"2Full"],
  "3819": ["Astartes Plasma Cannon","Heavy","2d10+12E",10,"Blast (3), Volatile","150","S/-/-",16,"5Full"],
  "3821": ["Astartes Plasma Gun, Ragefire-Pattern","Basic","1d10+12E",10,"Volatile","100","S/2/-",24,"4Full"],
  "3823": ["Astartes Plasma Pistol","Pistol","1d10+10E",8,"Volatile","30","S/2/-",12,"3Full"],
  "3827": ["Barrage Plasma Gun","Basic","1d10+9E",10,"Overheats, Volatile","120","S/3/5",30,"4Full"],
  "3828": ["Barrage Plasma Pistol","Pistol","1d10+8E",8,"Overheats, Volatile","40","S/3/-",9,"3Full"],
  "3830": ["Astartes Flamer","Basic","1d10+9E",4,"Flame","20","S/-/-",6,"2Full"],
  "3831": ["Astartes Hand Flamer","Pistol","1d10+7E",4,"Flame","10","S/-/-",4,"2Full"],
  "3832": ["Astartes Heavy Flamer","Heavy","1d10+12E",6,"Flame","30","S/-/-",10,"2Full"],
  "3833": ["Balefire Gun","Basic","1d10+9E",4,"Flame, Toxic","20","S/-/-",6,"2Full"],
  "3841": ["Astartes Frag Grenade","Thrown","2d10+2X",0,"Blast (4)","SBx3","S/-/-"],
  "3863": ["Monoball Grenade","Thrown","4d10+8R",8,"Blast (3), Tearing","SBx3","S/-/-"],
  "3869": ["Atomizer Cannon","Heavy","2d10+14E",8,"Blast (5), Devastating (4), Volatile","50","S/-/-",25,"3Full"],
  "3871": ["Mk.IX Ultra-Pattern Sharpshooter's Rifle","Basic","1d10+4R",2,"Accurate, Felling (1), Toxic","250","S/-/-",5,"Full"],
  "3875": ["Astartes Combat Knife","Melee","1d10R",2],
  "3885": ["Astartes Chainsword","Melee","1d10+3R",3,"Tearing, Balanced"],
  "3889": ["Astartes Chainfist","Melee","2d10E",10,"Power Field, Tearing, Unwieldy"],
  "3890": ["Astartes Lightning Claw","Melee","1d10+6E",8,"Power Field, Proven (4), Special"],
  "3891": ["Astartes Power Axe","Melee","1d10+8E",7,"Power Field, Unbalanced"],
  "3894": ["Astartes Thunder Hammer","Melee","2d10+5E",9,"Power Field, Concussive, Unwieldy"],
  "3895": ["Omnissian Axe (Astartes-Pattern)","Melee","1d10+11E",6,"Power Field, Unbalanced"],
  "3898": ["Breaching Auger","Melee","2d10+11R",7,"Tearing, Unwieldy, Power Field"],
  "3899": ["Bulkhead Shears","Melee","2d10+13R",6,"Tearing, Unwieldy"],
  "3901": ["Astartes Executioner Axe","Melee","1d10+13E",8,"Power Field, Unwieldy, Felling (1)"],
  "3903": ["Astartes Power Claymore","Melee","1d10+11E",8,"Power Field, Unwieldy, Devastating (1)"],
  "3904": ["Astartes Power Falchion","Melee","1d10+4E",6,"Power Field, Razor Sharp"],
  "3908": ["Astartes Force Staff","Melee","1d10+1I",0,"Force, Balanced, Special"],
  "3909": ["Astartes Force Sword","Melee","1d10+2R",2,"Force, Balanced, Special"],
  "3919": ["Astartes Bolter-Godwyn","Basic","1d10+9X",4,"Tearing","100","S/3/-",28,"Full"],
  "3920": ["Astartes Boltgun-Stalker","Basic","1d10+9X",4,"Accurate, Tearing","200","S/-/-",24,"Full"],
  "3939": ["Astartes Heavy-Bolter","Heavy","1d10+12X",5,"Tearing","150","-/-/6",60,"Full"],
  "3946": ["Astartes Meltagun-Vulkan","Basic","2d10+14E",12,"Melta","30","S/-/-",6,"2Full"],
  "3948": ["Astartes Multi-Melta - Maxima","Heavy","2d10+16E",12,"Melta, Blast (1)","60","S/-/-",12,"2Full"],
  "3955": ["Astartes Plasma Gun -Ragefire","Basic","1d10+12E",10,"Volatile","100","S/2/-",24,"4Full"],
  "3994": ["Bolter-Hesh","Basic","1d10+9X",4,"Tearing, Accurate, Reliable","50","S/3/-",28,"Full"],
  "3998": ["Breaching Augur","Melee","2d10+11R",7,"Tearing, Unwieldy, Power Field"],
  "4099": ["Mk IX Ultra-Pattern Sharpshooters Rifle","Basic","1d10+4R",2,"Accurate, Felling (1), Toxic","250","S/-/-",5,"Full"],
  "4116": ["Omnissian Axe (Astartes)","Melee","1d10+11E",6,"Power Field, Unbalanced"],
  "4173": ["Tau Pulse Carbine","Basic","1d10+12E",4,"Devastating (1), Gyro-stabilised","60","S/-/-",24,"Full"],
  "4175": ["Tau Pulse Pistol","Pistol","1d10+12E",4,"","30","S/2/-",16,"Half"],
  "4178": ["Tau Pulse Rifle","Basic","1d10+12E",4,"Gyro-stabilised","150","S/3/-",36,"Half"],
  "4227": ["Tyr Bonesword","Melee","1d10R",6,"Drain Life"],
  "4245": ["Tyr Lash Whip","Melee","1d10+3R",3,"Flexible, Snare"],
  "4249": ["Tyr Rending Claw","Melee","1d10R",5,"Razor Sharp"],
  "4251": ["Tyr Scything Talons","Melee","1d10+2R",3],
  "4360": ["Astartes NovGrenade","Thrown","1d10E",0,"Blast (3)","SBx3","S/-/-"],
  "4365": ["Astartes PlasmGrenade","Thrown","1d10+12E",8,"Blast (1), Special, Volatile","SBx3","S/-/-"]
};
const duplicateIDs={"3944":3792,"3793":3243,"3966":3796,"3917":3799,"3921":3800,"3926":3803,"3969":3805,"4073":3809,"3942":3813,"4021":3816,"4022":3817,"4065":3818,"3952":3819,"3956":3823,"3990":3827,"3991":3828,"3934":3830,"3938":3831,"3940":3832,"3989":3833,"3937":3841,"4348":3841,"3843":3314,"3941":3314,"4353":3314,"3845":3316,"3943":3316,"4357":3316,"3847":3318,"3949":3318,"3848":3319,"3953":3319,"3855":3326,"3913":3326,"4340":3326,"3857":3328,"4020":3328,"4373":3328,"4100":3863,"4387":3863,"3976":3869,"3873":3345,"4201":3345,"3924":3875,"3876":3377,"4002":3377,"3877":3378,"4155":3378,"3923":3885,"3922":3889,"3945":3890,"3957":3891,"3892":3406,"3960":3406,"3893":3407,"3962":3407,"3972":3894,"3999":3899,"3900":3414,"4024":3414,"3933":3901,"3958":3903,"3959":3904,"3905":3419,"3961":3419,"3935":3908,"3936":3909};
const appendix={"3242":3792,"3243":3243,"3244":3794,"3246":3796,"3247":3797,"3248":3798,"3249":3799,"3254":3800,"3255":3801,"3256":3802,"3257":3803,"3258":3804,"3259":3805,"3261":3807,"3263":3809,"3276":3813,"3277":3814,"3278":3815,"3279":3816,"3280":3817,"3281":3818,"3284":3819,"3286":3821,"3288":3823,"3292":3827,"3293":3828,"3298":3830,"3299":3831,"3300":3832,"3301":3833,"3312":3841,"3314":3314,"3316":3316,"3318":3318,"3319":3319,"3326":3326,"3328":3328,"3334":3863,"3341":3869,"3343":3871,"3345":3345,"3376":3875,"3377":3377,"3378":3378,"3395":3885,"3403":3889,"3404":3890,"3405":3891,"3406":3406,"3407":3407,"3408":3894,"3409":3895,"3412":3898,"3413":3899,"3414":3414,"3415":3901,"3417":3903,"3418":3904,"3419":3419,"3471":3908,"3472":3909};

const marks=['Mk I','Mk II','Mk III','Mk IV','Mk V','Mk VI','Mk VII','Mk VIII'];
const powerArmor=[ // 头、躯干、双臂、双腿、穿戴力量
  [6,8,6,4,20],[7,9,7,7,25],[9,10,9,9,25],[7,9,7,7,20],
  [8,9,8,8,20],[8,9,8,8,20],[8,10,8,8,20],[8,11,8,8,20]
];
const zones=['头','躯干','左臂','右臂','左腿','右腿'];
function worn(mission,source,label,defaultOn=true){
  const s=mission.wear?.['issue/'+source+'/'+label+'/1'];
  return !s?.stowed&&(s?.on??defaultOn);
}

function draftArmor(u,r,mission,warnings) {
  const index=marks.indexOf(u.armorMark);
  const on=worn(mission,'基础配发','阿斯塔特动力甲');
  const histories=Object.keys(r).filter(k=>/^history(?:\.\d+)?$/.test(k)).map(k=>clean(r[k])).filter(Boolean);
  u.gearNotes.push(...histories);
  let [head,body,arm,leg,power]=on && index>=0 ? powerArmor[index] : [0,0,0,0,0];
  const ap=[head,body,arm,arm,leg,leg];
  const adjustments={command:0,concealment:0,silentMove:0,intimidate:0};
  const has=name=>histories.includes(name);
  if(on && index<0)warnings.push('草稿没有可识别的动力甲型号，暂按未着甲处理。');
  if(on && index>=0){
    adjustments.silentMove=adjustments.concealment=-30;
    if(index===5)u.ag+=10;
    if(index===7)adjustments.command+=5;
    if(has('怒如闪电')){u.ag+=5;u.bonus++;}
    if(has('无人能逃脱皇帝的愤怒'))u.bs+=5;
    if(has('亵渎者的灾祸'))u.ws+=5;
    if(has('传奇般的强壮'))power+=10;
    if(has('英雄之耻')){u.ws+=5;u.bs+=5;adjustments.command-=10;}
    if(has('不在敌人面前畏缩')){
      adjustments.command+=10;
      adjustments.concealment-=20;
      adjustments.silentMove-=20;
    }
    if(has('来源不明'))warnings.push('动力甲「来源不明」的本次任务 D5 结果未保存在草稿中。请手动调整或改用 TXT/MD。');
    if(has('永不放弃，永不原谅')&&r.enemy)u.talents.push('宿敌（'+clean(r.enemy)+'）');
    if(has('帝皇甄选'))adjustments.command+=5;
    if(has('战火摧残'))adjustments.intimidate+=10;
    if(has('Xirion护手')){ap[2]=ap[3]=7;u.ws+=10;}
    if(has('狂暴肩甲')){ap[2]=ap[3]=7;power+=10;}
    if(has('摩迪库斯头盔')){ap[0]=7;u.bs+=5;adjustments.command+=10;}
    if(has('钢铁护膝'))u.ag-=10;
    if(has('摧毁和重建'))zones.forEach((zone,i)=>{
      const roll=+r['craft.'+zone];
      ap[i]+=roll>=8?1:roll<=3?-1:0;
    });
    if(has('拼装'))for(const part of [1,2]){
      const i=zones.indexOf(r['craft.part'+part]),other=powerArmor[+r['craft.roll'+part]+2];
      if(i>=0&&other)ap[i]=other[[0,1,2,2,3,3][i]];
    }
    for(const n of [5,6,7,8])if(has('Mk'+n+'元素')){
      if(+r['craft.element']>=6)ap[0]=n===8?0:8;
      else if(n>=7)ap[1]=n===8?11:10;
      else {
        const i=zones.indexOf(r['craft.side']);
        if(i>=0)ap[i]=8;
        if(n===6)u.ag+=5;
      }
    }
    if(kit.rank(mission.wear?.['issue/基础配发/阿斯塔特动力甲/1']?.unit_quality)===2)ap.forEach((v,i)=>{if(v)ap[i]++;});
    if(has('原始状态'))ap.forEach((value,i)=>ap[i]=value+1);
    if(!ap[0])adjustments.bareHead=true;
  }
  if(u.specialty==='药剂师'&&worn(mission,'专长配发','医疗箱'))adjustments.medicae=20;
  if(u.talents.includes('外科专家'))adjustments.medicae=(adjustments.medicae||0)+10;
  const machine=Math.max(0,...u.talents.map(t=>+(t.match(/^肉体软弱\s*(\d+)/)?.[1]||0)));
  [u.head,u.body,u.leftArm,u.rightArm,u.leftLeg,u.rightLeg]=ap.map(x=>x+machine);
  // 超自然力量翻倍的是本人的力量加值，装甲增幅另计。
  u.sb=bonus(u.s)+bonus(u.s+power);
  u.s+=power;
  u.tb=bonus(u.t)*2;
  if(u.specialty==='技术军士' && worn(mission,'专长配发',r['job.gear'])){
    if(r['job.gear']==='义体呼吸系统')u.bodyTB=u.tb+2;
    if(r['job.gear']==='义体心脏')u.bodyTB=u.tb+1;
  }
  return adjustments;
}

function draftGear(u,j,r,mission,warnings) {
  const issued=[];
  const useAppendix=j.house_rules?.options?.dw_weapon_table==='appendix';
  function add(id,name,carried,qty,row) {
    const base=duplicateIDs[id]||id;
    const profile=profiles[useAppendix ? appendix[base]||base : base];
    const custom=row.custom&&kit.profile(row.desc);
    let item;
    if(custom){
      const [cat,range,rate,dmg,pen,clip,reload,traits]=custom;
      item=weapon(u,name,carried,qty,['',cat,dmg,pen,traits,range,rate,clip,reload]);
    }else if(!row.custom)item=specialWeapon(u,name,carried)||weapon(u,name,carried,qty,profile);
    if(!item){
      u.gearNotes.push(name);
      warnings.push(name+' 暂未自动结算，请核对装备或导入 TXT/MD 完整卡。');
      return;
    }
    if(!row.custom&&/^Astartes Force (Sword|Staff)$/.test(profile?.[0])&&u.pr>0){
      item.damage=item.damage.replace(/\+(\d+)$/,(_,x)=>'+'+(+x+u.pr));
      item.pen+=u.pr;
      if(!item.qualities.includes('Force'))item.qualities='Force, '+item.qualities;
      item.qualities+='（已含PR）';
    }
    if(!item.noSB && u.talents.includes(item.melee?'粉碎打击':'强力射击')){
      item.damage=item.damage.replace(/([+-]\d+)?$/,x=>{
        const n=Number(x||0)+2;
        return n>0?'+'+n:n===0?'':String(n);
      });
    }
    if(!item.melee && u.talents.includes('快速装填')){
      const t=item.reload.match(/^(\d*)Full$/i);
      if(t)item.reload=+t[1]>1 ? (+t[1]/2)+' 全动作' : '半动作';
    }
    return item;
  }
  function issue(id,name,source='专长配发',qty=1,defaultOn=true){
    issued.push({id,label:name,key:'issue/'+source+'/'+name+'/1',on:defaultOn,qty});
  }
  if(own(specialties,u.specialty)) {
    if(!['突击陆战队员','毁灭者'].includes(u.specialty))issue(3255,'阿斯塔特爆弹枪（分弹器）');
    issue(3254,'阿斯塔特爆弹手枪','基础配发');
    issue(3312,'阿斯塔特破片手雷','基础配发',3);
    issue(3316,'阿斯塔特破甲手雷','基础配发',3);
    if(u.specialty==='突击陆战队员')issue(3395,'阿斯塔特链锯剑');
    if(u.specialty==='毁灭者')issue(3258,'阿斯塔特重爆弹枪（背包供弹）');
    if(u.specialty==='智库'){
      const gear=clean(r['job.gear']);
      if(gear==='阿斯塔特灵能剑'||gear==='阿斯塔特灵能杖')issue(gear.endsWith('剑')?3472:3471,gear);
      else warnings.push('未选定智库灵能武器，请核对装备。');
    }
    if(u.chapter==='风暴守望者'&&r['ch.pick.0']==='萨克里斯大剑')issue(3378,'萨克里斯大剑','战团配发',1,false);
    else issue(3376,'阿斯塔特战斗匕首','基础配发');
    if(u.specialty==='技术军士')issue(null,'阿斯塔特伺服臂');
    if(u.specialty==='药剂师')issue(null,'提取器','专长配发',1,false);
  }
  if(r['ch.trapping'])u.gearNotes.push(clean(r['ch.trapping']));
  if(r['job.gear']&&u.specialty==='技术军士')u.gearNotes.push(clean(r['job.gear']));
  if(mission.ammo&&u.specialty==='战术陆战队员')u.gearNotes.push(clean(mission.ammo));
  for(const row of kit.prepare('dw',j,issued,u,x=>warnings.push(x))){
    const armor=kit.armor(row);
    if(armor){
      if(row.on)for(const [i,key] of ['head','body','leftArm','rightArm','leftLeg','rightLeg'].entries()){
        const ap=armor[[0,1,2,2,3,3][i]];
        if(ap)u[key]=Math.max(u[key],ap+Number(kit.rank(row.q)===2));
      }
      continue;
    }
    const name=row.label.startsWith('装备 #')?profiles[duplicateIDs[row.id]||row.id]?.[0]||row.label:row.label;
    const w=add(row.id,name,!row.on,row.left,row);
    if(!w)continue;
    for(let i=0;i<kit.copies(row,w.category==='投掷');i++)u.weapons.push(kit.apply(u,{...w},row,'dw'));
    if(row.item.upgrade)warnings.push(name+' 的改装请核对。');
  }
}

function parseDraft(u,j,warnings) {
  check(j?.system==='DW'&&j.raw,'请选择生成器保存的死亡守望 JSON 草稿（system 为 DW）。');
  const r=j.raw,history=list(j.history);
  u.name=clean(r.name);
  const preset=clean(j.chapter?.preset);
  u.chapter=preset||clean(j.chapter?.name);
  u.specialty=clean(r.specialty);
  u.ability=clean(r['job.ability']);
  u.armorMark=clean(r.armor_mark);
  u.renown=number(r.renown||0,'声望',0,9999);
  const chapter=own(chapters,preset)?chapters[preset]:null;
  const job=own(specialties,u.specialty)?specialties[u.specialty]:null;
  if(!chapter)warnings.push('自建或未知战团，请核对战团属性、天赋与能力。');
  if(!job)warnings.push('专长未识别，未补入默认配发武器。');
  for(const [k,label] of Object.entries(stats)){
    u[k.toLowerCase()]=number(r[k],label,0,300)+(chapter?.mods?.[k]||0);
  }
  if(!preset){
    for(const title of clean(j.chapter?.mods).split('与')){
      const stat=Object.keys(stats).find(k=>stats[k]===title)||(title==='射击'?'BS':title==='近战'?'WS':'');
      if(stat)u[stat.toLowerCase()]+=5;
    }
  }
  u.talents=[...baseTalents,...list(chapter?.talents),...list(job?.talents)];
  u.traits=['超自然力量（×2）','超自然坚韧（×2）',...list(job?.traits),u.ability].filter(Boolean);
  u.pr=job?.pr||0;
  const skills=[...baseSkills,...list(chapter?.skills),...list(job?.skills)];
  if(r.tactics)skills.push('战术（'+clean(r.tactics)+'）');
  for(const [key,value] of Object.entries(r)){
    if(/^job\.power\.\d+$/.test(key))u.powers.push(clean(value));
    if(!/^ch\.pick\.\d+$/.test(key))continue;
    const pick=norm(value);
    if(/^(学术|禁忌)知识/.test(pick))skills.push(clean(value));
    const attr=pick.match(/^(.+?)\s*\+5$/);
    if(attr)for(const [k,title] of Object.entries(stats)){
      if(attr[1].split('、').includes(title))u[k.toLowerCase()]+=5;
    }
  }
  let spent=0;
  for(const step of history){
    check(step&&typeof step==='object','晋升记录不完整，请重新保存角色卡。');
    spent+=number(step?.cost??0,'晋升经验',0,999999);
    const name=clean(step?.name);
    if(step.kind==='stat'&&own(stats,step.key))u[step.key.toLowerCase()]+=5;
    else if(step.kind==='skill')skills.push(name);
    else if(step.kind==='talent')u.talents.push(name);
    else if(step.kind==='power')u.powers.push(name);
    else if(step.kind==='pr')u.pr=+(name.match(/\d+/)?.[0]||u.pr+1);
    else warnings.push('请核对晋升「'+name+'」的实际效果。');
  }
  u.rank=[0,5000,9000,13000,18000,23000,28000,33000].filter(cost=>spent>=cost).length;
  const wounds=number(r.wounds,'基础承伤',1)+(chapter?.wounds||0)+u.talents.filter(t=>t==='健壮体格').length;
  const roll=number(r.fate,'命运骰面',1,10);
  health(u,wounds,(roll===10?5:roll>=8?4:3)+(chapter?.fate||0));
  const mission=list(j.missions)[j.current??0]||{};
  for(const key of Object.keys(u.mission))u.mission[key]=clean(String(mission[key]??''));
  const adjust=draftArmor(u,r,mission,warnings);
  if(u.talents.includes('偏执'))u.bonus+=2;
  if(u.talents.includes('闪电反射'))u.bonus+=bonus(u.ag);
  if(u.talents.includes('战斗感官'))u.bonus+=Math.max(0,bonus(u.per)-bonus(u.ag));
  const trained=new Map();
  for(const text of skills){
    const name=text.replace(/\s*\+(10|20)$/,'').replace('常识（星界军）','常识（帝国卫队）');
    const level=+(text.match(/\+(10|20)$/)?.[1]||0);
    trained.set(name,Math.max(level,trained.get(name)||0));
  }
  if(adjust.bareHead && (adjust.command||trained.has('指挥')))adjust.command+=5;
  for(const [name,level] of trained){
    const entry=skillMap.get(name);
    const talent=u.talents.includes('天资（'+name+'）')?10:0;
    const total=entry?u[entry[1]]+level+talent+(adjust[entry[0]]||0):undefined;
    skill(u,name,'+'+level,total);
  }
  if(!u.commandTrained)u.skillTotals.command=Math.floor(u.fel/2)+adjust.command;
  draftGear(u,j,r,mission,warnings);
  warnings.push('JSON 为开卡草稿，已按战团、晋升和当前任务还原。请核对临时修正与特殊装备，导入 TXT/MD 可直接读取最终值和模式能力。');
}


function parse(content,filename='') {
  const src=clean(content);
  check(src,'没有读取到角色卡内容。');
  const warnings=[];
  const u={kind:'marine',mode:'solo',bonus:0,pr:0,command:0,commandTrained:false,
    skills:[],talents:[],traits:[],powers:[],weapons:[],skillTotals:{},gearNotes:[],abilities:[],
    mission:{name:'',leader:'',cohesion:'',oath:''}};
  if(/^\s*[\[{]/.test(src)||/\.json$/i.test(filename)){
    let j;
    try { j=JSON.parse(src); } catch { throw new Error('JSON 内容不完整或格式有误，请重新保存死亡守望草稿。'); }
    parseDraft(u,j,warnings);
  }else parseText(u,src,warnings);
  check(u.name,'角色卡缺少姓名。');
  for(const [k,label] of Object.entries(stats))number(u[k.toLowerCase()],label,0,300);
  u.arm=Math.min(u.leftArm,u.rightArm);
  u.leg=Math.min(u.leftLeg,u.rightLeg);
  // Symmetric AP uses the common field. Otherwise side overrides would
  // silently shadow later changes in the profile editor.
  if(u.leftArm!==u.rightArm||u.leftLeg!==u.rightLeg)warnings.push('左右护甲不同，已记录分区例外，合并栏按较低值显示。左臂 '+u.leftArm+'，右臂 '+u.rightArm+'，左腿 '+u.leftLeg+'，右腿 '+u.rightLeg+'。');
  if(u.leftArm===u.rightArm){delete u.leftArm;delete u.rightArm;}
  if(u.leftLeg===u.rightLeg){delete u.leftLeg;delete u.rightLeg;}
  if(u.bodyTB!=null&&u.bodyTB!==u.tb)warnings.push('躯干 TB 为 '+u.bodyTB+'，其他部位 TB 为 '+u.tb+'，请按命中部位核对。');
  u.parry=u.ws;
  u.dodge=u.skillTotals.dodge??Math.floor(u.ag/2);
  u.skillTotals.command??=Math.floor(u.fel/2);
  for(const key of ['skills','talents','traits','powers'])u[key]=[...new Set(u[key].map(clean).filter(Boolean))];
  u.weapons.sort((a,b)=>Number(a.carried)-Number(b.carried));
  if(!u.weapons.length)warnings.push('卡内没有可自动结算的武器，请在装备管理中手动添加。');
  return {unit:u,warnings:[...new Set(warnings)]};
}
root.DWImport={parse};
if(typeof module==='object'&&module.exports)module.exports=root.DWImport;
})(typeof window==='object'?window:globalThis);
