"""Extract WPS vector tables from the 858 page Deathwatch translation.

Run with DW_PDF_PASSWORD set and PyMuPDF available. No external OCR is
needed. All graphical headings and text in cells are transcribed below.
"""
from __future__ import annotations

import argparse
import json
import os
import re
from bisect import bisect_right
from html import escape, unescape
from pathlib import Path
from collections import Counter

import fitz

BASE = Path(__file__).resolve().parents[2]
DEFAULT_OUT = BASE / "tmp/dw63/tables.json"

# (PDF page, physical table) -> logical sections starting with a picture heading
ILLUSTRATED = {
    (291, 0): {0: "爆矢武器", 8: "等离子武器", 13: "热熔武器"},
    (292, 0): {0: "火焰武器", 5: "实弹武器", 11: "激光武器"},
    (293, 0): {0: "发射器"},
    (294, 0): {0: "链锯武器", 4: "动力武器"},
    (295, 0): {0: "传统武器", 5: "力场武器", 9: "其他近战武器"},
    (296, 0): {0: "手雷/导弹"},
    (297, 1): {0: "异种武器"},
}

# Hand-checked image text indexed by PDF page, table, and row.
NOTES = {
    (141, 0, 27), (208, 0, 3), (306, 0, 10), (343, 0, 11),
    (405, 0, 4), (434, 0, 13), (449, 0, 6), (782, 0, 4), (808, 1, 6)
}


def picture_text():
    text = {}
    for line in """
314/0/2
动力流减弱，导致系统故障与移动困难。
动力盔甲完全停机。
316/0/2
此甲被执着维护，饰以骄傲印记，承载崭新纹章图案，并缀有绶带、头盔羽饰与旗帜展示物，常不屑掩体与潜行。
此甲融入了珍贵稀有的迫害者目标捕捉机魂，她会持续扫描目标、预测射程、风偏与仰角，并被动记录生物特征以供后续瞄准调用，对穿戴者的瞄准与射速进行近乎不可察的调整，有时甚至预判其动作。许多战士对此乖张行为感到不适，但终学会与这第二皮肤意志合一。
-
有些战士生而为杀戮。此甲即为该原型典范，虽制造时间相对较近，无数敌人已学会畏惧其面容。战士佩戴越久，人甲越趋一体。随时间推移，终结人类之敌变得如呼吸般自然。
死亡天使的反应力远超凡人所及。阿斯塔特动力装甲不仅不妨碍战斗兄弟的自然速度，此甲更大力优化增强之。其超灵活关节机制实现更灵巧的重量操控，肌肉反应自动读取器将微小动作转化为动力辅助。
317/0/0
阿斯塔特修会的原始肉体力量已成传奇，动力盔甲更进一步增强之。然此甲使穿戴者之力真正达泰坦级。此甲曾创传说：燃烧车辆被撬起救出受困战友，崩毁建筑由战斗兄弟独力支撑。
虽所有动力盔甲皆可谓威慑，此甲却投射出威胁与暴力气息。其动力核心周期性发出低鸣，常被误认为野兽咆哮。战斗中则化为凶暴嚎叫，直面者真正陷入瘫痪。多次尝试消除此现象未果，技术神甫迄今未能安抚这狂暴机魂。许多穿戴者通过添加恐怖圣物镶嵌与诅咒经文增强效果，使其对敌人脆弱灵魂的冲击大幅提升。
凡人皆需小队领袖，小队领袖需被见闻方能生效。阿斯塔特小队领袖常身先士卒，此类战士数个世纪来荣膺披此甲征战。其传声放大器声如雷鸣，辉煌纹章在战场如烈焰闪耀。
此甲投入重大围城战服役，已适应挥舞重型武器的艰巨使命。无论是持续受到重型爆矢枪稳定远程攻击目标的连续冲击，还是抵御发射等离子炮的狂猛力量，此甲在压力下从无故障。
此甲每位穿戴者皆铭刻针对冒犯帝皇者的复仇誓言。有些铭文谴责单个名字，有些则诅咒整个异形种族或行星人口。历代穿戴者视以帝皇之名施以复仇为荣誉，并将其视作匡正尽可能多的错误的神圣职责。一旦冒犯者受惩，其名将留作他人警示。
608/0/1
角色受惊严重。
恐惧攫住角色，他开始颤抖战栗。
角色因震惊而踉跄后退，远离所面对之物。
角色因恐惧而僵住。
恐慌支配了角色。
角色昏厥倒地。
角色完全崩溃，不受控制地尖叫呕吐。
角色歇斯底里地狂笑，并陷入狂乱。
角色瘫倒在地，呜咽，胡言乱语并撕扯自己的皮肉，无法做任何事。
角色心智崩溃，陷入紧张性精神症。
角色恐惧过度以致心脏骤停。
547/0/1
手臂受能量冲击后完全麻木刺痛。
攻击粉碎手臂，能量刺痛感传至指尖与肩部。
攻击灼烧目标手臂。
攻击的冲击力使目标呕吐。
手臂遭受浅表烧伤，带来剧痛。
攻击使手臂被火焰缠绕，灼烧衣物护甲，并暂时熔合目标手指。
伴随可怕的碎裂声，攻击热量煮沸手臂骨髓导致其粉碎。
能量在肩部灼穿手臂，导致肢体离断。
火焰吞噬目标手臂，血肉烧灼至骨。
攻击将手臂化为灰云，目标倒地即刻死于休克，手中紧握冒烟断肢。
548/0/1
头部擦伤扰乱了目标的感官。
能量冲击使目标目眩。
攻击烧蚀了目标的耳朵。
能量攻击烧尽目标头部毛发并使其因伤眩晕。
能量冲击包裹目标头部，灼烧其面部与头发，毛发尽失，致其发出如受困戈洛科斯兽般的惨叫。
攻击烹煮目标面部，熔毁其容貌并损伤眼睛。
伴随骇人景象，目标头部血肉被烧蚀殆尽，暴露出下方焦黑骨骼与肌肉。
目标的头部在死亡火焰的集会中毁灭，其未能幸存。
攻击产生的超高温使目标大脑爆炸，撕裂其头骨，带火肉块飞溅至邻近者。
攻击产生的超高温使目标大脑爆炸，撕裂其头骨，带火肉块飞溅至邻近者，尸体因惯性飞出。
549/0/1
击打使目标肺部短暂失能。
冲击力击溃目标呼吸。
攻击烹煮目标胸腹部肉体。
能量波纹遍及角色全身，灼烧躯体。
攻击之狂怒迫使目标倒地，其无助掩面痛苦哀嚎。
目标被攻击全力击中，翻滚倒地，伤口升腾螺旋烟尘。
能量攻击之强烈力量烹煮目标器官，以炽热烈焰灼伤其肺与心脏。
能量席卷目标，其皮肤变黑剥落，体脂自衣物甲胄渗出。
目标被火焰完全包裹，皮肤熔化，眼球如过热鸡蛋般爆裂。
目标被火焰完全包裹，皮肤熔化，眼球如过热鸡蛋般爆裂，身上的弹药被连锁触发。
550/0/1
腿部受击导致目标呼吸急促。
腿部擦伤减缓目标行动。
攻击击断目标腿部。
重击腿部引发电流般剧痛窜遍全身。
目标腿部遭受严重烧伤，致衣物护甲与骨肉熔合。
攻击灼伤足部，皮肉焦糊散发恶臭。
能量攻击煎炸腿部，使其沦为焦黑肉糜。
能量灼穿骨骼导致腿部截断。
攻击威力将腿部化为嘶作响的软骨碎块。
伴随恐怖的能量展示，腿部焚化且火焰吞噬目标全身，目标在数秒剧痛中死亡。
551/0/1
攻击将肢体猛力向后甩动，使其痛苦地扭曲脱离躯干
攻击导致肢体骨折。
爆炸让目标手指消失。
爆炸使目标痛苦嚎叫。
爆炸破片撕裂目标手部，扯下血肉。
爆炸攻击粉碎骨骼、撕裂血肉，将目标手臂变为一片红色废墟。
在一阵血肉横飞中，手臂被炸碎。
手臂在爆炸力下解体，并带走大部分肩部和胸部组织，目标惨叫着倒地，在自身的血液和器官积成的血泊中死亡。
随着一声巨响，手臂从目标躯干上被炸飞，飞溅的血滴中目标瞬间死亡。
随着一声巨响，手臂从目标躯干上被炸飞，弹药手雷连锁引爆，场面血腥壮烈。
552/0/1
目标炸退。
目标炸退。
目标的护甲舍身救主。
目标踉跄倒地。
爆炸震荡击倒目标并重创其内脏。
攻击力量撕脱目标大块血肉，留下巨大渗血伤口。
爆炸力撕裂目标皮肉并扰乱其神经系统，将其击倒在地。
目标胸部向外炸开，部分烹煮的器官如河流般倾泻于地，瞬间死亡。
目标被攻击撕成血块，躯干碎片四处飞溅。
目标被攻击撕成血块，身体碎片四处飞溅，附近的角色被血肉及器官淋了一身。
553/0/1
爆炸使目标意识混乱。
爆炸造成强光与巨响。
爆炸使目标面部布满割伤、血肉模糊。
爆炸冲击力将目标击倒。
爆炸掀飞目标脸部皮肉并震破其耳膜。
攻击威力直接导致目标头部爆炸，颈部在随后几分钟内喷涌血液，无头尸身倒地。
目标头部与身躯均被炸成难以辨认的碎块。
一连串令人不适的爆炸使目标头部与躯干撕裂分离，地面留下血腥而黏糊的残迹。
目标以任何有形形式不复存在，完全化为一种绯红色的薄雾。死亡程度已至极点，除非……
目标死亡的方式太过血腥骇人，以致友军惊恐不已。
554/0/1
爆炸的冲击使目标后退
爆炸的冲击力扫倒目标
爆炸的震荡使目标腿部骨裂
爆炸使目标在空中旋转抛飞。
爆炸力炸毁目标部分脚部组织，碎片四散。
爆炸的冲击力粉碎目标腿骨、撕裂皮肉。
爆炸将目标腿部化为一块冒烟肉块。
爆炸在血泉喷涌中撕断腿部，目标倒地，残肢血流如注，瞬间致命。
腿部在血爆中炸裂，目标立即死亡，骨片、衣物和盔甲碎片向四周飞溅。
555/0/1
攻击震麻目标肢体。
打击造成深度瘀伤。
冲击造成碾压性疼痛。
冲击使目标因剧痛而晕眩。
攻击重创手臂，损伤肌肉与骨骼。
攻击粉碎了目标的手部。
伴随一声脆响，臂骨断裂，手臂无力垂于体侧，鲜血滴落地面。
攻击的威力在肩部以下将整条手臂撕离身体，鲜血与碎肉泼洒于地。
在血雨、碎肉与骨渣中，目标的手臂被从身体上撕离。他语无伦次地惨叫，在剧痛中扭动数秒后倒地死亡。
手臂在被撕离时被攻击的巨力粉碎，骨片、衣物与盔甲碎片如破片般四溅。
556/0/1
对躯干的一击令目标窒息。
冲击打空了目标肺部的空气。
攻击折断一根肋骨。
重击挫伤目标，击碎数根肋骨。
对胸膛的沉重一击令目标岔气，他因剧痛短暂蜷缩，在痛苦中吼叫。
攻击将目标击飞倒地。
肋骨碎裂声清晰可闻。
攻击的力道使目标数个器官破裂并将其击倒，他在悲戚的伤痛中喘息。
在攻击的巨力下，目标身体后仰，头部后甩，喷出一股血箭后瘫软在地死亡。
557/0/1
冲击令目标脑中充满可怕的嗡鸣。
攻击使目标眼冒金星。
目标的鼻子在血流如注中炸开。
震荡性打击使目标踉跄。
打击的力道令目标在剧痛中晕眩。
攻击使目标头部猛然后仰，令其踉跄试图控制那令人麻木的疼痛。
攻击猛击目标头部，造成颅骨骨折并撕裂一道长伤口。
攻击粉碎了目标的大脑，鲜血从其鼻孔、口腔、耳朵和眼睛涌出，他未能在此次经历中幸存。
目标的头颅如过熟果实般爆开，血液、骨片与脑浆向四周飞溅。
目标的头颅如过熟果实般爆开，血液、骨片与脑浆向四周飞溅，此次攻击威力如此巨大，以至于穿透了目标并可能击中附近另一目标。
558/0/1
对腿部的轻击令目标喘不过气。
对腿部的擦击减缓了目标速度。
打击击断了目标的腿。
对腿部的沉重一击将剧烈的痛苦传导至目标全身。
强大的冲击造成目标骨骼微裂，带来剧烈痛苦。
目标足部数块小骨如树枝般发出劈啪声断裂。
伴随令人牙酸的碎裂声，腿部断裂，目标在痛苦呜咽中被击倒。
攻击的力道在血流喷涌中撕去了小腿以下部分。
重击撕裂了腿部的血肉，导致血液向四面八方喷溅。就在目标徒劳地试图阻止生命之液的突然涌出时，他倒在一片扩散的血泊中死去。
重击撕裂了腿部的血肉，导致血液向四面八方喷溅。就在目标徒劳地试图阻止生命之液的突然涌出时，他倒在一片扩散的血泊中死去，但目标死亡时的痛苦是如此剧烈，其凄厉的惨叫改过所有声音。
559/0/1
斩切攻击撕落了该手臂持握的任何物品。
深切割导致目标掉落所持物品
撕裂攻击令目标痛苦尖叫。
攻击剥除了肢体皮肤，空气中弥漫着鲜血与他的惨叫。
目标手臂上被撕开一道血腥且痛苦不堪的沟槽。
重击砍入目标手部，撕裂皮肉。
攻击轻易地撕开皮肤、肌肉、骨骼与肌腱，将目标手臂变为悬垂的残骸。
伴随一连串不自然的、湿漉漉的撕裂声，手臂脱离身体，在空中划出一道血色弧线。
攻击干净利落地切过手臂并深入躯干，鲜血与碎肉浸透地面，目标瞬间死亡。
攻击干净利落地切过手臂并深入躯干，鲜血与碎肉浸透地面，目标瞬间死亡。然而，手臂掉落地面时，其手指不受控制地痉挛，扣动了任何持握武器的扳机。
560/0/2
攻击损伤了目标的护甲。
攻击从目标躯干上撕下一大块皮肤，令其痛苦喘息。
大量鲜血从深深的切口涌出，使地面变得湿滑血腥，留下一滩血泊。
重击在目标躯干上划开一道长伤口，令其因剧痛而弯腰。
猛力一击从目标身上撕下大块血肉，并在他紧抱渗血伤口、痛苦尖叫时将其击倒在地。
攻击切开了目标的腹部。
伴随邪恶的撕裂声，目标胸部的皮肤脱落，暴露出肌肉组织的红色废墟。
强力一击将目标自咽喉至腹股沟劈开，暴露出内脏并倾泻于其身前地面。目标就此毙命。
强力一击将目标自咽喉至腹股沟劈开，暴露出内脏并倾泻于其身前地面。目标就此毙命，该区域和目标都浸没在血泊之中。
561/0/1
攻击撕裂了目标面部的皮肤。
攻击切开了目标的头皮，伤口立即开始大量失血。
攻击将目标的头盔从头上一并扯下。
攻击挖出了目标的一只眼睛。
攻击撕开了目标的面部。
当重击暴力划过目标面部时，也带走了其一个重要特征。
在皮肉与牙齿的飞溅中，攻击移除了目标的大部分面部。
攻击切入目标头部侧面，致其眼球爆出，大脑如溢出的果洗般沿脸颊流下。其在倒地前便已死亡。
伴随一声如同湿海绵被撕成两半的声响，目标的头颅脱离身体，在空中划过，在不远处沉闷地落地。
伴随一声如同湿海绵被撕成两半的声响，目标的头颅脱离身体，在空中划过，在不远处沉闷地落地。目标的颈部如洪流般喷出鲜血，浸湿附近所有人。
562/0/1
攻击将肢体向后击打，使其痛苦地扭离身体。
目标的膝盖骨裂开。
攻击从腿上撕下一长条皮肉，导致血液从伤口涌出。
攻击将膝盖骨从目标腿上撕离，导致腿部塌陷。
在血雾中，目标腿部被切开，暴露出骨骼、肌腱与肌肉。
重击削去了目标脚部末端几厘米。
攻击的力道深深切入腿部，磨碎骨骼、撕裂韧带。
单次血腥劈砍便将腿部从目标身上剁下，生命之液喷溅于地。
伴随一声肉斩闷响，腿部自髋部断开。目标惨叫着倒地，片刻后死亡。
伴随一声肉斩闷响，腿部自髋部断开。目标惨叫着倒地，片刻后死亡，血潮如此汹涌，让周围人踉跄。
833/0/0
仅仅对维卡伊喊叫或试图命令他。
用武器做出威胁姿态或试图包围他。
试图粗暴对待维卡伊或以武力制服他，会遭到与针对他使用的力量成比例的暴力回应。
不先杀死维卡伊而制服他是可能的，但既有问题又危险。任何搏斗或枪战都会使他携带的数据核心处于危险之中。
可以通过逻辑清晰的语言方式，或更好的是使用正确的机械语，直接与维卡伊交流并让他恢复理智。
833/1/0
在浸血的兜帽下，一个通讯器噼啪作响，一个威严的声音厉声说道：|死亡守望杀戮小队已确认身份。我是生物贤者扎尔多斯·维卡伊……[代码中断，故障]……我受伤了，正在执行紧急协议[警告，警告]……完整维持意识[偏差，偏差，偏离]已不再可能，立即引导我前往撤离点，[万机神意志]确认服从。虫群正在逼近，此月将亡。确认服从。信息重复……
834/0/0
你们身负火焰之翼，降落到一个垂死世界饱受折磨的大地。|在你们空降舱雷鸣般、幽闭的舱体内，对感官的冲击以及挤压G力施加在你们身体上的剧痛足以杀死一个凡人，而在舱外，装甲陶钢如流星般燃烧。但你们并非承受此烈火试炼的凡人——你们是星际战士，帝皇选中的死亡天使。在你们脑海中，你们回放着任务简报，以完美的清晰度重现。下方的世界是坦塔洛斯，卡斯托贝尔星系边缘的一颗资源卫星，一个大吞噬者颚口正收紧合拢的星系。你们的心神聚焦于任务目标，你们回想起来自世界表面的最后一次广播——一个冰冷、严厉的声音在静电的尖啸中从通讯网中厉声传出：|“致死亡守望舰船雷霆箴言号。我是生物学贤者扎尔多斯·维卡伊。我的运输载具严重受损，被迫在前往汇合点途中坠毁着陆。我幸存，数据核心幸存。我要求从此位置立即撤离。虫群正在逼近，坠机地点不安全，我将在附近寻找庇护所等待你们抵达。数据核心必须存活并取回。位置信息随后传输。只要机械之魂尚存，我将重复此信息。信息结束。”|声音中断，随后是一阵快速的圣二进制代码急响，然后重新开始：|“虫群，五小时倒计时，五小时后整个区域将被亵渎的尖牙、毒液与利爪之潮扫清生命。五小时。五小时倒计时。”
835/0/0
逆向推进器如暴怒神祇的一击般锤击着你们。空降舱门炸开，你们从碰撞束缚中跃出，动力盔甲系统已启动，自动感应器追踪，武器在手。天光渐暗，透过盔甲的过滤器，你们在刺骨寒冷的空气中察觉到两种弥漫的气味：燃烧的化学品和人类的鲜血。
839/0/0
>“早在你们看到飞行器本身的残骸之前，坠毁在焦黑土地上留下的锯齿状伤痕就已映入眼帘。这艘矛头状的鸢级星际运输艇，曾是一台强大的机器，如今撞毁在坠机冲击掀起的凹凸土堤上，脊背断裂，船体装甲板如纸张般撕裂。尽管残骸一片狼藉，但显然这艘船的聚变反应堆和燃料管线在撞击时并未破裂，否则此地只会剩下一个发光的弹坑。后部装甲船首舱的舱门敞开着，紧急爆炸螺栓已被击发以便乘员逃生，但不见他们的踪影，也没有任何其他生命的迹象。”
841/0/0
>“经过一片崎岖但开阔的地面，地形变得相当平坦。两个平行的百米长混凝土装载平台坐落在一条东西走向、抬高的工业磁轨两侧的土石堆积而成的粗糙侧线上。紧急照明在对侧平台远端的一个矮墩车站岗亭中闪烁。”
842/1/0
>“当你们绕过峭壁间的一个缺口，看到一片从崎岖地形中开凿出来的开阔区域，一条东西走向、抬高的磁浮轨道居于主导地位。轨道高耸而寂静，其运行特有的嗡鸣声已停息、消失。”
843/0/0
>“一个被刺丝网围栏环绕的小型装甲掩体矗立着，围栏上挂着几块警告擅入者将面临处决的告示牌。掩体前的地面上散落着噩梦般的蝙蝠状生物的碎片残骸，你们认出是泰伦虫族带翼武士虫。掩体屋顶上可能造成其死亡的自动重型爆矢枪，现在静静地悬挂着，已停用。掩体及其装甲门看起来完好无损。”
844/0/0
>“在一座俯瞰该区域的崎岖、嶙峋的山峰顶端，一座饱经风霜、钢制侧壁的锥形塔刺入寒冷的天空，顶部是一个骨架状的上行链路天线。”
844/1/0
>“当你们接近一道切入地表的宽阔沟壑时，你们听到了激光枪特有的清脆爆裂声和匆忙吼出的命令的沉闷轰鸣。悄无声息地登上附近的悬崖以获得更清晰的战术视野，你们向下望向沟壑，看到下方一辆八轮货运车的倾覆残骸。一辆坠毁的载具在一侧，十六名衣衫褴褛的帝国卫队士兵占据了防御阵地，蜷伏在岩石中的射击位置。更多卫队士兵的尸体散布在周围，其中混杂着十几具泰伦虫族带翼武士虫——这些巨大、蝠翼的噩梦生物，长着浸满鲜血的镰刀状利爪——的扭曲烧焦残骸。”|>“在士兵中醒目挺立的是一个的年轻帝国政委身影，他的黑色长外套破烂不堪、血迹斑斑。他毫不畏惧或担忧自身安危，正对部下高喊着训诫，要他们坚守阵地，为帝皇的荣耀而死。在他们前方，沟壑的远端，岩石间泛起涟漪般的动静，泰伦虫族正在集结，准备发动另一波攻击。”
846/0/0
>“主精炼复合体坐落在一块从下方苔原凸起的锯齿状岩石高原上。其真实范围只有一部分显露为管道网络、天线塔和矮墩的金属支撑建筑组成的不规则冠冕，突出在岩石之上。万籁俱寂，只有头顶电缆线在刺骨寒风中的摆动声。”
847/0/0
>“精炼厂复合体门房的宽阔机库门像一张破碎的大嘴般敞开着，通向内部的运输车库黑暗。此地似乎已被遗弃和废弃，碎片和旧文员手写单据在寒风中四处翻飞，这些文件无疑是在恐慌的逃亡中被散落的。曾停放在此的货运车和其他载具已无迹可寻，只有布满车辙的土地。”
848/0/0
>“随着密封门被突破，可以看到一个昏暗的房间，里面堆满了机器、控制台和悬挂的电缆。昏暗的绿色应急灯光在房间各处闪烁，突然随着金属落地的哗啦声，一个工业机仆沉重的身躯在对面的墙边展开。”
848/1/0
>“独立设置在一处，一排巨大的铁黑色圆顶从岩石高原上凸起，上面装饰着古老的危险与死亡警告符号。你们知道这些可能只是该设施庞大的储存和混合罐的顶部尖端，里面充满了高压下易挥发的钷素和气体。”
850/0/0
>“你们察觉到一个突如其来的声响，出人意料且令人毛骨悚然，如同低沉的连绵雷鸣迅速逼近。你们震惊地意识到，这是泰伦虫群到来的声音——由成千上万只奔跑的利爪与无数渴望盛宴的獠牙碰撞所组成的恐怖合鸣。死亡已至。|恰在此时，宛如帝皇亲自派遣的救赎，雷鹰炮艇冲破了你们头顶沸腾的紫黑色云层。它漆黑的船体布满了酸液腐蚀的坑洼，但引擎却喷吐着白热的烈焰，蔑视着风暴。飞行员不敢降落，而是以精湛的技艺在悬停中打开了主舱门，你和你的同伴们跃入其中，安全了。舱门合拢之际，你回头一瞥，只见一股无边无际的恐怖浪潮开始席卷下方饱受蹂躏的大地，注定毁灭的坦塔罗斯，最终在你脚下走向了终结。|然而，你们已从死亡之颚中逃脱，并将继续守望另一天。”
""".strip().splitlines():
        if re.fullmatch(r"\d+/\d+/\d+", line):
            page, group, row = map(int, line.split("/"))
        else:
            if line != "-":
                text[page, group, row] = line
            row += 1
    return text


IMAGE_LINES = picture_text()


def layout(page, drawings):
    lines = []
    for block in page.get_text("dict", flags=0)["blocks"]:
        for line in block["lines"]:
            if line["dir"] == (1, 0):
                lines.append([*[round(f, 2) for f in line["bbox"]],
                              "".join(s["text"] for s in line["spans"])])
    return dict(d=[[a["type"], *[round(v, 2) for v in a["rect"]],
                    round(a["width"] or 0, 2)] for a in drawings], l=lines)


def get_groups(n, p):
    """The four long horizontal strokes mark each double-rule frame.
    The vertical strokes are segmented at every row, even on white rows.
    """
    d = p["d"]
    thick = any(a[-1] == 1.44 for a in d)
    horiz = [a for a in d if a[0] == "s" and a[2] == a[4]]
    h = [a for a in horiz if a[3]-a[1] > 300 and (a[-1] == 1.44 or not thick)]
    if n == 28:  # two equipment lists with uneven bottom edges
        h = horiz[:2] + horiz[4:8] + horiz[10:]
    v = [a for a in d if a[0] == "s" and a[1] == a[3]]
    for i in range(0, len(h), 4):
        _, x0, y0, x1, _, w = h[i]
        if i+3 >= len(h):
            assert n == 297
            y1 = 679.65
        else:
            y1 = h[i+3][2] + w/2
        y0 -= w/2
        edges = [a for a in v if abs(a[1]-x0) < w and y0-.5 <= a[2] < y1]
        assert edges, (n, h[i])
        ys = [round(y0, 2)] + sorted(set(a[4] for a in edges if a[4] < y1-3)) + [round(y1, 2)]
        rows = []
        for top, bot in zip(ys, ys[1:]):
            fills = sorted(a for a in d if a[0] == "f" and top <= (a[4]+a[2])/2 < bot)
            lines = [a for a in p["l"] if top <= (a[3]+a[1])/2 < bot and x0 <= (a[2]+a[0])/2 < x1]
            rows.append([top, bot, fills, lines])
        yield [x0, ys[0], x1, ys[-1]], rows


def sections(n, g, bb, rows):
    """Split adjacent tables when the headings or column grid change."""
    sections = ILLUSTRATED.get((n, g), {0: ""})
    if n == 24:
        sections = {0: "", 11: ""}
    elif n == 326:
        sections = {0: "", 5: ""}
    elif n == 207:
        sections = {0: "", 6: ""}
    elif rows[0][-1] and rows[0][-1][0][4] == "WS":
        sections = {0: "", 2: ""}
    for i, j in zip(sections, [*sections, len(rows)][1:]):
        box = [bb[0], rows[i][0], bb[2], rows[j-1][1]]
        yield i, sections[i], box, rows[i:j]


def text_html(lines, width):
    out = ""
    last = None
    for line in lines:
        text = escape(line[4].strip())
        if last:
            if (last[4].endswith(("：", "。", "！", "；")) or
                    (width > 200 and last[2]-last[0] < width-44 and line[1] > last[1]+7)):
                out += "<br>"
            elif re.search("[A-Za-z]$", last[4]) and re.match("[A-Za-z]", text):
                out += " "
        out += text
        last = line
    return re.sub(r"(?<=[A-Za-z0-9]) +(?=[一-龥])", "", out)


def logical_table(n, g, start, caption, bb, rows, audit):
    # Shading alternates every row. Gear lists use a checkerboard instead.
    pattern = max((r[2] for r in rows), key=len)
    gear = len(pattern) == 1 and pattern[0][3]-pattern[0][1] < 300
    cuts = ([(bb[0]+bb[2])/2] if gear else
            [(a[3]+b[1])/2 for a, b in zip(pattern, pattern[1:])])
    if any(l[4] == "WS" for l in rows[0][-1]):
        # Stats shade the tens digit only. The next tens cell is the boundary.
        cuts = [p[1] for p in pattern[1:]]
    bounds = [bb[0], *cuts, bb[2]]
    cols = len(cuts)+1
    has_caption = (caption or n == 24 or (n != 309 and cols > 1 and
                   len(rows[0][-1]) == 1 and not rows[0][2]))
    has_header = bool(has_caption or (cols > 1 and not rows[0][2] and
                      n not in (28, 29, 309, 310, 317, 336, 337, 383, 385)))
    header = []
    html = "<table>"
    if has_caption:
        caption = caption or text_html(rows[0][-1], bb[2]-bb[0])
        html += "<caption>" + caption + "</caption>"
        rows = rows[1:]
        start += 1
    body = []
    for i, (top, bot, fills, lines) in enumerate(rows):
        span = cols > 1 and ((not gear and len(fills) == 1) or (n == 309 and i == 0) or
                            (n, g, i+start) in NOTES)
        cells = [[] for _ in range(1 if span else cols)]
        for line in lines:
            k = 0 if span else bisect_right(cuts, (line[0]+line[2])/2)
            cells[k].append(line)
            if not span and min(line[0]-bounds[k], bounds[k+1]-line[2]) < -1:
                audit.append(("overlap", n, g, i+start, k, line[4]))
        values = [text_html(cell, (bb[2]-bb[0]) if span else bounds[k+1]-bounds[k])
                  for k, cell in enumerate(cells)]
        if n == 855 and cols == 9 and i == 1:
            # The two source boxes for Toughness read "38" and "0".
            # Do not silently turn this into either 38 or 380.
            values[3] = " ".join(escape(line[4]) for line in cells[3])
        image_text = IMAGE_LINES.get((n, g, i+start))
        if image_text:
            img = escape(image_text).replace("|", "<br>")
            if n >= 833 and (n, g) != (833, 0):
                values[-1] = img  # Includes the embedded, selectable punctuation.
            elif n in (314, 316, 317):
                name, _, effects = values[-1].partition("<br>")
                values[-1] = name+"<br><i>"+img+"</i><br>"+effects
            else:
                values[-1] = "<i>"+img+"</i><br>"+values[-1]
        if not all(values) and n in (28, 292, 294, 295):
            # Uneven gear lists and inapplicable range, rate, magazine, etc.
            values = [val or "—" for val in values]
        if not all(values):
            audit.append(("empty", n, g, i+start, values))
        if i == 0 and has_header:
            header = [unescape(v) for v in values]
            html += "<thead><tr>" + "".join("<th>"+v+"</th>" for v in values) + "</tr></thead>"
        else:
            attr = f' colspan="{cols}"' if span else ""
            body.append("<tr>"+"".join("<td"+attr+">"+v+"</td>" for v in values)+"</tr>")
    html += "<tbody>" + "".join(body) + "</tbody></table>"
    return dict(page=n, bbox=bb, cols=cols, header=header, html=html)


def extract(layouts):
    tables, audit = [], []
    for n, p in layouts:
        for g, (bb, rows) in enumerate(get_groups(n, p)):
            for start, caption, box, sub in sections(n, g, bb, rows):
                table = logical_table(n, g, start, caption, box, sub, audit)
                # Preserve non-space characters, including stars and
                # punctuation interleaved with picture text.
                raw = "".join(l[4] for row in sub for l in row[-1])
                printed = unescape(re.sub("<[^>]+>", "", table["html"]))
                missing = Counter(re.sub(r"\s+", "", raw)) - Counter(printed)
                if missing:
                    audit.append(("missing", n, g, start, dict(missing)))
                tables.append(table)
    return tables, audit


def page_layouts(pdf):
    for n, page in enumerate(pdf, 1):
        drawings = page.get_drawings()
        if drawings:
            yield n, layout(page, drawings)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--pdf", type=Path)
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()
    path = args.pdf or next((BASE / "死亡守望").glob("死亡守望*.pdf"))
    with fitz.open(path) as pdf:
        if pdf.needs_pass and not pdf.authenticate(os.environ["DW_PDF_PASSWORD"]):
            raise ValueError("Cannot open Deathwatch PDF")
        assert len(pdf) == 858, "This extractor requires the 858-page translation"
        tables, audit = extract(page_layouts(pdf))
    args.out.parent.mkdir(exist_ok=True, parents=True)
    args.out.with_suffix(".audit.txt").write_text("\n".join(map(str, audit)), encoding="utf-8")
    if audit:
        raise ValueError(f"Check {len(audit)} issues in {args.out.with_suffix('.audit.txt')}")
    if len(tables) != 470 or len(set(t["page"] for t in tables)) != 297:
        raise ValueError("Unexpected logical table or page count. Check source edition.")
    args.out.write_text(json.dumps(tables, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{len(tables)} tables across 297 pages, {len(IMAGE_LINES)} transcribed image passages")


if __name__ == "__main__":
    main()
