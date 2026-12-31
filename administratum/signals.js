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
  // The Latin and the vernacular are one oath. Never draw them from separate pools.
  const vows = {
    '守护':[
      ['他们要从这道门里往外走，担架得横着抬。帝皇在上，我若守不住整座城，至少守住这么宽的一条路。','Hac porta efferentur saucii, lecticis transversis. Teste Imperatore, si totam urbem servare non potero, viam saltem tam latam defendam.'],
      ['城楼上只剩我一个人时，我也要照常敲钟。地下室里还有孩子，靠这钟声数着白昼。','Etiam solus in turri campanam more solito pulsabo. In cellis subterraneis pueri adhuc sonitu eius dies numerant.'],
      ['我把盾上的名字一个个念给你听。每念完一个，你就往后退一步。等你退到河对岸，我再收盾。','Nomina in scuto meo tibi recitabo. Ad singula nomina pedem refer. Ubi ad alteram ripam perveneris, tum demum scutum deponam.'],
      ['愿帝皇记得今夜替我守过一更的人。我答应过他，明早交班时，要亲手把这把钥匙交还给他儿子。','Meminerit Imperator eius qui hac nocte pro me vigilavit. Promisi me cras prima luce, mutatis vigiliis, hanc clavem filio eius mea manu redditurum esse.'],
      ['这盏灯原是给活人引路的。只要还有一具同袍的尸首留在城外，我就给灯里添油。','Lucerna haec vivis viam monstrabat. Quamdiu vel unum corpus commilitonis extra muros iacebit, oleum lucernae addam.']
    ],
    '远征':[
      ['我从故乡带来一捧土，缝进军旗的下摆。待此旗在异星展开，愿帝皇的疆土也随之长出一掌。','Pugnum terrae patriae in imam vexilli oram insui. Ubi hoc vexillum sub alieno sole explicabitur, fines Imperatoris palmo crescant.'],
      ['船一离港，我就把归程的船钱交给舵手。请他再向前多送我一程，送到星图上墨迹尽头。','Simul ac navis e portu solvet, naulum reditus gubernatori dabo. Rogabo ut me longius vehat, ad extremas usque lineas tabulae siderum.'],
      ['我们第一次渡海，团里还有三千人。下一次渡海，我要把三千个名字都带到对岸去。','Cum primum mare traiecimus, tria milia militum in cohorte erant. Cum iterum traiciemus, tria milia nominum ad alteram ripam feram.'],
      ['此剑受封于泰拉的尘土之上。等我再把它插进土里，那颗星也该有一座供奉帝皇的祭坛了。','Hic gladius in pulvere Terrae consecratus est. Cum eum rursus in humum defigam, in illo quoque orbe ara Imperatori sacra stabit.'],
      ['若我死在航程中，便把我的骨灰装进报时的沙漏。这样，舰队每前进一小时，我也随它走了一小时。','Si in itinere mortuus ero, cineres meos in horologium arenarium infundite. Ita singulis horis quibus classis procedet, ego quoque cum ea procedam.']
    ],
    '悔罪':[
      ['我曾在点名时替一个逃兵答到。自今日起，凡有人叫出他的名字，无论派什么差事，我都应声出列。','Cum nomina recitarentur, pro desertore respondi. Ab hodierno die, quotiens nomen eius recitabitur, quodcumque erit officium, respondebo et ex ordine procedam.'],
      ['我用这只手在判词上盖了印。请把铲子也交到这只手里，刑场上还欠七个人七座坟。','Hac manu sententiae sigillum impressi. Date eidem manui rutrum. Septem hominibus in loco supplicii septem sepulcra debeo.'],
      ['上一次敌人冲进来，我抢先关了闸。今后每逢撤退，我要站在闸外，等里面的人动手。','Hostibus irruentibus portam ante tempus clausi. Posthac, quotiens cedemus, extra portam stabo, donec qui intus erunt eam claudant.'],
      ['愿帝皇准我再活到黎明。我还有一封家书要写，这一回，我会把那孩子真正的死法告诉他母亲。','Concedat mihi Imperator ut ad lucem vivam. Adhuc epistulam scribere debeo. Hac vice matri dicam quo modo filius eius vere perierit.'],
      ['我刮掉了石碑上的一个名字。纵使凿子磨短到指甲那么长，我也要把那个名字重新刻上去。','Unum nomen e lapide erasi. Etiamsi scalprum ad unius unguis longitudinem detritum erit, illud nomen rursus incidam.']
    ],
    '机魂':[
      ['老伙计，你替我弟弟挡过两回弹片。我发誓，等这场仗打完，我亲手替你把每一处凹痕敲平。','Vetus amice, bis fratrem meum a fragmentis ferri texisti. Bello confecto, quidquid in te ictibus depressum est, mea manu malleo exaequabo. Hoc tibi iuro.'],
      ['我拆下的第一颗铆钉，必在最后归回原位。愿机魂认得我这双手，一如我认得它运转时的嗓音。','Primum clavum quem extraxero ultimum in locum suum restituam. Agnoscat spiritus machinae manus meas, sicut ego vocem eius agnosco.'],
      ['灯油只够一夜，圣油也只够一夜。愿我摸黑也能找准每一个轴承，让你的轮子一直转到天明。','Oleum lucernae uni nocti sufficit, item oleum sacrum. Utinam etiam in tenebris omnes sedes in quibus axes volvuntur reperiam, ut rotae tuae ad lucem usque vertantur.'],
      ['炉火熄灭之前，我要把师父传给我的最后一道祷文刻在炉门内侧。下一个点火的人会读到它。','Antequam ignis exstinguatur, ultimam precem quam magister mihi tradidit in interiore parte ianuae fornacis incidam. Qui proximus ignem accendet eam leget.'],
      ['凡从你身上卸下的铜与铁，我都要按分量记在账上。等到铸造新钟那天，教堂里也能听见你的声音。','Quidquid aeris ferrique tibi detraxero, pondere in tabulas referam. Cum nova campana fundetur, etiam in templo vox tua audietur.']
    ],
    '肃清':[
      ['我把自己的名字写在搜查令的第一行。等全城的门都敲过一遍，请诸位随我回家，查最后一户。','Nomen meum in primo versu mandati scripsi. Ubi ad omnes urbis fores pulsaverimus, domum me sequimini et ultimam domum perscrutamini.'],
      ['我要把证人带到审判席前，纵使只剩一人，纵使那人要指认的是我的亲兄弟。','Testes ad tribunal adducam, etiamsi unus tantum supererit, etiamsi is fratrem meum accusaturus erit.'],
      ['我曾教他们逐字背诵经文。如今他们往里添了一句。帝皇在上，我要找出最先开口教这句话的人。','Eos sacra verba ad verbum recitare docui. Nunc unam sententiam addiderunt. Teste Imperatore, inveniam eum qui primus eam docuit.'],
      ['每烧掉一本禁书，我便在册上记下装订匠的姓氏。总有一天，我会沿着这根线找到他的作坊。','Quotiens librum vetitum comburam, nomen gentilicium eius qui librum ligavit in tabulas referam. Aliquando hoc filo ductus officinam eius inveniam.'],
      ['请在我的佩剑上系一根白线。此案未审结之前，我若拔剑，愿这根断线也能出庭作证。','Album filum gladio meo alligate. Si ante finem iudicii gladium strinxero, ipsum filum ruptum in iudicio testimonium dicat.']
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
  registry.seal = {
    fields:[
      {id:'oath',label:'自拟誓言',type:'text',maxLength:84,placeholder:'留空抽取中拉双语誓词，最多 84 字'},
      {id:'latin',label:'自拟拉丁题辞（选填）',type:'text',maxLength:220,placeholder:'自拟中文时可在此附拉丁文'},
      {id:'theme',label:'誓约',options:Object.keys(vows)},
      {id:'wax',label:'封蜡',options:Object.keys(waxes),default:'朱红'},
      {id:'arms',label:'印模',options:Object.keys(arms),default:'宝剑与月桂'},
      {id:'paper',label:'纸带',options:['旧羊皮纸','象牙笺','焦边旧纸'],default:'旧羊皮纸'}
    ],
    generate(v,locked={}) {
      const theme = v.theme || pick(Object.keys(vows));
      const oath = locked.oath || v.oath;
      const builtIn = oath ? Object.values(vows).flat().find(pair=>pair[0]===oath) : pick(vows[theme]);
      const latin = locked.oath ? locked.latin || builtIn?.[1] : v.latin || builtIn?.[1];
      const rows = [{id:'oath',label:'誓言',text:oath || builtIn[0],hero:true,bind:['latin']}];
      if(latin) rows.push({id:'latin',label:latin===builtIn?.[1]?'拉丁誓文':'拉丁题辞',text:latin,noLock:true});
      return rows.concat([
        {id:'arms',label:'印模',text:v.arms || pick(Object.keys(arms))},
        {id:'wax',label:'封蜡',text:v.wax || pick(Object.keys(waxes))},
        {id:'paper',label:'纸带',text:v.paper || pick(['旧羊皮纸','象牙笺','焦边旧纸'])}
      ]);
    },
    draw(canvas, values) {
      const letters = Array.from(values.oath);
      const cols = Math.max(1,Math.ceil(letters.length/15));
      const rows = Math.ceil(letters.length/cols);
      const size = Math.min(39,Math.floor(181/cols)-3);
      const latinFont='italic bold 17px Georgia,"Times New Roman",serif';
      const measure=canvas.getContext('2d');
      measure.font=latinFont;
      const latin=values.latin ? dispatchLines(measure,values.latin,187) : [];
      const space=latin.length ? latin.length*21+38 : 0;
      const height = Math.max(670,438+rows*(size+4))+space;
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
      ribbon(160,171,153,height-233,.13,false);
      ribbon(121,174,238,height-203,-.011,true);
      c.save();c.translate(241,309);c.rotate(-.011);
      c.textAlign='center';c.textBaseline='middle';
      c.fillStyle=palette.red;c.font='bold 12px Georgia,serif';c.fillText('✦   IMPERATOR   ✦',0,0);
      line(-85,15,85,15,palette.gold,1.5);
      if(latin.length){
        c.fillStyle=palette.red;c.font=latinFont;
        latin.forEach((s,i)=>c.fillText(s.trim(),0,38+i*21,189));
        const y=space+5;
        line(-87,y,-11,y,palette.gold,1.3);line(11,y,87,y,palette.gold,1.3);
        c.fillText('✦',0,y);
      }
      const available=height-438-size-space;
      const pitch=Math.min(size+9,available/Math.max(1,rows-1));
      c.font='bold '+size+'px "KaiTi","STKaiti","SimSun",serif';
      letters.forEach((ch,i)=>{
        const x=((cols-1)/2-Math.floor(i/rows))*(size+5);
        const y=space+30+size/2+(available-(rows-1)*pitch)/2+(i%rows)*pitch;
        c.fillStyle=/[，。！？、·]/.test(ch)?palette.red:palette.ink;
        c.fillText(ch,x,y,size);
      });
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
