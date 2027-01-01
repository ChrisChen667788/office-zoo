<!-- 由 scripts/gen-modelscope-intro.mjs 从 README.md 自动生成:assets 图片 → ModelScope 自托管地址,其余相对链接 → GitHub 绝对地址,正文逐字不变。勿手改,改 README.md 后重跑 npm run gen:modelscope-intro。 -->

[![OFFICE ZOO 班味剧场。深夜的会议室，一只黑西装鼠推来一杯咖啡。点击观看剧情短片《哪一票？》](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/night.jpg)](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/which-one.mp4)

[本机开局](#本机开局) · [图解第一局](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md) · [稳定版 v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5) · [ModelScope](https://modelscope.cn/models/haozi667788/office-zoo) · [English](https://github.com/ChrisChen667788/office-zoo/blob/main/README.en.md)

# OFFICE ZOO · 班味剧场

> 「上次那一票，别往心里去。」
>
> 「哪一票？你投了我两次。」

一场和 AI 同事玩的职场狼人杀。你能在地图上跟着一个人走，开会时拿他的原话对质，也能坐上他的位子，亲手投出一票。散会之后，角色之间的恩怨会带到下一局。

[看 12 秒 AI 剧情短片《哪一票？》](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/which-one.mp4) · [直接看实机](#坐到-ruby-的位置上) · [在线玩文字推理《谁改了票》](https://www.openagent.org/zh-CN/agents/agent-065034507d025f82)

<details>
<summary>展开看短片动图 · MiniMax H3 制作的剧情演绎</summary>

![黑西装鼠推来一杯咖啡，白猫把咖啡推回去，提醒他两次都投了自己](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/which-one.gif)

黑鼠和白猫演的是跨局记仇的规则。下方实机图展示游戏界面。[分镜与素材](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRESS.md)

</details>

## 两次查证，你会把第二次用在哪儿？

末班车的最后一站从表里消失了。三个人各说了一句话，只有换页的人在撒谎。你调出茶水间的监控，没看到简宁。**这够让你投她一票吗？**

[![《蓝页疑案》实录。读三句证词，选一个镜头查一个人。点击看 13 秒操作](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/case-statements.jpg)](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/case.mp4)

[看 13 秒实录](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/case.mp4) · [同一局换个查法](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/case-fork.jpg) · [生成本地试玩](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/FIELD-NOTES.md#离线试读) · [全部 26 张截图、3 张动图和 4 段录屏](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/FIELD-NOTES.md)

**主分支预览**　这局可以交「证据不足」。结算后保留第一查，先比较第二个镜头拍到人和没拍到人各能排除谁，再回到同一局验证。换线练习单独记，想重新抽题再选「再来一局」。

| 想试的事 | 从哪里开始 |
| --- | --- |
| 网速慢，也想跟完一局 | 在大厅点「切换轻量模式」。本机 Chrome 各测 5 次，大厅响应体中位数从 1.44 MB 到 0.75 MB，少 **48.2%**。经典局改读字幕。[测量条件](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/FIELD-NOTES.md#大厅实测) |
| 邀朋友演砸一场早会 | 点「好友攒局」，2–4 人用预设剧本开演。断线能重回，结束后可翻回顾、原班再演。[四人现场](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/cue390.jpg) |
| 和周屿一起查那张表 | 《晚班车》里，先看工牌背面，再决定查原表、帮他数人，或只坐一程。[14 秒实录](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/bus.mp4) |
| 改好一句包袱 | 《会议室的灯》按句定位，给同一拍写两稿。选定后导出，原稿留在原处。[12 秒排练](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/stage.mp4) |

<details>
<summary>看《晚班车》的两种选择 · 展开加载动图</summary>

![实际操作。从排班表查到漏记的上车人数，替周屿撤回申请](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/bus.gif)

「下车数。就这三个字。你说，上车的人，他们记哪儿了？」[走另一路，分头数人](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/after-hours/card-count.jpg)

</details>

大厅、经典局和好友房来自主分支常规构建。《蓝页疑案》《晚班车》和双稿排练需另行生成离线试读包，公开包不含配音。实录来自桌面浏览器，窄屏使用触控模拟。稳定版仍为 [v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5)。

## 坐到 Ruby 的位置上

这场六人局，前几位同事还在互相指责谁摸了鱼。轮到 Ruby，玩家问了一句。

<img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/input.png" width="508" alt="本机回放，Ruby 真人发言。你说你没进会议室。那杯咖啡是谁送的？">

第一轮，David 出局。第二轮，被投出去的是 Ruby。**问完这句话，你还得让同事相信你。**

![选座界面、六人局结算和另一场沉浸局的发言现场](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/screens.jpg)

[v6.171.5 选座](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/seat.jpg) · [这局的结果](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/result.jpg) · [另一场沉浸局](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/listen.jpg) · [桌面地图](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/board.jpg)

*本机 Chrome 窄屏实录截图，AI 使用预设台词。咖啡是玩家自己写进发言的。OpenAgent 上的《谁改了票》是独立的单人文字版，按平台规则计费。*

## 下一局，Ruby 会投谁？

假设 AI 控制的 Ruby 本来准备投 Lisa。Tony 也在候选名单里。先猜一猜，**如果 Tony 曾经两次把 Ruby 投出局，她还会投 Lisa 吗？**

<details>
<summary>翻开三张票，看看哪一次改了主意</summary>

| 只改变此前发生的事 | Ruby 对 Tony 的关系分 | 最终投给 |
| --- | ---: | --- |
| Tony 曾把她投出局一次 | −32 | Lisa |
| Tony 又把她投出局一次 | −64 | **Tony** |
| 两次之后，Tony 又救了她一次 | −26 | Lisa |

这是用游戏的[投票函数](https://github.com/ChrisChen667788/office-zoo/blob/main/packages/shared/src/memory/relationships.ts)跑出的三组独立对照。双方起始关系为零，出局按不同阵营计算。达到 −60 且对方是候选中积怨最深的人，旧账才会左右这张 AI 票。玩家亲手提交的有效票按原选择计。

[在本机复算](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md#复算三张票)

</details>

另一场八人局里，回放真的记下了这次改票。

<img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/switch.png" width="508" alt="对局记录里 Ruby 翻旧账改投 Tony，又是你？见你一次投你一次，不寒碜。">

## 本机开局

**六人试玩无需模型密钥。** 准备 Node.js 22 和 npm，运行以下命令。

```sh
git clone --depth 1 https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

1. 打开 [localhost:5173](http://localhost:5173)。未接模型时点 **六人试玩**，先看一圈。已有模型时可从经典局进入。
2. 想参与讨论，趁大家还在走动时点 **占座当鼠人**，选一个空位。轮到你再发言、投票，超时 AI 会接手。
3. 只想旁听，点 **在职** 跟着一位同事走。点发言里的引用回看原话，按 `End` 回到现场。

[自选人数和主题包](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md) · [部署与排障](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md) · [下载稳定版](https://github.com/ChrisChen667788/office-zoo/archive/refs/tags/v6.171.5.zip)

## 今晚想怎么下班？

| 想玩什么 | 从这里开始 |
| --- | --- |
| 只问一句 | 进经典局当嘉宾。开局时启用公开提问，角色有机会根据行走记录回应。[回看证词](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CLASSIC_READER.md) |
| 换个说法再谈一次 | 接入模型后打开「裁了么」。HR 回话时按 `Esc` 改口，结算后挑一句重写，保留原评分。[试着改口](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/HR_INTERRUPT.md) |
| 在路上听一段 | [沉浸局](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/listen.jpg)跟着发言人看字幕。[班味单口](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/mic.jpg)里搜「周报」，点标题播放。喜欢记录按网络地址统计。 |
| 和另一家公司过招 | 开一场双公司对抗，看两支虚构团队打 4 对 4。 |

## 哪些版本改变了玩法？

| 版本 | 玩家多了一种选择 |
| --- | --- |
| [v6.171.0](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/HR_INTERRUPT.md) | 嘉宾能公开追问，谈判中能打断重说，结束后还可单句演练。 |
| [v6.170.0](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md) | 一键开六人局，从名单定位同事，沿引用找到原话。 |
| [v6.169.6](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/coffee/mic.jpg) | 从大厅挑玩法，按标题、话题和声线找单口，语音不可用时读文字。 |
| [v6.160](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.160) | 旁听之外，还能接手正式席位，自己发言和投票。 |

**v6.171.1–v6.171.5 维护合辑**　沉浸局刷新能回原房间，分享名单保留头像，托管回放收紧原文展示，清空记忆后旧判断不再写回。[版本里程碑、升级与回退](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md)

自托管升级前先备份数据。已有 pgvector 库需要改表权限。开启了投稿审核的部署请更换旧开发令牌并重启。[安全说明](https://github.com/ChrisChen667788/office-zoo/blob/main/SECURITY.md)

## 开麦和分享之前

全桌都能看到现场发言。托管回放仅保留确认由 AI 说出的原文，玩家和来源不明的发言保留发言人及轮次。本机回放保留原文。分享前请检查姓名、事件和发言。

本机经典局和沉浸局可用预设台词。即兴发挥和创作新段子需要配置模型，语音可选。托管版要求访客自带密钥，服务器代发请求。检测、生成和语音可能产生费用。只使用可信部署，勿输入真实同事资料或机密。仓库提供源码，模型权重、额度和托管服务需另备。

[网页端](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/client/) · [对局服务](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/server/) · [共享规则](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/shared/) · [小程序](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/miniprogram/) · [贡献与测试](https://github.com/ChrisChen667788/office-zoo/blob/main/CONTRIBUTING.md) · [问题反馈](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [开发路线](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/ROADMAP.md) · [媒体素材](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRESS.md) · [MIT](https://github.com/ChrisChen667788/office-zoo/blob/main/LICENSE)
