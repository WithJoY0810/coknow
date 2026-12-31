# 同知 CoKnow 接手说明

## 版本与提交

当前版本 **0.6.4**，工作分支 `feat/team-handoffs`。基准为 `main` 上的 `81906962f01b8b6689e45606f2e9d8045b7c59eb`。本文件与各阶段实现一起提交，精确的最新提交用 `git log -1 --format="%H %s"` 读取。

| 版本 | 实现提交 |
|---|---|
| 0.6.1 | [12ac076](https://github.com/WithJoY0810/coknow/commit/12ac07617b1b3e70648917e99b7b8e40df52353a) · feat(ui): unify workspace and handoff layouts for v0.6.1 |
| 0.6.2 | [afda05f](https://github.com/WithJoY0810/coknow/commit/afda05f8cb9c5f290bb82f99359e1f88f2f928ac) · feat(ux): guide first handoff and recover failed actions for v0.6.2 |
| 0.6.3 | [8190696](https://github.com/WithJoY0810/coknow/commit/81906962f01b8b6689e45606f2e9d8045b7c59eb) · feat(evidence): explain rule matches and reversible reviews for v0.6.3 |
| 0.6.4 | HEAD · 多账号定向交接与补交验收 |

## 已实现与修改范围

保留账号注册登录、多项目、成员邀请、资料上传与撤回、私有和定向可见、需求匹配、验收反馈、规则检测及独立示例。

- 0.6.1 更新 `public/app.js`、`public/art.js`、`public/mark.svg`、`public/index.html`、`public/style.css` 的入口、导航、交接台与响应式设计。修正 `server.mjs` 和 `local.mjs` 的显式关闭流程。新增 `test/lifecycle.test.mjs` 和 `e2e/layout.spec.mjs`。
- 0.6.2 修改 `public/app.js` 与 `public/style.css`，新增 `e2e/local-app.mjs` 和 `e2e/onboarding.spec.mjs`，覆盖首用、邀请、附件和异常恢复。
- 0.6.3 修改 `src/flow.mjs`、`public/app.js`、`public/files.js`、`public/style.css`，新增 `public/evidence.js`、`test/evidence.test.mjs`、`e2e/evidence.spec.mjs`。同步 `build.mjs`、`local.mjs`、`server.mjs` 的静态资源清单。
- 0.6.4 在 `src/flow.mjs` 校验请求有效性、筛选接收人可见字段、分离普通匹配和定向回复。`public/app.js` 和 `public/style.css` 提供交接进度、收件人待办、补交和撤回入口。新增 `test/handoffs.test.mjs` 与 `e2e/handoffs.spec.mjs`，使用说明见 README。
- 各阶段同步 `package.json`、`package-lock.json` 的版本和 `docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`、本文件。各次精确文件列表可用 `git show --stat <提交号>` 查看。

## 当前架构

1. `public/app.js` 通过模板和事件委托渲染原生 JS 单页应用。文件解析在 `public/files.js` 与 `public/word.js`，视觉资源在 `public/art.js`、`public/guide-art.js` 和 SVG。静态白名单由本机、旧版服务与 `build.mjs` 分别维护。
2. `node server.mjs` 默认走 `local.mjs` 的账号、会话、SQLite 和附件实现，调用 `worker.mjs` 共享项目接口。托管版使用可信身份网关、D1 和 R2。旧版 `--demo` 和 `--team` 保留独立身份及数据目录。
3. `src/flow.mjs` 负责可见范围、规则、候选、需求、验收与状态变更。浏览器按约 5.5 秒轮询，编辑时抑制覆盖。模型为可选的本机 Ollama 摘录，默认关闭。

## 验证与后续

测试命令及实测环境见 [开发记录](DEVELOPMENT.md)，使用方法见 [README](../README.md)。

| 阶段 | Node 功能 | 浏览器 | 构建与语法 |
|---|---:|---:|---|
| 0.6.1 | 23/23 | 7/7 | 通过 |
| 0.6.2 | 23/23 | 10/10 | 通过 |
| 0.6.3 | 28/28 | 14/14 | 通过 |
| 0.6.4 | 32/32 | 16/16 | 通过 |

**待解决**　未在本机运行真实 Ollama。接口测试只验证交互与授权。规则只支持特定明确句式，未解析图片或视频内容。

**建议下一步**　在 0.7 验证本机模型的授权、失败恢复和提炼质量。当前工作空间按账号隔离，模型建议必须由用户决定是否分享。
