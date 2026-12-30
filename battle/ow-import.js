// Only War D100 v1.0.2 – combat deltas, not a character creator.
// The JSON export contains *base* stats and the selected option labels.
'use strict';
const OWImport = (() => {
const kit=typeof D100Kit!=='undefined'?D100Kit:require('./d100-kit.js');
  const regiments = {
    "卡迪安突击兵":{"mods":{"Ag":3,"BS":3,"Per":-3,"WP":3},"talents":["仇恨（混沌仆从）","快速装填"],"skills":["指挥","操作（地面载具）"],"gear":["优秀工艺M36激光枪","自动手枪","匕首","防弹甲","破片手雷×2","破甲手雷×2"]},
    "卡塔昌丛林战士":{"mods":{"Ag":3,"S":3},"wounds":2,"talents":["抗性（恐惧）","疾跑"],"gear":["激光卡宾枪","极品剑","匕首","防弹背心","防弹头盔","破片手雷×3","烟雾弹×2"]},
    "克里格死亡军团":{"mods":{"Int":-3,"T":6,"WP":3},"wounds":2,"talents":["钢铁神经"],"skills":["科技使用"],"gear":["M36激光枪","单分子匕首","防弹甲","破片手雷×4","光子闪光弹×2","烟雾弹×2"]},
    "艾丽西亚空降兵":{"mods":{"Ag":3,"BS":3,"Fel":-3,"WP":3},"talents":["猫落地","不死硬汉","仇恨（变种人）"],"skills":["操作（飞行器）"],"gear":["战斗霰弹枪","匕首","防弹甲","破片手雷×3","烟雾弹×3"]},
    "马克贝恩亲兵":{"mods":{"Fel":3,"Int":-3,"S":3,"WS":2,"WP":3},"wounds":2,"talents":["偏执","快速装填","街头斗殴"],"gear":["优秀工艺M36激光枪","匕首","防弹甲","破片手雷×2","破甲手雷×2"]},
    "莫迪安铁卫":{"mods":{"Ag":3,"Int":3,"Per":3,"WS":-3},"wounds":-1,"talents":["技术性敲击"],"skills":["操作（地面载具）"],"gear":["激光手枪","匕首","防弹背心"]},
    "塔兰沙漠突袭者":{"mods":{"Ag":3,"Per":3},"wounds":2,"talents":["死眼射击","远见","疾跑"],"gear":["M36激光枪","单分子匕首","防弹背心","防弹头盔","破片手雷×2","烟雾弹×3"]},
    "沃斯托尼亚长子团":{"mods":{"Int":-3,"S":3,"T":3,"WS":2,"WP":3},"talents":["死眼射击","仇恨（变种人）","快速反应","快速装填","街头斗殴"],"gear":["优秀工艺M36激光枪","剑","防弹甲","优秀工艺胸甲","破片手雷×2","破甲手雷×2"]},
    "阿米吉多顿钢铁军团第808团":{"mods":{"Ag":3,"Fel":3},"wounds":-1,"talents":["仇恨（兽人）","快速装填","抗性（恐惧）"],"skills":["操作（地面载具）"],"gear":["M36激光枪","匕首","防毒防弹风衣","破片手雷×3","破甲手雷×3"]},
    "阿提拉蛮骑兵":{"mods":{"Ag":3,"BS":-3,"T":3,"WS":2},"wounds":1,"talents":["猫落地","不死硬汉","街头斗殴"],"traits":["血脉相连"],"gear":["优秀工艺狩猎长矛","优秀工艺激光手枪","破片手雷×2","破甲手雷×2","单分子匕首","烟雾弹×2","防弹夹克","防弹头盔"]},
    "布朗特长刀兵第5团":{"mods":{"Ag":3,"Fel":3,"Int":-3,"S":3,"WS":2},"wounds":-1,"talents":["不死硬汉","快速装填","街头斗殴"],"gear":["激光枪","极品单分子匕首","匕首×2","防弹甲","破片手雷×3","破甲手雷×3"]},
    "克里格死亡骑兵第9枪骑团":{"mods":{"Ag":3,"BS":-3,"T":3,"WP":3},"wounds":2,"talents":["猫落地","势不可挡的冲锋"],"traits":["无面无名无我"],"gear":["狩猎长矛×2","激光手枪","破片手雷×2","破甲手雷×2","烟雾弹×2","防弹夹克","防弹头盔"]},
    "卡迪安卡舍津":{"mods":{"BS":6,"WP":3,"Per":-3,"T":3},"talents":["投弹手","仇恨（混沌仆从）"],"skills":["指挥","科技使用"],"gear":["优秀工艺热射激光枪","密封甲壳甲","战斗匕首","破片手雷×3","破甲手雷×3","密封通讯头盔"]},
    "第13惩戒军团（最后机会者）":{"mods":{"Ag":3,"S":3},"wounds":1,"talents":["伏击","盲斗","快速反应"],"traits":["帝皇之渣"],"gear":["紧凑型激光卡宾枪","单分子匕首×2","防弹背心","防弹头盔","破片手雷×3","破甲手雷×3"]},
    "辛提拉燧发枪兵第17团":{"mods":{"Fel":3,"Int":3},"wounds":-1,"talents":["技术性敲击"],"traits":["极度富足"],"skills":["指挥","操作（地面载具）"],"gear":["优秀工艺匕首","极品轻型甲壳甲"],"picks":{"优秀工艺激光卡宾枪":{"gear":["优秀工艺激光卡宾枪"]},"极品激光手枪":{"gear":["极品激光手枪"]}}},
    "塔尼思第一及唯一团":{"mods":{"Ag":3,"BS":3,"Per":3,"Fel":-3},"talents":["伏击","仇恨（混沌仆从）","抗性（恐惧）"],"traits":["名实皆幽灵"],"gear":["优秀工艺激光卡宾枪（近战附件、故土材料）","银刃单分子匕首","防弹夹克","防弹头盔","管状炸药","烟雾弹×2"]},
    "瓦尔哈拉冰雪战士第442团":{"mods":{"Int":-3,"T":3,"S":3,"WP":3},"wounds":2,"talents":["无上权威","仇恨（兽人）","快速装填"],"traits":["顽强固守"],"gear":["M36激光枪","匕首","保暖防弹大衣","保暖防弹头盔","破片手雷×2","破甲手雷×2"]},
    "塞浦里安猎手第5团":{"mods":{"BS":2,"Per":10,"Fel":5,"Ag":8,"S":-5,"T":-13},"talents":["死眼射击","远见","感官强化（视觉）","感官强化（嗅觉）","感官强化（味觉）","疾跑"],"traits":["体型（3）"],"gear":["左轮手枪","匕首","防弹背心","防弹头盔","破片手雷×2","烟雾弹×2"],"picks":{"感知 +3":{"mods":{"Per":3}},"交际 +3":{"mods":{"Fel":3}},"敏捷 +3":{"mods":{"Ag":3}},"优秀工艺长管激光枪":{"gear":["优秀工艺长管激光枪"]},"优秀工艺狙击步枪":{"gear":["优秀工艺狙击步枪"]}}},
    "奥坎碎石者第97团":{"mods":{"WS":3,"S":10,"T":10,"Int":-18,"Ag":-10},"wounds":15,"talents":["不死硬汉","铁颚","闪电反射"],"traits":["自动稳定","体型（5）","稳健","超自然力量（+2）","超自然坚韧（+2）","笨拙","怕黑"],"unnatural":{"S":2,"T":2},"gear":["撕裂枪","极品防弹甲","破片手雷×5","单分子巨型武器"],"picks":{"力量 +3":{"mods":{"S":3}},"坚韧 +3":{"mods":{"T":3}}}},
    "猩红卫队":{"mods":{"BS":3,"Int":3,"S":-3},"talents":["偏执","抗性（恐惧）"],"traits":["机械教植入物"],"skills":["操作（地面载具）","科技使用"],"gear":["一体化拉斯激光步枪","猎手刃","猩红战甲"],"picks":{"感知 +3":{"mods":{"Per":3}},"射击技能 +3":{"mods":{"BS":3}}}}
  };
  const jobs = {
    "重射手":{"mods":{"T":5},"talents":["铁颚","武器训练（低科技）","武器训练（重型）"],"comrade":"战友","picks":{"导弹发射器、破片导弹×5":{"gear":["导弹发射器"]},"重型自动枪、重型自动枪弹匣×3":{"gear":["重型自动枪"]}}},
    "军医":{"mods":{"Int":5},"talents":["武器训练（低科技）"],"comrade":"战友","skills":["医疗"]},
    "操作员":{"mods":{"Ag":5},"talents":["技术性敲击","武器训练（低科技）"],"comrade":"战友","skills":["操作（地面）","科技使用"]},
    "军士":{"mods":{"Fel":5},"talents":["武器训练（链锯）","武器训练（低科技）"],"comrade":"战友","skills":["指挥"],"gear":["激光手枪","链锯剑"]},
    "武器专家":{"comrade":"战友","picks":{"射击技能 +5":{"mods":{"BS":5}},"武器技能 +5":{"mods":{"WS":5}},"破片手雷×4":{"gear":["破片手雷×4"]},"破甲手雷×4":{"gear":["破甲手雷×4"]},"优秀工艺激光枪、激光枪弹匣×3":{"gear":["优秀工艺激光枪","激光枪弹匣×3"]},"喷火器、喷火器弹匣×3":{"gear":["喷火器"]},"霰弹枪、霰弹枪弹匣×3":{"gear":["霰弹枪"]}}},
    "政委":{"mods":{"Fel":5},"talents":["无上权威","武器训练（爆弹）","武器训练（链锯）"],"comrade":"无","gear":["优秀工艺链锯剑","优秀工艺爆弹手枪"]},
    "国教牧师":{"mods":{"Fel":5},"talents":["坚定信念","武器训练（链锯）","武器训练（火焰）","武器训练（低科技）"],"comrade":"战友","gear":["喷火器","链锯剑"]},
    "欧格林":{"mods":{"S":10,"T":10,"Int":-15,"Ag":-10},"talents":["武器训练（重型）","武器训练（实体弹药）"],"traits":["自动架设","那太黑了我不去！","笨拙","体型（魁梧）","坚固","超凡力量（+2）","超凡坚韧（+2）"],"unnatural":{"S":2,"T":2},"comrade":"战友","gear":["撕裂枪"],"picks":{"破片手雷×1":{"gear":["破片手雷×1"]},"破片手雷×2":{"gear":["破片手雷×2"]},"破片手雷×3":{"gear":["破片手雷×3"]},"破片手雷×4":{"gear":["破片手雷×4"]},"破片手雷×5":{"gear":["破片手雷×5"]}}},
    "莱特林人":{"mods":{"Per":10,"Fel":10,"T":-10},"talents":["死眼射击","武器训练（激光）","武器训练（实体弹药）"],"traits":["体型（瘦小）"],"comrade":"战友","picks":{"强化感官（视觉）、强化感官（嗅觉）、强化感官（味觉）":{"talents":["强化感官（视觉）","强化感官（嗅觉）","强化感官（味觉）"]},"优秀工艺长管激光枪、长管激光枪弹匣×3":{"gear":["优秀工艺长管激光枪","长管激光枪弹匣×3"]},"优秀工艺狙击步枪、狙击步枪弹匣×3、伸缩瞄准镜":{"gear":["优秀工艺狙击步枪","狙击步枪弹匣×3"]}}},
    "认证灵能者":{"mods":{"WP":5},"talents":["强化感官（听觉）","武器训练（低科技）"],"traits":["灵能者"],"comrade":"护卫","gear":["极品工艺法杖"]},
    "风暴兵":{"mods":{"T":5},"talents":["近身制服","武器训练（低科技）"],"comrade":"无","gear":["优秀工艺热射激光枪","热射激光枪弹匣×3","风暴兵护甲"]},
    "技术神甫":{"mods":{"Int":5},"talents":["机械附肢操作（武器）","机械附肢操作（通用）","武器训练（能量）"],"traits":["机械教植入物"],"comrade":"机仆","skills":["科技使用"],"picks":{"优秀工艺颅骨装甲":{"gear":["优秀工艺颅骨装甲"]},"优秀工艺心脏植入物":{"gear":["优秀工艺心脏植入物"]}}}
  };
  const doctrines = {
    "死亡世界":{"wounds":2,"picks":{"力量 +3、坚韧 +3":{"mods":{"S":3,"T":3}},"力量 +3、感知 +3":{"mods":{"S":3,"Per":3}},"坚韧 +3、感知 +3":{"mods":{"T":3,"Per":3}}}},
    "要塞世界":{"picks":{"射击技能 +3、坚韧 +3":{"mods":{"BS":3,"T":3}},"射击技能 +3、意志力 +3":{"mods":{"BS":3,"WP":3}},"坚韧 +3、意志力 +3":{"mods":{"T":3,"WP":3}}}},
    "贵族出身":{"wounds":-1,"picks":{"武器技能 +3、交际 +3":{"mods":{"WS":3,"Fel":3}},"武器技能 +3、智力 +3":{"mods":{"WS":3,"Int":3}},"交际 +3、智力 +3":{"mods":{"Fel":3,"Int":3}}}},
    "巢都世界":{"wounds":-1,"picks":{"敏捷 +3、交际 +3":{"mods":{"Ag":3,"Fel":3}},"敏捷 +3、感知 +3":{"mods":{"Ag":3,"Per":3}},"交际 +3、感知 +3":{"mods":{"Fel":3,"Per":3}}}},
    "帝国世界":{"mods":{"WP":3},"talents":["仇恨（变种人）"],"picks":{"武器技能 +3":{"mods":{"WS":3}},"射击技能 +3":{"mods":{"BS":3}},"力量 +3":{"mods":{"S":3}},"坚韧 +3":{"mods":{"T":3}},"敏捷 +3":{"mods":{"Ag":3}},"智力 +3":{"mods":{"Int":3}},"感知 +3":{"mods":{"Per":3}},"交际 +3":{"mods":{"Fel":3}}}},
    "惩戒兵团":{"wounds":1,"picks":{"敏捷 +3、力量 +3":{"mods":{"Ag":3,"S":3}},"敏捷 +3、坚韧 +3":{"mods":{"Ag":3,"T":3}},"力量 +3、坚韧 +3":{"mods":{"S":3,"T":3}}}},
    "狂热信徒":{"wounds":2,"picks":{"交际 +3、意志力 +3":{"mods":{"Fel":3,"WP":3}},"交际 +3、坚韧 +3":{"mods":{"Fel":3,"T":3}},"意志力 +3、坚韧 +3":{"mods":{"WP":3,"T":3}}}},
    "忠嗣学院":{"mods":{"WP":3},"wounds":1,"picks":{"武器技能 +3":{"mods":{"WS":3}},"射击技能 +3":{"mods":{"BS":3}}}},
    "农业世界":{"wounds":2,"skills":["操作（地面载具）"],"picks":{"交际 +3、坚韧 +3":{"mods":{"Fel":3,"T":3}},"交际 +3、力量 +3":{"mods":{"Fel":3,"S":3}},"坚韧 +3、力量 +3":{"mods":{"T":3,"S":3}}}},
    "蛮荒世界":{"wounds":2,"skills":["格挡"],"picks":{"敏捷 +3、武器技能 +3":{"mods":{"Ag":3,"WS":3}},"敏捷 +3、力量 +3":{"mods":{"Ag":3,"S":3}},"武器技能 +3、力量 +3":{"mods":{"WS":3,"S":3}}}},
    "封建世界":{"wounds":1,"picks":{"武器技能 +3、坚韧 +3":{"mods":{"WS":3,"T":3}},"武器技能 +3、力量 +3":{"mods":{"WS":3,"S":3}},"坚韧 +3、力量 +3":{"mods":{"T":3,"S":3}}}},
    "铸造世界":{"wounds":-1,"talents":["人脉（机械教）"],"picks":{"感知 +3、坚韧 +3":{"mods":{"Per":3,"T":3}},"感知 +3、智力 +3":{"mods":{"Per":3,"Int":3}},"坚韧 +3、智力 +3":{"mods":{"T":3,"Int":3}}}},
    "边境世界":{"picks":{"敏捷 +3、射击技能 +3":{"mods":{"Ag":3,"BS":3}},"敏捷 +3、感知 +3":{"mods":{"Ag":3,"Per":3}},"射击技能 +3、感知 +3":{"mods":{"BS":3,"Per":3}}}},
    "矿业殖民地":{"wounds":1,"skills":["科技使用"],"picks":{"敏捷 +3、坚韧 +3":{"mods":{"Ag":3,"T":3}},"敏捷 +3、感知 +3":{"mods":{"Ag":3,"Per":3}},"坚韧 +3、感知 +3":{"mods":{"T":3,"Per":3}}}},
    "拉斯世界":{"mods":{"Int":3},"traits":["机械教植入物"],"skills":["科技使用"],"picks":{"射击技能 +3":{"mods":{"BS":3}},"感知 +3":{"mods":{"Per":3}}}},
    "垂死世界":{"picks":{"武器技能 +3、射击技能 +3":{"mods":{"WS":3,"BS":3}},"武器技能 +3、感知 +3":{"mods":{"WS":3,"Per":3}},"射击技能 +3、感知 +3":{"mods":{"BS":3,"Per":3}}}},
    "圣地世界":{"mods":{"Fel":3},"picks":{"武器技能 +3":{"mods":{"WS":3}},"意志力 +3":{"mods":{"WP":3}}}},
    "虚空生人":{"mods":{"WP":3},"wounds":-1,"skills":["操作（航空载具）","科技使用"],"picks":{"敏捷 +3":{"mods":{"Ag":3}},"感知 +3":{"mods":{"Per":3}}}},
    "欧格林世界":{"mods":{"S":10,"T":10,"Int":-15,"Ag":-10},"wounds":15,"traits":["自动稳定","体型（5）","强健","超自然力量（+2）","超自然坚韧（+2）","笨拙","那儿好黑"],"unnatural":{"S":2,"T":2},"picks":{"力量 +3":{"mods":{"S":3}},"坚韧 +3":{"mods":{"T":3}}}},
    "莱特林世界":{"mods":{"Per":10,"Fel":5,"Ag":5,"S":-5,"T":-10},"wounds":-3,"talents":["死眼射击","强化感官（视觉）","强化感官（嗅觉）","强化感官（味觉）"],"traits":["体型（小）"],"picks":{"感知 +3":{"mods":{"Per":3}},"交际 +3":{"mods":{"Fel":3}},"敏捷 +3":{"mods":{"Ag":3}}}},
    "疑神疑鬼":{"talents":["偏执"]},
    "小心谨慎":{"talents":["远见"]},
    "身先士卒":{"talents":["快速反应"]},
    "特立独行":{"talents":["抗性（恐惧）"]},
    "悲观主义":{"talents":["无上权威"]},
    "自信满满":{"talents":["不死硬汉"]},
    "固执":{"skills":["指挥"]},
    "装甲兵团":{"mods":{"WS":-3,"Int":3},"talents":["技术性敲击"],"skills":["操作（地面载具）"]},
    "侦察兵团":{"mods":{"Per":3,"WP":-3},"talents":["战斗感官"]},
    "空降兵团":{"mods":{"Ag":3,"Fel":-3},"talents":["猫落地"],"skills":["操作（航空载具）"],"gear":["破片手雷×2","烟雾弹×2"]},
    "龙骑兵团":{"mods":{"BS":3,"S":-3},"talents":["抗性（恐惧）"],"skills":["操作（地面载具）"]},
    "轻步兵团":{"mods":{"Ag":3,"T":-3},"talents":["冲刺"],"gear":["破片手雷×2","烟雾弹×2","防弹头盔"]},
    "线列步兵团":{"mods":{"S":3,"Int":-3},"talents":["快速装填"],"gear":["破片手雷×2","破甲手雷×2"]},
    "机械化步兵团":{"mods":{"Ag":3,"Per":-3},"talents":["快速装填"],"skills":["操作（地面载具）"],"gear":["破片手雷×2","破甲手雷×2"]},
    "攻城步兵团":{"mods":{"T":3,"Int":-3},"talents":["钢铁神经"],"skills":["科技使用"],"gear":["破片手雷×2"]},
    "炮兵团":{"mods":{"BS":3,"T":-3},"talents":["投弹手"],"skills":["操作（地面载具）"]},
    "游击战士团":{"mods":{"Per":3,"Fel":-3},"talents":["伏击"],"gear":["破片手雷×2"]},
    "掷弹兵团":{"mods":{"BS":3,"T":3,"Per":-3},"talents":["投弹手"],"skills":["科技使用"],"gear":["破片手雷","破甲手雷"]},
    "重装侦察团":{"mods":{"Ag":6,"T":-6},"talents":["突破极限","坦克猎手"],"skills":["操作（地面载具）","科技使用"]},
    "蛮骑兵团":{"mods":{"Ag":3,"BS":-3},"talents":["猫落地"],"gear":["激光手枪","防弹头盔"]},
    "近距突击兵团":{"mods":{"WS":3,"Int":-3},"talents":["闪电反射"],"gear":["破片手雷×3","破甲手雷×2"]},
    "机械化侦察团":{"mods":{"Per":3,"T":-3},"talents":["闪电反射"]},
    "快速侦察团":{"mods":{"Ag":3,"T":-3},"skills":["操作（地面载具）","科技使用"]},
    "后勤修理兵团":{"mods":{"Int":3,"S":-3},"skills":["操作（地面载具）"]},
    "超重型坦克团":{"mods":{"WP":3,"WS":-3},"talents":["技术性敲击"],"skills":["操作（地面载具）"]},
    "坚定斗士":{"mods":{"WS":2},"talents":["街头斗殴"]},
    "神射手":{"talents":["死眼射击"]},
    "防空部队":{"talents":["钢铁风暴"]},
    "专打坦克":{"talents":["坦克猎手"]},
    "近距离作战专家":{"gear":["单分子匕首"]},
    "重枪骑兵":{"talents":["势不可挡"]},
    "渗透专家":{"talents":["盲斗"]},
    "圣战士":{"mods":{"WS":2},"talents":["狂暴"]},
    "信仰卫士":{"mods":{"WP":3},"talents":["坚定信念"]},
    "爆破专家":{"mods":{"Int":2},"talents":["钢铁神经"],"skills":["科技使用","操作（地面载具）"]},
    "战斗工兵":{"mods":{"Int":2},"talents":["技术性敲击"],"skills":["科技使用"]},
    "狙击兵":{"mods":{"BS":2},"talents":["精确射手"]},
    "来点猛男喜欢的！":{"skills":["格挡"],"gear":["激光手枪"]},
    "马背战士":{"gear":["坐骑护甲"]},
    "不受信任":{"talents":["偏执"]},
    "叛徒卫队":{"talents":["宿敌（帝国卫队）"]}
  };
  const weapons = {
    "等离子枪":"Basic 射程 90 射速 S/2/- 伤害 1d10+7E 穿甲 6 弹匣 40 装填 5Full 特性 Overheats, Maximal",
    "燧发滑膛枪":"Basic 射程 30 射速 S/-/- 伤害 1d10+3I 穿甲 0 弹匣 1 装填 5Full 特性 Primitive (8), Inaccurate, Unreliable",
    "特里普勒克斯型激光步枪":"Basic 射程 100 射速 S/3/- 伤害 1d10+3E 穿甲 0 弹匣 30 装填 Full",
    "致盲手雷":"Thrown 射程 SBx3 射速 S/-/- 伤害 2d10E 穿甲 0 特性 Smoke (3)",
    "热熔枪":"Basic 射程 20 射速 S/-/- 伤害 2d10+10E 穿甲 12 弹匣 5 装填 Full 特性 Melta",
    "冥府突击火焰喷射器":"Basic 射程 20 射速 S/-/- 伤害 1d10+4E 穿甲 2 弹匣 10 装填 2Full 特性 Flame, Spray, Reliable",
    "重型近战武器":"Melee 伤害 2d10R 穿甲 0 特性 Ogryn-Proof, Unbalanced",
    "矛":"Melee 伤害 1d10R 穿甲 0 特性 Primitive (8)",
    "投石索":"Basic 射程 15 射速 S/-/- 伤害 1d10-2I 穿甲 0 弹匣 1 装填 Full 特性 Primitive (5)",
    "警棍":"Melee 伤害 1d10I 穿甲 0 特性 Primitive (7), Ogryn-Proof",
    "战斧":"Melee 伤害 1d10+1R 穿甲 0 特性 Unbalanced",
    "霰弹枪":"Basic 射程 30 射速 S/-/- 伤害 1d10+4I 穿甲 0 弹匣 8 装填 2Full 特性 Scatter",
    "链锯剑":"Melee 伤害 1d10+2R 穿甲 2 特性 Tearing, Balanced",
    "重爆弹枪":"Heavy 射程 150 射速 -/-/6 伤害 1d10+8X 穿甲 5 弹匣 60 装填 Full 特性 Tearing",
    "重型自动枪":"Heavy 射程 100 射速 -/-/8 伤害 1d10+4I 穿甲 3 弹匣 75 装填 2Full 特性 Ogryn-Proof",
    "自动炮":"Heavy 射程 300 射速 S/3/- 伤害 3d10+8I 穿甲 6 弹匣 20 装填 2Full 特性 Ogryn-Proof, Reliable",
    "自动手枪":"Pistol 射程 30 射速 S/-/6 伤害 1d10+2I 穿甲 0 弹匣 18 装填 Full",
    "破甲手雷":"Thrown 射程 SBx3 射速 S/-/- 伤害 2d10+4X 穿甲 6 特性 Concussive (0)",
    "破片手雷":"Thrown 射程 SBx3 射速 S/-/- 伤害 2d10X 穿甲 0 特性 Blast (3), Ogryn-Proof",
    "激光枪":"Basic 射程 100 射速 S/3/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 半动作 特性 Reliable",
    "激光手枪":"Pistol 射程 30 射速 S/2/- 伤害 1d10+2E 穿甲 0 弹匣 30 装填 Half 特性 Reliable",
    "激光卡宾枪":"Basic 射程 75 射速 S/2/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 Half 特性 Reliable",
    "极品工艺法杖":"Melee 伤害 1d10+1I 穿甲 0 特性 Primitive (7), Balanced",
    "极品单分子匕首":"Melee/Thr 射程 5m 伤害 1d5+1R 穿甲 2",
    "极品剑":"Melee 伤害 1d10+1R 穿甲 0 特性 Balanced",
    "撕裂枪":"Heavy 射程 30 射速 S/-/6 伤害 1d10+8I 穿甲 0 弹匣 48 装填 2Full 特性 Scatter, Ogryn-Proof",
    "战斗霰弹枪":"Basic 射程 30 射速 S/3/- 伤害 1d10+4I 穿甲 0 弹匣 18 装填 Full 特性 Scatter",
    "战斗匕首":"Melee/Thr 射程 5m 伤害 1d5R 穿甲 0",
    "左轮手枪":"Pistol 射程 30 射速 S/-/- 伤害 1d10+3I 穿甲 0 弹匣 6 装填 2Full 特性 Reliable",
    "喷火器":"Basic 射程 20 射速 S/-/- 伤害 1d10+4E 穿甲 2 弹匣 6 装填 2Full 特性 Flame, Spray",
    "单分子匕首":"Melee/Thr 射程 5m 伤害 1d5R 穿甲 2",
    "匕首":"Melee/Thr 射程 5m 伤害 1d5R 穿甲 0",
    "剑":"Melee 伤害 1d10R 穿甲 0 特性 Balanced",
    "优秀工艺链锯剑":"Melee 伤害 1d10+2R 穿甲 2 特性 Tearing, Balanced",
    "优秀工艺狩猎长矛":"Melee 伤害 2d10+3X 穿甲 7 特性 Concussive (3)",
    "优秀工艺狙击步枪":"Basic 射程 200 射速 S/-/- 伤害 1d10+4I 穿甲 3 弹匣 20 装填 Full 特性 Accurate, Reliable",
    "优秀工艺爆弹手枪":"Pistol 射程 30 射速 S/2/- 伤害 1d10+5X 穿甲 4 弹匣 8 装填 Full 特性 Tearing",
    "优秀工艺热射激光枪":"Basic 射程 60 射速 S/3/- 伤害 1d10+4E 穿甲 7 弹匣 30 装填 2Full",
    "优秀工艺激光枪":"Basic 射程 100 射速 S/3/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 Full 特性 Reliable",
    "优秀工艺激光手枪":"Pistol 射程 30 射速 S/2/- 伤害 1d10+2E 穿甲 0 弹匣 30 装填 Half 特性 Reliable",
    "优秀工艺激光卡宾枪":"Basic 射程 75 射速 S/2/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 Half 特性 Reliable",
    "优秀工艺匕首":"Melee/Thr 射程 5m 伤害 1d5R 穿甲 0",
    "优秀工艺M36激光枪":"Basic 射程 100 射速 S/3/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 半动作 特性 Reliable",
    "M36激光枪":"Basic 射程 100 射速 S/3/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 Full 特性 Reliable",
    "银刃单分子匕首":"Melee/Thr 射程 5m 伤害 1d5R 穿甲 2",
    "管状炸药":"Thrown 射程 SBx2 射速 S/-/- 伤害 3d10X 穿甲 0 弹匣 1 特性 Blast (4)",
    "猎手刃":"Melee/Thr 射程 6m 伤害 1d5+2R 穿甲 2 特性 Balanced, Felling (2), Razor Sharp",
    "狩猎长矛":"Melee 伤害 2d10+3X 穿甲 7 特性 Concussive (3)",
    "狙击步枪":"Basic 射程 200 射速 S/-/- 伤害 1d10+4I 穿甲 3 弹匣 20 装填 Full 特性 Accurate, Reliable",
    "爆弹手枪":"Pistol 射程 30 射速 S/2/- 伤害 1d10+5X 穿甲 4 弹匣 8 装填 Full 特性 Tearing",
    "激光炮":"Heavy 射程 300 射速 S/-/- 伤害 5d10+10E 穿甲 10 弹匣 5 装填 2Full 特性 Proven (3)",
    "极品激光手枪":"Pistol 射程 30 射速 S/2/- 伤害 1d10+2E 穿甲 0 弹匣 30 装填 Half",
    "单分子巨型武器":"Melee 伤害 2d10R 穿甲 2 特性 Ogryn-Proof, Unbalanced",
    "优秀工艺长管激光枪":"Basic 射程 150 射速 S/-/- 伤害 1d10+3E 穿甲 1 弹匣 40 装填 Full 特性 Reliable, Accurate, Felling (4)",
    "优秀工艺激光卡宾枪（近战附件、故土材料）":"Basic 射程 75 射速 S/2/- 伤害 1d10+3E 穿甲 0 弹匣 60 装填 Half 特性 Reliable",
    "一体化拉斯激光步枪":"Basic 射程 100 射速 S/2/- 伤害 1d10+6E 穿甲 2 特性 Integrated, Tearing"
  };

  const attrs = ['WS','BS','S','T','Ag','Int','Per','WP','Fel'];
  const bases = {dodge:'ag',parry:'ws',command:'fel',operate:'ag',tech:'int',medicae:'int'};
  const skills = {'闪避':'dodge','格挡':'parry','指挥':'command','操作（地面）':'operate','操作（地面载具）':'operate','科技使用':'tech','医疗':'medicae'};
  const armour = {
    '轻型甲壳甲':[5,5,5,5],'合成皮肤':[2,2,2,2],'防弹甲':[4,4,4,4],'优秀工艺胸甲':[0,6,0,0],'风暴兵护甲':[6,6,6,6],
    '防弹夹克':[0,3,3,0],'防弹头盔':[2,0,0,0],'防弹背心':[0,3,0,0],
    '密封甲壳甲':[6,6,6,6],'极品轻型甲壳甲':[6,6,6,6],'防毒防弹风衣':[0,3,3,0],
    '保暖防弹大衣':[0,3,3,0],'保暖防弹头盔':[2,0,0,0],'猩红战甲':[6,6,6,6],
    '极品防弹甲':[5,5,5,5]
  };
  const aliases = {'猎矛':'狩猎长矛','激光长枪':'优秀工艺长管激光枪','集成式拉斯激光步枪':'一体化拉斯激光步枪','小刀':'匕首','帝国卫队防弹甲':'防弹甲','M36激光步枪':'M36激光枪','激光步枪':'激光枪'};
  const get = (obj,key) => obj && Object.hasOwn(obj,key) ? obj[key] : undefined;
  const num = value => Number.isFinite(+value) ? +value : 0;
  const str = v => String(v ?? '').trim();
  const clean = s => str(s).replace(/×\d+$/,'');
  const apKeys = ['head','body','arms','legs'];
  const blank = () => ({weapons:[],talents:[],notes:'',comrade:null,ap:{head:0,body:0,arms:0,legs:0}});
  function addWeapon(a, name, text, fast=false) {
    const damage = text.match(/伤害\s*(\d+d(?:10|5)(?:[+-]\d+)?)\s*([ERIX])/i);
    if (!damage) return false; // ammunition-dependent profiles need a GM choice
    const melee = /(?:^|类别\s+)Melee/.test(text);
    const capture = re => (text.match(re)||[])[1]||'';
    const rof = (capture(/射速\s+([S\d\/-]+)/i)||'S/-/-').split('/').map(x=>/s/i.test(x)?1:num(x));
    const clip = num(capture(/弹匣\s+(\d+)/)) || (/Thrown/.test(text)? num(name.split('×')[1])||1:0);
    const rawReload = capture(/装填\s+(\d+\s*整动作＋半动作|[^\s<\\]+)/).replace('整动作＋','全动作＋');
    const reload = fast ? ({Half:'自由动作',Full:'半动作','2Full':'全动作','5Full':'2 全动作＋半动作'}[rawReload]||rawReload)
                        : ({Half:'半动作',Full:'全动作','整动作':'全动作','2Full':'2 全动作','5Full':'5 全动作'}[rawReload]||rawReload);
    const range = melee?0:/射程\s*SBx3/i.test(text)?3*a.sb:num(capture(/射程\s+(\d+)/));
    const profile = capture(/(?:^|类别\s+)(Heavy|Pistol|Basic|Thrown)\b/);
    const variable = /激光(?:枪|手枪|卡宾枪)/.test(name) && !/热射|一体化/.test(name);
    const trait = capture(/特性\s+(.+?)(?=\s+(?:重量|网站|价格)|<br>|\\n|$)/).trim();
    const qualities = [profile,trait,variable?'可调功率':''].filter(Boolean).join(', ');
    const w = {name,melee,category:melee?'Melee':profile,range,rof,damage:damage[1],type:damage[2].toUpperCase(),pen:num(capture(/穿甲\s+(\d+)/)),clip,ammo:clip,reload,qualities};
    if (!a.weapons.some(v=>v.name===name)) a.weapons.push(w);
    return true;
  }
  function card(text) {
    if (!/【唯有战争】/.test(text)) throw Error('请选择开卡器导出的《唯有战争》个人角色卡。');
    const a=blank(), rows=text.split(/\r?\n/).filter(s=>/^\s*[|│]/.test(s))
      .map(s=>s.trim().split(/[|│]/).slice(1,-1).map(str));
    const value = key => rows.find(r=>r[0]===key)?.[1]||'';
    a.name=value('士兵').split(/　|\s{2,}/)[0];
    a.regiment=value('所属兵团');
    a.specialty=value('专长').split(/　|\s{2,}/)[0];
    for (const k of attrs) {
      const r=rows.find(r=>r.length===8 && r[0].endsWith(' '+k));
      if (!r || !/^-?\d+$/.test(r[6])) throw Error('找不到最终属性 '+k+'，请重新导出完整角色卡。');
      a[k.toLowerCase()]=+r[6];
      if(k==='S') a.sb=num(r[7]);
    }
    const hp=value('承伤与命运').match(/\d+/g)||[];
    [a.wounds,a.maxWounds,a.fate,a.insanity,a.corruption]=hp.map(num);
    const ap=value('防护').match(/\d+/g)||[];
    apKeys.forEach((k,i)=>a.ap[k]=num(ap[i]));
    a.tb=num(ap[4]);
    a.logistics=num(value('小队后勤').match(/\d+/)?.[0]);
    for(const r of rows) {
      const key=get(skills,r[0]);
      if(key && r.length===5) a[key]=num(r[4]);
      if(r.length===4 && /类别\s+\w+/.test(r[3]) && !addWeapon(a,r[0],r[3])) a.notes+=r[0]+' 需按弹药或特性手动处理。';
    }
    const partner = text.match(/^(?:战友|护卫|机仆)　(.+?)　(.+?)　状态/m) ||
      text.match(/机仆　([^\r\n]+)\s+状态\s+\S+　性格\s+(\S+)/);
    if (partner) a.comrade={name:str(partner[1]).replace(/〕$/,''),demeanour:str(partner[2])};
    for(const item of text.matchAll(/^(?:天赋|特质)　([^\r\n]+)/gm)) a.talents.push(...item[1].split('、').filter(s=>s!=='无'));
    return a;
  }
  function draft(data) {
    const {raw:r,regiment:reg}=data||{};
    if (data?.system!=='OW'||!r||!reg) throw Error('需要《唯有战争》个人角色存档，兵团文件或其他系统的存档不能作为士兵导入。');
    const job=get(jobs,r.career);
    if (!job || attrs.some(k=>!str(r[k])||!Number.isFinite(+r[k]))) throw Error('开卡存档缺少完整属性或专长。请先完成开卡，或导出 TXT / MD。');
    const a=blank(), gear=[], levels={}, notes=[];
    const custom=reg.custom;
    const regiment=get(regiments,reg.preset);
    if(reg.mixed||(!regiment && !custom)) throw Error('混编或未知兵团请导入开卡器导出的 TXT / MD，以使用已结算的最终属性。');
    a.name=str(r.name);
    a.regiment=str(custom?.name||reg.preset);
    a.specialty=str(r.career);
    a.fate=+r.fate>=10?3:+r.fate>=8?2:1;
    a.wounds=num(r.wounds);
    a.logistics=num(r.logistics);
    a.insanity=num(r.insanity)+num(r.insanity10);
    a.corruption=num(r.corruption)+num(r.psy_cp)+Object.keys(r).filter(k=>/^corruption\.\d+$/.test(k)).reduce((n,k)=>n+num(r[k]),0);
    for(const k of attrs) a[k.toLowerCase()]=+r[k];
    function train(s,level) {
      const key=get(skills,s.replace(/\s*\+\d+$/,''));
      if(key) levels[key]=Math.max(level||0,(levels[key]||0)+1);
    }
    const parts=custom ? [custom.home,custom.commander,custom.type,...(custom.doctrines||[]),custom.drawback]
      .map(k=>get(doctrines,k)).filter(Boolean) : [regiment];
    function apply(p) {
      for (const k of attrs) a[k.toLowerCase()]+=num(p.mods?.[k]);
      a.talents.push(...(p.talents||[]),...(p.traits||[]));
      gear.push(...(p.gear||[]));
      for(const s of p.skills||[]) train(s);
      if(p!==job) a.wounds+=num(p.wounds);
    }
    for(const p of [...parts,job]) apply(p);
    if(custom) {
      const doctrines = custom.doctrines||[], type=custom.type, options=custom.options||{};
      const full=['空降兵团','线列步兵团','攻城步兵团','机械化步兵团','近距突击兵团'].includes(type);
      const shell=type==='掷弹兵团'||doctrines.includes('近距离作战专家');
      gear.push(options['制式近战']||'匕首',shell?'轻型甲壳甲':full?'帝国卫队防弹甲':'防弹背心');
      if (doctrines.includes('渗透突袭装备')) gear.push('合成皮肤');
      if (type==='游击战士团') gear.push('致盲手雷×2');
      if(options['骑兵配枪']) gear.push(options['骑兵配枪']);
      for (const k of ['专擅敌手','要塞宿敌','毁灭母星之敌']) if (options[k]) a.talents.push('仇恨（'+options[k]+'）');
      if (options['调查机关']) a.talents.push('宿敌（'+options['调查机关']+'）');
      if (options['叛变联系人']) a.talents.push('人脉（'+options['叛变联系人']+'）');
      gear.push(custom.main||'',...(custom.kit||[]).map(i=>typeof i==='string'?i:i?.name||''));
      notes.push('自建兵团请核对装备和属性，可用 TXT / MD 导入最终值。');
    }
    for(const [field,value] of Object.entries(r)) {
      if(!/^(job|reg)\.\d+$/.test(field)||!value) continue;
      const choice=str(value);
      const pick=(field.startsWith('job.')?[job]:parts).map(p=>get(p.picks,choice)).find(Boolean);
      if(pick) apply(pick);
      else if(get(skills,choice)) train(choice);
      else if(choice.startsWith('兵团偏好')) gear.push(choice.split('·').at(-1).trim());
      else if(get(weapons,clean(choice))) gear.push(choice);
      else if(!/^(调查|察觉|专业学识|魅力|普通工艺|优秀工艺|通用机械附肢|射击机械附肢|运动|生存|逻辑|通用学识|禁忌学识|语言学|导航|洞悉|恐吓|欺诈|警觉|潜行|隐匿|学识|侦察|魅惑|询问|审讯|生计|操作|安保|攀爬|巧手)/.test(choice)) a.talents.push(choice);
    }
    for(const h of data.history||[]) {
      if(h.kind==='stat' && attrs.includes(h.key)) a[h.key.toLowerCase()]+=5;
      if(h.kind==='skill') train(str(h.key),num(h.level));
      if(h.kind==='order') notes.push('战友命令 · '+str(h.name||h.key));
      if(h.kind==='talent' && h.key==='优良体质') a.wounds++;
      if(['talent','trait'].includes(h.kind)) a.talents.push(str(h.name||h.key));
      if(h.kind==='power') notes.push('灵能 · '+str(h.name));
    }
    for(const [k,v] of Object.entries(levels)) a[k]=a[bases[k]]+10*Math.min(3,v-1);
    if(r['job.3']==='通用机械附肢') a.tech=(a.tech??a.int-20)+10;
    if(reg.preset==='辛提拉燧发枪兵第17团') a.logistics+=15;
    if(custom?.home==='贵族出身') a.logistics+=10;
    if(a.talents.includes('军务部威望')) a.logistics+=5;
    if(custom?.drawback==='叛徒卫队') a.logistics=0;
    const entries=kit.prepare('ow',data,gear,a,x=>notes.push(x)).filter(r=>r.on);
    for(const row of entries){
      const item=kit.bare(row.label);
      const part=kit.armor(row)||get(armour,get(aliases,item)||item);
      if(!part)continue;
      const extra=Number(kit.rank(row.q)===2);
      Object.keys(a.ap).forEach((key,i)=>{if(part[i])a.ap[key]=Math.max(a.ap[key],part[i]+extra);});
    }
    const worn=entries.map(r=>r.label);
    if(worn.includes('优秀工艺颅骨装甲')) a.ap.head++;
    if(worn.includes('优秀工艺心脏植入物')) a.ap.body++;
    if(a.talents.some(t=>t==='冷酷无情'||t==='冷酷')) a.insanity++;
    const extra=k=>num(job.unnatural?.[k])||num(a.talents.join(' ').match(new RegExp('超自然'+(k==='S'?'力量':'坚韧')+'（[+]([0-9]+)）'))?.[1]);
    a.sb=Math.floor(a.s/10)+extra('S')+Number(worn.includes('猩红战甲'));
    a.tb=Math.floor(a.t/10)+extra('T');
    a.maxWounds=a.wounds;
    if(job.comrade!=='无' && str(r.companion)) a.comrade={name:str(r.companion),demeanour:str(r.demeanour)};
    for(const row of entries){
      const item=row.label,key=kit.bare(item);
      row.desc=kit.detail(row.desc,a.sb);
      const source=row.desc?(kit.profile(row.desc)?row.desc:null):row.custom?null:get(weapons,key)||get(weapons,get(aliases,key));
      if(!source){
        if(row.custom&&/远程|近战|武器/.test(row.kind)||/发射器|烟雾弹|闪光弹/.test(item))notes.push(item+' 的参数不完整或依赖弹种，请在管理装备中核对。');
        continue;
      }
      const count=kit.copies(row,/Thrown/i.test(source));
      for(let i=0;i<count;i++){
        const holder={...a,weapons:[]};
        addWeapon(holder,item,source,a.talents.includes('快速装填'));
        const w=holder.weapons[0];
        if(!w){notes.push(item+' 的参数不完整或依赖弹种，请在管理装备中核对。');break;}
        a.weapons.push(kit.apply(a,w,row,'ow',row.issued));
      }
    }
    if(data.followers?.length)notes.push('请核对随员和战友。');
    a.notes=[...notes,str(r.notes)].filter(Boolean).join(' ');
    return a;
  }
  function parse(text,filename='') {
    text=str(text).replace(/^\uFEFF/,'');
    const a=/\.json$/i.test(filename)||text.startsWith('{') ? draft(JSON.parse(text)) : card(text);
    if (!a.name||!a.maxWounds) throw Error('找不到士兵姓名或承伤，请导入完整的个人角色卡。');
    a.talents=[...new Set(a.talents.map(str).map(t=>t.replace(/^疾跑$/,'冲刺').replace(/^势不可挡的冲锋$/,'势不可挡').replace(/^冷酷$/,'冷酷无情').replace(/^狂怒$/,'狂暴').replace(/^感官强化/,'强化感官').replace(/^(?:同侪|人脉)（([^）]+)）$/,'人脉（$1） ×1（对该组织交际检定 +10）').replace('机械附肢操作（武器）','机械附肢操作（武器型）').replace('机械附肢操作（通用）','机械附肢操作（功能型）')).filter(Boolean))];
    for(const [skill,attr] of Object.entries(bases)) a[skill]??=a[attr]-20;
    if (!a.weapons.length) {
      a.weapons.push({name:'徒手',melee:true,range:0,rof:[1,0,0],damage:'1d5-3',type:'I',pen:0,clip:0,ammo:0,reload:'',qualities:'原始'});
      a.notes+=' 未识别出可直接结算的武器，请手动核对。';
    }
    return a;
  }
  return {parse};
})();
globalThis.OWImport=OWImport;
if(typeof module!=='undefined') module.exports=OWImport;
