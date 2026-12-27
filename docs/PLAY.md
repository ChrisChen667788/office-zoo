# 第一晚，先旁听一局

[返回首页](../README.md) · [预览版源码](https://github.com/ChrisChen667788/office-zoo/tree/v6.170.0-alpha.3) · [稳定版](https://github.com/ChrisChen667788/office-zoo/releases/latest) · [部署](DEPLOY.md)

## 选一个起点

| 我想做什么 | 从哪里开始 | 先知道什么 |
| --- | --- | --- |
| 现在就看一场戏 | 本机未接模型时，点大厅的「六人试玩」 | 使用默认阵容和预设台词。想换人数或导入公司，选「设置对局」 |
| 检查同事有没有改口 | 在经典局里往上翻现场发言，找到带引用的那一句 | 点引用可回看本机已收到的原话。缺失时只显示摘录。按 End 回到最新 |
| 听段短的 | 在班味单口里搜“加班”，点标题播放 | 点心形只切换喜欢。列表上方的心形用于筛选喜欢。记录按网络地址统计，共用网络可能共享结果 |
| 亲自和 HR 谈 | 在模型设置里配置并检测，再选「裁了么」 | 收到回答前可以按 Esc 撤回草稿。服务商可能已经计费 |

| 手机大厅 | 选择人数 | 搜索单口 |
| --- | --- | --- |
| ![手机大厅直接开六人桌](../assets/screenshots/20-pocket.jpg) | ![经典局选人数和主题包](../assets/screenshots/21-table.jpg) | ![班味单口按喜欢和话题查找](../assets/screenshots/19-standup.jpg) |

图为 v6.170.0-alpha.3 的本机预览。使用 v6.169.6 时从经典局卡片进入，选 6 人并用预设台词开局。托管环境由站点决定访客模型要求，不能据此推断有免费额度。

## 六位同事同时出现时

![六人桌的角色标记和在职入口](../assets/screenshots/22-six.jpg)

同事挤在一起时，头像会在地图上错开放置。细线指向原来的位置。点击顶部「在职」查看完整姓名、发言状态和在职情况。按 Esc 返回，角色的实际行动和发言顺序不变。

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
OZ_BROWSER=chrome node scripts/check-classic-reader.cjs
```

首个脚本在四种宽度实际创建对局，测试双击、弹窗焦点和群聊退出。点赞、偏好与模型检测用模拟响应，浏览器禁止外部请求。后一个脚本注入固定发言和音频事件。结束后在第一个终端按 Ctrl+C 停服。手机真机、读屏软件、线上模型速度和听感需要另验。
