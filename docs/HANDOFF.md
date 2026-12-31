# 同知 CoKnow 接手说明

## 版本与提交

当前版本 **0.6.1**，工作分支 `feat/product-ui`。基准为 `feat/coknow-workspace` 上的 `693972cbb7a88ffe8a55bc567c98046d94d1010d`。本文件与各阶段实现一起提交，精确的最新提交用 `git log -1 --format="%H %s"` 读取。

| 版本 | 实现提交 |
|---|---|
| 0.6.1 | HEAD · feat(ui): unify workspace and handoff layouts for v0.6.1 |

## 已实现与修改范围

保留账号注册登录、多项目、成员邀请、资料上传与撤回、私有和定向可见、需求匹配、验收反馈、规则检测及独立示例。

- 0.6.1 更新 `public/app.js`、`public/art.js`、`public/mark.svg`、`public/index.html`、`public/style.css` 的入口、导航、交接台与响应式设计。修正 `server.mjs` 和 `local.mjs` 的显式关闭流程。新增 `test/lifecycle.test.mjs` 和 `e2e/layout.spec.mjs`。
- 各阶段同步 `package.json`、`package-lock.json` 的版本和 `docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`、本文件。各次精确文件列表可用 `git show --stat <提交号>` 查看。

## 当前架构

1. `public/app.js` 通过模板和事件委托渲染原生 JS 单页应用。文件解析在 `public/files.js` 与 `public/word.js`，视觉资源在 `public/art.js`、`public/guide-art.js` 和 SVG。静态白名单由本机、旧版服务与 `build.mjs` 分别维护。
2. `node server.mjs` 默认走 `local.mjs` 的账号、会话、SQLite 和附件实现，调用 `worker.mjs` 共享项目接口。托管版使用可信身份网关、D1 和 R2。旧版 `--demo` 和 `--team` 保留独立身份及数据目录。
3. `src/flow.mjs` 负责可见范围、规则、候选、需求、验收与状态变更。浏览器按约 5.5 秒轮询，编辑时抑制覆盖。模型为可选的本机 Ollama 摘录，默认关闭。

## 验证与后续

测试命令及实测环境见 [开发记录](DEVELOPMENT.md)，使用方法见 [README](../README.md)。

| 阶段 | Node 功能 | Edge 浏览器 | 构建与语法 |
|---|---:|---:|---|
| 0.6.1 | 23/23 | 7/7 | 通过 |

**待解决**　真实项目初次使用仍有较多选项。旧界面部分出错后缺乏恢复路径。尚未做真机、线上部署和学生团队可用性验证。

**建议下一步**　在 0.6.2 优先处理注册后首屏、创项、邀请码、资料导入、失败重试与草稿保护。
