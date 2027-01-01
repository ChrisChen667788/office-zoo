# OFFICE ZOO · 玩法与媒体素材

**中文短介**　上一局你投了她。这一局，她还记得。OFFICE ZOO 是一款发生在虚构办公室里的多人推理游戏。看 AI 同事走动、对证，也能接过其中一人的身份牌，自己发言和投票。

**English**　You voted her out last game. She remembers. OFFICE ZOO is a social deduction game set in a fictional office. Follow AI coworkers, compare their stories or take a seat and cast your own vote.

## 主分支新素材 · Main branch capture kit

[查看实录、原图与复测条件](FIELD-NOTES.md) · [蓝页疑案](../assets/after-hours/case.mp4) · [晚班车](../assets/after-hours/bus.mp4) · [双稿排练](../assets/after-hours/stage.mp4) · [轻量开局](../assets/after-hours/switch.mp4)

四段均为 Chrome 本地操作录屏，1440 × 900、H.264、无声。前 3 段标注「离线试读」，第 4 段标注「主分支 · 预设台词」。窄屏为浏览器模拟，账单为合成数据。下方的《哪一票？》为剧情演绎，另有稳定版游戏图。请保留各自说明。

For editorial use, label the first three clips “offline reader preview” and the last one “main branch, preset dialogue”. Portrait views use simulated touch. The older coffee short is a dramatization.

## 《哪一票？》 · Which One?

[12 秒双语短片](../assets/coffee/which-one.mp4) · [无声 GIF 选段](../assets/coffee/which-one.gif) · [中文封面](../assets/coffee/night.jpg) · [English cover](../assets/coffee/night-en.jpg)

![黑鼠与白猫的深夜咖啡，剧情演绎节选](../assets/coffee/which-one.gif)

| 时间 | 动作和对白 |
| --- | --- |
| 00:00 | 玻璃百叶窗后，黑鼠推来一杯咖啡。「上次那一票，别往心里去。」 |
| 00:04 | 白猫把咖啡推回去。「哪一票？」 |
| 00:05 | 她抬起眼睛。「你投了我两次。」 |
| 00:08 | 黑鼠收回手。下一票，你投谁？ |

短片由 MiniMax H3 生成两个镜头，黑鼠参考[项目原有角色图](../assets/brand/logo.png)。手工剪辑，另加中英字幕和合成的雨声、纸杯声。MP4 为 1600 × 900，24 fps。请保留「AI 剧情短片」标注。角色设计和对白仅用于演绎跨局关系，游戏内没有这段过场动画。

## 真实游戏画面 · v6.171.5

[中文实机图](../assets/coffee/screens.jpg) · [English captions](../assets/coffee/screens-en.jpg) · [图解第一局](PLAY.md)

| 玩法 | 可取用的画面 | 画面来源 |
| --- | --- | --- |
| 从旁听到发言 | [六人选座](../assets/coffee/seat.jpg) · [玩家的提问](../assets/coffee/input.png) · [同场结算](../assets/coffee/result.jpg) | 玩家接手 Ruby，第一轮 David 出局，第二轮 Ruby 出局。 |
| 跨局记仇 | [改投记录](../assets/coffee/switch.png) · [规则对照](PLAY.md#复算三张票) | 另一场历史八人局的回放，使用新版客户端打开。Ruby 改投 Tony。三组分数为独立的规则实验。 |
| 跟着谁看 | [桌面地图](../assets/coffee/board.jpg) · [在职名单](../assets/coffee/roster.jpg) · [同事发言](../assets/coffee/floor.jpg) | 桌面和窄屏分别开局。名单与发言来自同一场窄屏对局。 |
| 只想听 | [沉浸局](../assets/coffee/listen.jpg) · [班味单口](../assets/coffee/mic.jpg) | 另一场八人局和单口列表。 |

以上画面来自本机 Chrome 桌面与窄屏视口，截图有排版和裁切。角色及情节虚构，试玩采用预设台词。发布时区分 AI 和玩家输入，避免泄露身份牌、核实前的真人资料、密钥或私人对话。

## 三条演示路线

| 给谁看 | 第一镜 | 最后一个动作 | 画面标注 |
| --- | --- | --- | --- |
| 第一次来的人 | “这六个人里，谁在说谎？” | 点击六人试玩，切到第一条发言 | 本机预设台词 |
| 复盘推理的人 | “他刚才可没这么说。” | 点引用找原句，再回到最新 | 仅本局已收到的发言 |
| 通勤听众 | “等车时，听段短的？” | 搜周报，标记喜欢，打开喜欢筛选 | 按网络地址统计 |

取材自[试玩指南](PLAY.md)。上表为拍摄提纲，开场句是旁白创意。演示时保留真实等待和异常提示，按实际版本标注，不把观察中的指标写成结论。

## 一次更新，把哪件事讲清楚

| 时间 | 面向谁 | 成品与下一步 | 如何判断有用 |
| --- | --- | --- | --- |
| 预览 | 老玩家 | 录同一轮发言在断线前后的差别，请体验者指出漏掉的字 | 分开记录丢字、重复、等待，不把点赞当复现 |
| 发布日 | 第一次来的玩家 | 15 秒实录，前 3 秒给一句证词，随后切另一人反驳，结尾显示本机开局按钮 | 从空目录开始复测，记录能否独立进入第一局 |
| 次日 | 自托管开发者 | 给出测试环境、协议变化、升级与回退指令，链接 Release | 按安装、代理、语音分别归类反馈 |
| 一周后 | 编剧、配音与剪辑 | 同段文本的两种停顿与字幕，征得同意后做盲听 | 统计能否辨认角色、何处想跳过、错误时间码 |

GitHub 放演示、源码、反馈与更新，ModelScope 首屏说明运行条件、素材与模型费用，AtomGit 镜像沿用虚构场景和相同的试玩路径。首页须分别标出预览版与稳定版。对外投稿、访谈和使用数据采集须另行取得授权。
