(() => {
  'use strict';
  const registry = window.ImperialTools ||= {};
  const pick = list => list[Math.floor(Math.random() * list.length)];
  const texts = [
    '致守港长官，黎明前将第三泊位腾空。归航舰只不在名册上。切勿准许船员下船。',
    '救难信标还在唱赞美诗。我们已经把整座教堂拆了，歌声来自地基以下。',
    '申请立即撤离。地表所有时钟已停止，只有死人腕上的计时器还在走。',
    '第六连尚未失守。若收到以我名义发出的投降命令，务必查验发讯日期。',
    '请转告总督，收税舰队将于昨日抵达。上一次欠缴的部分，请以人力补足。',
    '停止一切打捞。残骸外壳上刻有本舰的名字，船员名册也与我们完全一致。'
  ];
  const visions = ['一串长满牙齿的钥匙','窗外有第二个太阳','三个孩子在数棺材','从手心升起的黑色潮水',
    '一座倒悬的钟楼','皇座前的灯忽然熄灭','披甲的圣者背过身去','自己的声音在远处求救','每一面镜子都在下雨'];
  // Work on Unicode characters, leaving line and sentence boundaries for the reader.
  function distort(text, level, mode) {
    if (!level) return text;
    const chars = Array.from(text);
    const positions = chars.map((ch,i) => /[\p{L}\p{N}]/u.test(ch) ? i : -1).filter(i => i >= 0);
    if (!positions.length) return text + '〔杂音〕';
    const count = Math.max(1, Math.round(positions.length * [0,.065,.16,.32][level]));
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
      if (action === '异象侵入' && images++ < level + 1) return '〔' + pick(visions) + '〕';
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
      const message = locked.original || v.message || pick(texts);
      const level = Math.max(levels.indexOf(v.intensity),0);
      const station = v.source || pick(['十四号星语唱诗班','圣徒之眠轨道站','远征舰队前哨','始发地不明','赤道大教堂','已注销的中继站']);
      return [
        {id:'title',label:'电文编号',text:'AST · '+String(Math.floor(Math.random()*100000)).padStart(5,'0')+' / '+pick(['甲','乙','丙','丁']),hero:true},
        {id:'source',label:'发讯地',text:station},
        {id:'quality',label:'接收状态',text:level ? levels[level]+' · '+v.noise : '讯号清晰',noLock:true},
        {id:'received',label:'译电',text:distort(message,level,v.noise),noLock:true},
        {id:'post',label:'译员批注',text:level ? pick(['最后一段由两名唱诗者分别誊写，互有出入。','收讯早于发讯。双方历法有待校核。','请勿让当值译员再次听取同一段讯息。','唱诗班缺员。未校之处按听写原样留存。']) : '复诵两次，核对无误。',noLock:true},
        {id:'original',label:'原始讯息',text:message,secret:true}
      ];
    }
  };
  const vows = {
    '守护':['我立于门前，直到最后一名同袍归队。','以血肉为盾，以忠诚为墙。','吾之所守，寸土不失。','星火尚存，我便守夜。'],
    '远征':['群星尽处，亦有吾等足迹。','纵使归路断绝，圣旗仍向前。','每踏过一片灰烬，便为帝皇收复一寸国土。','披甲时不问归期，举剑时不问敌数。'],
    '悔罪':['愿此身偿清昨日之债。','我以缄默领罪，以余生作答。','旧名已付火中，唯誓言长存。','不求宽恕，惟求再尽一次职责。'],
    '机魂':['齿轮相契，圣油常温。','愿每一次脉动皆合万机之律。','以祭油护其躯，以祷声安其灵。','存其铭文，守其机密，续其不息之轮。'],
    '肃清':['吾心如明镜，异端无所遁形。','不因恐惧沉默，不因怜悯动摇。','在黑暗中燃起灯火，在谎言中寻获真相。','伪誓者当惧，持炬者无眠。']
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
      {id:'oath',label:'自拟誓言',type:'text',maxLength:48,placeholder:'留空按誓约生成，最多 48 字'},
      {id:'theme',label:'誓约',options:Object.keys(vows)},
      {id:'wax',label:'封蜡',options:Object.keys(waxes),default:'朱红'},
      {id:'arms',label:'印模',options:Object.keys(arms),default:'宝剑与月桂'},
      {id:'paper',label:'纸带',options:['旧羊皮纸','象牙笺','焦边旧纸'],default:'旧羊皮纸'}
    ],
    generate(v,locked) {
      const theme = v.theme || pick(Object.keys(vows));
      return [
        {id:'oath',label:'誓言',text:locked.oath || v.oath || pick(vows[theme]),hero:true},
        {id:'arms',label:'印模',text:v.arms || pick(Object.keys(arms))},
        {id:'wax',label:'封蜡',text:v.wax || pick(Object.keys(waxes))},
        {id:'paper',label:'纸带',text:v.paper || pick(['旧羊皮纸','象牙笺','焦边旧纸'])}
      ];
    },
    draw(canvas, values) {
      const letters = Array.from(values.oath);
      const cols = Math.max(1,Math.ceil(letters.length/14));
      const rows = Math.ceil(letters.length/cols);
      const size = Math.min(42,Math.floor(166/cols));
      const height = Math.max(670,438+rows*(size+4));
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
      const available=height-438-size;
      const pitch=Math.min(size+9,available/Math.max(1,rows-1));
      c.font='bold '+size+'px "KaiTi","STKaiti","SimSun",serif';
      letters.forEach((ch,i)=>{
        const x=((cols-1)/2-Math.floor(i/rows))*(size+5);
        const y=30+size/2+(available-(rows-1)*pitch)/2+(i%rows)*pitch;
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
