# 更新记录

所有重要变更都会记录在这里。版本号遵循 [Semantic Versioning](https://semver.org/)。

## [0.2.0] - 2026-12-23

### 新增

- **AI 读图 / 扫描 PDF**：用 DSH 当前视觉模型识别图片和扫描 PDF，公式转为 LaTeX 并用 KaTeX 排版；保留原始上传与可打开原文；识别范围与未处理项透明提示。
- **动态网页与联网兜底**：本地 Chrome/Edge 动态渲染、DSH 网页读取、可选 Jina Reader，以及经来源相关性守卫的 DSH 联网检索快照。
- **资料卡外部删除**：资料库卡片右上角可直接删除，确认后级联清理相关资料。
- **一键安装文档**：`INSTALL_AGENT.md`、GitHub Release 安装包、Windows/macOS 持续集成。

### 变更

- 学习数据迁移到独立用户目录 `~/.dsh/knowledge-os/`，不再随插件目录更新被覆盖或删除。
- `package.json` 补齐 `engines.dsh`、开源许可证、仓库信息与发布文件白名单；版本与 VERSION 同为 0.2.0。
- 将 `pdfjs-dist` 升级到 6.5.438，使用其预编译 Node 原生 canvas 路径栅格化 PDF；不再触发旧组合的内存访问冲突。
- 用 npm 可安装的 ExcelJS 4.4.0 替代有安全公告的 xlsx 0.18.5；通过 `overrides` 升级其 `unzipper` / `uuid` 传递依赖，`npm audit --omit=dev` 为 0。旧版 `.xls` 请另存为 `.xlsx`。

### 修复

- 修复网页安全验证标题（如「安全验证 - 知乎」）被误当作正文的问题。
- 修复只抓到 JavaScript 应用壳时把脚本当正文的旧回退逻辑。
- 修复富文本摘要与 OCR Markdown 直接显示为原始 `$...$` / `**...**` 的问题，并转义不可信 HTML。
- 修复长页面/PDF 中的公式转写、图片块定位与重复资料清理边界。

## [0.1.0] - 2026-12-22

- 首个可用版本：DSH 左侧栏「知识平台」、资料阅读与自动整理、划词答疑、笔记、知识图谱、学习日历与 AI 规划、练习/考试、FSRS 闪卡。
