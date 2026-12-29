# 死亡守望整合 v6.3

《死亡守望》核心规则采用短人工匠中文译本。保留旧版独有的战团、角色卡、提升表等内容，重做《战斗仪式》的战争召唤和扩展武备，加入另九份中文资料。原译本疑点和各卷来源见书内「版本、译者与原文疑点」。

## 离线重编译

源工程压缩包内的「死亡守望整合v6.3源工程」已具备全部文件。解压后用 Microsoft HTML Help Workshop 打开 deathwatch.hhp 并编译，或在该目录运行 `hhc.exe deathwatch.hhp`，生成 deathwatch63.chm。原生目录和索引分别为 deathwatch.hhc、deathwatch.hhk。工程使用简体中文 GBK，超出字符集的字形采用 HTML 实体。使用打包的工程重编译时无需原 PDF。

## 从译稿重新生成

使用完整 Git 历史及相同的中文底稿。以下命令在 40KTrpg 仓库的上一级目录执行。将中文 PDF、DOC 和 DOCX 放入同级「死亡守望」目录，在本地环境变量 DW_PDF_PASSWORD 中设置中文核心密码。脚本依赖 Python 3.11 或更新版本、PyMuPDF、Pillow、NumPy、rapidocr_onnxruntime、python-docx 和 lxml。页坐标、书签和核对字稿均对应本次中文版本。

```powershell
python 40KTrpg/tools/dw_prepare.py
python 40KTrpg/tools/dw_extract.py
python 40KTrpg/tools/dw_strips.py
python 40KTrpg/tools/dw_fragments.py
python 40KTrpg/tools/dw_art.py
python 40KTrpg/tools/dw_tables.py
python 40KTrpg/tools/dw_word.py
python 40KTrpg/tools/dw_legacy.py
python 40KTrpg/tools/dw_rites.py
python 40KTrpg/tools/dw_core.py
python 40KTrpg/tools/dw_build.py
Push-Location 40KTrpg/tables
python -B -c "import build; build.deathwatch()"
Pop-Location
```

dw_prepare 从旧版发布提交读取原内容。中间产物在 tmp/dw63。dw_build 同时输出可编译工程和 UTF-8 在线阅读页。更新编译文件后，应同步 deathwatch/downloads 和 SHA256SUMS.txt。

## 核查范围

- 核心共 858 个物理页，序篇及十四章。书签、文字坐标和位图字形共同用于恢复内容，470 个表区合并为 459 张表。核心只保留战团组织图、偏移方向图、耶利哥边区星图、坦塔洛斯任务地图和设施平面图，以及十二份原函。移除徽章、人物和载具装饰插画，保留预设角色卡与载具命中示意图。物理页与主题对应关系见校对记录的 core/manifest.json 与 marks.json。
- 两份《战斗仪式》合计 195 页。Word 部分核对 9 份资料，旧提升表另核对 757 行。旧版十二张位图表重录为可搜索的文字表，附原图链接。补回卜筮、看相的 PR 结果表。来源中的缺表和残句未从其他版本补齐。
- 以第二种解析器对照每页可提取中文、拉丁字母、数字和常用骰式符号的字符计数，再与合并前内容核对。计数检查不能判断语序或同形字。图片文字、专名和排校疑点经人工抽查，未逐字人工校完。
- 编译后用 `hh.exe -decompile` 解包到 tmp/dw63 下单独的目录，再运行 `python 40KTrpg/tools/dw_check.py 解包目录名`，比对文件、目录、索引和链接。若有 pdftotext 的 -layout UTF-8 输出 tmp/dw63/text-review.txt，会同时运行第二解析器对照。
- Chromium 逐页检查 320、360、720、1240 像素宽度下的溢出、图片和内容边界，另抽查正文、宽表、目录及搜索。不同版本的 Windows 帮助查看器对旧式浏览器样式的支持可能不同。
