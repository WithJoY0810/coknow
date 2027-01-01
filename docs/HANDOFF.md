# 同知 CoKnow 接手说明

## 版本与提交

当前工作区为 **0.6.4 网页原型**，延续 v0.6.3（8190696）。使用 `git status --short --branch` 核对当前分支与未提交修改。查看[产品范围](product.md)、[双账号核对步骤](guide.md)、[试用表](trial.md)和[参赛交付清单](competition.md)。

| 版本 | 实现提交 |
|---|---|
| 0.6.1 | [12ac076](https://github.com/WithJoY0810/coknow/commit/12ac07617b1b3e70648917e99b7b8e40df52353a) · feat(ui): unify workspace and handoff layouts for v0.6.1 |
| 0.6.2 | [afda05f](https://github.com/WithJoY0810/coknow/commit/afda05f8cb9c5f290bb82f99359e1f88f2f928ac) · feat(ux): guide first handoff and recover failed actions for v0.6.2 |
| 0.6.2 补测 | [b26b276](https://github.com/WithJoY0810/coknow/commit/b26b2766c79803d03d3eaa71c6ed4e708465235a) · 检查真实保存完成后再筛选 |
| 0.6.3 | [8190696](https://github.com/WithJoY0810/coknow/commit/81906962f01b8b6689e45606f2e9d8045b7c59eb) · feat(evidence): explain rule matches and reversible reviews for v0.6.3 |
| 0.6.4 团队进展 | [9f4f116](https://github.com/WithJoY0810/coknow/commit/9f4f11645d660af72ed4004271a88b4f8bae053d) · feat(team): coordinate private handoffs and opt-in progress for v0.6.4 |
| 0.6.4 规则核对 | `f07e240` · 共享资料核对、名额例题、条件复查与项目资料同步 |
| 0.6.4 交付跟踪 | [6f7428d](https://github.com/WithJoY0810/coknow/commit/6f7428dfe2c5c7f252110af403d1c9b716e57db6) · 定向请求、交付进度和重新验收 |

## 已实现与修改范围

保留账号注册登录、多项目、成员邀请、资料上传与撤回、私有和定向可见、需求匹配、验收反馈、规则检测及独立示例。

- 0.6.1 更新 `public/app.js`、`public/art.js`、`public/mark.svg`、`public/index.html`、`public/style.css` 的入口、导航、交接台与响应式设计。修正 `server.mjs` 和 `local.mjs` 的显式关闭流程。新增 `test/lifecycle.test.mjs` 和 `e2e/layout.spec.mjs`。
- 0.6.2 修改 `public/app.js` 与 `public/style.css`，新增 `e2e/local-app.mjs` 和 `e2e/onboarding.spec.mjs`，覆盖首用、邀请、附件和异常恢复。
- 0.6.3 修改 `src/flow.mjs`、`public/app.js`、`public/files.js`、`public/style.css`，新增 `public/evidence.js`、`test/evidence.test.mjs`、`e2e/evidence.spec.mjs`。同步 `build.mjs`、`local.mjs`、`server.mjs` 的静态资源清单。
- 0.6.4 调整 `src/flow.mjs` 的可见文字筛选和规则比较，`public/evidence.js`、`public/app.js` 展示待澄清的原句与固定练习。新增 `test/coordination.test.mjs` 和 `e2e/coordination.spec.mjs`。未改变数据库格式、默认分享范围或模型调用方式。
- 0.6.4 在 `public/app.js`、`public/style.css` 完成团队进展、成员分工、定向交付、拒绝和补交。`src/flow.mjs`、`worker.mjs` 实现成员可见范围、进展授权和并发保护。新增 `test/collaboration.test.mjs`、`e2e/collaboration.spec.mjs`，补充 `test/workspaces.test.mjs` 和 `README.md`。
- 0.6.4 在 `src/flow.mjs` 校验请求有效性、筛选接收人可见字段、分离普通匹配和定向回复。`public/app.js` 和 `public/style.css` 提供交接进度、收件人待办、补交和撤回入口。新增 `test/handoffs.test.mjs` 与 `e2e/handoffs.spec.mjs`，使用说明见 README。
- 各阶段同步 `package.json`、`package-lock.json` 的版本和 `docs/DEVELOPMENT.md`、`docs/CHANGELOG.md`、本文件。各次精确文件列表可用 `git show --stat <提交号>` 查看。

## 当前架构

1. `public/app.js` 通过模板和事件委托渲染原生 JS 单页应用。文件解析在 `public/files.js` 与 `public/word.js`，视觉资源在 `public/art.js`、`public/guide-art.js` 和 SVG。静态白名单由本机、旧版服务与 `build.mjs` 分别维护。
2. `node server.mjs` 默认走 `local.mjs` 的账号、会话、SQLite 和附件实现，调用 `worker.mjs` 共享项目接口。托管版使用可信身份网关、D1 和 R2。旧版 `--demo` 和 `--team` 保留独立身份及数据目录。
3. `src/flow.mjs` 负责可见范围、规则、候选、需求、验收与状态变更。浏览器按约 5.5 秒轮询，编辑时抑制覆盖。模型为可选的本机 Ollama 摘录，默认关闭。
4. 对外返回前先裁剪成员可见资料，再计算候选和问题。团队进展按公开用途单独计算。接口 `revision` 是不透明标识，客户端原样回传。只读进度更新不触发写入冲突，数据库仍执行完整版本检查。原有项目无需新增数据库表。

## 验证与后续

测试命令及实测环境见 [开发记录](DEVELOPMENT.md)，使用方法见 [README](../README.md)。

| 阶段 | Node 功能 | 浏览器 | 构建与语法 | GitHub Actions · Chromium |
|---|---:|---:|---|---|
| 0.6.1 | 23/23 | 7/7 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/52971598614) |
| 0.6.2 | 23/23 | 10/10 | 通过 | [补测后通过](https://github.com/WithJoY0810/coknow/actions/runs/52973044338) |
| 0.6.3 | 28/28 | 14/14 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/52973622272) |
| 0.6.4 团队进展 | 35/35 | 20/20 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/53102205906) |
| 0.6.4 规则核对 | 33/33 | 16/16 | 通过 | 本机验证 |
| 0.6.4 交付跟踪 | 32/32 | 16/16 | 通过 | 本机 Chrome |

**待解决**　未在本机运行真实 Ollama。接口替身只验证授权、失败处理和候选编辑。规则覆盖有限的明确句式，图片和视频须由人验看。未在真实托管网关或手机实机上验收。撤回无法删除对方已下载的副本。

**下一步**　用两个真实成员和脱敏材料先完成电脑与 Android 之间的交接，记录受阻、恢复、撤权和重连的时间。另测规则不识别的转述、场景缺失和对象不同的反例。自动生成区分题、定向作答与跨阶段归档没有实现。

**建议下一步**　让三位未参与开发的同学按 [README 的三人试用流程](../README.md#三人试用) 各自完成一次交接，记录首次交付用时、是否误选范围、是否分得清已收到与已确认。再根据试用反馈选择下一处改动。切换到托管环境前用独立测试项目核对身份网关、数据库和附件权限。

**建议下一步**　在 0.7 验证本机模型的授权、失败恢复和提炼质量。当前工作空间按账号隔离，模型建议必须由用户决定是否分享。
