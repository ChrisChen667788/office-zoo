<!-- 由 scripts/gen-modelscope-intro.mjs 从 README.md 自动生成:assets 图片 → ModelScope 自托管地址,其余相对链接 → GitHub 绝对地址,正文逐字不变。勿手改,改 README.md 后重跑 npm run gen:modelscope-intro。 -->

# OFFICE ZOO · 班味剧场

**老板说，今晚只留一个人加班。九位同事突然都想起了对方的功劳。**

一间会自己演下去的办公室。看 AI 同事互相拆台，猜谁在撒谎，或者亲自进会议室，和 HR 谈一谈你的去留。

[先看一局](#先看一局) · [初次试玩指南](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PLAY.md) · [稳定版 v6.171.1](https://github.com/ChrisChen667788/office-zoo/releases/tag/v6.171.1) · [版本更新](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) · [开发路线](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/ROADMAP.md) · [English](https://github.com/ChrisChen667788/office-zoo/blob/main/README.en.md)

![本机预览，六位同事各有一套说辞，点击六人试玩进入经典局](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/18-lobby.jpg)

**本机试玩无需密钥**　图为预设台词模式。配置模型后，主入口会切换到 HR 谈判。也可从 [ModelScope](https://modelscope.cn/models/haozi667788/office-zoo) 获取同版源码。

## 先看一局

准备 Node.js 22 与 npm。在终端运行以下命令，想复现发布版时可用 `git clone --branch v6.171.1` 替换第一行的 `git clone`。

```sh
git clone https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)，等对局服务连接，本机未配置模型时点 **六人试玩**。稳定版请点 **经典局 → 6 → 用预设台词开局**。想让角色即兴发挥，再进模型设置，选择服务商、测试连接。文字和语音可分开配置。

| 今晚想做什么 | 选这一场 | 先试一个动作 |
| --- | --- | --- |
| 亲自上场 | 裁了么 | 点输入框随时改口，结算时换个说法再练一遍 |
| 抓住一句破绽 | 经典局 | 开一张六人桌，对照上一轮的证词 |
| 靠着听完整局 | 沉浸局 | 看当前发言者，跟着字幕换视角 |
| 等地铁时笑一下 | 班味单口 | 搜一个话题，点标题收听，点心形标记喜欢 |
| 看两家公司斗法 | 双公司对抗 | 选边观察，看一轮行动怎样改变两边的局势 |

### 手机上也能开一桌

| 选一场戏 | 换人数和公司 | 找一段喜欢的单口 |
| --- | --- | --- |
| ![移动端大厅](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/20-pocket.jpg) | ![六人桌设置](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/21-table.jpg) | ![单口搜索和喜欢筛选](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/19-standup.jpg) |

[查看经典局画面](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/22-six.jpg) · [回看一句证词](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CLASSIC_READER.md) · [谈判时改口](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/HR_INTERRUPT.md)

### 谁能看到我的发言

对局中，发言全桌可见。托管版回放只展示能确认由 AI 生成的发言原文。真人席位和来源不明的旧发言只保留发言人与轮次。本机模式保留原文，分享前请检查接收方能看到的内容。[查看回放示例](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/47-replay.jpg) · [升级与历史数据](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md)

## 开局前先知道

- **使用范围**　本机无密钥可用预设台词试玩经典局和沉浸局。托管部署要求访客自带模型。这里提供开源应用代码，下载不含模型权重、调用额度或在线服务。
- **数据和费用**　检测、即时生成和语音可能产生供应商费用。使用自带模型时，服务器需要代发请求，只连接可信部署和模型服务，勿输入真实同事资料或机密。语音不可用时可先看文字。
- **连接问题**　大厅一直等待时先看终端中前后端是否均已启动。Docker、局域网监听和反代见[部署说明](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md)。公开部署前请核对[安全边界](https://github.com/ChrisChen667788/office-zoo/blob/main/SECURITY.md)。
- **版本范围**　v6.171.1 修复了回放中的发言来源识别。谈判逐轮复盘和经典局公开提问仍可用。加入嘉宾席前请留意，原文全桌可见。定时长数字人专场和独立私密故事仍在验证，未随本版开放。

**使用提示**　喜欢记录按网络地址统计，共用网络可能看到同一份结果。[实时首句](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/STREAM_COMPATIBILITY.md) 属于本地实验，默认关闭。

## 给开发者

React + Vite 的网页端在 [client](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/client/)，Hono + Socket.IO 的对局与模型服务在 [server](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/server/)，协议与规则见 [shared](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/shared/)。[小程序](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/miniprogram/) 是独立入口，功能覆盖与网页端有差别。

[MIT 许可](https://github.com/ChrisChen667788/office-zoo/blob/main/LICENSE) · [贡献和测试](https://github.com/ChrisChen667788/office-zoo/blob/main/CONTRIBUTING.md) · [报告问题](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [变更记录](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) · [发布规则](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/RELEASE_PROCESS.md) · [媒体素材](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRESS.md) · [历史首页](https://github.com/ChrisChen667788/office-zoo/blob/v6.169.6/README.md)
