<!-- 由 scripts/gen-modelscope-intro.mjs 从 README.md 自动生成:assets 图片 → ModelScope 自托管地址,其余相对链接 → GitHub 绝对地址,正文逐字不变。勿手改,改 README.md 后重跑 npm run gen:modelscope-intro。 -->

![OFFICE ZOO 班味剧场 · 多人推理 · 六位同事，谁在演戏？](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/cover.jpg)

[本机开局](#本机开局) · [图解第一局](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md) · [稳定版 v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5) · [ModelScope](https://modelscope.cn/models/haozi667788/office-zoo) · [English](https://github.com/ChrisChen667788/office-zoo/blob/main/README.en.md)

# OFFICE ZOO · 班味剧场

**上一局你投了她。这一局，她还记得。**

在一间虚构的办公室，和 AI 同事玩一局职场狼人杀。先在办公室里跟着他们走，开会时听听谁在撒谎。想亲自辩两句？接手一个角色，自己发言，自己投票。**本机六人试玩无需 API 密钥。**

## 本机开局

准备 Node.js 22 和 npm。在终端运行以下命令。

```sh
git clone --depth 1 https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)，等大厅连上对局服务。在未配置模型的本机点 **六人试玩** 就能旁听。想从第一轮开始发言，趁大家还在走动，点 **占座当鼠人**，选一个空位。错过倒计时，AI 会代打。

沉浸局刷新后会回到原来的房间。朋友发来六人主题包时，可以直接开局，也可以另存为自己的名单。清空跨局记忆后，生成中的旧判断不会再次写回。[查看本版修复](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md)

想换人数或创建虚构团队，点 **设置对局**。已配好模型时，大厅会优先推荐 HR 谈判，仍可选经典局。[下载固定版本](https://github.com/ChrisChen667788/office-zoo/archive/refs/tags/v6.171.5.zip) · [部署与连接排查](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md)

**自托管且开启了投稿审核？** 升级前请更换旧开发令牌并重启。[管理端升级说明](https://github.com/ChrisChen667788/office-zoo/blob/main/SECURITY.md)

## 坐到 Lisa 的位置上，你会问什么？

> 「等下，谁最后一个离开会议室？」

![在办公室地图找到 Lisa，选择她的座位，拿到 CEO 身份牌，轮到自己时问谁最后离开了会议室。](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/one-round.gif)

这次我替 Lisa 问了这句话。第一轮她就出局了。换成你，会先问谁？

[看完整选座画面](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/wide-choose.jpg) · [查看身份牌](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/wide-badge.jpg) · [放大发言](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/lisa-line.png)

*动图由 v6.171.1 本机实机截图剪成。对局使用预设台词，Lisa 的问题由测试者从玩家席输入。角色、团队和情节均为虚构，阵容与结果会随对局变化。*

## 投票之前，先翻翻旧账

在另一局里，Ruby 临投票时改了主意。她把票投给了 Tony。

![对局记录显示 Ruby 翻旧账改投 Tony，并说「又是你？见你一次投你一次，不寒碜。」](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/old-vote.png)

替同事解围、一起获胜，或把对方投出局，都会改变角色之间的关系。结算时看 **本局恩怨录**，下次再碰上这两位，留意她的票。想知道哪种经历会影响投票，可以直接读[关系与投票规则](https://github.com/ChrisChen667788/office-zoo/blob/main/packages/shared/src/memory/relationships.ts)。

## 今晚想怎么下班？

- **想抓一句破绽**　经典局里点引用跳回原话，按 End 追上现场。只想问一句，选「上桌当嘉宾」。开启公开提问后有机会得到角色回应。[回看证词](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CLASSIC_READER.md)
- **想练习一场对话**　接入模型后打开「裁了么」。HR 回话时按 Esc 改口，结算后挑一句重写，练习不会改变原评分。[试一次改口](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/HR_INTERRUPT.md)
- **想靠着听**　沉浸局跟着发言人看字幕。班味单口可以搜「周报」，点标题听现成段子，点心形收藏。喜欢记录按网络地址统计，共用网络可能共享结果。
- **想看团队协作**　开一场双公司对抗，选一支虚构团队，看 4 对 4 的局势怎样变化。

[手机宽度下的对局设置](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/phone-choose.jpg) · [在地图上找人](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/showcase/phone-roster.jpg) · [演示与媒体素材](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRESS.md)

## 开麦和分享之前

**谁能看到我的话？** 现场发言全桌可见。自 v6.171.1 起，托管回放只显示来源确认是 AI 的发言原文。真人和来源不明的旧发言保留发言人和轮次。本机回放会保留原文，分享前请检查姓名、事件和发言。[升级旧版回放服务](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md)

**什么时候会收费？** 本机经典局、沉浸局可用预设台词。想让角色即兴发挥或创作新段子，在大厅配置模型，语音可单独设置。托管版要求访客自带模型密钥，服务器会代发请求。检测、生成和语音可能产生费用。只使用可信部署，勿输入真实同事资料或机密。仓库提供应用源码，不含模型权重、额度或托管服务。

## 一起做这间办公室

[网页端](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/client/) 用 React 和 Vite 呈现现场，[对局服务](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/server/) 用 Hono 和 Socket.IO 推进回合，[共享规则](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/shared/) 决定角色如何行动。[小程序](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/miniprogram/) 的功能覆盖与网页端有差别。

遇到一票投得蹊跷？欢迎[提交问题](https://github.com/ChrisChen667788/office-zoo/issues/new/choose)，写下模式、轮次、预期和实际结果。截图请先隐去个人信息。[实时首句](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/STREAM_COMPATIBILITY.md) 默认关闭，定时长数字人专场和独立私密故事仍在验证，详见[开发路线](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/ROADMAP.md)。

[MIT 许可](https://github.com/ChrisChen667788/office-zoo/blob/main/LICENSE) · [贡献和测试](https://github.com/ChrisChen667788/office-zoo/blob/main/CONTRIBUTING.md) · [安全反馈](https://github.com/ChrisChen667788/office-zoo/blob/main/SECURITY.md) · [版本更新](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) · [发布规则](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/RELEASE_PROCESS.md) · [历史首页](https://github.com/ChrisChen667788/office-zoo/blob/v6.169.6/README.md)
