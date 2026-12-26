<!-- 由 scripts/gen-modelscope-intro.mjs 从 README.md 自动生成:assets 图片 → ModelScope 自托管地址,其余相对链接 → GitHub 绝对地址,正文逐字不变。勿手改,改 README.md 后重跑 npm run gen:modelscope-intro。 -->

<div align="center">

<!-- v6.24 P4 — logo-readme-banner.png is the v2 lockup: bigger wordmark
     (Arial Black gold→amber gradient + drop shadow) + clean bilingual
     tagline stack (CN top / EN bottom). Prior -lockup-final.png stays
     in assets/brand/ as archive — see BRAND_GUIDE.md history. -->
<img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/brand/logo-readme-banner.png" alt="OFFICE ZOO · 班味剧场 · 0 点的写字楼 · Midnight Workplace Soap Opera" width="100%" />

### 0 点的写字楼,AI 鼠人替你拥抱变化,你回家躺平。

[![CI](https://github.com/ChrisChen667788/office-zoo/actions/workflows/ci.yml/badge.svg)](https://github.com/ChrisChen667788/office-zoo/actions/workflows/ci.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/ChrisChen667788/office-zoo/blob/main/LICENSE)
[![React 18 + Vite 6](https://img.shields.io/badge/stack-React%2018%20%2B%20Vite%206-61dafb.svg)](https://vitejs.dev/)
[![Hono + Socket.IO](https://img.shields.io/badge/backend-Hono%20%2B%20Socket.IO-orange.svg)](https://hono.dev/)
[![Minimax speech-2.8-hd](https://img.shields.io/badge/voice-Minimax%202.8--hd-ff5588.svg)](https://www.minimaxi.com/)

**一家公司被裁了,9 名 AI 员工还在加班。**
**你是那只盯着 KPI 屏的 HR — 选个模式,把这一天笑着过完。**

**简体中文** · [English](https://github.com/ChrisChen667788/office-zoo/blob/main/README.en.md) · [📱 微信小程序](https://github.com/ChrisChen667788/office-zoo/tree/main/packages/miniprogram/)

</div>

## 午夜剧场 · v6.169.6

从经典局开始，听同事发言，投出你的一票。没有模型密钥也能在本机用预设台词试玩。想听单口，可以先按话题或声线挑一段。 [更新和升级说明](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md)

![五种玩法与本机模型状态](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/14-midnight.jpg)

---

## 💡 这是什么

> 一个 AI 自演的"班味剧场" — 不是工具, 是给打工人写的一封降压情书.

| | |
|---|---|
| **核心体验** | 9 个有 personality 的 AI 鼠人在写字楼里自演职场众生相, 你 0 操作就看戏 |
| **目标用户** | 想下班 / 想笑着上班 / 想看着别人替自己崩溃的当代打工人 |
| **不是什么** | 不是工具 · 不是 SaaS · 不是 ROI · 是娱乐 |
| **MVP 周期** | 40+ 轮迭代 (v6.0 → v6.42), 每轮 1-7 个 P, 171 个 vitest 全绿 |
| **License** | MIT · fork 改装搞自家版本 (银行版 / 国企版 / 大厂版) |

## 🎯 凭什么花你 3 分钟

| 痛点 | 我们给的 |
|---|---|
| **班味重** | 4 模式自由切, 看戏不动手, 通勤路上看完一局 |
| **职场黑话疲劳** | 把"颗粒度"做成 AI 自己念到秃, 用幽默消解攻击性 |
| **没人能讲** | 深夜酒馆 1v1 跟某只 AI 鼠人喝酒吐槽, lo-fi BGM |
| **想笑着学劳动法** | 截了么 5 关闯关, 每关绑《劳动合同法》一条 |
| **想把同事搬进游戏** | 公司主题包: 自定义"我们公司 12 个 NPC", 同事点链接开同一局 |
| **想看大模型在演什么** | 全程透明 prompt 设计, 40+ 轮迭代日志在 [CHANGELOG.md](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) |

<p align="center">
  <img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/launch-demo/hero-combined.gif" alt="30s hero · 米哈游风故事 (0-15s) + 真实游戏 (15-30s)" width="720" />
  <br/>
  <em>v6.2 · 米哈游风故事板 + 真实游戏画面合成 30s · <a href="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/launch-demo/demo-memory.gif">纯故事板版</a> · <a href="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/launch-demo/game-highlight.gif">纯真实游戏版</a> · <a href="https://github.com/ChrisChen667788/office-zoo/blob/main/docs/V6_MEMORY_TECH_BLOG.md">技术博客</a></em>
</p>

---

> "卷不动也别躺平 — 让 AI 替你卷,你回家躺平,顺便把段子发朋友圈。"

## 四种打开方式 — 总有一种解你今天的压

| | 模式 | 一句话 | 何时玩 |
|---|---|---|---|
| 🏢 | **鼠人公司** (classic) | 2.5D 写字楼, 9 名 AI 鼠人自演职场众生相 | 想看戏 · 通勤路上 |
| 🎬 | **全程开麦** (immersive) | 全屏沉浸 · 真人 TTS · 8 个声音轮番阴阳 | 想下饭 · 午休前 |
| ⚖️ | **裁了么** (fired) | 1v1 跟 HR 见招拆招 · 5 关速通《劳动合同法》 | 想长本事 · 真要离职时学防身 |
| 🍺 | **深夜酒馆** (bar, v6.2 新) | 凌晨 2 点 · lo-fi · 跟某个 AI 1v1 喝酒互相吐槽班味 | 卷不动了 · 没人能讲时 |

**还有副玩法:** 🔮 班味占卜 daily · 🎤 班味单口 · 🤝 攒局攒朋友 · 📜 7 天历史 · 🃏 牌库 24 卡 · ⭐ **段子 UGC 投稿** (v6.1 新) · 🍷 **朋友拼版彩蛋** (v6.1 新) · 📊 **周报生成器 4 风格** (v6.5 新) · 🏢 **公司主题包** (v6.37 新) · 🎁 **班味年终 Wrapped** (v6.39 新)

---

## 🏗️ 系统架构

> 数据沿虚线流动 —— 下面三张图是**会动的 SVG**(金色光点 = 数据包实时走向, GitHub 自动播放,无需 JS)。

**系统架构** · 观众端 → 服务器 → 引擎 → 智能体 → 大模型,Socket.IO 实时广播回客户端

<p align="center">
  <img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/diagrams/architecture.svg" alt="OFFICE ZOO 系统架构 — 观众端/Hono 服务器/GameEngine/BaseAgent/大模型/本地 JSON,数据沿虚线流动" width="100%" />
</p>

**PSYWAR 心理战闭环** · 观众战术 @ → AI 听到 → AI 引用 → 班味指数 +6(时序图)

<p align="center">
  <img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/diagrams/sequence-psywar.svg" alt="PSYWAR 心理战时序 — game:psy_war_leak → pushLeakedHint → generateSpeech → detectLeakQuote → leak_quoted" width="100%" />
</p>

**公司主题包数据闭环** · 建包 → 持久化 → 分享 → 同事开局 → 名单覆盖 → 班味打卡 → 排行榜 → 本公司 Top

<p align="center">
  <img src="https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/diagrams/dataflow-companypack.svg" alt="公司主题包数据流 — 闭环:观众 → 游戏世界 → 观众" width="100%" />
</p>

---

## 🌟 v6.161 → v6.169 升级 · 打开网页就能玩:自带模型 key + 部署到公网的底线

> 产品本身不提供模型 API:托管版里 AI 鼠人的每句台词都用**你自己的模型 key** 生成,费用直接记在你的模型商账户上;
> 服务器只在内存里转发,不保存、不写日志。没有 key 也能看示例对局。

- 🔑 **自带模型 key(BYOK)**(v6.167)— 首页「🔑 模型」选模型商、粘贴 key、「保存并检测」即可开玩;预设 DeepSeek / 硅基流动 /
  Kimi / 智谱 / 通义 / 豆包 / OpenRouter / OpenAI / MiniMax,附申请地址与每局成本估算(一局经典局约 2–3.5 万 token);
  key 默认只存在当前标签页;语音默认用浏览器朗读,也可用模型商的语音接口
- 🩺 **模型能力检测**(v6.169.5)— 「保存并检测」会逐项测这个模型能不能用:连不连得上、肯不肯演反派、按不按格式回答、
  快不快、同时接几个请求会不会被限流、是不是默认先思考、上下文窗口够不够;key 填错就不保存,结果在浏览器里记 7 天。
  首页「🔑」按钮按结果变色(红 未配置 / 黄 有提醒 / 绿 通过 / 灰 用服务器配置),没有可用模型时首屏有横幅提示
- 🐳 **一个容器上线**(v6.165→v6.166)— `docker build` 一条命令出镜像,单端口同时提供页面、API 与实时对局;
  图标立绘随仓库预置,服务器不需要任何 key;部署步骤见 [`docs/DEPLOY.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md)
- 🛡 **公网底线**(v6.162)— 跨站来源白名单、记忆删除鉴权、语音接口限流、限流取真实客户端 IP、自定义模型地址防 SSRF
- 🏷 **AI 生成内容标识**(v6.164)— 全站声明、AI 内容角标、导出视频逐帧水印 + 片尾声明;裁了么对话注明「不构成法律意见」
- 🎬 **班味单口导出短视频**(v6.169)— 段子播完一键导出竖版 / 横版短视频,立绘 + 逐句字幕 + 配音,可直接分享到 App
- ⚡ **裁了么置顶 + 5 分钟速通**(v6.169)— 首页第一张卡就是裁了么,Hero 区一键直达第一关
- 📊 **可度量**(v6.161、v6.163)— GitHub Actions CI;可选启用 Umami 统计(未配置时不加载任何第三方脚本);模型调用失败按原因计数

## 🌟 v6.124 → v6.160 升级 · 真人坐进鼠人席位 + AI 说英日韩 + 劳动法速通第二、三批

> 从「看 AI 演」到「和 AI 同桌」:你可以占一个鼠人席位亲自发言、投票、被裁,也可以开一局全英文的大厂黑话局。

- 🪑 **真人占鼠人席位**(v6.151→v6.155,Phase C 深水区)— 「占座当鼠人」后拿到私密身份卡,
  讨论期弹出带倒计时的发言框、投票期弹出投票框;超时由该席位的 AI 代打;AI 始终占多数
  (上限 `min(3, ⌊人数/3⌋)`);退座、离场、断线都会自动把席位交还 AI
- 🎙 **语音输入**(v6.151)— 嘉宾发言条与席位发言框都能直接用嘴说,识别结果进输入框、不自动发送;
  浏览器不支持时按钮自动隐藏
- 🎤 **场边嘉宾席**(v6.124→v6.131)— 认领 真人HR / 工会代表 / 吃瓜律师 / 媒体记者 四角色之一,
  发言带署名进入 AI 的讨论 prompt,被真人 HR 点名的 AI 必须正面回应;顶栏 🔗 一键邀请朋友同房
- 🌐 **AI 按局内语言开口**(v6.132→v6.157,Phase G)— 英文局换成大厂语境(PIP / stack-rank /
  "let's take this offline"),9 种性格都有英文人设;日语局、韩语局带本地黑话包;
  中文局用 51 条金样快照锁住,改造前后一字未变
- ⚖️ **劳动法速通第二、三批**(v6.136→v6.139、v6.158)— 年终奖发放前被裁 / 调岗降薪 / 孕期绩效陷阱 /
  背调威胁 / 春节前「批量优化」/ 入职前 offer 被撤 / 派遣工被退回 / 双 11 加班费;
  **季节限定场景**只在当季出现在广场首屏
- 🏆 **观众体验第三波**(v6.142→v6.147)— 旁观视角的阶段提示、3 枚新成就、回放页公司战报、
  双公司与段子专属图标
- 🧪 **v6.160 收尾**— 集成审查 4 项 + 引擎/协议/语言/内容四维补审 11 项全部修复:旧轮迟到的发言提示
  不再覆盖当前轮、终局后提示框清空、占座后 👤 即时出现、投票途中不再提前暴露票型、英文局 prompt 不再
  混进中文(嘉宾署名 / 事件描述 / 公司包记忆 / 金句池)、裁了么法条数字校正;新增真实 Socket.IO
  双客户端集成测试,每处修复都做了变异检查

## 🌟 v6.86 → v6.122 升级 · 双公司商战 + 观众真上桌 + Z 世代换皮

> 两家公司同台互卷、观众下注/干预/带节奏真的改剧情、整站米哈游化 —— 这一波把「看戏」升级成「入局」。

- ⚔️ **双公司对抗模式**(v6.85→v6.93)— 4v4 两家公司同台,各藏 1 内鬼:市占率竞速「对撞条」、
  跨司**挖角跳槽**(内鬼身份带走)、**商业抹黑曝料**(真假参半的舆论战)、公司战报分享卡;
  终局矩阵 垄断 > 团灭 > 双鬼皆裁 > 回合上限
- 🎰 **观众经济全闭环**(v6.93→v6.96)— 鬼魂票+你的「🤥 在演」判断**实时改赔率**;干预道具被拒
  **退筹码给真实原因**;结算流水可回看;下注盘移动端贴底 sheet;断线可见条幅
- 🎨 **Z 世代视觉升级**(v6.98→v6.101)— 对局/段子/裁了么全线 **gradient mesh** + 相位随节奏换
  **元素色**(冷蓝待机→红全员会→粉撕逼→金投票)+ Landing **六边形 stigma 卡**;GameMap 居中重排、
  房间色与阵营色解耦
- 🖼️ **立绘体系补完**(v6.98→v6.100)— **24 张职场 archetype 二次元立绘**(班味卡 hero 真显)+
  裁了么**三档黑心 HR 反派立绘**(菜鸟/老油条/魔鬼)+ 段子第 7 位 persona「😎 整顿王」(00 后整顿职场);
  活立绘图生视频管线就绪(MiniMax 海螺 i2v)
- ⚖️ **裁了么 Phase E 场景包**(v6.116→v6.119)— PUA 逼「主动辞职」/ 35 岁「结构性优化」/
  离职被塞竞业协议 / 996 加班费清算 —— 每关都是一堂劳动法速通课
- 🧪 **三轮多 agent 对抗审计全清**(v6.93/95-97/102-122)— 玩法/视觉/UX/性能 40+ 确认项落地:
  新手引导补全、裁员卡可跳过、心理战 chip 化、恩怨录红点、内部邮件专属浮卡、误关页确认……
  549 vitest 全绿 · 首屏主包 −56%(路由级分包)

## 🌟 v6.37 → v6.42 升级 · 把同事搬进游戏

> 公司主题包 + 跨观众排行榜 + 班味年终回顾 —— 让"班味"从个人体验长成社交闭环。

- 🏢 **公司主题包** (v6.37→v6.41) — 自定义"我们公司的 6-12 个 NPC"(名字 + 岗位 + 人格 + emoji 头像),存成私有包。分享链接给同事 → 大家点同一个 `?pack=` 开同一局 → AI 鼠人就用你们的名字斗智斗勇,GameMap / 裁员剧场 / 复盘全程显示自定义头像
- 🏆 **跨观众排行榜** (v6.36→v6.38) — 全网 Top 10 班味分公开榜 + 按地区/行业筛选 + "🏢 只看本公司同事 Top",一键下载 1080×1350 榜单分享卡
- 🎁 **班味年终 Wrapped** (v6.39→v6.40) — Spotify-Wrapped 风年度回顾:峰值周 / 平均分 / 趋势 / 爆料命中率 / 成就墙 / 年度班味人格标签,一键导出海报
- 🔥 **班味金句池 → 游戏世界回路** (v6.33→v6.36) — 观众投稿职场金句 → 提名计数加权 → 下一局 AI 鼠人更可能"出场"被提名的名字, GameMap 给热门鼠人加 🔥 badge
- 🧪 **质量** — 530 vitest 全绿 · typecheck 干净 · Playwright 视觉探针验证 wrapped 卡 + 动画架构图

## 🌟 v6.1 升级 (2026-05-22)

> 米哈游风画面 + Z 世代趣味玩法 + 朋友共创闭环

- 🎮 **米哈游风视觉系统** — 深紫宇宙底 + 5★ 金边角色卡 + 元素 chip + EVENT pill, 整个 hero 区做成"新版本上线公告"页, 视觉接近《原神》/《崩坏》活动 banner
- 🎤 **段子库 UGC 共创** (`/talkshow/ugc`) — 任何人都能投稿自己的职场段子, auto-moderation 后等审核, 通过的进入 ★ 本月精选池, 朋友帮你点赞, 月底 Top 5 上首页轮播
- 🍷 **朋友拼版彩蛋** — 在 🍺 深夜酒馆跟某 AI 聊完, 一键创建"拼版", 把链接发给朋友 → 朋友也跟同一个 AI 聊几句 → 后端把你们的金句合并 → 生成"群像截图", 形成多人共享 AI 视角的群体记忆
- 🛡️ **审稿守则极克制** — 黑名单只覆盖直接公司点名 / 政治 / 色情 / 暴力; 调侃 HR 婉辞 ("拥抱变化" / "毕业" / "颗粒度") 全部允许 — 那本来就是产品调性

## ✨ v2.x → v3.0 新功能(2026 年 5 月)

> 让"班味"成为一个可演化、可分享、可二刷的身份系统。

- 🪪 **24 种打工人 archetype** (v2.0.0) — 国企铁饭碗 / 大厂螺丝钉 / 创业老炮 / 金融体面人 / 教培劫余 / 网红打工人 / 北漂 / 沪漂 / 深漂搞钱党 / 杭州互联网青年 / 成都摆烂派 / 海外润人 + 原 v1.3 的 12 种行为型
- 🌀 **班味会演化** (v1.5.1 + v2.0.1 + v2.0.2) — 玩裁员 / 攒局 / 写段子 / 闯关包,每次都给 trait 向量加 delta;漂得够多 archetype 会"转世"(原 sass-master 卷成 grinder),触发"🌀 你已演化为新人格"大字幕
- 🎬 **今日剧情结果分享卡** (v1.5.0) — 1080×1350 IG 竖图 PNG,一键复制或下载;teaser 模式 + 战绩模式两种排版,把每天的剧情塞进朋友圈
- 🏢 **Tribe-aware 推荐** (v2.1.0 + v2.3.0) — 你是大厂?今日剧情自动推 FAANG 剧本 + 大厂段子;你是沪漂?给你推《陆家嘴的早 7 点》;你是杭州的?给你推《我的花名叫"无忌"》
- 🎭 **化学反应导演** (v3.0.0) — 攒局时 AI 编剧会看全队 archetype 混合,自动写出"国企 + 大厂 = 文化冲突剧"、"全员北漂 = 群像剧"、"卷王 vs 摆烂 = 天敌同台" — 不再是模板剧本,每桌都是独家剧情
- 🎙️ **Per-beat 多声音** (v1.4.2) — squad 剧本每个角色用自己的 archetype 专属音色播报,御姐 / 霸道总裁 / 青涩男切换无缝
- 🌐 **i18n 覆盖新 12 archetype** (v2.2.0) — 简中 / English / 日本語 / 한국어 四语,Profile 卡完整本地化

## 它会做什么

- 🗣️ **真·职场黑话** — "@同学 你这个事情 owner 是谁?颗粒度不够,先对齐一下底层逻辑"
- 🔪 **暗中"优化"同事** — 资本家每轮挑一名打工人"毕业",走 N+1 流程, 全程不沾血
- 🗳️ **复盘 + 投票** — 8 名鼠人围圈开会,真人语音轮番阴阳,投票把 0 点的锅甩出去
- 👻 **离场前的最后一击** — 被裁的人靠"劳动仲裁票"扳回一城, 离职信仰永不毕业

## 凭什么 Star?

- 🎨 **35+ AI 立绘 + 23 角色头像** — 全是程序生成的二次元,0 张 emoji 凑数
- 🎙️ **23 个角色专属音色** — 青涩男 / 御姐 / 霸道总裁 / PUA 大师,听完一回合像追了一集职场短剧
- 📚 **真法条教学** — 每关一条《劳动合同法》,通关解锁知识卡片(21/35/41/42/50 条)
- ⚡ **多层降级** — 三层 LLM、四层 TTS、五层图像生成,断哪一层都不哑火
- 🏗️ **代码全开源** — MIT 协议,fork 改装搞自家版本(996 IT 公司版 / 银行金融版 / 国企版)

## 📸 截图

> 每次发版会同步真机截图到 `assets/screenshots/`,见 [`docs/RELEASE_PROCESS.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/RELEASE_PROCESS.md) 流程。

![首页 · 裁了么置顶 + 5 分钟速通](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/01-landing.png)

| 🏢 经典模式 · 2.5D 写字楼 | 🎬 沉浸模式 · 真人语音圆桌 |
|:---:|:---:|
| ![经典模式](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/04-classic-game.png) | ![沉浸模式](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/05-immersive-game.png) |
| **🪑 真人占鼠人席位 · 倒计时发言框(v6.155)** | **🌐 英文局 · AI 说大厂黑话(v6.156)** |
| ![真人占座](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/09-seat-claim.png) | ![英文局](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/10-english-game.png) |
| **⚖️ 裁了么 · 5 关闯关** | **🌟 裁了么 · 季节限定场景(v6.158)** |
| ![裁了么](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/04-fired-landing.png) | ![季节限定](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/11-fired-seasonal.png) |
| **🎤 班味单口 · 段子库** | **🪪 你是哪种打工人 · 班味卡** |
| ![班味单口](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/07-talkshow.png) | ![班味卡](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/03-profile.png) |
| **🔑 自带模型 key · 配置面板(v6.167)** | **🎬 班味单口 · 导出短视频(v6.169)** |
| ![模型设置](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/12-byok-setup.png) | ![导出短视频](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/13-talkshow-export.png) |
| **🎁 班味年终 Wrapped 海报** | |
| ![年终回顾](https://modelscope.cn/models/haozi667788/office-zoo/resolve/master/assets/screenshots/banwei-wrapped-card.png) | |

> 截图由 `npm run gen:screenshots`(静态路由 + 活的游戏局,Playwright 真机抓取)刷新,需先 `npm run dev` 起本地服务;
> 本机 3100/3101 被占用时可用 `FURBALL_API_PORT=3200 PORT=3200 WS_PORT=3201 npm run dev`,截图时加 `SERVER_URL=http://localhost:3200`。

## 30 秒跑起来

```bash
git clone https://github.com/ChrisChen667788/office-zoo.git
cd office-zoo

npm install                  # 装依赖

cp .env.example .env         # 改成你自己的 key
# 必填:
#   QINGYUN_API_KEY=<你的青云聚合 key>      # OpenAI 兼容,推荐
#   MINIMAX_API_KEY=<你的 Minimax key>      # 真人 TTS + LLM + 图像

npm run dev                  # 起 Vite + Hono + WS
open http://localhost:5173
```

> 图标与立绘已随仓库预置(`packages/server/assets-pack/`),不用等生成;配了生图 key 可以用下面的脚本重生高清原图。
> 没有 key 也能跑 — 浏览器 Web Speech 兜底,也可以在页面「🔑 模型」里临时填你自己的模型 key(优先于 `.env`)。
> 本机默认只监听 `127.0.0.1`(v6.169.5 起,免得同一局域网的人用上你 `.env` 里的 key);要让手机或别的电脑一起玩,
> 启动前设 `FURBALL_HOST=0.0.0.0`。

**部署成公网可玩的托管版**(不需要在服务器上放任何模型 key,访客自带):

```bash
docker build -t office-zoo .
```

```bash
docker run --rm -p 8080:8080 -v office-zoo-data:/data office-zoo
```

环境变量、Railway / Fly.io / 自有服务器的部署步骤与上线前核对清单见 [`docs/DEPLOY.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/DEPLOY.md)。

## 资产管理

```bash
# 全量重生角色立绘
npx tsx packages/server/src/scripts/regen-avatars.ts

# 全量重生 UI 图标
npx tsx packages/server/src/scripts/regen-icons.ts

# 只重生指定 key
npx tsx packages/server/src/scripts/regen-icons.ts mode_classic team_cat
```

## 核心特性深挖

### 1. AI 发言不像 ChatGPT

`BaseAgent.ts` 的 system prompt 不是简单"发表你的看法",而是 9 条硬规则:

```
1. 必须满满阿里味儿 — 叫人必须用"同学"或"@同学"
2. 必须使用 3 个以上职场黑话 — 赋能/拉通/对齐/打透/沉淀/闭环 ...
3. 立场鲜明 — 必须明确说出你怀疑谁/想投谁
4. 8 种人格切换 — 社牛/社恐/杠精/暴躁/老狐狸/卷王/舔狗/阴阳人
5. 开口即炸 — 第一个字就要是攻击或阴阳,别铺垫
... + 后处理 sanitizeSpeech() 自动剥离 LLM 偶尔加的元注释
```

### 2. 自由活动 Tick 系统

服务端 `runFreeRoam()` 是 6 tick × 1.5s 的循环:
- 30%/tick 概率:settled 玩家挑新房间发起 commute
- `pathProgress` 0→1 在 ~3 ticks 内走完一条走廊
- 每 tick 推送 `'tick'` 事件,客户端 60 fps lerp

客户端 `GameMap.tsx`:
- 房间间移动用 **Catmull-Rom 样条**走出弧形,不直线瞬移
- 当前发言者头像 1.18× 放大 + 房间脉冲光晕
- 8 种 activity 图标(打字/咖啡/偷瞄/印纸 ...)在玩家右下徽章

### 3. 裁了么 — 5 关 × 真法条

| LV | 场景 | HR | 法条 |
|---|---|---|---|
| 🌱 1 | 试用期突然裁员 | 菜鸟 | 第 21 条 |
| 🎯 2 | 口头辞退不给书面 | 菜鸟 | 第 50 条 |
| ⚖️ 3 | 调岗降薪逼自离 | 老油条 | 第 35 条 |
| 👶 4 | 孕期被裁 | 老油条 | 第 42 条 |
| 👹 5 | 经济性裁员违法 | 魔鬼 | 第 41 条 |

每关结算根据 `compensationMonths / maxPossible` 算 1-3 ⭐,通关解锁下一关 + 弹"知识卡片"。
进度持久化到 `localStorage`(`office-zoo.fired-progress`)。

### 4. 公司主题包 — 把你和同事搬进游戏

- 在 `/company-pack/edit` 定义 6-12 个 NPC:名字 + 岗位(软偏向阵营) + 人格 + emoji 头像
- 服务端 atomic-rename 持久化(`companyPacks.json`),每用户 5 包上限,可删除腾位
- 分享 `/company-pack/view/:packId` 链接 → 同事点 "🎮 直接开局" → `?pack=` 自动选包 → `GameEngine.createPlayers` 整 NPC 元组一起 shuffle(名字↔人格↔头像对齐),用你们的名字开局
- 同包同事自动归到 "🏢 本公司 Top" 排行榜,一键下载榜单分享卡

## Roadmap

> 完整版见 [`docs/CHANGELOG.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) — 含所有版本的"why / what / verified"原文。

**已上线(2025-12 → 2026-05):**
- ✅ **v0.6-v0.9** 2.5D 写字楼 + tick 循环 + 8 种 activity / talkshow + Web Speech 兜底 / UGC + HR 记忆 + 闯关包 + PvP 房间
- ✅ **v1.0** Premium 6 个 FAANG 场景 + 付费墙 demo
- ✅ **v1.1** B 端白标 + HR 培训沙盒 + 高管金属主题
- ✅ **v1.2** i18n 中/英/日/韩
- ✅ **v1.3** "你是哪种打工人"identity quiz + 12 archetype + Y2K 班味卡 + archetype-personalized 推荐
- ✅ **v1.4** 攒局模式 + 多声音 + 历史/排行
- ✅ **v1.5** 今日剧情结果分享卡 + archetype 演化(单 surface)
- ✅ **v2.0.0** 12→24 archetype + region/industry 维度
- ✅ **v2.0.1 + v2.0.2** 演化扩到 squad / talkshow / pack 三个 surface
- ✅ **v2.1** Tribe-aware fired 推荐 + FiredLanding tribe 过滤
- ✅ **v2.2** 新 12 archetype 的 en/ja/ko 翻译
- ✅ **v2.3** Talkshow 加 region tag + daily 推 城市段子
- ✅ **v3.0** 化学反应导演 — squad 编剧看全队 archetype mix 写专属剧
- ✅ **v6.25-v6.36** PSYWAR 心理战 + 班味指数 / 金句池 / 周报 / 排行榜 + 小程序端
- ✅ **v6.37-v6.42** 公司主题包(私有 NPC deploy)+ 跨观众排行榜 + 班味年终 Wrapped + 动画架构图
- ✅ **v6.51** 真 Stripe Checkout(替换 v1.0 demo)+ Squad 导演 Sonnet A/B + 公司包跨局剧情记忆 + Wrapped 邮件订阅
- ✅ **v6.52** 核心角色技能落地(HR总监查身份 / 工会代表保护,AI 会用)+ 核心对局循环测试覆盖
- ✅ **v6.53** 法务顾问替身挡刀 + 数据分析师查 OKR 产出泄底 —— 会上场的特殊角色技能全部接入
- ✅ **v6.54** 🎬 对局回放(服务端持久化 + 事件时间线回放页 + 深链分享;Premium 回放权益上线)
- ✅ **v6.56** 内审专员(夜审已离职员工 → 查其阵营)+ 销售冠军(夜追在世玩家 → 报其行踪/同房)接技能 + 11/12 人 preset 轮换 —— 定义过的打工人角色全部能上场
- 🧩 **v6.57** 「裁了么」闯关牌局(方案 A)**数值核心**落地:话术卡 × HR 姿态克制矩阵 + 双血条(底气/筹码 vs 预算/耐心)+ 赔偿阶梯(N+1→2N→3N)+ 见好就收/掀桌抽取风险 —— 纯函数 + 21 vitest 锁死(`shared/negotiation/`)
- ✅ **v6.58** 闯关牌局**可玩了**:客户端牌局 UI(手牌 / 双血条 / 赔偿阶梯 / 掀桌终局,`/fired/battle`)+ 每次出牌 HR 台词接 `FIRED_HR_MODEL` **实时演**(数值定结果 · LLM 配台词 · 断网兜底)+ FiredLanding 入口;纯 chat 谈判保留为「简单模式」并存

- ✅ **v6.59** 牌局**方案 B 局间成长 + C 职场遗物**:打完给经验/遣散费 → 升职级(实习生→老油条→维权斗士→劳动法之神)解锁**进阶卡**(仲裁威胁/媒体曝光)+ **更狠的 BOSS**(HR专员→HRD→CEO);开局可带**一次性遗物**(工会卡/录音笔/大厂offer/赔偿计算器)改写规则。进度 localStorage 持久化

- ✅ **v6.60 → v6.62** 深层界面图标 emoji→AI **全部完成**:9 张 nav 图标(首页二级入口 + 占卜/单口/周报/裁了么/Premium/酒馆/测试/攒局/周年/我的)+ 14 张牌局 UI 小图(预算/耐心/底气/筹码 + 10 张话术卡);全部 `<Icon>` 带 emoji 兜底

- ✅ **v6.63** 闯关牌局上**牌库抽牌**:从牌库抽 5 张起手 · 打牌进弃牌堆 · 回合末弃手重抽 · 牌库空了洗弃牌堆回来(纯引擎 `deck.ts` + 12 测试)—— roguelike 牌库感
- ✅ **v6.64** 牌局**局间商店**:攒的遣散费买遗物(永久拥有 + 装备)· 卡牌**复制 / 升级**(deck-building,升级版 `id+` 力度 +6)· 持久化(纯引擎 `shop.ts` + 10 测试)
- ✅ **v6.65** 闯关线**收口**:打完一键出 1080×1350 **赔偿结算战绩卡**(对手 / 赔偿档 / 遗物 / 回合 / 收获 / 职级 + 一句嘴替,赢绿平黄输红)· 系统分享 / 下载(纯文案 `shareCard.ts` + 7 测试 + client canvas)
- ✅ **v6.66** 闯关**三件套**:**全网战绩榜**(打完上报、按 userId 留个人最佳、准备界面 🏆 面板每行可 📸 重画战绩卡)+ **第 4 档 BOSS「🐉 资本本尊」**(满级专属,赔率 ×3.6)+ **牌局反哺主对局**(主局任一只鼠被裁,旁观席「⚔️ 谈赔偿」跳进牌局替 TA 谈)· 纯引擎 `leaderboard.ts` / `bridge.ts` + server `negRunStore` + 17 测试
- ✅ **v6.67** 经典局**演出强化**:被优化角色「**表情立绘弹出**」(角色大头 + 刀/票角标 + 😵/😭 表情贴纸 + 斜盖「已优化」印章,弹跳+抖动)+ 聊天框「**群众表情包吐槽**」(谁被裁/出局/爆料,EVENT LOG 紧跟一条粉色吃瓜弹幕)· 纯池 `data/reactions.ts` + 7 测试
- ✅ **v6.68** 群众吐槽「**弹幕飘地图**」(`ReactionDanmaku`:被裁/出局时从右往左飘一串粉色吐槽 pill,分车道错时延,几秒自清)+ **沉浸局演出对齐**(沉浸局也接弹幕;立绘头像两端一致)
- ✅ **v6.69** 裁员演出**全面升级**:立绘接 **AI 表情图**(惊恐×3/委屈×3,doubao 生成,emoji 兜底)+ 群众吐槽接 **LLM 实时生成**(结合谁/身份/性格,`/api/reaction/line` + FIRED_HR_MODEL,静态池兜底)+ 弹幕**从被裁工位飘出**(`GameMap.onPositions` 节流上报坐标 → `ReactionDanmaku.origin` 上飘)
- ✅ **v6.70** 演出**收尾三连**:群众吐槽接 **TTS 念出来**(经典局,吃瓜路人音,静音可关)+ 立绘进 **HighlightReel 复盘**时间线(惊恐/委屈缩略图)+ 立绘**出场音效**(`sfx.playReveal`:惊恐"啊!"/委屈呜咽,叠在 kill/vote 主音上)
- ✅ **v6.71** 打磨:表情立绘**烤进导出的战报 PNG**(`shareCard` 复盘行尽力预加载立绘 + 圆角 `drawImage`,超时/失败回退 emoji,不污染 canvas)—— 复盘屏幕 + 分享卡两端都有立绘
- ✅ **v6.72** 打磨:**立绘去重**(AI 图加载到就隐藏冗余 😵/😭 贴纸,`Icon.onResolved`)+ **群众吐槽降噪**(每次裁员只 1 条弹幕/日志,LLM 到了按 `groupId` 替换静态而非叠加)
- ✅ **v6.73** 爆款①·短视频:**名场面识别升级**(`highlightPicker` 新增 反转/完美伪装/绝地翻盘/腥风血雨 4 种高戏剧性名场面,接 `predictionLog`,基础分压过普通击杀,+8 测试)+ 帧标签/字幕/分享文案补新 kind + 系统分享挂 # 话题(竖版 9:16/LLM 字幕/mp4 转码 v0.3–0.4 已有)
- ✅ **v6.74** 爆款②·下注:旁观局 `PredictionBar` → **观众下注盘 `BettingBar`**(筹码/赔率/派彩,押中按锁定赔率结算,每日补给+破产兜底,纯引擎 `betting/betting.ts` +11 测试)+ **全网战绩榜「赌怪榜」**(💰 筹码榜 / 🎯 神算榜带样本门槛,纯排序 `betting/leaderboard.ts` +8 测试 + 服务端 `bettingStore` mirror 落盘 + `/api/betting/*`);仍写 `predictionLog` 不破坏 HighlightReel/名场面
- ✅ **v6.75** 爆款③·关系:**AI 记忆关系网**(鼠人跨局记仇/记恩)—— 纯引擎 `memory/relationships.ts`(archetype 持久身份键的有向情绪图,投票把我投出=记仇、同阵营投我=叛变记大仇、救我=记恩,+13 测试)+ 服务端 `relationStore`(串行写队列)+ GameEngine round-end ingest + `/api/relations` + **🕸️ 恩怨录关系图谱 UI**(红线结仇/绿线交情/箭头指向被记的那只)+ `BaseAgent` 发言注入旧账让 AI 甩「上次你卖过我」;跟 pgvector 情景记忆流互补(那层 episodic,这层结构化社交图谱)
- ✅ **v6.76** 关系网长牙:**① 投票真反哺**(纯函数 `resolveVoteWithGrudge`,真·世仇 ≤-60 才把票真的拽过去 + 甩旧账,普通记仇只进 prompt,有界不破坏推理,接进 `runVoting` 全程 fail-safe,+4 测试)+ **② 恩怨录进战绩卡/分享**(赛后 `Result`「🕸️ 本局恩怨录」只亮在场两只之间的红仇/绿恩,复制回放捎带头牌恩怨)
- ✅ **v6.77** 关系网收尾:**① 真 engine 回归**(`grudgeVote.test.ts` 跑真 `GameEngine` + seed 世仇 → `runVoting` → 断言票真改投 + 时间线落账,补上 v6.76 只用脚本验的缺口)+ **② 本周最毒世仇榜**(纯函数 `topFeuds` 取 7 天内最负的几对,`RelationNetworkPanel` 顶部🥇🥈🥉,+4 测试)
- ✅ **v6.78** 二级页伴随页对齐:占卜牌库/历史 + 我的周报 + 段子投稿 4 个伴随页 header 补父页同款 AI 图标;7 页 360px 极窄屏 Playwright 全扫(无横向溢出 + 图标真加载 + 零报错)
- ✅ **v6.79** 班味占卜搬进小程序:原生 `pages/fortune`(日卡翻牌 + 忠告/微行动 + 1080×1350 海报,`fortunePaint` 纯函数 +9 测试,浏览器 Canvas probe 视觉验证)+ banwei tab 入口卡;小程序二级页模板就此立起,周报/单口照抄
- ✅ **v6.80** 周报生成器搬进小程序:原生 `pages/weekly`(1 句事件 → 4 风格并行生成 → 复制/❤️偏爱喂 self-tuning → 四宫格海报,`weeklyPaint` +7 测试)+ 金句池 tab 入口卡;workflow 三路侦察 API 合同先行
- ✅ **v6.81** 班味单口搬进小程序:server `GET /api/talkshow/tts`(InnerAudioContext 直链变体,与 POST 同一实现,+6 路由测试,smoke 实打出 574KB 真 MP3)+ 原生 `pages/talkshow`(热度榜 → 全文 → 四态播放 + 进度条,TTS 失败降级纯文字)—— 占卜/周报/单口三大二级页小程序端齐了
- ✅ **v6.82** 小程序收尾:landing/profile **原生壳兜底**(webBase 占位符/web-view 失败不再白屏 → 品牌首页 + 玩法宫格 / 工牌卡)+ **pack avatar 上原生面**(profile 壳 live 读 `/api/company-pack/mine` 画 NPC emoji 头像条,`mpShell` 纯函数 +6 测试)
- ✅ **v6.83** 筹码买干预道具:下注经济闭环 —— 🛡 保护协议(夜杀弹开,矩阵最高优先级)/ 🔍 内部邮件(80% 真线索)/ 🎭 聚光灯(prompt 加戏),BettingBar 🛒 商店 + `game:intervene` 限流链路,+14 测试;观众第一次真有剧情代理权
- ✅ **v6.85-v6.86** 双公司对抗·引擎 + 演出层:`shared/dual` 纯引擎(公司分配/市占率竞速/挖人吃关系网/终局矩阵,+27 测试)+ 对撞条/公司徽标/挖角 banner/双司开除演出
- ✅ **v6.87-v6.89** 双公司闭环:双司下注盘 + 猎头快递道具 + 公司战报卡 / 回放补双司字段 / **商业抹黑曝料**(真假参半舆论战,舆论票折进计票)
- ✅ **v6.90-v6.93** 健壮性 + 观众闭环:players 去重 + ErrorBoundary 堵白屏 / 对撞条活化 / 路由分包主包 −56% / 鬼魂票热度改赔率 + 干预回执退筹码 + 断线条幅 + 进局骨架
- ✅ **v6.94** 段子「活立绘」图生视频管线(MiniMax 海螺 i2v,循环微表情;客户端三层回退)
- ✅ **v6.95-v6.97** 审计 P1/P2:新手引导 4 步(下注/干预/双公司上引导)/ 讨论期「在演」存疑改赔率 / 下注盘移动端 sheet / 右栏去重 / 双公司数值平衡(竞速/团灭阈值/抹黑压力)
- ✅ **v6.98-v6.101** Z 世代视觉升级:对局/段子/裁了么 mesh + 元素色相位 + Landing 六边形卡 / **24 张 archetype 立绘** + **3 档 HR 反派立绘** / GameMap 居中重排 + 房间色解耦 + badge 重排
- ✅ **v6.100** 段子第 7 位 persona「😎 整顿王」(00 后整顿职场,全链路接入)
- ✅ **v6.102-v6.122** 审计余项 20 版清仓 + 4 维对抗审查修复:裁员卡可跳过 / 误关页确认 / 结算流水 / 内部邮件浮卡 / 恩怨录红点 / 心理战 chip 化 / free_roam 15s / **裁了么 Phase E 四场景**(PUA/35 岁/竞业/加班费)/ 模式分级 chip / 计划文档刷新
- ✅ **v6.123** 对外大版本同步:GitHub / ModelScope 门面刷新到 v6.122
- ✅ **v6.124-v6.131** **Phase C 场边嘉宾席**:认领 HR/工会/律师/记者四角色,发言署名进 AI prompt 且 AI 必须回应 / 🔗 邀请同房 / 沉浸局真人发言走弹幕
- ✅ **v6.132-v6.135** Phase G 国际化推进:README.en 亮点段 / Launch kit 卖点刷新 / 模式卡 features 四语言
- ✅ **v6.136-v6.141** 裁了么 Phase E 第二批四场景(年终奖/调岗降薪/孕期绩效/背调威胁)+ 场景目录回归网
- ✅ **v6.142-v6.150** 观众体验第三波(旁观视角提示 / 3 枚新成就 / 回放页公司战报 / 专属图标)+ 收尾打磨
- ✅ **v6.151-v6.155** **Phase C 深水区**:真人占鼠人席位(私密身份卡 / 倒计时发言框与投票框 / 超时 AI 代打 / 自动退座)+ 🎙 语音输入
- ✅ **v6.156-v6.157** **Phase G**:AI 按局内语言发言 —— 英文大厂黑话 prompt set + 日韩风味包,中文局 51 条金样快照零回归
- ✅ **v6.158-v6.159** 裁了么 Phase E 第三批四场景 + **季节限定**(春节 / 双 11)+ 截图探针修复
- ✅ **v6.160** 集成审查 + 四维补审收尾(15 项修复:席位时序 / 投票票型不提前暴露 / 外语局 prompt 去中文 / 法条数字)+ 对外大版本同步 + ModelScope 模型卡与同步脚本
- ✅ **v6.161-v6.164** 阶段 0 止血与可度量:CI / 安全三件套(来源白名单、记忆删除鉴权、语音限流)/ 可选埋点 + 模型失败计数 / AI 生成内容显式标识与法律免责
- ✅ **v6.165-v6.168** 阶段 1 托管可玩:资产随仓库预置 / 单端口 + Dockerfile + 部署文档 / **BYOK 访客自带模型 key**(产品不提供模型 API)/ 示例对局基础设施 + 托管版隐藏收款与 B2B
- ✅ **v6.169** 线 B:班味单口导出短视频(逐帧 AI 水印)+ 裁了么置顶与 5 分钟速通

**下一步(开放讨论):**
- 📋 **开发计划见 [`docs/PRODUCT_REVIEW_2026-10.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/PRODUCT_REVIEW_2026-10.md)**:托管版的代码已就绪(v6.169),下一步是部署上线;之后按 2026-11 修订推进:v6.169.5 让没配 key 的访客也能玩完一关裁了么 → v6.170 升级 AI SDK,做流式与结构化输出 → v6.171 / v6.172 让交互看得见(HR 防守值与可打断、AI 私有线索、揭晓仪式)→ 记忆、传播素材、成本与评测;收款与账号体系冻结;下面的余项按该计划排期
- [x] ~~赔偿结算分享卡~~ —— v6.65 已上(战绩图 boss / 赔偿档 / 遗物 / 回合数,一键分享)
- [x] ~~牌局打磨:抽牌/手牌上限 · 遗物多选 + 商店 · 赔偿阶梯结算分享卡~~ —— v6.63→v6.65 全部落地
- [ ] Phase C 余项:沉浸局席位 UI、地图画布上的 👤 标记、真人席位接管夜间行动与鬼魂票
- [ ] Phase G 余项:TTS 按局内语言换音色、日韩局真实 LLM 质量实测、外语局 NPC 名字本地化;英文界面里模式卡「进入」按钮(`Landing.tsx`)和对局里的性格标签 / 「🤥 在演」等按钮仍是中文
- [ ] Premium 高级音色 —— 需 voice-clone 基建(商业化向,暂缓)
- [ ] Premium 律师入口 —— "真人咨询"是线下服务非纯代码(商业化向,暂缓)

## 安全须知

- `.env` 已 gitignore,**永远不要 commit 真实 key**
- 自己 fork 后请用自己的 API key
- 如果发现历史 commit 误传过 key,立即在对应平台 rotate

## 贡献

纯娱乐项目,核心价值是当代打工人苦中作乐的精神状态。

- 🐛 Bug → issue
- 🎨 想加新模式 / 新角色 / 新场景 → PR
- 💡 想加新人格(eg "00 后整顿职场") → `personality.ts` 加一行
- 🎙️ 想替换音色 → fork 一份用自家 voice clone

**起 star ≠ 帮我,起 star = 让算法把这个项目推给更多打工人。**

### git hooks(建议装)

仓库带一个 pre-push 钩子,做两件事:

- **密钥扫描(会拦)**:扫被跟踪的文件,以及这次要推的每个提交的说明和新增的行
  (提交后又删掉的也算),发现像密钥的就取消推送。本机有 `.env` 时还会拿里面的真实值逐字比对。
  输出只带脱敏后的前几位。随时可以手动跑 `npm run secret-scan`;CI 也会跑。
- **CHANGELOG 提醒(不拦)**:用 `git-cliff` 列出还没写进 [`docs/CHANGELOG.md`](https://github.com/ChrisChen667788/office-zoo/blob/main/docs/CHANGELOG.md) 的提交,
  提醒你补一句版本日志。

一键安装:

```bash
npm run hooks:install        # 把 scripts/git-hooks/* 拷进 .git/hooks/
```

想临时静默 CHANGELOG 提醒(比如纯文档提交;不影响密钥扫描):

```bash
OFFICE_ZOO_SKIP_CHANGELOG_NUDGE=1 git push
```

## 🙏 致谢

OFFICE ZOO 站在一整套开源 AI 与 Web 生态的肩膀上,特此致谢:

**大模型与推理**
- [MiniMax](https://www.minimaxi.com/) — `speech-2.8-hd` 真人 TTS / `MiniMax-M2` 文本 / `image-01` 立绘
- [通义千问 Qwen](https://github.com/QwenLM/Qwen) / [青云聚合 (QingYunTop)](https://api.qingyuntop.top/) — 国产大模型推理后端 + OpenAI 兼容多模型路由
- [OpenAI API 规范](https://platform.openai.com/docs/api-reference) — 全项目以 OpenAI 兼容协议接入,可无缝切换后端
- 多智能体 social-deduction 架构(每鼠人独立人格 + 记忆 + prompt patch),灵感来自 LLM-as-Agent / Generative Agents 一系研究

**后端 · 前端 · 工具链**
- [Hono](https://hono.dev/) + [Socket.IO](https://socket.io/) — 轻量 Web 框架 + 实时广播/断线重连
- [React](https://react.dev/) + [Vite](https://vitejs.dev/) + [Zustand](https://github.com/pmndrs/zustand) + [Framer Motion](https://www.framer.com/motion/) — 前端框架 / 原子状态 / 动画
- [glass-easel](https://github.com/wechat-miniprogram/glass-easel) — 微信小程序运行时
- [Vitest](https://vitest.dev/) + [Playwright](https://playwright.dev/) + [git-cliff](https://github.com/orhun/git-cliff) — 单测 / 视觉探针 / CHANGELOG 自动化

**灵感来源**
- *Among Us* / 狼人杀 / 谁是卧底 —— social deduction 玩法母体
- 真实职场里每一个"拥抱变化"的瞬间 —— 班味之源 · 所有为打工人发声的人

## ⭐ Star History

如果这个项目让你会心一笑,欢迎点一个 Star。

[![Star History Chart](https://api.star-history.com/svg?repos=ChrisChen667788/office-zoo&type=Date)](https://www.star-history.com/#ChrisChen667788/office-zoo&Date)

## License

MIT — 拿去随便玩。fork 出商业版,请别忘了打工人。

---

<div align="center">

**🌟 Star 一下,精神工位 +1,班味 -1。**

[⬆ 回到顶部](#-office-zoo)

</div>
