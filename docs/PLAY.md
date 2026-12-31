# 第一晚，先旁听一局

[返回首页](../README.md) · [本版源码](https://github.com/ChrisChen667788/office-zoo/tree/v6.171.5) · [稳定版](https://github.com/ChrisChen667788/office-zoo/releases/latest) · [部署](DEPLOY.md)

## 选一个起点

| 我想做什么 | 从哪里开始 | 先知道什么 |
| --- | --- | --- |
| 现在就看一场戏 | 本机未接模型时，点大厅的「六人试玩」 | 使用默认阵容和预设台词。想换人数或创建虚构团队，选「设置对局」 |
| 检查同事有没有改口 | 在经典局里往上翻现场发言，找到带引用的那一句 | 点引用可回看本机已收到的原话。缺失时只显示摘录。按 End 回到最新 |
| 听段短的 | 在班味单口里搜“周报”，点标题播放 | 点心形只切换喜欢。列表上方的心形用于筛选喜欢。记录按网络地址统计，共用网络可能共享结果 |
| 亲自和 HR 谈 | 在模型设置里配置并检测，再选「裁了么」 | 回复或评分时点输入框或按 Esc 找回草稿。[试着改口](HR_INTERRUPT.md)。服务商可能已经计费 |

## 六人试玩，试着接手一个角色

![桌面端六人局，地图右侧可选一个空位](../assets/coffee/board.jpg)

1. **观察。** 在未配置模型的本机点「六人试玩」。先记住一个人经过了哪些房间。想自选人数，从「设置对局」进入。
2. **选座。** 点「占座当鼠人」，再选一个空位。若讨论或投票已开始，下一轮才接手。分享截图前注意隐藏身份牌。
3. **发言。** 等提示出现。本次窄屏试玩接手 Ruby，玩家问「你说你没进会议室。那杯咖啡是谁送的？」你也可以直接追问对方说过的一句话。
4. **投票。** 在倒计时结束前选人。超时 AI 会代打。想先旁听，选「上桌当嘉宾」。公开问题可能得到回应，现场发言全桌可见。
5. **复盘。** 打开本机回放，查看哪些话由真人说出，谁在哪一轮离场。本次 David 和 Ruby 先后出局，打工人阵营获胜。角色、阵容和结果都会变化。

| [选座 · Ruby 在最后一行](../assets/coffee/seat.jpg) | [结算 · 本局名单和投票结果](../assets/coffee/result.jpg) |
| --- | --- |
| <img src="../assets/coffee/seat.jpg" width="258" alt="六人局的空座名单"> | <img src="../assets/coffee/result.jpg" width="258" alt="同场六人局两轮结束时的阵容"> |

## 复算三张票

先读[首页的猜票题](../README.md)，再用 Node.js 22 在仓库根目录运行以下命令。它只调用本地规则，不写入存档，也不访问模型。

```sh
node --import tsx scripts/coffee-vote.mjs
```

三次都从零开始。Tony 与 Ruby 分属不同阵营，Lisa 与 Tony 都是候选人。第一次只给一次投出局事件，第二次给两次，第三次在两次之后再加入一次救助。Ruby 原选 Lisa，三次结果依次是 Lisa、Tony、Lisa。这里用名字代称固定的角色类型，真实记忆按角色类型保留。救助一项是单独传给规则的假设条件。实际对局中，玩家确认提交的有效选票不经过这段改票逻辑。

[计算规则](../packages/shared/src/memory/relationships.ts) · [真人投票测试](../packages/server/src/engine/__tests__/humanSeat.test.ts) · [AI 改票测试](../packages/server/src/engine/__tests__/grudgeVote.test.ts)

## 在地图上找人

| [自选人数与公开提问](../assets/coffee/settings.jpg) | [在职名单](../assets/coffee/roster.jpg) | [第一轮发言](../assets/coffee/floor.jpg) |
| --- | --- | --- |
| <img src="../assets/coffee/settings.jpg" width="245" alt="自选人数示例设为八人"> | <img src="../assets/coffee/roster.jpg" width="245" alt="另一场六人经典局的在职名单"> | <img src="../assets/coffee/floor.jpg" width="245" alt="Helen 发言时的六人桌和地图"> |

以上均为 v6.171.5 本机 Chrome 截图。桌面、Ruby 局与定位示例取自不同的试玩，使用预设台词和虚构同事。窄屏采用浏览器视口。部署到托管环境前请阅读[模型要求](DEPLOY.md)。

同事挤在一起时，头像会在地图上错开放置。细线指向原来的位置。点击顶部「在职」查看完整姓名、发言状态和在职情况。按 Esc 返回，角色的实际行动和发言顺序不变。

- **跟着一位同事看**　点名单中的姓名。地图上有薄荷绿的四角标记，下方显示放大的头像和所在房间。橙色表示正在发言。再选一人可切换，点同一人或卡片的关闭按钮取消定位。用键盘时，Tab 选人，Enter 确认，焦点回到「在职」后按 Esc 可取消定位。
- **看两家公司抢市场**　本机无模型的预设模式下，点双公司对抗即可开始 4 对 4。对比条先显示在职人数，有市场份额后改显市占率。名单里的 A 司、B 司表示所属公司。托管站点仍按站点要求配置模型。
- **网络断了**　定位暂停，收到本局新名单才恢复。在吐槽群写到一半的捎话可收起保留，取消会清除。断线时不能提交。刷新或离房不会保存定位和草稿。

## 带朋友的名单开局

在「设置对局」里创建 6 到 12 人的虚构名单。保存后回到「管理我的主题包」，选中名单即可修改或复制分享链接。持有链接的人都能查看名单、直接开局、保存自己的副本。请勿填写真实同事的信息。

同一名单在另一个窗口更新后，旧窗口可以把自己的修改另存一份，或放弃修改并重新读取。若暂时无法读取，先检查连接。自部署者应先备份损坏的文件，从有效备份恢复后重试。服务不会把损坏的文件当作空名单保存。

## 走不下去时

- **一直在连接**　核对前端和对局服务两个进程。反向代理须允许 Socket.IO 连接，详见[部署说明](DEPLOY.md)。
- **节目列表空了**　先清除筛选。读取失败可原地重试，保留标题和话题。语音不可用时仍可阅读文本。
- **想换个模型**　切换服务商会清除未保存的旧密钥输入。手机点右上角滑杆进入偏好设置，打开「所有设置」后展开「快速模型与语音」。检测连接、生成和外部语音可能计费。
- **想回到稳定版**　先结束对局。用单独目录检出稳定标签，安装依赖、构建并重新启动。保留原目录与数据，不要覆盖正在使用的存档。

## 在开发机复核

使用没有 .env 和模型凭据的独立检出。安装 Node.js 22 并执行 `npm ci` 与 `npm run build`。在仓库根目录打开两个终端。第一个启动一次性本地服务。

```sh
cd packages/server
env -i HOME="$HOME" PATH="$PATH" SINGLE_PORT=1 PORT=45293 FURBALL_HOST=127.0.0.1 \
  FURBALL_DATA_DIR="$(mktemp -d)" SERVE_CLIENT_DIR="$PWD/../client/dist" \
  node --import tsx src/index.ts
```

第二个终端运行测试。以下示例假设系统已安装 Chrome。使用 Playwright Chromium 时可省略 `OZ_BROWSER=chrome`。

```sh
OZ_BROWSER=chrome node scripts/check-first-night.cjs
OZ_BROWSER=chrome node scripts/check-board-locator.cjs
OZ_BROWSER=chrome node scripts/check-classic-reader.cjs
```

安装 Playwright 的 Chromium 后，在同一个一次性服务上复测主题包复制、断线、偏好、删除与恢复。脚本向该服务写入虚构数据，请勿连接日常存档。

```sh
PORT=45293 node scripts/check-roster-copy.cjs
PORT=45293 node scripts/check-history-recovery.cjs
```

首个脚本在四种宽度实际创建对局，测试双击、弹窗焦点和群聊退出。点赞、偏好与模型检测用模拟响应，浏览器禁止外部请求。第二个脚本实际创建 6、9、12 人经典局和 8 人双公司局，检查地图、键盘、旋转及模拟托管配置的拦截行为。第三个脚本使用本地模拟服务，注入固定发言、音频、同名和长姓名、两次断线和延迟同步。结束后在第一个终端按 Ctrl+C 停服。手机真机、读屏软件、线上模型速度和听感需要另验。
