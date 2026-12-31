# CoKnow 开发记录

本轮从 `feat/coknow-workspace` 的 `693972cbb7a88ffe8a55bc567c98046d94d1010d` 创建 `feat/product-ui`。真实工作空间、账号内的独立示例、旧版演示和访问码试用分别验证。保留原有测试和断言。

## 启动与验证

- Node.js 24。运行 `node server.mjs`，打开 http://127.0.0.1:4173/ 。试用时可设置 `COKNOW_DATA` 指向独立目录。切勿提交这个目录。
- 在有 npm 的环境执行 `npm ci --ignore-scripts`。本轮机器使用与锁文件一致的 Playwright 1.66.1、fflate 0.8.2，未添加运行依赖。
- 功能测试执行 `node --test test/*.test.mjs`。浏览器测试使用 `npm run test:ui`，也可用 `node node_modules/@playwright/test/cli.js test --reporter=line`。本轮在 Windows 设置 `$env:COKNOW_BROWSER='msedge'`，CI 使用 Chromium。
- 每阶段运行 `node build.mjs` 与 `node --check dist/server/index.js`，再做 `git diff --check`。构建结果是单文件 Worker，不代表已进行线上部署验证。

## V0.6.1 · 让交接台有明确主次

**原版观察**　在临时数据库注册、创建空项目、进入示例，检查交接台、资料、个人 AI 和设置。原版的左右两列重复最近资料，校园插画出现在每次核对的上方，手机提示还会从上个项目带进示例。1440 × 960 下示例页文档高 1061 px，390 × 844 下为 1565 px。优化后相同模拟数据分别为 960 和 1344 px。这两项是页面测量，不能代表用户提效。

**设计依据**　只借鉴产品的交互机制，以下判断基于公开帮助文档，未对其他产品进行付费实测。

| 观察 | 对同知的选择 |
|---|---|
| [Linear Inbox](https://linear.app/docs/inbox) 将需要注意的通知与普通更新分开 | 顶部只突出当前一项行动。材料清单保留全部、待处理、已确认 |
| [Notion 侧栏](https://www.notion.com/help/navigate-with-the-sidebar) 通过区域组织工作空间与最近内容 | 工作空间、项目切换、功能入口和最近资料固定在左侧。手机保留顶部项目切换与底部导航 |
| [Slack Activity](https://slack.com/help/articles/19693583638803-Get-your-work-done-from-the-Activity-view) 支持在活动视图筛选并就地回应 | 需求行放状态和核对入口，相关成员在当前上下文中处理 |
| [Microsoft Research 人机交互指南](https://www.microsoft.com/en-us/research/blog/guidelines-for-human-ai-interaction-design/) 提醒用户了解能力范围、结果原因和纠错方法 | 将判断依据放在交接台旁边。后续阶段把规则证据和授权模型分开 |

**视觉规范**　沿用双向箭头、校园和原有插画。欢迎页承担产品介绍，工作页以文字和清单为主。正文 14 px，小标题 17 px，主标题 27 px。深绿用于主行动，琥珀色用于分歧，状态均附文字。通用颜色、边框、间距、侧栏宽度归入 `public/style.css` 的 CSS 变量。统一使用 `art.js` 的图标路径。990 px 以下合并工作栏，760 px 以下启用底部导航和底部弹层。键盘可见焦点和减少动画偏好覆盖全站。

**运行记录**　原始 21 项功能测试通过。首次运行 Edge，6 项浏览器测试中 4 项在退出或切换服务期间超时。用只建立 TCP 连接、不发请求的客户端在两个入口复现。仅在显式调用 `stop()` 时释放剩余连接，原 6 项恢复通过。加入两项关闭测试和一项布局测试后，23 项功能测试与 7 项浏览器测试全部通过。检查了 320、390、760、900、1280、1440 px、键盘搜索、取消弹层和减少动画。未改变测试时限。
