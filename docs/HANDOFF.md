# 同知研发交接

**v0.6.4 网页原型** · [本机运行](../README.md) · [操作指南](guide.md) · [开发与验证](DEVELOPMENT.md) · [版本变化](CHANGELOG.md)

## 代码与测试导览

| 需要改什么 | 从哪里读 | 对应检查 |
| --- | --- | --- |
| 规则比对、材料匹配和验收 | [业务逻辑](../src/flow.mjs) 的 `apply` 更新项目，`view` 按成员生成可见结果。[依据说明](../public/evidence.js) 处理差异展示和改稿 | [匹配](../test/flow.test.mjs) · [证据](../test/evidence.test.mjs) · [双账号核对](../test/coordination.test.mjs) |
| 请求、补交与进展 | [业务逻辑](../src/flow.mjs) 处理交付和可见范围，[交接台](../public/app.js) 展示个人待办和团队进展 | [补交与撤回](../test/handoffs.test.mjs) · [公开进展](../test/collaboration.test.mjs) · [三人流程](../e2e/handoffs.spec.mjs) |
| 网页和文件导入 | [页面](../public/index.html) · [交互](../public/app.js) · [样式](../public/style.css) · [文件](../public/files.js) · [Word 正文](../public/word.js) | [布局](../e2e/layout.spec.mjs) · [首次使用](../e2e/onboarding.spec.mjs) · [端到端测试目录](../e2e/) |
| Windows 启动与本机服务 | [启动脚本](../start.cmd) 调用 [启动器](../launcher.mjs)。[命令行入口](../server.mjs) 默认使用[本机账号与 SQLite](../local.mjs)，兼容旧版演示和固定角色试用 | [服务](../test/service.test.mjs) · [正常退出](../test/lifecycle.test.mjs) |
| 项目接口、云端与构建 | [共享项目接口](../worker.mjs) 供本机和托管版使用。[项目表](../drizzle/0000_projects.sql) · [构建脚本](../build.mjs) | [权限、持久化和并发](../test/workspaces.test.mjs) · [自动检查](../.github/workflows/check.yml) |

## 容易漏掉的关联

- 新增前端文件时，同步检查 `local.mjs`、`server.mjs` 和 `build.mjs` 的静态文件清单。图标和插画在 [art.js](../public/art.js)、[guide-art.js](../public/guide-art.js) 与 SVG 中。
- 生成候选和差异前，先按当前成员裁剪可见材料。讲解稿需求使用稿件 ID 与独立编号。旧版含原句的编号在读取时转换，下一次业务保存时一并写入。请求接收人通过请求编号回复，团队进展使用成员另填的标题。
- 浏览器约每 5.5 秒轮询。接口的 `revision` 由客户端原样回传。只读进度更新可以保留正在编辑的草稿，服务端仍按数据库完整修订号校验写入。
- 版本号在 [package.json](../package.json) 和 [package-lock.json](../package-lock.json) 中同步。使用 `git log -1 --format="%H %s"` 确认提交，`git status --short --branch` 确认本地改动。

## 首轮增量交接

[首轮差距、设计接入与回归记录](first-round.md)覆盖改稿、独立核对、交接台和演示判断。本地变更基于 `a54d57a`，下方保留已发布版本的历史记录。

## 版本与提交

| 版本 | 实现提交 |
|---|---|
| 0.6.1 | [12ac076](https://github.com/WithJoY0810/coknow/commit/12ac07617b1b3e70648917e99b7b8e40df52353a) · feat(ui): unify workspace and handoff layouts for v0.6.1 |
| 0.6.2 | [afda05f](https://github.com/WithJoY0810/coknow/commit/afda05f8cb9c5f290bb82f99359e1f88f2f928ac) · feat(ux): guide first handoff and recover failed actions for v0.6.2 |
| 0.6.2 补测 | [b26b276](https://github.com/WithJoY0810/coknow/commit/b26b2766c79803d03d3eaa71c6ed4e708465235a) · 检查真实保存完成后再筛选 |
| 0.6.3 | [8190696](https://github.com/WithJoY0810/coknow/commit/81906962f01b8b6689e45606f2e9d8045b7c59eb) · feat(evidence): explain rule matches and reversible reviews for v0.6.3 |
| 0.6.4 团队进展 | [9f4f116](https://github.com/WithJoY0810/coknow/commit/9f4f11645d660af72ed4004271a88b4f8bae053d) · feat(team): coordinate private handoffs and opt-in progress for v0.6.4 |
| 0.6.4 规则核对 | [f07e240](https://github.com/WithJoY0810/coknow/commit/f07e240634eaa0e8f766720690a9fc0a52aba371) · 共享资料核对、名额例题、条件复查与项目资料同步 |
| 0.6.4 交付跟踪 | [6f7428d](https://github.com/WithJoY0810/coknow/commit/6f7428dfe2c5c7f252110af403d1c9b716e57db6) · 定向请求、交付进度和重新验收 |
| 0.6.4 整合 | [ea97257](https://github.com/WithJoY0810/coknow/commit/ea9725775a65bb22b9eda0a57df678215a18d3f5) · 三条开发线合并，补交与团队进度联动 |

## 验证范围

以下各分支的测试数都包含基础用例，整合结果单列。运行环境与命令见[开发记录](DEVELOPMENT.md)。

| 阶段 | Node 功能 | 浏览器 | 构建与语法 | 验证来源 |
|---|---:|---:|---|---|
| 0.6.1 | 23/23 | 7/7 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/52971598614) |
| 0.6.2 | 23/23 | 10/10 | 通过 | [补测后通过](https://github.com/WithJoY0810/coknow/actions/runs/52973044338) |
| 0.6.3 | 28/28 | 14/14 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/52973622272) |
| 0.6.4 团队进展 | 35/35 | 20/20 | 通过 | [通过](https://github.com/WithJoY0810/coknow/actions/runs/53102205906) |
| 0.6.4 规则核对 | 33/33 | 16/16 | 通过 | 本机验证 |
| 0.6.4 交付跟踪 | 32/32 | 16/16 | 通过 | 本机 Chrome |
| **0.6.4 整合** | **44/44** | **24/24** | **通过** | 本机 Edge · [主分支检查](https://github.com/WithJoY0810/coknow/actions/workflows/check.yml?query=branch%3Amain) |

## 下一轮验证

1. 请三名未参与开发的同学按[三人试用流程](guide.md#三人试用)交接，记录用时、误选范围及收到与确认的区别。用[试用表](research/trial.md)单独记录失败和反例。
2. 用脱敏材料验证电脑与 Android 真机之间的接续、撤权和重连。浏览器窄屏测试只覆盖布局。切换到托管环境前，独立核对网关身份、数据库与附件权限。
3. 用转述、缺少场景的表述和不同业务对象验证规则的边界。当前规则只支持部分明确句式，图片和视频由人工验看。自动拟题、定向作答与跨阶段归档仍待实现。
4. 本地模型的授权和失败恢复已有接口替身覆盖，真实 Ollama 的提炼质量仍待验证。未经本人预览确认的摘录不能共享。
