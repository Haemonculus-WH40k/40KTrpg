(() => {
  'use strict';
  const registry = window.ImperialTools ||= {};
  const pick = items => items[Math.floor(Math.random() * items.length)];
  const serial = digits => String(Math.floor(Math.random() * 10 ** digits)).padStart(digits, '0');
  const input = (id, label, placeholder, maxLength = 48) => ({ id, label, type: 'text', placeholder, maxLength });
  const select = (id, label, options) => ({ id, label, options });
  const row = (id, label, text) => ({ id, label, text });
  const title = (label, text) => ({ ...row('title', label, text), hero: true });
  const secret = (label, text) => ({ ...row('secret', label, text), secret: true });

  // 锁住回执中的任一条款，重掷时也沿用与它配套的办理办法。
  function pinned(rows, locked, keys) {
    for (const key of keys) {
      if (!locked[key]) continue;
      const match = rows.find(r => Array.isArray(r[key]) ? r[key].includes(locked[key]) : r[key] === locked[key]);
      if (match) return match;
    }
  }

  const citizens = [
    '尤利安·克罗', '玛尔塔·维恩', '弗拉维乌斯·凯尔', '塞芙琳·多恩',
    '卢修斯·格雷', '阿格妮丝·维拉', '伊萨克·赫尔', '米拉·科瓦',
    '萨宾娜·瓦尔', '约纳·斯塔尔', '卡西安·罗', '维克多·萨恩'
  ];
  const desks = [
    {
      office: '军务部补给署', applicant: '第七十一步兵团第三连',
      memo: ['申领一百二十双同一尺码的左脚军靴', '补领战壕排水泵及配套祷文', '把误发的礼炮弹换成穿甲弹'],
      secret: '库房里有两套账。红皮那本交给巡视官，黑皮那本记着东西究竟运到了哪儿。'
    },
    {
      office: '星港调度处', applicant: '巡礼船“漫长恩典”号',
      memo: ['准许本船在检疫锚地接收淡水', '续租四号泊位十二个标准时', '借用拖船将一座失控的圣像拖离航道'],
      secret: '值班员把本件夹进了明日的离港名单。名单上还有一艘三十年前就已经解体的船。'
    },
    {
      office: '帝国文书局户籍科', applicant: '下巢第九居住区户籍员',
      memo: ['撤销对仍在当班的三名工人的死亡登记', '给同名的两百名新生儿增补识别尾码', '把第八层棚户从锅炉设备清册转入户籍册'],
      secret: '经手人请来访者走后门。正门那台机仆只许户籍无误的人进来更正户籍。'
    },
    {
      office: '什一税核算处', applicant: '格伦矿区征收官署',
      memo: ['抵扣上季重复征收的三车矿砂', '将一万只空弹壳折抵本期金属配额', '把矿井塌方造成的减产记在上一任主管名下'],
      secret: '一张描图纸夹在税册里。两份本应相隔一年的盘点签字，连墨水污点都严丝合缝。'
    },
    {
      office: '机械修会维修所', applicant: '圣卡狄乌斯铸造区夜班工头',
      memo: ['为拒绝开门的货梯安排一次安抚仪式', '准予拆用二号锅炉的完好零件', '调派一名能读懂旧式故障灯的技术神甫'],
      secret: '维修所来人打听是谁写的申请。他们相信有一台机魂已经学会代替操作员填表。'
    }
  ];
  const priorities = ['例行公文', '限期办理', '战时急件'];
  const decisions = [
    {
      title: '准予照办', papers: '手续齐全',
      reason: '正副本相符，额度尚有结余，签发人的任期也尚未结束。三件事同时成立，准予办理。',
      time: ['十二个工作日内签发', '三个工作日内签发', '本班次结束前签发'],
      next: '凭盖印正本到执行窗口办理。办结后交回副联，正本留作证明副联已经交回的凭据。'
    },
    {
      title: '附条件核准', papers: '手续齐全',
      reason: '申请本身合规，但本期配额已预留给别处。准许借用下期额度，须由申请单位承担差额。',
      time: ['七个工作日内出具借额单', '两个工作日内出具借额单', '两小时内出具借额单'],
      next: '请主管在借额单上签押，凭单执行。下期配额将照数扣除，届时不得以配额不足为由重复申请。'
    },
    {
      title: '退回补印', papers: '缺担保人印玺',
      reason: '担保人签了名，却未给这个名字盖印。本署无权判断他本人是否同意由自己担保。',
      time: ['三十日内补印，逾期撤件', '五日内补印，逾期撤件', '本班次内补印，逾期撤件'],
      next: '携原件找担保人加盖印玺，送回原窗口。收件号保留，补印前不得执行。'
    },
    {
      title: '正本待验', papers: '仅有副本',
      reason: '副本上的“与正本相符”清晰可辨。为核实这行字，须见正本。',
      time: ['收齐正本后十日内复核', '收齐正本后两日内复核', '收齐正本后一小时内复核'],
      next: '递交正本或由原签发机关送来核验回执。等待期间不计入办结时限，本回执不能代替许可。'
    },
    {
      title: '封存待查', papers: '封印不符',
      reason: '封蜡上的双头鹰朝向与存样相反。究竟是蜡模刻反了，还是案卷放反了，须由稽核员认定。',
      time: ['二十日内移交稽核员', '次日移交稽核员', '即刻移交值勤稽核员'],
      next: '原件就地封存，暂停执行。申请人须留下可供传唤的地址。移交时限不含调查所需时间。'
    },
    {
      title: '驳回重复申报', papers: '已有同号旧案',
      reason: '同一收件号下已有一案。按规定，先登记者为正件，先送达者如未先登记，仍作后件处理。',
      time: ['五个工作日内退还附件', '次日退还附件', '当场退还附件'],
      next: '本件结案，不再执行。若原案与本件无关，请先向编号科申请证明两份相同的号码各不相同。'
    }
  ];

  registry.petition = {
    fields: [
      input('memo', '申请内容', '例如补领一个班的防毒面具', 80),
      input('applicant', '申请人或单位', '留空按受理部门拟定'),
      select('office', '受理部门', desks.map(d => d.office)),
      select('papers', '随件材料', [...new Set(decisions.map(d => d.papers))]),
      select('priority', '公文缓急', priorities)
    ],
    generate(v = {}, locked = {}) {
      const desk = pinned(desks, locked, ['office', 'memo', 'applicant', 'secret']) ||
        desks.find(d => d.office === v.office) || pick(desks);
      const plan = pinned(decisions, locked, ['title', 'time', 'next']) ||
        decisions.find(d => locked.reason?.endsWith(d.reason)) ||
        pick(decisions.filter(d => d.papers === v.papers)) || pick(decisions);
      const priority = priorities[plan.time.indexOf(locked.time)] ||
        priorities.find(p => locked.receipt?.startsWith(p)) || v.priority || pick(priorities);
      return [
        title('批复', plan.title),
        row('receipt', '收件回执', priority + ' · ADM-' + serial(4) + '/' + serial(5)),
        row('office', '受理部门', desk.office),
        row('applicant', '申请方', v.applicant || desk.applicant),
        row('memo', '所请事项', v.memo || pick(desk.memo)),
        row('reason', '查验与批示', plan.papers + '。' + plan.reason),
        row('time', '办理时限', plan.time[priorities.indexOf(priority)]),
        row('next', '凭此办理', plan.next),
        secret('经手人私注', desk.secret)
      ];
    }
  };

  const ordos = [
    {
      ordo: '异端审判庭', code: 'HER',
      subject: ['圣徒遗骨重复出售案', '赦罪券印版失窃案', '巢都工会集体梦游案'],
      secret: ['首名告发人在立案前就领走了赏金。领款凭据上有主审官的私印。', '证人名单来自同一名告解神甫。他在听取最后一次告解后失踪了。']
    },
    {
      ordo: '异形审判庭', code: 'XEN',
      subject: ['边境货舱异种孢子案', '无主航标越界发报案', '异形骨饰走私案'],
      secret: ['海关扣下的证物比转交审判庭的多一箱。收货人一栏填的是海关自己的地址。', '翻译机仆在录入口供前已经译出了最后六个字。值班员私藏着那截纸带。']
    },
    {
      ordo: '恶魔审判庭', code: 'MAL',
      subject: ['星语合唱团失声案', '无人礼拜堂第十三声钟响案', '亚空间航行日志倒录案'],
      secret: ['先后经手卷宗的三名抄写员都在页边画了同一扇门。最后一幅画上，门开了一条缝。', '值夜人说封存柜里传来过敲击声。他照章敲回了口令的前半句，柜里答对了后半句。']
    }
  ];
  const clearances = [
    {
      grade: '限阅',
      access: '列名侍从可凭印信调阅，获准摘录。地方执法官只可领取与辖区有关的节本。',
      archive: '正卷收入辖区案库，节本逐份编号。结案时将签收簿与未收回的节本清单一并移交。'
    },
    {
      grade: '机密',
      access: '主审官及书面指定的调查员可入室查阅。每次只准带入一支笔，离场时须交回所有纸张。',
      archive: '正卷锁入审判庭内库，证人真名另册封存。外库只留卷号，不录案由。'
    },
    {
      grade: '绝密',
      access: '仅主审官与持第二枚印玺的见证官同时到场方可启封。禁止抄录、转述及接入数据网。',
      archive: '双重封印后存入禁库，钥匙分舰保管。普通目录只记一处因装订失误而空出的页码。'
    }
  ];
  const places = ['圣维塔巢都下层', '乌鸦门轨道站', '赎罪者朝圣航线', '第十九铸造区', '安息港检疫锚地', '赫利孔矿卫二号'];

  registry.casefile = {
    fields: [
      input('subject', '案件简称', '例如失踪的第十三份什一税账册', 72),
      input('place', '涉案地点', '星球、巢都或舰船'),
      select('ordo', '主管庭别', ordos.map(o => o.ordo)),
      select('grade', '卷宗密级', clearances.map(c => c.grade)),
      input('judge', '主审官姓名', '留空随机拟名')
    ],
    generate(v = {}, locked = {}) {
      const court = ordos.find(o => locked.title?.startsWith('INQ-' + o.code + '/')) ||
        pinned(ordos, locked, ['ordo', 'subject', 'secret']) || ordos.find(o => o.ordo === v.ordo) || pick(ordos);
      const policy = pinned(clearances, locked, ['grade', 'access', 'archive']) ||
        clearances.find(c => c.grade === v.grade) || pick(clearances);
      return [
        title('审判庭卷号', 'INQ-' + court.code + '/' + serial(3) + '.M41/' + serial(4) + '-' + serial(4)),
        row('subject', '案由', v.subject || pick(court.subject)),
        row('place', '案发地', v.place || pick(places)),
        row('ordo', '主管庭别', court.ordo),
        row('judge', '主审官', v.judge || pick(citizens)),
        row('grade', '密级', policy.grade),
        row('access', '调阅授权', policy.access),
        row('archive', '封卷与归档', policy.archive),
        secret('封底密函', pick(court.secret))
      ];
    }
  };

  const postings = [
    ['第十九星界军步兵团', '在撤离阵地时遭炮火波及', '一张没能寄出的家书'],
    ['帝国海军“铅色晨曦”号', '舰体失压，所在舱段被隔离', '一枚旧泊位的黄铜钥匙'],
    ['白炉铸造区维修班', '检修冲压机时遭遇意外启动', '一小罐标着“留给孩子”的圣油'],
    ['圣露西亚教区巡礼团', '朝圣途中染上热病', '一串磨得看不清圣容的念珠'],
    ['巢都档案库誊写处', '纸库失火，未能及时撤离', '一支刻着他人姓名的银笔'],
    ['审判庭外勤侍从队', '在押运证物途中遭到伏击', '一枚背面磨平的纪念章']
  ];
  const evidence = [
    {
      proof: '遗体及身份已核验', title: '死亡证明 · 核准签发',
      body: '印记与名册相符。准予按所属单位礼制安葬，墓位租金另计。',
      effects: '封袋交指定受领人，凭印信签收。无人认领则转交教区保管。',
      equipment: '公发装备与私物分列，逐件验号入库。缺件由军需员核销，家属不得以纪念为由留下配枪。',
      secret: '登记员在同一页上找到了第二个完全相同的身份号。另一个人今天刚领了口粮。'
    },
    {
      proof: '两名见证人具结，遗体未寻回', title: '推定死亡 · 凭证言签发',
      body: '两份证言已入卷。遗体尚未寻回，追悼名册可刻名，墓穴暂不拨付。',
      effects: '只交付留在驻地且已核对的物件。随身未寻回者留在清单上，严禁代签收讫。',
      equipment: '随身装备暂列战损待核。日后若有人凭该编号交还装备，请先询问交还者的姓名。',
      secret: '两份证言里，见证人都说自己亲眼看见了对方的死亡。'
    },
    {
      proof: '身份已核验，遗体隔离中', title: '死亡证明 · 附检疫封条',
      body: '身份已经核准，遗体留在检疫所。未经放行不得开棺，葬仪改在隔离线外举行。',
      effects: '原物单独封存，亲属暂领清单。清单须在隔离线外誊写，原纸一并隔离。',
      equipment: '同批公发装备登记后送检，未得净化证明不得回库。已误发的装备按号追回。',
      secret: '检疫官在封条上留下了两行字。第一行写着“切勿开启”，第二行笔迹相同，写在内侧。'
    },
    {
      proof: '仅有失踪报告', title: '暂缓签发 · 失踪待核',
      body: '尚无遗体或有效见证。保留在册身份，不得举行注销仪式。本回执不作死亡凭证。',
      effects: '留存登记，暂停交付。本人可凭有效身份证明撤销遗物登记，无须证明自己从未死过。',
      equipment: '原领用关系不变，暂停催缴。寻回装备时另记地点与经手人，不得据此注销领用者。',
      secret: '失踪报告的递交人填了失踪者自己的名字。受理员记得，那人当时还在排队抱怨。'
    }
  ];

  registry.death = {
    fields: [
      input('name', '姓名', '留空随机拟名'),
      input('unit', '所属组织或部队', '例如卡迪亚第八团'),
      input('cause', '呈报死因', '例如守卫撤离点时中弹', 72),
      select('proof', '查验情况', evidence.map(e => e.proof)),
      input('item', '登记私物', '例如刻着家徽的怀表', 60)
    ],
    generate(v = {}, locked = {}) {
      const record = pinned(evidence, locked, ['title', 'equipment', 'secret']) ||
        evidence.find(e => locked.body?.endsWith(e.body)) ||
        evidence.find(e => locked.effects?.endsWith(e.effects)) ||
        evidence.find(e => e.proof === v.proof) || pick(evidence);
      const posted = locked.unit || v.unit;
      const [unit, cause, item] = postings.find(p => p[0] === posted) ||
        postings.find(p => p[1] === locked.cause || locked.effects?.startsWith(p[2] + '。')) ||
        (posted ? [posted, pick(['执行公务期间遭到袭击', '撤离途中遭遇爆炸', '在隔离期间病故']),
          pick(['一封没有署名的信', '一枚褪色的护符', '两张盖错日期的归程票'])] : pick(postings));
      return [
        title('文书裁定', record.title),
        row('number', '登记号', 'MOR-' + serial(4) + '/' + serial(6)),
        row('name', '登记姓名', v.name || pick(citizens)),
        row('unit', '所属单位', v.unit || unit),
        row('cause', '呈报死因', v.cause || cause),
        row('body', '查验与葬仪', record.proof + '。' + record.body),
        row('effects', '私物清册', (v.item || item) + '。' + record.effects),
        row('equipment', '公物回收', record.equipment),
        secret('内档附记', record.secret)
      ];
    }
  };
})();
