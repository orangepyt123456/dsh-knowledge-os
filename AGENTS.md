# Agent notes

如果用户让你把本项目安装到 DSH，请遵循 [INSTALL_AGENT.md](INSTALL_AGENT.md)；不要清空 `~/.dsh/knowledge-os/` 或提交任何真实学习数据。

如果用户在开发本项目：先看 [CONTRIBUTING.md](CONTRIBUTING.md)，用 `npm ci && npm run check && npm test` 验证。保持 `VERSION`、`package.json` 与 `CHANGELOG.md` 版本一致；用户可见新行为同步 README / docs/DETAIL.md。测试不得依赖真实模型或真实用户资料。网站提取失败时不要绕过登录、验证码或付费墙；只有严格相关的检索快照可作为明确标注的兜底。
