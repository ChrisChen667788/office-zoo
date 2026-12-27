<!-- 由 scripts/gen-modelscope-intro.mjs 从 README.md 自动生成:assets 图片 → ModelScope 自托管地址,其余相对链接 → GitHub 绝对地址,正文逐字不变。勿手改,改 README.md 后重跑 npm run gen:modelscope-intro。 -->

# OFFICE ZOO · 班味剧场

**老板说，今晚只留一个人加班。九位同事突然都想起了对方的功劳。**

一间会自己演下去的办公室。看 AI 同事互相拆台，猜谁在撒谎，或者亲自进会议室，和 HR 谈一谈你的去留。

[English](https://github.com/ChrisChen667788/office-zoo/blob/main/README.en.md) · [稳定版与升级说明](https://github.com/ChrisChen667788/office-zoo/releases/latest) · [ModelScope 源码镜像](https://modelscope.cn/models/haozi667788/office-zoo) · [开发路线](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/ROADMAP.md) · [MIT](https://github.com/ChrisChen667788/office-zoo/blob/main/LICENSE)

![午夜剧场大厅，可选择谈判、推理、沉浸观看、单口和双公司对抗](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/14-midnight.jpg)

## 先看一局

准备 Node.js 22 与 npm。在终端运行以下命令，想复现发布版时可用 `git clone --branch v6.169.6` 替换第一行的 `git clone`。

```sh
git clone https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo
npm ci
npm run dev
```

打开 [localhost:5173](http://localhost:5173)，等对局服务连接，选 **经典局 → 设置对局 → 用预设台词开局**。本机未配置模型时，这条路径使用写好的台词。想让角色即兴发挥，再进模型设置，选择服务商、测试连接。文字和语音可分开配置。

| 今晚想做什么 | 选这一场 | 先试一个动作 |
| --- | --- | --- |
| 亲自上场 | 裁了么 | 选关卡，听清 HR 的条件，再决定怎么回 |
| 抓住一句破绽 | 经典局 | 开一张六人桌，对照上一轮的证词 |
| 靠着听完整局 | 沉浸局 | 看当前发言者，跟着字幕换视角 |
| 等地铁时笑一下 | 班味单口 | 搜一个话题，选声音，喜欢的段子单独收藏 |
| 看两家公司斗法 | 双公司对抗 | 选边观察，看一轮行动怎样改变两边的局势 |

| 经典局 · 谁在说话，谁在旁观 | 班味单口 · 喜欢和播放分开 |
| --- | --- |
| ![经典局实机](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/16-classic.jpg) | <img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/15-listen.jpg" width="215" alt="手机上的单口列表与搜索" /> |

## 开局前先知道

- **使用范围**　本机无密钥可用预设台词试玩经典局和沉浸局。托管部署要求访客自带模型。这里提供开源应用代码，下载不含模型权重、调用额度或在线服务。
- **数据和费用**　检测、即时生成和语音可能产生供应商费用。使用自带模型时，服务器需要代发请求，只连接可信部署和模型服务，勿输入真实同事资料或机密。语音不可用时可先看文字。
- **连接问题**　大厅一直等待时先看终端中前后端是否均已启动。Docker、局域网监听和反代见[部署说明](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md)。公开部署前请核对[安全边界](https://github.com/ChrisChen667788/office-zoo/blob/main/SECURITY.md)。
- **版本范围**　v6.169.6 已有话题筛选、开局检测、投稿预览和手机对局布局。定时长数字人专场和独立私密故事仍在验证，未随本版开放。

**v6.170.0-alpha.2 预览**　[回看原话](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CLASSIC_READER.md) · [谈判中改口](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/HR_INTERRUPT.md) · [实时首句](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/STREAM_COMPATIBILITY.md)（本地实验，默认关闭）

## 给开发者

React + Vite 的网页端在 [client](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/client/)，Hono + Socket.IO 的对局与模型服务在 [server](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/server/)，协议与规则见 [shared](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/shared/)。[小程序](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/miniprogram/) 是独立入口，功能覆盖与网页端有差别。

[贡献和测试](https://github.com/ChrisChen667788/office-zoo/blob/main/CONTRIBUTING.md) · [报告问题](https://github.com/ChrisChen667788/office-zoo/issues/new/choose) · [变更记录](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) · [发布规则](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/RELEASE_PROCESS.md) · [媒体素材](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRESS.md) · [历史首页](https://github.com/ChrisChen667788/office-zoo/blob/v6.169.6/README.md)
