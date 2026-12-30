// 战锤40K人物卡生成器 D100 1.0.2 · RT 个人卡。仅解析文本数据，离线可用。
(function (root) {
'use strict';
const kit=typeof D100Kit!=='undefined'?D100Kit:require('./d100-kit.js');
const stats = ['WS','BS','S','T','Ag','Int','Per','WP','Fel'];
const titles = ['武器技能','射击技能','力量','坚韧','敏捷','智力','感知','意志','交际'];
const zones = {head:'头', body:'躯干', arm:'手臂', leg:'腿'};
const own = (o,k) => o && Object.prototype.hasOwnProperty.call(o,k);
const clean = x => typeof x==='string' ? x.trim() : '';
const norm = x => clean(x).normalize('NFKC').replace(/[−–—]/g,'-');
const lookup = x => norm(x).replace(/[*\s]/g,'').toLowerCase();
const list = x => Array.isArray(x) ? x : [];
const split = x => clean(x).split(/[、，,；;\n](?![^()（）]*[)）])/).map(clean).filter(x=>x&&!/^[-—无]$/.test(x));
const requireField = (ok,msg) => { if(!ok) throw new Error(msg); };
function number(x,name,lo=0,hi=999) {
  const s = typeof x==='number' ? String(x) : norm(x);
  requireField(/^[+-]?\d+$/.test(s) && +s>=lo && +s<=hi,'请检查角色卡中的「'+name+'」。');
  return +s;
}
function statCode(x) {
  const s=norm(x);
  return stats.find((k,i)=>s===titles[i]||s.match(/[a-z]+$/i)?.[0].toUpperCase()===k.toUpperCase());
}
function baseStats(u,raw) {
  for(const k of stats) u[k.toLowerCase()]=number(raw[k]??raw[k.toLowerCase()],k,0,300);
}
function health(u,x,f) {
  const [hp,max=hp]=norm(String(x??'')).split('/');
  u.max=number(max,'承伤上限',1);
  u.hp=number(hp,'当前承伤',-999,u.max);
  const [fate,maxFate=fate]=norm(String(f??0)).split('/');
  u.maxFate=number(maxFate,'命运上限');
  u.fate=number(fate,'命运点',0,u.maxFate);
}
const skillMap = new Map([
  ['飞控(航天器)',['pilot','ag']],['飞控(太空飞船)',['pilot','ag']],['飞控(星际飞船)',['pilot','ag']],
  ['指挥',['command','fel']],['科技使用',['tech','int']],['技术应用',['tech','int']],
  ['洞察',['scrutiny','per']],['闪避',['dodge','ag']]
]);
function skill(u,name,total,trained=true) {
  if(!name)return;
  if(trained)u.skills.push(name);
  const m=norm(name).replace(/\s/g,'').match(/^(.+?)(?:\(?\+(10|20|30)\)?|受训)?$/);
  const target=skillMap.get(m?.[1]);
  if(!target)return;
  const [field,attr]=target;
  if(total==null && !trained)return;
  if(total==='自动失败' && field==='dodge')u.dodge=0;
  if(total!=null && !/^[+-]?\d+$/.test(norm(total)))return;
  const value=total==null ? u[attr]+Number(m[2]||0) : +norm(total);
  if(field==='dodge')u.dodge=Math.max(u.dodge??0,value);
  else u.skillTotals[field]=Math.max(u.skillTotals[field]??-999,value);
}
function applyStats(u,deltas) {
  for(const [k,v] of Object.entries(deltas))u[k.toLowerCase()]+=v;
}
function setBonuses(u) {
  u.sb??=Math.floor(u.s/10);
  u.tb??=Math.floor(u.t/10);
}
function finish(u,warnings) {
  requireField(u.name,'角色卡中缺少姓名。');
  u.name=clean(u.name);
  for(const k of stats)number(u[k.toLowerCase()],k,0,300);
  setBonuses(u);
  for(const k of ['skills','talents','traits'])u[k]=[...new Set(u[k].map(clean).filter(Boolean))];
  u.dodge??=Math.floor(u.ag/2);
  u.weapons.sort((a,b)=>Number(a.carried)-Number(b.carried));
  if(!u.weapons.length)warnings.push('未找到可直接结算的个人武器，可在装备管理中手动添加。');
  return {unit:u,warnings:[...new Set(warnings)]};
}

// 生成器的武器描述没有加近战 SB。角色的 SB 在战斗时另算。
const classes=new Map([['Pistol','手枪'],['Basic','基础'],['Heavy','重型'],['Thrown','投掷'],['Melee','近战'],['Melee/Thr','近战']]);
const qualities=/^(劣质|普通|优质|极品)/;
function weapon(u,name,desc,q,carried) {
  const d=norm(desc);
  const cat=d.match(/类别\s*([a-z/]+)/i)?.[1];
  const category=classes.get(cat);
  const melee=category==='近战',thrown=category==='投掷';
  const hit=d.match(/伤害\s*(\d{1,2})d(10|5)([+-]\d{1,3})?\s*([IERX])\b/i);
  const pen=d.match(/穿甲\s*(\d+)\b/);
  if(!category||!hit||!+hit[1]||+hit[1]>20||!pen)return;
  const range=d.match(/射程\s*(?:(\d+)|SB\s*[X×]\s*(\d+))m?(?=\s|$)/i);
  const rates=d.match(/射速\s*([S-])\s*\/\s*(\d+|-)\s*\/\s*(\d+|-)(?=\s|$)/i);
  const clip=d.match(/弹匣\s*(\d+)\b/);
  if(!melee && (!range||(!thrown&&(!rates||!clip))))return;
  const single=melee||thrown||rates[1].toUpperCase()==='S';
  const semi=melee||thrown?0:+rates[2]||0, full=melee||thrown?0:+rates[3]||0;
  if(!single&&!semi&&!full)return;
  const quality=d.match(/特性\s*([^\n]*?)(?=\s+(?:重量|网站参照|获取合计|其中工艺|工艺|尚缺)|\n|$)/)?.[1]||'';
  const size=melee?0:thrown?1:Number(clip[1]);
  return {name,melee,carried,category,type:hit[4].toUpperCase(),damage:hit[1]+'d'+hit[2]+(hit[3]||''),
    pen:+pen[1],range:melee?0:range[1]?+range[1]:u.sb*range[2],single,semi,full,clip:size,ammo:size,
    reload:d.match(/装填\s*(\S+)/)?.[1]||'',qualities:[q==='普通'?'':q,quality].filter(Boolean).join(', ')};
}
function inventory(u,items,warnings,readArmor=true) {
  for(const row of items) {
    const {label,desc='',qty,on=true,grade='',model='',kind='',custom=false}=row;
    if(!label)continue;
    const name=clean(label).replace(/\s*[×x]\s*\d+$/i,'');
    const count=number(qty??label.match(/[×x]\s*(\d+)$/i)?.[1]??1,'装备数量',1,99999);
    const plain=name.replace(qualities,'').trim();
    const q=grade||name.match(qualities)?.[1]||desc.replace(/^〔[^〕]*〕\s*/,'').match(qualities)?.[1]||'';
    const fallback=custom ? '' : arsenal.get(lookup(model))||arsenal.get(lookup(plain));
    const unresolved=unclassified.has(lookup(model))||unclassified.has(lookup(plain));
    let data=/类别\s*\S+|部位\s*\S+\s*AP/i.test(desc)||!fallback ? desc : fallback;
    if(data===fallback && plain.startsWith('单分子'))data=data.replace(/穿甲 (\d+)/,(_,x)=>'穿甲 '+(+x+2)).replace('Primitive, ','').replace('　特性 Primitive','');
    if(on && readArmor && row.state&&kit.armor(row)){
      kit.armor(row).forEach((ap,i)=>{const zone=Object.keys(zones)[i];if(ap)u[zone]=Math.max(u[zone],ap+Number(kit.rank(q)===2));});
    }else if(on && readArmor && /部位\s/.test(data)) {
      const armor=data.match(/部位\s*(.+?)\s+AP\s*(\d+)/i);
      if(armor && /^(All|Head|Body|Arms|Legs)/.test(armor[1])){
        const ap=+armor[2]+(q==='极品'?1:0);
        for(const zone of Object.keys(zones))if(armor[1]==='All'||armor[1].toLowerCase().includes(zone))u[zone]=Math.max(u[zone],ap);
        if(q==='优质')warnings.push(name+' 的首击护甲加成请按回合另计。');
      }else warnings.push('待核实护甲部位与数值 · '+name);
    }else if(on && readArmor && (kind==='护甲'||/护甲$|壳甲$/.test(name)))warnings.push('待核实护甲 · '+name);
    const w=weapon(u,name,data,q,!on);
    if(!w) {
      if(unresolved||/类别\s*\S+|伤害|〔(?:近战|远程|武器)|\bPen\s*\d+/i.test(data)||/武器|近战|远程|枪械/.test(kind)||/(枪|刀|剑|斧|弓|弩|炮|手榴弹|匕首|链锯|矛|锤|震击杖|Pistol|Rifle|Sword|Gun)\s*(?:\([^)]*\))?$/i.test(name))
        warnings.push('待核实武器 · '+name+'，缺少可结算的固定数据，请手动添加。');
      continue;
    }
    if(w.category!=='投掷'&&(count>20||u.weapons.length+count>100))warnings.push('请核实 '+name+' 的库存，仅导入单项前 20 件、全卡前 100 件武器。');
    const copies=row.state?kit.copies(row,w.category==='投掷'):count;
    for(let i=0;i<copies&&i<20&&u.weapons.length<100;i++)u.weapons.push(row.state?kit.apply(u,{...w},row,'rt'):{...w});
  }
}

// TXT 和 MD 均来自同一张卡。读取“最终”和“检定”列，避免重复加上穿戴和晋升修正。
function tableCells(line) {
  const cells=[];
  let value='';
  for(let i=1;i<line.length;i++){
    if(line[i]===line[0]){cells.push(value.trim());value='';}
    else if(line[i]==='\\' && line.startsWith('<br>',i+1)){value+='<br>';i+=4;}
    else if(line[i]==='\\' && /[│|\\n]/.test(line[i+1]||'')){value+=line[++i]==='n'?'\n':line[i];}
    else if(line.startsWith('<br>',i)){value+='\n';i+=3;}
    else value+=line[i];
  }
  if(value)cells.push(value.trim());
  return cells;
}
function parseText(text,u,warnings) {
  const old=text.match(/^(?:#\s*)?【旧卡续升\s*·\s*([^】]+)】/);
  if(old)requireField(old[1].trim()==='RT','这张旧卡不是行商浪人 RT 角色。');
  const sections=new Map();
  let section;
  for(const raw of text.split(/\r?\n/)) {
    const line=raw.trim();
    if(!line)continue;
    const heading=line.match(/^(?:#{2,3}\s+(.+)|【(.+)】|〔(.+)〕)$/);
    if(heading) {
      const name=clean(heading[1]||heading[2]||heading[3]);
      section={rows:[],text:[]};
      if(!sections.has(name))sections.set(name,section);
    }else if(section && /^[│|]/.test(line)) {
      const cells=tableCells(line);
      if(cells.length>=2 && !/^:?-+:?$/.test(cells[0]))section.rows.push(cells);
    }else if(section)section.text.push(line.replace(/^[-*]\s+/,''));
  }
  const rows=k=>sections.get(k)?.rows||[], lines=k=>sections.get(k)?.text||[];
  const bio=new Map(rows(old?'身份与履历':'探索者履历'));
  const worn=old?new Map(rows('穿戴结算')):bio;
  if(old) {
    u.name=clean(bio.get('姓名'));
    u.career=bio.get('职业 / 专长')||bio.get('定位')||'';
    health(u,bio.get('承伤'),bio.get('命运')||bio.get('命运点'));
    u.talents.push(...lines('天赋').flatMap(split));
    u.traits.push(...lines('特性 / 灵能').flatMap(split));
  }else{
    requireField(bio.has('身份') && bio.has('承伤与命运') && (bio.has('王朝资源')||bio.has('家园与王朝')),
      '请使用生成器导出的行商浪人 RT 角色卡 JSON、TXT 或 MD。');
    const identity=bio.get('身份').split(/　+|\s{2,}/);
    [u.name,u.career='']=identity;
    const house=(bio.get('家园与王朝')||'').split(/　+|\s{2,}/);
    u.home=house[0];u.role=house[2]||'';
    const hp=norm(bio.get('承伤与命运'));
    health(u,hp.match(/承伤\s*([+-]?\d+(?:\s*\/\s*\d+)?)/)?.[1],hp.match(/命运点?\s*(\d+(?:\s*\/\s*\d+)?)/)?.[1]);
    for(const line of lines('职业与天赋')){
      const master=line.match(/(?:武器大师|星舰专精)[（(]([^）)]+)[）)]/);
      if(master)u.master=master[1];
      if(/^天赋[\s：:]/.test(line))u.talents.push(...split(line.slice(3)));
      if(/^特质[\s：:]/.test(line))u.traits.push(...split(line.slice(3)));
    }
  }
  const statRows=rows('人物属性');
  const ix=statRows[0]?.indexOf(old?'当前值':'最终'), bx=statRows[0]?.indexOf('加值');
  requireField(ix>0,'没有找到人物属性的最终值。');
  const raw={};
  for(const row of statRows.slice(1)){
    const k=statCode(row[0]);
    if(!k)continue;
    raw[k]=row[ix];
    if((k==='S'||k==='T') && /^\d+$/.test(row[bx]))u[k.toLowerCase()+'b']=+row[bx];
  }
  baseStats(u,raw);
  const bonuses=norm(worn.get('力量 / 坚韧加值')).match(/^(\d+)\s*\/\s*(\d+)$/);
  if(bonuses){u.sb=+bonuses[1];u.tb=+bonuses[2];}
  setBonuses(u);
  const initiative=norm(worn.get('移动与先攻')||worn.get('先攻')).match(/1D10\s*([+-]\s*\d+)/i);
  if(initiative)u.bonus=+initiative[1].replace(/\s/g,'')-Math.floor(u.ag/10);
  for(const [name,,training,,total] of rows('技能').slice(1)){
    const level=norm(training);
    skill(u,name+(/^\+\d+$/.test(level)?level:''),total,!level.includes('未受训'));
  }
  if(old)for(const s of lines('技能').flatMap(split))skill(u,s);

  const items=[];
  if(old && !sections.has('装备与工艺')) {
    items.push(...oldGear(lines('穿戴中'),lines('携带装备')));
  }else for(const row of rows(old?'装备与工艺':'个人装备与获取')) {
    const [label,status,grade,desc]=old?[row[1],row[0],row[2],row[3]]:row;
    if(!['穿戴','已穿戴','携带','未穿戴'].includes(status))continue;
    items.push({label,on:!['携带','未穿戴'].includes(status),grade:old?grade:'',desc});
  }
  const armor=norm(worn.get('护甲'));
  inventory(u,items,warnings,!armor);
  if(armor){
    const ap=/全身\s*(\d+)/.exec(armor);
    for(const [key,label] of Object.entries(zones)){
      const values=[...armor.matchAll(new RegExp((key==='arm'?'手?臂':label)+'(?:部)?[:\\s]*(\\d+)','g'))].map(x=>+x[1]);
      if(values.length)u[key]=Math.min(...values);
      else if(ap)u[key]=+ap[1];
      else if(!/^(?:无|0|-)$/.test(armor))warnings.push('请核实护甲 · '+armor);
      if(new Set(values).size>1)warnings.push(label+'两侧护甲不同，暂用较低值。');
    }
  }
  if(worn.has('每轮首击'))warnings.push('每轮首击请另计 · '+worn.get('每轮首击'));
}
function oldGear(equipped,all) {
  const rows=equipped.map(label=>({label,on:true})), pending=[...equipped];
  for(const label of all){
    const index=pending.indexOf(label);
    if(index<0)rows.push({label,on:false});
    else pending.splice(index,1);
  }
  return rows;
}
function parseLegacy(d,u,warnings) {
  const base=d.base;
  requireField([1,2,3].includes(d.legacy_version)&&base?.stats&&(!base.system||base.system==='RT')&&Array.isArray(d.history),
    '不支持这份旧卡续升记录，请使用生成器导出的 RT 文本卡。');
  u.name=clean(d.raw?.name)||clean(base.name);
  u.career=clean(base.career)||clean(base.role);
  baseStats(u,base.stats);
  let hp=number(base.wounds,'承伤',1);
  if(Array.isArray(d.ability_items)){
    for(const item of d.ability_items){
      const name=clean(item.name)||clean(item.label);
      if(['skills','talents','traits'].includes(item.kind))u[item.kind].push(name+(item.kind==='skills'&&item.level?'+'+item.level:''));
    }
  }else for(const key of ['skills','talents','traits'])u[key].push(...list(base[key]));
  for(const entry of d.history){
    if(entry.kind==='stat'){
      requireField(stats.includes(entry.stat),'旧卡属性进阶无法识别。');
      u[entry.stat.toLowerCase()]+=number(entry.delta,entry.stat,-200,200);
    }
    if(['skill','talent','trait'].includes(entry.kind))u[entry.kind+'s'].push(entry.name);
    if(entry.bonus?.wounds!=null)hp+=number(entry.bonus.wounds,'承伤变化',-999);
  }
  health(u,hp,base.fate);
  const items=Array.isArray(d.loadout) ? d.loadout.map(x=>({label:clean(x.label),grade:clean(x.quality),desc:clean(x.detail),on:!!x.on}))
    : oldGear(list(d.equipped??base.equipped),list(d.gear??base.gear));
  recalculate(u,items,warnings);
}

// JSON 是生成器的选择记录，承伤和命运字段是骰面。起始承伤在属性晋升及穿戴之前计算。
// 每个家园依次记录额外承伤、命运骰两个分界点、属性修正。
const homes={
  死亡世界:[2,5,10,{s:5,t:5,wp:-5,fel:-5}], 虚空生人:[0,0,5,{s:-5,wp:5}],
  铸造世界:[1,5,9,{ws:-5,int:5}], 巢都世界:[1,5,8,{t:-5,fel:5}],
  帝国世界:[0,0,8,{wp:3}], 贵族生人:[0,3,9,{wp:-5,fel:5}],
  边疆世界:[2,5,10,{s:5,int:-5}], 落脚港生人:[0,4,7,{bs:-5,t:-5,ag:5,fel:5}],
  要塞世界:[1,0,9,{bs:5,wp:5,int:-5,fel:-5}], 战斗舰队:[0,0,6,{wp:5,fel:3,per:-5}],
  监狱世界:[1,6,9,{wp:-5,per:5,t:5,fel:-5}], 王朝子嗣:[0,3,7,{t:-3,int:3,wp:-5,fel:5}]
};
function human(u,r,warnings) {
  const origin=k=>clean(r['origin.'+k]);
  u.home=origin('home');
  requireField(own(homes,u.home),'角色缺少可识别的家园，请使用生成器导出的完整 RT 角色卡。');
  const [extra,two,three,deltas]=homes[u.home];
  applyStats(u,deltas);
  const roll=number(r['origin.fate'],'命运骰',1,10);
  let fate=2+(roll>two)+(roll>three)+number(r.extra_fate||0,'额外命运',-5,99);
  const add=(k,v=3)=>{
    const attr=statCode(origin(k+'.attr'));
    if(attr)u[attr.toLowerCase()]+=v;
    else warnings.push('请核实起源属性加值 · '+origin(k));
  };
  const skills=(...v)=>u.skills.push(...v.filter(Boolean));
  const talents=(...v)=>u.talents.push(...v.filter(Boolean));
  switch(u.home){
    case '死亡世界':skills('求生');talents('近战武器训练（原始）',origin('home.hard'));break;
    case '虚空生人':skills('口语（舰船方言）');u.traits.push('虚空适应','受命运眷顾');break;
    case '铸造世界':add('home');talents('一敲就好');break;
    case '巢都世界':u.bonus++;break;
    case '贵族生人':talents('同伴（贵族）');break;
    case '边疆世界':skills('求生','驯兽');break;
    case '落脚港生人':skills('基础知识（科洛努斯星域）','灵能感知');talents('精通多语','竞争对手（审判庭）');break;
    case '要塞世界':skills('密语（军事）','基础知识（战争）');talents('钢铁神经',origin('home.arms'));break;
    case '战斗舰队':skills('基础知识（帝国海军）','口语（舰队战斗暗语）',origin('home.ship'));u.traits.push('虚空适应');break;
    case '监狱世界':skills(origin('home.crime'));talents('同伴（地下世界）','浅睡者');break;
    case '王朝子嗣':skills('读写能力','口语（高哥特语）');talents('敌视（未知仇敌）');break;
  }
  const birth=origin('birth');
  if(['拾荒者','恶棍','佣兵','信条之子','学者','自负者'].includes(birth))add('birth',birth==='佣兵'?5:3);
  switch(birth){
    case '拾荒者':talents(origin('birth.talent'));break;
    case '恶棍':skills('巧手诡计');break;
    case '佣兵':u.fel-=5;skills('恐吓');talents('快手拔枪');break;
    case '信条之子':u.ws-=3;talents('不屈信念');break;
    case '学者':u.t-=3;if(origin('birth.learn')==='逻辑')skills('逻辑');else talents(origin('birth.learn'));break;
    case '自负者':u.per-=3;talents('颓废者');break;
    default:warnings.push('请核实扩展生来之权 · '+birth);
  }
  const lure=k=>origin('lure.'+k);
  switch(origin('lure')){
    case '污迹':
      if(lure('stain')==='精神失常'){u.t+=3;talents('同伴（疯人）');if(lure('mad').startsWith('社交'))u.fel-=3;else fate--;}
      else if(lure('stain')==='叛逆哲学'){u.wp+=3;talents('敌视（国教会）');}
      else warnings.push('请核实变异带来的调整。');
      break;
    case '罪行':
      if(lure('crime')==='被犯罪男爵追捕'){u.per+=3;talents('敌视（地下世界）');}
      if(lure('crime')==='审判有罪')u.fel-=5;
      if(lure('crime')==='被通缉的逃犯')talents('敌视（法务部）','同伴（地下世界）');
      break;
    case '叛逆':
      if(lure('rebel')==='自由思想者'){add('lure');u.wp-=3;talents('敌视（国教会）');}
      if(lure('rebel')==='黑暗先知')talents('黑暗灵魂');
      if(lure('rebel')==='惯犯'){skills('掩藏');talents('敌视（法务部）','抵抗（审讯）');}
      break;
    case '责任使然':
      if(lure('duty')==='王座'){u.wp+=3;if(u.wp>=40)talents('傲慢护甲');}
      if(lure('duty')==='人类')add('lure');
      if(lure('duty')==='王朝'){u.t-=3;talents('竞争对手（行商浪人家族）');}
      break;
    case '信徒':
      if(lure('zeal')==='令人不安的清醒'){u.wp+=5;if(lure('loss').startsWith('社交'))u.fel-=5;}
      if(lure('zeal')==='信徒的宠儿'){u.fel+=5;u.t-=5;talents('同伴（国教会）');}
      break;
    case '被命运选中':
      if(lure('destiny')==='天命不凡')fate++;
      if(lure('destiny')==='真理探求者'){u.wp-=3;talents('深思熟虑');}
      break;
    default:warnings.push('请核实扩展虚空诱惑 · '+origin('lure'));
  }
  switch(origin('trials')){
    case '战争之手':talents(origin('trials.training'));break;
    case '强征入伍':skills(origin('trials.skill0')||origin('trials.skill'),origin('trials.common0'));break;
    case '灾祸':talents('浅睡者',origin('trials.survive'));break;
    case '弃船':fate--;if(origin('trials.wreck')==='求生')skills('求生');else talents(origin('trials.wreck'));break;
    case '黑暗之旅':if(origin('trials.dark')==='抵抗（恐惧）')talents('抵抗（恐惧）');break;
    case '血仇':skills('探询');talents(origin('trials.feud'));break;
    default:warnings.push('请核实扩展考验与苦痛 · '+origin('trials'));
  }
  const motive=origin('motive');
  switch(motive){
    case '财富':fate++;break;
    case '尊严':if(origin('motive.pride').startsWith('坚韧'))u.t+=3;break;
    case '地位':case '名声':{
      const choice=origin(motive==='地位'?'motive.prestige':'motive.renown');
      const group=origin('motive.group0')||origin('motive.group');
      if(choice)talents(choice+(group?'（'+group+'）':''));
      break;
    }
    case '复仇':if(origin('motive.group0'))talents('宿敌（'+origin('motive.group0')+'）');break;
    case '忍耐':break;
    default:warnings.push('请核实扩展动机 · '+motive);
  }
  if(origin('lineage')&&origin('lineage')!=='无')warnings.push('请核实扩展血统 · '+origin('lineage'));
  const hp=2*Math.floor(u.t/10)+number(r['origin.wounds'],'初始承伤骰',1,5)+extra+(motive==='忍耐')+(u.career==='首席武装员');
  return {hp,fate};
}
function xeno(u,r,d,warnings){
  const orc=r.species==='兽人',tau=r.species==='钛族',kroot=r.species==='克鲁特人';
  if(orc&&u.career==='兽人自由掠夺者'&&!d.freebooter_14)applyStats(u,{ws:10,bs:5,s:5});
  const f=number(r['xeno.fate']||1,'异形命运骰',0,10);
  const fate=(tau?f:orc?1+(f>5):kroot?2+(f>5):1)+number(r.extra_fate||0,'额外命运',-5,99);
  let hp=2*Math.floor(u.t/10)+number(r['xeno.wound']??0,'异形承伤骰')+(kroot?3:1);
  if(tau&&r['xeno.wound_override']&&r['xeno.wound_override']!=='采用暂定公式')hp=number(r['xeno.wound_override'],'异形承伤',1);
  u.home=r.species;
  u.traits.push(r.species,'非帝国出身','异者勿语');
  if(kroot){
    if(r['xeno.kindred']==='勇猛猎手')u.bs+=5;
    if(r['xeno.kindred']==='狡诈混血'){u.int+=10;u.bonus++;}
    if(r['xeno.kindred']==='绿皮混血')u.t+=10;
  }
  if(orc){
    if(r['xeno.clan']==='高夫')u.s+=3;
    if(r['xeno.clan']==='血斧')u[clean(r['xeno.blood']).startsWith('敏捷')?'ag':'per']+=3;
  }
  warnings.push('异形角色请核实种族特性、职业选项、承伤和命运，建议用生成器导出的 TXT 或 MD 读取结算值。');
  return {hp,fate};
}
function recalculate(u,items,warnings){
  setBonuses(u);
  for(const trait of u.traits){
    const m=norm(trait).match(/^超自然(力量|坚韧)\([×x](\d+)\)/i);
    if(m)u[m[1]==='力量'?'sb':'tb']*=+m[2];
  }
  if(u.talents.includes('偏执狂'))u.bonus+=2;
  if(u.talents.includes('闪电反射'))u.bonus+=Math.floor(u.ag/10);
  const skills=u.skills;
  u.skills=[];
  for(const s of skills)skill(u,clean(s));
  for(const talent of u.talents){
    const name=clean(talent).match(/^才华横溢（(.+)）$/)?.[1];
    const field=skillMap.get(norm(name))?.[0];
    if(field==='dodge')u.dodge=(u.dodge??Math.floor(u.ag/2))+10;
    else if(field&&u.skillTotals[field]!=null)u.skillTotals[field]+=10;
  }
  inventory(u,items,warnings);
  warnings.push('JSON 按开卡选择重算，请核实穿戴、改装及特殊能力修正。TXT / MD 可读取最终属性与技能检定值。');
}
function parseJSON(d,u,warnings){
  requireField(d?.system==='RT','仅支持行商浪人 RT 个人角色卡，请检查所选规则。');
  if(d.legacy_version!=null)return parseLegacy(d,u,warnings);
  requireField(d.raw&&d.version===1,'请使用生成器保存的 RT 个人角色 JSON，或导出的 TXT / MD 角色卡。');
  const r=d.raw;
  u.name=clean(r.name);u.career=clean(r.career);u.role=clean(r.role);u.master=clean(r['job.master']);
  requireField(own(jobs,u.career),'尚不支持此职业的 JSON，请导出 RT 的 TXT / MD 角色卡。');
  baseStats(u,r);
  const [skills,talents,gear,traits]=jobs[u.career];
  u.skills=skills.split(' ');u.talents=talents.split(' ');u.traits=traits.split(' ');
  let {hp,fate}=r.species&&r.species!=='人类'?xeno(u,r,d,warnings):human(u,r,warnings);
  // 开卡时重复获得同一技能视为提高一个等级，购买晋升则直接覆盖等级。
  const levels=new Map();
  for(const label of u.skills){
    const [name,level]=label.split('+');
    levels.set(name,Math.min(20,(levels.get(name)??-10)+10+Number(level||0)));
  }
  u.skills=[...levels].map(([name,level])=>name+(level?'+'+level:''));
  for(const step of list(d.history)){
    const [career,path,stat]=clean(step?.key).split('/');
    if(career!==u.career){warnings.push('含额外晋升记录，请核实进阶效果。');continue;}
    if(path==='stat'&&stats.includes(stat)){
      u[stat.toLowerCase()]+=5;
      continue;
    }
    const entry=/^\d+$/.test(path)?advances[career]?.[+path]:null;
    if(!entry){warnings.push('含自定义或非核心晋升，请核实进阶效果。');continue;}
    if(entry==='-')continue;
    const label=entry.slice(1).replace(/（[^）]*择一[^）]*）/,()=>clean(step.detail)?'（'+clean(step.detail)+'）':'（择一）');
    if(entry[0]==='S'){
      const key=label.split('+')[0];
      u.skills=u.skills.filter(s=>s.split('+')[0]!==key);
      u.skills.push(label);
    }else{
      u.talents.push(label);
      if(label==='皮糙肉厚')hp++;
      if(label==='机械师阵列')applyStats(u,{s:10,t:10,ag:-5,fel:-5});
    }
  }
  health(u,hp,fate);
  const issued=gear.split(' ').filter(Boolean);
  for(const [k,v] of Object.entries(r))if(/^job\.gear\.\d+$/.test(k)&&clean(v))issued.push(clean(v));
  setBonuses(u);
  const items=kit.prepare('rt',d,issued,u,x=>warnings.push(x));
  for(const row of items){
    if(!row.custom&&!row.issued)row.label=displayNames.get(lookup(row.model))||row.label;
    row.grade=row.q;row.qty=row.left;
  }
  recalculate(u,items,warnings);
}
function parse(text,filename='') {
  requireField(typeof text==='string'&&text.length<4*1024*1024,'请使用小于 4 MB 的 RT 角色卡。');
  text=text.trim();
  const u={id:0,name:'',career:'',role:'',master:'',home:'',init:0,bonus:0,reacted:false,allout:false,
    head:0,body:0,arm:0,leg:0,skills:[],talents:[],traits:[],skillTotals:{},weapons:[]};
  const warnings=[];
  if(/^[{[]/.test(text)||/\.json$/i.test(filename)){
    let d;
    try{d=JSON.parse(text);}catch{throw new Error('无法读取 JSON，请检查角色卡是否完整。');}
    parseJSON(d,u,warnings);
  }else parseText(text,u,warnings);
  return finish(u,warnings);
}

// 按生成器 1.0.2 记录的职业和晋升行号还原名称。S 为技能，T 为天赋。
const jobs={
  超然星语者:["警觉 基础知识（星语庭） 禁忌知识（灵能者） 祈求 灵能感知 学术知识（密码学） 口语（高哥特语） 口语（低哥特语）","手枪武器训练（通用） 敏锐感官（听觉）","卫军防弹护甲","帝皇灵魂绑定 盲眼之视"],
  首席武装员:["基础知识（战争） 闪避 恐吓 学术知识（帝国战术） 行话（军事） 口语（低哥特语）","基础武器训练（通用） 手枪武器训练（通用） 近战武器训练（通用） 投掷武器训练（通用） 皮糙肉厚","执行者轻型壳甲",""],
  虚空伍长:["基础知识（帝国海军） 基础知识（战争） 禁忌知识（异形） 导航（群星） 飞控（航天器） 飞控（飞行器） 学术知识（占星学） 口语（低哥特语）","手枪武器训练（通用） 近战武器训练（通用） 钢铁神经","卫军防弹护甲",""],
  勘探者:["基础知识（机械教派） 基础知识（科技） 禁忌知识（上古科技） 禁忌知识（机械修会） 读写能力 逻辑 口语（勘探者二进制语） 口语（低哥特语） 口语（技术语） 科技使用 生计（科技小贩）","基础武器训练（通用） 近战武器训练（通用） 逻辑植入物","执行者轻型壳甲","机械教植入物"],
  传教士:["基础知识（帝国教条） 基础知识（帝国） 禁忌知识（异端） 医疗 学术知识（帝国教条） 口语（高哥特语） 口语（低哥特语）","基础武器训练（通用） 近战武器训练（通用） 纯洁信念 不屈信念","极品卫军防弹护甲",""],
  管家:["以物易物 商业 基础知识（地下世界） 欺诈 估价 禁忌知识（上古科技） 探询 读写能力 口语（低哥特语） 口语（行商黑话）","基础武器训练（通用） 手枪武器训练（通用）","异形纤维甲",""],
  导航者:["基础知识（导航贵族） 禁忌知识（导航者） 禁忌知识（亚空间） 读写能力 导航（群星） 导航（亚空间） 灵能感知 学术知识（占星学） 口语（高哥特语） 口语（低哥特语）","导航者 手枪武器训练（通用）","极品金属手杖 极品异形纤维甲",""],
  行商浪人:["指挥 商业 魅力 基础知识（帝国） 估价 读写能力 学术知识（占星学） 口语（高哥特语） 口语（低哥特语）","气势威严 手枪武器训练（通用） 近战武器训练（通用）","",""],
  克鲁特佣兵:["警觉 掩藏 闪避 静默行动 口语（克鲁特人） 口语（低哥特语） 口语（钛族）","基础武器训练（通用） 异种武器训练（克鲁特步枪） 近战武器训练（原始） 近战武器训练（通用） 敏锐感官（视觉） 敏锐感官（听觉） 雇佣兵","克鲁特步枪 单分子刀 克鲁特皮甲 克鲁特虚空服","食尸者 野战技巧 天生武器（喙） 超自然力量（×2） 克鲁特生理"],
  兽人自由掠夺者:["基础知识（兽人） 恐吓 口语（兽人） 警觉 基础知识（战争） 口语（低哥特语） 以物易物 饮酒","铁下巴 强韧体魄 狂怒突击 异形武器训练（兽人） 基础武器训练（原始） 基础武器训练（实弹） 近战武器训练（通用） 手枪武器训练（原始） 手枪武器训练（实弹）","史古格皮衣裤","硬骨头 生来好战 能用就成 强者为尊 绿潮法则 超自然坚韧（×2） 稳固"],
  兽人怪小子:["基础知识（兽人） 恐吓 口语（兽人） 警觉 基础知识（战争） 口语（低哥特语） 灵能感知 求生","铁下巴 强韧体魄 狂怒突击 异形武器训练（兽人） Waaagh之力","铜制导能杖 史古格皮衣裤","硬骨头 生来好战 能用就成 强者为尊 绿潮法则 超自然坚韧（×2） 稳固 狂暴冲锋"],
  阴谋团武士:["基础知识（黑暗灵族） 口语（黑暗灵族） 恐吓 特技 警觉 化学使用 闪避 静默行动 口语（灵族） 基础知识（战争）","敏锐感官（视觉） 敏锐感官（听觉） 偏执狂 轻身坠 冲刺 见怪不怪 黑暗灵魂 颓废者 骇人语调 难以瞄准 近战武器训练（通用） 阴谋团武器训练 抵抗（中毒）","阴谋团护甲","敏锐感官 无双优雅 苦痛之力 灵魂宿敌 黑暗视觉 超自然敏捷（×2）"],
  巫灵:["基础知识（黑暗灵族） 口语（黑暗灵族） 恐吓 特技 警觉 化学使用 闪避 静默行动 口语（灵族）","敏锐感官（视觉） 敏锐感官（听觉） 偏执狂 轻身坠 冲刺 见怪不怪 黑暗灵魂 颓废者 骇人语调 难以瞄准 近战武器训练（通用） 双巧手 近战武器训练（原始） 投掷武器训练（通用）","巫灵战衣 灵族等离子手雷×2","敏锐感官 无双优雅 苦痛之力 灵魂宿敌 黑暗视觉 超自然敏捷（×2）"],
  钛族火战士:["基础知识（钛帝国） 闪避 逻辑 读写能力 口语（钛族） 科技使用","火氏族武器训练 神射手 快速装弹 支援射击 不屈信念","极品脉冲手枪 钛族光子手雷×3 钛族战斗甲 内置通讯微珠 黑日滤镜","专项才能 为了上上善道"],
};
const advances={
  行商浪人:"S警觉|S指挥|S商业|S魅力|S密语（行商浪人）|S基础知识（帝国）|S基础知识（行商浪人）|S闪避|S估价|S读写能力|S飞控（航天器）|S学术知识（占星学）|S行话（行商浪人）|S口语（行商黑话）|T气势威严|T双巧手|T近战武器训练（原始）|T可靠担保|T手枪武器训练（通用）|T近战武器训练（通用）|S以物易物|S啰哩叭嗦|S饮酒|S魅力+10|S指挥+10|S基础知识（科罗诺斯扩张区）|S欺诈|S禁忌知识（异形）|S赌博|S恐吓|S表演（择一）|S飞控（飞行器）|S学术知识（帝国许可证）|T纪律严明|T见怪不怪|T鲤鱼打挺|T快手拔枪|T皮糙肉厚|T双持客（近战）|T异种武器训练（择一）|T双持客（弹道）|S特技|S魅力+20|S指挥+20|S基础知识（帝国海军）|S闪避+10|S驾驶（地面载具）|S学术知识（纹章学）|S学术知识（传说）|S洞察|S搜索|S行话（底层甲板）|S安保|S巧手诡计|T黑暗灵魂|T颓废者|T深思熟虑|T抵抗（恐惧）|T皮糙肉厚|T异种武器训练（择一）|T快枪手|S警觉+10|S攀爬|S商业+10|S基础知识（帝国）+10|S基础知识（行商浪人）+10|S闪避+20|S驾驶（掠行器/悬浮器）|S口语（灵族）|S科技使用|S生计（虚空水手）|T轻身坠|T双人战队|T快速反应|T皮糙肉厚|T基础武器训练（通用）|T反戈一击|T粉碎打击|T赴汤蹈火|T冲刺|T迅捷攻击|S警觉+20|S以物易物+10|S啰哩叭嗦+10|S饮酒+10|S密语（地下世界）|S商业+20|S基础知识（帝国）+20|S基础知识（科罗诺斯扩张区）+10|S基础知识（行商浪人）+20|S欺诈+10|S估价+10|S导航（群星）|T缴械|T浅睡者|T皮糙肉厚|T剑术大师|T格斗大师|T闪电快攻|T领主和指挥官|T准确打击|S以物易物+20|S啰哩叭嗦+20|S饮酒+20|S基础知识（科罗诺斯扩张区）+20|S欺诈+20|S禁忌知识（异形）+10|S赌博+10|S估价+20|S恐吓+10|S导航（群星）+10|S学术知识（帝国许可证）+10|S安保+10|T盲斗|T偏执狂|T皮糙肉厚|T胯射|T雄辩家|T精密打击|T硬茬|T铜墙铁壁|S特技+10|S攀爬+10|S禁忌知识（异形）+20|S赌博+20|S学术知识（帝国许可证）+20|S学术知识（传说）+10|S洞察+10|S搜索+10|S安保+20|S巧手诡计+10|S游泳|S生计（虚空水手）+10|T傲慢护甲|T皮糙肉厚|T无所畏惧|T砍价好手|T双重打击|T至死方休|T喷火武器训练（通用）|T灵活侧步|S特技+20|S攀爬+20|S学术知识（传说）+20|S洞察+20|S搜索+20|S巧手诡计+20|S游泳+10|S生计（虚空水手）+20|T抵抗（灵能能力）|T皮糙肉厚|T才华横溢（择一）|T杀手打击|T死眼神射|T双重射击|T异种武器训练（择一）|T独立瞄准|T强力射击|T闪电反射|T投掷武器训练（通用）|T虚空战术家".split('|'),
  首席武装员:"S警觉|S基础知识（帝国卫队）|S基础知识（战争）|S闪避|S恐吓|S禁忌知识（海盗）|S读写能力|S学术知识（帝国战术）|S行话（军事）|S行话（行商浪人）|T双巧手|T快手拔枪|S医疗|T近战武器训练（原始）|T基础武器训练（通用）|T寻血猎手|T守护者|T手枪武器训练（通用）|T近战武器训练（通用）|T投掷武器训练（通用）|S特技|S警觉+10|S基础知识（战争）+10|S闪避+10|S恐吓+10|S学术知识（帝国战术）+10|S追踪|T基础武器训练（原始）|T手枪武器训练（原始）|T轻身坠|T鲤鱼打挺|T快速装弹|T皮糙肉厚|T撂倒|T双持客（弹道）|T硬茬|T战斗队形|T粉碎打击|T喷火武器训练（通用）|S特技+10|S警觉+20|S指挥|S基础知识（帝国海军）|S基础知识（战争）+20|S闪避+20|S驾驶（地面载具）|S审讯|S恐吓+20|S学术知识（帝国战术）+20|S追踪+10|T命硬|T双人战队|T宿敌（海盗）|T快速反应|T皮糙肉厚|T致命射击|T狂暴|T狂怒突击|T准确打击|S特技+20|S饮酒|S密语（雇佣兵黑话）|S指挥+10|S基础知识（帝国卫队）+10|S掩藏|S爆破|S驾驶（地面载具）+10|S审讯+10|S安保|T盲斗|T死眼神射|T异种武器训练（择一）|T重型武器训练（择一）|T胯射|T浅睡者|T皮糙肉厚|T战斗狂怒|T稳健肌肉|T双重射击|S饮酒+10|S攀爬|S指挥+20|S掩藏+10|S爆破+10|S驾驶（地面载具）+20|S审讯+20|S跟踪|T钢铁神经|T偏执狂|T抵抗（恐惧）|T狂战士冲锋|T格斗大师|T快枪手|T强韧体魄|T独立瞄准|T见怪不怪|T神射手|T强力射击|T徒手战士|S掩藏+20|S柔术|S攀爬+10|S爆破+20|S禁忌知识（海盗）+10|S搜索|S跟踪+10|S静默行动|S求生|S驯兽|T气势威严|T隐蔽腔体|T皮糙肉厚|T才华横溢（择一）|T清扫与净化|T至死方休|T敏锐感官（视觉）|T铁下巴|T狙击手|T冲刺|T双持客（近战）|S柔术+10|S禁忌知识（海盗）+20|S搜索+10|S跟踪+20|S静默行动+10|S求生+10|S科技使用|S生计（军械士）|T傲慢护甲|T难以瞄准|T同伴（帝国卫队）|T皮糙肉厚|T杀手打击|T战斗直觉|T最后生还者|T纪律严明|T闪电反射|T逻辑植入物|T精密打击|T灵活侧步|S柔术+20|S搜索+20|S静默行动+20|S求生+20|S驯兽+10|T断裂打击|T异种武器训练（择一）|T刚毅线圈|T皮糙肉厚|T剑术大师|T反戈一击|T黑暗灵魂|T双重打击|T无所畏惧|T有口皆碑（帝国卫队）|T赴汤蹈火|T迅捷攻击|T徒手大师|T虚空战术家|T铜墙铁壁".split('|'),
  超然星语者:"S警觉|S密语（星语者标志）|S基础知识（内政部）|S基础知识（星语庭）|S禁忌知识（灵能者）|S禁忌知识（亚空间）|S祈求|S读写能力|S灵能感知|S学术知识（密码学）|S学术知识（神秘学）|S行话（行商浪人）|-|S闪避|T敏锐感官（听觉）|-|T近战武器训练（原始）|T手枪武器训练（通用）|T认可仪式|T亚空间亲和|S警觉+10|S密语（星语者标志）+10|S基础知识（内政部）+10|S基础知识（星语庭）+10|S禁忌知识（灵能者）+10|S祈求+10|S灵能感知+10|S学术知识（密码学）+10|S学术知识（神秘学）+10|S洞察|T盲斗|T战斗直觉|-|T黑暗灵魂|T深思熟虑|T皮糙肉厚|T全面回忆|-|T抵抗（灵能能力）|S警觉+20|S密语（星语者标志）+10|S基础知识（内政部）+20|S基础知识（星语庭）+20|S基础知识（帝国卫队）|S基础知识（帝国海军）|S欺诈|S禁忌知识（灵能者）+20|S禁忌知识（亚空间）+10|S祈求+20|S灵能感知+20|S学术知识（密码学）+20|S学术知识（神秘学）+20|S洞察+10|T生化阉割|T同伴（星语者）|-|-|T近战武器训练（通用）|-|S啰哩叭嗦|S密语（星语者标志）+20|S基础知识（帝国卫队）+10|S基础知识（帝国海军）+10|S基础知识（帝国）|S欺诈+10|S学术知识（纹章学）|S洞察+20|S行话（内政部）|T傲慢护甲|T刚毅线圈|T偏执狂|T宿敌（恶魔）|T敏锐感官（触觉）|T浅睡者|T冥想|-|-|T皮糙肉厚|T顽固心智|S魅力|S基础知识（帝国卫队）+20|S基础知识（帝国海军）+20|S基础知识（帝国）+10|S欺诈+20|S禁忌知识（亚空间）+20|S逻辑|S学术知识（纹章学）+10|T有口皆碑（星语者）|T敏锐感官（味觉）|T同伴（帝国卫队）|-|T快速装弹|T皮糙肉厚|T才华横溢（择一）|T不屈信念|-|T知识填鸭|T亚空间感知|T亚空间的青睐|S魅力+10|S指挥|S基础知识（帝国）+20|S估价|S恐吓|S逻辑+10|S学术知识（纹章学）+20|T双巧手|T敏锐感官（嗅觉）|T见怪不怪|T同伴（帝国海军）|T皮糙肉厚|T准确打击|-|T基础武器训练（通用）|T意志堡垒|T异种武器训练（择一）|T进阶亚空间感知|-|T投掷武器训练（通用）|S啰哩叭嗦+10|S魅力+20|S化学使用|S指挥+10|S估价+10|S恐吓+10|S逻辑+20|S学术知识（传说）|T气势威严|T快手拔枪|T快速反应|T皮糙肉厚|T才华横溢（择一）|-|T知识填鸭|T强力射击|T多语言使用者|-|T死眼神射|T亚空间导管|S啰哩叭嗦+20|S化学使用+10|S指挥+20|S恐吓+20|S学术知识（传说）+10|T有口皆碑（帝国卫队）|T有口皆碑（帝国海军）|T致命射击|T至死方休|T无所畏惧|T难以瞄准|T纪律严明|T闪电反射|T仇恨连祷|T精密打击|-|-|T冲刺|T迅捷攻击|T双持客（弹道）".split('|'),
  勘探者:"S警觉|S基础知识（机械教派）|S基础知识（科技）|S驾驶（地面载具）|S禁忌知识（上古科技）|S禁忌知识（机械修会）|S读写能力|S逻辑|S学术知识（占星学）|S行话（行商浪人）|S行话（科技）|S安保|S科技使用|S生计（军械士）|S生计（科技小贩）|T自动血浆|T逻辑植入物|T皮糙肉厚|T使用伺服臂（多功能）|T基础武器训练（通用）|T近战武器训练（通用）|S警觉+10|S基础知识（机械教派）+10|S基础知识（科技）+10|S禁忌知识（上古科技）+10|S禁忌知识（机械修会）+10|S闪避|S逻辑+10|S医疗|S学术知识（占星学）+10|S科技使用+10|T二进制语者|T电子接口使用|T吸引金属|T流明充能|T加速循环|T皮糙肉厚|T一敲就好|T全面回忆|T磁力优雅|T手枪武器训练（通用）|S化学使用|S基础知识（科罗诺斯扩张区）|S基础知识（机械教派）+20|S基础知识（科技）+20|S基础知识（战争）|S闪避+10|S禁忌知识（机械修会）+20|S禁忌知识（上古科技）+20|S医疗+10|S导航（地表）|S科技使用+20|S生计（勘探者）|T反馈尖叫|T流明震击|T钢铁神经|T同伴（机械修会）|T皮糙肉厚|T赐福枪械|T血肉苦弱 1|T磁力腾跃|S化学使用+10|S基础知识（帝国卫队）|S基础知识（科罗诺斯扩张区）+10|S基础知识（战争）+10|S驾驶（地面载具）+10|S驾驶（掠行器/悬浮器）|S医疗+20|S学术知识（占星学）+10|S学术知识（化学）|S生计（虚空水手）|T隐蔽腔体|T流明爆裂|T皮糙肉厚|T才华横溢（科技使用）|T异种武器训练（择一）|T召唤金属|T血肉苦弱 2|T机械师阵列|T使用伺服臂（武器）|T敬畏仪式|S化学使用+20|S基础知识（帝国卫队）+10|S基础知识（帝国海军）|S导航（地表）+10|S飞控（飞行器）|S学术知识（占星学）+20|S学术知识（化学）+10|S学术知识（帝国战术）|S生计（考古学家）|S生计（勘探者）+10|S生计（虚空水手）+10|T电能救助|T快速装弹|T皮糙肉厚|T血肉苦弱 3|T重型武器训练（择一）|T知识填鸭|T机工专家|T模仿声音|T恐惧仪式|S基础知识（帝国卫队）+20|S基础知识（帝国海军）+10|S导航（地表）+20|S飞控（飞行器）+10|S飞控（航天器）|S学术知识（化学）+20|S学术知识（帝国战术）+10|S生计（考古学家）+10|S生计（勘探者）+20|S生计（造船师）|S生计（虚空水手）+20|T反戈一击|T铁下巴|T皮糙肉厚|T剑术大师|T死眼神射|T能量缓冲|T狂怒突击|T血肉苦弱 4|T纯净思维仪式|S警觉+20|S指挥|S基础知识（行商浪人）|S闪避+20|S驾驶（步行机）|S估价|S恐吓|S导航（群星）|S学术知识（数占学）|T双巧手|T粉碎打击|T有口皆碑（机械修会）|T敏锐感官（择一）|T皮糙肉厚|T喷火武器训练（通用）|T重型武器训练（择一）|T外科专家|T强力射击|T迅捷攻击|T铜墙铁壁|S指挥+10|S基础知识（行商浪人）+10|S驾驶（步行机）+10|S估价+10|S恐吓+10|S导航（群星）+10|S学术知识（数占学）+10|T敏锐感官（择一）|T纪律严明|T皮糙肉厚|T增强型生化骨架|T异种武器训练（择一）|T胯射|T独立瞄准|T闪电快攻|T神射手|T灵活侧步|T投掷武器训练（通用）|T双持客（弹道）|T虚空战术家".split('|'),
  传教士:"S警觉|S魅力|S基础知识（国教会）|S基础知识（帝国教条）|S基础知识（帝国）|S闪避|S禁忌知识（异端）|S读写能力|S医疗|S表演（择一）|S学术知识（帝国教条）|S行话（国教会）|S行话（行商浪人）|T近战武器训练（原始）|T钢铁神经|T皮糙肉厚|T不屈信念|T基础武器训练（通用）|T喷火武器训练（通用）|T近战武器训练（通用）|T纯洁信念|S警觉+10|S啰哩叭嗦|S魅力+10|S基础知识（帝国教条）+10|S基础知识（帝国）+10|S欺诈|S闪避+10|S禁忌知识（异端）+10|S医疗+10|S学术知识（帝国教条）+10|T傲慢护甲|T狂暴|T宿敌（海盗）|T刚毅线圈|T抵抗（灵能能力）|T皮糙肉厚|T才华横溢（择一）|T清扫与净化|T粉碎打击|T神圣援助|S警觉+20|S啰哩叭嗦+10|S魅力+20|S攀爬|S基础知识（帝国教条）+20|S基础知识（帝国）+20|S欺诈+10|S禁忌知识（审判庭）|S禁忌知识（异端）+20|S恐吓|S医疗+20|T战斗狂怒|T宿敌（异形种族择一）|T煽风点火|T同伴（工人）|T抵抗（恐惧）|T皮糙肉厚|T徒手战士|T手枪武器训练（通用）|T清除不洁|S啰哩叭嗦+20|S攀爬+10|S柔术|S欺诈+20|S闪避+20|S禁忌知识（审判庭）+10|S禁忌知识（变种人）|S探询|S恐吓+10|S学术知识（帝国教条）+20|T狂怒突击|T宿敌（灵能者）|T鲤鱼打挺|T仇恨连祷|T皮糙肉厚|T迅捷攻击|T撂倒|T才华横溢（择一）|T硬茬|T帝皇护佑|T投掷武器训练（通用）|S化学使用|S攀爬+20|S基础知识（国教会）+10|S柔术+10|S禁忌知识（恶魔学）|S禁忌知识（审判庭）+20|S禁忌知识（变种人）+10|S探询+10|S恐吓+20|S行话（底层甲板）|S学术知识（哲学）|S洞察|T命硬|T强韧体魄|T宿敌（变种人）|T剑术大师|T顽固心智|T最后生还者|T雄辩家|T正义之怒|S化学使用+10|S基础知识（国教会）+20|S指挥|S禁忌知识（变种人）+20|S学术知识（哲学）+10|S洞察+10|S搜索|S游泳|T狂战士冲锋|T反戈一击|T双人战队|T快手拔枪|T宿敌（罪犯）|T同伴（国教会）|T皮糙肉厚|T神圣光辉|T无所畏惧|T外科专家|S化学使用+20|S指挥+10|S柔术+20|S驾驶（地面载具）|S探询+20|S飞控（飞行器）|S学术知识（哲学）+20|S洞察+20|S搜索+10|S游泳+10|S驯兽|T气势威严|T双巧手|T稳健肌肉|T有口皆碑（国教会）|T纪律严明|T皮糙肉厚|T异种武器训练（择一）|T铁下巴|S指挥+20|S驾驶（地面载具）+10|S飞控（飞行器）+10|S搜索+20|S游泳+20|S驯兽+10|T有口皆碑（工人）|T皮糙肉厚|T才华横溢（择一）|T格斗大师|T断裂打击|T重型武器训练（择一）|T赴汤蹈火|T闪电快攻|T精密打击|T冲刺|T灵活侧步|T准确打击|T双持客（近战）|T徒手大师".split('|'),
  导航者:"S警觉|S密语（导航者家族）|S基础知识（导航贵族）|S基础知识（帝国海军）|S禁忌知识（导航者）|S禁忌知识（亚空间）|S恐吓|S读写能力|S导航（群星）|S导航（亚空间）|S灵能感知|S学术知识（占星学）|S行话（行商浪人）|S行话（导航者）|S生计（占星家）|T近战武器训练（原始）|T抵抗（恐惧）|T皮糙肉厚|T导航者|T手枪武器训练（通用）|S警觉+10|S基础知识（导航贵族）+10|S基础知识（帝国海军）+10|S柔术|S欺诈|S闪避|S禁忌知识（导航者）+10|S禁忌知识（亚空间）+10|S恐吓+10|S导航（群星）+10|S导航（亚空间）+10|S灵能感知+10|S生计（手工艺者）|T骇人语调|T见怪不怪|T冥想|-|T抵抗（灵能能力）|T皮糙肉厚|T亚空间感知|S警觉+20|S基础知识（导航贵族）+20|S基础知识（帝国海军）+20|S禁忌知识（变种人）|S禁忌知识（导航者）+20|S禁忌知识（亚空间）+20|S恐吓+20|S灵能感知+20|S学术知识（占星学）+10|S行话（底层甲板）|S生计（占星家）+10|T黑暗灵魂|T颓废者|T深思熟虑|T强韧体魄|T宿敌（恶魔）|-|T偏执狂|T皮糙肉厚|T近战武器训练（通用）|S指挥|S柔术+10|S欺诈+10|S闪避+10|S估价|S禁忌知识（变种人）+10|S禁忌知识（海盗）|S审讯|S导航（地表）|S导航（亚空间）+20|S学术知识（占星学）+20|S生计（占星家）+20|T浅睡者|-|T同伴（贵族）|T抵抗（寒冷）|T皮糙肉厚|T才华横溢（灵能感知）|T异种武器训练（择一）|T进阶亚空间感知|S指挥+10|S基础知识（科罗诺斯扩张区）|S基础知识（行商浪人）|S柔术+20|S欺诈+20|S闪避+20|S估价+10|S禁忌知识（变种人）+20|S禁忌知识（海盗）+10|S禁忌知识（异形）|S审讯+10|S学术知识（传说）|T气势威严|T傲慢护甲|-|T抵抗（高温）|T皮糙肉厚|T才华横溢（导航（亚空间））|T基础武器训练（通用）|T顽固心智|S指挥+20|S基础知识（帝国）|S基础知识（科罗诺斯扩张区）+10|S基础知识（行商浪人）+10|S估价+20|S禁忌知识（海盗）+20|S禁忌知识（异形）+10|S审讯+20|S飞控（航天器）|S学术知识（传说）+10|S学术知识（神秘学）|S洞察|S巧手诡计|S游泳|T命硬|-|T钢铁神经|T同伴（帝国海军）|T才华横溢（恐吓）|T战斗直觉|S基础知识（帝国）+10|S基础知识（科罗诺斯扩张区）+20|S基础知识（行商浪人）+20|S禁忌知识（异形）+20|S飞控（航天器）+10|S学术知识（传说）+20|S学术知识（神秘学）+10|S洞察+10|S巧手诡计+10|S求生|S游泳+10|T盲斗|T双人战队|T纪律严明|-|T抵抗（中毒）|T皮糙肉厚|T粉碎打击|T无所畏惧|T铁下巴|S基础知识（帝国）+20|S飞控（航天器）+20|S学术知识（神秘学）+20|S洞察+20|S巧手诡计+20|S求生+10|S游泳+20|-|T敏锐感官（视觉）|T神射手|T皮糙肉厚|T剑术大师|T致命射击|T死眼神射|T有口皆碑（贵族）|T胯射|T赴汤蹈火|T多语言使用者|T迅捷攻击|T投掷武器训练（通用）".split('|'),
  管家:"S警觉|S以物易物|S商业|S基础知识（地下世界）|S魅力|S欺诈|S伪装|S闪避|S估价|S禁忌知识（上古科技）|S探询|S读写能力|S表演（择一）|S行话（行商浪人）|S安保|S静默行动|T皮糙肉厚|T难以辨认|T基础武器训练（通用）|T手枪武器训练（通用）|S特技|S以物易物+10|S攀爬|S商业+10|S基础知识（内政部）|S基础知识（科罗诺斯扩张区）|S掩藏|S禁忌知识（异形）|S赌博|S学术知识（上古学）|S学术知识（官僚学）|S学术知识（传说）|S洞察|S行话（内政部）|S跟踪|S巧手诡计|S口语（高哥特语）|S科技使用|S生计（考古学家）|T近战武器训练（原始）|S警觉+10|S以物易物+20|S啰哩叭嗦|S饮酒|S商业+20|S基础知识（机械修会）|S基础知识（帝国）|S柔术|S禁忌知识（海盗）|S审讯|S学术知识（占星学）|S学术知识（纹章学）|S搜索|S行话（底层甲板）|S口语（灵族）|S追踪|S生计（占星家）|T快手拔枪|T皮糙肉厚|T异种武器训练（择一）|S魅力+10|S化学使用|S密语（行商浪人）|S密语（地下世界）|S基础知识（地下世界）+10|S基础知识（战争）|S欺诈+10|S伪装+10|S闪避+10|S禁忌知识（异端）|S驾驶（地面载具）|S逻辑|S学术知识（化学）|S生计（语言学家）|T颓废者|T才华横溢（商业）|T神射手|T撂倒|T知识填鸭|T近战武器训练（通用）|S密语（雇佣兵黑话）|S基础知识（内政部）+10|S指挥|S掩藏+10|S驾驶（掠行器/悬浮器）|S估价+10|S禁忌知识（审判庭）|S学术知识（野兽学）|S学术知识（神秘学）|S行话（军事）|S安保+10|S静默行动+10|S生计（记录官）|T快速反应|T快速装弹|T皮糙肉厚|T才华横溢（以物易物）|T全面回忆|T死眼神射|T砍价好手|S基础知识（法务部）|S掩藏+20|S欺诈+20|S爆破|S禁忌知识（恶魔学）|S飞控（飞行器）|S学术知识（审判）|S安保+20|T鲤鱼打挺|T浅睡者|T见怪不怪|T模仿声音|T双巧手|T杀手打击|T钢铁神经|T才华横溢（择一）|T逻辑植入物|T多语言使用者|T狙击手|T灵活侧步|S特技+10|S啰哩叭嗦+10|S基础知识（科罗诺斯扩张区）+10|S禁忌知识（上古科技）+10|S禁忌知识（异形）+10|S探询+10|S逻辑+10|S洞察+10|S搜索+10|S跟踪+10|S静默行动+20|S巧手诡计+10|S驯兽|T双人战队|T皮糙肉厚|T同伴（择一）|T才华横溢（择一）|T强力射击|T双持客（弹道）|T低语者|S特技+20|S警觉+20|S啰哩叭嗦+20|S基础知识（科罗诺斯扩张区）+20|S伪装+20|S估价+20|S禁忌知识（上古科技）+20|S禁忌知识（异形）+20|S探询+20|S逻辑+20|S学术知识（传说）+10|S洞察+20|S搜索+20|S跟踪+20|T才华横溢（择一）|T双重射击|T喷火武器训练（通用）|T快枪手|T胯射|T能手飞行员".split('|'),
  虚空伍长:"S警觉|S基础知识（帝国海军）|S基础知识（战争）|S闪避|S驾驶（地面载具）|S禁忌知识（异形）|S赌博|S读写能力|S导航（群星）|S飞控（飞行器）|S飞控（航天器）|S学术知识（占星学）|S洞察|S行话（行商浪人）|S生计（虚空水手）|T近战武器训练（原始）|T钢铁神经|T皮糙肉厚|T手枪武器训练（通用）|T近战武器训练（通用）|S指挥|S基础知识（科罗诺斯扩张区）|S基础知识（科技）|S闪避+10|S驾驶（掠行器/悬浮器）|S禁忌知识（海盗）|S恐吓|S飞控（飞行器）+10|S飞控（航天器）+10|S洞察+10|S行话（军事）|S行话（底层甲板）|S科技使用|T命硬|T宿敌（海盗）|T偏执狂|T快手拔枪|T皮糙肉厚|T撂倒|S警觉+10|S魅力|S密语（雇佣兵黑话）|S指挥+10|S基础知识（法务部）|S基础知识（帝国卫队）|S欺诈|S导航（群星）+10|S飞控（飞行器）+20|S飞控（个人）|S飞控（航天器）+20|S口语（高哥特语）|S求生|T气势威严|T稳健肌肉|T双人战队|T强韧体魄|T快速装弹|T皮糙肉厚|T基础武器训练（通用）|S攀爬|S指挥+20|S基础知识（帝国）|S闪避+20|S飞控（个人）+10|S学术知识（审判）|S生计（军械士）|S生计（造船师）|T纪律严明|T见怪不怪|T同伴（帝国海军）|T抵抗（恐惧）|T皮糙肉厚|T才华横溢（择一）|T徒手战士|T能手飞行员|T重型武器训练（择一）|T胯射|T铁下巴|T投掷武器训练（通用）|S警觉+20|S基础知识（帝国海军）+10|S基础知识（战争）+10|S爆破|S驾驶（地面载具）+10|S驾驶（掠行器/悬浮器）+10|S赌博+10|S学术知识（占星学）+10|S学术知识（帝国战术）|S安保|T盲斗|T敏锐感官（嗅觉）|T神射手|T刚毅线圈|T皮糙肉厚|T硬茬|T格斗大师|T粉碎打击|T异种武器训练（择一）|T狂怒突击|S基础知识（帝国海军）+20|S基础知识（科罗诺斯扩张区）+10|S基础知识（战争）+20|S驾驶（地面载具）+20|S驾驶（掠行器/悬浮器）+20|S禁忌知识（海盗）+10|S赌博+20|S恐吓+10|S洞察+20|S口语（灵族）|S生计（虚空水手）+10|S驯兽|T双持客（弹道）|T皮糙肉厚|T反戈一击|T致命射击|T有口皆碑（帝国海军）|T赴汤蹈火|T喷火武器训练（通用）|T虚空战术家|S魅力+10|S基础知识（法务部）+10|S基础知识（帝国）+10|S基础知识（帝国卫队）+10|S欺诈+10|S禁忌知识（海盗）+20|S恐吓+20|S导航（群星）+20|S导航（地表）|S飞控（个人）+20|S学术知识（占星学）+20|S学术知识（帝国战术）+10|S生计（造船师）+10|S生计（虚空水手）+20|T双巧手|T皮糙肉厚|T狂战士冲锋|T无所畏惧|T狂暴|T最后生还者|T迅捷攻击|S魅力+20|S基础知识（法务部）+20|S基础知识（帝国）+20|S基础知识（帝国卫队）+20|S基础知识（科技）+10|S欺诈+20|S禁忌知识（异形）+10|S学术知识（审判）+10|S学术知识（帝国战术）+20|S求生+10|S科技使用+10|S生计（造船师）+20|S驯兽+10|T皮糙肉厚|T战斗狂怒|T剑术大师|T独立瞄准|T闪电快攻|T强力射击|T徒手大师".split('|'),
};
// 角色 JSON 只保存型号。索引限 RT 个人装备，原始名、译名及配发别名共用一组战斗数据。
const arsenal=new Map(),displayNames=new Map();
for(const [names,detail] of [
  ["Archeotech Laspistol|古科技激光手枪","类别 Pistol　射程 90　射速 S/3/-　伤害 1d10+3E　穿甲 2　弹匣 70　装填 Full　特性 Reliable, Accurate"],
  ["Belasco Dueling Pistol|贝拉斯科决斗手枪","类别 Pistol　射程 45　射速 S/-/-　伤害 1d10+5E　穿甲 4　弹匣 1　装填 Full　特性 Accurate"],
  ["Hellpistol, Lucius-Pattern|卢修斯型地狱手枪|地狱手枪","类别 Pistol　射程 35　射速 S/2/-　伤害 1d10+4E　穿甲 7　弹匣 40　装填 2Full"],
  ["Hellgun, Lucius-Pattern|卢修斯型地狱枪|地狱枪","类别 Basic　射程 110　射速 S/3/-　伤害 1d10+4E　穿甲 7　弹匣 30　装填 2Full"],
  ["Las Gauntlets|激光护手","类别 Pistol　射程 50　射速 S/4/-　伤害 1d10+4E　穿甲 1　弹匣 20　装填 Full　特性 Reliable"],
  ["Lascarbine, Locke-Pattern|洛克型激光卡宾枪","类别 Basic　射程 60　射速 S/2/-　伤害 1d10+3E　穿甲 0　弹匣 40　装填 2Full　特性 Reliable"],
  ["Lasgun|激光步枪|激光枪","类别 Basic　射程 100　射速 S/3/-　伤害 1d10+3E　穿甲 0　弹匣 60　装填 Full　特性 Reliable"],
  ["Laspistol|激光手枪|激光手枪","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10+2E　穿甲 0　弹匣 30　装填 Full　特性 Reliable"],
  ["Long Las|激光长枪|长管激光枪","类别 Basic　射程 150　射速 S/-/-　伤害 1d10+3E　穿甲 1　弹匣 40　装填 Full　特性 Reliable, Accurate"],
  ["MP Lascannon|单兵激光炮","类别 Heavy　射程 300　射速 S/-/-　伤害 5d10+10E　穿甲 10　弹匣 5　装填 2Full"],
  ["Assault Lasgun, Merovech-Pattern|梅罗维克型突击激光步枪","类别 Basic　射程 50　射速 S/-/5　伤害 1d10+3E　穿甲 0　弹匣 120　装填 2Full　特性 Reliable"],
  ["\"Dervish\" Laspistol, Mk IV|","类别 Pistol　射程 25　射速 S/4/-　伤害 1d10+3E　穿甲 0　弹匣 20　装填 Full　特性 Reliable"],
  ["Lascutter, Mezoa-Pattern|梅佐亚型激光切割器","类别 Heavy　射程 5　射速 S/-/-　伤害 2d10+3E　穿甲 6　弹匣 10　装填 2Full"],
  ["\"Retribution\" Long-las|","类别 Basic　射程 90　射速 S/-/-　伤害 1d10+3E　穿甲 0　弹匣 10　装填 Full　特性 Accurate"],
  ["Shotlas|","类别 Basic　射程 20　射速 S/3/-　伤害 1d10+4E　穿甲 1　弹匣 40　装填 2Full"],
  ["Stutter-las|","类别 Pistol　射程 35　射速 S/-/5　伤害 1d10+2E　穿甲 0　弹匣 25　装填 Full　特性 Inaccurate"],
  ["Clovis Twist Pistol|","类别 Pistol　射程 20　射速 S/-/-　伤害 1d10+4E　穿甲 0　弹匣 1　装填 Full　特性 Unreliable"],
  ["Persuader Lasgun|","类别 Basic　射程 40　射速 S/3/10　伤害 1d10+2E　穿甲 0　弹匣 30*　装填 Full　特性 Inaccurate"],
  ["Autogun|自动步枪","类别 Basic　射程 90　射速 S/3/10　伤害 1d10+3I　穿甲 0　弹匣 30　装填 Full"],
  ["Autopistol|自动手枪","类别 Pistol　射程 30　射速 S/-/6　伤害 1d10+2I　穿甲 0　弹匣 18　装填 Full"],
  ["Hand Cannon|手铳|手炮","类别 Pistol　射程 35　射速 S/-/-　伤害 1d10+4I　穿甲 2　弹匣 5　装填 2Full"],
  ["Heavy Stubber, Orthlack-Pattern|奥斯拉克型重机枪","类别 Heavy　射程 120　射速 -/-/10　伤害 1d10+5I　穿甲 3　弹匣 200　装填 2Full"],
  ["Heavy Stubber, Ursid-Pattern|乌尔西德型重机枪","类别 Heavy　射程 120　射速 -/-/10　伤害 1d10+5I　穿甲 3　弹匣 40　装填 Full"],
  ["Naval Pistol, Mars-Pattern|火星型海军手枪","类别 Pistol　射程 20　射速 S/3/-　伤害 1d10+4I　穿甲 0　弹匣 6　装填 Full　特性 Tearing"],
  ["Naval Shotcannon|海军霰射炮","类别 Heavy　射程 40　射速 S/3/-　伤害 2d10+4I　穿甲 0　弹匣 24　装填 2Full　特性 Scatter, Unreliable"],
  ["Shotgun (Pump-Action)|泵动式霰弹枪","类别 Basic　射程 30　射速 S/-/-　伤害 1d10+4I　穿甲 0　弹匣 8　装填 2Full　特性 Scatter"],
  ["Shotgun|霰弹枪","类别 Basic　射程 30　射速 S/-/-　伤害 1d10+4I　穿甲 0　弹匣 2　装填 2Full　特性 Scatter"],
  ["Shotgun Pistol|霰弹手枪","类别 Pistol　射程 10　射速 S/-/-　伤害 1d10+4I　穿甲 0　弹匣 1　装填 Full　特性 Scatter, Reliable"],
  ["Stub Automatic|短管连发枪|伐木自动手枪","类别 Pistol　射程 30　射速 S/3/-　伤害 1d10+3I　穿甲 0　弹匣 9　装填 Full"],
  ["Stub Revolver|短管左轮","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10+3I　穿甲 0　弹匣 6　装填 2Full　特性 Reliable"],
  ["Assault Stubber, Echon-Pattern Mk III|","类别 Heavy　射程 100　射速 -/-/6　伤害 1d10+4I　穿甲 3　弹匣 200　装填 2Full　特性 Storm"],
  ["Civilian Firearm|民用枪械","类别 Basic　射程 60　射速 S/2/-　伤害 1d10+3I　穿甲 0　弹匣 6　装填 Full"],
  ["Disposable Handgun|一次性手枪","类别 Pistol　射程 30　射速 S/2/-　伤害 1d10+2I　穿甲 0　弹匣 8　装填 2Full　特性 Inaccurate, Unreliable"],
  ["Ripper Pistol|撕裂手枪","类别 Pistol　射程 30　射速 S/2/-　伤害 1d10+3I　穿甲 7　弹匣 8　装填 Full　特性 Tearing, Toxic"],
  ["\"Absolution\" Sniper Rifle|","类别 Basic　射程 220　射速 S/-/-　伤害 1d10+4I　穿甲 0　弹匣 6　装填 Full　特性 Accurate"],
  ["Void Speargun|虚空矛枪","类别 Basic　射程 10　射速 S/-/-　伤害 1d10+2R　穿甲 2　弹匣 1　装填 Full"],
  ["Auto-Carbine, Zayth-Pattern|扎伊斯型自动卡宾枪","类别 Basic　射程 35　射速 -/-/5　伤害 1d10+3I　穿甲 0　弹匣 20　装填 Full　特性 Inaccurate"],
  ["Auto-Stubber, Wrath-Pattern|","类别 Basic　射程 60　射速 S/3/-　伤害 1d10+4I　穿甲 0　弹匣 20　装填 2Full　特性 Inaccurate, Tearing, Unreliable"],
  ["Boarding Gun, Lathe-Pattern|拉斯型跳帮枪","类别 Basic　射程 30　射速 S/3/-　伤害 1d10+5I　穿甲 1　弹匣 3　装填 2Full　特性 Scatter, Reliable, Inaccurate"],
  ["Harpoon Gun|鱼叉枪","类别 Basic　射程 60　射速 S/-/-　伤害 1d10+4R　穿甲 2　弹匣 1　装填 Full　特性 Snare, Tearing"],
  ["Razorhail Gun|","类别 Basic　射程 35　射速 S/-/-　伤害 1d10+2R　穿甲 1　弹匣 1　装填 Full　特性 Scatter, Tearing"],
  ["Persecutor Combat Shotgun|","类别 Basic　射程 35　射速 S/3/-　伤害 1d10+4I　穿甲 0　弹匣 20　装填 Full　特性 Scatter, Reliable"],
  ["Corrupted Hand Cannon|腐化手炮","类别 Pistol　射程 35　射速 S/-/-　伤害 1d10+6I　穿甲 2　弹匣 5　装填 2Full　特性 Toxic"],
  ["Volcano Autopistol|","类别 Pistol　射程 30　射速 S/2/6　伤害 1d10+2I　穿甲 0　弹匣 18　装填 Full　特性 Reliable"],
  ["Lucius Shotgun|卢修斯型霰弹枪","类别 Basic　射程 30　射速 S/3/-　伤害 1d10+5I　穿甲 0　弹匣 8　装填 2Full　特性 Scatter, Unreliable"],
  ["Grox-Gun|","类别 Basic　射程 110　射速 S/-/-　伤害 1d10+4I　穿甲 4　弹匣 5　装填 2Full　特性 Unreliable"],
  ["Autocannon|自动炮","类别 Heavy　射程 300　射速 S/3/-　伤害 3d10+8I　穿甲 6　弹匣 20　装填 2Full　特性 Reliable"],
  ["Boltgun, Locke-Pattern|洛克型爆矢枪|爆弹枪|爆矢枪","类别 Basic　射程 90　射速 S/2/4　伤害 1d10+5X　穿甲 4　弹匣 24　装填 Full　特性 Tearing"],
  ["Bolt Pistol, Ceres-Pattern|谷神星型爆矢手枪|爆弹手枪|爆矢手枪","类别 Pistol　射程 30　射速 S/2/-　伤害 1d10+5X　穿甲 4　弹匣 8　装填 Full　特性 Tearing"],
  ["Storm Bolter, Mars-Pattern|火星型风暴爆矢枪","类别 Basic　射程 90　射速 S/2/4　伤害 1d10+5X　穿甲 4　弹匣 60　装填 Full　特性 Tearing, Storm"],
  ["Heavy Bolter, Solar-Pattern|太阳型重型爆矢枪|重爆弹枪|重型爆矢枪","类别 Heavy　射程 120　射速 -/-/10　伤害 2d10+2X　穿甲 5　弹匣 60　装填 Full　特性 Tearing"],
  ["Concealed Bolter-Cane|隐藏式爆矢手杖","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10+5X　穿甲 4　弹匣 1　装填 2Full　特性 Tearing"],
  ["\"Solo\" Mk II Boltgun, Perinetus-Pattern|","类别 Basic　射程 100　射速 S/-/-　伤害 1d10+5X　穿甲 4　弹匣 8　装填 Full　特性 Tearing, Accurate, Reliable"],
  ["Bolt Carbine, Ceres-Pattern|谷神星型爆矢卡宾枪","类别 Basic　射程 90　射速 S/2/-　伤害 1d10+5X　穿甲 4　弹匣 12　装填 2Full　特性 Tearing, Reliable"],
  ["Boltgun, Footfall-Pattern|落脚港型爆矢枪","类别 Basic　射程 80　射速 S/3/-　伤害 1d10+4X　穿甲 2　弹匣 18　装填 Full　特性 Tearing, Unreliable"],
  ["Bolt Pistol, Footfall-Pattern|落脚港型爆矢手枪","类别 Pistol　射程 25　射速 S/2/-　伤害 1d10+4X　穿甲 2　弹匣 6　装填 Full　特性 Tearing, Unreliable"],
  ["Relic-Boltgun|圣物爆矢枪","类别 Basic　射程 120　射速 S/3/-　伤害 1d10+9X　穿甲 4　弹匣 30　装填 Full　特性 Tearing, Reliable"],
  ["Condemnor (Bolt)|定罪者（爆矢）","类别 Basic　射程 90　射速 S/2/4　伤害 1d10+5X　穿甲 4　弹匣 24　装填 2Full　特性 Tearing, Sanctified"],
  ["Condemnor (Crossbow)|定罪者（弩）","类别 Basic　射程 45　射速 S/-/-　伤害 1d10+3R　穿甲 2　弹匣 1　装填 2Full　特性 Accurate, Sanctified"],
  ["Scourge Boltgun|","类别 Basic　射程 90　射速 S/2/4　伤害 1d10+5X　穿甲 4　弹匣 24　装填 Full　特性 Tearing, Reliable"],
  ["Sacristan Bolt Pistol|","类别 Pistol　射程 30　射速 S/2/-　伤害 1d10+6　穿甲 4　弹匣 6　装填 Full　特性 Tearing, Reliable"],
  ["Inferno Pistol, Mars-Pattern|火星型炽热手枪|炼狱手枪","类别 Pistol　射程 10　射速 S/-/-　伤害 2d10+8E　穿甲 13　弹匣 3　装填 Full"],
  ["Meltagun, Mars-Pattern|火星型热熔枪","类别 Basic　射程 20　射速 S/-/-　伤害 2d10+8E　穿甲 13　弹匣 5　装填 2Full"],
  ["Meltagun, Mezoa-Pattern|梅佐亚型热熔枪","类别 Basic　射程 20　射速 S/-/-　伤害 2d10+8E　穿甲 13　弹匣 10　装填 3Full"],
  ["Thermal Lance, Mars-Pattern|火星型热能长矛","类别 Heavy　射程 10　射速 S/-/-　伤害 2d10+10E　穿甲 12　弹匣 2　装填 2Full　特性 Accurate"],
  ["Multi-Melta, Mars-Pattern|火星型多管热熔枪","类别 Heavy　射程 60　射速 S/-/-　伤害 4d10+5E　穿甲 13　弹匣 10　装填 2Full　特性 Blast (1)"],
  ["\"Beamer\" Meltagun, Zepherus Mk I|","类别 Basic　射程 40　射速 S/-/-　伤害 2d10+6E　穿甲 12　弹匣 6　装填 2Full"],
  ["Melta Cutter|热熔切割器","类别 Basic　射程 5　射速 S/-/-　伤害 3d10+8E　穿甲 13　弹匣 5　装填 2Full　特性 Inaccurate, Scatter"],
  ["Mining Melta (Broad)|采矿热熔枪（广域）","类别 Heavy　射程 10　射速 S/-/-　伤害 2d10+4E　穿甲 11　弹匣 6　装填 3Full　特性 Scatter"],
  ["Mining Melta (Focused)|采矿热熔枪（聚焦）","类别 Heavy　射程 5　射速 S/-/-　伤害 3d10+8E　穿甲 13　弹匣 6　装填 3Full　特性 Overheats"],
  ["Plasma Pistol, Ryza-Pattern|瑞扎型等离子手枪|等离子手枪","类别 Pistol　射程 30　射速 S/2/-　伤害 1d10+6E　穿甲 6　弹匣 10　装填 3Full　特性 Overheats, Maximal*"],
  ["Plasma Gun, Mezoa-Pattern|梅佐亚型等离子枪","类别 Basic　射程 90　射速 S/2/-　伤害 1d10+7E　穿甲 6　弹匣 40　装填 5Full　特性 Overheats, Maximal*"],
  ["Plasma Cannon, Ryza-Pattern|瑞扎型等离子炮","类别 Heavy　射程 120　射速 S/-/-　伤害 2d10+10E　穿甲 8　弹匣 16　装填 5Full　特性 Overheats, Maximal*, Blast (1), Unreliable"],
  ["Plasma Gun, Clovis Mk IV|","类别 Basic　射程 60　射速 S/3/5　伤害 1d10+5E　穿甲 6　弹匣 40　装填 5Full　特性 Overheats, Maximal*"],
  ["\"Wrath\" Plasma Pistol, Ryza-Pattern|","类别 Pistol　射程 40　射速 S/-/-　伤害 1d10+8E　穿甲 6　弹匣 8　装填 3Full　特性 Overheats, Maximal*, Accurate"],
  ["M31 Plasma Cannon|M31等离子炮","类别 Heavy　射程 150　射速 S/-/-　伤害 2d10+10E　穿甲 8　弹匣 20　装填 5Full　特性 Overheats, Maximal*, Blast (1)"],
  ["Asandre Plasma Gun|","类别 Basic　射程 90　射速 S/2/-　伤害 1d10+7E　穿甲 6　弹匣 40　装填 5Full　特性 Overheats, Maximal*, Unstable"],
  ["Hand Flamer, Mezoa-Pattern|梅佐亚型火焰手枪","类别 Pistol　射程 10　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 2　装填 2Full　特性 Flame"],
  ["Flamer, Mezoa-Pattern|梅佐亚型火焰喷射器|火焰喷射器","类别 Basic　射程 20　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 6　装填 2Full　特性 Flame"],
  ["Heavy Flamer, Locke-Pattern|洛克型重型火焰喷射器","类别 Heavy　射程 30　射速 S/-/-　伤害 2d10+4E　穿甲 4　弹匣 10　装填 2Full　特性 Flame"],
  ["\"Salamander\" Assault Flamer, Mk VII|","类别 Basic　射程 10　射速 S/-/-　伤害 1d10+4E　穿甲 1　弹匣 12　装填 3Full　特性 Flame"],
  ["\"Flameburst\" Flamer|","类别 Basic　射程 40　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 6　装填 2Full　特性 Flame, Recharge"],
  ["\"Baleflame\" Incinerator|","类别 Basic　射程 30　射速 S/-/-　伤害 2d10+8E　穿甲 6　弹匣 4　装填 3Full　特性 Flame, Recharge"],
  ["Incinerator|焚化炉","类别 Basic　射程 20　射速 S/-/-　伤害 1d10+8E　穿甲 4　弹匣 6　装填 2Full　特性 Flame, Cleansing Fire, Sanctified"],
  ["Footfall Hand Flamer|落脚港型火焰手枪","类别 Pistol　射程 10　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 2　装填 2Full　特性 Flame, Toxic"],
  ["Bolas|绳球套索","类别 Thrown　射程 10　射速 S/-/-　穿甲 0　弹匣 1　特性 Primitive, Inaccurate, Snare"],
  ["Bow|弓","类别 Basic　射程 30　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 1　装填 Half　特性 Primitive, Reliable"],
  ["Crossbow|十字弩","类别 Basic　射程 30　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 1　装填 2Full　特性 Primitive"],
  ["Hand Bow|手弩","类别 Pistol　射程 15　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 1　装填 Full　特性 Primitive"],
  ["Flintlock Pistol|燧发手枪","类别 Pistol　射程 15　射速 S/-/-　伤害 1d10+2I　穿甲 0　弹匣 1　装填 3Full　特性 Primitive, Inaccurate, Unreliable"],
  ["Musket|滑膛枪","类别 Basic　射程 30　射速 S/-/-　伤害 1d10+2I　穿甲 0　弹匣 1　装填 5Full　特性 Primitive, Inaccurate, Unreliable"],
  ["Sling|投石索","类别 Basic　射程 15　射速 S/-/-　伤害 1d10-2I　穿甲 0　弹匣 1　装填 Full　特性 Primitive"],
  ["Blunderbuss|喇叭枪","类别 Basic　射程 30　射速 S/-/-　伤害 1d10+2I　穿甲 0　弹匣 1　装填 2Full　特性 Primitive, Inaccurate, Unreliable"],
  ["Hunting Quoit|狩猎飞环","类别 Thrown　射程 10　伤害 1d10R　穿甲 0　特性 Primitive"],
  ["Javelin|标枪","类别 Thrown　射程 10　伤害 1d10R　穿甲 0　特性 Primitive"],
  ["Blowgun|吹箭筒","类别 Basic　射程 20　射速 S/-/-　伤害 1d5R　穿甲 0　弹匣 1　装填 Half　特性 Primitive, Accurate, Toxic"],
  ["Falarica|","类别 Thrown　射程 10　射速 S/-/-　伤害 1d10+1R　穿甲 1　弹匣 1　特性 Primitive, Tearing"],
  ["Spear-thrower|投矛器","类别 Thrown　射程 20　射速 S/-/-　伤害 1d10R　穿甲 2　弹匣 1　装填 Full　特性 Primitive"],
  ["Grenade Launcher, Mezoa-Pattern|梅佐亚型榴弹发射器","类别 Basic　射程 80　射速 S/-/-　伤害 *　穿甲 *　弹匣 1　装填 Half　特性 *"],
  ["Grenade Launcher, Voss-Pattern|沃斯型榴弹发射器","类别 Basic　射程 60　射速 S/-/-　伤害 *　穿甲 *　弹匣 6　装填 Full　特性 *, Inaccurate"],
  ["Missile Launcher, Locke-Pattern|洛克型导弹发射器","类别 Heavy　射程 250　射速 S/-/-　伤害 *　穿甲 *　弹匣 1　装填 Full　特性 *"],
  ["Missile Launcher, Retobi-Pattern|雷托比型导弹发射器","类别 Heavy　射程 200　射速 S/-/-　伤害 *　穿甲 *　弹匣 5　装填 2Full　特性 *"],
  ["Auto Launcher|自动发射器","类别 Heavy　射程 15　射速 S/-/-　伤害 *　穿甲 *　弹匣 3　装填 3Full"],
  ["Bola Launcher|套索发射器","类别 Basic　射程 20　射速 S/-/-　伤害 1d10I　穿甲 0　弹匣 6　装填 Full　特性 Primitive, Snare"],
  ["Disposable Launcher|一次性发射器","类别 Heavy　射程 200　射速 S/-/-　伤害 3d10+3X　穿甲 4　弹匣 1"],
  ["Hunter-Killer Missile|猎杀者导弹","类别 Heavy　射程 350　射速 S/-/-　伤害 3d10+6X　穿甲 6　弹匣 1"],
  ["Mole Mortar|鼹鼠迫击炮","类别 Heavy　射程 50-200　射速 S/-/-　伤害 2d10+2X　穿甲 2　弹匣 1　装填 Full　特性 Blast (4), Inaccurate, Shocking"],
  ["Mortar, Voss-Pattern|沃斯型迫击炮","类别 Heavy　射程 50-300　射速 S/-/-　伤害 *　穿甲 *　弹匣 1　装填 Full　特性 *, Inaccurate"],
  ["Mortar, Locke-Pattern|洛克型迫击炮","类别 Heavy　射程 50-300　射速 S/-/-　伤害 *　穿甲 *　弹匣 6　装填 2Full　特性 *, Inaccurate"],
  ["Sollex Electo-pult|","类别 Heavy　射程 500　射速 S/-/-　伤害 3d10+10X　穿甲 10　弹匣 1　装填 3Full　特性 Accurate, Blast (1), Overheats"],
  ["Anti-Plant Grenade|除草手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 3d10E*　穿甲 0　特性 Blast (3)"],
  ["Blind Grenade|烟幕手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0　特性 Smoke"],
  ["Frag Grenade|破片手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10X　穿甲 0　特性 Blast (4)"],
  ["Egerian Geode Grenade|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10+3R　穿甲 4　特性 Blast (3)"],
  ["Hallucinogen Grenade|致幻手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　穿甲 0"],
  ["Krak Grenade|穿甲手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10+4X　穿甲 6"],
  ["Photon Flash Grenade|闪光手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　穿甲 0"],
  ["Plasma Grenade|等离子手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 1d10+6　穿甲 6　特性 Blast (1)"],
  ["Smoke Grenade|烟雾手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　穿甲 0　特性 Smoke"],
  ["Stun Grenade|震撼弹","类别 Thrown　射程 SBx3　射速 S/-/-　穿甲 0　特性 Blast (3)"],
  ["Virus Grenade|病毒手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 3d10I　穿甲 0　特性 Toxic*"],
  ["Xeno Filament Grenade|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 4d10+4R　穿甲 6　特性 Blast (1), Tearing"],
  ["Melta Bomb|热熔炸弹","类别 Placed　伤害 6d10E　穿甲 12　特性 Blast (2)"],
  ["Bloodfire|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0"],
  ["Choke Grenade|窒息手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0"],
  ["Haywire Grenade|干扰手雷","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0　特性 Blast (2)"],
  ["Howler|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0"],
  ["Inferno|地狱火","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 1d10+3E　穿甲 6　特性 Blast (2), Flame"],
  ["Kinetic|动能","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0　特性 Blast (2)"],
  ["Minefield Rounds|布雷弹","类别 Lau/Mor　伤害 2d10X　穿甲 1　特性 Blast (1)"],
  ["Starflare Rounds|星焰弹","类别 Lau/Mor　伤害 *　穿甲 0"],
  ["Scatter Rounds|散射弹","类别 Lau/Mor　伤害 2d10X　穿甲 0　特性 Blast (4)"],
  ["Blind Rounds|遮蔽弹","类别 Lau/Mor　伤害 *　穿甲 0　特性 Smoke"],
  ["Smoke Rounds|烟雾弹","类别 Lau/Mor　穿甲 0　特性 Smoke"],
  ["Anti-Plant Rounds|除草弹","类别 Lau/Mor　伤害 3d10E　穿甲 0　特性 Blast (3)"],
  ["Frag Rounds|破片弹","类别 Lau/Mor　伤害 2d10X　穿甲 3　特性 Blast (5)"],
  ["Stunner|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0"],
  ["Tanglefoot|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0　特性 Blast (2), Snare"],
  ["Toxin|毒素","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0"],
  ["Aetherflare Grenade, Stryxis|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 1d10+6E　穿甲 0　特性 Blast (4)"],
  ["Micro Frag Grenade|微型破片手榴弹","类别 Thrown　射程 SBx3　射速 S/4/-　伤害 2d10X　穿甲 0　弹匣 12　特性 Blast (2)"],
  ["Micro Krak Grenade|微型穿甲手榴弹","类别 Thrown　射程 SBx3　射速 S/4/-　伤害 2d10+2X　穿甲 5　弹匣 12"],
  ["Rad Grenade|辐射手雷","类别 Lau/Thr　射程 SBx3　射速 S/-/-　伤害 1d10E　穿甲 0　特性 Blast (10)"],
  ["Scare Grenade|恐惧手榴弹","类别 Lau/Thr　射程 SBx3　射速 S/-/-"],
  ["Web Grenade|蛛网手榴弹","类别 Lau/Thr　射程 SBx3　射速 S/-/-　特性 Blast (4), Snare"],
  ["Eldar Melta Bomb|灵族热熔炸弹","类别 Plac/Thr　射程 SBx2　射速 S/-/-　伤害 5d10E　穿甲 10　特性 Blast (2)"],
  ["Eldar Plasma Grenade|灵族等离子手榴弹|灵族等离子手雷","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 1d10+6E　穿甲 4　特性 Blast (4), Shocking"],
  ["Psyk-Out Grenade|灵能抑制手雷","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10E　特性 Blast (5), Warp Weapon"],
  ["Vortex Grenade|漩涡手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　穿甲 0　特性 Blast (3)"],
  ["Crux Beam Gun|","类别 Basic　射程 80　射速 S/3/-　伤害 2d10+5E　穿甲 6　弹匣 25　装填 4Full　特性 Scatter"],
  ["Dartcaster|飞镖发射器","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 1　装填 Full　特性 Toxic"],
  ["Digi-Laser|指环激光枪","类别 Pistol　射程 3　射速 S/-/-　伤害 1d10+3E　穿甲 7　弹匣 1　装填 Full　特性 Reliable"],
  ["Digi-Melta|指环热熔枪","类别 Pistol　射程 3　射速 S/-/-　伤害 2d10+4E　穿甲 12　弹匣 1　装填 Full"],
  ["Digi-Needler|指环针枪","类别 Pistol　射程 3　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 1　装填 Full　特性 Toxic"],
  ["Digi-Flamer|指环火焰喷射器","类别 Pistol　射程 3　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 1　装填 Full　特性 Flame"],
  ["Graviton Gun|重力枪","类别 Basic　射程 30　射速 S/-/-　伤害 *　弹匣 3　装填 2Full　特性 Blast (5)"],
  ["Kroot Rifle|克鲁特步枪","类别 Basic　射程 110　射速 S/2/-　伤害 1d10+5E　穿甲 1　弹匣 6　装填 2Full"],
  ["Kroot Rifle (Melee)|克鲁特步枪（近战）","类别 Melee　伤害 1d10R　穿甲 0　特性 Balanced"],
  ["Needle Pistol|毒针手枪","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 6　装填 Full　特性 Accurate, Toxic"],
  ["Needle Rifle|毒针步枪","类别 Basic　射程 180　射速 S/-/-　伤害 1d10R　穿甲 0　弹匣 6　装填 2Full　特性 Accurate, Toxic"],
  ["Ork Shoota|兽人突突枪|兽人突突枪","类别 Basic　射程 30　射速 S/3/10　伤害 1d10+4I　穿甲 0　弹匣 30　装填 Full　特性 Inaccurate, Unreliable"],
  ["Ork Slugga|兽人手枪|兽人手枪","类别 Pistol　射程 60　射速 S/3/-　伤害 1d10+4I　穿甲 0　弹匣 18　装填 Full　特性 Inaccurate, Unreliable"],
  ["Shuriken Catapult|灵族星镖投射器（手里剑投射器）","类别 Basic　射程 60　射速 S/3/10　伤害 1d10+4R　穿甲 6　弹匣 100　装填 2Full　特性 Reliable"],
  ["Shuriken Pistol|灵族星镖手枪（手里剑手枪）","类别 Pistol　射程 30　射速 S/3/5　伤害 1d10+4R　穿甲 4　弹匣 40　装填 2Full　特性 Reliable"],
  ["Meritech Scatter-Cannon|","类别 Pistol　射程 15　射速 S/-/-　伤害 2d10+4X　穿甲 4　弹匣 6　装填 3Full　特性 Blast (1)"],
  ["Razorweb Launcher|","类别 Basic　射程 10　射速 S/-/-　伤害 2d10+4R　穿甲 5　弹匣 1　装填 Full　特性 Blast (1), Inaccurate, Tearing"],
  ["Rocketfire Gun|","类别 Basic　射程 80　射速 S/-/-　伤害 1d10+5I　穿甲 4　弹匣 6　装填 Full　特性 Tearing"],
  ["\"Screamer\" Sonic Rifle, Demerite-Pattern|","类别 Basic　射程 30　射速 S/2/-　伤害 1d10+3X　穿甲 2　弹匣 8　装填 Full　特性 Shocking, Tearing"],
  ["Web Pistol|捕网手枪","类别 Pistol　射程 30　射速 S/-/-　穿甲 0　弹匣 1　装填 Full　特性 Snare"],
  ["Web Gun|蛛网枪","类别 Basic　射程 50　射速 S/-/-　穿甲 0　弹匣 1　装填 Full　特性 Blast (2), Snare"],
  ["Heavy Webber|重型蛛网枪","类别 Heavy　射程 70　射速 S/-/-　穿甲 0　弹匣 3　装填 Full　特性 Blast (5), Snare"],
  ["Assault Gauntlet|突击护手","类别 Pistol　射程 20　射速 S/-/8　伤害 1d10+4I　穿甲 2　弹匣 24　装填 4Full"],
  ["Entropic Accelerator|","类别 Basic　射程 40　射速 S/-/-　伤害 3d10+4E　穿甲 3　弹匣 1　特性 Recharge, Toxic"],
  ["Lightning Cannon|闪电炮","类别 Basic　射程 60　射速 S/-/-　伤害 2d5+4E　穿甲 4　弹匣 2　装填 Full　特性 Overheats, Shocking"],
  ["Quill Blaster|","类别 Basic　射程 50　射速 S/-/6　伤害 1d10R　穿甲 2　弹匣 50　装填 2Full　特性 Overheats, Tearing"],
  ["Argonite Whistler|","类别 Pistol　射程 40　射速 S/-/-　伤害 3d10E　穿甲 6　弹匣 8　装填 2Full　特性 Recharge"],
  ["Dragon's Breath Flamer|","类别 Basic　射程 30　射速 S/-/-　伤害 2d10+2E　穿甲 3　弹匣 20　装填 Full　特性 Flame"],
  ["Eldar Blaster|灵族爆破枪","类别 Basic　射程 30　射速 S/-/-　伤害 2d10+5E　穿甲 8　弹匣 24　装填 Full"],
  ["Eldar Deathspinner|灵族死亡织网枪","类别 Basic　射程 40　射速 S/-/-　伤害 4d10+5R　穿甲 2　弹匣 30　装填 2Full　特性 Blast (2), Reliable, Tearing"],
  ["Eldar Lasblaster|灵族激光爆破枪","类别 Basic　射程 120　射速 S/3/6　伤害 1d10+4E　穿甲 4　弹匣 90　装填 Full　特性 Reliable"],
  ["Eldar Sunrifle|灵族太阳步枪","类别 Basic　射程 90　射速 S/4/8　伤害 1d10+6E　穿甲 4　弹匣 60　装填 Full　特性 Reliable, Storm"],
  ["Pulse Pistol|脉冲手枪","类别 Pistol　射程 40　射速 S/2/-　伤害 2d10+2E　穿甲 4　弹匣 16　装填 Half　特性 Gyro-Stabilised"],
  ["Pulse Rifle|脉冲步枪","类别 Basic　射程 150　射速 S/2/4　伤害 2d10+3E　穿甲 4　弹匣 36　装填 Half　特性 Gyro-Stabilised"],
  ["Pulse Carbine|脉冲卡宾枪","类别 Basic　射程 60　射速 S/-/3　伤害 2d10+2E　穿甲 4　弹匣 24　装填 Full　特性 Gyro-Stabilised"],
  ["Larn Cutters|","类别 Basic　射程 20　射速 S/-/-　伤害 4d10+6E　穿甲 8　弹匣 4　装填 3Full　特性 Tearing"],
  ["Splinter Pistol|裂片手枪|碎晶手枪","类别 Pistol　射程 50　射速 S/3/-　伤害 1d10+2R　穿甲 3　弹匣 120　装填 2Full　特性 Toxic"],
  ["Splinter Rifle|裂片步枪|碎晶步枪","类别 Basic　射程 80　射速 S/3/5　伤害 1d10+2R　穿甲 3　弹匣 200　装填 2Full　特性 Toxic"],
  ["Xenos Flechette Blaster|","类别 Basic　射程 20　射速 S/-/-　伤害 3d10R　穿甲 2　弹匣 40　装填 2Full　特性 Tearing, Blast (2)"],
  ["Big Shoota|大突突枪","类别 Basic　射程 80　射速 S/3/10　伤害 1d10+6I　穿甲 1　弹匣 40　装填 Full　特性 Inaccurate, Unreliable"],
  ["Burna|喷火枪","类别 Basic　射程 15　射速 S/-/-　伤害 1d10+5E　穿甲 3　弹匣 8　装填 2Full　特性 Flame, Inaccurate, Unreliable"],
  ["Reconfigured*|","类别 Melee　伤害 1d10+5E　穿甲 4　特性 Power Field, Unwieldy"],
  ["Deffgun|死亡枪","类别 Heavy　射程 90　射速 S/4/8　伤害 1d10+10I　穿甲 2　弹匣 50　装填 2Full　特性 Inaccurate, Storm, Unreliable, Unwieldy"],
  ["Rokkit Launcher|火箭发射器","类别 Basic　射程 120　射速 S/-/-　伤害 3d10+5X　穿甲 6　弹匣 1　装填 Half　特性 Inaccurate, Unreliable"],
  ["Bomb Squig|炸弹史古格","类别 Thrown　射程 3d10　射速 S/-/-　伤害 4d10+5X　穿甲 0　特性 Accurate, Blast (1d5)"],
  ["Sploding Squig|","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10R　穿甲 0　特性 Blast (2)"],
  ["Stikkbomb|棍式手榴弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 2d10+5X　穿甲 2　特性 Blast (1)"],
  ["Stinkbomb|臭气弹","类别 Thrown　射程 SBx3　射速 S/-/-　伤害 *　穿甲 0　特性 Smoke"],
  ["Hunting Rifle|来复猎枪","类别 Basic　射程 150　射速 S/-/-　伤害 1d10+5E　穿甲 3　弹匣 8　装填 Full　特性 Accurate"],
  ["Krootbow|克鲁特弓","类别 Basic　射程 40　射速 S/4/8　伤害 1d10+3R　穿甲 3　弹匣 20　装填 2Full　特性 Tearing, Toxic"],
  ["Firepike, Eldar|灵族火焰长枪","类别 Basic　射程 60　射速 S/-/-　伤害 2d10+10E　穿甲 13　弹匣 20　装填 4Full　特性 Reliable"],
  ["Foul Sceptre|","类别 Basic　射程 70　射速 S/-/-　伤害 2d10+5E　穿甲 10　特性 Recharge, Shocking, Toxic"],
  ["Fusion Gun, Eldar|灵族聚变枪","类别 Basic　射程 20　射速 S/-/-　伤害 2d10+6E　穿甲 13　弹匣 10　装填 2Full　特性 Reliable"],
  ["Hawk's Talon, Eldar|灵族鹰爪","类别 Basic　射程 100　射速 S/3/10　伤害 2d10+2E　穿甲 4　弹匣 60　装填 Full　特性 Reliable"],
  ["Hawk's Talon, Eldar (Melee)|灵族鹰爪（近战）","类别 Melee　伤害 1d10+3E　穿甲 7　特性 Power Field, Unbalanced"],
  ["Kustom Blasta, Ork|兽人特制爆破枪","类别 Basic　射程 90　射速 S/-/-　伤害 2d10+8E　穿甲 8　弹匣 7　装填 4Full　特性 Inaccurate, Overheats, Unreliable, Unstable"],
  ["Lightburner, Stryxis|","类别 Basic　射程 80　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 6　装填 Full　特性 Overheats"],
  ["Ripper Ray, Slaugth|","类别 Pistol　射程 20　射速 S/-/-　伤害 1d10+6X　穿甲 4　弹匣 15　装填 Full　特性 Reliable, Tearing"],
  ["Shardcaster, Egarian|","类别 Basic　射程 40　射速 S/3/-　伤害 1d10+4R　穿甲 4　弹匣 60　装填 6Full　特性 Scatter, Tearing"],
  ["Shredder, Dark Eldar|黑暗灵族撕碎枪","类别 Basic　射程 60　射速 S/-/-　伤害 3d10+5R　穿甲 2　弹匣 12　装填 2Full　特性 Blast (4), Reliable, Tearing"],
  ["Shuriken Cannon, Eldar|灵族星镖炮","类别 Heavy　射程 110　射速 -/-/6　伤害 2d10+6R　穿甲 3　弹匣 200　装填 3Full　特性 Reliable"],
  ["Spinneret Rifle, Eldar|","类别 Basic　射程 60　射速 S/-/-　伤害 1d10+1R　穿甲 10　弹匣 1　装填 Half　特性 Accurate, Tearing"],
  ["Splinter Cannon, Dark Eldar|黑暗灵族毒晶炮","类别 Heavy　射程 110　射速 -/-/10　伤害 1d10+5R　穿甲 4　弹匣 300　装填 3Full　特性 Toxic"],
  ["Terrorfex, Dark Eldar|","类别 Basic　射程 40　射速 S/-/-　弹匣 1　装填 Full"],
  ["Shard Carbine|碎晶卡宾枪","类别 Basic　射程 60　射速 S/3/10　伤害 1d10+2R　穿甲 3　弹匣 80　装填 2Full　特性 Toxic"],
  ["Reaper Launcher|收割者发射器","类别 Heavy　射程 275　射速 -/-/6　伤害 2d10+2X　穿甲 7　弹匣 60　装填 2Full　特性 Accurate, Reliable"],
  ["Fusion Gun|聚变枪","类别 Basic　射程 20　射速 S/-/-　伤害 2d10+9E　穿甲 13　弹匣 6　装填 Full　特性 Reliable"],
  ["Prism Rifle|棱镜步枪","类别 Basic　射程 30　射速 S/-/-　伤害 2d10+4E　穿甲 12　弹匣 60　装填 Full　特性 Reliable"],
  ["Mandiblasters|","类别 ?　射程 3　射速 S/-/-　伤害 1d10+3E　穿甲 2　弹匣 20　装填 Full　特性 Reliable"],
  ["Lasblaster|激光爆破枪","类别 Basic　射程 100　射速 S/2/4　伤害 1d10+3E　穿甲 4　弹匣 60　装填 Full　特性 Reliable"],
  ["Swooping Hawk Grenade Pack|俯冲鹰手榴弹包","类别 ?　射程 *　射速 S/-/-　伤害 1d10+5X　穿甲 4　弹匣 10　装填 2Full　特性 Blast (3), Reliable"],
  ["Death Spinner|死亡织网枪","类别 Basic　射程 30　射速 S/3/-　伤害 2d10+8R　穿甲 0　弹匣 20　装填 Full　特性 Blast (1), Reliable"],
  ["Wraithcannon|幽魂炮","类别 Basic　射程 50　射速 S/-/-　伤害 *　穿甲 *　装填 *"],
  ["Eldar Flamer|灵族火焰喷射器","类别 Basic　射程 25　射速 S/-/-　伤害 1d10+4E　穿甲 ?　弹匣 10　装填 2Full"],
  ["Bright Lance|光矛","类别 Heavy　射程 120　射速 S/-/-　伤害 4d10+10E　穿甲 13　弹匣 35　装填 2Full"],
  ["Eldar Missile Launcher|灵族导弹发射器","类别 Heavy　射程 280　射速 S/-/-　伤害 1d10+6E　穿甲 6　弹匣 5　装填 2Full　特性 Blast (3)"],
  ["Scatter Laser|散射激光炮","类别 Heavy　射程 100　射速 -/-/12　伤害 1d10+7E　穿甲 2　弹匣 120　装填 2Full"],
  ["Shuriken Cannon|星镖炮","类别 Heavy　射程 120　射速 S/-/10　伤害 1d10+7R　穿甲 6　弹匣 60　装填 2Full"],
  ["Star Cannon|星辰炮","类别 Heavy　射程 120　射速 S/3/-　伤害 1d10+6E　穿甲 12　装填 2Full"],
  ["Avenger Shuriken Catapult|复仇者手里剑投射器","类别 Basic　射程 80　射速 S/3/10　伤害 1d10+4R　穿甲 4　弹匣 30　装填 Full　特性 Reliable, Tearing"],
  ["The Wailing Doom|","类别 ?　射程 20　射速 S/-/-　伤害 5d10+8R　穿甲 13"],
  ["Grot Blasta|","类别 Basic　射程 30　射速 S/-/-　伤害 1d10+3I　穿甲 0　弹匣 5　装填 2Full　特性 Inaccurate, Unreliable"],
  ["Rokkit Launcha|火箭发射器","类别 Basic　射程 120　射速 S/-/-　伤害 3d10+5X　穿甲 6　弹匣 1　装填 Half　特性 Inaccurate, Unreliable"],
  ["Scorcha|喷火器","类别 Basic　射程 20　射速 S/-/-　伤害 1d10+4E　穿甲 2　弹匣 6　装填 Full　特性 Flame, Unreliable"],
  ["Scorcha (Melee)|喷火器（近战）","类别 Melee　伤害 1d10+5E　穿甲 5　特性 Unwieldy"],
  ["Shokk Attack Gun|震荡攻击枪","类别 Heavy　射程 200　射速 S/-/-　伤害 3d10X　穿甲 1d10　弹匣 8　装填 2Full　特性 Blast (3), Inaccurate, Overheats, Unreliable, Unstable"],
  ["Snazzgun|花哨枪","类别 Basic　射程 100　射速 S/2/-　伤害 2d10I or E　穿甲 1d10　弹匣 20　装填 2Full　特性 Inaccurate, Overheats, Unreliable"],
  ["Slugga|兽人手枪","类别 Pistol　射程 20　射速 S/3/-　伤害 1d10+4I　穿甲 0　弹匣 18　装填 Full　特性 Inaccurate, Unreliable"],
  ["Shoota|兽人突突枪","类别 Basic　射程 60　射速 S/3/10　伤害 1d10+4I　穿甲 0　弹匣 30　装填 Full　特性 Inaccurate, Unreliable"],
  ["Kustom Blasta|特制爆破枪","类别 Basic　射程 100　射速 S/2/-　伤害 2d10+5E　穿甲 6　弹匣 10　装填 Full　特性 Inaccurate, Scatter, Tearing"],
  ["Rak’Gol Razor Gun|","类别 Basic　射程 40　射速 S/-/-　伤害 1d10+5R　穿甲 0　弹匣 10　装填 Full"],
  ["Howler Rifle|","类别 Basic　射程 30　射速 -/-/12　伤害 1d10+3I　穿甲 4　弹匣 600　装填 2Full　特性 Storm"],
  ["Rad-Beam Cannon|辐射束炮","类别 Heavy　射程 150　射速 S/-/-　伤害 4d10+5E　穿甲 8　弹匣 10　装填 2Full"],
  ["Light Pistol|轻型手枪","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10+5E　穿甲 0　弹匣 30　装填 Full　特性 Accurate, Reliable"],
  ["Light Rifle|轻型步枪","类别 Basic　射程 90　射速 S/-/-　伤害 1d10+6E　穿甲 3　弹匣 15　装填 Full　特性 Accurate, Reliable"],
  ["Lightburner Cannon|","类别 Heavy　射程 240　射速 S/-/-　伤害 3d10+10E　穿甲 5　弹匣 5　装填 2Full　特性 Accurate, Overheats"],
  ["Aether Rifle|以太步枪","类别 Basic　射程 90　射速 S/3/-　伤害 1d10+2E　穿甲 *　弹匣 40　装填 Full"],
  ["Shardcarbine|碎晶卡宾枪","类别 Basic　射程 60　射速 S/3/5　伤害 1d10+2R　穿甲 3　弹匣 200　装填 2Full　特性 Storm, Toxic"],
  ["Splinter Cannon|毒晶炮","类别 Heavy　射程 110　射速 -/-/10　伤害 1d10+5R　穿甲 4　弹匣 300　装填 3Full　特性 Tearing, Toxic"],
  ["Blast Pistol, Darklight|暗光爆破手枪","类别 Pistol　射程 20　射速 S/-/-　伤害 2d10+5X　穿甲 16　弹匣 6　装填 3Full　特性 Felling(1), Proven(2)"],
  ["Blaster, Darklight|暗光爆破枪","类别 Basic　射程 60　射速 S/-/-　伤害 2d10+10X　穿甲 16　弹匣 18　装填 3Full　特性 Felling(1), Proven(3)"],
  ["Dark Lance, Darklight|暗光长矛","类别 Heavy　射程 140　射速 S/-/-　伤害 2d10+16X　穿甲 16　弹匣 36　装填 4Full　特性 Felling(1), Proven(4)"],
  ["Disintegrator Cannon|分解炮","类别 Heavy　射程 140　射速 -/-/5　伤害 1d10+12E　穿甲 12　弹匣 30　装填 4Full"],
  ["Heat Lance|热能长矛","类别 Basic　射程 50　射速 S/-/-　伤害 1d10+15E　穿甲 15　弹匣 10　装填 2Full　特性 Accurate"],
  ["Hexrifle|","类别 Basic　射程 180　射速 S/-/-　伤害 1d10+1I　穿甲 2　弹匣 1　装填 Full　特性 Accurate, Felling(2)"],
  ["Liquifier Gun|液化枪","类别 Basic　射程 20　射速 S/-/-　伤害 2d10+2I　穿甲 *　弹匣 2　装填 2Full　特性 Flame, Toxic"],
  ["Phantasm Grenade Launcher|幻影榴弹发射器","类别 Basic　射程 30　射速 S/2/-　伤害 *　穿甲 *　弹匣 6　装填 6Full　特性 Blast (10)"],
  ["Shredder|撕碎枪","类别 Basic　射程 60　射速 S/-/-　伤害 2d10+5R　穿甲 2　弹匣 12　装填 2Full　特性 Blast (3), Reliable, Tearing"],
  ["Stinger Pistol|毒刺手枪","类别 Pistol　射程 30　射速 S/-/-　伤害 1d10+2R　穿甲 3　弹匣 18　装填 2Full　特性 Felling(1), Toxic"],
  ["Skyboard-mounted splinter pods|","类别 Heavy　射程 50　射速 S/3/-　伤害 1d10+2R　穿甲 3　弹匣 500　特性 Storm, Toxic"],
  ["Spirit Siphon|","类别 Basic　射程 20　伤害 1d10+8　穿甲 4　特性 Temporal Leech, Spray"],
  ["Spirit Vortex|灵魂漩涡","类别 Basic　射程 30　伤害 1d10+6　穿甲 4　特性 Blast (5), Temporal Leech"],
  ["Bloodstone|","类别 Basic　射程 10　射速 S/-/-　伤害 1d10+3E　穿甲 7　特性 Flame, Reliable"],
  ["Arcane Eye|","类别 Pistol　射程 50　射速 S/-/X　伤害 1d10+6E　特性 Accurate, Warp Weapon"],
  ["Dessicator Fusil|","类别 Basic　射程 40　射速 S/-/-　伤害 1d10+6E　穿甲 2　弹匣 8　装填 Full　特性 Inaccurate"],
  ["Conversion Beamer (Short-)|转换射束炮（近距）","类别 Heavy　射程 150　射速 S/-/-　伤害 1d10+6E　穿甲 4　弹匣 6　装填 2Full　特性 Blast (1), Recharge"],
  ["Conversion Beamer (Medium)|转换射束炮（中距）","类别 Heavy　射程 150　射速 S/-/-　伤害 2d10+8E　穿甲 8　弹匣 6　装填 2Full　特性 Blast (2), Recharge"],
  ["Conversion Beamer (Long+)|转换射束炮（远距）","类别 Heavy　射程 150　射速 S/-/-　伤害 3d10+10E　穿甲 12　弹匣 6　装填 2Full　特性 Blast (3), Recharge"],
  ["Neural Shredder|神经撕裂器","类别 Basic　射程 30　射速 S/-/-　装填 2Full　特性 Scatter"],
  ["Ion Rifle|离子步枪","类别 Basic　射程 110　射速 S/2/4　伤害 2d10+5E　穿甲 5　弹匣 24　装填 Full　特性 Overcharge (6)"],
  ["Kroot Hunting Rifle|克鲁特猎枪","类别 Basic　射程 150　射速 S/-/-　伤害 1d10+5E　穿甲 3　弹匣 8　装填 Full　特性 Accurate"],
  ["Longshot Pulse Rifle|远射脉冲步枪","类别 Basic　射程 200　射速 S/2/-　伤害 2d10+3E　穿甲 4　弹匣 12　装填 2Full　特性 Accurate, Tearing"],
  ["Rail Rifle|磁轨步枪","类别 Basic　射程 150　射速 S/-/-　伤害 3d10+2I　穿甲 12　弹匣 12　装填 Full　特性 Felling, Proven (2)"],
  ["Tau Photon Grenade|钛族光子手榴弹|钛族光子手雷","类别 Thrown　射程 SBx3m　射速 S/-/-　特性 Blast (12)"],
  ["Airbursting Fragmentation Projector|空爆破片投射器","类别 Heavy*　射程 60　射速 S/-/-　伤害 2d10X　穿甲 3　弹匣 12　装填 2Full　特性 Blast (4)"],
  ["Burst Cannon|脉冲加特林炮","类别 Basic*　射程 60　射速 -/3/6　伤害 2d10+3E　穿甲 4　弹匣 40　装填 2Full"],
  ["Heavy Burst Cannon|重型脉冲加特林炮","类别 Heavy*　射程 80　射速 -/6/12　伤害 2d10+7E　穿甲 6　弹匣 120　装填 4Full　特性 Tearing"],
  ["Cyclic Ion Blaster|循环离子枪","类别 Heavy*　射程 50　射速 S/3/6　伤害 2d10+5E　穿甲 6　弹匣 100　装填 2Full　特性 Overcharge (4)"],
  ["Phased Ion Gun|相位离子枪","类别 Heavy*　射程 40　射速 S/4/8　伤害 1d10+9E　穿甲 4　弹匣 150　装填 2Full　特性 Overcharge (6)"],
  ["Ion Accelerator|离子加速器","类别 Heavy*　射程 200　射速 S/3/6　伤害 3d10+5E　穿甲 10　弹匣 90　装填 2Full　特性 Overcharge (8)"],
  ["Fusion Blaster|聚变爆破枪","类别 Basic*　射程 20　射速 S/-/-　伤害 2d10+8E　穿甲 12　弹匣 8　装填 2Full"],
  ["Fusion Cascade|聚变级联炮","类别 Heavy*　射程 16　射速 -/3/6　伤害 1d10+12E　穿甲 12　弹匣 16　装填 2Full"],
  ["High Yield Missile Pod|高爆导弹巢","类别 Heavy*　射程 200　射速 S/-/6　伤害 3d10+3X　穿甲 6　弹匣 72　装填 2Full　特性 Blast (3)"],
  ["Missile Pod|导弹巢","类别 Heavy*　射程 200　射速 S/-/3　伤害 2d10+4X　穿甲 6　弹匣 36　装填 2Full　特性 Blast (2)"],
  ["Plasma Rifle|等离子步枪","类别 Heavy*　射程 90　射速 S/2/4　伤害 2d10+4E　穿甲 10　弹匣 16　装填 Full"],
  ["Heavy Rail Rifle|重型磁轨步枪","类别 Heavy*　射程 300　射速 S/-/-　伤害 4d10+8I　穿甲 12　弹匣 12　装填 2Full　特性 Felling, Proven (3), Tearing"],
  ["Smart Missile System|智能导弹系统","类别 Heavy*　射程 150　射速 S/-/6　伤害 2d10+4X　穿甲 4　弹匣 48　装填 2Full"],
  ["Great Weapon*|加重武器|单分子双手武器","类别 Melee　伤害 2d10R　穿甲 0　特性 Primitive, Unwieldy"],
  ["Groxwhip|格洛克斯鞭","类别 Melee　射程 3m　伤害 1d10+3R　穿甲 0　特性 Primitive, Flexible, Tearing"],
  ["Improvised|临时武器","类别 Melee　伤害 1d10-2I　穿甲 0　特性 Primitive, Unbalanced"],
  ["Knife|小刀|单分子刀|匕首","类别 Melee/Thr　射程 5m　伤害 1d5R　穿甲 0　特性 Primitive"],
  ["Kraken Tooth Dagger|克拉肯牙匕首","类别 Melee/Thr　射程 5m　伤害 1d5+1R　穿甲 1　特性 Primitive"],
  ["Shield|盾","类别 Melee　伤害 1d5I　穿甲 0　特性 Primitive, Defensive"],
  ["Spear*|矛|单分子矛","类别 Melee　伤害 1d10R　穿甲 0　特性 Primitive"],
  ["Staff*|长杖|手杖|金属手杖","类别 Melee　伤害 1d10I　穿甲 0　特性 Primitive, Balanced"],
  ["Sword|剑|单分子剑","类别 Melee　伤害 1d10R　穿甲 0　特性 Primitive, Balanced"],
  ["Truncheon|警棍","类别 Melee　伤害 1d10I　穿甲 0　特性 Primitive"],
  ["Warhammer|战锤|单分子锤","类别 Melee　伤害 1d10+2I　穿甲 1　特性 Primitive"],
  ["Combat Shield|战斗盾","类别 Melee　伤害 1d5I　穿甲 0　特性 Primitive, Defensive"],
  ["Falchion|弯刀","类别 Melee　伤害 1d5+3R　穿甲 0　特性 Primitive, Defensive"],
  ["Lacusta Hammer*|","类别 Melee　伤害 1d10+2I　穿甲 0　特性 Primitive"],
  ["Weighted Memory-Wire|","类别 Melee　射程 2m　伤害 1d5-1I　穿甲 0　特性 Primitive"],
  ["Parrying Dagger|格挡匕首","类别 Melee　伤害 1d5R　穿甲 0　特性 Primitive, Defensive"],
  ["Swordstick Cane|手杖剑","类别 Melee　伤害 1d10R　穿甲 0　特性 Primitive, Balanced"],
  ["Soul Blade*|灵魂之刃","类别 Melee　伤害 2d10R　穿甲 2　特性 Primitive, Unbalanced, Sanctified"],
  ["Flail of Chastisement*|惩戒连枷","类别 Melee　射程 5m　伤害 2d10+3R　穿甲 0　特性 Primitive, Flexible, Sanctified, Snare, Tearing"],
  ["Ntharian Falx*|","类别 Melee　伤害 1d10+4R　穿甲 2*　特性 Primitive, Tearing, Unbalanced"],
  ["Apsis Shield|","类别 Melee　伤害 1d5+2I　穿甲 0　特性 Primitive, Defensive"],
  ["Almace's Last Conquest*|","类别 Melee　伤害 2d10+5R　穿甲 7　特性 Tearing, Unbalanced"],
  ["Chainsword (Hecate-Pattern)|赫卡忒型链锯剑|链锯剑","类别 Melee　伤害 1d10+2R　穿甲 2　特性 Tearing, Balanced"],
  ["Chain Axe|链锯斧","类别 Melee　伤害 1d10+4R　穿甲 2　特性 Tearing"],
  ["Crimson Crown|","类别 Thrown　射程 SBx4　伤害 1d10+2R　穿甲 2　特性 Tearing"],
  ["Double-Edged \"Mercy\" Chainsword, Locke-Pattern|","类别 Melee　伤害 1d10+5R　穿甲 2　特性 Tearing"],
  ["Drusian \"Crusader\" Chainsword|","类别 Melee　伤害 1d10+2R　穿甲 2　特性 Tearing, Balanced"],
  ["Chainsword, Eldar|灵族链锯剑","类别 Melee　伤害 1d10+4R　穿甲 3　特性 Tearing, Balanced"],
  ["Chainsword, Hydraphur-Pattern|海德拉弗型链锯剑","类别 Melee　伤害 1d10+3R　穿甲 2　特性 Tearing"],
  ["Chainfist|链锯拳","类别 Melee　伤害 2d10R　穿甲 12　特性 Tearing, Unbalanced"],
  ["Eviscerator*|开膛者链锯剑（裂人锯）","类别 Melee　伤害 2d10+3R　穿甲 5　特性 Tearing, Unwieldy"],
  ["Omnissian Axe (Sollex-Pattern)|索莱克斯型欧姆弥赛亚之斧","类别 Melee　伤害 2d10+4E　穿甲 6　特性 Power Field, Unbalanced"],
  ["Power Axe (Mezoa-Pattern)|梅佐亚型动力斧|动力斧","类别 Melee　伤害 1d10+7E　穿甲 7　特性 Power Field, Unbalanced"],
  ["Power Fist (Mezoa-Pattern)|梅佐亚型动力拳","类别 Melee　伤害 2d10E　穿甲 9　特性 Power Field, Unwieldy"],
  ["Power Maul (High)|动力槌（高功率）","类别 Melee　伤害 1d10+5E　穿甲 4　特性 Power Field, Shocking"],
  ["Power Maul (Low)|动力槌（低功率）","类别 Melee　伤害 1d10+1E　穿甲 2　特性 Shocking"],
  ["Power Sword (Mordian-Pattern)|莫迪安型动力剑|动力剑","类别 Melee　伤害 1d10+5E　穿甲 5　特性 Power Field, Balanced"],
  ["Burning Blade, Loi-Pattern|洛伊型燃烧之刃","类别 Melee　伤害 1d10+5E　穿甲 4　特性 Power Field, Balanced"],
  ["Power Axe*, Loi-Pattern|洛伊型动力斧","类别 Melee　伤害 1d10+7E　穿甲 9　特性 Power Field, Unbalanced"],
  ["Power Discus|动力飞盘","类别 Thrown　射程 SBx4　伤害 1d10+4E　穿甲 5　特性 Power Field"],
  ["Thunder Hammer*, Mezoa-Pattern|梅佐亚型雷霆锤","类别 Melee　伤害 2d10+4E　穿甲 10　特性 Power Field, Unwieldy, Shocking"],
  ["Cognatine Hammer|","类别 Melee　伤害 1d10+8E　穿甲 5　特性 Power Field, Unwieldy"],
  ["Lightning Claws|闪电爪","类别 Melee　伤害 1d10+8E　穿甲 8　特性 Power Field, Tearing"],
  ["Witch Lance|猎巫短矛","类别 Melee/Thr　射程 10m　伤害 1d10+4E　穿甲 6　特性 Power Field, Cleansing Fire, Sanctified"],
  ["Praesidium Protectiva|圣灵护盾","类别 Melee　伤害 1d10E　穿甲 0　特性 Power Field, Defensive, Sanctified"],
  ["Storm Shield|风暴盾","类别 Melee　伤害 1d10+1E　穿甲 0　特性 Power Field, Defensive, Shocking"],
  ["Piety's Charge|","类别 Melee　伤害 2d10+10E　穿甲 9　特性 Power Field, Unwieldy"],
  ["Officer's Cutlass|军官短剑","类别 Melee　伤害 1d10R　穿甲 0　特性 Shocking"],
  ["Shock Glove|电击手套","类别 Melee　伤害 1d10I　穿甲 0　特性 Shocking"],
  ["Shock-Staff|震击杖|震击杖","类别 Melee　伤害 1d5+3I　穿甲 0　特性 Shocking"],
  ["Shock Knuckles|电击指虎","类别 Melee　伤害 1d10I　穿甲 0　特性 Shocking"],
  ["Neural Whip|神经鞭","类别 Melee　射程 3m　伤害 1d10+1R　穿甲 0　特性 Shocking, Flexible"],
  ["Shock Stars|电击飞星","类别 Thrown　射程 SBx3　伤害 1d10I　穿甲 0　特性 Shocking"],
  ["Suppression Shield, Tarsus-Pattern|塔尔苏斯型镇压盾","类别 Melee　伤害 1d10E　穿甲 0　特性 Shocking, Defensive, Recharge"],
  ["Shocknet|电击网","类别 Thrown　射程 5m　特性 Shocking, Snare"],
  ["Stunsphere|眩晕球","类别 Thrown　射程 SBx3　伤害 1d10I　穿甲 0　特性 Shocking"],
  ["Axe of Retribution*|惩戒之斧","类别 Melee　伤害 2d10R　穿甲 6　特性 Shocking, Tearing, Unbalanced"],
  ["Electro-Flail|电击链枷","类别 Melee　伤害 1d10+3I　穿甲 1　特性 Shocking, Flexible"],
  ["Fractal Blade|分形刃","类别 Melee　伤害 1d10+1R　穿甲 7　特性 Power Field, Balanced"],
  ["Ghost Sword|幽灵剑","类别 Melee　伤害 1d10+3E　穿甲 6　特性 Power Field, Balanced"],
  ["Harlequin's Kiss|丑角之吻","类别 Melee　伤害 1d10+8R　穿甲 10　特性 Tearing"],
  ["Ork Choppa|兽人砍刀|兽人砍刀","类别 Melee　伤害 1d10+1R　穿甲 2　特性 Unbalanced"],
  ["Agonizer|痛苦鞭","类别 Melee　伤害 1d10+3E　穿甲 6　特性 Tearing, Shocking"],
  ["Egerian Shard Glaive|","类别 Melee　伤害 1d10+4R　穿甲 2　特性 Tearing, Toxic"],
  ["Eldar Powersword|灵族动力剑","类别 Melee　伤害 1d10+4E　穿甲 8　特性 Power Field, Balanced"],
  ["Forearm Powerblade|前臂动力刃","类别 Melee　伤害 1d10+1E　穿甲 4　特性 Power Field, Balanced, Defensive"],
  ["Galthite Lacerator|","类别 Melee　伤害 1d10+6R　穿甲 6　特性 Tearing"],
  ["Inertial Hammer*|惯性锤","类别 Melee　伤害 1d10+7I　穿甲 3　特性 Unwieldy"],
  ["Macro Hammer*|巨锤","类别 Melee　伤害 1d10+7E　穿甲 10　特性 Power Field"],
  ["Null Rod, Gryphonne-Pattern|格里芬型无效权杖","类别 Melee　伤害 1d10+5E　穿甲 4　特性 Power Field"],
  ["Soft Sword|软剑","类别 Melee　伤害 1d10R　穿甲 2　特性 Balanced"],
  ["Big Choppa*|大砍刀","类别 Melee　伤害 2d10R　穿甲 2　特性 Tearing, Unbalanced"],
  ["Grabba Stick|","类别 Melee　射程 2m　伤害 1d5I　穿甲 0　特性 Snare"],
  ["Grotwhip|","类别 Melee　射程 3m　伤害 1d10+3R　穿甲 0　特性 Flexible, Tearing, Primitive"],
  ["Power Klaw|动力爪","类别 Melee　伤害 2d10E　穿甲 10　特性 Power Field, Tearing, Unwieldy"],
  ["Biting Blade, Eldar|灵族噬咬之刃","类别 Melee　伤害 1d10+6R　穿甲 2　特性 Tearing, Unbalanced"],
  ["Mirrorswords, Eldar|灵族镜剑","类别 Melee　伤害 1d10+5E　穿甲 8　特性 Balanced, Power Field"],
  ["Scissorhand, Dark Eldar|黑暗灵族剪刀手","类别 Melee　伤害 3d5R　穿甲 2　特性 Tearing"],
  ["Twinblade, Nadueshi|","类别 Melee　伤害 1d10+6R　穿甲 0　特性 Balanced, Tearing"],
  ["Aetherlash, Stryxis|","类别 Melee　射程 3m　伤害 2d5R　穿甲 *　特性 Flexible, Warp Weapon*"],
  ["Curseblade, Stryxis|","类别 Melee　伤害 1d10-1R　穿甲 2　特性 Balanced"],
  ["Warblade, Zaythan*|","类别 Melee　伤害 2d10+6E　穿甲 6　特性 Power Field, Tearing, Unbalanced"],
  ["Xenos Blade, Sslyth|","类别 Melee　伤害 1d10R　穿甲 2　特性 Tearing, Toxic"],
  ["Punch Claw, Sslyth|","类别 Melee　伤害 1d10R　穿甲 1"],
  ["Xenos Fighting Knife|异形战斗刀","类别 Melee　伤害 1d5+1R　穿甲 2"],
  ["Banshee Power Sword|女妖动力剑","类别 Melee　伤害 1d10+6E　穿甲 6　特性 Power Field, Balanced"],
  ["Scorpion Chainsword|蝎式链锯剑","类别 Melee　伤害 1d10+3R　穿甲 3　特性 Tearing, Balanced"],
  ["Wraithsword|幽魂剑","类别 Melee　伤害 2d10+6E　穿甲 10　特性 Power Field, Balanced"],
  ["Diresword|","类别 Melee　伤害 1d10E　穿甲 6　特性 Balanced"],
  ["Xeno-crafted chainsword|异形链锯剑","类别 Melee　伤害 1d10+2R　穿甲 2　特性 Tearing"],
  ["Grot Prod|","类别 Melee　伤害 1d5+3I　穿甲 0　特性 Shocking"],
  ["Tankhammer*|反坦克锤","类别 Melee　伤害 2d10+3X　穿甲 7　特性 Unbalanced, Blast (1d5-3)"],
  ["Choppa|兽人砍刀","类别 Melee　伤害 1d10+3R　穿甲 2　特性 Unbalanced"],
  ["Dok's Tools|","类别 Melee　伤害 1d10I　穿甲 2　特性 Tearing"],
  ["Urty Syringe|","类别 Melee　伤害 1d10-4R　穿甲 3　特性 Tearing, Toxic"],
  ["Power Hamma|动力锤","类别 Melee　伤害 1d10+2I　穿甲 6　特性 Power Field, Unwieldy"],
  ["Rak’Gol Rad Axe*|","类别 Melee　伤害 1d10+8E　穿甲 7　特性 Power Field, Toxic, Unbalanced"],
  ["Rak’Gol Intimidator|","类别 Melee　伤害 1d10+4E　穿甲 2　特性 Shocking"],
  ["Implanted Mono-blades|植入式单分子刃","类别 Melee　伤害 1d10R　穿甲 4　特性 Tearing"],
  ["Aether Blade|以太剑","类别 Exotic　伤害 1d5+2E　穿甲 *　特性 Warp Weapon*"],
  ["Aether Lance*|以太长矛","类别 Exotic　伤害 2d5E　穿甲 *　特性 Unwieldy, Warp Weapon*"],
  ["Aether Whip|以太鞭","类别 Exotic　射程 4m　伤害 1d10+4E　穿甲 *　特性 Flexible, Warp Weapon*"],
  ["Agoniser Lash|痛苦鞭","类别 Melee　射程 3m　伤害 1d10+3E　穿甲 6　特性 Flexible, Power Field, Tearing, Shocking"],
  ["Agoniser Talon|痛苦爪","类别 Melee　伤害 1d10+4E　穿甲 7　特性 Power Field, Tearing, Shocking"],
  ["Electrocorrosive Whip|电蚀鞭","类别 Melee　射程 3m　伤害 1d10+4R　穿甲 8　特性 Flexible, Shocking"],
  ["Flesh Gauntlet|血肉护手","类别 Melee　伤害 1d10+3R　穿甲 2　特性 Toxic, Unbalanced"],
  ["Hellglaive|地狱长刃","类别 Melee　伤害 1d10+5R　穿甲 3　特性 Razor Sharp"],
  ["Husk Blade|枯萎之刃","类别 Melee　伤害 1d10+3R　穿甲 7　特性 Balanced, Felling(1), Power Field"],
  ["Hydra Gauntlets|九头蛇护手","类别 Melee　伤害 1d10+2R　穿甲 2　特性 Tearing"],
  ["Impaler|穿刺矛","类别 Melee　伤害 1d10+3R　穿甲 3　特性 Razor Sharp"],
  ["Mindphase Gauntlet|","类别 Melee　伤害 1d10I　穿甲 0"],
  ["Razorflail|剃刀连枷","类别 Melee　射程 3m　伤害 1d10+2R　穿甲 3　特性 Flexible, Razor Sharp"],
  ["Reaver's Fang|","类别 Melee　伤害 2d5R　穿甲 2　特性 Felling(1), Tearing, Toxic"],
  ["Shardnet|碎片网|碎晶网","类别 Melee/Thr　射程 5m　伤害 2d5R　穿甲 1　特性 Flexible, Snare, Crippling (1d5), Shocking"],
  ["Venomblade|剧毒之刃","类别 Melee　伤害 1d10+4R　穿甲 2　特性 Balanced, Felling(1), Toxic"],
  ["Wych Knife|角斗士匕首|巫灵刀","类别 Melee　伤害 1d10R　穿甲 3　特性 Razor Sharp"],
  ["Cleaver|砍刀","类别 Melee　伤害 2d10+2R　穿甲 2　特性 Unbalanced"],
  ["Spirit Probes|","类别 Melee　伤害 1d10　穿甲 4　特性 Shocking, Temporal Leech"],
  ["Bonding Knife, Tau|钛族结契刀","类别 Melee　伤害 1d5R　特性 Primitive"],
  ["Klaive*|","类别 Melee　伤害 1d10+8E　穿甲 8　特性 Power Field"],
  ["Demiklaive|","类别 Melee　伤害 1d10+4E　穿甲 8　特性 Power Field"],
  ["Linked Demiklaives*|","类别 Melee　伤害 1d10+12E　穿甲 8　特性 Power Field, Unwieldy"],
  ["Singing Spear|鸣唱之矛","类别 Melee/Thr　射程 PRx2m　伤害 1d10+5R　穿甲 5　特性 Power Field, Witch-Edge"],
  ["Void Sabre|虚空军刀","类别 Melee　伤害 1d10+8R　穿甲 2　特性 Balanced, Tearing"],
  ["Witchblade|巫刃","类别 Melee　伤害 1d10+5R　穿甲 0　特性 Power Field, Witch-Edge, Balanced"],
  ["Copper Channelling Rod|铜制导能杖","类别 Melee　伤害 1d10+2I　穿甲 0　特性 Primitive"],
  ["Tusk Squigknife|","类别 Melee　伤害 1d5+1R　穿甲 2　特性 Primitive, Tearing"],
  ["\"Stabby Crystal\"|","类别 Melee　伤害 1d10+4R　穿甲 4　特性 Force"],
  ["Implanted Yu'Vath Crystalblades|","类别 Melee　伤害 1d10+2R　穿甲 4　特性 Force"],
  ["Thorn|","类别 Melee　伤害 2d10+2R　穿甲 3　特性 Tearing"],
  ["Plaguesword|瘟疫剑","类别 Melee　伤害 1d10+5　穿甲 1　特性 Toxic"],
  ["Melta-Drill*|热熔钻","类别 Melee　伤害 2d10+10E　穿甲 13　特性 Unwieldy"],
  ["Brazier of Holy Fire|圣火盆","类别 Melee　伤害 1d10+5I　穿甲 0　特性 Cleansing Fire, Sanctified, Unbalanced"],
  ["Scythian Venom Talon|","类别 Melee　伤害 1d5+5R　穿甲 3　特性 Toxic"],
  ["Corruptors' Kris|","类别 Melee　伤害 1d5+4R　穿甲 2　特性 Tearing, Unbalanced"],
  ["Flying Claw|飞爪","类别 Melee/Thr　射程 4m　伤害 1d10+3R　穿甲 2　特性 Flexible, Primitive, Snare, Tearing"],
  ["Fusion Blade|聚变刃","类别 Melee*　伤害 2d10+8E　穿甲 12　特性 Unstable"],
  ["Onager Gauntlet|攻城护手","类别 Melee*　伤害 3d10+10E　穿甲 10　特性 Power Field, Unwieldy, Shocking"],
  ["Force Axe, Naduesh|","类别 Melee　伤害 1d10+4R　穿甲 3　特性 Force, Unbalanced"],
  ["Force Staff*, Naduesh|","类别 Melee　伤害 1d10+1I　穿甲 2　特性 Force"],
  ["Force Sword, Naduesh|","类别 Melee　伤害 1d10+2R　穿甲 2　特性 Force, Balanced"],
  ["Heavy Leathers/Furs|重型皮衣／毛皮","部位 Body, Arms, Legs　AP 2"],
  ["Grox Hide/Chainmail|格洛克斯兽皮／锁子甲","部位 Body, Arms, Legs　AP 3"],
  ["Feudal World Plate|封建世界板甲","部位 All　AP 5"],
  ["Burnscour Beast Hide|","部位 Body　AP 6"],
  ["Flak Helmet|防弹头盔","部位 Head　AP 2"],
  ["Flak Cloak|防弹斗篷","部位 Body, Arms, Legs　AP 3"],
  ["Flak Coat|防弹大衣","部位 Body, Arms, Legs　AP 3"],
  ["Guard Flak Armor|卫队防弹甲|卫军防弹护甲","部位 All　AP 4"],
  ["Mesh Cowl|纤维头罩","部位 Head　AP 3"],
  ["Xeno Mesh|异形纤维甲|异形纤维甲","部位 Body, Arms, Legs　AP 3"],
  ["Mesh Combat Cloak|纤维作战斗篷","部位 Body, Arms, Legs　AP 4"],
  ["Mesh Vest|纤维背心","部位 Body　AP 4"],
  ["Carapace Helm|甲壳头盔","部位 Head　AP 4"],
  ["Enforcer Light Carapace|执行者轻型甲壳甲|执行者轻型壳甲","部位 All　AP 5"],
  ["Carapace Chest Plate|甲壳胸甲","部位 Body　AP 6"],
  ["Storm Trooper Carapace|风暴突击队甲壳甲|暴风兵壳甲","部位 All　AP 6"],
  ["Light Power Armor|轻型动力甲","部位 All　AP 7"],
  ["Power Armor|动力甲","部位 All　AP 8"],
  ["\"Ironclad\" Heavy Power Armor, Delphis Mk II|","部位 All　AP 9"],
  ["\"Prensio\" Lifter Armor, Delphis Mk II|","部位 All　AP 9"],
  ["Resciscum Exploration Suit|","部位 All　AP 4"],
  ["Engine Armour|","部位 All　AP 6"],
  ["Artificer Armour|精工动力甲","部位 All　AP 10"],
  ["Artificer Armour (Consecrated)|精工动力甲（祝圣）","部位 All　AP 10"],
  ["XV25 Stealth Battlesuit|XV25隐形战斗服","部位 All　AP 8"],
  ["XV8 Crisis Battlesuit|XV8危机战斗服","部位 All　AP 10"],
  ["XV9 Hazard Battlesuit|XV9灾厄战斗服","部位 All　AP 14"],
  ["XV8-05 “Enforcer” Crisis Battlesuit|XV8-05“执法者”危机战斗服","部位 All　AP 11"],
  ["XV8-02 “Iridium” Crisis Battlesuit|XV8-02“铱金”危机战斗服","部位 All　AP 15"],
  ["XV88 Broadside Battlesuit|XV88侧卫战斗服","部位 All　AP 15"],
  ["XV104 Riptide|XV104激流战斗服","部位 All　AP 14"],
  ["Archeotech Mirror Shield|古科技镜盾","部位 Body, Arms　AP 60"],
  ["Conversion Field (Locke-Pattern)|洛克型转换力场","部位 All　AP 50"],
  ["Displacer Field (Mars-Pattern)|火星型位移力场","部位 All　AP 55"],
  ["Eldar Forceshield|灵族力场盾","部位 All　AP 75"],
  ["Power Field, Personal (Ryza-Pattern)|瑞扎型个人动力场","部位 All　AP 80"],
  ["Power Field, Vehicle/Emplacement (Ryza--Pattern)|瑞扎型载具／阵地动力场","部位 All　AP 80"],
  ["Refractor Field (Mars-Pattern)|火星型折射力场","部位 All　AP 30"],
  ["Salvation Shield|救赎盾","部位 One location　AP 70"],
  ["Personal Forceshield, Eldar|灵族个人力场盾","部位 All　AP 55"],
  ["Kustom Force Field|特制力场","部位 All　AP 45"],
  ["Shadow Field|暗影力场","部位 All　AP 80"],
  ["Clone Field|分身力场","部位 All　AP *"],
  ["Rosarius|玫瑰念珠","部位 All　AP 45"],
  ["The Halo of the Devoted|","部位 All　AP 65"],
  ["Armored Bodyglove|装甲紧身衣","部位 Body, Arms, Legs　AP 3"],
  ["Synskin|合成皮肤","部位 All　AP 2"],
  ["Eldar Raider Armor|灵族袭击者护甲","部位 All　AP 5"],
  ["Flexsteel Suit|柔钢护甲","部位 Body, Arms, Legs　AP 4"],
  ["\"Frost\" Thermal Armor|","部位 All　AP 3"],
  ["Ard Hat|硬头盔","部位 Head　AP 2"],
  ["Boss Pole|老大旗杆","部位 Head"],
  ["Eavy Armor|重甲","部位 Body, Legs　AP 4"],
  ["Iron Gob|铁下巴","部位 Head　AP 2"],
  ["Squighide Coat and Leggings|史古格皮衣裤","部位 Body, Arms, Legs　AP 3"],
  ["Kroot Leathers|克鲁特皮甲","部位 All　AP 2"],
  ["Augmetic Engine-Plate|","部位 All　AP 7"],
  ["Mesh-Weave Clothing|网织衣物","部位 Body, Arms, Legs　AP 3"],
  ["Pressure Carapace|加压甲壳甲","部位 All　AP 6"],
  ["Voidsuit, Footfall-Pattern|落脚港型虚空服","部位 All　AP 2"],
  ["Xenos Chitin Armor|异形甲壳护甲","部位 Body　AP 5"],
  ["Stryxis Ghost-field|","部位 All　AP 3"],
  ["Xeno Mesh Combat Cloak|异形网织战斗斗篷","部位 All　AP 4"],
  ["Xenohide Tunic|异形皮衣","部位 Body　AP 3"],
  ["Xenohide Cloak|异形皮披风","部位 All　AP 2"],
  ["Kabalite Armour|阴谋团战甲|阴谋团护甲","部位 All　AP 4"],
  ["Wychsuit|巫灵战衣","部位 All　AP 2"],
  ["Ghostplate Armour|幽灵板甲","部位 All　AP 6"],
  ["Rough Leathers|粗制皮甲","部位 Body, Arms　AP 2"],
  ["Animus Speculum|","部位 Head　AP 5"],
  ["Etherium|","部位 Body, Arms, Legs　AP 5"],
  ["Eldar Rune Armour|灵族符文护甲","部位 All　AP 6"],
  ["Eldar Void Armour|灵族虚空护甲","部位 All　AP 4"],
  ["Ghosthelm|幽灵头盔","部位 Head　AP 6"],
  ["Mirror Armour|镜甲","部位 Body, Arms, Legs　AP 5"],
  ["Sabbat-Pattern Helm|","部位 Head　AP 5"],
  ["Combat Armour|战斗护甲|钛族战斗甲","部位 All　AP 6"],
  ["Recon Armour|侦察护甲","部位 All　AP 4"],
  ["Egarian Geode Mesh|","部位 Flak, Mesh, Carapace　AP *"],
  ["Advanced Materials|先进材料","部位 Any Primitive"],
  ["Concealed Weapon|隐藏武器","部位 Carapace, Power or All Loc's Armor"],
  ["Deflective Construction|偏转结构","部位 Any non-Primitive　AP *"],
  ["Impact Gel Cells|缓冲凝胶层","部位 Any non-Primitive　AP *"],
  ["Lathe-Wrought|","部位 Any Carapace or Power armor　AP *"],
  ["Lumen-Heraldry|","部位 Any"],
  ["Nightshroud Layer|","部位 Any \"All\" armor but Power"],
  ["Power Assisted|动力辅助","部位 Any \"All\" armor but Power+Primitive"],
  ["Reflec Coating|反射涂层","部位 Any　AP *"],
  ["Servo-Manipulators|伺服机械手","部位 Any armor with fine manipulation penalty"],
  ["Tool Mount|工具挂架","部位 Any"],
 ]){
  const [model,name,...aliases]=names.split('|');
  displayNames.set(lookup(model),name||model);
  for(const label of [model,name,...aliases])if(label&&!arsenal.has(lookup(label)))arsenal.set(lookup(label),detail);
}

// 仅有叙述或弹药条目的型号保留待核实提示，不生成可直接攻击的武器。
const unclassified=new Set([
  "Frag Missile","破片导弹","Krak Missile","穿甲导弹","Web Missile","蛛网导弹","Cyclonic Missile","旋风导弹",
  "Life-Seeker Missile","Assault Flamer","突击火焰喷射器","Assault Lasgun","突击激光步枪","Assault Stubber","突击机枪","Auto Grenade Launcher",
  "自动榴弹发射器","Auto-Launcher","自动发射器","Beamer Meltagun","Bloodfire Grenade","血焰手榴弹","Bolter Cane","爆矢手杖",
  "Burning Blade","燃烧之刃","Choke Grenade","窒息手榴弹","Clovis Plasma Gun","克洛维斯等离子枪","Crimson Crown","Dakkagun",
  "哒咔枪","Destructor Psy Power","Digging Arm","挖掘臂","Double-edged Chainsword","双刃链锯剑","Dragons Breath","Drusian Chainsword",
  "Entropie Accelerator","Exterminator Cartridge","灭绝者燃烧弹筒","Filament Grenade","单丝手榴弹","Force Axe","力场斧","Force Staff",
  "力场杖","Force Sword","力场剑","Geode Grenade","Grenade Launcher-Mezoa","梅佐亚型榴弹发射器","Grenade Launcher-Voss","沃斯型榴弹发射器",
  "Groxwhip","格洛克斯鞭","Gunner Harpoon Gun","Gunner Tranq Gun","Haywire Grenade","干扰手雷","Heavy Mining Drill","重型采矿钻",
  "Heavy Webber","重型蛛网枪","Hellpistol-Archeotech","古科技地狱手枪","Howler Grenade","嚎叫手榴弹","Hunting Quoit","狩猎飞环",
  "Inertial Hammer","惯性锤","Inferno Grenade","地狱火手榴弹","Javelin","标枪","Kinetic Grenade","动能手榴弹",
  "Kroot Hunting Rifle","克鲁特猎枪","Kroot Krootbow","Lightning Cannon","闪电炮","Loi Pattern Power Axe","洛伊型动力斧","Long-Barrelled Lascannon Bank",
  "长管激光炮组","Man Portable Lascannon","单兵激光炮","Mark IV - Dervish","Memory Wire","记忆金属丝","Meritech cannon","Mezoa Lascutter",
  "梅佐亚型激光切割器","Mining Laser","采矿激光枪","Missile Launcher-Locke","洛克型导弹发射器","Missile Launcher-Retobi","雷托比型导弹发射器","Mortar-Locke",
  "洛克型迫击炮","Mortar-Voss","沃斯型迫击炮","Multi-Laser","多管激光炮","Neural Whip","神经鞭","Null Rod",
  "虚无杖","Ork Big Choppa","兽人大砍刀","Ork Big Shoota","兽人大突突枪","Ork Bomb Squig Grenade","兽人史古格炸弹","Ork Burna",
  "兽人喷火枪","Ork Deffgun","兽人死亡枪","Ork Grabba Stikt","Ork Grotwhip","Ork Power Klaw","兽人动力爪","Ork Rokkit Launcha",
  "兽人火箭发射器","Ork Sploding Squig Grenade","Ork Stikkbomb Grenade","兽人棍式手榴弹","Ork Stinkbomb Grenade","兽人臭气手榴弹","Power Discus","动力飞盘",
  "Power Fist (Mezoa)","梅佐亚型动力拳","Powerlifter","动力装卸机","Shock-Staff (RT)","电击杖","Shock Stars","电击飞星",
  "Shotgun-RT","霰弹枪","Smoke Grenade","烟雾手榴弹","Sniper Rifle","狙击步枪","Solo Boltgun","Sonic Rifle",
  "声波步枪","Stunner Grenade","眩晕手榴弹","Suppression Shield","海德拉型镇暴盾","Tanglefoot Grenade","缠足手榴弹","Telekinetic Blade",
  "念力刃","Thunder Hammer","雷霆锤","Toxin Grenade","毒素手榴弹","Tracker Net Launcher","Twin-Linked Boltguns","双联爆矢枪",
  "Twin-linked Long Barrelled Lascannon","双联长管激光炮","Void-capable Missiles","虚空导弹","Web Gun","蛛网枪","Web Pistol","捕网手枪",
  "Witch Blade","巫刃","Wrath Plasma Pistol",
].map(lookup));
root.RTImport={parse};
if(typeof module==='object'&&module.exports)module.exports=root.RTImport;
})(typeof window==='undefined'?globalThis:window);
