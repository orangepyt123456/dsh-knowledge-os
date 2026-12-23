# 给 DSH Agent 的安装指南（Windows / macOS）

你是正在帮助一位用户安装 **知识平台 OS（dsh-knowledge-os）** 的 DeepSeek Harness Agent。请用用户的语言简短汇报每一步，不要要求不懂技术的用户执行源代码操作。

## 0. 安装前检查

1. 确认当前是 **DSH Desktop 0.3.x**（最低 `0.3.0-rc.4`），并且不是 0.2.x。如果低于要求，先说明不兼容并把升级 DSH 作为唯一下一步，不要强行装。
2. 目标插件包：`dsh-knowledge-os@0.3.0`，来自公开仓库 `https://github.com/orangepyt123456/dsh-knowledge-os`。
3. **不要删除或覆盖用户数据。** 学习数据在 `~/.dsh/knowledge-os/`（Windows `%USERPROFILE%\.dsh\knowledge-os\`；若设置了 `DSH_KNOWLEDGE_DATA_DIR` 或 `DSH_HOME`，以它们为准）。它和 DSH 的插件安装目录是分开的。升级、重装插件都不该动这个文件夹。

如用户是在已有知识平台 OS 上更新：先用 DSH 自带插件管理更新/重装，不清空 `~/.dsh/knowledge-os/`；如果该文件夹不存在无需创建空目录，首次打开会自动建。

## 1. 推荐安装方式（DSH 原生插件管理器）

**使用你当前会话里的 `plugin_manager` 工具**（需要用户授权的会话里正常请求；如果被拒绝，就停止并告诉用户）。

1. 如需备份，将 `~/.dsh/knowledge-os/` 复制成相邻的 `knowledge-os.backup-<日期>/`；不覆盖已有 backup。不要中断 DSH 正在写入的数据文件，若复制失败可跳过并告知用户，不要删除任何东西。
2. 调用 `plugin_manager`：
   - `action: "install_bundle"`
   - `target: "https://github.com/orangepyt123456/dsh-knowledge-os/releases/download/v0.3.0/dsh-knowledge-os-0.3.0.tgz"`
   - 若工具要求批准 build，仅在用户明确同意后设置 `approvedBuilds`；本包正常的安装不需要运行任意构建脚本。
3. 如果返回已安装 / 需要更新，遵循工具返回的 `nextStep`；可改用仓库根地址 `https://github.com/orangepyt123456/dsh-knowledge-os`。**不要手动编辑 `~/.dsh/profiles` 的 package.json、Cordis 配置或复制目录来绕过安装工具。**
4. 读取工具返回的 `application` 与 `nextStep`。若提示需要重启 DSH Desktop，明确请用户完全退出并重新打开 DSH Desktop（仅刷新页面不一定能加载新的 Host 原生依赖）。
5. 重启后验证：`plugin_manager` 的列表里 `dsh-knowledge-os` 已启用且版本 0.3.0；用户左侧栏 **SSH 下方**出现「知识平台」。可以请用户点进去：顶部应看到「今天 / 搜索 / 资料 / 日历 / 练习」；在「搜索」里输入一个小问题并看到来源卡片，或点击「添加资料」上传一张公式截图做最小验收。真实搜索会调用用户当前的 DSH 模型与联网额度，不要替用户批量运行。

## 2. 如果你没有 `plugin_manager`

不要擅自改配置或假装安装完成。告诉用户选择其一：

- 在 DSH Desktop 左侧 **插件管理 → 安装插件（Add plugin）**，粘贴上面的 Release `.tgz` 链接（或 GitHub 仓库链接），启用并重启 DSH Desktop；或
- 把仓库链接 `https://github.com/orangepyt123456/dsh-knowledge-os` 发给一个拥有插件管理工具的 DSH 会话，让它按本文件安装。

## 3. 验证与排障

- **入口在 SSH 下方叫「知识平台」**，页面顶部显示 `KNOWLEDGE OS`，有「今天 / 搜索 / 资料 / 日历 / 练习」。这是正常界面。
- 新数据会在首次启动后写入 `~/.dsh/knowledge-os/`。如果你要确认旧数据仍在，可只读检查 `state.json` 的修改时间与文件数，不要用测试数据覆盖它。
- 如果侧栏没出现：先确认版本和是否启用，再完全重启 Desktop；查看 DSH 插件/宿主日志中 `dsh-knowledge-os` 的加载错误。常见原因是 DSH 版本过低（要求 `>=0.3.0-rc.4 <0.4.0`）或尚未重启。
- Windows 和 macOS 安装方式相同；依赖里的 `@napi-rs/canvas` 与 `pdfjs-dist` 按平台自动选择预编译包，不需要用户全局安装 Python、Canvas 或 Node（Node 由 DSH Desktop 自带）。
- 不要为了测试在当前用户数据里新建资料、删除资料或跑真实 AI 任务；测试请用隔离的临时 `DSH_KNOWLEDGE_DATA_DIR`。
- 若发现安装失败，保留错误原文向用户说明，并把可复现的错误提供给仓库 Issues：`https://github.com/orangepyt123456/dsh-knowledge-os/issues`。**不要上传用户的资料内容或账号凭据。**

## 4. 升级 / 卸载

- 用 DSH 插件管理器升级或卸载。升级不会删除 `~/.dsh/knowledge-os/`；卸载后个人数据仍由用户自己保管。
- 不要建议用户为了「清干净安装」删除 `~/.dsh/knowledge-os/`。这相当于删除其全部笔记、学习记录和卡。
