# 战锤40,000跑团档案馆 · 40K TRPG

[进入档案馆](https://haemonculus-wh40k.github.io/40KTrpg/) · [帝国内政部](https://haemonculus-wh40k.github.io/40KTrpg/administratum/) · [帝国文书局](https://haemonculus-wh40k.github.io/40KTrpg/dispatch/)

[下载战锤40K人物卡生成器 D100 v1.0.11](https://haemonculus-wh40k.github.io/40KTrpg/downloads/战锤40K人物卡生成器-Win64-D100-1.0.11.zip)　作者 **伟大的lichzeta**。适用于 Windows 64 位，ZIP 约 34.2 MiB。升级前请备份角色和团规。将压缩包完整解压到新目录后运行 `战锤40K人物卡生成器.exe`，保留同级的 `_runtime` 文件夹。五套战斗终端均支持 JSON、TXT 和 MD。要保留装备别名、单件品质、自定义武器和弹药库存，请选开卡器保存的新版 JSON。

**导入战斗装备**　使用 D100 v1.0.11 的个人存档。先在生成器里给同型号的武器分别起名、设置品质并装弹，再导入对应终端。死亡守望读取当前任务。自定义武器请按生成器的标准格式填写类别、伤害、穿甲和特性，枪械还需射程、射速和弹匣。缺少固定数据的武器请按导入提示补录。

**弹药与装填**　开火扣当前弹匣，同一批随身备弹由关联武器共用，完成装填时才按实际补入量扣除。已消耗、已装入其他武器和留在仓库的弹药不计入备弹。若有库存却缺少武器关联，终端标为「待选备弹」，可在装备编辑里选择「装填来源」或「GM 手动管理」。切换来源只改变备弹扣除位置，换弹种时请核对武器参数和特性。没有弹量记录的旧卡仍按原来的方式初始化。条件效果、临时修正和团规请由 GM 核对。

首页可以检索五套中文规则书的标题和正文，按规则筛选后直接打开对应章节。按 `/` 可聚焦搜索框。在阅读器左上方能切换到当前规则的战斗终端和速查页。

| 规则 | 中文资料 | 跑团工具 | 离线规则书 |
| --- | --- | --- | --- |
| 黑暗异端 1e | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/darkheresy/) | [审判庭数据板](https://haemonculus-wh40k.github.io/40KTrpg/forthefalsegod.html) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=darkheresy) | [CHM v6.4](darkheresy/downloads/黑暗异端1e汉化整合v6.4.chm) |
| 死亡守望 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/deathwatch/) | [战斗终端](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=deathwatch) | [CHM v6.3](deathwatch/downloads/死亡守望整合v6.3.chm) |
| 行商浪人 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/roguetrader/) | [个人战](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader) · [星舰战](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader&mode=void) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=roguetrader) | [CHM v6.3](roguetrader/downloads/行商浪人整合v6.3.chm) |
| 唯有战争 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/onlywar/) | [步兵战与战友](https://haemonculus-wh40k.github.io/40KTrpg/battle/onlywar.html) · [载具战](https://haemonculus-wh40k.github.io/40KTrpg/battle/onlywar.html?mode=vehicle) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=onlywar) | [CHM v6.3](onlywar/downloads/唯有战争整合v6.3.chm) |
| 黑色远征 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/blackcrusade/) | [战斗终端](https://haemonculus-wh40k.github.io/40KTrpg/battle/blackcrusade.html) · [恶名与堕落](https://haemonculus-wh40k.github.io/40KTrpg/battle/blackcrusade.html?mode=chaos) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=blackcrusade) | [CHM v6.3](blackcrusade/downloads/黑色远征整合v6.3.chm) |

## 上桌使用

- **黑暗异端 1e**　支持手动建单位、导入角色、先攻、攻击结算、战术地图和 [灵能速查](https://haemonculus-wh40k.github.io/40KTrpg/forthefalsegod.html?view=powers)。侧栏的灵能速查收录 82 项一版核心灵能，可按学派、动作与维持条件筛选。点星标收藏，或在攻击和检定页用速查弹窗。查完返回原页会保留手填骰点。[DH 角色卡模板 V3.72.xlsx](darkheresy/downloads/DH角色卡模板V3.72.xlsx) 可直接导入。首页的「离线资源」提供单文件数据板，英文页码链接需要在 HTML 旁放置自己的 `PDF原文` 文件夹。
- **死亡守望**　v6.3 核心采用短人工匠译本，含十四章与预设剧本。新版还收录《战斗仪式》两章、《失落灵魂之舟》、阿克戎斯突出部、战团与混沌势力等中文资料。参见[来源与原文疑点](deathwatch/index.html?doc=about.html)及[构建说明](tools/deathwatch.md)。
- **[死亡守望战斗终端](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch)**　可直接使用演练队伍，或点「新遭遇」导入开卡器的 DW JSON、TXT 或 MD。TXT / MD 带有最终属性和能力说明。JSON 草稿没有记录的临时掷骰与改装请按提示核对。选行动者、武器、攻击方式和目标，预览时可以逐击改骰，确认后扣弹、应用伤害或规模损失。
  - [单人模式](battle/?system=deathwatch&view=solo)按战团和等级显示能力。[小队与凝聚力](battle/?system=deathwatch&view=squad)可指定队长、宣誓、核对支援范围、集结与发动战术。队长从这里处理待抵御的凝聚力损害。战术地图可提供距离，也能手填。
  - 点击单人或小队面板的「战团能力速查」，可按等级预览开卡器的 51 个战团，并将所选战团和等级应用到当前成员。新星战士、撕肉者、绯红之拳和美杜莎之子可改用另一套建卡方案。子团默认只继承能力，不自动跨团共享。扩展依据 *Rites of Battle*、*First Founding*、*Honour the Chapter* 和 [Living Errata v1.1](https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf)。
  - 攻击预览列出已计入的命中、穿甲、伤害和防御修正。按需要勾选突袭、兽人、人数优势等条件。额外移动、叙事限制及未列入预览的条件由 GM 确认。
  - [集群战斗](battle/?system=deathwatch&view=horde)提供五种模板，支持规模、射击次数、附加伤害、士气、压制和集群对决。表 13–1 未列出的体型可由 GM 覆盖。
  - 依据英文核心书及 [Living Errata v1.1](https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf)。武器预设中「可选 1.1」为勘误附录的替代数据。每次结算一个目标，分火、特殊重掷、反应转让和未自动处理的扩展能力由 GM 按提示裁定。
- **行商浪人个人战**　首次打开可试用演练队伍。点「新遭遇」后导入 D100 开卡器的 RT 人物 JSON、TXT 或 MD，也可手动添加角色。导入时请核对穿戴和扩展效果，文本卡可直接读取最终检定值。选择行动者、武器、攻击方式和目标，投骰后可逐击分配目标、核对部位与伤害，再确认扣弹、扣血。「职业与天赋」同时列出双方的规则提示。连射散射默认依勘误 1.4 封顶，贴身时可改用核心书第 243 页示例。
- **行商浪人星舰战**　导入开卡器的 `.dynasty.json`、含自建旗舰的 RT 人物 JSON 或舰船 TXT / MD，也可选船壳手动装备。开战前按场景编辑舰位和航向。先机动，再为各组舰炮指定目标和次序。选择合并齐射后，同一目标的宏炮合并扣甲，光矛逐击结算。可从本机个人战选择军官，两个战场单独存档。登舰、鱼雷、舰载机、新星炮、组件损伤及未列出的特殊效果由 GM 裁定。
- **唯有战争**　v6.3 收录中文核心 v0.9（第一至八章、附录）、《人类之盾》v0.75 以及两份 GM 资料。详细范围与译者见[整合说明](onlywar/index.html?doc=about.html)。首页默认跳过两份 GM 资料，书内全文搜索可选包含。战友与载具补表另见[勘误与补遗](onlywar/index.html?doc=errata.html)及 [FFG 官方勘误 v1.0](https://images-cdn.fantasyflightgames.com/ffg_content/only-war/IGP03_Only%20War%20Living%20Errata%20v1_0%20WQFIN.pdf#page=2)。
  - [步兵战](battle/onlywar.html)可从训练示例开始，也可手动添加或批量导入 D100 的 OW 个人 JSON、TXT、MD。支持 20 个预设兵团与 12 个基础专长。混编兵团请用 TXT 或 MD，自建兵团的最终属性请核对卡面。角色卡不包含的状态由 GM 在管理属性、管理装备中补录。战友跟随角色行动，注意协同距离、阻隔和通讯条件。选武器、射击模式和目标后可输入手掷结果。范围偏移、特殊指令与致命伤后续效果需按提示裁定。
  - [载具战](battle/onlywar.html?mode=vehicle)可选制式或自定义载具、武器与车组。从个人战复制乘员后，两边的记录分别维护。按先攻处理驾驶、机动、射击与维修，选受击装甲面，首击反转命中骰，后续命中对同车逐发查部位。分配给别车的额外命中由 GM 另算。
  - [战友与命令](battle/onlywar.html?mode=orders)和[军需申请](battle/onlywar.html?mode=kit)分别处理协同、伤亡与后勤检定。速查含 16 张个人致命伤表、载具表 8-23 至 8-31、核心专长和扩展战友指令、[五系灵能](tables/index.html?system=onlywar&id=powers)。点击灵能或指令名可打开对应中文条文。
- **黑色远征**　v6.3 收录中文核心 v1.0 全十二章与 FAQ、《命运之书》《鲜血之书》《纵欲之书》《腐烂之书》、两份补充译文、三份冒险资料和四份工作簿。《腐烂之书》中文正文从第二章开始。《束缚契约》使用所提供的 DeepSeek 机译稿，预设卡参照原版重排，部分说明保留英文。详见[整合说明](blackcrusade/index.html?doc=about.html)、[勘误与补遗](blackcrusade/index.html?doc=errata.html)和 [FFG 官方勘误 v1.0](https://images-cdn.fantasyflightgames.com/ffg_content/black-crusade/support/faq/BCP01_Black%20Crusade%20Errata_English_CS3%20HQ.pdf)。首页搜索默认隐藏剧透内容，书内可自行开启。
  - [战斗终端](battle/blackcrusade.html)可用训练示例，或手动添加、批量导入 D100 开卡器的 BC JSON、TXT、MD。支持 26 个原型和 107 种武器预设。自选装备和逐件配置可用新版 JSON，特殊天赋与赠礼效果请核对，随行仆从需单独添加并指定主人。选角色、武器和目标后可手动填骰、结算攻击、调整先攻与伤势。侧栏有擒抱、仆从忠诚与代受攻击、集群规模与溃败等操作。集群命中修正可改，未满 30 暂按 +30。光环、范围、过热反伤与致命效果等由 GM 裁定。
  - [恶名与堕落](battle/blackcrusade.html?mode=chaos)按阵营和堕落阶段列出可用能力。牺牲恶名求生与失败惩罚会一并更新堕落和待处理的[赠礼](battle/blackcrusade.html?mode=gifts)。[战帮契约](battle/blackcrusade.html?mode=compact)按目标记录奖励，签订前勾选参与者，结算前确认名单。献神临时属性加值由 GM 处理。[获取与交易](battle/blackcrusade.html?mode=requisition)依英文核心第 306 页默认按修正总和判断越界，也可切换为按修正后的目标值判断。
  - [灵能速查](battle/blackcrusade.html?mode=powers)含核心 54 项、《命运之书》52 项和 3 个附带反应。点名称回查条文，点「带入」填写聚焦属性与难度。终端可结算强度、聚焦、现象和事故，对抗、特殊效果及动作消耗由 GM 应用。[规则速查](tables/index.html?system=blackcrusade)另有 16 张致命伤表、四神赐福、恶魔武器、36 名核心敌手等。手册另收 7 份涉及剧情的角色资料。
- **灵能速查**　[死亡守望](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch&view=powers)与[行商浪人](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader&view=powers)分别收录 118 项（含 103 项智库灵能与 15 项敌方灵能）和 189 项（含导航者与星舰扩展动作）。可按名称、效果或英文书名检索，展开查看动作、检定、范围、维持与原书页码。星标按规则保存在本机。DW 可读取角色的已知灵能，RT 可在属性中手填。进入 RT 星舰战后打开灵能速查，默认列出 19 项星舰扩展动作，点重置可查全部。导航者的 29 项能力单独筛选，参见 [RT 官方勘误 v1.4](https://www.fantasyflightgames.com/ffg_content/rogue-trader/support/faq1-4/Rogue%20Trader%20Errata%20v.%201.4%20WQ.pdf)。
- **规则速查**　收录战斗和战地补给用表。可按表名、别称或正文检索，收藏常用表，输入点数定位。命中部位支持交换十位和个位，致命伤按伤害类型和部位选择。《死亡守望》和《行商浪人》的战斗终端会把累计致命伤点数带到对应表格。角色创建、职业和晋升请在首页或完整规则书检索。
- **行商浪人 v6.3**　新增[《黑暗亲族》](https://haemonculus-wh40k.github.io/40KTrpg/roguetrader/?doc=kin.html)，重排跨页表格和分组表头，补齐职业晋升、灵能及致命伤等漏项。表 6-2、6-3 和 9-11 另附独立速查。[校对记录与重建说明](roguetrader/docs/行商浪人整合v6.3_校对记录.md)列出来源和需 GM 裁定的原稿分歧。
- **[帝国内政部](administratum/index.html)**　五套规则共用的跑团工具清单。所有生成器都使用本地词表或绘图，不需要账户或外部服务。生成的情节和批示供 GM 即兴使用。
  - [帝国人口登记处](administratum/index.html?tool=npc)可指定姓名、出身、阶层、组织和忠诚度，也可随机生成。可为 NPC 和巢都街区单独关闭 GM 情报。另有星舰命名、遗物鉴定、机魂故障诊断、星语通讯、官僚审批、审判庭案件编号和死亡证明。纯洁印记支持自拟誓言与透明 PNG。
  - 点击锁形图标，重新生成时可保留该项及相关设定。「上一份」可撤回最近的生成结果。本机档案最多保存 100 份，包含 GM 情报与星语原讯，共用设备上请在使用后删除。
  - 「制作文书图」提供档案、圣堂、军令、公报、终端、星图、账簿和碑铭八种版式。点缩略图可预览，还可独立切换九种纸张和五枚签发纹章。编辑字段、隐藏栏目或填写附记后可存为高清 PNG 或轻量 JPG，生成记录和存档保持原样。舰名备选默认不印，可手动勾选。
  - 「合并本机档案」可给主件追加最多三份存档，按选择顺序拼成长图。比如先存一份 NPC 户籍和一份星语译电，再开审判庭案卷，把两份存档附在卷后。
  - [纯洁印记](administratum/index.html?tool=seal)内置 48 则原创中拉双语箴言，按守护、远征、悔罪、机魂、肃清、虔信、殉道和审判分类。可随机抽取或指定某一则，锁定箴言会一并锁住拉丁文。纸带可选中拉对照、拉丁碑铭或中文竖排。自拟箴言时可自行填写拉丁题辞。印记可单独导出透明 PNG、制作宣誓见证书，或存档后盖在其他文书上。
  - 点印记缩略图可在 12 种式样间切换，保留当前箴言和锁定项。可以套用各款搭配，也可取消勾选「套用推荐配色与印模」，自己搭配 13 枚印模、10 种封蜡和 8 种纸带。点预览放大查看。其他工具的「制作文书图」里，选好要加盖的印记后也能单独换款，存档原件保持不变。
  - 出图、合卷、「复制公开内容」和「送至文书局」只取公开字段。星语译电按选定的干扰强度呈现，选择「清晰」时译电与原文一致。送出的来稿在当前标签页独立保存，不影响文书局的常规草稿。
- **[帝国文书局](dispatch/index.html)**　提供 21 套预设，点「展开其余 12 套」可查看新增样式。可单独选正中敕书、竖脊卷宗、横式电报、尖拱圣龛、双栏公报或绶带军令，再配纸张、抬头花体、纹章与封蜡。正文中的 `[[机密]]` 会在预览和导出的 PNG 中涂黑。
  - 点「添加纯洁印记」，从本机档案中选取，或直接搭配箴言和式样。也可以在生成器里点「贴到文书上」，将当前预览的印记带回草稿。正文、署名和原有印记都会保留。
  - 拖动印记移位，拖动上方圆柄旋转、右下角方柄缩放。还可输入角度、宽度和中心位置。每份文书最多贴 12 枚，可逐枚调整、替换、置顶或移除。点「完成」收起选框，再点印记即可继续调整。草稿会保存各枚印记，复制或导出时会合成一张图片。

手机上可横滑先攻序列切换角色或星舰。点名字只切换行动者，点「下一位」或「下一舰」才会推进回合。DW 和 RT 对同一目标换武器时会保留临时 TB、掩体设置，切换目标后按新目标资料重新填写。

战斗存档、收藏及文书草稿保存在当前浏览器，旧站的数据不会自动迁移。文书的本地草稿含未遮盖的原文，在共用设备上使用后可点「清空草稿」。

## 维护

用 `node --test tools/test_administratum.cjs` 核对十个生成器的选项组合与关联字段。安装 Playwright 和 Chrome 后，运行 `node tools/check_administratum_ui.cjs` 检查站点与本地文件入口、桌面与手机布局、锁定重掷、存档、公开资料复制、文书来稿与 PNG 导出。

网站使用相对路径，可在仓库根目录运行 `python -m http.server 8000` 预览。浏览器直接打开本地 `index.html` 也可以阅读，部分浏览器会限制本地文件的跨页高亮或存储。

- `tools/export_chm_web.py` 从 CHM 工程导出阅读器及正文，保留门户导航。向另一份检出目录导出时，`--write-landing` 可同步首页、工具和下载文件。
- 死亡守望的角色导入、攻击、小队与集群规则可用 `node --test tools/test_dw_import.cjs tools/test_dw_engine.cjs tools/test_dw_squad.cjs tools/test_dw_horde.cjs tools/test_dw_chapters.cjs tools/test_dw_powers.cjs tools/test_rt_powers.cjs` 检查。
- 行商浪人武器与舰战用表由 `python tools/build_rt_battle.py` 从本站手册生成，需要 lxml。用 `node --test tools/test_rt_import.cjs tools/test_void_import.cjs tools/test_rt_engine.cjs` 运行模拟开卡器档案和规则回归测试。
- 更新手册后，使用安装了 lxml 的 Python 运行 `python tables/build.py`，从当前站点正文、审判庭数据板与 `tables/rt-supplement.json` 重建 DH、RT、DW 战斗速查。请同时核对跨页表格、缺项提示与战斗终端直接引用的表格编号。
- OW 使用 `tools/ow_books.py` 中列出的四份 DOCX，放在仓库同级的「唯有战争」目录下。安装 Python 的 lxml、python-docx，核对本机 HTML Help Workshop 编译器路径，在 Windows 上依次执行 `python tools/ow_tables.py`、`python tools/ow_books.py` 和 `python tools/export_chm_web.py --site onlywar --repo .`。编译后可用 `node tools/ow_books_check.cjs` 检查手册，用 `node --test tools/test_ow*.cjs` 运行角色、规则、表格与终端测试。
- BC 的原稿目录为仓库同级的「黑色远征」。Windows 下安装 PyMuPDF、pypdf、pdfminer.six、Pillow、openpyxl、lxml、python-docx，核对 HTML Help Workshop 的 `hhc.exe` 路径。依次运行 `python tools/bc_books.py`、`python tools/export_chm_web.py --site blackcrusade --repo .` 和 `python tools/bc_tables.py`。最后一步还需要本次生成的书内锚点和英文《命运之书》。分别用 `node tools/bc_books_check.cjs` 和 `node tools/bc_books_check.cjs --web` 检查离线、在线版式，使用 `node --test tools/test_bc*.cjs` 运行规则与界面测试。
- 安装 Node.js、Playwright 和 Chrome 后，可运行 `node tools/check_battle_ui.cjs`，检查首页搜索与标题、五套规则的入口、灵能检索与战斗预览。测试读取本地文件，不需要启动网站。
- `python tools/sync_datapad.py <原始单文件路径>` 同步新版审判庭数据板，添加站点导航和在线英文资料提示，保留离线能力。
- [行商浪人 v1.0 对比审计与优化实施方案](roguetrader/docs/行商浪人整合v1.0_对比审计与优化实施方案.md)

译者有没有标取决于文件内有没有译者说明。网页与 CHM 制作人耶利米，有问题请抓住耶利米拷打。
