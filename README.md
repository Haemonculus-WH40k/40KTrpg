# 战锤40,000跑团档案馆 · 40K TRPG

[进入档案馆](https://haemonculus-wh40k.github.io/40KTrpg/) · [帝国文书局](https://haemonculus-wh40k.github.io/40KTrpg/dispatch/)

首页可以检索三套中文规则书的标题和正文，按规则筛选后直接打开对应章节。按 `/` 可聚焦搜索框。在阅读器左上方能切换到当前规则的战斗终端和速查页。

| 规则 | 中文资料 | 跑团工具 | 离线规则书 |
| --- | --- | --- | --- |
| 黑暗异端 1e | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/darkheresy/) | [审判庭数据板](https://haemonculus-wh40k.github.io/40KTrpg/forthefalsegod.html) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=darkheresy) | [CHM v6.4](darkheresy/downloads/黑暗异端1e汉化整合v6.4.chm) |
| 死亡守望 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/deathwatch/) | [战斗终端](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=deathwatch) | [CHM v6.3](deathwatch/downloads/死亡守望整合v6.3.chm) |
| 行商浪人 | [在线阅读](https://haemonculus-wh40k.github.io/40KTrpg/roguetrader/) | [个人战](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader) · [星舰战](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader&mode=void) · [规则速查](https://haemonculus-wh40k.github.io/40KTrpg/tables/?system=roguetrader) | [CHM v6.3](roguetrader/downloads/行商浪人整合v6.3.chm) |

## 上桌使用

- **黑暗异端 1e**　支持手动建单位、导入角色、先攻、攻击结算、战术地图和 [灵能速查](https://haemonculus-wh40k.github.io/40KTrpg/forthefalsegod.html?view=powers)。侧栏的灵能速查收录 82 项一版核心灵能，可按学派、动作与维持条件筛选。点星标收藏，或在攻击和检定页用速查弹窗。查完返回原页会保留手填骰点。[DH 角色卡模板 V3.72.xlsx](darkheresy/downloads/DH角色卡模板V3.72.xlsx) 可直接导入。首页的「离线资源」提供单文件数据板，英文页码链接需要在 HTML 旁放置自己的 `PDF原文` 文件夹。
- **死亡守望**　v6.3 核心采用短人工匠译本，含十四章与预设剧本。新版还收录《战斗仪式》两章、《失落灵魂之舟》、阿克戎斯突出部、战团与混沌势力等中文资料。参见[来源与原文疑点](deathwatch/index.html?doc=about.html)及[构建说明](tools/deathwatch.md)。
- **[死亡守望战斗终端](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch)**　可直接使用演练队伍，或点「新遭遇」导入开卡器的 DW JSON、TXT 或 MD。TXT / MD 带有最终属性和能力说明。JSON 草稿没有记录的临时掷骰与改装请按提示核对。选行动者、武器、攻击方式和目标，预览时可以逐击改骰，确认后扣弹、应用伤害或规模损失。
  - [单人模式](battle/?system=deathwatch&view=solo)按战团和等级显示能力。[小队与凝聚力](battle/?system=deathwatch&view=squad)可指定队长、宣誓、核对支援范围、集结与发动战术。队长从这里处理待抵御的凝聚力损害。战术地图可提供距离，也能手填。
  - 点击单人或小队面板的「战团能力速查」，可按等级预览开卡器的 51 个战团，并将所选战团和等级应用到当前成员。新星战士、撕肉者、绯红之拳和美杜莎之子可改用另一套建卡方案。子团默认只继承能力，不自动跨团共享。扩展依据 *Rites of Battle*、*First Founding*、*Honour the Chapter* 和 [Living Errata v1.1](https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf)。
  - 攻击预览列出已计入的命中、穿甲、伤害和防御修正。按需要勾选突袭、兽人、人数优势等条件。额外移动、叙事限制及未列入预览的条件由 GM 确认。
  - [集群战斗](battle/?system=deathwatch&view=horde)提供五种模板，支持规模、射击次数、附加伤害、士气、压制和集群对决。表 13–1 未列出的体型可由 GM 覆盖。
  - 依据英文核心书及 [Living Errata v1.1](https://images-cdn.fantasyflightgames.com/filer_public/ce/5e/ce5ee4eb-8277-4545-b673-e1dc6a6cf502/deathwatch-living-errata-v1-1.pdf)。武器预设中「可选 1.1」为勘误附录的替代数据。每次结算一个目标，分火、特殊重掷、反应转让和未自动处理的扩展能力由 GM 按提示裁定。
- **行商浪人个人战**　首次打开可试用演练队伍。点「新遭遇」后导入 D100 1.0.2 开卡器的 RT 人物 JSON、TXT 或 MD，也可手动添加角色。导入时请核对穿戴和扩展效果，文本卡可直接读取最终检定值。选择行动者、武器、攻击方式和目标，投骰后可逐击分配目标、核对部位与伤害，再确认扣弹、扣血。「职业与天赋」同时列出双方的规则提示。连射散射默认依勘误 1.4 封顶，贴身时可改用核心书第 243 页示例。
- **行商浪人星舰战**　导入开卡器的 `.dynasty.json`、含自建旗舰的 RT 人物 JSON 或舰船 TXT / MD，也可选船壳手动装备。开战前按场景编辑舰位和航向。先机动，再为各组舰炮指定目标和次序。选择合并齐射后，同一目标的宏炮合并扣甲，光矛逐击结算。可从本机个人战选择军官，两个战场单独存档。登舰、鱼雷、舰载机、新星炮、组件损伤及未列出的特殊效果由 GM 裁定。
- **灵能速查**　[死亡守望](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=deathwatch&view=powers)与[行商浪人](https://haemonculus-wh40k.github.io/40KTrpg/battle/?system=roguetrader&view=powers)分别收录 118 项（含 103 项智库灵能与 15 项敌方灵能）和 189 项（含导航者与星舰扩展动作）。可按名称、效果或英文书名检索，展开查看动作、检定、范围、维持与原书页码。星标按规则保存在本机。DW 可读取角色的已知灵能，RT 可在属性中手填。进入 RT 星舰战后打开灵能速查，默认列出 19 项星舰扩展动作，点重置可查全部。导航者的 29 项能力单独筛选，参见 [RT 官方勘误 v1.4](https://www.fantasyflightgames.com/ffg_content/rogue-trader/support/faq1-4/Rogue%20Trader%20Errata%20v.%201.4%20WQ.pdf)。
- **规则速查**　只收战斗用表。可按表名、别称或正文检索，收藏常用表，输入点数定位。命中部位支持交换十位和个位，致命伤按伤害类型和部位选择。《死亡守望》和《行商浪人》的战斗终端会把累计致命伤点数带到对应表格。角色创建、职业和晋升请在首页或完整规则书检索。
- **行商浪人 v6.3**　新增[《黑暗亲族》](https://haemonculus-wh40k.github.io/40KTrpg/roguetrader/?doc=kin.html)，重排跨页表格和分组表头，补齐职业晋升、灵能及致命伤等漏项。表 6-2、6-3 和 9-11 另附独立速查。[校对记录与重建说明](roguetrader/docs/行商浪人整合v6.3_校对记录.md)列出来源和需 GM 裁定的原稿分歧。
- **帝国文书局**　输入正文，选择预设、纸张、抬头花体、纹章与封蜡，预览后导出 PNG。三套规则共用同一个文书局。

手机上可横滑先攻序列切换角色或星舰。点名字只切换行动者，点「下一位」或「下一舰」才会推进回合。DW 和 RT 对同一目标换武器时会保留临时 TB、掩体设置，切换目标后按新目标资料重新填写。

战斗存档、收藏及文书草稿保存在当前浏览器，旧站的数据不会自动迁移。文书的本地草稿含未遮盖的原文，在共用设备上使用后可点「清空草稿」。

## 维护

网站使用相对路径，可在仓库根目录运行 `python -m http.server 8000` 预览。浏览器直接打开本地 `index.html` 也可以阅读，部分浏览器会限制本地文件的跨页高亮或存储。

- `tools/export_chm_web.py` 从 CHM 工程导出阅读器及正文，保留门户导航。向另一份检出目录导出时，`--write-landing` 可同步首页、工具和下载文件。
- 死亡守望的角色导入、攻击、小队与集群规则可用 `node --test tools/test_dw_import.cjs tools/test_dw_engine.cjs tools/test_dw_squad.cjs tools/test_dw_horde.cjs tools/test_dw_chapters.cjs tools/test_dw_powers.cjs tools/test_rt_powers.cjs` 检查。
- 行商浪人武器与舰战用表由 `python tools/build_rt_battle.py` 从本站手册生成，需要 lxml。用 `node --test tools/test_rt_import.cjs tools/test_void_import.cjs tools/test_rt_engine.cjs` 运行模拟开卡器档案和规则回归测试。
- 更新手册后，使用安装了 lxml 的 Python 运行 `python tables/build.py`，从当前站点正文、审判庭数据板与 `tables/rt-supplement.json` 重建各规则的战斗速查。请同时核对跨页表格、缺项提示与战斗终端直接引用的表格编号。
- 安装 Node.js、Playwright 和 Chrome 后，可运行 `node tools/check_battle_ui.cjs`，检查首页窄屏标题、三个终端的先攻与灵能、切换武器和星舰战伤害预览。测试读取本地文件，不需要启动网站。
- `python tools/sync_datapad.py <原始单文件路径>` 同步新版审判庭数据板，添加站点导航和在线英文资料提示，保留离线能力。
- [行商浪人 v1.0 对比审计与优化实施方案](roguetrader/docs/行商浪人整合v1.0_对比审计与优化实施方案.md)

译者有没有标取决于文件内有没有译者说明。网页与 CHM 制作人耶利米，有问题请抓住耶利米拷打。
