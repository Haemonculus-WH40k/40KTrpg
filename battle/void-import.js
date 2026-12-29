/* Rogue Trader 1.0.2 dynasty / Explorer import. The shipyard saves choices in JSON
   and resolved stats in its exported character & standalone ship sheets. */
(() => {
  'use strict';
  const kinds = {
    T:'运输船', R:'劫掠舰', F:'护卫舰', L:'轻巡洋舰', C:'巡洋舰', B:'战列巡洋舰', G:'巨型巡洋舰'
  };
  const ratings = new Map([['生手',20],['称职',30],['精锐',40],['老兵',50]]);
  const arcs = new Map([
    ['舰艏','prow'],['舰首','prow'],['背部','dorsal'],['左舷','port'],['右舷','starboard'],
    ['龙骨','keel'],['舰尾','aft'],['舰艉','aft']
  ]);
  // name, shipyard alias, type, speed, manoeuvre, detection, armour, hull, turrets.
  // Core pp.194–196. Extra hulls follow the generator's ITS pp.151–153 and BFK
  // pp.20–30 profiles; these are hulls, not automatically armed example ships.
  const profiles = [
    ['耶利哥级朝圣舰','Jericho','T',3,-10,5,12,50,1],
    ['流浪者级商船','Vagabond','T',4,-5,10,13,40,1],
    ['哈洗录级私掠船','Hazeroth','R',10,23,12,14,32,1],
    ['浩劫级商用劫掠舰','Havoc','R',9,25,10,16,30,1],
    ['剑级护卫舰','Sword','F',8,20,15,18,35,2],
    ['风暴级突击护卫舰','Tempest','F',8,18,12,19,36,1],
    ['不屈级轻巡洋舰','Dauntless','L',7,15,20,19,60,1],
    ['月级巡洋舰','Lunar','C',5,10,10,20,70,2],
    ['洛基级诱饵舰','Loki','T',4,-5,10,13,40,1],
    ['猎户座级快速运输船','Orion','T',10,25,10,12,35,1],
    ['眼镜蛇级驱逐舰','Cobra','R',10,30,10,15,30,1],
    ['火风暴级护卫舰','Firestorm','F',7,20,15,18,38,1],
    ['追击者级浅水重炮舰','Secutor','L',5,12,15,20,65,2],
    ['莱斯级浅水重炮舰','Lathe','L',5,12,15,20,63,1],
    ['暴君级巡洋舰','Tyrant','C',5,10,10,20,70,2],
    ['卡拉克级运输船','Carrack','T',4,-5,10,15,45,1],
    ['歌利亚级工厂船','Goliath','T',3,-10,4,14,50,1],
    ['寰宇级巨型运输船','Universe','T',2,-20,5,12,65,1],
    ['破像者级驱逐舰','Iconoclast','R',10,25,10,14,28,1],
    ['梅里泰克伯劳级劫掠舰','Meritech Shrike','R',10,25,20,16,30,2],
    ['蝰蛇级侦察艇','Viper','R',11,30,25,14,25,1],
    ['双刃大剑级轻型护卫舰','Claymore','F',8,18,12,17,30,1],
    ['弯刀级护卫舰','Falchion','F',8,17,14,18,36,1],
    ['湍流级重护卫舰','Turbulent','F',7,18,15,20,40,1],
    ['挑战级轻巡洋舰','Defiant','L',6,12,15,20,60,2],
    ['奋进级轻巡洋舰','Endeavour','L',6,12,15,20,60,2],
    ['雄心级巡洋舰','Ambition','C',5,12,15,17,66,2],
    ['征服级星际大帆船','Conquest','C',4,5,10,16,65,1],
    ['独裁者级巡洋舰','Dictator','C',5,8,18,20,70,3],
    ['阿米吉多顿级战列巡洋舰','Armageddon','B',5,10,10,20,70,2],
    ['圣杯级战列巡洋舰','Chalice','B',6,10,10,19,70,2],
    ['火星级战列巡洋舰','Mars','B',5,10,10,20,70,2],
    ['霸王级战列巡洋舰','Overlord','B',5,10,10,20,70,2],
    ['复仇者级巨型巡洋舰','Avenger','G',5,5,10,21,90,3],
    ['驱魔者级巨型巡洋舰','Exorcist','G',4,4,9,20,85,3],
    ['反击级巨型巡洋舰','Repulsive','G',5,8,10,19,85,3]
  ];
  const hulls = profiles.map(([hull,alias,code,speed,manoeuvre,detection,armor,max,turrets]) => ({
    hull, name:hull, alias, kind:kinds[code], speed, manoeuvre, detection, armor, max, turrets,
    prowArmor:alias==='Mars'?24:armor, hp:max, crew:100, maxCrew:100, morale:100, maxMorale:100, skill:30,
    bonus:0, gunnery:alias==='Meritech Shrike'?5:0, shields:0, weapons:[]
  }));

  // Core Table 8-4, p.202 and its p.203 notes. Expansion identifiers follow
  // the shipyard. Disruptors, ordnance and other special attacks stay manual.
  const plasma = '暴击表掷出 1 或 2 时，影响两个组件。';
  const distant = '超过 20 VU 时伤害降为 1d10。';
  const weapons = [
    ['雷击宏炮','battery',3,'1d10+1',6,4],
    ['火星型宏炮','battery',3,'1d10+2',5,6],
    ['火星型舷侧宏炮','battery',6,'1d10+2',5,6,'仅限左舷或右舷。'],
    ['日灼激光炮组','battery',4,'1d10+2',4,9],
    ['瑞扎型等离子炮组','battery',4,'1d10+4',4,5,plasma],
    ['破星光矛','lance',1,'1d10+2',3,5],
    ['泰坦锻炉光矛','lance',1,'1d10+4',3,6],
    ['泰坦锻炉光矛阵列','lance',2,'1d10+4',3,6,'限轻巡洋舰或更大舰种。'],
    ['碎片炮组','battery',4,'1d10+2',3,6,'无法断电，摧毁时需另行结算。'],
    ['木星型导弹组','battery',5,'1d10+1',6,6,'开火后须间隔一轮。'],
    ['莱斯舷侧重力长炮','battery',6,'1d10+3',6,5,'可换用射程 7 VU、伤害 1d10+1 的模式。'],
    ['梅佐亚宏炮','battery',4,'1d10+3',5,5],
    ['炎狱热熔炮','battery',3,'1d10+4',4,4,'暴击时自动改为起火。'],
    ['斯塔拉瓦激光宏炮','battery',4,'1d10+2',4,12],
    ['日灼舷侧激光炮','battery',6,'1d10+2',4,9],
    ['斯提吉斯型轰击炮','battery',3,'1d10+6',2,4,'限背部、龙骨或舰艏。暴击表掷骰结果 +1。'],
    ['赫克托型等离子炮组','battery',3,'1d10+2',4,11,plasma],
    ['赫克托舷侧等离子炮','battery',5,'1d10+2',4,11,plasma],
    ['斯提吉斯型宏炮','battery',3,'1d10+2',5,5,'本炮至少一发穿盾时，仅本次齐射将目标装甲视为低 3 点。'],
    ['暗黑炮','battery',3,'1d10+1',6,6,'命中后，目标下一个战略轮所有舰炮射击检定 −15。'],
    ['星焰光矛','lance',3,'1d10+3',3,7],
    ['日锤光矛','lance',1,'1d10+3',3,9],
    ['日锤光矛阵列','lance',2,'1d10+3',3,9],
    ['龙息光矛','lance',3,'1d10+6',3,3,'仅限舰艏。'],
    ['弑神光矛','lance',1,'1d10+2',3,12,distant],
    ['弑神光矛阵列','lance',2,'1d10+2',3,12,distant],
    ['激光灼烧器','lance',2,'1d5+1',3,3,'登舰对抗指挥 +5。'],
    ['梅佐亚混合光矛','lance',1,'1d10+5',4,4],
    ['梅佐亚混合光矛阵列','lance',2,'1d10+5',4,4],
    ['裂空光矛阵列','lance',3,'1d10+4',3,6,'舰艏安装时仅向前射击，巨型巡洋舰亦可安在背部。强度按勘误 1.4 第 10 页订正。']
  ].map(([name,kind,strength,damage,crit,range,note='']) => ({
    name, kind, strength, damage, crit, range, note,
    arc:name.includes('舷侧')?'port':kind==='lance'?'prow':'dorsal'
  }));

  const clean = v => typeof v==='string' ? v.trim() : '';
  const flat = v => clean(v).replace(/\s/g,'');
  const normal = v => flat(v).replace(/([−–—])/g,'-');
  const cell = value => value.replace(/\\([\\|│])/g,'$1').replace(/<br>|\\n/g,' ').trim();
  const labels = new Map(Object.entries({
    速度:'speed', 机动:'manoeuvre', 探测:'detection', 装甲:'armor', 正面装甲:'prowArmor',
    船体完整度:'max', 防御塔:'turrets', 虚空盾:'shields', 船员技能:'skill',
    船员人口:'crew', 士气:'morale', 舰炮射击:'gunnery'
  }));
  const rowPattern = /^(?:\s*[|│])(.+)[|│]\s*$/;
  function readSheet(sheet) {
    // An Explorer card may place its dynasty between the personal sections.
    // Only accept ship tables after the exact chapter heading.
    const lines=sheet.split(/\r?\n/);
    const heading=/^\s*(?:#{1,4}\s*|【|〔)?舰船档案[\s:：]+/;
    const at=lines.findIndex(line=>heading.test(line));
    if(at<0) throw Error('未找到“舰船档案”。请选择行商浪人舰船卡或含自建旗舰的完整角色卡。');
    const name=lines[at].replace(heading,'').trim().replace(/[】〕]$/,'');
    const summary=lines.slice(at+1,at+5).find(l=>l.trim())||'';
    const hull=hulls.find(h=>summary.trim().startsWith(h.hull));
    if(!hull) throw Error('未能识别舰船档案下方的舰体，请改用 .dynasty.json 原档。');
    const crew=summary.match(/(生手|称职|精锐|老兵)\s*船员/)?.[1];
    const stats={},items=[];
    let section='';
    const data={name,hull:hull.hull,crew,items,stats};
    for (const line of lines.slice(at+1)) {
      if (/^\s*(?:#{1,3} |【|〔)/.test(line)) break;
      const matched=rowPattern.exec(line);
      if(!matched)continue;
      const cols=matched[1].split(/(?<!\\)[|│]/).map(cell);
      const [a,b]=cols;
      if(!a||!b||a.startsWith('---'))continue;
      if(a==='舰船参数') {section='stats';continue;}
      if(a==='组件'&&flat(b).includes('挂位')) {section='items';continue;}
      if(section==='stats') {
        if(a==='机魂怪癖')data.quirk=b.split(/[\s：:]/)[0];
        const names=a.split('/').map(flat),values=b.split('/').map(normal);
        if(names.length!==values.length)continue;
        names.forEach((k,i)=>{
          const field=labels.get(k);
          if(field && /^[+-]?\d{1,4}$/.test(values[i]))stats[field]=Number(values[i]);
        });
      }else if(section==='items') {
        if(cols.length!==6)break;
        const q=a.match(/（(预装|普通|劣质[^）]*|精制[^）]*|极品[^）]*)）$/);
        items.push({name:q?a.slice(0,-q[0].length):a, quality:q?.[1]||'普通',
          mount:arcs.has(b)?b:'',kind:b,detail:cols[5]});
      }
    }
    if(stats.max===undefined || stats.armor===undefined)throw Error('舰船参数表不完整，请使用原始 MD、TXT 或 JSON。');
    return data;
  }

  // JSON stores equipment choices, while the sheet already includes bonuses.
  // Only permanent profile modifiers are folded in. Conditional effects are
  // identified separately so a GM does not apply an upgrade twice.
  const effects = new Map();
  function effect(names, delta) {
    for (const n of names.split('|'))effects.set(flat(n),delta);
  }
  effect('莱斯 2a 疾商引擎|莱斯 2b 护航引擎',{speed:1,manoeuvre:3});
  effect('梅佐亚 Θ-7 型引擎|塞格拉兹蝰蛇海盗引擎',{speed:2,manoeuvre:5});
  effect('单层虚空盾|偏转虚空盾|沃斯微光虚空盾|堡主虚空盾',{shields:1});
  effect('双层虚空盾|双层偏转虚空盾|沃斯微光双层虚空盾|双层堡主虚空盾',{shields:2});
  effect('三层虚空盾',{shields:3});
  effect('指挥舰桥',{gunnery:5});
  effect('舰长舰桥',{gunnery:10});
  effect('仁慈型维生系统|禁闭室|扩充补给库|观测穹顶|音乐厅',{morale:1});
  effect('征募船员舱|异形居所',{morale:-2});
  effect('底舱鼠船员舱|豪华客舱',{morale:-3});
  effect('奴隶舱',{morale:-5});
  effect('M-201.b 鸟卜阵列',{detection:5});
  effect('R-50 多波段扫描仪',{detection:-2});
  effect('深空鸟卜阵列|X-470 终极阵列',{detection:10});
  effect('货舱改装机库',{max:-5,manoeuvre:-5});
  effect('货舱与驳船坞',{manoeuvre:-3});
  effect('增压反推器|古物舰桥',{manoeuvre:5});
  effect('加固内部舱壁',{max:3});
  effect('附加装甲板',{armor:1,manoeuvre:-2});
  effect('装甲舰艏',{prowArmor:4});
  effect('加固舰艏',{prowArmor:2});
  effect('额外虚空装甲',{speed:-2,manoeuvre:-3});
  effect('镀金船壳',{armor:-3});
  effect('神皇圣殿',{morale:3});
  effect('植物园',{crew:2});
  effect('打捞系统',{manoeuvre:-5});
  effect('自动圣堂|感官室|古代生命维持系统',{morale:2});
  effect('乌贝塔斯装置',{morale:5});
  effect('改良引擎',{speed:1});
  effect('自动稳定逻辑瞄准器',{gunnery:5,detection:5});
  effect('沉思者互联装置',{skill:5});
  effect('微型激光防御网',{turrets:2});
  effect('重力帆',{speed:1,manoeuvre:5});

  const traits=new Map([
    ['惹是生非',{armor:-1,detection:5}],['傲慢尚武',{gunnery:5}],
    ['沉着冷静',{speed:-1,max:3}],['古老睿智',{max:-4}],
    ['鬼影重重',{morale:-10,detection:6}],['拜死教会',{crew:-8}],
    ['再造废船',{armor:1,speed:1,manoeuvre:3}],
    ['图勒探索舰',{detection:10,speed:-1,manoeuvre:-5}],['安杰文远征老兵',{gunnery:10}]
  ]);
  const itemName = item => flat(item.name).replace(/（[^）]*）$/,'');
  const add = (ship,delta) => {
    for(const [field,value] of Object.entries(delta||{}))ship[field]+=value;
  };
  function calculate(ship,s,alien,warn) {
    ship.prowArmor=0;
    if (s.stats) {
      Object.assign(ship,s.stats);
      if(s.stats.prowArmor===undefined)ship.prowArmor=ship.armor;
    } else {
      for(const item of s.items){
        const name=itemName(item);
        add(ship,effects.get(name));
        if(name==='力场支撑架') {
          const draw=clean(item.name).match(/([1-3])\s*电/)?.[1];
          if(draw) ship.max+=2*Number(draw);
          else warn('请按力场支撑架的供电量调整船体完整度。');
        }
      }
      if (ship.alias==='Universe')ship.speed=2;
      if (ship.alias==='Mars'&&!s.items.some(item=>itemName(item)==='装甲舰艏'))ship.prowArmor+=4;
      for (const name of [s.quirk,s.history,s.package]) add(ship,traits.get(name));
      if(s.package==='行星埋藏千年') {
        if (/^[1-5]$/.test(s.gravity))ship.max-=Number(s.gravity)-(ship.kind.includes('巡洋舰')?0:1);
        else warn('行星埋藏千年的船体损伤需由 GM 补记。');
      }
      if(alien)ship.morale-=2;
      ship.prowArmor+=ship.armor;
    }
    // Only the combat state belongs in this tool. The yard lists the profile
    // before situational manoeuvres / combat-only machine-spirit bonuses.
    if(s.quirk==='愤怒狂暴'){
      add(ship,{speed:1,manoeuvre:7});
      warn('已套用愤怒狂暴的战斗修正（速度 +1，机动 +7）。');
    }
    if(s.quirk==='胆小如鼠'){
      ship.speed--;
      warn('已套用胆小如鼠的战斗速度 −1。');
    }
    if(s.quirk==='古老睿智')warn('古老睿智的机动行动检定 +10 请按情境另计。');
    if(s.quirk==='大胆冒进')warn('大胆冒进的探测修正取决于是否执行事业，请手动调整。');
    for(const k of ['max','speed','armor','prowArmor','shields','turrets','crew','morale','skill']){
      if(ship[k]<(k==='max'||k==='speed'?1:0)||ship[k]>999)throw Error('舰船参数有误，请检查舰船档案。');
    }
    ship.hp=ship.max;
    ship.maxMorale=ship.morale;
    ship.maxCrew=ship.crew;
  }

  // BFK Table 1-5. The quality suffix states which fields the owner chose.
  function weaponProfile(template,item,munitorium,warn) {
    const w={...template}, quality=clean(item.quality);
    w.arc=arcs.get(clean(item.mount))||w.arc;
    if(!arcs.has(item.mount))warn(w.name+' 缺少有效挂位，请核对方位。');
    const detail=clean(item.detail);
    const data=detail.match(/强度\s*[:：]?\s*(\d{1,2})\s+伤害\s*[:：]?\s*(\d{1,2}d(?:10|5)(?:[+-]\d{1,2})?)\s+暴击\s*[:：]?\s*(\d{1,2})\s+射程\s*[:：]?\s*(\d{1,2})/i);
    if(data) {
      w.strength=Number(data[1]);w.damage=data[2].toLowerCase();
      w.crit=Number(data[3]);w.range=Number(data[4]);
    }else{
      const q=quality.startsWith('劣质')?-1:/^(?:精制|极品)/.test(quality)?1:0;
      if(q) {
        if(quality.includes('强度'))w.strength+=q;
        if(quality.includes('暴击'))w.crit-=q;
        if(quality.includes('射程'))w.range+=q;
      }
      const bonus=(w.kind==='battery'&&munitorium?1:0)+(quality.includes('伤害')?q:0);
      const [dice,mod]=w.damage.split('+');
      const total=Number(mod||0)+bonus;
      w.damage=dice+(total?'+'+total:'');
    }
    if(w.strength<1||w.crit<1||w.range<1) {
      warn(w.name+' 的武器数值无效，需手动处理。');return null;
    }
    if(w.note)warn(w.name+'　'+w.note);
    return w;
  }

  function parse(text,filename='') {
    const body=clean(text);
    if(!body || body.length>5*1024*1024)throw Error('请导入不超过 5 MB 的舰船 JSON、TXT 或 MD。');
    let s,alien=false;
    if(body.startsWith('{')||/\.json$/i.test(filename)){
      let parsed;
      try{parsed=JSON.parse(body);}catch{throw Error('JSON 无法读取，请使用开卡器保存的原始档案。');}
      if(!['RT','RT-dynasty'].includes(parsed?.system))throw Error('请选择行商浪人的王朝与舰船 JSON 或自建旗舰角色卡。');
      const dynasty=parsed.dynasty;
      if(dynasty?.aboard==='仅人物，舰船另计'||!dynasty?.ship?.hull)throw Error('该档案不含自建旗舰，请选择船坞保存的 .dynasty.json。');
      const {name,hull,crew,quirk,history,package:background,gravity,items}=dynasty.ship;
      s={name,hull,crew,quirk,history,package:background,gravity,items};
      alien=dynasty.alien_crew==='是';
      if(parsed.system==='RT'&&dynasty.alien_crew===undefined&&parsed.raw?.species&&parsed.raw.species!=='人类'){
        alien=true;
      }
    }else s=readSheet(body);
    if(!Array.isArray(s.items)||s.items.length>250||s.items.some(item=>!clean(item?.name)))
      throw Error('舰船组件清单不完整，请重新保存或导出。');
    const hull=hulls.find(h=>h.hull===clean(s.hull)||h.alias===clean(s.hull));
    if(!hull)throw Error('未识别的舰体，请用船坞导出舰船卡。');
    const notes=new Set();
    const warn=message=>notes.add(message);
    const ship={...hull,name:clean(s.name).slice(0,64)||hull.hull,weapons:[],skill:ratings.get(clean(s.crew))??30};
    if(!ratings.has(clean(s.crew)) && s.stats?.skill===undefined)warn('未注明船员素质，暂按称职（30）处理。');
    calculate(ship,s,alien,warn);
    if(ship.alias==='Chalice')warn('圣杯级每次受到暴击时有 25% 概率额外起火。');
    if(!s.stats){
      // These fixed weapons are part of the hull rather than selected items.
      if(['Falchion','Endeavour'].includes(ship.alias))warn('预装的沃斯型鱼雷管需另行结算。');
      if(['Exorcist','Mars','Defiant','Dictator'].includes(ship.alias))warn('预装机库的舰载机需另行结算。');
      if(ship.alias==='Mars')warn('预装的火星型新星炮需另行结算。');
    }
    const munitorium=s.items.some(item=>itemName(item)==='军械库');
    for(const item of s.items){
      const name=itemName(item);
      const template=weapons.find(w=>w.name===name);
      if(template){
        const weapon=weaponProfile(template,item,munitorium,warn);
        if(weapon)ship.weapons.push(weapon);
      }else if(item.mount||/鱼雷管|新星炮|机库|干扰宏炮|抓钩炮|能量汲取矩阵/.test(name)){
        warn(clean(item.name).slice(0,56)+' 未列入常规舰炮，需另行结算。');
      }
      if(/^沃斯微光/.test(name))warn('沃斯微光虚空盾每次拦截前请另掷 1d10，1–3 时不生效。');
      if(name==='额外虚空装甲')warn('额外虚空装甲的装甲增量请交由 GM 确认。');
      if(name==='欣快型维生系统')warn('若启用欣快型维生系统，请另行调整士气及船员素质。');
      if(/^(劣质|精制|极品)/.test(clean(item.quality)))warn('组件工艺的即时士气变化需手动结算。');
    }
    if(!ship.weapons.length)warn('没有可自动结算的宏炮或光矛，可在舰船编辑器中补充。');
    if(!ship.shields)warn('未识别到虚空盾，暂按 0 层处理。');
    return {ship,warnings:[...notes]};
  }
  window.VoidImport={hulls,weapons,parse};
})();
