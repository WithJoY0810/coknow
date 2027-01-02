# 同知 CoKnow

**交接一张截图，能做 PPT，也够剪视频吗？** 同知帮大学生软件项目组核对讲解稿、项目规则和队友分享的材料。接手人可以确认截图够做 PPT，同时保留视频还缺连续录屏这项需求。

[快速试用](docs/guide.md) · [产品说明](docs/product/README.md) · [答辩演示](docs/competition/demo.md) · [开发交接](docs/HANDOFF.md) · [全部文档](docs/README.md)

## 本机运行

安装 **Node.js 24**。Windows 用户可双击 `start.cmd`，也可以在仓库根目录执行下面的命令。启动无需安装 npm 依赖。

```sh
node server.mjs
```

打开 [本机工作空间](http://127.0.0.1:4173/)，选择「第一次使用，注册账号」。保留运行窗口，结束时按 `Ctrl+C`。账号与附件默认保存在 `.local/workspace/`，请勿提交或打包分享。

## 试一次交接

- **自己演示**　点「先看示例」，用「试一试两种规则」比较提交时占位和获批才占位。核对旁白和截图后点「模拟录屏到达」，看看「仅标为收到」与「确认够用」怎样改变交接状态。
- **和队友协作**　点「开始创建」，再用「邀请队友」邀请第二个账号。两人可对照各自的原文，独立回答问题，定向请求资料并补交。第三人只能在「团队进展」看到主动公开的交接标题、负责人和状态。[按三人流程试用](docs/guide.md#三人试用)。

![同知交接台。讲解稿与规则有一处差异，答辩截图待确认，视频仍缺录屏。](docs/media/workspace.png)

图为内置示例，人物和材料均为虚构。[查看旁白核对面板](docs/media/script-review.png) · [查看窄屏界面](docs/media/workspace-mobile.png) · [查看版本变化](docs/CHANGELOG.md)

## 能力与范围

当前网页原型优先核对成员可见、同版本同程序包的明确文字。负责人可在保留其他规则时发起名额核对，全员独立回答后再定案。[查看首轮改动和复测范围](docs/first-round.md)。默认使用规则，按次授权的本地模型仅用于提炼摘录。图片、视频和最终成果由人验看。

## 开发与验证

| 要做的事 | 从哪里开始 |
| --- | --- |
| 查入口、模块和数据流 | [代码导览](docs/HANDOFF.md) |
| 跑功能测试 | `npm test` |
| 跑功能和浏览器测试 | 配置好 [Playwright 浏览器](docs/DEVELOPMENT.md#启动与验证) 后执行 `npm run check` |
| 构建托管版 | `node build.mjs`，再执行 `node --check dist/server/index.js`。[部署条件](docs/DEVELOPMENT.md#运行方式与数据目录) |
