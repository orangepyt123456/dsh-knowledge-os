# 知识平台 OS · Knowledge OS

> **在 DeepSeek Harness 里，把「资料 → 理解 → 笔记 → 计划 → 检测 → 复习」连成一个闭环。**
> 不是另一个需要注册账号的学习 App，而是住在你 DSH 左侧栏里的本地学习工作台。

[![CI](https://github.com/orangepyt123456/dsh-knowledge-os/actions/workflows/ci.yml/badge.svg)](https://github.com/orangepyt123456/dsh-knowledge-os/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-4f6ef7.svg)](LICENSE)
[![DSH](https://img.shields.io/badge/DeepSeek%20Harness-0.3.x-111827.svg)](https://github.com/deepseek-ai)

![知识平台 OS：今天的 AI 学习工作台](docs/screenshots/01-today.png)

## ✨ 它解决什么

| 你的诉求 | 知识平台 OS 怎么帮你 |
|---|---|
| 好网页、论文、PPT、图片想放在一个地方读 | 把链接、PDF、Word、PPT、Excel、Markdown、HTML 或图片拖进来。网页有多级获取策略；扫描 PDF / 图片交给 **DSH 当前视觉模型**识别，公式转成 LaTeX 并用 KaTeX 排版。 |
| 读不懂，不想切回聊天页 | 在正文里**选中一句话**，弹窗原地解释、翻译、提要点、生成闪卡、摘到笔记；也能输入自己的问题，由 DSH 当前模型**流式回答**。 |
| 资料多了想形成知识网络 | 自动提取摘要、主题标签、核心概念；在**资料 → 图谱**查看资料与标签的关联，支持搜索和标签筛选。 |
| 想有学习安排，又不想被死板日历绑住 | **日历**支持拖拽改期、双击某天加任务、完成打卡、周视图和学习足迹；**AI 学习规划师**根据资料、到期卡、错题生成可预览、可删改、可撤销的安排。 |
| 学了想检测，以前学的也想巩固 | 按单篇资料 / 全部资料 / 错题自动出**选择题与简答题**，支持练习模式即时反馈、考试模式交卷统一批改；错题自动变成错题闪卡，闪卡用 FSRS 间隔重复调度。 |
| 怕数据被更新弄丢 | 学习数据独立保存在用户目录，**升级、重装、卸载插件都不会清空**。 |

| 阅读与 AI 导读 | 知识图谱 |
|---|---|
| ![带公式排版的阅读页](docs/screenshots/02-reader.png) | ![知识图谱](docs/screenshots/03-knowledge-graph.png) |
| **AI 学习规划师** | **检测与逐题解析** |
| ![AI 学习计划](docs/screenshots/04-ai-study-plan.png) | ![检测报告](docs/screenshots/05-quiz-report.png) |
| **0.2 · 扫描 PDF 的公式由 DSH 识别并排版** | **0.2 · 资料卡右上角直接删除** |
| ![扫描 PDF 公式识别](docs/screenshots/06-ocr-formulas.png) | ![资料卡外部删除](docs/screenshots/07-card-delete.png) |

## 🚀 安装（推荐：直接对你的 DSH 说）

复制下面这句话给 DeepSeek Harness：

```text
请先阅读 https://github.com/orangepyt123456/dsh-knowledge-os 中的 INSTALL_AGENT.md，按说明把「知识平台 OS」安装到我的 DeepSeek Harness。先备份我的 ~/.dsh/knowledge-os；不要覆盖或清空我的学习数据；按我的系统（Windows 或 macOS）完成安装，并验证插件已启用。
```

DSH 会读安装指南、安装/启用插件并提示你重启 DSH Desktop。重启后在左侧栏 **SSH 下方**应看到 **知识平台**。

- **固定版本（推荐，适合直接告诉 DSH 或手动安装）**：`https://github.com/orangepyt123456/dsh-knowledge-os/releases/download/v0.2.0/dsh-knowledge-os-0.2.0.tgz`
- **手动安装**：DSH Desktop → 插件管理 → 安装插件 → 粘贴上面的 Release 链接（或仓库链接 `https://github.com/orangepyt123456/dsh-knowledge-os`）→ 启用 → 重启 DSH Desktop。
- 要求 **DeepSeek Harness Desktop 0.3.x（>= 0.3.0-rc.4）**、已登录可用的 DSH 账号。支持 Windows 10/11 与 macOS；不需要 npm 账号、独立 API Key 或额外服务器。

> 给 AI Agent：请直接遵循仓库根目录的 [`INSTALL_AGENT.md`](INSTALL_AGENT.md)。不要在用户聊天里粘贴自己的任何 token。

## 🧠 AI 原生能力（不是硬编码解析器堆出来的）

**1）网页：多种获取策略，失败会说明原因**

1. 标准 HTTP 抓取 + Mozilla Readability 抽取正文，过滤导航和脚本；
2. 对 JavaScript 动态渲染页面，用本机已安装的 Chromium / Chrome / Edge 做真实浏览器渲染（`playwright-core`，不额外下载浏览器）；
3. 调用 DSH 原生网页读取服务；
4. 若以上仍失败，调用 DSH 的**联网检索**，但仅在结果与目标链接同 URL / 同文章 ID，或标题高度匹配时采用，并且明确标注「检索快照 · 非原文全文」和来源链接；不会用无关的搜索结果冒充原文；
5. 可选：配置 `JINA_API_KEY` 后增加 Jina Reader 抓取级。

> 登录墙、验证码、付费墙或已删除内容无法被合法「破解」。遇到这类页面，系统会透明告诉你尝试过哪些方式，并建议登录后复制正文用「粘贴文本」，或导出 PDF / 图片上传。

**2）讲义与图片：用 DSH 当前视觉模型真正「读图」**

- 图片（PNG / JPEG / WebP / GIF）：保存原图，同时让当前 DSH 模型转写标题、正文、公式与流程图；转写结果覆盖到原图下方，**公式变成可读的 LaTeX / KaTeX**，复杂图形转成结构化文字或表格。
- PDF：有文字层的页面直接读文字；**没有可复制文字的扫描页自动用 PDF.js 渲染成图片，再交给 DSH 视觉模型 OCR**；当文字层乱码或正文夹杂公式/图片时，也由模型校正并整理。
- Word / PPT / Excel / HTML：保留可读公式，尽量保留内嵌图片与表格；HTML 中 MathJax / KaTeX 的原生公式能直接还原。
- 资源边界会显示在导入框和整理结果中：单文件最大 45 MB；一次视觉识别最多 8 张图片 / 8 个 PDF 页面，超出会明确提示「只处理了哪些」，不会假装全部成功。AI 可能认错，重要内容请打开「原文」核对。
- 阅读器中 **`$...$` 行内公式、`$$...$$` 块级公式、加粗、引用、列表、代码** 都会安全排版；原始文本和你的笔记永远保留。

**3）学习助手：全部复用 DSH 当前模型账号**

- AI 划词答疑会区分【原文】与【通识补充】；支持解释、翻译、提炼要点、生成闪卡、保存到笔记。
- 自动整理：标题、3–5 句摘要、主题标签、核心概念，长资料只把前 14,000 字发给 AI 做导读，原文仍然完整可读。
- 你手改过的标题 / 标签 / 摘要不会被后续 AI 覆盖。
- 出检测题通常 10–30 秒；题目由当前模型生成，可能偶有偏差，解析以原文为准；简答题按关键要点评分，错题自动回收进间隔复习。

**4）学习闭环**

- **FSRS 间隔重复**：忘记 / 有点难 / 记得 / 很简单四档回忆评分，自动计算下次复习时间；卡片内容与到期数可查。
- **学习行动记录**：阅读、提问、笔记、规划、检测和复习共同生成连续学习天数、本周学习足迹和今日专注数据。
- **稳健性**：AI 任务有进度与持久化状态；重启 DSH 后可以从「重新 AI 整理」恢复；所有写入原子保存并保留上次备份；删除资料会级联清理相关笔记/闪卡但保留历史任务有效引用。
- **外部删除**：资料库的每张资料卡右上角就有删除按钮，不必进入阅读页；确认后由后端级联清理相关资料，避免残留孤立笔记或闪卡。

## 🔒 数据与隐私

- 数据默认在 **`~/.dsh/knowledge-os/`**（Windows：`C:\Users\<你>\.dsh\knowledge-os\`），可用环境变量 `DSH_KNOWLEDGE_DATA_DIR` 指定别处。包括 `state.json`、`state.json.bak`、`files/` 原始上传和 `assets/` 网页/PDF 图片资源。
- **不保存你的 DSH 登录凭据或 API Key**；AI 请求走 DSH 当前已配置的模型提供方，费用计入你当前的 DSH 用量。
- 需要联网的步骤：导入链接时访问目标站点（可能走 DSH 网页读取 / 联网检索 / 你配置的 Jina）；AI 整理时把相关文字/图片发给当前模型；生成检测/计划/回答时把必要上下文发给当前模型。离线仍可读已导入的文字资料、写笔记、使用已有日历和闪卡。
- 上传的 HTML / SVG 等不信任文件不会被当作同源脚本执行：资料原文下载有严格 MIME、`nosniff` 与下载头；导入的网页 HTML 经过纯文本抽取，AI 生成的 Markdown 由受控渲染器处理并对原始 HTML 转义；公式渲染禁用 `trust`。
- 这是**单用户本地应用**：没有自己的账号系统；只运行在 DSH Desktop 本地受保护的服务里，请不要把 DSH 本地监听端口直接暴露到不可信网络。

## 🧭 使用小抄

1. 左侧 **知识平台** → **添加资料**：网页链接 / 上传文件 / 粘贴文本。
2. 导入后自动进入阅读页，右上角「重新 AI 整理」可重新识别/生成导读；右侧写笔记（支持自动保存草稿与离开前保存），选中正文原地提问或生成闪卡。
3. **日历**：添加任务、拖动改期、双击某天，或点「AI 帮我安排」预览后应用；应用后的计划可一键撤销。
4. **练习**：选择范围、题数、模式与难度 → 生成检测 → 练习模式逐题反馈或考试模式交卷 → 查看报告；在闪卡区复习到期卡。每日首页会提示当前最值得做的事。

## 🩺 常见问题

- **左侧没有「知识平台」？** 确认 DSH Desktop 版本为 0.3.x，插件管理器中 `dsh-knowledge-os` 已启用，然后完全退出并重启 DSH Desktop；旧版 0.2 与此版本不兼容。
- **扫描件或图片识别失败？** 在 DSH 聊天里也能正常识图说明模型可用；若当前模型不支持图片，请换支持视觉的模型，或粘贴文字/用文字版 PDF。加密、损坏或旧式 `.doc/.ppt/.xls`、EPUB 请先转换。
- **某些网页仍抓不到？** 先看导入框的红色错误说明；需要登录的动态文档不是抓取问题而是权限/验证边界，请登录后复制或导出为 PDF / 图片再导入。
- **如何备份？** 退出 DSH 后复制整个 `~/.dsh/knowledge-os/` 文件夹即可；插件重装不会删除它。
- **会不会覆盖旧数据？** 0.2.0 起默认使用上述独立用户目录。若你是从开发版升级而来，安装指南要求先备份再迁移，不会清空原数据。

## 🛠 开发与验证

```bash
git clone https://github.com/orangepyt123456/dsh-knowledge-os.git
cd dsh-knowledge-os
npm ci
npm run check
npm test            # 19 项测试：后端路由/存储/FSRS/AI 模拟 + 真实 PDF.js/KaTeX 解析
npm pack            # 产出可安装的 dsh-knowledge-os-0.2.0.tgz
```

- 代码结构：`lib/index.js`（Host HTTP API 与 AI 编排）、`lib/client.js`（DSH Web slot + React UI）、`lib/store.js`（原子 JSON 存储）、`lib/readers.js`（多格式/多级网页抽取）、`lib/deep.js`（视觉 OCR 与公式重建）、`lib/math.js`（安全 Markdown/KaTeX）、`lib/media.js`（图片安全校验）、`lib/ai.js`（复用 DSH llm）。
- 测试不调用真实模型；发布前另在 Windows + DeepSeek Harness Desktop 0.3.0-rc.4 真实实例验证过图片 OCR、扫描 PDF 公式识别、KaTeX 渲染、卡片复习与生成检测。CI 在 Windows 和 macOS 上运行 `npm ci`、`npm test`。
- 贡献指南见 [CONTRIBUTING.md](CONTRIBUTING.md)，安全问题见 [SECURITY.md](SECURITY.md)，版本记录见 [CHANGELOG.md](CHANGELOG.md)。

## 📄 License

MIT © orangepyt123456。内置或依赖的开源项目（Mozilla Readability、PDF.js、KaTeX、Mammoth、ExcelJS、JSZip、TS-FSRS、Playwright、LinkeDOM 等）遵循各自许可证。
