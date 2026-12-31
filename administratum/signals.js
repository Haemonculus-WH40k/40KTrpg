(() => {
  'use strict';
  const registry = window.ImperialTools ||= {};
  const pick = list => list[Math.floor(Math.random() * list.length)];
  // Each transmission travels with its source and the receiving scribe's marginalia.
  const telegrams = [
    ['灰湾检疫锚地',
      '港务长，九号栈桥那边来了条驳船，说是接我女儿去给朝圣客换药。船头吊着一顶洗得发白的童帽，帽边那行歪针是我缝的。\n上个月烧检疫船，我亲手把那顶帽子塞进了她棺材。你替我问问，今天上驳船的护士，一共几个人？',
      '誊至「童帽」二字，盲眼的老修女伸手摸索桌沿，问谁把湿东西搁到了她膝上。'],
    ['莱克第九团野战医院',
      '团部，给往东走的运伤车发绿灯。昨晚我叫人把伤势最重的抬到路边，好给能走的腾车。天亮一看，路边一个人也没少，还多了六副担架。\n有个下士认得自己的笔迹。六张伤票都是他开的，他说还得等到今天下午才会用上。',
      '前两次听见的都是车轮碾过碎石的声响。第三次有个女人跺了跺脚，车才停下。'],
    ['白垩卫星第三粮仓',
      '请征粮官带一把老式杆秤来，秤砣也得从你们那边带。昨夜上磅，每袋都足数。今早装船，满舱的驳船吃水还不到平常的一半。\n这事我没敢往下查。仓里六百个扛包的，昨晚也过了同一台秤，等着按体重领下月的口粮。',
      '袋口的铅封在三名受讯者笔下各不相同。秤钩上倒都挂着一颗乳牙。'],
    ['巡防舰「苇笛」舰桥',
      '妈，听说你花了四个月工钱，托人给我在舰桥谋了个报时的差使。钱能追回来就去追。舰上一个钟点要报三遍，头一遍给军官，第二遍给炮手，末一遍才轮到下层。\n我弟弟就在下层。明天清晨第一遍报时，舰长要把那几节舱段抛进海盗的航道。',
      '依军令本应销毁私函。舰队书记员用指头在图纸上比了一下，抛掉那些舱段，船尾恰好轻了四分之一。'],
    ['圣维特铸造区南门',
      '劳驾把北门那架绞车还回来。罢工的名册我已经交齐了，人也照着名单吊在南门外，连同写错的两个。\n可是厂门一开，里头还有一班人在干活。领班隔着玻璃给我打手势，要我把吊着的那几个放下来，说交不了班。',
      '报讯时远处响了三次长笛。依该厂旧例，第三声长笛后才准家属入场认领。'],
    ['圣奥娅施济院',
      '请替我往主教座堂捎句话。今年冬天拨来的那批火葬券，能不能改作煤票？我知道要扣损耗，你们照章扣。\n去年院里的老人死得早，剩下的煤还能烧到开春。今年医官换了个有本事的。再这么下去，病房里就得拆床板了。',
      '副本上「有本事的」四字有刮痕。初稿作「肯花钱的」，院长亲笔改。'],
    ['卡尔萨轨道干船坞',
      '工程长，切开右舷装甲以后，我们找着了那间一直漏气的舱室。里面摆着四十二张餐桌，汤还烫嘴。桌边的水兵都朝我们敬礼，问仗打赢没有。\n我把门又焊上了。等你拿准该说哪一场仗，再派人带把割炬过来。',
      '末尾有人用餐匙轻敲杯沿。受讯者以为是掌声，纷纷起立。'],
    ['殉道者阶梯第十七哨',
      '上尉，朝圣队的头排已经走到我跟前了。他们一路把手伸进石狮子嘴里，取一枚铜币压在舌底，说过桥要交钱。\n桥那头的弟兄刚给我看了张相片。相片上，我正蹲在河滩边，从一堆牙里往外挑铜子儿。麻烦换个人来接这班岗。',
      '本件先由桥北哨接收。桥南哨要求在记录里注明，河道早在祖父那辈便已填平。'],
    ['安慈号征募船底舱',
      '神父，我报名顶替我儿子的时候，您说当着圣像按下手印，便算数了。刚才发枪，我隔着两列人瞧见他，脚上还穿着我的旧靴子。\n要是我俩总得去一个，您能不能趁点名前来一趟？他还没看见我。我想让他以为家里有人等他。',
      '原封套写着「请于离港前交付」。船籍簿上该船最后一笔记载是拆卖缆绳。'],
    ['铅海第六抽水站',
      '西区的水可以开了。先让头一拨流进排污沟，再叫各家来接。哪一家接到刻着名字的骨片，拿干净布包好，送到泵房西门。\n请把这句话也念出去。姓瓦尔的那一片我已经找到了，他太太不用再挨家去尝水了。',
      '西门的方位经两次更正。收讯者一直以为自己是面朝水下仰着躺的。'],
    ['伊诺克税务船团',
      '致行星总督。阁下在前一封信中称，按照人口实数征募，全省只够凑出半个团。我们核算过，贵省伤残津贴仍足额发给三万七千名退伍军人，按月由本人签收。\n舰队将多停留一日，恭候诸位老兵登舰。烦请备妥登船用的坡道。',
      '原稿有一行小字，请总督也带上那支替老兵们签字的笔。正本已照录于骑缝。'],
    ['赫萨深井升降台',
      '姐姐，等吊笼上来你就把刹车踩死，不管底下怎么摇铃都别松脚。今早我们凿开一道旧巷，墙上全是你十五岁那年替我描的那种小鸟。\n刚才有一只掉下来了。背面写着我今天的工号，还有你按下开关的时辰。离现在还有两刻钟。',
      '小鸟一节，三人各画了一遍。拼在灯前看，翅膀合拢处透出一串数字。']
  ];
  const visions = ['〔舌根压着一枚凉硬的铜币〕','〔灯芯在玻璃罩内一寸寸抽长〕','〔跪垫下有东西翻了个身〕',
    '〔一口带盐味的井水〕','〔左手摸到另一只左手〕','〔有人在空铺上抖开床单〕','〔一阵刮去旧姓名的刀响〕','〔牙缝里尽是铁屑〕'];
  // Work on Unicode characters, leaving line and sentence boundaries for the reader.
  function distort(text, level, mode) {
    if (!level) return text;
    const chars = Array.from(text);
    const positions = chars.map((ch,i) => /[\p{L}\p{N}]/u.test(ch) ? i : -1).filter(i => i >= 0);
    if (!positions.length) return text + '〔杂音〕';
    const count = Math.max(1, Math.round(positions.length * [0,.035,.095,.23][level]));
    for (let i = 0; i < count; ++i) {
      const j = i + Math.floor(Math.random() * (positions.length - i));
      [positions[i], positions[j]] = [positions[j], positions[i]];
    }
    const targets = new Set(positions.slice(0, count));
    const modes = ['讯号脱落', '回声重叠', '异象侵入'];
    let images = 0;
    return chars.map((ch,i) => {
      if (!targets.has(i)) return ch;
      const action = mode === '混合干扰' ? pick(modes) : mode;
      if (action === '回声重叠') return ch + '…' + ch;
      if (action === '异象侵入' && images++ < level + 1) return pick(visions);
      return level === 3 ? '▓' : '□';
    }).join('');
  }
  const levels = ['清晰','轻微杂音','强烈干扰','亚空间风暴'];
  registry.astro = {
    fields: [
      { id:'message', label:'原始讯息', type:'textarea', placeholder:'输入给玩家的消息，留空抽取一份急电', maxLength:480 },
      { id:'source', label:'发讯地', type:'text', placeholder:'如 圣塞勒斯转讯站', maxLength:40 },
      { id:'intensity', label:'干扰强度', options:levels, default:'强烈干扰', noRandom:true },
      { id:'noise', label:'干扰形式', options:['混合干扰','讯号脱落','回声重叠','异象侵入'], noRandom:true }
    ],
    generate(v, locked) {
      const input = locked.original || v.message;
      const packet = input ? telegrams.find(([,text])=>text===input) : pick(telegrams);
      const message = input || packet[1];
      const level = Math.max(levels.indexOf(v.intensity),0);
      const station = v.source || packet?.[0] || pick(['十四号星语唱诗班','圣徒之眠轨道站','远征舰队前哨','始发地不明','赤道大教堂','已注销的中继站']);
      return [
        {id:'title',label:'电文编号',text:'AST · '+String(Math.floor(Math.random()*100000)).padStart(5,'0')+' / '+pick(['甲','乙','丙','丁']),hero:true},
        {id:'source',label:'发讯地',text:station},
        {id:'quality',label:'接收状态',text:level ? levels[level]+' · '+v.noise : '讯号清晰',noLock:true},
        {id:'received',label:'译电',text:distort(message,level,v.noise),noLock:true},
        {id:'post',label:'译员批注',text:packet?.[2] || (level ? pick([
          '第一份抄件在「复核人」一栏多出一枚指印。唱诗班众人都还缠着洁净仪式用的麻布，印纹暂且留着，等明早拆了再验。',
          '收讯时，三名侍童同时用左手书写。两份抄件字迹相同，第三份须将纸翻过来，迎着烛光才读得通。',
          '副领唱从头到尾只听见锅里煮水的声音。他按水沸的间歇打了拍子。取前两份译稿叠起来看，错处恰好都落在休止上。',
          '当值修士在原稿背后写了一串门牌号，事后只认得最末一处。他小时候住在那里，那条街如今已经拆了。'
        ]) : '两席唱诗者分室复诵，逐字校过。正本交值星官，蜡版留到下一班接手。'),noLock:true},
        {id:'original',label:'原始讯息',text:message,secret:true}
      ];
    }
  };
  // Original devotional maxims for the setting. A verse and its Latin travel together.
  const vows = {
    '守护':[
      ['守夜的人有福了，因万家熄了灯，他的灯仍在帝皇面前。','Beatus qui vigilat. Exstinctis enim omnium lucernis, lucerna eius coram Imperatore ardet.'],
      ['城门上若无人儆醒，谁来唤醒吹角的呢？','Si nemo in porta vigilat, quis tubicinem excitabit?'],
      ['你既作了弟兄的盾，便不可拣选箭从何方来。','Si scutum fratris tui factus es, non est tuum eligere unde sagitta veniat.'],
      ['墙上的破口有多宽，你的肩就当有多宽。','Quam latus est hiatus in muro, tam lati sint umeri tui.'],
      ['你守望的城若不知你的名，你的守望便全备了。','Si civitas quam custodis nomen tuum nescit, perfecta est vigilia tua.'],
      ['不要数黑夜还有几更。那交灯给你的，知道黎明的时辰。','Noli numerare quot vigiliae noctis supersint. Qui tibi lucernam tradidit horam aurorae novit.']
    ],
    '远征':[
      ['人子啊，举目望天。凡你所见的星，皆在祂的权杖之下。','Fili hominis, leva oculos ad caelum. Quotquot vides sidera, sub sceptro eius sunt.'],
      ['尘土问道，何处是我的家乡？风回答说，旌旗落在何处，你便落在何处。','Pulvis dixit, “Ubi est patria mea?” Et ventus respondit, “Ubi vexillum cadet, ibi et tu cades.”'],
      ['先行的要为后来的人立碑，后来的人要在碑上刻先行者的名。','Qui praecedunt lapidem sequentibus statuant. Qui sequuntur nomina priorum in eo incidant.'],
      ['地的尽头，乃是奉差遣之人起誓的地方。','Fines terrae sunt locus ubi missi iurant.'],
      ['不可对深渊说，我是孤身来的。你额上有祂的印。','Ne dixeris abysso, “Solus veni.” Signum enim eius in fronte tua est.'],
      ['帝皇量海，用祂的掌。祂量群星之间的路，用忠仆的年日。','Imperator mare palma sua metitur, iter autem inter sidera diebus servorum fidelium.']
    ],
    '悔罪':[
      ['你以灰蒙头，岂能遮住那鉴察人心的眼？','Num cinis quo caput tegis oculum celare potest eius qui corda scrutatur?'],
      ['认罪的口已近祭坛，偿债的手却已触着祭坛了。','Os confitentis prope altare est. Manus autem solventis iam altare tangit.'],
      ['你若向弟兄借了血，就不可拿眼泪偿还。','Si sanguinem a fratre mutuum accepisti, ne lacrimis reddideris.'],
      ['谁能叫昨日的箭归入囊中？你当往它所落之处去。','Quis sagittam hesternam in pharetram revocare potest? Vade quo cecidit.'],
      ['罪在暗中长大，及至见光，便称那光为残忍。','Peccatum in tenebris crescit. Ubi lucem videt, eam crudelem vocat.'],
      ['祂从尘土中扶起我，我掌中仍握着绊倒人的石头。','De pulvere me levavit, et adhuc in manu mea erat lapis offensionis.']
    ],
    '机魂':[
      ['炉中的铁默然无声，直等锤子落下，才应了一声“阿们”。','Ferrum in fornace tacebat. Cum malleus super illud cecidisset, respondit, “Amen.”'],
      ['不要轻看最小的齿。大轮的行止，也在它手中。','Noli minimum dentem contemnere. Etiam rotae magnae motus et quies in eius manu sunt.'],
      ['有耳的，当听铁在断裂以先所发的叹息。','Qui aures habet audiat gemitum ferri antequam frangatur.'],
      ['你膏立了君王，也当膏那为君王负轭的机轴。','Regem unxisti. Unge etiam axem qui iugum regis portat.'],
      ['人有骨髓，机有圣油。二者倾在地上，地都记念。','Homini medulla, machinae oleum sacrum. Cum utrumque in terram effunditur, terra utriusque meminit.'],
      ['匠人归于尘土，手中所作的，仍以他的声音赞美万机之神。','Artifex in pulverem redit. Opus manuum eius adhuc voce ipsius Deum Machinarum laudat.']
    ],
    '肃清':[
      ['你剪去毒枝，为何仍在根旁浇水？','Ramos venenatos amputasti. Cur adhuc radices rigas?'],
      ['火临到书卷，字就消灭。火临到人心，字才显明。','Igne ad librum admoto litterae pereunt. Igne ad cor admoto litterae apparent.'],
      ['莫问豺狼披的是谁的衣裳。先数一数羊圈中少了谁。','Ne quaesieris cuius veste lupus indutus sit. Primum numera oves et vide quae desit.'],
      ['持火把的，当先看一看自己的影子。','Qui facem fert umbram suam primum aspiciat.'],
      ['毒蛇虽死，牙中尚有毒。你不可拾来，挂在儿女的颈项上。','Etiam mortua serpente venenum in dentibus manet. Ne eos collo filiorum tuorum suspenderis.'],
      ['凡把城门的钥匙交给仇敌的，虽未拔刀，也与流人血的同罪。','Qui claves urbis hosti tradit, etsi gladium non strinxit, eandem culpam habet ac qui sanguinem fudit.']
    ],
    '虔信':[
      ['诸天熄灭的时候，祂的宝座仍有光。','Cum caeli exstinguuntur, thronus eius adhuc lucet.'],
      ['你问帝皇何时垂听。祂赐你气息以先，已听见你的呼求。','Quaeris quando Imperator te exaudiat. Priusquam tibi spiritum daret, clamorem tuum audivit.'],
      ['若只在白昼认得祂的光，你的信在哪里呢？','Si luce diei tantum lumen eius agnoscis, ubi est fides tua?'],
      ['愚人向星辰求兆头，掌舵的只仰望泰拉那一盏灯。','Stultus signa a sideribus petit. Gubernator unam Terrae lucernam suspicit.'],
      ['祂坐在黄金之上，所受的供物却是血。','Super aurum sedet. Sanguis autem est munus quod accipit.'],
      ['口不能言的，尚可以脚步朝圣。脚不能行的，尚可以心。','Qui loqui nequit pedibus peregrinatur. Qui ambulare nequit corde peregrinatur.']
    ],
    '殉道':[
      ['祭坛问灯，你的油在哪里？灯说，在你所见的光里。','Altare lucernam interrogavit, “Ubi est oleum tuum?” Et illa dixit, “In lumine quod vides.”'],
      ['一粒麦子落在兵甲之间，明年谁来收割呢？','Granum tritici inter arma cecidit. Quis anno proximo metet?'],
      ['埋葬义人的土有福了，因末日点名的时候，必有人从其中应声。','Beata terra quae iustum tegit. Novissimo enim die, cum nomina recitabuntur, aliquis ex ea respondebit.'],
      ['不要将膏油尽数留给死者。明日赴死的人，今日就在你们中间。','Ne omne unguentum mortuis servaveritis. Qui cras morientur hodie in medio vestrum sunt.'],
      ['殉道者既无坟墓，祂就使万座圣堂作他的碑。','Cum martyr sepulcrum non haberet, Imperator decem milia templorum monumentum eius fecit.'],
      ['他们取去了我的舌头。看哪，我的血在石上作见证。','Linguam mihi abstulerunt. Ecce sanguis meus in lapide testimonium perhibet.']
    ],
    '审判':[
      ['你称弟兄的罪，可曾称过手中的砝码？','Culpam fratris tui appendis. Num et pondus quod manu tenes appendisti?'],
      ['人看印上的鹰，帝皇看按印的手。','Homo aquilam sigilli videt. Imperator manum quae sigillum imprimit.'],
      ['坐在审判席上的，当记得自己的名字也在册上。','Qui pro tribunali sedet meminerit nomen suum quoque in libro scriptum esse.'],
      ['不可因死人缄默，就把他的缄默记作认罪。','Ne silentium mortui pro confessione scripseris.'],
      ['你在众人面前折断了笔。那写在天上的，谁能涂抹呢？','Calamum coram omnibus fregisti. Quis autem delebit quae in caelo scripta sunt?'],
      ['天平的两端都盛满了血，愚人因它平了，便说这是公义。','Utraque lanx sanguine plena est. Stultus, quia paria sunt pondera, dicit, “Haec est iustitia.”']
    ]
  };
  const waxes = {
    '朱红':['#470f0d','#951c18','#d14f34','#ffad78'],
    '墨绿':['#092b25','#155243','#349174','#99d4a3'],
    '靛蓝':['#0d1b40','#253c76','#5072ac','#b1c9f1'],
    '琥珀':['#5b2707','#a9540d','#e99b30','#ffdc82'],
    '紫晶':['#2d102b','#602253','#a34989','#e693ba']
  };
  const arms = { '审判庭圣印':'ordo','齿轮机魂':'cog','宝剑与月桂':'blade','星炬罗盘':'star','圣杯':'chalice' };
  const allVerses=Object.values(vows).flat();
  const formats=['中拉对照','拉丁碑铭','中文竖排'];
  function inscriptionLines(ctx,text){
    if(!text)return [];
    const lines=[];
    let line='';
    // An entire Latin word may be set a little narrower, but its ending and
    // punctuation should never be stranded on the next line of the ribbon.
    for(const word of text.split(' ')){
      const candidate=line?line+' '+word:word;
      if(line && ctx.measureText(candidate).width>184){
        lines.push(line);
        line='';
      }
      if(ctx.measureText(word).width>258){
        const pieces=dispatchLines(ctx,word,185);
        line=pieces.pop();
        lines.push(...pieces);
      }else line=line?line+' '+word:word;
    }
    if(line)lines.push(line);
    return lines;
  }
  registry.seal = {
    verses:theme=>(vows[theme]||allVerses).map(pair=>pair[0]),
    fields:[
      {id:'theme',label:'箴言主题',options:Object.keys(vows)},
      {id:'format',label:'纸带排版',options:formats,noRandom:true,default:formats[0]},
      {id:'verse',label:'选读箴言',options:[]},
      {id:'oath',label:'自拟箴言（优先采用）',type:'text',maxLength:84,placeholder:'留空采用上方箴言，最多 84 字'},
      {id:'latin',label:'自拟拉丁题辞（选填）',type:'text',maxLength:220,placeholder:'自拟中文时可在此附拉丁文'},
      {id:'wax',label:'封蜡',options:Object.keys(waxes),default:'朱红'},
      {id:'arms',label:'印模',options:Object.keys(arms),default:'宝剑与月桂'},
      {id:'paper',label:'纸带',options:['旧羊皮纸','象牙笺','焦边旧纸'],default:'旧羊皮纸'}
    ],
    generate(v,locked={}) {
      const verse=(vows[v.theme]||allVerses).find(pair=>pair[0]===v.verse);
      const oath = locked.oath || v.oath;
      const builtIn = oath ? allVerses.find(pair=>pair[0]===oath) : verse || pick(vows[v.theme]||allVerses);
      const latin = locked.oath ? locked.latin || builtIn?.[1] : v.latin || builtIn?.[1];
      const rows = [{id:'oath',label:'箴言',text:oath || builtIn[0],hero:true,bind:['latin']}];
      if(latin) rows.push({id:'latin',label:latin===builtIn?.[1]?'拉丁文':'拉丁题辞',text:latin,noLock:true});
      return rows.concat([
        {id:'format',label:'纸带排版',text:latin ? v.format||formats[0] : formats[2],noLock:true},
        {id:'arms',label:'印模',text:v.arms || pick(Object.keys(arms))},
        {id:'wax',label:'封蜡',text:v.wax || pick(Object.keys(waxes))},
        {id:'paper',label:'纸带',text:v.paper || pick(['旧羊皮纸','象牙笺','焦边旧纸'])}
      ]);
    },
    draw(canvas, values) {
      const inscription=!!values.latin && values.format===formats[1];
      const chinese=inscription?'':values.oath.replace(/[\r\n]+/g,'　');
      // Keep clauses on separate columns whenever possible. Read right to left.
      const sentences=chinese.match(/[^。！？]+[。！？]?[”’]?/gu)||[];
      const parts=sentences.length>1 && sentences.every(s=>Array.from(s).length<=14)
        ?sentences:chinese.match(/[^，。！？、；]+[，。！？、；]?[”’]?/gu)||[];
      const letters=Array.from(chinese);
      const count=Math.max(1,Math.ceil(letters.length/14));
      const length=Math.ceil(letters.length/count);
      const split=parts.join('')===chinese && parts.length>1 && parts.length<=4 && parts.every(p=>Array.from(p).length<=14);
      const columns=split?parts.map(p=>Array.from(p)):Array.from({length:count},(_,i)=>letters.slice(i*length,(i+1)*length));
      const cols=columns.length;
      const rows=Math.max(...columns.map(col=>col.length));
      const size = Math.min(39,Math.floor(181/cols)-3);
      const latinFont=(inscription?'bold 23px':'italic bold 18px')+' Georgia,"Times New Roman",serif';
      const measure=canvas.getContext('2d');
      measure.font=latinFont;
      const showLatin=values.latin && values.format!==formats[2];
      const clean=showLatin?values.latin.replace(/\s+/g,' ').trim():'';
      const latin=inscriptionLines(measure,inscription?clean.toUpperCase():clean);
      const advance=inscription?32:23;
      const space=latin.length ? latin.length*advance+38 : 0;
      const height=inscription?Math.max(655,480+space):Math.max(670,438+rows*(size+4))+space;
      canvas.width=960;canvas.height=height*2;
      const c = canvas.getContext('2d');
      c.scale(2,2);
      const [dark,mid,light,shine] = waxes[values.wax] || waxes['朱红'];
      const stock = {'旧羊皮纸':'vellum','象牙笺':'ivory','焦边旧纸':'ash'}[values.paper] || 'vellum';
      const palette = dispatchPalette(stock);
      const line = (x,y,x2,y2,tone,w=1) => {
        c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=w;c.strokeStyle=tone;c.stroke();
      };
      // An offset second ribbon, then the inscribed strip with a swallowtail.
      function ribbon(x,top,width,length,angle,front) {
        c.save();c.translate(x,top);c.rotate(angle);
        const p = new Path2D();
        p.moveTo(0,0);p.lineTo(width,0);
        for(let y=8;y<length;y+=6) p.lineTo(width+1.8*Math.sin(.051*y)+Math.cos(.093*y),y);
        p.lineTo(width,length);p.lineTo(width*.52,length-51);p.lineTo(0,length-4);
        for(let y=length-6;y>0;y-=7) p.lineTo(1.5*Math.sin(.063*y)+Math.cos(.076*y),y);
        p.closePath();
        c.shadowColor='#21100099';c.shadowBlur=15;c.shadowOffsetX=5;c.shadowOffsetY=8;
        c.fillStyle='#97632c';c.fill(p);c.shadowColor='transparent';
        c.clip(p);paintDispatchPaper(c,stock,width,length);
        const shade=c.createLinearGradient(0,0,width,0);
        ['#481c0890','#67310013','#ffefc033','#58260710','#57230695'].forEach((tone,i)=>shade.addColorStop(i/4,tone));
        c.fillStyle=shade;c.fillRect(0,0,width,length);
        for(const a of [12,16,width-12,width-16])line(a,6,a,length,palette.red,a===12||a===width-12?2:1);
        if(!front){
          c.fillStyle='#3d160733';c.fillRect(0,0,width,length);
          for(let j=120;j<length-75;j+=22)line(24,j,width-24,j,palette.gold,1);
        }
        c.restore();
      }
      ribbon(160,171,153,height-233,Math.min(.13,123/(height-233)),false);
      ribbon(121,174,238,height-203,-.011,true);
      c.save();c.translate(241,309);c.rotate(-.011);
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=palette.red;c.font='bold 14px Georgia,serif';c.fillText('✦   IMPERATOR   ✦',0,0);
      line(-85,15,85,15,palette.gold,1.5);
      if(latin.length){
        c.fillStyle=palette.red;c.font=latinFont;
        const inset=inscription?(height-441-space)/2:0;
        latin.forEach((s,i)=>c.fillText(s.trim(),0,inset+40+i*advance,189));
        const y=space+inset+5;
        line(-87,y,-11,y,palette.gold,1.3);line(11,y,87,y,palette.gold,1.3);
        c.fillText('✦',0,y);
      }
      const available=height-438-size-space;
      const pitch=Math.min(size+9,available/Math.max(1,rows-1));
      c.font='bold '+size+'px "KaiTi","STKaiti","SimSun",serif';
      columns.forEach((column,j)=>column.forEach((ch,i)=>{
        const x=((cols-1)/2-j)*(size+7);
        const y=space+30+size/2+(available-(rows-1)*pitch)/2+i*pitch;
        c.fillStyle=/[，。！？、·]/.test(ch)?palette.red:palette.ink;
        c.fillText(ch,x,y,size);
      }));
      c.restore();
      c.save();c.translate(240,158);
      const wax = new Path2D();
      for(let i=0;i<=360;i++){
        const a=i*Math.PI/180, r=135+6*Math.sin(5*a)+3*Math.cos(9*a)+2*Math.sin(17*a)+1.8*Math.cos(31*a);
        wax.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      wax.closePath();
      const shell=c.createRadialGradient(-24,-32,24,0,0,145);
      [mid,dark,mid,light,mid,dark].forEach((tone,i)=>shell.addColorStop([0,.6,.73,.83,.92,1][i],tone));
      c.shadowColor='#26090088';c.shadowBlur=18;c.shadowOffsetY=12;
      c.fillStyle=shell;c.fill(wax);c.shadowColor='transparent';
      const center=c.createLinearGradient(-66,-94,69,103);
      center.addColorStop(0,dark);center.addColorStop(.55,mid);center.addColorStop(1,light);
      const ring=(r,w,tone,fill)=>{
        c.beginPath();c.arc(0,0,r,0,Math.PI*2);if(fill){c.fillStyle=fill;c.fill()}
        c.strokeStyle=tone;c.lineWidth=w;c.stroke();
      };
      ring(115,4,dark,center);ring(111,2,shine);ring(96,3,dark);ring(94,1.7,light);
      for(let j=0;j<60;j++){
        c.rotate(Math.PI/30);line(0,100,0,j%5===0?109:105,shine,j%5===0?2.8:1.6);
      }
      c.scale(2.12,2.12);
      c.shadowColor=dark;c.shadowOffsetY=3;c.shadowBlur=3;
      dispatchArms(c,arms[values.arms],{ink:shine,red:light,gold:dark,cream:mid},true);
      c.restore();
    }
  };
})();
