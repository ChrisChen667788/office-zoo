# 班味剧场实机手册 · OFFICE ZOO in play

[回到首页](../README.md) · [English overview](../README.en.md) · [稳定版 v6.171.5](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.5) · [素材说明](PRESS.md)

想自己断案，先读第一节的三句证词。想和朋友玩，从[好友攒局](#好友攒局)开始。已经拉好主分支，可以直接[生成离线试玩](#离线试读)。

> Captured on a Mac in Chrome. Portrait layouts use touch emulation. The lobby and party rooms run in the normal build. The case, bus story and stage editor are separate, silent reader previews. No live inference or audience metrics. Click a still to inspect it at full size.

| 无声录屏 · 1440 × 900 | 走完一次操作 |
| --- | --- |
| [蓝页疑案 · 13 秒](../assets/after-hours/case.mp4) | 只查一次，交「证据不足」，推演第二查，再回到第一查之后。 |
| [晚班车 · 14 秒](../assets/after-hours/bus.mp4) | 追问表头，补上漏项，读撤回申请的回执。 |
| [会议室的灯 · 12 秒](../assets/after-hours/stage.mp4) | 从逐句台本定位 00:11，改两稿，选择乙稿。 |
| [轻量开局 · 约 7 秒](../assets/after-hours/switch.mp4) | 同一浏览器切换大厅，再进六人桌。 |

## 蓝页疑案

**只查一次就能交卷吗？** 打印间、茶水间和前台各有一人。只有在打印间换页的人说谎。停在这张图，先选一个人和一个地点。

![三个不同的证词与两次查证机会](../assets/after-hours/case-statements.jpg)

<details>
<summary>展开复盘 · 含本局线索与操作动图</summary>

![查简宁、保留判断、推演另一条录像，再带着假设回去查](../assets/after-hours/case.gif)

| [第一查之后交卷](../assets/after-hours/case-decision.jpg) | [第二查的两个假设](../assets/after-hours/case-fork.jpg) |
| --- | --- |
| ![简宁未出现在茶水间。简宁和阿强都还可能换过页](../assets/after-hours/case-decision.jpg) | ![如果下一次去茶水间查小明，看到与没看到各能排除谁](../assets/after-hours/case-fork.jpg) |
| 没看到简宁，仍然有两个人符合证据。 | 推演两种可能，不提前播放录像。 |

[带着假设复查](../assets/after-hours/case-reopen.jpg)会保留第一查。想换题，另选「再来一局」。复核时在地址末尾加 `?seed=68&view=film`。

</details>

[推演回归](../packages/client/src/first-show/__tests__/secondLook.test.ts) 用六种站位独立核对 792 个局面。每局 6 种首查、5 种不同的第二查、2 种观察结果，共 47,520 项匹配检查。对 744 个常规开局按结构分组，检验 15 种固定双查组合，按测试抽样权重计算的最高唯一解比例不超过 85%。这只说明题库里固定查法的效果，真人复玩意愿还需另测。

## 晚班车

**周屿想省下五分钟，去接他爸。** 末站两个星期没人下车，那上车的人呢？翻翻工牌，再决定是查表、分头数人，还是安静坐着。

![周屿把背包挪到腿上。选坐下、站着聊或安静同行](../assets/after-hours/bus-seat.jpg)

| [看原表](../assets/after-hours/bus-sheet.jpg) | [撤回申请](../assets/after-hours/bus-withdraw.jpg) |
| --- | --- |
| ![表头只写了下车数](../assets/after-hours/bus-sheet.jpg) | ![回执写明下车零人，上车人数未核实，明晚再查](../assets/after-hours/bus-withdraw.jpg) |

[如果你亲自帮他数了一趟](../assets/after-hours/card-count.jpg)，回执里留下的证据也会变。选「我想静一静」可以不回答。换场会清空本场内容。

<details>
<summary>展开看动态镜头</summary>

![从原表找到缺项，做出选择，回看依据](../assets/after-hours/bus.gif)

</details>

| 证词与监控 | 晚班车后排 | 工牌背面 |
| --- | --- | --- |
| ![390 宽证词和选项](../assets/after-hours/case-m-statements.jpg) | ![车厢里三种回答](../assets/after-hours/bus-m-seat.jpg) | ![车票上写着他想接父亲的原因](../assets/after-hours/card-m-id.jpg) |

以上窄屏采用 390 × 844 CSS 像素触控模拟。单独复测时，桌面 Chromium、窄屏 Chromium 和 WebKit 分别走了 25 条路线，每条又分看过或没看过工牌。路线可以抵达相同结局。

## 双稿排练

《会议室的灯》的 51 句台词拆成 69 拍。第一句的包袱和铺垫分开显示。按「下一拍」走字幕，或在逐句台本用方向键选句，回车定位，Esc 收起。点「双稿排练」，给同一拍写两个不同版本，比较后再选。关页前请保存双稿。

| [定位到经理接话的地方](../assets/after-hours/stage-line.jpg) | [选中乙稿，仍可撤回](../assets/after-hours/stage-selected.jpg) |
| --- | --- |
| ![00:11 的台本和人物画面](../assets/after-hours/stage-line.jpg) | ![两份草稿、选中的台词和导出入口](../assets/after-hours/stage-selected.jpg) |

[对白工作台](../assets/after-hours/desk-bench.jpg)里的问题是「这句话说给谁听」。切到医院长椅那一场，按听者的关系改称呼。可以单独导出疑问，不必分享整份私稿。

![医院长椅场次，父亲对周屿说话，原句和试译分列](../assets/after-hours/desk-bench.jpg)

| [故障示例 · 跳过车票](../assets/after-hours/desk-repair.jpg) | [移除错误选项后重新检查](../assets/after-hours/desk-repaired.jpg) |
| --- | --- |
| ![定位到引入错误的上一步](../assets/after-hours/desk-repair.jpg) | ![恢复有效路径，允许下载修订稿](../assets/after-hours/desk-repaired.jpg) |

用路线检查工具载入示例后，可从问题回到上一步，移除多余选项，再撤销验证。公开包只核对台词编号。音频文件、表演效果与授权需独立核验。

## 好友攒局

打开大厅的「好友攒局」，复制邀请链接给同一服务里的朋友。两个人就能点「用预设剧本开演」。本机回环地址只供同一台电脑测试，跨设备需要双方能访问的部署地址。

| [两个人已经就位](../assets/after-hours/ready1360.jpg) | [两场演完，回看搭档和剧本](../assets/after-hours/history1360.jpg) |
| --- | --- |
| ![房主能看到在线人数和开演按钮](../assets/after-hours/ready1360.jpg) | ![我的攒局里保留两次演出的入口](../assets/after-hours/history1360.jpg) |

| 离线后确认腾座 | 四人剧本第三幕 | 看完后的回顾 |
| --- | --- | --- |
| ![确认腾座，原演员还能重新加入](../assets/after-hours/release390.jpg) | ![四人轮流发言和接话提示](../assets/after-hours/cue390.jpg) | ![五幕故事演完后回看演员和台词](../assets/after-hours/recap390.jpg) |

[本地浏览器脚本](../scripts/check-squad-table.cjs)在 320、390、768、1360 四档宽度跑完 49 个界面状态，检查 244 次可见控件尺寸，均达到 44 × 44 CSS 像素，未检出整页横向溢出。控件有重复计数。四人使用独立浏览器上下文，非四台实体设备。脚本模拟剪贴板拒绝和语音服务 503，并验证重连、推进、复演及回顾。没有使用付费语音。

## 大厅实测

| [标准大厅](../assets/after-hours/home.jpg) | [轻量大厅](../assets/after-hours/lite.jpg) |
| --- | --- |
| ![标准图文大厅](../assets/after-hours/home.jpg) | ![轻量大厅去掉大图和部分预取](../assets/after-hours/lite.jpg) |
| **17** 项，**1,440,991** 字节 | **7** 项，**746,164** 字节 |

同一台 Mac、同一本地生产构建、Chrome 159.0.8154.113、1440 × 900、设备缩放 1.5。两种模式交替各开 5 个新上下文，路由拦截关闭 HTTP 缓存。六人试玩入口可见后再等 2.5 秒，累加 Navigation 和 Resource Timing 的同源 `encodedBodySize`，剔除 Socket.IO。取各自中位数，响应体减少 694,827 字节，约 **48.2%**。不含请求头、缓存复用收益或整局流量。数据会随本地存档、浏览器和构建变化。[原始值](lobby-measurement.json) · [测量脚本](../scripts/measure-lobby.cjs)

<details>
<summary>展开看标准大厅切到轻量开局</summary>

![切换轻量模式再开一局](../assets/after-hours/switch.gif)

</details>

| [先在地图找人](../assets/after-hours/room-game.jpg) | [接过其中一个席位](../assets/after-hours/room-seats.jpg) |
| --- | --- |
| ![六人经典局地图](../assets/after-hours/room-game.jpg) | ![选座时查看可用角色](../assets/after-hours/room-seats.jpg) |

**弱网下的重复操作**　[投稿回执测试](../packages/server/src/routes/__tests__/talkshowReceipt.test.ts)中，同一作者用同一编号并发提交同一稿件 5 次，只产生 1 个稿件编号。改内容复用旧编号会被拒绝。[发言回执](../packages/server/src/socket/__tests__/guestReceipts.test.ts)与[投票同步](../packages/client/src/components/game/__tests__/ballotSync.test.ts)另有回归覆盖。这些是逻辑测试，不代表公网吞吐量。

**演出账单**　下图来自 `npm run usage -- demo ./zoo-demo.html`，用模拟流水把重试、未计费和未知费用分开。调用次数不能直接换算成订阅分钟数。[账单说明](USAGE.md) · [归档与回退](RELATIONSHIP-ARCHIVE.md)

![演出调用模拟账单，列出失败、重试和待核对请求](../assets/after-hours/cost.jpg)

## 离线试读

使用主分支，Node.js 22，在仓库根目录执行。输出目录请使用尚不存在的新路径。用浏览器打开生成的 HTML，台本和路线无需模型或账户。离线包包含生成的虚构角色图与无声视频，单个文件约 20 MB。不会把未核准的音轨打进试玩包。默认生产构建不含这组场景素材。

```sh
npm ci
node scripts/build-preview.cjs ./reader
node scripts/build-dialogue-desk.cjs ./dialogue
node scripts/build-ride-map.cjs ./routes
```

- 打开 `reader/play.html`。在浏览器地址末尾加 `?seed=68&view=film`、`?start=bus&view=film` 或 `?start=stage&view=still&rehearse=1` 可直达三段演示。系统减少动态效果时优先显示静帧。
- 打开 `dialogue/index.html` 检查称呼，打开 `routes/index.html` 检查路线。
- 已有 Chrome 时运行 `node scripts/check-preview.cjs ./reader`。可在仓库外生成试玩文件，避免把试玩副本加入提交。
- [OpenAgent 三案](../examples/openagent/)使用独立的单人判定逻辑。投给正确的人和证据足够是两件事。使用 `node --import tsx examples/openagent/verify.cjs` 可离线复核。

复测大厅和房间，请使用未配置模型、无私人存档的独立本地副本。以下为 macOS/Linux 命令，在同一目录分别打开两个终端。测试脚本会创建临时对局。

```sh
# Terminal 1
npm run build
node scripts/check-stage-build.mjs default
FURBALL_DATA_DIR="$(mktemp -d)" FURBALL_HOST=127.0.0.1 SINGLE_PORT=1 PORT=45391 SERVE_CLIENT_DIR="$PWD/packages/client/dist" node --import tsx packages/server/src/index.ts

# Terminal 2
PORT=45391 node scripts/measure-lobby.cjs
OZ_DISPOSABLE=1 PORT=45391 node scripts/check-squad-table.cjs
```
