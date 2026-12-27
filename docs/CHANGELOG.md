# OFFICE ZOO Changelog

每个版本一段。最新在最上,语义化版本号。

> v3.1 – v5.4 的条目此处暂缺(代码侧 tag 已落地, 详见各文件版本注释)。
> v5.5 起恢复完整记录。

---

## v6.171.0 — 2026-12-28 · 这一句，我想改口

- **谈到一半想改口**　点输入框或按 Esc，原话回到草稿。试试补一句「先核对时间和安排」。只有确认发送才会进入新一轮。
- **看懂上一轮**　翻到结算页，选一句重新写。话术演练不发给模型，四项评分与上一次有效结果对照。缺失的分数会明确标出。
- **当一回现场嘉宾**　中文经典局可开启「本局公开提问」。角色按自己的行走记录或公共进度接话，模型从两句追问中选择。嘉宾原文全桌可见。
- **升级与回退**　本地 HR 预览默认关，开启方法、实测数据及限制见[图解与实测](HR_INTERRUPT.md)。恢复整轮响应可关闭开关并重启，无数据库迁移。旧版可回退至 v6.170.0。模型收到请求后仍可能计费。

## v6.170.0 — 2026-12-27 · 跟住发言的人

- **第一次上桌**　本机没有模型也能直接试玩六人桌。打开「在职」选择同事，名字相同时可看座次。断线时定位暂停，恢复后回到原房间。按 Esc 可取消定位。[图解](PLAY.md)
- **听到一半**　点引用回看原话，按 End 返回现场。只在本机经典局显式启用首句预览后，首席才会逐步显示。若回复被截断，撤回半句，正式台词照常播放。只有终稿进入记录和朗读。
- **模型出错**　未正常完成的投票不采信，编剧失败用预设五幕，HR 评分缺失保留此前有效分数。取消回复可找回草稿，已发出的请求仍可能计费。
- **验证范围**　[兼容与测量记录](STREAM_COMPATIBILITY.md) 区分历史 M3 实测、本地模型限制和模拟网络。移动布局使用浏览器窗口验证。没有手机真机或全员联网的性能承诺。
- **升级和回退**　结束当前对局，使用 Node 22、对应标签的锁文件、`npm ci` 和 `npm run build`，然后重启。无存储迁移。可先关 `OFFICE_ZOO_SPEECH_STREAM`。完整回退至 v6.169.6。

## v6.170.0-alpha.3 — 2026-12-27 · 打开就有戏（预发布）

- **第一次来**　本机没有模型时点「六人试玩」即可开桌。自定义人数和主题包保留在「设置对局」。[图解步骤](PLAY.md)
- **喜欢的段子**　搜索、话题和喜欢筛选可以叠加。共用网络可能共享喜欢记录。保存失败会恢复原来的状态。
- **换声音和设备**　修正仅更改语音或密钥保存范围后无法点保存的问题。切换服务商清空未保存的旧密钥输入。
- **看清谁在说话**　沉浸局标记发言人。经典局分开重叠的头像，点击在职人数可查完整名单。引导提示让开群聊入口，关闭群聊后焦点回到原按钮。手机把语言、音效和完整设置收进偏好面板。
- 本机 Chrome 窗口覆盖 320、390、768、1360 像素。建局走真实本机服务，模型和点赞使用模拟响应。手机真机、屏幕阅读器、外部模型速度和听感待验。
- 结束对局，检出对应标签并执行 `npm ci` 和 `npm run build` 后重启。无需数据库迁移。回退可选 alpha.2 或稳定版 v6.169.6。

## v6.170.0-alpha.2 — 2026-12-27 · 回看原话，随时改口（预发布）

- 经典局保留本机收到的本局发言。[点引用回看原句](CLASSIC_READER.md)，用键盘或按钮回到最新。新动态到达时保留原位置。设备朗读缺失时能继续读文字。
- [裁了么可停止回复与评分](HR_INTERRUPT.md)，草稿恢复且不消耗游戏回合。上游可能已经计费。
- [首句预览](STREAM_COMPATIBILITY.md)仍默认关闭，兼容整句 JSON 和截断撤回。已用本地模拟服务、Chrome 窗口和键盘验证，手机真机、在线模型速度与听感待验。
- 升级和回退均先结束当前对局，切到目标标签，执行 `npm ci` 和 `npm run build` 后重启。无数据库迁移。稳定版仍为 v6.169.6。

## v6.170.0-alpha.1 — 2026-12-27 · 先听第一句（预发布）

- 经典局可选实时首句，手机优先显示发言。断线时只重新入房。修复同时建局冲突和淘汰动画退出时的渲染风险。
- AI SDK 5、Framer Motion 12、三类模型输出校验和语音故障恢复。详见[启用方法、实测矩阵与回退](STREAMING.md)。
- 预览默认关闭。稳定版仍为 v6.169.6。

## v6.169.6 — 2026-12-27 · 午夜剧场

- 大厅首屏展示五种玩法。没有密钥的本机用户可选择经典局的「用预设台词开局」或沉浸局。托管版仍由服务端校验自带模型。
- 班味单口支持按标题、话题与声线查找，喜欢与播放分开。在线语音不可用时可切文字。深夜酒馆拼版和人物卡投稿先预览再确认。
- 手机上对局按列排座，竞猜可以收起。历史回放找不到时提供重试。未完成的谈判可以恢复，缺失成绩不会判负。
- 合入 #26 的模型能力检测与 #27 的提交扫描。默认仅监听本机回环地址，局域网部署见部署文档。
- DeepSeek 的 deepseek-flash、deepseek-v4-pro 在 Chat Completions 请求中声明关闭思考。仅在 400 或 422 明确拒绝该字段时尝试去参一次。其他厂商不主动添加该字段。模型验证采用真实 SDK 与网络夹具，未实测外部付费账户。
- 更新方式为拉取代码、执行 `npm ci`、重新构建前端并重启服务。无需迁移数据库。回退可切回前一发布标签并按对应锁文件重装。

[大厅截图](../assets/screenshots/14-midnight.jpg) · [单口截图](../assets/screenshots/15-listen.jpg) · [经典局截图](../assets/screenshots/16-classic.jpg)

## v6.169.5 — 2026-11-25 · 主界面模型配置 + 能力检测

托管版暂缓(owner 2026-11-21 决定),这一版先把「本机用自己的 key 玩」做顺:没有可用模型时首屏就说清楚,
配 key 时检测这个模型能不能撑起游戏,而不是开局后才发现角色只会说固定台词。

- **首屏横幅 + 状态按钮**:本机 `.env` 和浏览器都没配 key 时,首页、裁了么入口页、班味单口页顶部显示「还没有可用的 AI 模型」横幅;
  顶栏「🔑」按钮按检测结果变色(红 未配置 / 黄 有提醒 / 绿 通过 / 灰 用服务器配置)。本机没配 key 时点开局先打开设置(和托管版一致)。
- **保存并检测**:设置面板的「测试连接」+「保存」合成「保存并检测」,逐项检测 8 项能力:连通、肯演反派(不拒演、用中文)、
  按格式回答(用游戏自己的解析逻辑)、响应速度、同时 5 个请求会不会限流、是否默认先思考、上下文窗口、语音。
  连通没过不保存;必需项不达标时不自动保存,给出是哪一项、为什么,可以「仍然使用」;检测本身没跑完(网络、超时、限流、key 失效)
  显示「检测没完成」,不判为模型不行。结果按配置指纹存在浏览器里 7 天,重开同一份配置直接显示上次结果,不重复调用模型。
- **服务器模型也能测**:本机 `.env` 配了 key 时,面板里可以检测 `OPENAI_MODEL` 那个模型;这个检测花的是运营者的 key,
  每个来源 10 分钟最多 3 次。
- **已知模型表**:9 家预设里已核实的模型写进上下文窗口和「是否默认思考」(每条附官方出处),模型商不报窗口大小时查表。
  核对中发现 DeepSeek `deepseek-flash` / `deepseek-v4-pro`、Kimi k2.6、硅基流动的 DeepSeek-V4-Flash 与 Qwen3-8B 默认开启思考,
  检测会提示;游戏请求里按模型商关掉思考留到后续版本。
- **本机默认只监听 127.0.0.1**(含实时连接端口):以前本机启动会监听所有网卡,同一局域网的人能用上 `.env` 里的 key。
  局域网攒局设 `FURBALL_HOST=0.0.0.0`(不读 `HOST`,zsh 会把机器名放进去);值写错时启动直接报错并点名变量。
  开放监听且配了 key 时启动日志给警告(托管模式显式设了 `LLM_KEY_MODE=server` 时提示的是公网访问者都在用你的 key,
  建议去掉这个设置,而不是改监听地址)。容器里用 `DEPLOY_PROFILE=local` 要设 `FURBALL_HOST=0.0.0.0`。
- **顺带修掉**:本机没配主路 key 时,服务器会拿空令牌去请求第三方、被拒后弹「你的 key 被模型商拒绝了」,和「还没有可用的模型」
  自相矛盾 → 改为直接报 `need_key`、不发请求(只配了 MiniMax 备路时照旧走备路);检测里的失败不再触发「AI 正在用兜底台词」提示条;
  首屏横幅在场时不再叠一条同义的「需要先配置 key」提示条;服务器 `.env` 里的模型 key 也在日志里逐字打码
  (以前只打访客的 key,UUID 式等不带常见前缀的 `.env` key 被上游拒绝时会原样进日志);拉模型列表的「不跟随跳转」防护测试原来守着一个已经没人调用的旧函数,
  改为守实际在用的实现。

## v6.161–v6.169 — 2026-11-15 · 托管可玩:安全底线 + AI 生成标识 + BYOK 自带模型 key + 班味单口短视频

10 月产品复审的结论是:功能很多,但真实用户打不开 —— 没有在线可玩的版本、没有埋点,公网上线前还有安全与合规硬缺口。
这一个大版本按 owner 的四条决定推进:两条线并行(上线基建 + 班味单口短视频);**产品本身不提供模型 API**,
托管版由访客在浏览器里配置自己的 key;暂不开发收款;暂不注册企业主体。计划见 `docs/PRODUCT_REVIEW_2026-10.md` §0、§6。

**阶段 0 · 止血与可度量**
- **v6.161 CI**:GitHub Actions 在 push main 与 PR 上跑 类型检查 → 全量测试 → 前端构建(测试不需要任何模型 key),README 加徽章。
- **v6.162 安全三件套**:CORS 全开改为 Origin 白名单(Socket.IO 握手同一规则);`/api/memory/forget` 自助删除只认本人、
  批量删除要管理口令(常量时间比较,未配置一律拒绝);`/api/tts/generate` 按 IP 限流。顺带修了同类问题:9 处各写一份的取 IP
  逻辑信任可伪造的 `X-Forwarded-For` 第一项 → 统一 `utils/clientIp` 按 `TRUST_PROXY_HOPS` 取;限流器键只增不减 → 定期清扫;
  23 个 JSON 存储并发写共用一个临时文件(8 人同时投票必撞 `ENOENT`)→ `utils/atomicJson` 按文件串行;测试直接读写开发者本机
  数据目录 → 收拢到 `utils/dataDir`,测试指向一次性临时目录。
- **v6.163 最小埋点**:`GET /api/config` 下发运行时公开配置;Umami 统计可选启用(未配置时完全不加载第三方脚本),事件名白名单、
  像密钥的属性值直接丢弃;模型调用失败打结构化日志(原因类别 / 耗时,不记提示词与 key),计数进 `/api/health`。
- **v6.164 AI 生成内容显式标识**(依据《人工智能生成合成内容标识办法》):全站常驻声明条、AI 发言 / 段子 / 攒局 / 裁了么消息的
  「AI 生成」角标;裁了么对话与知识卡加「不构成法律意见」;律师点评与回复建议加提示词护栏(讲一般规则,不替用户做具体决定、
  不编造法条编号)。

**阶段 1 · 托管可玩**
- **v6.165 资产随仓库预置**:图标 / 头像 / 立绘压成 3.8MB 资产包随仓库发布,服务器没有 key 也有完整画面;托管模式不现场生图。
  修了 HR 立绘与人设视频两个静态路由从未挂上的老问题(HR 立绘自 v6.99 起一直显示 emoji)。
- **v6.166 单端口 + Docker**:托管形态下页面、API、Socket.IO 共用一个端口;服务器直接托管前端构建产物;多阶段 Dockerfile
  (约 440MB,非 root,`/data` 数据卷,健康检查);`docs/DEPLOY.md` 写了 Railway / Fly.io / 自有服务器 + Caddy 三种部署。
- **v6.167 BYOK:访客自带模型 key**:新增 `utils/aiClient` 作为唯一凭据入口,按请求 / 按对局用 AsyncLocalStorage 隔离凭据,
  15 处各自的模型客户端单例全部收拢;托管版即使环境变量里有 key 也不用;没配 key → `need_key`,key 被拒 / 欠费 / 限流分别识别,
  这几类不再动用运营方的兜底 key;`POST /api/llm/check` 测试连接;自定义接口地址托管下默认关闭,打开后只允许 https 且
  解析结果必须全是公网地址(防 SSRF);日志与错误信息里的 key 一律打码。前端:模型设置面板(DeepSeek、硅基流动、Kimi、智谱、
  通义、豆包、OpenRouter、OpenAI、MiniMax 预设 + 自定义,附每局约 2–3.5 万 token 的成本估算),key 默认只存本标签页、
  只随请求发给本站;需要模型的入口没配 key 时弹出设置;语音默认用浏览器朗读。
- **v6.168 不配 key 也有东西看 + 托管功能收口**:回放开始记录 AI 发言,回放页按回合显示;`npm run sample:promote` 把本机玩过的
  一局脱敏后提升为示例对局(不调任何模型);托管版隐藏 Premium / B2B / Wrapped 邮箱订阅,对应接口 404,原先锁在 Premium 后的
  裁了么场景直接可玩。

**线 B · 班味单口短视频(v6.169)**
- 段子播放完可「导出短视频」:人设立绘 + 逐句字幕 + 配音,竖版 1080×1920 / 横版 1920×1080;每一帧右上角带「AI 生成」水印、
  片尾整屏声明;经典局高光视频同样补上;录不了视频的浏览器导出带字幕与标识的海报。切到后台标签页也不会录出冻结画面。
- 首页裁了么置顶,Hero 区「⚡ 5 分钟速通」直达第一关。

**本版发现并处理的测试隔离事故**(都已固化成测试):业务模块各自 `import 'dotenv/config'`,让一次变异测试读到开发者本机的真实 key
并真的调用了外部生图接口 → `.env` 只在入口加载、测试进程置空全部密钥变量并拦截一切对外请求;测试跑对局往本机 pgvector
写入 27 条假记忆(已按对局 id 精确删除)→ 测试里记忆库指向必定连不上的地址;一个资产测试临时挪走了本机立绘(已原样恢复)→
改用临时目录。

**发版前对抗复审**(5 个维度并行审查,每条发现由 3 个视角不同的怀疑者复核;审查本身多次撞会话额度,续跑到全部维度完成。
共 12 条发现:9 条经复核确认、2 条(视频导出)复核没跑成而由人工对照代码确认,这 11 条均已修复;1 条被三个复核者一致推翻;
之后的完整性批评另报 2 条,见下):
- 自定义模型地址的内网判定改用 Node 自带的 `net.BlockList`:原手写前缀匹配漏了站点本地 `fec0::/10`,也漏了 DNS 原样返回的
  十六进制 IPv4 映射写法(`::ffff:a9fe:a9fe` = 云元数据地址);顺带拦住内嵌 IPv4 的过渡前缀(6to4 / NAT64 / Teredo)。
- 请求体大小上限:此前没有任何上限,`/api/share/transcode` 先把整段请求读进内存再判断 50MB。现在普通 API 1MB、转码 50MB,
  分块上传边读边计数。
- 视频导出:浏览器录不了视频时关掉点击时建的 AudioContext(原来泄漏);录制收尾先挂回调再停止、录制器已自行停止就不再等、
  最多等 5 秒,导出不会永远挂着。
- 本机 `.env` 模式:弹幕台词、闯关牌局台词、裁了么 HR 三处在没设 `OPENAI_BASE_URL` 时原本默认连另一个网关,现在与其余 12 处
  统一为 `.env.example` 写明的默认地址(设了 `OPENAI_BASE_URL` 的部署不受影响)。
- 语音接口的上游报错此前直接写日志(HTTP 报错原文、MiniMax 200 响应里的 `status_msg`、异常对象),访客选了模型商语音或
  另填 MiniMax key 时,上游若回显 key 就会进服务器日志 → 全部过打码;测试逐一驱动三种失败、扫描全部控制台输出。
- 自定义接口地址:托管站点只接受 https,原来只在「测试连接」时提示,不测试直接保存会存下一个每次都被拒的配置 → 保存时就拦下。
- 自定义接口地址(默认关闭)再补三处:带访客凭据的出站请求不再跟随跳转(原来只校验第一跳,接口回 30x 指向内网时会跟过去;
  用两个真实的本机 HTTP 服务复现并锁住);校验结果缓存加上限(500 条,写满丢最早的);每分钟最多为 60 个没见过的主机名发 DNS 查询
  (原来任何 `/api/*` 请求都能触发,换着主机名刷可以无限发)。
- 本机由服务器托管前端构建产物(`SERVE_CLIENT_DIR`)时默认单端口:生产构建的前端连页面所在端口,原来页面在 3100、Socket.IO 在 3101,
  对局连不上。

**完整性批评**(两个批评者分别按「改动文件清单」和「访客完整流程」找 5 个维度都没覆盖到的地方并亲自检查;报出 2 条,
各由 3 个复核者核实):
- **托管版回放不再带真人打的字**(3/3 确认,v6.168 引入):回放按 id 就能读、不需要登录,而 v6.168 把真人占座时自己打的发言
  也记进了回放;7 月起就有的场边嘉宾发言事件同样在回放时间线里。本机单人使用无所谓,上公网就是「别的访客打的字被公开」。
  现在托管版保存时去掉(占座发言留一条空占位、嘉宾发言事件不入库),读取时再去一遍;「最近对局」列表接口在托管版返回空
  (前端没有用到它,却能让人枚举所有访客的对局,用了公司主题包的还带着用户填的名字)。本机自部署行为不变。
  示例对局的脱敏与这里共用同一条规则。
- 本机部署:运行时配置到达前的几十毫秒里,Premium 场景会短暂显示为未锁、可以选中并开始(2/3 确认)→ 配置没到时
  Premium 场景先不响应点击。

**复审之外自查发现的**:
- 上游错误原文里访客的 key 若是 UUID 等正则认不出的格式会原样进日志 → 打码时按本次请求里访客 key 的原文逐字抹掉。
- 裁了么 HR 回复失败:访客的 key 没配 / 被拒 / 欠费 / 限流时,对话框显示真正原因(原来是「连接服务器失败,请检查后端是否运行」),
  服务端记 warn 而不是 error(托管版里这是访客侧的日常情况,不该触发报警)。
- 班味单口的分享链接 `/talkshow?id=…` 自 v0.7.3 起一直打不开那一段:首屏「播放器没开就清地址栏 id」把正在加载的深链取消了。
- v6.168 验收要求的「并发写回放不丢失」补了测试(30 局同时结束)。

**验证**:3 包 typecheck 干净;**1035 测试全绿**(v6.160 为 858);`vite build` 通过;本版每处修复都做了变异检查。
托管镜像(约 440MB)本机实测:环境变量里放了 key 也不会被用;无 key 建局回 `need_key`;假 key 测试连接得到模型商真实的 401;
日志里没有访客 key;Premium / B2B 入口隐藏、接口 404;请求体上限生效。

**需要 owner 本人完成**:用自己的平台账号部署(`docs/DEPLOY.md`);上线前就生成式 AI 服务备案问题咨询法律顾问;
在本机玩一局后 `npm run sample:promote <gameId> --yes` 生成示例对局;用一家预设模型商的真实 key 在托管地址上跑完一局经典局和一关裁了么。

## v6.160 — 2026-10-08 · 集成审查收尾 + 四维补审 + 对外大版本同步(v6.124 → v6.160)

v6.151–159 合并后的集成审查在 09-27 因额度中断:client 维度确认了 4 个问题没修,engine / socket /
locale / content 四个维度没审完。这一版把它收尾,再做一次对外大版本同步。

- **集成审查 4 项**(1acfa21):
  - 席位提示框收进 `utils/seatPrompts.ts` 状态机:旧轮迟到的 `seat_prompt` 按回合号丢弃
    (同 kind 只收更大回合,且不低于 `game:state` 的当前回合);`game:over` 清空发言框、投票框与超时提示;换局重置。
  - 占座 / 退座 / 离场 / 断线四条路径都即时广播 `game:state`,全房 👤 标记不再等下一次换阶段
    (`engine.emitState()` 的 `state` 事件从没接到 socket 上);引擎拒绝占座(已终局等)时不记台账、不发身份卡。
  - 裁了么主网格、未到季区块、两个筛选芯片计数统一走 `utils/firedScenarioFilters.ts`,芯片数字不再含未到季场景。
  - 顺带:服务端拒绝重复发言的原因是 `already_spoken`,客户端只认 `already_spoke`,提示语一直对不上。
- **四维补审 11 项**(0753106;17 条发现中 12 条经两个视角不同的怀疑者复核确认为真,1 条有分歧、0 条被推翻):
  - 引擎:发言超时由 AI 代打后本轮记为已发言,迟到提交不再落进预提交;讨论阶段没有等待中的发言提示时
    明确拒绝(`no_pending_speech`,与 `no_pending_vote` 对称),讨论中途才占座的发言不再被下一轮开局静默清掉,
    客户端也会提示「本轮由 AI 代打,下一轮起由你来」;AI 波次进行中引擎被销毁时 `runDiscussion` 直接返回,不再挂 4 分钟硬超时。
  - 协议:占座广播与观众中途加入改用 `publicStateSnapshot`,投票进行中不带活人票型(1acfa21 自己引入的回归 ——
    此前投票途中从不对外发 `game:state`);鬼魂票本就实时公开,保留。
  - 外语局 prompt 去中文:嘉宾发言按局内语言署名;`GameEvent` 新增 `descriptionEn`,讨论前可能发生的 13 类事件(19 处调用)都补了英文描述,
    外语局上下文只用英文描述、没有英文又含汉字的事件不进 prompt;公司主题包跨局记忆与金句池预置只给中文局
    (与 v6.156「跨局记忆在非中文局不注入」同一口径)。
  - 裁了么:派遣工场景按《劳动合同法》第 47 条取整,2N 由「约 4.5 个月」改为 5 个月;双 11 场景补月薪锚点(日工资约 460 元,
    仅 4 个休息日 200% 就约 3680 元)。
  - 筛选芯片数字按另一个已激活芯片取交集(1acfa21 引入);计数为 0 时已激活的芯片仍显示,避免关不掉。
- **对第二轮修复再专审一次**:回归 + 同类缺陷两个视角;唯一一条复核确认项(「投票中快照不清鬼魂票」)核实为误报 ——
  鬼魂票本就随 `game:ghost_vote_cast` 实时公开,清掉反而会清零全房热度;已加注释和测试锁住。
- **推迟**(写进路线图):同一用户多开标签页可占满全部真人席位(匿名设计,需账号体系);快速退座再占同一席位时新持有者
  可能收到上一位的超时提示;英文界面里模式卡「进入」按钮、性格标签、投票后事件日志仍是中文。
- **对外同步**:README / README.en 新增「v6.124 → v6.160」亮点段并补 Roadmap;`docs/PROMO_MODELSCOPE.md` 主推 Hook 换成
  「真人上桌」;ITERATION_PLAN / VERSION_PLAN 进度快照推进到 v6.160。
- **截图重采**:真机重拍 10 张 + 新增 3 张(`09-seat-claim` 占座与倒计时发言框、`10-english-game` 英文局、
  `11-fired-seasonal` 季节限定),删掉 6 月的旧图 `06-fired-landing.png`。顺带修了静态截图脚本的两个老问题:
  没预置「已看过新手引导」(v6.95 起首页截图被引导弹窗盖住);quiz 种子只交 10 个答案(题库早已 11 题,400 被吞),
  `03-profile.png` 一直拍成测试题页 —— 现在交满 11 个,并对会被重定向的页面做落地校验。
- **工具**:Vite 代理端口可用环境变量改(本机 3100/3101 被占时 `FURBALL_API_PORT=3200 PORT=3200 WS_PORT=3201 npm run dev`);
  新增 `npm run gen:modelscope-intro`(README → ModelScope 模型卡,图片换自托管地址、相对链接换 GitHub 地址)与
  `npm run ms:sync`(只传 git 跟踪内容、不带 `--sync`、传完重刷模型卡并校验;令牌只从环境变量读)。
- 验证:3 包 tsc 干净;**858 测试绿**(本版 +45);`vite build` 通过;每处修复都做了变异检查(共 17 处,全部被抓红);
  中文局 51 条金样快照未改动。

## v6.158–v6.159 — 2026-09-27 · 裁了么 Phase E 第三批(含季节限定)+ 截图探针修复

- **v6.158 第三批 4 个劳动法速通场景 + 季节限定上架**:
  - `spring-layoff-rush` · 春节前「批量优化」(难度 2,🧨 春节限定):批量裁员须走第 41 条程序
    (提前 30 日向工会或全体职工说明、报告劳动行政部门),程序缺失即违法解除 2N;协商解除是谈判不是义务;
    第 41 条第 2 款优先留用可作筹码;解除时工资一次付清。
  - `offer-revoked-before-onboard` · 入职前一周 offer 被撤(难度 2):劳动关系自用工之日建立,
    未入职通常走民事诉讼而非仲裁(各地口径不一);缔约过失赔信赖利益损失(《民法典》第 500 条)。
  - `dispatch-worker-returned` · 派遣工被「退回」后逼你自离(难度 3):退回须有法定事由
    (第 65 条第 2 款 + 《劳务派遣暂行规定》第 12 条);待岗期间按月付不低于最低工资;降低条件重新派遣可拒绝
    且对方不得据此解除(暂行规定第 15 条);主动辞职=零补偿;用工单位造成损害承担连带责任(第 92 条)。
  - `double11-overtime-bill` · 双 11 加班费被「绩效」吞掉(难度 2,🛒 双 11 限定):双 11 不是法定节假日,
    倍率看当天是工作日(150%)还是休息日且未补休(200%);「绩效已含加班费」须有明确约定且不低于法定标准;
    综合工时须经审批。
  - `FiredScenario.seasonal` + 纯函数 `isScenarioInSeason`;场景广场默认只展示当季的限定场景,
    未到季的收进可展开的「🕰 季节限定(未到季)」区块、仍可游玩;当季卡片显示限定 chip。
  - 回归网:目录测试覆盖三批白名单与 seasonal 约束;**`/api/fired/scenarios` 下发 seasonal 用真实路由请求验证**
    (变异检查:路由抹掉 seasonal 时 3 条测试全红)。
  - 法条口径已人工复核并校正两处(派遣退回的法定情形出处、优先留用的前提条件)。
- **v6.159 截图探针修复**(v6.123 遗留):根因是 `EventPill` 的 `uppercase` 让 Chromium `innerText`
  返回「沉浸 · V6」,而探针正则没加 `i` —— 沉浸局自校验永远失败,经典局那条 forbid 守卫其实一直失效。
  两条正则加 `i`;沉浸局等待上限 40s → 60s;补大小写两侧用例(含同时带两个 badge、必须走到 forbid 分支的用例)。
- 验证:3 包 tsc 干净;**813 测试绿**(本批 +14);`vite build` 通过。

## v6.156–v6.157 — 2026-09-27 · Phase G:AI 说英文 / 日文 / 韩文(EN prompt set + 日韩风味)

此前 UI 已有四语言,但 AI 发言全是中文写死。这一批让**对局本身带上语言**,AI 按局内语言开口。

- **v6.156 EN prompt set**:开局时客户端按界面语言带上 `locale`(`gameLocaleFromUiLocale`,
  zh/en/ja/ko,未知回落 zh),服务端 zod 校验后存进对局配置并传给每个 AI。英文局:
  三阵营 system prompt 改为大厂语境(管理层=PIP 执行者 / 打工人=看穿大厂话术 / 中立=摸鱼等 vest 的老油条),
  新增 `shared/data/bigtech.ts` 黑话库(PIP、stack-rank、RIF、headcount、promo packet、
  "let's take this offline"…),9 个性格全部补英文人设;发言/投票/鬼魂 prompt、讨论上下文(含全部房间名)、
  角色情报、兜底台词池全部切英文;英文局名册只取英文名;英文模型常见的 "Note:" / "P.S." 等元说明尾巴会被切掉。
  中文段子库、跨局记忆与关系网块在非中文局不注入(存量内容是中文)。
- **v6.157 日韩风味**(原计划 ブラック企業 シミュレーター / 갑질 RPG):日语局、韩语局沿用英文骨架,
  加「只用日语 / 韩语作答」指令与本地黑话包(ja 18 条:ブラック企業、サービス残業、上司ガチャ、忖度…;
  ko 17 条:갑질、야근、칼퇴、꼰대、눈치…),房间名与兜底台词池各有日 / 韩文版本。
- **中文局零回归的证据**:改 prompt 之前,先在基线代码上用黑盒方式(拦截 LLM 调用、固定随机数)
  给中文局全部 role×team×性格组合的 system / 发言 / 投票 / 鬼魂 prompt 与兜底台词拍了 51 条金样快照;
  此后快照文件一次未更新,合并 Phase C 之后依旧全部通过。英文局另有「输出不含任何汉字」的断言覆盖。
- 已知限制:TTS 未按语言换音色(MiniMax 语音模型可读外语);日韩文输出质量尚未用真实 LLM 实测;
  公司主题包里的 NPC 名字不做翻译。
- 验证:3 包 tsc 干净;**799 测试绿**(本批 +161);`vite build` 通过。

## v6.151–v6.155 — 2026-09-27 · Phase C 深水区:语音输入 + 真人占鼠人席位

v6.124–131 的场边嘉宾席之后,Phase C 剩下的两块深水区一起落地:真人可以**坐进鼠人席位**当正式玩家
(自己发言、自己投票、会被裁),发言可以**用嘴说**。

- **v6.151 语音输入**:`shared/human/stt.ts`(locale→识别语言映射、转写清洗、构造器探测)+ 客户端
  `useSpeechInput` hook + 🎙 `MicButton`。浏览器不支持就不显示;8 秒没听到结果自动停并提示
  (大陆网络下浏览器语音服务可能连不上);麦克风权限被拒单独提示;识别结果追加进输入框、不自动发送。
  嘉宾发言条与 v6.155 的席位发言框都接上了(+14 测试)。
- **v6.152 席位共享层**:`shared/human/seat.ts` —— 认领台账(一人一座、一座一人、幂等)、
  上限 `min(3, ⌊人数/3⌋)` 保证 AI 始终占多数、5 种拒绝原因、广播用的 `seatTakenMap`(不含 userId)、
  发言清洗(150 字)、投票校验;超时常量:发言 45s / 投票 30s。`PlayerState` 加 `controller: 'ai'|'human'`。
- **v6.153 引擎接入**:真人席位不进 AI 两波生成,讨论一开始就发 `seat_prompt` 并**与 AI 生成并行计时**;
  自由活动/会议阶段可以提前交发言(预提交,每轮开始清空);超时或退座由该席位的 AI **并行**代打,
  发 `seat_timeout`。投票同理,真人的票**不经 grudgeRedirect 改票**;提示里的候选人和校验用的候选人
  走同一个函数(双公司同司限制一致)。角色情报对真人席位额外发 `seat_intel`;引擎销毁时释放全部挂起等待。
- **v6.154 socket 协议**:`claim_seat / release_seat / seat_speech / seat_vote`(zod 校验、限流);
  嘉宾角色与席位**双向互斥**;身份只私发给本人(`seat_you`;同伴名单为空,与 AI 狗阵营同样不知同伴保持对等);
  占用广播只有「哪些座被占」,不含 userId / 角色;超时私发持有者 + 房间公告;断线 / 离场 / 局销毁自动退座交还 AI。
- **v6.155 Classic UI**:「🪑 占座当鼠人」座位面板 → 私密身份卡 + 退座按钮;讨论/投票期弹出带倒计时的
  发言框(接 🎙)与投票框,倒计时按服务端给的实际时长走;真人席位在发言列表与离职旁观席带 👤;
  RulesModal 补占座说明;新成就「🪑 第一次占座」(总数 16,集邮党门槛 15)。
- 复核修复(并入本批):预提交被讨论开头清空导致永不生效;投票提示把候选人对象当 id 下发导致投票框显示
  undefined;超时公告缺 `playerName`;倒计时分母写死 45s;超时代打串行;讨论/投票测试改为驱动真实
  `runDiscussion` 而非在测试里重写等待逻辑。
- 范围说明:沉浸局暂不做席位 UI;真人席位的夜间行动/自由活动仍由引擎托管,死后鬼魂弹幕/鬼魂票仍走 AI;
  地图画布上暂无 👤 标记。
- 验证:3 包 tsc 干净;**638 测试绿**(+73);`vite build` 通过。

## v6.148–v6.150 — 2026-07-08 · 收尾打磨(专属 mesh / 懒加载 / 计划快照)

- **v6.148 Fortune 接 tarotMystic mesh**:design.ts 里为占卜页量身定制的「玄学塔罗」渐变网
  (v6.1 就写好)终于接上;Bar 早已用 barNight,Weekly 自有渐变保留。
- **v6.149 立绘懒加载**:Talkshow 创作面板缩略图 + FiredChat HR 立绘加 `loading="lazy"`,
  首屏带宽让给正文。
- **v6.150 计划文档快照更新**:ITERATION_PLAN / VERSION_PLAN 的 Phase C 从「唯一未启动」改为
  「场边嘉宾席 MVP 已落地,深水区=真人占鼠人席位 + 语音输入」,快照口径推进到 v6.150。

## v6.142–v6.147 — 2026-07-08 · 观众体验第三波(引导/成就/回放/图标补全)

- **v6.142 PhaseHint 旁观者视角化**(审计 UX F-12):hint 从「给 AI 玩家的策略说明」改成
  「你会看到什么、能做什么」—— free_roam 提示 🎰 已开盘、discussion 提示 🤥 在演 + 🎤 上桌。
- **v6.143 新成就 3 枚**:🛒 第一次买干预 / ⚔️ 看完第一局双公司 / 🎤 第一次上桌(嘉宾席),
  registry 12→15,collector 门槛 11→14,三个触发点接进 BettingBar / game_over / 认领回执。
- **v6.144 小程序整顿王**:mp talkshow persona 表补 `lingling: 😎 整顿王`,与 H5 端 v6.100 对齐。
- **v6.145 Result 回放页双司战报**:深链回放页补「🏢 公司战报」按钮(此前只有 HighlightReel 有),
  数据全取自 replay record(winner/market/rounds/dualReason/players.companyId)。
- **v6.146 双公司/段子专属 AI 图标**:`ICON_DETAILS` 补 `mode_dual`(双楼对峙)`mode_talkshow`
  (舞台凳+麦),Landing 接上并把 fallback 改 ⚔️/🎭(dual 的 🏢 不再与经典局撞车);
  2/2 生成成功(doubao 额度见底,链自动回落 minimax:image-01)。
- **v6.147 回放时间线图标补全**:`EVENT_ICON` 补 v6.83+ 新事件(🛒干预/📨挖角/📰抹黑/🗡️恩怨/
  🎤真人发言/⚔️双司开局),回放不再对新时代事件显示缺省样式。

## v6.136–v6.141 — 2026-07-07 · 裁了么 Phase E 第二批(4 场景)+ 目录回归网

第二批劳动法速通课(法条口径齐全):

- **v6.136 `year-end-bonus-clawback` · 年终奖发放前一周被裁**(难度 2):考核周期干满、
  公司单方解除导致「发放日不在职」→「在职条款」不能免除支付义务;卡点日期本身即恶意佐证。
- **v6.137 `demotion-pay-cut` · 调岗降薪「优化」你**(难度 2):变更合同需协商一致(35 条);
  单方大幅降薪 → 书面不同意 + 38 条被迫解除主张 N;合法调岗四边界。
- **v6.138 `pregnancy-perf-trap` · 孕期被「绩效不达标」**(难度 3):三期红线(42 条)堵死
  40/41 条路径;救济二选一 —— 继续履行 或 2N(48/87 条);怀孕后绩效跳水的时间相关性即歧视佐证。
  (与既有通用 `pregnancy-fire` 是不同角度:这条专打「拿绩效 D 绕红线」变体。)
- **v6.139 `background-check-threat` ·「不签就搞坏你的背调」**(难度 3):离职证明只能写客观内容
  (50 条 + 实施条例 24 条)/ 捏造背调答复 = 名誉侵权(民法典 1024)/ 胁迫所签协议可撤销(民法典 150)。
- **v6.140-141 目录回归网**:`firedCatalog.test` 锁 id 唯一 + 字段完备 + 数值合法 + HR 三档 sanity ——
  **上岗第一天就抓到一条真撞车**(新孕期场景与既有 `pregnancy-fire` 同 id,已改名),证明这张网值得。

## v6.132–v6.135 — 2026-07-07 · Phase G 国际化推进(EN 门面 + 模式卡四语言)

- **v6.132 README.en 同步**:补「v6.86 → v6.131」英文亮点段(Company Clash / humans-at-the-table /
  spectator economy / Gen-Z reskin / portraits / labor-law pack / audit sweeps),与中文版对齐。
- **v6.133 Launch kit 刷新**:`LAUNCH_SUBMISSION_PACK` 顶部新增「2026-07 卖点刷新」paste-ready 区
  (3 个新 tagline + 一句话描述 + maker comment 要点);`PRODUCTHUNT_LAUNCH_KIT` 头部指向新口径,
  旧字段标注为历史。
- **v6.134 模式卡 features/tier 四语言**:落实 v1.2.1 遗留的「v1.2.3 will localize」TODO ——
  5 模式 × 4 features + 2 tier chip 共 22 个 dict key(zh/en/ja/ko 全填,TS 强制),`ModeSpec.features`
  从硬编码 zh 切到 `DictKey[]`。en 真机验证:features/tier/title 全英文、零中文泄漏。
- **v6.135 README.en Roadmap 补尾**:从 v6.54 补到 v6.131(牌局 roguelike / 演出层 / 双公司 /
  视觉 pass / 审计清仓 / Phase C),下一步改标 Phase G EN prompt set + HN launch。

## v6.124–v6.131 — 2026-07-07 · Phase C「真人玩家加入」MVP:场边嘉宾席

ITERATION_PLAN 七阶段**唯一整块缺口**开工。MVP 切法:真人不占鼠人席位(不投票/不被裁),
以**场边影响者**上桌 —— 与规划的四个角色天然吻合(全是评论/干预型):
🧑‍💼 真人HR(主持点名)/ ✊ 工会代表(替打工人说话)/ ⚖️ 吃瓜律师(法条搅局)/ 📰 媒体记者(放大爆点)。

- **v6.124 纯共享层**:`shared/human/roles.ts` — 角色表 / 认领台账纯函数(一角一人 + 一人一角,
  幂等重认领)/ 释放 / prompt 署名格式化 / 每轮每角色 3 条 + 单条 120 字上限(+8 测试)。
- **v6.125 engine 注入链**:`pushHumanSpeech` 走 PSYWAR 爆料同款链 —— 格式化进滑窗(cap 6)→
  `generateSpeech(opts.humanSpeeches)` → BaseAgent 新增**场边真人嘉宾块**:「真人在场是大事,
  至少呼应一条;真人HR点名你,必须正面回应」。AI 真的听得到、会接招。
- **v6.126 socket 协议**:`game:claim_role / release_role / human_speech` 三事件 + 占用位图广播
  (`game:role_claims`,不暴露 socketId)+ 限流(6 条/分/连接,engine 每轮 cap 再兜一道)+
  断线/离场/房间销毁三路释放,角色位不被幽灵连接占死。
- **v6.127-128 Classic UI**:底部居中「🎤 上桌当嘉宾」→ 四角色认领面板(已占置灰)→ 发言条
  (输入 + Enter/按钮发送 + 退下);真人发言全房 event log 冷蓝 frost 行(真人是稀客,独占一色);
  被拒原因(角色被抢/说太快/本轮次数用完)都有人话反馈。
- **v6.129 邀请同房**:顶栏「🔗 邀请」复制房间链接(/classic/:gameId 本就深链可加入),朋友打开
  即同房 —— 可旁观、可认领剩余角色;沉浸局真人发言以弹幕飘过(复用鬼魂弹幕轨道)。
- **v6.130 engine 级测试**:接收/署名/滑窗挤出/每轮每角色 cap/事件发射(+4 测试)。
- **v6.131 引导**:RulesModal Step4 增「上桌当嘉宾」一行。
- 验证:3 包 tsc 干净;**561 测试绿**(+12);`vite build` 通过。

## v6.123 — 2026-07-06 · 对外大版本同步(GitHub / ModelScope 门面刷新 v6.86→v6.122)

按「大版本同步必带功能说明 + 截图」约定,把 v6.9x→v6.12x 这一大波推到对外门面:

- **README**:新增「🌟 v6.86 → v6.122 升级 · 双公司商战 + 观众真上桌 + Z 世代换皮」亮点段
  (双公司对抗 / 观众经济闭环 / 米哈游化 / 27 张立绘 / Phase E 场景 / 三轮审计全清);
  Roadmap 补齐 v6.85–v6.122 全部条目(原 v6.85 还挂着 🚧)。
- **ModelScope 文案**(`PROMO_MODELSCOPE.md`):新增「🆕 v6.12x 双公司商战 Hook(当前主推)」——
  Hook 3 行 + 三句话讲清楚,旧 v6.5/v6.1 Hook 降为历史可复用。
- **截图刷新**:`gen:screenshots` 重采 9/10 张(landing/profile 带 archetype 立绘/classic 对局
  米哈游皮肤/talkshow mesh…);沉浸局截图探针连续两次未过自校验(「无沉浸 badge」),旧图保留,
  探针待修(记档)。
- **顺手**:`talkshowVideoGen` 的 PERSONA_EMOTION 补上 lingling(整顿王)—— MiniMax 余额到位后
  一次能生成全部 7 段活立绘(本轮重试仍 `1008 insufficient balance`,继续卡充值)。

## v6.122 — 2026-06-26 · 20 版批次对抗审查修复(9 确认项全清)

4 维多 agent 审查(React 状态 / Socket 接线 / 数据内容 / UI 回归)核整个 v6.102–121 diff,
13 条发现、9 条确认,全部修复:

- **裁员卡「跳过」跳干净**(high):点击跳过原来只收主卡,3.2s 后「新员工入职」帧照样弹 ——
  入职帧 timer 提到 ref,跳过时一并取消;顺手把 `revealT` 音效 timer 补进 cleanup(StrictMode 双放音)。
- **心理战 chip 组限高**(high):v6.113 chip 组在 9 人局比原生 select 高得多,会把面板底部
  「让他说」按钮挤出 overflow:hidden 不可点 —— 对话区自身 `maxHeight min(46vh,240px)` 可滚。
- **沉浸局补齐 v6.110/111**(med):`game:intervene_clue` / `game:grudge_vote` 只接了 Classic,
  沉浸局静默失效 —— 补状态 + 监听 + 内部邮件浮卡 + 恩怨录红点,与经典局对齐。
- **移动端顶栏减负**(med):375px 顶栏右侧常驻 5 元素,locale 按钮移动端只显「🌐 ZH」语言码。
- **时长 chip 改追加**(med):v6.109 的 ⏱ chip 顶掉了各模式第 3 条差异化卖点 —— 还原原卖点,
  时长追加为第 4 条。
- 文案/注释三小条(low):HighlightReel「再来一局」实际回大厅 → 改「返回大厅」;GameEngine
  free_roam JSDoc 仍写 9s → 改 15s;PhaseTransitionOverlay 注释指向已迁移的 Classic PHASE_NAMES。
- 其余 4 条经反驳核实为误报(history key、clueCard timer 竞态等)。

## v6.121 — 2026-06-26 · 迭代计划文档刷新(止住两份「v0.4 化石」)

`ITERATION_PLAN.md` / `VERSION_PLAN.md` 停在「当前 v0.4.0」,与实际 v6.12x 相差 60+ 版,
按它规划会走错路。VERSION_PLAN「当前位置」重写为 **7 Phase 完成度对照**(A/B/D/F ✅、
E/G 🚧、**C 真人玩家加入是唯一整块缺口**);ITERATION_PLAN 头部加进度快照 + 竞品数据
时效提示(2026-04 快照,引用前需联网刷新)。

## v6.120 — 2026-06-26 · 模式卡新手/进阶分级(审计玩法 F13)

5 张模式卡视觉权重相同,新用户不知从哪开始。`ModeSpec` 加 `tier` 分级 chip:经典局标
「👶 新手推荐」(绿)、双公司标「🎓 进阶 · 建议先玩经典局」(橙),标题旁小胶囊,给出推荐路径。

## v6.116–v6.119 — 2026-06-26 · 裁了么 · Phase E 文化扩展包(第一批 4 场景)

按 ITERATION_PLAN Phase E 交付第一批新场景,每个都是一堂劳动法速通课(法条口径对齐既有条目):

- **v6.116 `pua-quit-trap` · PUA 逼你「主动辞职」**(难度 2):核心考点「主动辞职=零补偿」
  (46 条)+ 被迫解除(38 条)+ PIP 程序(40 条)。识破辞职信陷阱,拿 N+1 或留任。
- **v6.117 `age-35-optimize` · 35 岁「结构性优化」**(难度 2):无固定期限合同(14 条,
  连续 10 年/两次续签)+ 经济性裁员法定程序(41 条)+ 违法解除 2N(87 条)。「年轻化」不是法定事由。
- **v6.118 `non-compete-trap` · 离职被塞竞业协议**(难度 3):适用人群限定(23/24 条)+
  按月 30% 补偿(司法解释,"已含工资"无效)+ 范围/期限限缩 + 3 个月不付即可解除。
- **v6.119 `overtime-clawback` · 离职清算 996 加班费**(难度 2):150%/200%/300%(劳动法 44 条)+
  「自愿加班承诺书」不免法定义务 + 考勤举证责任倒置 + 存续期间不受一年时效限制。
- 全部走既有 `FiredScenario` 结构,自动进裁了么场景广场;每场自带 hrOpeningLine 陷阱 +
  playerContext 证据牌 + winCondition 胜利线。

## v6.115 — 2026-06-26 · Result 页 mesh + 设计 token「Surface→Token」映射表(审计视觉 F-06)

Result(回放/深链兜底页)背景接入 `mihoyo.mesh.heroDawn`,与对局链路统一;`design.ts` 头部
新增映射表注释,明确 对局链路→mihoyo / Quiz 分享→y2kColors / B2B→executiveColors /
其余→colors,四套 token 不再混用无据。

## v6.114 — 2026-06-26 · 赛后离场明确摘房(审计 UX F-16)

「再来一局」原来只 navigate('/'),socket 还留在房间里 —— lazy 路由切换慢一帧时,server 推来的
上一局残留事件会把 HighlightReel 再弹一次。现在离场先 `game:leave`(server 端 `socket.leave`
+ 清 currentGameId),不再收残留事件。

## v6.113 — 2026-06-26 · 战术 @ 原生 select 换自定义 chip 组(审计 UX F-10)

GhostChatPanel 心理战对话框的两个原生 `<select>` 在 iOS Safari 不吃自定义样式(弹系统白底
sheet),深色面板里非常出戏。@ 目标改**人名 chip 流**(点选/再点取消)、话术预设改**竖排可选行**,
全端渲染一致;自定义 textarea 覆盖预设的逻辑不变(非空时预设组禁用置灰)。

## v6.112 — 2026-06-26 · free_roam 9s→15s(审计玩法 F2)

`FREE_ROAM_TICKS 36→60`。9 秒里杀人/保护/技能全部做完,旁观者只看到小人闪现;15 秒让走位、
摸鱼 micro-moment、房间任务真能被看到,free_roam 期下注窗口也更从容。tick 是 4Hz 轻载荷,零成本。

## v6.111 — 2026-06-26 · 恩怨录红点引导(审计玩法 F12)

跨局恩怨(上局被背刺、这局翻旧账改投)是最强留存钩子,但入口「🕸️ 恩怨录」按钮藏右下角,
新用户发现率极低。现在 `grudgeRedirect` 真触发时:engine 发实时 `grudge_vote` 事件 →
event log 一行(🗡️ 橙红背刺风)+ **恩怨录按钮点红**(红点 + 红边 + 发光),打开即视为已读。

## v6.110 — 2026-06-26 · 内部邮件专属动线(审计玩法 F6)

花 200 筹码买「🔍 内部邮件」,结果原本只躺 event log 一行小字 —— 付费体验毫无仪式感。
现在 engine 发专属 `intervene_clue` 事件,全房弹**「内部邮件 · 背景调查」琥珀浮卡**
(顶部居中 4.5s,可点击关闭):「XX 更像资本家那边的人 · 小道消息别全信」。

## v6.109 — 2026-06-26 · 模式卡真实时长预期(审计玩法 F3)

双公司注释写 ~15 分钟、实际 20+;经典局无上限用户更没概念。五张模式卡 features 各补一枚
「⏱ 时长」chip(经典/沉浸 15-25 分钟、裁了么 5-10 分钟/关、段子 1-2 分钟/段、双公司约 20 分钟),
进局前知道要蹲多久。

## v6.108 — 2026-06-26 · Event log 行距/类型边条对比度(审计视觉 F-14)

条目 `marginBottom 2→4` 给呼吸感;类型左边条透明度 `30→55`,高亮度屏(手机)上也分得清
事件类型颜色。

## v6.107 — 2026-06-26 · Landing 赛季 banner 常青化(审计视觉 F-10)

hero 顶部 badge 写死「v6.1 · NEW EVENT」,版本早已跑到 v6.10x,看着像产品停更。
改常青文案「本赛季 · AI 同事会记住你」,不再随版本腐烂。

## v6.106 — 2026-06-26 · 相位标签/元素色收编共享模块(审计视觉 F-09)

Classic(`PHASE_NAMES`)与 Immersive(`PHASE_LABELS`)各养一份完全相同的相位表,v6.98 的
相位→元素色映射也重复两份 —— 改一处漏一处迟早分叉。全部收编 **`constants/gamePhases.ts`**
(`GAME_PHASES` + `PHASE_ELEMENT`),两端只 import。行为零变化,纯结构去重。

## v6.105 — 2026-06-26 · 移动端语言切换恢复(审计 UX F-13)

Landing 顶栏语言下拉原被 `hidden sm:` 在 <640px 藏掉,手机用户没法切 zh/en/ja/ko。
去掉隐藏(pill 很小不挤顶栏),四语言入口全端可达。

## v6.104 — 2026-06-26 · 下注盘结算流水(审计 UX F-14)

派彩 toast 3.2s 飞走后无处回看。BettingBar 空闲态下方新增**本局结算流水**(最近 5 条,
新的在前):`R3 · 王力宏 +140` / `🏢 A 司 −50`,绿涨红跌。纯本地,换局清空;公司盘也入流水。

## v6.103 — 2026-06-26 · 对局中误关页确认(审计 UX F-11)

对局进行中(非 lobby/game_over)注册 `beforeunload`,误关标签页/误刷新弹原生确认,
Classic + Immersive 同口径。SPA 内部返回不拦(劫持 history 风险大于收益),先守住
「关页丢局」最痛点。

## v6.102 — 2026-06-26 · 裁员弹窗可点击跳过(审计 UX F-07)

EliminationReveal 3s 强制等待对老玩家太长(前 1s 就看完结果了)。中央卡片加
`pointer-events-auto` + 点击关闭(title「点击跳过」);overlay 保持穿透,底下地图/下注盘不受影响。

## v6.101 — 2026-06-26 · GameMap 等距地图三修(审计 F11-13)

优化审计视觉维度最后三条,全在 GameMap canvas:

- **F12 · 地图居中**:内容实际横跨 x:135–855(TILE=52/30° 推导),旧 `ORIGIN_X=450` 左空 135px、
  右仅 45px,地图明显偏右;改 405 两侧各留 ~90px。`ORIGIN_Y 60→80` 给顶行头顶的 emote 气泡让出
  空间(旧值下 sy−50 的气泡常被 canvas 顶边裁掉),底部最深 ~496 仍在 550 内不裁。
- **F13 · 房间地板色与阵营色解耦**:产品部 `#2fb8ff`(与猫队光圈同族蓝,猫队站上去混一片)→
  低饱和深蓝 `#1a4a7a`;会议室 `#5e17ff`(近品牌紫/中立玩家紫)→ 深紫 `#2d1a5c`。
- **F11 · badge 拥挤重排**:36px 头像四周原本最多同时挤 4 枚浮动 badge——
  ① 🔥 热门提名从独立浮动 disc **内嵌为名牌前缀**(「🔥名字」+ 橙金描边),左上角让出来;
  ② 双公司 A/B 角标从右下移到**左下**(右上已有 👻 票 badge,对角分布四向不打架);
  ③ **正在发言的鼠不再冒 idle 摸鱼气泡**(发言光圈 + 🥱 同框很分裂,二者互斥)。
- 验证:3 包 tsc 干净;**549 测试绿**;build 通过;preview 真机截图确认地图居中、顶部标签不再
  贴边、产品部/会议室地板色已解耦,零 console error。badge 重排为确定性代码级修改(需真局
  多 badge 同框才能截到,逻辑由 tsc + 参数链把关)。

## v6.100 — 2026-06-21 · 段子新 persona:00 后整顿职场「整顿王」

班味单口原有 6 个 persona(少女/御姐/青涩/精英/霸道/青年),全是「忍着班味」的视角。本版加第 7 个
**`lingling`「整顿王」(00 后整顿职场)** —— 21 岁零零后,怼天怼地不惯着老板,Z 世代最能共鸣的「反班味」声音。

- **全链路接入**(新增 persona 要打穿的所有穷举表):`shared/data/talkshow.ts` 的 `TalkshowPersona` 联合类型;
  服务端 `PERSONA_TO_ROLE_HINT`(→ `mimic_cat` 年轻女声)+ `/tts` `/generate` 两处 `z.enum`;`talkshowGenerator`
  的 `PERSONA_HINTS`(LLM 写段子的人设)`talkshowAvatarGen` 的 `PERSONA_ART`(立绘画面设定);客户端本地
  `Persona` 类型 + `PERSONA_LABELS` + `CREATE_PERSONAS`(创作页可选)。tsc 全程把关,无漏网穷举。
- **立绘**:doubao-seedream 生成「整顿王」二次元立绘(两色挑染 mullet、街头穿搭、单耳机、"and? so what?" 不屑神情);
  与现有 6 张一样**入库**(talkshow-personas 是 fork-friendly 小图)。视频版受 MiniMax 余额所限暂缺,播放器自动回退静态立绘。
- 验证:3 包 tsc 干净;**549 测试绿**;`vite build` 通过;立绘生成成功。

## v6.99 — 2026-06-21 · Z 世代视觉升级(二):裁了么「黑心 HR 反派」立绘

裁了么(谈判模式)的对手 HR 原本只有文字标签(菜鸟HR / 老油条HR / 魔鬼HR),没有形象 —— 反派
是这个玩法的灵魂,光有名字太单薄。本版给三档 HR 各画一张二次元反派立绘,谈判时一眼看清对手。

- **`server/services/firedHrPortraitGen.ts`**(talkshowAvatarGen 姊妹文件):同一套「现代亚洲编辑插画」
  二次元风 + 同一条多供应商图链(青云 doubao-seedream / flux / qwen / gpt-image → minimax 兜底),art
  direction 是「职场反派肖像」—— 菜鸟(紧张心虚抱 PPT)/ 老油条(笑里藏话术的圆滑)/ 魔鬼(冷面笑里藏刀)。
- **接入 FiredChat**:场景卡顶部加「对面 HR · BOSS」立绘 band,直接 `<img src="/fired-hr-portraits/<id>.png">`
  (按当前 `personalityId` 选档),立绘未生成 / 404 时 onError 隐藏 → 露 emoji 兜底。
- **脚本 + 别名** `npm run gen:fired-hr-portraits`(`scripts/regen-fired-hr-portraits.ts`)。立绘 gitignored,
  部署时再生。
- 验证:3 包 tsc 干净;549 测试绿;`vite build` 通过;HR 立绘生成成功;preview 真机 FiredChat 场景卡显立绘。

## v6.98 — 2026-06-21 · Z 世代视觉升级(一):对局视图米哈游化 + Landing 六边形 + 补 archetype 立绘

把现成但没铺满的 **V6.1 米哈游设计体系**(`design.ts` 的 `mihoyo` token)真正用起来,第一批落在
停留时长最高的对局视图 + 第一印象的 Landing,并用实测可用的图链补齐空缺立绘。

- **经典局 + 沉浸局对局视图(同模板)**:
  - **Gradient mesh 背景**(`mihoyo.mesh.heroDawn`)取代纯黑死底,办公室不再坐在 SaaS 灰底上。
  - **相位胶囊随节奏变元素色**:冷蓝待机(frost)→ 红全员会(inferno)→ 粉撕逼(void)→ 金投票
    (solar)…+ 弹簧入场,把 phase 推进做出游戏 UI 的元素感。
  - **ROUND** → 崩坏 3 stigma caption chip;**OKR 条** → 黄绿→金渐变发光;**EVENT LOG / SPEECHES**
    头 → 元素色 + 发光 ribbon 竖条。复用现成 token,**零新资产、零 API**。
- **Landing 模式卡六边形化**:崩坏 3 stigma `hexCard` 切角 clipPath + 元素发光(clip-path 会裁掉
  普通 box-shadow,故外发光用 `drop-shadow`、边框用 inset 环跟随六边形轮廓)。
- **段子 / 裁了么页 mesh 背景**:Talkshow + FiredLanding 根背景从暗渐变 / `colors.bg.base` 换成
  `mihoyo.mesh.heroDawn`,与对局视图统一基调。
- **archetype 立绘上线**:Profile 的 `useArchetypePortrait` 早已接好,缺的是资产 —— 本版生成 24 张后,
  `/api/quiz/archetype-portrait/:id` 直接 `ready:true` 返图,Profile 班味卡的 hero 立绘真显出来(实测
  端点 200 + image/jpeg)。
- **补 archetype 二次元立绘**:`archetype-portraits/` 目录原本空白;新增 `scripts/regen-archetype-portraits.ts`
  + npm 别名 `gen:archetype-portraits`,走 **doubao-seedream-4.5** 多供应商图链(青云兜底,**不依赖
  卡住的 MiniMax 视频余额**)一次生成 **24 张职场 archetype 立绘**(slacker / sass-master / drama-queen
  / iron-maiden / faang-cog / bj-drift…)。立绘 gitignored,部署时再生,本地 / preview 已就位。
- 验证:3 包 tsc 干净;**549 测试绿**;`vite build` 通过;preview 真机确认经典/沉浸局 mesh 背景 +
  元素相位胶囊渲染、Landing 5 张卡 hexCard 切角已应用、零 console error;**24/24 立绘生成成功**(236s)。

## v6.97 — 2026-06-20 · 优化审计 P2 数值平衡(双公司竞速 / 团灭阈值 / 抹黑压力)

三处纯数值/逻辑平衡,全在 `shared/dual`,纯函数 + 单测锁:

- **F7 · 双公司市占率竞速**:`MARKET_STEP 9→14` + `MARKET_WIN 100→80`。原本每轮 +9~18、到 100 要
  6-11 轮 —— 远超 8 轮上限,竞速赢线基本被人数/内鬼条件抢先终结,招牌「对撞条」前几轮长期死在 0:0。
  现在每轮 +14~28、~3-6 轮可垄断,对撞条随每轮任务真的动,市占赛道才有意义。
- **F8 · 团灭判定**:`dualWinner` 的 `aliveA/B <= 1` 收紧到 `=== 0`。旧逻辑某司剩 1 人就判负,比经典局
  「人数翻盘才结束」严苛得多、旁观者困惑(「还剩 1 人居然就输了?」)。改成**彻底没人才算团灭**;
  市占率/双内鬼皆裁/回合上限仍是更早的正常终局路径。
- **F9 · 抹黑压力**:`SMEAR_PRESSURE 1→2`。1 票在 4-8 人投票里占比太小、只有平局才偶尔有用,机制
  存在感极低;2 票≈一张普通票的分量,真能把舆论压力转成定向开除,搅局意图落地。
- 测试:`dual.test` / `dualEngine.test` 随新阈值/步长更新(改用 `MARKET_STEP`/`MARKET_WIN` 符号而非
  硬编码,防未来调参再回归);团灭用例改为「=0 才判负、剩 1 人继续打」。
- 验证:3 包 tsc 干净;**549 测试绿**;`vite build` 通过。
- ⚠️ **脱口秀活立绘视频(v6.94 待办)再次尝试仍 `insufficient balance`,未生成** —— 需 MiniMax 账号
  充值,客户端已自动回退静态立绘,本版不含视频产物。

## v6.96 — 2026-06-20 · 优化审计 P1 收尾(讨论空窗 / 下注盘移动端 / 右栏去重 / 首屏精简)

一轮推完审计剩余 P1。L(赛后战报卡)经核实**已由 v6.87 满足**(HighlightReel 早有「📋 复制战报图」+
双司「🏢 公司战报」),本版不动;实际改 G/H/J/K 四条:

- **G · 讨论空窗**(玩法 F1):讨论 4 分钟串行发言期旁观者无事可做。给**当前发言鼠**加「🤥 在演」
  存疑按钮(仅 discussion 阶段),点击计入**本轮舆论热度**,叠加进 BettingBar 回合盘赔率 —— 你的判断
  实时压低 TA 的赔率(与 v6.93 鬼魂票热度同源相加)。纯本地 `suspicion` state,每轮(round 变)清空。
- **H · 下注盘移动端**(视觉 F-03 + UX F-02/F-08):BettingBar 在窄屏原是 270px 左下浮层,盖半张地图 +
  压住 PhaseHint + 按钮 <44pt。加 `betting-bar` class,index.css `@media(max-width:768px)` 用 `!important`
  把它改成**贴底全宽 sheet**(圆角朝上、限高 44vh 可滚)+ 触控目标 `min-height:44px`。
- **J · 右栏去重**(视觉 F-01):EVENT LOG 与 SPEECHES 两栏讲同一件事。EVENT LOG 滤掉 `speech` 类
  (`eventLog.filter(e => e.type !== 'speech')`),只留高信号事件(kill/vote/phase/ghost/裁员/挖角/抹黑/系统);
  发言完整版(角色 chip + 证据链)只在下方 SPEECHES 区。
- **K · 首屏精简**(视觉 F-02):Landing hero 次级入口太多。占卜/周报/全网挑战 3 个 chip 收进
  「✨ 更多玩法」折叠(默认收起),给模式卡让出首屏注意力。
- 验证:3 包 tsc 干净;**549 测试绿**;`vite build` 通过;preview 真机 **375px 确认 BettingBar 变贴底
  全宽 sheet**(截图,不再盖地图);Landing/Classic tsc 干净。多 agent 对抗审查兜底。

## v6.95 — 2026-06-20 · 新手引导补全:把下注/干预/双公司搬上首登引导

优化审计 P1 ——「新手引导缺一半」(玩法 F11 + UX F-04/F-15 三维交叉确认)。`RulesModal` 原本 3 步
只教 模式 / 阵营 / 鬼魂功能,**完全没提** v6.74 下注盘🎰 / v6.83 干预商店🛒 / v6.86 双公司🅰🅱 ——
新用户进局看到左下角神秘 🎰🛒 不知是啥、看不懂对撞条,v6.93 刚补完的下注/干预闭环对他们等于隐身。

- **RulesModal 3 → 4 步**:
  - **Step 1** 加「⚔️ 双公司对抗」模式行(两司各 4 鼠各藏 1 内鬼,比市占/团灭/挖角);顺手把
    经典模式 accent 蓝 `#2fb8ff → #4c9eff` 与 v6.93 统一。
  - **新增 Step 4 ·「你的旁观者工具」**:一句话点明旁观者身份(不下场,能下注/干预/爆料),
    + 🎰 下注盘(押谁被开除 / 哪家公司笑到最后,赔率实时动)+ 🛒 干预商店(护盾/线索/聚光灯/猎头)。
- 验证:3 包 tsc 干净;**549 测试绿**;`vite build` 通过;preview 真机 Step 1 四模式(含双公司)
  截图确认;Step 4 全部新内容**确定性编译进 shipped bundle**(headless preview 的 framer-motion
  `AnimatePresence mode="wait"` 在任意翻页都卡内容 —— 预览环境既有现象、非本次回归,真机翻页正常)。

## v6.94 — 2026-06-20 · 段子「活立绘」:图生视频让 persona 立绘动起来

班味单口的 6 个 persona 原本是**静态立绘**;本版用 MiniMax 海螺「图生视频 (i2v)」把每张立绘
升级成 **4-6s 循环动态视频**,内置符合人设的**微表情 / 小情绪**(御姐挑眉似笑非笑、霸道得意一笑、
少女无奈嘟嘴…),播放段子时循环,沉浸感拉满。关键:立绘是**按 persona(6 张),不是按段子**,
所以只需预生成 6 段、种子+UGC 段子全复用 —— 不用每段子实时生成,零播放延迟。

- **`server/services/talkshowVideoGen.ts`**:海螺 i2v 全流程(提交→轮询→取文件→下载),
  `MiniMax-Hailuo-2.3-Fast` / 768P / 6s,首帧 = 现有 `/talkshow-personas/<id>.png`。**纯函数 +9 测试**:
  `buildVideoPrompt`(每 persona 人设微表情 prompt)/ `classifyTaskStatus`(任务态归一)/
  `extractDownloadUrl`(响应字段容错挖取)。
- **离线脚本 + npm 别名** `npm run gen:talkshow-videos`(`scripts/regen-talkshow-personas-video.ts`,
  并发提交+各自轮询,墙钟≈最慢一段;`--force` 重生、可指定 persona)。产物落
  `/public/talkshow-personas-video/<id>.mp4`。
- **客户端**(`Talkshow.tsx`):播放器大立绘从 `<img>` 升级成循环静音 `<video>` 叠在静态图之上;
  **三层兜底**——视频 404/不支持 → onError 露静态立绘 → 再不行露 emoji,缺视频也不空屏。
- **安全**:视频用独立 `MINIMAX_VIDEO_API_KEY`(官方 sk-api key,与跑 TTS 的代理 key 分开,
  互不影响),只写本地 gitignore 的 `.env`,不入库。
- **状态**:流水线已对真 API 验证 —— key / endpoint / 模型 / 768P 参数**全部通过**;但该 MiniMax
  账号当前 `insufficient balance`,**6 段视频尚未实际生成**。充值后跑 `npm run gen:talkshow-videos`
  即可,客户端零改动(已自动回退静态立绘)。
- 验证:3 包 tsc 干净;**549 测试绿**(+9 纯层);`vite build` 通过;preview 真机 talkshow 路由确认
  png 200 / 缺失 mp4 404 / `<video>` onError 回退链路成立。

## v6.93 — 2026-06-19 · 旁观者体验补完:下注/干预闭环 + 连接可见性 + 进局首屏

多 agent 审计(玩法/视觉/UX 三维)交叉确认的 6 个高频痛点,全是「高影响 / S 成本」,一版打包:

- **A · 下注赔率接通鬼魂票热度**(`shared/betting/tallyGhostHeat` 纯函数 +5 测试):原来
  `roundVoteMarket` 的 `heat` 形参从没人传,候选人赔率几乎均等、押注=瞎猜。现在把
  `ghostVotes`(ghostId→targetId)聚成每目标票数喂进去 —— 被多票指认者出局概率↑、赔率↓,
  押冷门押中赔得多,博弈感成立。`market.id` 不随 heat 变(结算/去重不受影响)。
- **B · 干预道具服务端回执闭环**(`shared/betting/INTERVENE_REASON_CN` +2 测试):服务端早就
  emit `game:intervene_acked`,客户端**完全没监听** —— 买道具被拒(护盾占用/限流/非双公司局/
  无目标)时筹码白扣还没动静。现在 Classic 接 `game:intervene_acked` → event log 留真实原因;
  BettingBar 收到 `accepted=false` 就**退筹码 + 撤台账 + toast 中文原因**(tick 去重防退两次)。
- **C · 统一猫队蓝**:`#2fb8ff` → `#4c9eff`(= design token `colors.team.cat`)。除最初的 GameMap 玩家
  光圈 / Classic Speech 名 / Immersive `TEAM_CONFIG` 外,对抗审查又揪出 6 处**同源的 `team==='cat'`
  渲染点**一并统一:GhostChatPanel 鬼魂气泡 / EliminationReveal 裁员卡 / HighlightReel 终局横幅+复盘
  / videoExport 导出视频 / GameMap 飘字。房间地板色 / phase 事件色 / 班味分享卡 / 死代码 PredictionBar
  语义不同,**保持不动**。
- **D · 抹黑色与投票黄分开**:smear 事件色 `#fbbf24` → `#fb923c`(橙),不再和「投票开除」撞色。
- **E · 断线/重连可见条幅**:顶栏 `AnimatePresence` 条 —— 断线橙条「正在重连(第 N 次)…下注已
  暂停」,重连后绿条 2.5s 再隐(`justReconnected` 状态机);BettingBar 加 `connected` 门控,断线时
  禁押 / 禁买 / 等待区显「🔌 断线重连中」。原来只有 event log 一行小字,盯着地图根本看不见。
- **F · 进局首屏骨架**:`phase==='lobby' && players.length===0`(首个 `game:state` 落地前 1-3s)盖
  一层「🐭 鼠人们正在打卡入职…」+ 跳动点,告别黑屏空地图的第一印象;state 一到自动淡出。
- **对抗审查**:4 维度多 agent 审查 + 逐条独立反驳,确认 2 真问题并已修:① 重连绿条状态机在
  StrictMode/重渲下会卡死 → 计时器拆成独立 `[justReconnected]` effect,幂等;② 沉浸局 BettingBar
  漏传新 prop → 补 `connected`(断线禁押)+ `interveneAck`(干预退款),与经典局对齐。另顺手修退款
  toast 在道具查不到时谎称「已退筹码」的措辞。其余 18 条经核实为误报(stale closure 实际稳定、
  AnimatePresence 三元不会双渲等)。
- 验证:3 包 tsc 干净;**全量 540 测试绿**(含新增 7 条纯层测试);`vite build` 通过;preview 真机
  进 classic 路由 —— lobby 骨架渲染、BettingBar 挂载、零 console error、无 ErrorBoundary 兜底触发。

## v6.92 — 2026-06-14 · 性能:路由级代码分包,首屏主包砍 60%

`App.tsx` 原来 30+ 路由全静态 import,打进同一个 **~1303 KB**(gzip 397 KB)主 chunk,
首屏全量下载——含只在分享(html2canvas 202 KB)/动画(lottie)用到的重依赖。

- 除首屏 `Landing` 外**全部 `React.lazy` + `Suspense`**;各路由及其重依赖按需拉。
- 主 chunk **1303 → 513 KB**(gzip **397 → 173 KB**,−56%);产物从 ~3 个 chunk 变 **55 个**
  (Classic / Immersive / Fired* / Talkshow … 各自独立)。
- lazy 切换那一瞬有轻量「加载中…」占位(`RouteFallback`)。
- 验证:client tsc 干净;`vite build` 通过,分包生效。

## v6.91 — 2026-06-14 · 玩法:双公司对撞条「活」起来(没市占时退化成存活比)

真机实测双公司局的招牌「对撞条」**全程死在中线**:市占率 = 完成任务×步长,而 AI 早期
基本不完成任务 → `🅰0% : 🅱0%`,核心张力没视觉化。

- **`shared/dual/dualBar()` 纯函数**(+3 测试):有市占按市占率;**没市占退化成两司存活
  人数比**,让条子随每轮裁员/夜杀真的动;条下加 caption 标「市占率 / 在职人数」。
- Classic 顶栏对撞条接 `dualBar`(label 随之显「X%」或「N 人」)。
- 验证:battleCard.test 13 绿;client tsc 干净。

## v6.90 — 2026-06-14 · 健壮性:玩家去重 + 对局视图 ErrorBoundary,堵整端白屏

真机跑双公司局时抓到:某次 `game:state` 发来含**重复 id** 的玩家列表(preview 的
websocket 在反复重启/HMR 下不断断连重连,串了多局状态),BettingBar 回合盘 /
KillFlashOverlay 的 `AnimatePresence` 因重复 React key **直接抛错 → 整个旁观端白屏卸载**
(root 清空,无 error boundary 兜底)。两道修复,根因 + 兜底各一:

- **根因:`gameStore.updateState` 按 id 去重玩家**(取首次出现)。一处兜住所有下游
  重复-key 隐患(回合盘 / 地图 / 裁员闪屏 / 立绘),无论服务端发来什么都不再产生重复 key。
- **兜底:`ErrorBoundary` 包住对局视图**(Classic / Immersive / Result 路由)。控制台
  自己也提示「Consider adding an error boundary」—— 现在**任何**渲染崩溃都降级成
  「🛠️ 这局出了点状况 · 回大厅 / 刷新重试」,而不是整端白屏。fallback 零依赖纯内联,
  出错态下也能渲染。
- 验证:真机复现崩溃 → 去重 + 边界 → 同路径不再白屏;client tsc 干净;app 健康挂载。
- 注:重复状态的根因(单 socket 串多局)是手测连开多局 + preview ws 抖动所致,正常单局
  稳定连接不触发;两道都是防御性硬化。

## v6.89 — 2026-06-14 · 双公司新玩法:商业抹黑(曝料)

补上设计稿核心循环 step3 规划但一直没做的那一环。每司每回合(独立台账,~50%)可向
对家放一条**真假参半**的内鬼线索 —— 黑对家最逼近垄断的鼠;命中给被黑者加「舆论票」,
计票时折进对家那一组,**真的搅浑对面投票 / 加速对家自毁**(喂 wipeout 终局)。

- **`shared/dual/smear.ts` 纯引擎**(+6 测试):`resolveSmear`(出手阈值)/`smearTruthful`
  (真假阈值 0.55,略偏真但留搅局空间)/`pickSmearTarget`(选任务最多者,并列取靠前,确定性)+
  常量 `SMEAR_CHANCE/PRESSURE/TRUTH_RATE`。
- **engine `maybeCrossSmear`**:runVoting 里挖角之后放风;独立 `smearLedger`(不占挖角额度)+
  `smearPressure`(每轮清空);命中落 `smear` 事件 + 复用 v6.86 `cross_action` banner
  (kind 扩 `'smear'`)。`resolveVotes` 计票把舆论票折进被黑者本司组(单司局 `smearPressure`
  恒空,逐字节零影响)。+2 集成测试(出手决策 / 舆论票打破平票定向开除)。
- **客户端**:Classic `game:cross_action` 认 `'smear'` → 黄系 EVENT LOG 高亮(造谣搅局,
  区别于橙红的跳槽)。
- 验证:3 包 tsc 干净;全量 530 vitest 绿;client build 通过。

## v6.88 — 2026-06-14 · 双公司:对局回放补双司字段

回放页之前不带双司数据(`ReplayRecord` 只存单公司口径)。这刀把双司快照存进回放,
赛后回放也能两栏复盘。

- **shared replay**:`ReplayPlayer.companyId` + `ReplayRecord.{mode,market,dualReason}`;
  `digestReplay` 新增 `defections`(数 `defection` 事件 —— 双司招牌时刻)。
- **server saveReplay**:落 companyId per player + dual 模式的 market/dualReason 终局快照。
- **client Result**:`WIN_LABELS` 补 `company_a/b_win`(**否则双司回放错标「散伙饭」**)+
  终局市占率拔河条 + 缘由 + 跳槽次数。
- 验证:digest 形状更新 +1 跳槽计数测试;3 包 tsc 干净;522 绿。

## v6.87 — 2026-06-14 · 双公司对抗:闭环层(下注盘 + 道具分区 + 公司战报)

双公司大版本收口。把对局接进 v6.74 下注经济 + v6.83 干预道具 + 分享卡三套现成系统,
全程复用既有派彩/限购/canvas 模式。单公司局逐字节零影响,全量 521 绿(+18 测试)。

- **P1 · 双司下注盘**:shared 新增 `companyWinnerMarket`(二选一 a/b 盘口,权重融合
  存活人数 ×2 + 市占率 /12.5 —— 垄断看市占、团灭看人数);BettingBar 加独立 `companyBet`
  槽(与回合盘并存),整局押一注、终局 winner 一次性结算;Classic/Immersive 透传
  mode/market/gameWinner。**无服务端改动**(沿用 v6.74 全客户端模型)。
- **P2 · 猎头快递 + 道具分区**:shared `intervene.ts` 加第 4 件 `headhunt`📦(dualOnly)+
  `interventionsForMode`(单公司局过滤);server 白名单放行 + `applyIntervention` 复用
  抽出的 `performDefection`(翻 companyId、内鬼带身份、发 cross_action banner、喂关系图)
  —— 观众众筹强制对面鼠当场跳槽,不吃 AI 每回合挖角限额;道具铺台 dual 下给每个目标
  打 🅰/🅱 公司标。
- **P3 · 公司战报卡**:shared 纯函数 `buildBattleCard`(分组 / MVP / 拔河条 / 缘由派生 /
  嘴替分档,10 测试锁死);client `companyBattleCard.ts` 仿 duelShareCard 双栏 canvas
  画 1080×1350 PNG(蓝橙撞色 + 市占拔河条 + 两司存活·MVP·花名册);HighlightReel
  dual 分支加「🏢 公司战报」按钮(复制优先、降级下载)。
- 验证:3 包 tsc 干净;全量 521 vitest 绿(betting/intervene/intervention/battleCard
  各补测);客户端 `vite build` 通过。

## v6.86 — 2026-06-14 · 双公司对抗:演出层 + Landing 入口(可玩了)

把 v6.85 跑通的引擎搬上台面 —— 旁观者现在看得见双司对撞、挖角跳槽、双边开除,
并能从首页第 5 张卡直接开一局。单公司模式逐字节零影响,全量 503 绿。

- **市占率对撞条**(Classic 顶栏):蓝(A)从左、橙(B)填剩余,分界线 = 双方市占率之比,
  随 `game:state` 实时拉扯。市占率走 `getSerializedState`(不再只在终局发),live 更新。
- **GameMap 公司徽标**:每只鼠脚下加虚线公司环(A 蓝 / B 橙)+ 角标 🅰/🅱 圆盘 ——
  挖角跳槽后下一帧徽标即翻面,自由走位也认得出敌我。
- **挖角/跳槽 live banner**:引擎 `maybeCrossActions` 新增 `cross_action` 实时事件
  (socket 转 `game:cross_action`),挖角成功橙红高亮入 EVENT LOG,失败走系统色。
- **双边开除合并发**:`resolveVotes` 双司结算改为**只发一次** `vote_result`(带
  `dualEliminations[]`),根治客户端双触发(立绘闪、下注重复计、ghostVotes 覆盖);
  Classic + Immersive 两端都按列表跑 recap / 吃瓜 / 立绘(首个驱动弹出,其余只记账)。
- **终局复盘修黑屏**:HighlightReel 补 `COMPANY_A_WIN/COMPANY_B_WIN` 的 `WINNER_CONFIG`
  + `normalizeWinner`(没有它双司局结束直接黑屏)+ 终局市占率对比行。`game:over` 文案
  全胜负键映射(含 dual)。
- **Landing 第 5 入口**「双公司对抗」:`GameMode += 'dual'` + 模式卡 + i18n(4 语)+
  锁 4+4=8 + 路由进 classic 棋盘 + 断线置灰。模式网格升 5 列(桌面单行),双公司卡在
  窄屏横跨整行(`sm:col-span-2`)避免孤张;顶部「模式」统计 3→5 修正。
- 验证:3 包 tsc 干净;全量 503 vitest 绿(dual 11 集成测试含「只发一次 vote_result」断言)。

## v6.85 P2 — 2026-06-11 · 双公司对抗:GameEngine 接线(引擎跑通)

把 P1 的纯引擎接进 GameEngine。`mode:'dual'` 开关一开,8 鼠分两司、夜杀限同司、
投票各开各的会、市占率竞速 + 跨司挖人全跑通。旧单公司模式逐字节零影响。+11 集成测试 → 503。

- **`config.mode:'dual'` 开关**(socket `game:create` 透传,dual 强制 8 人)+
  `WinCondition.COMPANY_A_WIN/B_WIN`。createPlayers 末尾 `assignDualCompanies` 分两司
  (各 1 内鬼),分配失败静默退单公司,落 `dual_start` 开局事件。
- **夜杀限同司**:内鬼只裁本公司同事(跳槽后跟着裁新东家)。
- **投票按公司分组**:`runVoting` 候选只含本司(`grudgeRedirect` 加候选域参,世仇在对面
  拽不动票);`resolveVotes` 拆两组独立计票 —— 一轮最多各裁 1 人,`vote_result` 带 `company`,
  关系网钩子也按组各记各账。
- **市占率 + 终局**:`checkWin` 双司走 `checkDualWin` → `dualMarket`(完成任务×9 封顶)+
  shared `dualWinner` 矩阵(🏆垄断 > 💀团灭 > 🐀双鬼皆裁比市占 > ⏱回合上限),终局事件带
  双司市占率。
- **跨司挖人**:`maybeCrossActions` 每司每回合 50% 出手,挖对面跟本司关系最好的鼠
  (`poachChance` 吃 v6.75 关系图)→ 跳槽翻 `companyId`、**team 保留**(拍板②内鬼带身份)、
  老东家全员记 `backstab`;失败落「offer 已读不回」。
- 验证:11 集成测试(分配/单司零影响/投票圈限本司/双组结算/终局矩阵/挖角成败 —— agent
  全打桩 + `Math.random` 注桩,不碰 LLM);3 包 tsc 干净;全量 503 绿。
- 下一刀 v6.86 演出层:双半区 GameMap + 市占率对撞条 + 跳槽/挖角剧场动画 + 客户端 dual
  vote_result 适配 + Landing 模式入口(当前 dual 尚无 UI 入口,纯引擎已就绪)。

## v6.85 P1 — 2026-06-11 · 双公司对抗:纯引擎落地(设计已拍板)

大版本第一刀。设计稿三问拍板:**4+4 鼠 · 跳槽内鬼身份带过去 · 单局 ~15 分钟**
(记录在 docs/DESIGN_DUAL_COMPANY.md)。本版只落纯引擎,旧单公司模式零接触。+16 测试 → 492。

- **`shared/dual/dual.ts` 纯引擎**(+16 测试):
  - `assignDualCompanies`:8 鼠 → 4+4,**每公司恰好 1 内鬼**,确定性分配,非法输入退 null;
  - 市占率竞速:`advanceMarket`(任务 ×STEP=9,封顶 100)/`marketWinner`;节奏护栏测试锁死
    「2 任务/轮 → ≤8 轮垄断」对齐 15 分钟拍板;
  - 挖人:`poachChance` = 0.15 + 关系分/200,夹 [5%, 60%](**吃 v6.75 关系网** —— 对面鼠
    跟你有交情就好挖,世仇免谈);`resolvePoach` roll 注入无随机;
  - 跳槽:`DEFECTION_KEEPS_TEAM=true`(拍板②)+ `eventsFromDefection`(老同事全员记
    backstab 喂关系图 —— 跳槽是会被记一辈子的);
  - 跨司动作限额:每公司每回合 1 次(挖人/曝料二选一);
  - `dualWinner` 终局矩阵:🏆 垄断 > 💀 团灭(≤1 人)> 🐀 双内鬼皆裁(比市占率)>
    ⏱ 回合上限兜底;单边内鬼被裁不结束(公司内政)。
- `PlayerState.companyId?: 'a'|'b'`(可选字段,单公司恒 undefined,旧逻辑零影响)。
- 下一刀(v6.85 P2):GameEngine 接线 —— `mode:'dual'` 开关、夜杀限同司、投票按公司分组、
  任务完成喂 `advanceMarket`、AI 跨司动作决策。演出层 v6.86、下注/道具闭环 v6.87。

## v6.83 — 2026-06-11 · 筹码买干预道具(下注经济闭环,观众真有代理权)

回主对局第一弹。v6.74 的下注筹码只能滚雪球,现在**能花** —— 买道具真改剧情:
下注 → 赢筹码 → 买干预 → 剧情变 → 再下注,直播间道具感闭环。+14 测试 → 476。

- **纯道具引擎**(`shared/betting/intervene.ts` + 6 测试):三件套 —— 🛡 裁员保护协议
  300(本轮免裁,一次性,每局限 1)· 🔍 内部邮件 200(随机曝阵营线索,80% 真 20% 反,
  每局限 2)· 🎭 聚光灯 150(指定鼠下轮加戏,每局限 2);`buyIntervention` 扣筹码 + 限购
  台账,**不走 placeBet**(不污染命中率统计)。
- **生效点**:`resolveKillTarget` 矩阵加 `interventionShieldId`(优先级最高,`by:'shield'`
  判别,+4 矩阵测试)→ 夜杀被弹开出「合同条款弹开」剧场事件,挡一刀即消费;
  `GameEngine.applyIntervention`(+5 白盒测试:校验/重复 shield 拒/clue 落 🔍 事件/
  spotlight 一次性集合/game_over 拒);聚光灯走 leakedHints 同款 prompt 注入
  (`BaseAgent` spotlightBlock:多讲 1-2 句 + 情绪拉满,取走即消费)。
- **链路**:`game:intervene` socket(PSYWAR 同款限流 3/分钟 8/会话 + itemId 白名单 +
  `intervene_acked`)→ BettingBar 头部 🛒 **干预商店**(道具卡 + 价格 + 剩余次数,
  需目标的弹在场鼠选择器)→ Classic/Immersive 接 `socket.emit`。
- 信任模型与 v6.74 一致并写进注释:筹码在客户端 localStorage(可改,只坑自己),
  服务端限流是真护栏 —— 不当真金白银看。
- 验证:476 全绿(+14);Playwright 探针走通整条买入流(开商店 → 选 🛡 → 选目标 Lisa →
  筹码 500→200 + toast + `onIntervene('shield','p1')` 回调命中);3 包 tsc 干净。

## v6.82 — 2026-06-10 · 小程序收尾:landing/profile 原生壳 + pack avatar 上原生面

mp 线最后一刷。landing/profile 一直是裸 web-view 壳 —— webBase 没换掉 example.com 占位符前
**打开就是白屏**。本版给两页加「原生壳」兜底,顺手把公司包头像第一次搬上原生面。+6 测试 → 462。

- **`utils/mpShell.js` 纯函数**(+6 vitest):`shouldUseWebview`(必须 https 且非 example.com
  占位符)+ `avatarStrip`(NPC → emoji 条,没设的回退 🐀,超 8 折叠 +N)。
- **landing 原生壳**:占位符 / `binderror`(域名没白名单、服务挂)→ 品牌化首页 —— 🐀 金字 logo
  + 4 主模式介绍卡(注明完整体验在 H5)+ **3×2 原生玩法宫格**(占卜/周报/单口 navigateTo,
  班味/金句池 switchTab,架构页);配了真域名自动切回完整 H5。
- **profile 原生壳**:🪪 工牌卡(8 位 userId + 跨端隔离说明)+ **🏢 我的公司包**(live
  `GET /api/company-pack/mine`,每包名字 + NPC emoji 头像条 + 人数,点进编辑器)——
  pack avatar 此前只在 web-view / about 的**写死展示池**里,这是第一次吃真数据上原生面
  + 原生玩法直达 3 行。
- 验证:6 vitest 锁纯函数;`node --check` ×3;全量 462 绿。devtools 真机统一待 appid(老前置)。

## v6.81 — 2026-06-10 · 班味单口搬进小程序(wx 音频方案 A 落地)

三大二级页最后一块。音频按侦察定的**方案 A**:`InnerAudioContext.src` 直链 server GET 流 ——
小程序侧零二进制处理,微信自己拉 audio/mpeg。+6 测试 → 456。

- **server `GET /api/talkshow/tts`**(+6 路由测试):`InnerAudioContext.src` 只吃 URL(发不了
  POST body / 自定义 header),给 /tts 挂 GET 变体,query 传 `scriptId|text|persona`,与 POST
  走同一 `respondWithTts`(抽出的共享实现)—— 校验/404/缓存策略(seed 86400 / inline no-store)
  /播放计数完全一致。路由测试 mock 掉 Minimax 锁行为;**真机 smoke 实打**:无参 400 / 未知
  scriptId 404 / `?scriptId=bit-001` → 200 audio/mpeg **574KB 真 MP3**(MPEG layer III 128kbps)。
- **原生页 `pages/talkshow`**:热度榜列表(`/list?sort=hot`,标题/人设/标签/❤️/▶ 计数)→ 点开拉
  全文(`/script/:id`)→ ▶️ 播放(loading/playing/done/failed 四态 + `onTimeUpdate` 进度条);
  TTS 失败自动降级**纯文字阅读**(没 key / 域名没白名单都不挡体验)· `onHide/onUnload` 停播防泄漏。
- **入口**:金句池 tab 第二张入口卡 🎤(粉色,周报下面)。
- v1 范围诚实标注:听 + 读 + 转发;UGC 投稿 / 吐槽间 / 自定义生成仍在 H5 端(页脚注明)。
- 注:上线前置与全小程序同一组 —— 真实 appid + apiBase 备案域名加 request 白名单
  (InnerAudioContext 与 wx.request 共用同一张白名单,侦察已确认)。

## v6.80 — 2026-06-10 · 周报生成器搬进小程序(模板第二抄)

照 v6.79 立的模板把**周报**搬进去(workflow 三路侦察先把 API 合同/限流/字段坑摸透)。+7 测试 → 450。

- **原生页 `pages/weekly`**:写 1 句关键事件(8-300 字,实时计数)→ `POST /api/weekly/generate`
  一次出 4 风格(服务端并行 4 路 LLM ~10s,骨架脉冲等待)→ 逐卡 **复制**(`wx.setClipboardData`)
  + **❤️ 偏爱**(`POST /like` 喂 self-tuning,boosted 卡带 ⚡ 角标)· 「你最爱: X」chip 读
  `/preferences` · 429 限流给人话提示(每小时 5 次)。
- **四宫格海报**(`utils/weeklyPaint.js` 纯函数 + 7 vitest):照 H5 `weeklyShareCard` 构图重画
  1080×1350 —— 事件框 + 4 风格卡 2×2(STYLE_PALETTE 四色与 H5 同源,顶部渐变色条)+ footer;
  复用 fortunePaint 的 `wrapCn`;off-screen canvas + 转发/朋友圈自定义海报。
- **入口**:金句池 tab 底部 📊 入口卡下钻(占卜在班味指数 tab,各回各家)。
- 侦察留档(坑都写进注释):`/styles` 返回 `id` 而 `/generate` 返回 `style` 字段名不同;
  `/generate` 与 `/compare` 共享 5 次/小时限流;`/like` 要求 userId ≥8 字符(mp 的 19 字符 ✓)。
- 验证:7 vitest 锁纯函数;浏览器 Canvas probe 真渲染四宫格海报(发现并修了 probe 作用域
  冲突);`node --check` ×3;JSON 校验。devtools 真机仍待 appid。

## v6.79 — 2026-06-10 · 班味占卜搬进小程序(原生页 + 海报模板)

盘点出的真缺口:三大 H5 二级页(占卜/单口/周报)小程序端一个都没有。本版把最自包含的
**占卜**搬进去,顺手立起小程序二级页模板(取数 → 原生渲染 → Canvas 海报 → 分享),
周报/单口以后照抄。+9 测试 → 443。

- **原生页 `pages/fortune`**:GET `/api/fortune/me` 日卡(同一天确定性同一张,UTC 0 点重洗)·
  CSS rotateY **翻牌动画**(600ms 延迟,跟 H5 同节奏)· 牌面渐变/运势条/大 emoji/忠告/微行动
  全原生渲染 · 视觉对齐 banwei 那套玻璃拟态。
- **1080×1350 分享海报**(`utils/fortunePaint.js` 纯函数 + 9 vitest):牌面渐变底 + 档位/运势条 +
  大 emoji + 忠告/微行动块(中文手动换行 `wrapCn`,canvas 没有自动换行)+ 日期戳;`vibeTier`
  分段与 H5 端 1:1。off-screen canvas + `onShareAppMessage`/`onShareTimeline` 自定义海报
  (banwei v6.50 模板)。
- **入口**:tabBar 满员(5/5),入口放「班味指数」tab 底部 —— 🔮 占卜入口卡 `wx.navigateTo` 下钻。
- 验证:9 vitest 锁纯函数;**浏览器 Canvas probe 视觉验证海报**(绘制代码平台无关,Playwright
  真渲染截图:渐变/翻牌要素/换行全对);`node --check` 三个 js;app.json/页面 json 解析通过。
  微信开发者工具真机验证仍待真实 appid(与 about 页同一前置,mp README 已记)。

## v6.78 — 2026-06-10 · 二级页伴随页图标对齐 + 360px 极窄屏全扫

盘点结论:占卜/单口/周报三大二级页 Web 端已打磨到位(390px 实测干净),真正的不一致只剩
**4 个伴随页 header 没带父页的 AI 图标**。本版抹平 + 360px 全扫兜底。

- **4 个伴随页 header 补 AI 图标**:占卜牌库 / 占卜历史(`nav_fortune`)、我的周报偏好
  (`nav_weekly`)、段子投稿(`nav_talkshow`)—— EventPill 里的裸 emoji 换成 `<Icon>`(emoji 兜底),
  跟各自父页 header 同款。
- **360px 极窄屏全扫**(7 页:三大二级页 + 4 伴随页):Playwright 逐页断言**无横向溢出**
  (scrollWidth=clientWidth=360)+ header 图标真加载(naturalWidth>0)+ 零 pageerror,全绿。
- 诚实记录:原计划的「emoji→图标大替换 + 响应式补课」经 390px 实测**不成立**——三大页早已
  移动优先 + header 带图标;剩余 emoji 是有语义的内容(塔罗牌面/风格标签),保留。

## v6.77 — 2026-06-10 · 关系网收尾(真 engine 回归 + 本周最毒世仇榜)

把 v6.76 的两个口子焊死:① 投票反哺补上**真引擎集成回归**(之前只 throwaway 脚本验过),
② 关系图谱加**本周最毒世仇榜**。+4 测试 → 434。

- **① runVoting 真 engine 集成测试**(`grudgeVote.test.ts`,+2):跑真 `GameEngine` —— `createPlayers`
  拿到真 archetype → 往 `relationStore` 种世仇(backstab×2 = -90)→ mock 掉所有 `agent.generateVote`
  (不碰 LLM)→ 调私有 `runVoting` → 断言「世仇候选时基础票被**真的改投** + 时间线落 `grudge_vote`」;
  另证普通记仇(-32,未到世仇)不强改票。relationStore 单例缓存 test/引擎共享,case 间清缓存+删盘隔离。
- **② 本周最毒世仇榜**(纯函数 `topFeuds` + 2 测试):窗口内(7 天,按 `lastTs`)记仇级边按 score
  升序取前 N;`RelationNetworkPanel` 顶部加「🏆 本周最毒世仇」榜(🥇🥈🥉 + 分数,读已有
  `/api/relations` 的边,Date.now 只在组件里)。
- 验证:434 测试全绿;Playwright 探针确认榜单(社牛💢杠精 -92 / 杠精 -77 / 舔狗 -64,+卷王→社牛
  绿交情不进榜只进图)。

## v6.76 — 2026-06-10 · 关系网长牙(投票真反哺 + 恩怨进战绩卡)

把 v6.75 那层「嘴上记仇」的关系网做实:世仇真的会被优先投票,恩怨录进赛后战绩卡 + 分享。+4 测试 → 430。

- **① 关系网反哺投票权重**(纯函数 `resolveVoteWithGrudge` + 4 测试):基础票之上,候选里若有
  voter 的**真·世仇**(≤ `FOE_VOTE_THRESHOLD` = -60,得跨好几局攒背叛才到)且没投他,就把票
  **真的拽过去** + 甩旧账;普通记仇(-25…-60)不强改,只进 prompt 影响 LLM——有界,世仇稀有,
  不会把社交推理玩成纯复仇。接进 `GameEngine.runVoting`(archetype↔playerId 映射,全程 fail-safe,
  读图失败退回原票),改票时时间线落一条「🗡️ 翻旧账改投」。
- **② 恩怨录进战绩卡 / 分享**:赛后 `Result` 新增「🕸️ 本局恩怨录」——拉 `/api/relations`,只亮
  **本局在场两只鼠之间**的恩怨(红=记仇 / 绿=记恩,带关系档 + 分数);复制回放链接时把头牌恩怨
  捎进分享文案(「办公室恩怨录 Tony💢Lisa(世仇)」)。
- 验证:430 测试全绿;`resolveVoteWithGrudge` 4 单测;throwaway 脚本跑通真 store 往返(两局 backstab
  攒出 -90 世仇 → 基础票被改投世仇 + 甩「又是你?见你一次投你一次」);Playwright 探针确认战绩卡
  恩怨录两行(世仇红 -78 / 过命交情绿 +64)。
- 注:这层结构化社交图谱跟 DB-gated 的 pgvector 情景记忆流互补——那层喂 prompt,这层能画图、
  能反哺投票、能录战绩卡,且不依赖任何外部 DB。

## v6.75 — 2026-06-09 · AI 记忆关系网(鼠人跨局记仇 / 记恩)

爆款玩法第③弹(关系)。给 9 只鼠加一层**跨局社交记忆**:谁投过我我记着、谁救过我我念着,
下次同台投票就能甩旧账「上次你卖过我」或抱团护票。+13 测试 → 426。

- **纯关系引擎**(`shared/memory/relationships.ts` + 13 测试):按 **archetype 持久身份**键的有向
  情绪图(-100 世仇 … +100 过命交情)· `applyEvent` 累积封顶 · `bondTier` 关系档 · `strongestGrudge`
  /`strongestBond` 投票针对/抱团 · `grudgeTaunt`/`bondNod` 旧账嘴替 · `eventsFromVoteResult`
  (被开除者记住每个投他的人,**同阵营投他 = 叛变记大仇**)/`eventsFromGameEnd`(同阵营赢家互记恩)。
  全纯函数、无随机、不碰时间。
- **服务端落盘 + ingest**:`relationStore`(mirror 模式,**串行化写队列**防并发 round/game 抢锁覆盖)·
  GameEngine round-end 钩子把 `state.votes`(playerId 键)映射成 archetype 喂进图 · `/api/relations`
  读端点(整图 / 某只鼠)。
- **关系网 UI**(`RelationNetworkPanel`):🕸️ 恩怨录弹窗,9 只鼠绕圈,**红线结仇 / 绿线交情、箭头指向
  被记的那只、线越粗恩怨越深**,点边看详情。经典 + 沉浸局右下角 🕸️ 入口。
- **AI 投票引用旧账**:`BaseAgent` 发言 prompt 注入这个人格的记仇/记恩档(LLM 自己只对**在场**的鼠下手),
  让 AI 自然甩出「上次就是 TA 把我卖了」。best-effort、fail-safe。
- 跟既有 pgvector 情景记忆流(`memoryWrite/Recall`,DB-gated、模糊召回喂 prompt)**互补**:那层是
  episodic,这层是能画成图的**结构化社交图谱**。
- 验证:13 测试锁引擎;真 ingest 路径灌两局 → curl `/api/relations` 跑通(backstab -90 世仇 / saved
  +38 有交情)→ Playwright 探针截图关系图谱(红/绿/橙边 + 箭头 + 图例)。

## v6.74 — 2026-06-09 · 观众下注盘(看戏升级成"有筹码的看戏")

爆款玩法第②弹(下注)。把旁观局的 `PredictionBar`(只「选谁 + 命中率」)升级成有**筹码 / 赔率 /
派彩 / 全网战绩榜**的下注盘。+19 测试 → 413。

- **纯下注引擎**(`shared/betting/betting.ts` + 11 测试):赔率 = 概率倒数 × house edge,封下限;
  押中按**下注时锁定的赔率**派彩;筹码经济(`placeBet` 扣费 / `creditResult` 入账 / `applyDrip`
  每日补给 + 破产兜底);盘口构建(`roundVoteMarket` 候选含 heat 加权 / `winningTeamMarket`)。
  全纯函数、无随机、无 I/O。
- **下注 UI**(`BettingBar`,**替换** `PredictionBar`):每回合用在场玩家开「谁被投票开除」盘口,
  注额 20/50/100/200,点候选 = 锁赔率下注;`vote_result` 结算派彩 + 余额/命中率/结算 toast;
  筹码本地存(`oz_betting_v1`),挂载补给一次(全新存档不白送)。经典 + 沉浸局都换上。
- **不破坏老东西**:`BettingBar` 仍写 `gameStore.predictionLog`,所以 HighlightReel 复盘 +
  v6.73「看走眼」名场面照常工作。
- **P3 · 全网战绩榜「赌怪榜」**(+8 测试 → 413):纯排序层 `betting/leaderboard.ts`(💰 筹码榜
  身家降序 / 🎯 神算榜命中率降序 + **样本门槛**,运气哥 1/1 沉底)· 服务端 `bettingStore`
  mirror 落盘(按 userId 留身家峰值)+ `/api/betting/{score,leaderboard}` · `BettingBar`
  结算后上报身家快照,头部 🏆 开弹窗(自己那行高亮)。复用闯关榜那套 store/route 模式。
- 验证:19 测试锁引擎(11 下注 + 8 榜单);Playwright 探针确认盘口(6 人局 5.52× = 1/6 × edge)
  + 两榜弹窗(神算榜运气哥变灰沉底);curl 三号真数据跑通 score/leaderboard。
- 注:`PredictionBar.tsx` 已被取代,暂留作历史参考(无引用)。

## v6.73 — 2026-06-09 · 名场面识别升级(短视频更炸)

爆款玩法第①弹(短视频)。竖版 9:16 / LLM 字幕 / 系统分享 / mp4 转码早就有了(v0.3–0.4),
这轮补真缺口:**名场面识别太粗**——只挑得出击杀/投票/暴论/终局。+8 测试 → 394。

- **4 种高戏剧性名场面**(`highlightPicker`,纯函数 + 8 测试):
  - `reversal` 反转 —— 接 `predictionLog`,你押 X 结果出局是 Y(声明已久从未产出,这轮真接上)
  - `perfect_bluff` 完美伪装 —— 资本家卧底活到最后没被票出 + 阵营赢
  - `comeback` 绝地翻盘 —— 赢家阵营折损 ≥2 且 ≥ 对家还赢
  - `bloodbath` 腥风血雨 —— 同一回合多人出局
  - 基础分故意压过普通击杀(82/76/70/68 vs 65/60),让"炸点"冒头进 top-3。
- **接线**:`ShareVideoButton` 把 `predictionLog` 喂进挑选器;`videoExport` 帧标签 + server
  `highlightCaption` 都补上新 kind 的文案(影帝时刻/绝地翻盘/腥风血雨),不再错标成"终局"。
- **分享带话题**:系统分享文案按胜负出钩子 + 挂 `#办公室幸存者 #我的AI同事 #OFFICEZOO #班味`,
  便于抖音/小红书聚合。

---

## v6.72 — 2026-06-09 · 打磨:立绘去重 + 群众吐槽降噪

两处去冗余,演出更干净。测试 386 不变。

- **立绘去重**(`EliminationReveal` + `Icon`):AI 表情立绘加载到了,角落 😵/😭 贴纸就**隐藏**
  (AI 图本身已有表情,贴纸冗余);只有立绘没加载到(emoji 兜底没表情)时才补贴纸。`Icon` 新增
  `onResolved(loaded)` 回调,组件据此 tri-state(pending/loaded/failed)决定显隐。
- **群众吐槽降噪**(`ReactionDanmaku` + 经典/沉浸局):以前每次裁员是「静态 2 弹幕 + LLM 1 弹幕
  + 2 条日志」叠加;现在改成**每次只有 1 条**,LLM 那句到了就**替换**静态(弹幕按 `groupId` 清旧
  补新 + 淡出过渡,日志按受控 id 原地替换),不叠加。LLM 失败则静态留着。

## v6.71 — 2026-06-09 · 打磨:表情立绘烤进导出的战报 PNG

补上 v6.70 留的尾巴 —— 复盘屏幕上有立绘,但**导出的分享 PNG**还是 emoji。这下也烤进去了。

- **share card 复盘行画立绘**(`utils/shareCard.ts`):导出前**尽力预加载**复盘前 5 行的 AI 表情
  立绘(惊恐/委屈),`drawImage` 圆角裁切进每行;加载用 `loadImageSafe`(跨域匿名 + 2.5s 超时),
  失败/超时就回退 emoji,导出永不卡死、永不污染 canvas。每行布局右移给立绘让位。
- 验证:经 dev 模块图直接 `generateShareCard` 出图,`toBlob` 成功(CORS 不污染),立绘已栅格进
  PNG,自包含可分享。

## v6.70 — 2026-06-09 · 吐槽念出来 + 立绘进复盘 + 立绘出场音效

裁员演出再补三处:声音 + 复盘 + 出场。测试 386 不变(纯展示/音频层)。

- **群众吐槽接 TTS 念出来**(经典局):LLM 那句拉到后,用浏览器 `speechSynthesis` 以"吃瓜路人
  音"(略快略高)念出来,静音(`isSfxMuted`)时不念。**只在经典局开**——沉浸局的 AI 鼠本就用浏览器
  TTS 配音,群众再插嘴会打断鼠说话,故沉浸局只保留弹幕不念。
- **立绘进 HighlightReel 复盘**:终局战报的「复盘」时间线里,每个被裁的鼠前面补一张 AI 表情立绘
  (惊恐/委屈缩略图,emoji 兜底),一眼认出谁先下岗。导出的分享 PNG 仍走 emoji 自包含,便携不变。
- **立绘出场音效**(`sfx.playReveal`):立绘弹出的瞬间(~150ms)叠一声"啵"——kill→惊恐上扬"啊!"
  + 气声,vote→委屈下行小号呜咽(迷你 sad-trombone),音量压低只当点缀,不抢 kill/vote 主音。

## v6.69 — 2026-06-09 · 立绘接 AI 表情图 + LLM 实时吐槽 + 弹幕从工位飘

把裁员演出从"emoji + 静态池"升级成"AI 立绘 + LLM 即兴 + 有指向性的弹幕"。+6 → 386。

- **立绘接真 AI 表情图**(`iconGen` + `EliminationReveal`):新增 6 张 doubao 生成的二次元表情
  立绘 —— **惊恐 ×3(kill)/ 委屈 ×3(vote)**,按鼠名稳定选一张,填进立绘底盘(圆角裁切),
  没生成时 `<Icon>` 自动回退 emoji 大头。`npm run icons:regen -- expr_*` 本地生成(icons 目录 gitignore)。
- **吐槽接 LLM 实时生成**(`reactionFlavor.ts` + `POST /api/reaction/line`):被裁瞬间把当局上下文
  (谁、什么身份、什么性格)喂给 FIRED_HR_MODEL 链路,生成一句**结合剧情**的群众吐槽(如
  "数据分析师都被投票,难道我们都成了'数据'的一部分?");超时/失败回退 shared 静态池。
  即时先飘静态那条,LLM 那句拉到再追加,体验不卡。纯 prompt/收口/兜底 6 测试。
- **弹幕从被裁工位飘出**(`GameMap.onPositions` + `ReactionDanmaku.origin`):GameMap 在 RAF 里
  节流上报每只鼠的归一化屏幕坐标(写 ref 不触发重渲染),经典局的弹幕就从那只鼠的工位**冒出来 +
  上飘**,而不是随机车道(沉浸局圆桌布局仍横向飘)。

## v6.68 — 2026-06-09 · 群众吐槽弹幕飘地图 + 沉浸局演出对齐

把 v6.67 的群众吐槽从右栏 EVENT LOG 搬上**主战场**,两端演出拉平。测试 380 不变(纯展示层,
复用已测的 reactions 池)。

- **弹幕飘地图**(`components/game/ReactionDanmaku.tsx`):谁被裁 / 被投票出局,就从右往左
  飘一串**吃瓜群众表情包弹幕**(每次 2 条、分车道、错时延、粉色 pill),`pointer-events-none`
  不挡操作,几秒自动清。经典局盖在 `.game-stage`(只飘地图)、沉浸局 `fixed` 飘全屏。
- **沉浸局对齐**:沉浸局也接上群众吐槽弹幕;立绘头像 v6.41 起就已传入,这下两端演出一致
  (立绘弹出 + 群众弹幕 + EVENT LOG 吐槽)。

## v6.67 — 2026-06-09 · 经典局演出强化(被优化立绘弹出 + 群众表情包吐槽)

把"有人被优化"的高光时刻做足节目效果。+7 → 380。

- **被优化角色「表情立绘」弹出**(`EliminationReveal`):裁员/投票出局的大字报上,新增一张
  会**弹跳 + 抖动**的角色立绘 —— 角色大头(优先公司包头像 → 角色绰号 emoji → 事件图标兜底)
  + 左上角刀/票角标 + 右下角表情贴纸(😵/😭)+ 斜盖「已优化 / 已出局」红印章。经典局 vote/kill
  现在也把头像传给立绘。
- **聊天框群众表情包吐槽**(`data/reactions.ts` 纯池 + 7 测试):EVENT LOG 里,谁被优化 / 被投票
  出局 / 被爆料,紧跟一条**吃瓜群众**的阴阳怪气弹幕(`🤡 群众:又一个 KPI 战士光荣下岗`),
  粉色区别于正经播报。按事件 id 取词(确定性,不抖动)。

## v6.66 — 2026-06-08 · 战绩榜 + 第 4 档 BOSS + 牌局反哺主对局

闯关牌局三件套:战绩进全网榜、加一档满级 BOSS、把牌局接回主对局。+17 → 373。

- **全网战绩榜**(P1):打完自动上报本局(遣散费 / 赔偿档 / 对手 / 职级 / 结局),服务端
  按 userId 留**个人最佳**一条。纯排序层 `negotiation/leaderboard.ts`(`runScore` 遣散费
  主导 → 赔偿档 → 利落度 · `upsertBestRun` · `rankRuns`)+ server `negRunStore.ts` +
  `POST /api/negotiation/score` / `GET /leaderboard`(限流 60/h,userId 截断 8 位)。准备界面加
  「🏆 全网战绩榜」面板 —— 每行可 **📸 重画那局的战绩卡**(晒图入口,复用 v6.65 卡面)。
- **第 4 档 BOSS「🐉 资本本尊」**(P2):满级「劳动法之神」专属,预算 170 / 耐心 6 /
  赔率 ×3.6 —— 出钱的人亲自来,要么 N+6,要么仲裁见。`BOSS_TIERS` 第 4 档,职级门槛 Lv.4。
- **牌局反哺主对局**(P3):主对局(经典 / 沉浸)任一只鼠被裁,旁观席每行加「⚔️ 谈赔偿」——
  跳进闯关牌局**替 TA 谈**。纯桥接 `negotiation/bridge.ts`(按鼠名稳定挑 BOSS + 职级夹取 +
  横幅文案);牌局准备界面读 `?for=` 显示「替「X」找 {BOSS} 谈赔偿」横幅并预选对手。

## v6.65 — 2026-06-08 · 赔偿结算战绩卡(打完一键生成 / 分享 PNG)

闯关玩法线收口:每局打完出一张 1080×1350 竖图战绩卡,一键系统分享 / 下载。+7 → 356。

- **纯文案层**(`negotiation/shareCard.ts`):`buildSettlementCard` 把一局结果摊成卡面
  内容(标题 / 基调 / 数据行 / 一句嘴替),`settlementVibe` 定基调 —— 2N/3N=赢(绿)、
  N+1/认怂还有=平(黄)、掀桌/空手=输(红)。掀桌标题点名「HR 掀桌走仲裁」,认怂 / 没谈成
  各有专属文案。纯函数,7 测试锁死(标题 / 行 / 遗物可选行 / 基调)。
- **canvas 绘制**(client `utils/negotiationShareCard.ts`):深底 + vibe 色径向光晕 + 赔偿档
  巨字(白→vibe 渐变)+ 数据行卡(对手 / 赔偿档 / 用时 / 遗物 / 收获 / 职级)+ 嘴替 +
  品牌脚注;`shareNegotiationCard`(移动端系统分享,不支持自动回退)+ `downloadNegotiationShareCard`。
- **接入**:闯关结算弹层加「📸 生成战绩卡」按钮,用当局 outcome / boss / 遗物 / 奖励 / 职级
  组卡。Playwright 经 dev 模块图直接渲染校验卡面。

## v6.64 — 2026-06-06 · 闯关牌局 局间商店(遗物购买 + 卡牌 deck-building)

把攒的遣散费变成可花的 meta 货币:局间开商店买遗物 / 复制卡 / 升级卡。+10 → 349。

- **纯经济**(`negotiation/shop.ts`):`Loadout`(severance / ownedRelics / extraCopies /
  upgrades)+ `buyRelic`(8,永久拥有)/ `buyCopy`(4,每卡额外份数封顶 2)/ `buyUpgrade`
  (6)+ `buildDeckIds`(解锁卡 × loadout → 这一局的牌列表)。`battle.cardById` 支持
  「id+」**升级版**(力度 +6,名字加 +),无需逐张定义;`baseCardId` 去标记。
- **准备界面**:遗物从「免费随便选」改成「**已买可装备 / 没买花遣散费买(永久)**」;新增
  **卡牌商店**(每张解锁卡可复制 / 升级);开局用 `buildDeckIds` 组牌(含份数 + 升级)。
  `Progress` 持久化扩 ownedRelics / extraCopies / upgrades。
- **测试**:`negotiationShop.test.ts` 10 例(买/复制封顶/升级一次/组牌 + 升级卡解析)。

## v6.63 — 2026-06-06 · 闯关牌局上「牌库抽牌」(roguelike 牌库感)

把牌局从「每回合摊开所有卡」改成真·deck-builder:从牌库抽一手,打牌进弃牌堆,回合
结束弃手重抽,牌库抽空就把弃牌堆洗回来。+12 → 339。

- **抽牌引擎**(`negotiation/deck.ts`,纯):`DeckState`(draw/hand/discard)+
  `initDeck` / `refillHand`(牌库空→洗弃牌堆回来)/ `discardCard` / `discardHand` /
  `shuffle`(Fisher–Yates,可注入 rng)。卡守恒(不丢不重)。
- **牌局接入**:开局用职级解锁的卡起一副牌、抽 5 张起手;打牌进弃牌堆;「结束本回合」
  弃掉剩余手牌 + 重抽;手牌区显示「牌库 N · 弃 N」。手牌是牌库的随机子集 → 每回合
  不一样,筹码 + 抽到什么共同决定能打什么,roguelike 张力上来了。
- **测试**:`negotiationDeck.test.ts` 12 例(洗牌确定性 / 守恒 / 弃牌堆回洗 / 不过抽)。

## v6.62 — 2026-06-06 · 闯关牌局 UI 小图标(图标 sweep 收官)

把牌局 UI 最后一批 emoji 也换成 AI 二次元图,深层界面 emoji→AI 图标 sweep 至此全部完成。

- **14 张新小图**:4 个状态(预算💰 / 耐心😤 / 底气🔥 / 筹码🎟️)+ 10 张话术卡
  (工龄施压 / 劳动法 / 竞业反将 / 情绪施压 / 内部爆料 / 装可怜 / 外部 offer / 录音暗示 /
  仲裁威胁 / 媒体曝光)。`iconGen.ts` ICON_DETAILS + 客户端 `battleStatIcons` /
  `negotiationCardIcons`(key 对齐 shared 卡 id)。
- **NegotiationBattle 接入**:双血条标签 + 出牌成本数字 + 每张手牌名前都换成 `<Icon>`
  (emoji 兜底);Bar 组件加 `icon`/`emoji` 参数。
- `negstat_patience` 首版满屏橙底没抠干净(2.3%)→ 重生一版,14/14 全透明。

## v6.61 — 2026-06-06 · 深层界面图标 sweep 收尾

接 v6.60,把剩余深层页的入口/页头 emoji 也换成 v6.60 已生成的 nav 图标 —— 本轮纯接线、
零新生成:**裁了么 ⚖️ / Premium 👑 / 深夜酒馆 🍺 / 打工人测试 🧠 / 攒局 🎭 / 周年 🎉 /
我的 🪪**,全部走 `<Icon>` 带 emoji 兜底(本地无图自动回退,不崩)。至此首页二级入口 +
主要二/三级界面(占卜/单口/周报/裁了么/Premium/酒馆/测试/攒局/周年/我的)的 headline
图标都是 AI 二次元图。牌局 UI 的预算/耐心/筹码/话术卡小图标留作后续。

## v6.60 — 2026-06-06 · 深层界面图标:emoji → AI 二次元图(第一批)

承接用户反馈「二/三/四级界面默认 emoji 太 low」。`<Icon>` 基建 + 61 图标此前只覆盖
核心对局;这轮给深层界面的入口/页头补一套 nav 图标并接上。

- **9 张新 nav/section 图标**:班味单口 / 班味占卜 / 周报 / 打工人测试 / 攒局 /
  Premium / 深夜酒馆 / 周年 / 我的 —— `iconGen.ts` ICON_DETAILS + 客户端
  `constants/icons.tsx` 的 `navIcons`,doubao-seedream-4-5 生成 + 抠透明,跟头像同二次元
  风。裁了么复用 `mode_fired`。
- **接入深层界面**:首页二级入口 pill(班味占卜 🔮 / 周报 📊)+ 班味占卜卡背大图标
  (7xl 🔮 → AI)+ 班味单口 / 周报页头 EventPill。全部走 `<Icon>` 带 emoji 兜底 ——
  图标缺失(未本地生成)自动回退 emoji,不崩。
- **工具**:`cutout_icon_bg.py` 加 `--only key1,key2`,增量重生只抠新图、不必全量重跑。
- 图标是本地文件(gitignore),刷新即见。其余深层页(Premium / 酒馆 / quiz / squad /
  周年)按同一 `navIcons` 模式后续继续扫。

## v6.59 — 2026-06-06 · 闯关牌局 方案 B(局间成长)+ C(职场遗物)

把单局牌局做成有留存的 roguelite:打完有成长、开局有 build 选择。+14 → 327。

- **方案 B 局间成长**(`negotiation/progression.ts`,纯):职级阶梯 实习生→老油条→
  维权斗士→劳动法之神(经验解锁);BOSS 难度阶梯 HR专员→HRD→CEO(覆盖预算/耐心 +
  rewardMult 赔率递增,按职级解锁);进阶卡解锁(仲裁威胁 L2 / 媒体曝光 L3,本体在
  battle.ts 的 `UNLOCKABLE_CARDS`);`awardFromOutcome` 按赔偿档 × BOSS 倍率发经验 +
  遣散费(掀桌给安慰、认怂打折)。
- **方案 C 职场遗物**(`negotiation/relics.ts`,纯):一次性道具开局选一件,改写规则 ——
  工会卡(+1 筹码回复)/ 录音笔(封印 HR「威胁背调」)/ 大厂 offer(底气×2、耐心−2 的
  豪赌)/ 赔偿计算器(开局削 18 预算)。`applyRelics` 叠加到 initBattle config + 姿态封印
  (`chooseHRStance` 加 `exclude` 参数)。big_offer 不碰预算 —— playCard 会把预算 clamp 到
  BUDGET_MAX,翻倍没意义,改成底气/耐心的纯风险回报。
- **客户端**:`/fired/battle` 加「准备」界面(看职级/经验条/累计遣散费/胜场,选 BOSS +
  选遗物 → 开战),手牌按职级解锁,打完弹结算奖励 + 升职提示,**localStorage 持久化**。
- **测试**:`negotiationMeta.test.ts` 14 例(职级/BOSS/卡解锁/奖励/遗物叠加/姿态封印)。

## v6.58 — 2026-06-06 · 闯关牌局可玩了(LLM 演出 + 客户端 UI)

接着 v6.57 的数值核心,把闯关牌局做成**真能玩**的一局:数值定结果,LLM 配台词。+9 → 313。

- **LLM 演出**(server):新增 `services/negotiationFlavor.ts` —— 每次出牌按「卡 × HR
  当前姿态」的克制关系 + 终局类型组 prompt,走现有 `FIRED_HR_MODEL` 链路实时生成 HR
  那句有戏的台词(被克→四两拨千斤 / 被将军→嘴硬心虚 / 掀桌→撕破脸狠话)。LLM 失败 /
  超时**优雅降级**到确定性兜底台词,断网也能玩。`routes/negotiation.ts` 暴露无状态
  `POST /api/negotiation/hr-line`(按 id 校验卡/姿态 + 限流 120/h)。
- **客户端牌局 UI**(client):新增 `/fired/battle`(`NegotiationBattle.tsx`)—— 直接
  import `shared/negotiation` 跑数值,渲染**手牌**(克制 🔥 / 被挡 🛡 角标)、**双血条**
  (底气/筹码 vs 预算/耐心)、**赔偿阶梯**高亮、出牌后 HR 实时台词、「见好就收」与「掀桌」
  终局弹层。FiredLanding 顶部加「⚔️ 闯关牌局 Beta」入口;纯 chat 谈判保留为「简单模式」。
- **测试**:`negotiationFlavor.test.ts` 9 例(关系判定 / prompt 组装 / 收口 / 兜底,
  纯函数;LLM 调用本身不测以免烧额度)。另给 `LLM_TIMEOUTS` 加 `NEGOTIATION_HR_LINE`(15s)。
- 实测三种出牌真出戏(被克的工龄牌被 HR 用 KPI 顶回、掀桌台词"闹到法院谁都不好看")。

## v6.57 — 2026-06-06 · 「裁了么」闯关牌局 方案 A · 数值核心

把 `docs/FIRED_GAMEPLAY_PROPOSAL.md` 的方案 A(裁员谈判 = 回合制话术牌局)落地第
一步 —— 纯数值核心 + vitest 锁死,先把玩法骨架立住,LLM 台词 + UI 后续接。+21 → 304。

- **新模块 `shared/negotiation/`**(纯函数,无 LLM/引擎依赖,client+server 可共用):
  - `battle.ts`:8 张话术卡(工龄/劳动法/竞业/情绪/爆料/装可怜/offer/录音,各带
    `筹码消耗 + 力度 + 耐心消耗 + 卡类`)× 4 个 HR 姿态(画饼/拖延/甩锅KPI/威胁背调)
    的**克制矩阵**(被克 ×0.5,命中弱点 ×1.5;五种卡类各被恰好一个姿态克制 + 怕)。
    双血条:玩家**底气/筹码** vs HR **预算/耐心**。**赔偿阶梯** `compTierFromBudget`
    (预算 >66=未谈成 / ≤66=N+1 / ≤33=2N / ≤0=3N)。四个不可变 reducer(`playCard` /
    `hrTakeStance` / `endRound` / `settle`)+ 统一终局判定(预算 0→松口 3N / 耐心 0→
    掀桌仲裁归零 / 底气 0→认怂接受当前档)。
  - `sim.ts`:启发式双 AI(`chooseHRStance` 越被逼越下脏招、`chooseEmployeePlan`
    避开被克的卡类、专打 HR 弱点、够本就见好就收防掀桌)+ `simulateBattle` 整局驱动
    (`MAX_ROUNDS` 封顶,可注入 rng → 完全确定可测)。
- **测试**:`negotiationBattle.test.ts` 21 例 —— 克制系数 / 赔偿阶梯阈值 / 四 reducer
  数值与终局 / 整局可终止 + 同种子确定性 + 数值不变量(预算永远 0..100)。
- 现有「纯 chat 自由谈判」不动,后续作为「简单模式」与牌局「闯关模式」并存。

## v6.56 — 2026-06-06 · 内审专员 / 销售冠军 上场(接技能 + preset 轮换)

收掉 roadmap 上"定义了但不上场"的最后两个打工人角色。+4 测试 → 283。

- **内审专员(MEDIUM_CAT)技能**:夜间审一名**已离职(死亡)**员工的档案 → 得知其
  真实阵营。区别于 HR总监(查在世):内审查死人,可回溯确认"那个被裁的到底是不是
  资本家"。首轮无人离职 → 跳过。私密情报进 agent.roleIntel,观众只见一行模糊日志。
- **销售冠军(ADVENTURER_CAT)技能**:人脉广,夜间追踪一名**在世**玩家的行踪 → 得知
  TA 今晚在哪个房间、身边还有谁(同房共处)。谁跟谁扎堆的软线索(如资本家蹲在受害者
  附近)。每轮换一个新目标。
- **preset 轮换**:新增 11 / 12 人 preset —— 内审专员在 11+ 上场,销售冠军在 12 上场;
  客户端开局人数选择器同步扩到 6/8/9/10/11/12。
- **测试**:gameLoop.test 补 4 例(11/12 preset 人数与角色构成 + 内审审死者得阵营 +
  销售追在世逐轮累积)。GameEngine 能力覆盖表同步更新。

用户实测反馈的 4 件事 + 二次代码/图标收尾。+14 测试 → 279。

### #1 — 经典局推进后"报错卡死"修复
- 根因:startGame 主循环无容错。任一阶段(setPhase/runFreeRoam/runDiscussion/
  runVoting/resolveVotes,都碰 LLM/TTS/网络)抛错 → 循环 reject 退出但 `running`
  仍 true、不发 game_over,socketHandler 的 .catch 只 log 不清理 → 全体客户端永久
  卡死。修:循环 + GAME_OVER 包 try/catch/finally(抛错→优雅 game_over+`running=false`
  恒清);.catch 兜底 destroyGame;新增 `crashLog.ts` 把崩溃栈落盘
  `data/engine-crashes.log`(pino 只进 stdout、detached 跑时无留痕 —— 正是当初查不到
  日志的原因),复现可 grep 定位。

### #2 — 沉浸/经典局 AI 头像重复(0 生成)
- 根因:头像按 ROLE 缓存/解析,roster 里普通员工 ×2 → 同脸。修:`assignAvatarKeys`
  纯函数给每人从 23 张池里分唯一 key(优先本角色,重复的取未用 key),
  SerializedPlayer 带 `avatarKey`,GameMap+沉浸圆桌按 avatarKey 解析。不烧 image API。

### #3 — 「裁了么」玩法调研 + 升级方案
- 调研当下爆火机制(roguelike 牌组/meta 进度/遗物/extraction),产出
  `docs/FIRED_GAMEPLAY_PROPOSAL.md`:把纯 chat 谈判升级为回合制话术牌局(方案 A MVP)
  + 局间成长(B)+ 职场遗物(C)。

### #4 — 班味单口「专属吐槽」(个性化生成 + TTS)
- `roastGenerator.ts`(纯 prompt+解析,+7 测试)+ `POST /api/talkshow/roast`
  (限流+安全复用)+ `RoastBooth.tsx`(输入今天的不爽 → AI 嘴替几句阴阳/自嘲金句 →
  逐句 ▶️ TTS 念出来)。挂在 /talkshow 顶部,纯情绪价值。

### #5 — 收尾:头像去重端到端回归 + 图标二次元化 + 图像模型链实测
- **头像重复复发**:用户第二次反馈"还是随机到重复头像"。排查发现 #2 的代码是对的,
  真因是 5 个残留 `tsx --watch` 旧进程绑着旧代码 —— 全部 kill 重启后正常。为防回归,
  补 `gameLoop.test.ts` 端到端 3 测试(createPlayers 全唯一 / 两个普通员工不同脸 /
  getSerializedState 带 avatarKey),+3 → 279。
- **图标"太 low"**:`iconGen.ts` art-direction 升级为二次元 cel-shaded(跟头像同风格)。
- **图像模型链实测重排**:实测代理 `/models` + `/images/generations` —— `flux-schnell`
  已下线(503)、`qwen-image-max` 不在列表、`gemini-2.5-flash-image` 是聊天多模态非 t2i
  (500),`doubao-seedream-4-5-251128` 真出图(~21s)。链改为 seedream-4-5 领衔,
  后续 regen 不再空耗已下线模型的 timeout。
- **图标背景统一抠透明**:seedream 出图背景不统一(彩色渐变 / 暗底 / 纯白底混杂),
  新增 `scripts/cutout_icon_bg.py`(`npm run icons:cutout`)把 61 张统一抠成透明背景:
  按四角颜色自动判别屏障(白色模切边 / 主体),边缘灌水定位背景;无白边、主体直贴
  背景的图用色彩相似度魔棒兜底(容差从小到大扫,取最不糊主体的);连通块面积过滤
  清碎星(环形主体不再被误删);安全闸防止误抠成全透明。另把 `furniture_cctv` 的
  subject 从"一墙监控画面(易被画成满屏带人物)"改成"单体球形监控摄像头",重生后可抠。
  **61/61 全部干净统一为透明背景。**

---

## v6.54 — 2026-06-05 · 🎬 对局回放(服务端持久化 + 时间线回放页)

roadmap 收官:🎬 回放落地(它本身也是 Premium 的"历史回放"权益)。voice/lawyer
经评估**不做**:voice 需 voice-clone 基建、lawyer 是"真人咨询"线下服务非纯代码,
都偏商业化,与"回到核心玩法"取向不符 —— 如实标注不充数。+5 测试 → 265。

### P1 — 服务端持久化 + 读取 API
- 引擎是内存态、game_over 后 ~60s 销毁,/result/:gameId 一直是死占位。新增:
  `shared/replay.ts`(ReplayRecord 类型 + 纯函数 digestReplay / groupTimelineByRound,
  server+client 共用,+5 vitest);`replayStore.ts`(文件存储 capped ring 最近 50 局);
  `routes/replay.ts`(GET /api/replay 列表 digest + GET /api/replay/:gameId 全量);
  socketHandler game_over 钩子存盘(终局 roster + getTimeline),fire-and-forget。

### P2 — 客户端回放页 + 赛后入口
- Result.tsx 改为拉 /api/replay/:gameId,渲染终局信息 + 按轮分组的事件时间线
  (类型图标 🔪🗳️🛡️⚖️🔍🏆)+ "复制回放链接"深链分享;live store 作即时兜底。
  HighlightReel 赛后加"🎬 看完整回放"入口。

### P3 — Premium 回放权益上线 + 诚实收尾
- Premium 🎬 perk 'soon'→'live'。README zh+en roadmap 更新(voice/lawyer 标注暂缓
  原因),vitest 计数 260 → 265。

---

## v6.53 — 2026-06-05 · 补齐会上场的特殊角色技能(法务挡刀 + 数据分析查产出)

延续 v6.52,把**真会上场**的特殊角色技能补完。先做 spawn 审计:其余角色里只有
BODYGUARD(preset 9/10)、VIGILANTE(preset 10)真出现且有侦推价值,故只接这两个;
MEDIUM/ADVENTURER 不在任何 preset(接了是死代码),ENGINEER 是定位向无侦推力。+9 测试 → 260。

### P1 — 法务顾问(BODYGUARD)替身挡刀
- 纯函数 `resolveKillTarget(victim, {protectedId, bodyguardTargetId, bodyguardId,
  bodyguardAlive})` → blocked / intercepted / kill,优先级 工会代表清空 > 法务替死 >
  正常裁。+7 测试(含 法务已死 / 不能替自己 等边界)。
- `GameState.bodyguardTargetId` + resolveNightActions 选护对象 + 私密 intel;kill loop
  重构到 resolveKillTarget,被护目标遇袭 → 法务替死("替 X 挡了一刀")。

### P2 — 数据分析师(VIGILANTE)查 OKR 产出泄底
- 每轮调一人名下 OKR 待办数(tasks.length)作私密 intel。猫有真任务、资本家/摸鱼神
  没有 → 0 待办=可疑"非打工人"软线索;但(区别于侦探硬查身份)分不出资本家 vs 摸鱼神。

### P3 — 角色覆盖诚实标注 + 收尾
- resolveNightActions 头部加技能覆盖表(✅4 接入 / ▪️engineer 定位向 / ▫️medium+adventurer
  不在轮换非 bug)。README zh+en roadmap 更新,vitest 计数 251 → 260。

---

## v6.52 — 2026-06-05 · 核心角色技能落地 + 对局循环测试 + roadmap 收尾

回到核心玩法打磨。特殊角色一直只有"装饰文字"没机制 —— 这轮把社交推理深度补上。+20 测试 → 251。

### P1 — 侦探查身份 + 工会代表保护(夜间技能 + AI 会用)
- ROLE_REGISTRY 给 HR总监/工会代表等写了技能描述("每轮可查身份/保护一人"),
  但 engine 从没实现。落地两个经典角色:
  - `roleAbilities.ts`(纯,+8 测试)选目标(侦探优先没查过的、医生优先护别人)。
  - `resolveNightActions()` 在 post-roam kill 前跑:工会代表(MEDIC_CAT)护一人 →
    `state.protectedPlayerId`,本轮 DOG 暗杀该目标被挡;HR总监(DETECTIVE_CAT)每轮
    查一人 team,逐轮换新目标。
  - AI 会用:查到的身份/保护成私密情报经 `BaseAgent.addRoleIntel` 只注入该 agent
    的发言+投票 prompt(别人看不到),观众端只看到"HR总监查了个人"的模糊 log。
  - 每个 preset(6/8/9/10)都含 detective+medic,所以每局都触发。

### P2 — 核心循环 vitest(投票结算 + 胜负 + 平票)
- 之前 41 个 GameEngine 测试全是构造+leak 检测,胜负/投票机器零覆盖。补 +12:
  resolveVotes(唯一最高票淘汰 / 平票不淘汰 / 鬼票等权破平 / 全 skip)、checkWin
  (猫胜=狗清零 / 狗胜=狗≥猫 / 任务胜 / 未分胜负)、夜间技能解析。

### P3 — README roadmap 收尾
- 「下一步」4 项(Stripe/Sonnet/pack 记忆/Wrapped 邮件)v6.51 已全做,zh+en 勾掉并
  补 v6.52;「下一步」换成真实剩余项。vitest 计数 171 → 251。

---

## v6.51 — 2026-06-05 · pack 跨局记忆 + Squad model A/B + 真 Stripe + Wrapped 邮件订阅

四个路线图大项一轮落地(脚手架级,外部服务 env 驱动)。+28 测试 → 231。

### P1 — 公司主题包 pack 内剧情记忆 (NPC 跨局记仇)
- `packMemoryFormat.ts`(纯)+ `packMemoryStore.ts`(file-backed, cap 5 局,
  keyed by packId)。一局结束把 survivors/eliminated/winner 折进 pack 记忆;
  下一局同 pack 时给每个 NPC 注入"最近一局你被裁了,赢家是资本家阵营"的
  prompt 片段,NPC 跨局记仇/记恩。BaseAgent 加 packMemory 形参。+8 测试。

### P2 — Squad 导演 model A/B harness (+实跑 opus vs sonnet)
- directSquadStory 加 `opts.model` 覆盖;`scripts/squadAb.ts` 同一 roster 跑
  control vs variant,并排打印 + ⚠ 标模板兜底。实跑结论:opus-4-7 与
  sonnet-4-5-20250929 都产出真·5 幕剧,sonnet 旁白更细,质量可换。修正
  .env.example 里不存在的 'claude-sonnet-4-7'(查 GET /v1/models 得真 id)。

### P3 — 真 Stripe Checkout 替换 v1.0 demo (test-mode + 优雅降级)
- `stripeSignature.ts`(纯 webhook 验签,+9 测试)+ `routes/billing.ts`
  (fetch 建 Checkout Session / 验签 webhook / status)+ `billingStore.ts`。
  client `utils/billing.ts` + Premium 接真 checkout,无 STRIPE_SECRET_KEY 时
  回落 demo,不破坏现有默认。永不接触卡号(在 Stripe 托管页输入)。

### P4 — 班味 Wrapped 邮件订阅 (subscribe + 可插拔 sender)
- `emailValidate.ts`(纯,+6)+ `wrappedEmail.ts`(纯 HTML digest 构建,转义防
  注入,+5)+ `subscriberStore.ts` + `emailSender.ts`(console 默认 / Resend
  env-gated)+ `routes/wrapped.ts`。BanweiWrapped 加邮箱订阅输入。无 provider
  key 时只入库不发信。

---

## v6.50 — 2026-06-05 · CHANGELOG 还债 + evidenceParser fuzzy + 班味分享

### P1 — CHANGELOG 补登 v6.42–v6.49 + 修顶部排序
- docs/CHANGELOG.md 停在 v6.40 且顶部 v6.40/41/39 乱序, pre-push hook 的
  `head -1` 误取 v6.40 → 8 个版本欠账且 nag 关不掉. 补 v6.42–v6.49 (按真实
  commit log 写, 非杜撰) + 顶部重排严格降序. hook latest-doc 现正确识别为
  最新版, 检测管线返回空.

### P2 — evidenceParser fuzzy 绰号/转述桥接 (Pass 3)
- `EvidenceRef.kind` 早声明了 'fuzzy' (例子就是"某位说颗粒度的同学") 却从没
  产出. 新增纯函数 `extractEpithetKeywords` 从转述子句挖描述词 (颗粒度/对齐),
  桥接到真说过该词的前序发言者, 产出 kind:'fuzzy'. 切首个「的」防尾词泄漏,
  函数词长词先剥, stopword 去噪保精度. +15 测试 (9 miner + 6 端到端).

### P3 — 班味指数 转发+朋友圈 分享带自定义海报
- banwei page: `wx.showShareMenu` 开 shareAppMessage+shareTimeline;
  `_renderPoster()` 抽出 canvas→tempfile + 预渲染缓存; `onShareAppMessage` +
  新 `onShareTimeline` 均带 imageUrl (复用 1080×1350 海报, 未就绪回落系统
  页面截图).

---

## v6.49 — 2026-06-05 · hook 文档 + SHOTS manifest 测试 + 脚本头统一

### P1 — README 贡献 section 加 pre-push hook 安装/静默说明
- CHANGELOG-nudge 钩子原本只在本文件 v6.29 条目里有载, 新 clone 无从发现.
  README.md / README.en.md 各加 git hooks 小节: `npm run hooks:install` 装,
  `OFFICE_ZOO_SKIP_CHANGELOG_NUDGE=1 git push` 静默.

### P2 — capture_screenshots SHOTS manifest 抽纯函数 + 测试
- 截图清单原内联, 手滑写重文件名会静默覆盖截图. 抽到
  `scripts/lib/shotsManifest.mjs` (SHOTS + validateShots 纯校验), 脚本启动
  fail-fast. +9 vitest 覆盖 file↔url 映射. 179 → 188 测试.

### P3 — 3 个根 .mjs 文件头统一
- capture_screenshots / capture_game_screens / gen-mp-architecture 三种头方言
  统一成 Run/Prereq/Output 三行, 各标 npm 别名 (gen:screenshots / gen:mp-arch).

---

## v6.48 — 2026-06-05 · npm 别名 + scripts/lib 约定

### P1+P2 — gen:mp-arch + gen:screenshots npm 别名
- `gen:mp-arch` → gen-mp-architecture.mjs; `gen:screenshots` → 两个 capture
  脚本串跑. 不用再记完整 node 路径.

### P3 — scripts/lib 约定文档
- scripts/lib/README.md 说明纯函数约定 (无 playwright/fs, 每个配 vitest).
  单模块暂不加 barrel index (3+ 才加).

---

## v6.47 — 2026-06-05 · assertMode vitest + architecture 重生脚本

### P1 — assertMode 逻辑固化成 vitest
- capture 的 mock case 从一次性脚本固化成真 vitest (`scripts/lib/modeMatch.mjs`
  + modeMatch.test.ts, 8 测试覆盖 classic/immersive 双向误标).

### P2 — mp README 路线图更新到 v6.44

### P3 — gen-mp-architecture.mjs 自动重生 about 页架构图
- 从 architecture.svg 渲染 PNG (替手动 Playwright snippet). 960×620 @2×.

---

## v6.46 — 2026-06-05 · assertMode 抽取 + 验证图清理 + mp README

### P1 — 真机 devtools 导入验证 about 页
- 受限于 project.config.json appid 占位 + 本地窗口焦点, 自动化导入做不到;
  如实记录限制 (未伪造通过), 用 WXSS-fidelity HTML 渲染兜底.

### P2 — capture 抽公共 assertMode() helper
- classic + immersive 共用一个 assertMode(page, mode), 观察页面后委托 matchesMode.

### P3 — un-track 一次性验证 preview render
- mp-about-preview 这类一次性验证图 gitignore (assets/screenshots/*-preview.png).

---

## v6.45 — 2026-06-05 · 对称防御 + SVG 留白 + emoji 验证

### P1 — capture 脚本 immersive 加 badge 断言 (对称防御)
- 上一轮只给 classic 加了断言; immersive 也加, 防 classic/immersive 误标.

### P2 — dataflow SVG 底部节点加留白
- viewBox 600→628 + bg rect, 修底部节点贴边. architecture 94px 余量无需改.

### P3 — about 页 emoji 头像渲染验证
- 原生 <text> 渲纯 Unicode emoji, WXSS-fidelity HTML 验证布局正常 (附说明).

---

## v6.44 — 2026-06-05 · 截图修正 + SVG 留白 + 小程序 emoji 头像

### P1 — 经典截图修正 (之前误把 immersive 当 classic)
- 两张截图都带 🎬 沉浸 badge (都是 immersive, classic 从没截到). 根因: classic
  进入键 socket 未连时 disabled + RulesModal 遮罩拦点. 修: socket-wait +
  modal-dismiss + badge 断言. 用户直觉正确, 此前为本人疏漏.

### P2 — sequence SVG 底部文字加留白
- viewBox 560→588 + bg rect, 修底部文字贴边.

### P3 — 公司主题包 emoji 头像展示 + 入口
- about 页加 17 emoji 头像条 + CTA 到 company-pack 编辑页 (web-view).

---

## v6.43 — 2026-06-03 · 真机游戏截图 + README.en 还原 + 小程序架构页

### P1 — Playwright 真机补齐游戏内截图
- 补 classic 2.5D + immersive 截图; README 截图表换成真机 2×3 网格.
  (此轮 classic/immersive 标注有误, v6.44 P1 修正.)

### P2 — README.en.md 同步还原丰富版
- banner / hero GIF / 截图网格 / 营销表 / 动画 SVG, 跟中文版对齐.

### P3 — 小程序技术架构页
- pages/about 原生页引用 architecture.png (widthFix).

### fix — kill flaky packOverride fallback test
- GameEngine.test 用 包-甲/乙/丙 collision-proof 前缀 (原 老王/小张/阿强 与
  AI_NAMES 撞名). gitignore harvester 副产物截图.

---

## v6.42 — 2026-06-03 · 动画 SVG 架构图接入 README + ModelScope

### P1 — 3 张动画 SVG 逐张渲染验证
- architecture / sequence-psywar / dataflow-companypack 用 Playwright 逐张渲染验证.

### P2 — SVG 接入 README + ModelScope
- 替换原静态 mermaid; SMIL 动画 (流动虚线 + animateMotion 数据包) 在 GitHub
  `<img>` 里可播.

---

## v6.41 — 2026-05-30 · HighlightReel avatar + pack 删除 + CHANGELOG 补

### P2 — pack avatar 上 HighlightReel 复盘
- `EliminationLogEntry.avatar`; Classic + Immersive 四处 pushElimination 传
  avatar (并补 Immersive setLastElim 的 v6.40 P2 遗漏). HighlightReel 时间线
  行渲染 emoji 圆徽.

### P4 — 公司主题包 删除功能
- `DELETE /api/company-pack/:packId` owner-only (验 ownerUserId, 区别于 GET
  的 share-token 开放读). CompanyPackEdit "🗑️ 删除" 两段确认按钮. 解决满 5
  上限无法清理. +5 route tests (owner / 403 / 400 / 404 / 删除腾位).

### P3 — CHANGELOG 补 v6.30-v6.40 (本段)
- pre-push hook 长期 nag 关闭.

---

## v6.40 — 2026-05-30 · 收尾 + 公司包/排行榜补强

### P1 — squash red commit 6b20315
- v6.39 P6 那对 commit (red import 错 + hotfix) `git reset --soft` squash
  成单个 green commit, `--force-with-lease` 推送. 远程历史不再含损坏 commit.

### P2 — pack avatar 同步 EliminationReveal
- `EliminationEvent.avatar`; 裁员剧场名字上方加 emoji 圆徽 (队伍色环 + 辉光),
  存活/淘汰两态. Classic 两处 setLastElim 传 `victim?.avatar`.

### P3 — 班味年终 wrapped PNG 导出
- `banweiWrappedCard.ts` 画 1080×1350 (年度人格 hero + 2×2 stat 格 + 成就条),
  BanweiWrapped 加下载按钮. `rgbTriplet()` 处理最低 tier 的 rgba accent.

### P4 — pack leaderboard packId×tribe 交叉测试
- leaderboard.test.ts +5: packId+region (AND) / packId+industry / 空 pack /
  pack 内 score 排序 / 全网 pack+非pack 混算. 12 → 17 leaderboard.

---

## v6.39 — 2026-05-30 · 致谢 + pack avatar + 直接开局 tag + wrapped

### P1+P2 — README/ModelScope AI 开源生态致谢 + Star History
- 致谢从 MiniMax+Qingyun 扩成完整分层 (大模型推理 / 多智能体架构 / 后端实时 /
  前端交互 / 小程序工具链 / 灵感来源) + Star History SVG 嵌入. 新建
  PROMO_MODELSCOPE.md. 清掉 README 尾部 ~240 行重复 garbage.

### P3 — 公司主题包 per-NPC emoji avatar (端到端)
- schema (16 字符 cap) → engine packAvatars 对齐 shuffle → PlayerState/
  SerializedPlayer → GameMap canvas 画 emoji (存活/淘汰两态) → 编辑器 emoji
  `<select>` (18 预设) → 分享页展示. +2 路由测试.

### P4 — 直接开局也带 region/industry 自动 tag
- Landing 开局时缓存 archetype tribe 到 localStorage (lastRegion/lastIndustry),
  `?pack=` 直接开局 session 也能正确 tag 排行榜. BanweiIndexCard 先读缓存,
  profile fetch 覆盖.

### P5 — pack leaderboard 加入榜分享卡 (PNG)
- `packLeaderboardCard.ts` 画 1080×1350 (公司名 + Top10 + 我的行高亮),
  pack-scope 时显示下载按钮.

### P6 — 班味年终 wrapped 回顾
- `BanweiWrapped` 折叠卡, 聚合峰值周/平均/趋势/命中率/成就进度 + 年度班味人格
  标签, Spotify-Wrapped 风. (注: 首版 import 错 getUnlockedCount, v6.40 P1
  squash 修正.)

---

## v6.38 — 2026-05-30 · 公司包深化 + 测试补强

### P1 — packOverride engine 专项单测
- GameEngine.test.ts +6: 名字覆盖 / 太小回落 / 唯一性 / 平衡不变 / personality
  hint 生效 / 无效 hint 忽略. 26 → 32 GameEngine.

### P2 — pack role hint 软偏好 + personality desync 修复
- DESYNC FIX: createPlayers 改为整 NPC 元组一起 shuffle (修 name↔personality
  错位 bug, v6.37 P4 留下的). ROLE_HINT_TEAM_LEAN: 管理层→dog / 打工人岗→cat,
  `assignRolesWithTeamLean()` 两段贪心重分配, 不破坏阵营平衡. +3 tests.

### P3 — pack 分享链接 + 一键导入
- CompanyPackView 只读页 (packId 是 share token, GET 开放). 🔗 分享 copy
  link / 🎮 直接开局 (`?pack=`) / 📥 存成副本. 修正 personality 下拉 (v6.37
  用了臆造 id, 校正成真 8 枚举值).

### P4 — pack-scoped 排行榜
- banwei snapshot 记 lastPackId (clampPackId 12-hex), leaderboard `?packId=`
  过滤, LeaderboardPanel "🏢 只看本公司同事 Top" 切换. +3 tests.

---

## v6.37 — 2026-05-29 · 排行榜深化 + 公司主题包新支线

### P1 — leaderboard region/industry filter
- Snapshot 加 tribe tags (clampTribe 校验 KNOWN_REGIONS/INDUSTRIES),
  `?region=&industry=` AND 过滤. BanweiIndexCard 从 archetype 自动带 tribe,
  LeaderboardPanel 12 chips 筛选. +7 leaderboard tests.

### P2 — 班味周存档 sparkline + 年最佳周
- `BanweiHistoryPanel` 读 12 周 history, 纯 SVG sparkline (无 recharts), 金色
  光晕标最高周, `<title>` tooltip.

### P3 — 公司主题包 schema + server 持久化
- `routes/companyPack.ts` POST/GET/mine, atomic rename, 6-12 NPC, 每用户 5 包
  上限, owner 校验, 名字唯一. `getCompanyPackById` 引擎 accessor (深拷贝).
  +14 tests.

### P4 — 公司主题包 edit 表单 + Landing 入口 + engine 集成
- `/company-pack/edit` 6-12 行表单, Landing chip picker, `game:create` 带
  companyPackId, `createPlayers` packOverride 覆盖名单 (fail-open).

---

## v6.36 — 2026-05-29 · 数学验证 + Canvas 可测 + 🔥 badge + 排行榜

### P1 — weightedSample 数学 sanity test
- 导出 engine 加权采样 helper, +6 统计护栏 (uniform / biased 3.5x / 无重复 /
  clamp / 零权重). 26 → 32 GameEngine.

### P2 — 小程序 paintBanwei 抽纯函数 + 9 tests
- utils/banweiPaint.js (CommonJS) + MockCtx recording 测试, createRequire
  shim 桥接 ESM/CJS. +9 miniprogram.

### P3 — GameMap 🔥 热门 badge
- roster_created 加 hotNames → `game:hot_names` → useHotNames → 头像左上 amber
  脉冲徽, 跟 v6.22 👻 dot 镜像. 闭合 hot-quote 提名回路.

### P4 — 7-day spectator leaderboard
- `GET /api/leaderboard/banwei` 跨用户 Top-10, userId 8-char 截断 (隐私),
  `LeaderboardPanel` 挂 Profile, 🥇🥈🥉 + 我的行高亮. +6 tests.

---

## v6.35 — 2026-05-28 · 小程序海报 + 表单 + 飞书化 + 鼠人 bias

### P1 — 小程序 Banwei Canvas 海报
- banwei page Canvas 2D 画班味海报 (score badge + 5 轴雷达 + WoW row).

### P2 — 小程序 HotQuoteSubmit 原生表单页
- hot-quotes page 原生 textarea + 提交, 接 `/api/hot-quotes`.

### P3 — PROMO_MODELSCOPE.md 飞书化
- docs/PROMO_MODELSCOPE.md 表格化重写 ("这是什么" + 5 痛点 vs 5 解法).

### P4 — README mermaid render probe
- 验证 flowchart + sequenceDiagram GitHub 原生渲染.

### P5 — 鼠人 weekly bias (hot quotes 提名)
- getRecentNominationCounts 子串提名计数 → weightedSample 权重 (1 + 0.5×min
  (mentions,5), cap 3.5x). 跨观众金句 → 游戏世界回路.

---

## v6.34 — 2026-05-28 · 去攻击性 + 飞书化 + 架构图 + 小程序脚手架

### P1 — 文案去"骂老板" → 职场牛马自嘲
- 红框 "AI 替你狠狠骂老板" → 自嘲向 "AI 鼠人替你拥抱变化".

### P2 — 架构图 mermaid 专业化
- README flowchart (Client/Server/LLM/Storage 分层) + sequenceDiagram
  (PSYWAR 心理战闭环).

### P3 — 产品介绍飞书化重写
- "这是什么" 表格 + "凭什么花你 3 分钟" 痛点对照.

### P4 — 微信小程序端脚手架
- packages/miniprogram glass-easel runtime, landing/banwei/hot-quotes/
  profile/anniversary 5 page + web-view 包装.

---

## v6.33 — 2026-05-28 · Stats/Banwei probe + cooldown bug + 持久化 + 海报 + 金句池

### P1 — Stats + Banwei panel probe
- Playwright 截 StatsOverviewPanel + BanweiIndexCard.

### P2 — cooldown ring 文档审视 + 时序 bug 修
- PSYWAR cooldown ring SVG 倒计时时序修正.

### P3 — 班味指数 share card PNG
- `banweiShareCard.ts` 1080×1350 (score badge + 5 轴雷达 + WoW).

### P4 — 班味金句池 spectator-curated (新)
- `routes/hotQuotes.ts` 观众投稿金句池, FIFO 200, 每用户 5/周, 注入下一局
  leakedHints.

### P5 — server stats 持久化
- stats.json atomic flush (60s timer + boot load).

---

## v6.32 — 2026-05-27 · stats dashboard + cooldown/achievements probe + 隔离 + 跨周

### P1 — stats dashboard 客户端渲染
- StatsOverviewPanel: 全局 trio + Top5 鼠人 podium + per-user 命中率 gauge.

### P2+P3 — cooldown ring + achievements panel probe
- Playwright 真触发截图.

### P4 — stats.test.ts X-User-Id 隔离
- per-user 计数隔离测试.

### P5 — weekly 班味指数跨周报告
- banwei history WoW delta + 12 周滚动.

---

## v6.31 — 2026-05-27 · achievements probe/触发 + cooldown ring + leakQuote tune + stats 后端

### P1+P2 — achievements probe + 触发点接入
- 12 成就 grid, classic/talkshow/anniversary/duel/profile 触发 hook.

### P3 — PSYWAR cooldown visual ring
- GhostChatPanel SVG ring 倒计时覆盖.

### P4 — leakQuote 进一步 tune audit
- detectLeakQuote 阈值微调 audit.

### P5 — spectator stats 后端聚合
- `routes/stats.ts` 全局 + per-user 聚合.

---

## v6.30 — 2026-05-26 · CHANGELOG backfill + Anniversary probe + rate-limit feedback + achievements + stopword

### P1 — CHANGELOG v6.25-v6.29 backfill
- 补齐 5 版条目.

### P2 — Anniversary probe
- Playwright 截 6-milestone deck.

### P3 — GhostChatPanel rate-limit feedback
- v6.29 P5 rate limit 的 client 可视: lockedUntilMs cooldown + sessionLocked
  禁用态.

### P4 — spectator achievements 系统
- localStorage 累积成就 ratchet, 12 成就 + 解锁 toast.

### P5 — detectLeakQuote topic-stopword 去噪
- 高频职场词 stopword 表, 降假阳性.

---

## v6.29 — 2026-05-26 · 周年 mode + rate limit + CHANGELOG hook + onboarding probe

### P1 — RulesModal 3-step deck Playwright probe
- 6 帧 (mobile/desktop × step1/2/3): 进度 dot 跟读, gold "下一页" → "开始"
  CTA, step3 surface PSYWAR ritual (👻/💢/✨), max-w-md modal 居中.
- Visual pass, 无 layout 改动需要.

### P3 + P6 — English leak coverage + typecheck audit
- `GameEngine.test.ts` +3 tests: pure English substring / paraphrase
  / unrelated. Coverage gap (prior fixtures 全 CJK or 混合) 关闭.
- `npm run typecheck` confirmed 零 baseline error (v6.25 P4 后保持).
- 58 → 61 tests.

### P2 — CHANGELOG pre-push git hook (informational)
- `scripts/git-hooks/pre-push` — 解析 `^## v\d+\.\d+` heading, 对比
  git log subjects, 黄色 nudge 未记录版本. 非阻塞.
- `scripts/install-hooks.sh` — idempotent copy 到 `.git/hooks/`.
- `npm run hooks:install` — 一键 setup.
- `OFFICE_ZOO_SKIP_CHANGELOG_NUDGE=1` 静默.
- 首次跑就 surface 真 gap: docs/CHANGELOG.md @ v6.24 vs git @ v6.28-29.

### P5 — PSYWAR server rate limit (5/min, 20/session)
- `socketHandler` `game:psy_war_leak` 加 per-socket 滑动窗口: ≤ 5 /
  60s + ≤ 20 / session. Closure-scoped state, 自动随 disconnect cleanup.
- Reject emit `game:psy_war_rate_limited` { reason: 'window_cap' |
  'session_cap', retryAfterMs }.
- Classic event log surface: ⏳ 等 N s / ⛔ 本场配额用完.

### P4 — 周年纪念 anniversary mode (`/anniversary`)
- 新 route, 6-milestone time capsule deck (v6.8 IP 反差萌 / v6.16 选秀
  / v6.21 摸鱼 / v6.22 吐槽群 / v6.25-27 PSYWAR / v6.28 基础设施).
- Per-card accent color seep: aurora bg + border + CTA gradient 同色.
- 进度 dot 可点跳, ← → 键盘 nav. EventPill 顶 "v6 周年回顾 · 28 轮".
- Landing 加 gold "🎉 v6 周年回顾 · 28 轮 →" chip 邻 rose 投票 chip.
- 用作社交分享 landing (bit-058 talkshow 已引用 OFFICE ZOO IP, 闭环).

---

## v6.28 — 2026-05-26 · 9-player picker + CHANGELOG 自动化 + FP audit + mobile probe + onboarding deck

### P4 — Landing PLAYER_COUNTS 加 9
- v6.27 P1 已备 ROLE_PRESETS[9] 但 picker 还是 [6, 8, 10]. 现 [6, 8, 9, 10].

### P3 — git-cliff CHANGELOG 自动化骨架
- `cliff.toml` parser `^v(\d+\.\d+) P\d+:` 按 minor 自动 group.
- `npm run changelog` → `/tmp/cliff-unreleased.md` (审后人工 splice).
- `npm run changelog:full` → `docs/CHANGELOG.auto.md` (regen, NOT 主源).

### P2 — detectLeakQuote 假阳性 audit (baseline 1.60%)
- `leakQuoteAudit.test.ts`: 50 fixture speeches × 10 unrelated hints
  = 500 pair, 期望 fp < 5%. **实测 baseline 1.60% (8/500)**, 其中 2/8
  是 borderline-legit. 30% Jaccard threshold 经验证良好.
- 56 → 58 tests.

### P1 — mobile 响应式 Playwright 系统截图
- 6 routes (Landing / Talkshow / Profile / WeeklyMe / Fired /
  CharacterVotes) × 390×844, **零 horizontal overflow** ✓.
- v6.25 P2 mobile CSS pass 真生效.

### P5 — RulesModal → 3-step swipe deck
- 250-LOC 长 scroll → 3 step deck (模式 / 阵营+循环 / 新功能 v6.x).
- 进度 dot click-to-jump, ← → 键盘 nav, Skip 单独.
- Step 3 surface PSYWAR ritual (战术 @ + ✨) 给新手知情.

---

## v6.27 — 2026-05-26 · ROLE_PRESETS[9] + ✨ jump + 命中率 + token Jaccard + talkshow 内容

### P1 — ROLE_PRESETS[9] 补完
- 9-player preset: 6 cat + 2 dog + 1 neutral. v6.26 P2 抓的 latent
  crash bug 闭环. +1 test.

### P3 — ✨ chip jump-to-speech
- GhostChatPanel ✨ "AI 引用了" 变 button. Click 滚 SpeechHistory 对应
  bubble + 1.5s 金光闪. djb2 text-hash 锚 (player-id 不够唯一).

### P4 — Profile MyLeaksPanel 引用统计
- `utils/leakStats.ts` localStorage `office-zoo.leaks.stats` (anonymous-
  friendly, 50-entry FIFO, schema versioned).
- 3 stat boxes (已提交 / AI 引用 / 命中率 % 色阶分级) + 最近 N 条 ✨ 标.
- +10 tests (in-memory Storage shim 绕 jsdom).

### P2 — leak quote 高级检测 (token Jaccard)
- 混合 tier-1 4-char substring + tier-2 token Jaccard ≥30%. CJK bigram +
  ASCII alnum runs, stop tokens drop.
- 抓 paraphrase 不再漏. +5 tests.

### P5 — talkshow +8 AI 主题 bits (bit-051 ~ bit-058)
- LLM-时代办公室困扰: AI 替我写周报 / Cursor 提 PR 我背锅 / AI 帮我
  裁同事. bit-058 meta self-ref 把 OFFICE ZOO IP 织进 talkshow narrative.
- SEED_SCRIPTS 50 → 58.

---

## v6.26 — 2026-05-25 · 真 crash 抓 + CHANGELOG backfill + archetype hook 验证 + GameEngine test + AI 引用闭环

### P5 — EliminationReveal Playwright probe
- **抓真 React-tree crash**: v6.23 P4 `<>...</>` Fragment 包 sibling
  AnimatePresence 触发时整树 unmount (rootChildren 1 → 0). 改
  `<div className="contents">` 解决.
- DEV-only `window.__triggerMockElim` 给 probe 用 (tree-shaken in prod).

### P4 — CHANGELOG v6.7-v6.20 backfill (14 versions)
- 填 "v6.7 brand systematization" 到 "v6.20 Duel 完善" 14 个版本 entries.
- 倒序排好 (latest on top), 每版本 P-iterations bullet 列.

### P3 — archetypeEvolution 3 hook 验证
- TODO comments stale — squad-end / talkshow-create / pack-complete
  全 v2.0.1+ 已 wire (`squadHandler.ts:292` / `talkshow.ts:319` /
  `fired.ts:1050`). 文档化具体 file:line.

### P2 — +16 tests (34 total)
- `GameEngine.test.ts` +11: ctor / players / pushLeakedHint / ghostVotes.
- `idleMoments.furniture.test.ts` +5: coffee_machine ☕ 偏置 / printer /
  sofa / 老板办公室 furniture wins room / 茶水间 vibe.
- **顺手抓 ROLE_PRESETS[9] 不存在的 latent bug** (v6.27 P1 修).

### P1 — AI 引用 leak 检测 + 高亮链路
- `GameEngine.detectLeakQuote` 4-char sliding 子串检测.
- 新 event `game:leak_quoted` { hintText, byPlayerId, byPlayerName,
  speechText }.
- GhostChatPanel badge 升级 👂 → ✨, SpeechHistory bubble 加 ✨ chip.
- 闭 PSYWAR 反馈环: 提交 → 听到 → 引用.

---

## v6.25 — 2026-05-25 · PSYWAR + onboarding + mobile + i18n key + dev hook + 测试骨架 + CHANGELOG initial + typecheck cleanup

### P1 — PSYWAR 升级真影响 AI
- `BaseAgent.generateSpeech` prompt 注入"[匿名前同事爆料]" — 最多
  3 条最近 leakedHints. 真改变 AI 行为, 不再纯 ritual.
- 新 `socket.on('game:psy_war_leak')` → `engine.pushLeakedHint(text)`.
- `pushLeakedHint` FIFO cap 5 + 80-char clamp + emit `leak_acked`.
- GhostChatPanel 加 👂 "AI 听到了" badge (ackedTexts set).

### P2 — 系统性 mobile 响应式
- GameMap canvas + GhostChatPanel + Classic 主布局加 sm: 断点.
- 触摸目标 ≥ 44×44 px, 文字 ≥ 12 px, viewport 注 viewport meta tag.

### P3 — CHANGELOG 补 v6.21-v6.24 (initial)
- 4 个版本 entries 加在 v6.6.2 上方. 维持 latest-on-top.

### P4 — typecheck 干净
- 修 pre-existing baseline: pino overload + requestId @ts-expect-error
  unused + b2b/fired/characters routes union mismatch. **0 error** 跨
  server / client / shared.

### P5 — EliminationReveal 新员工加 avatar
- pickNewHire 返 name + realName. CHARACTERS shared lookup → avatar
  URL fallback emoji '🎉'. 圆形 42×42 avatar 绿环 + 名字 + tagline.

### P6 — GhostChatPanel 加自定义 @ textarea
- 8 preset 之外加 textarea (≤60 字 optional). 自定义存在用自定义,
  没就用 preset. 完全 user agency.

### P7 — 测试基础设施骨架 (vitest)
- vitest.config.ts + 18 initial tests (pickLastWords 8 personalities /
  pickNewHire / pickEmoteForPlayer 基础). `npm test` / `test:watch`.

### P8 — localStorage 旧 office-arena.* → office-zoo.* 一次性迁移
- `utils/lsMigrate.ts` startup hook, 6 known keys (sfx.muted /
  prediction-stats / pick.* / seen-rules / 其他). 标记 'office-zoo.
  lsmigrated.v1' = '1' 防重跑.

---

## v6.24 — 2026-05-25 · personality 数据流硬化 + 鬼魂 vote 实时流 + README banner v2

### P1 — server attaches personality to kill / vote_result events
- `GameEngine.emit('kill', { ..., victimPersonality })` +
  `emit('vote_result', { ..., eliminatedPersonality })` — server 直传
  personality, client 不再依赖 `players.find` (race-prone).
- `socketHandler` 透传 + `shared/types/events.ts` 加可选字段.
- 实测 dev hook 验证: 9/9 鼠人 personality 全有, lastWords 现在 100%
  走 personality pool, GENERIC fallback 只剩"agent 无人格"罕见情形.
- Classic + Immersive `vote_result` / `game:kill` handler 改成 event-first
  读 `data.{eliminatedPersonality,victimPersonality}`, fallback `players.find`.

### P2 — 鬼魂联盟 vote 实时累加
- 新 socket event `game:ghost_vote_cast` (per-ghost real-time emit).
- `GameEngine` voting phase 每个鬼魂投完票即 emit, 不再 batch 到
  vote_result.
- `gameStore.mergeGhostVote(ghostId, target)` action 增量 merge.
- Classic + Immersive 新 handler `'game:ghost_vote_cast'` 调用 merge.
- 投票 phase 进入时 `setGhostVotes({})` 清上轮 tally.
- GameMap 紫色 👻N dots 现在投票时一只一只亮, 不再 batch 跳出.

### P3 — 入职反衬用真 squad 池
- `lastWords.ts`: SQUAD_NAMES (20 名镜像 server AI_NAMES pool) +
  HIRE_PREFIXES ['实习生','应届生','外包同学','校招生','试用期','替补'].
- `pickNewHire(seed, activeNames?)` — 优先抽 SQUAD_NAMES 里 active
  没占用的, 加前缀 → "实习生 Tony"; 90%+ pool 占用时 fallback 原 10
  名 NEW_HIRE_NAMES.
- EliminationReveal 加 `activeNames` prop, Classic + Immersive 喂
  `players.map(p => p.name)`.

### P4 — README banner v2 (字更大 + 干净双 tagline)
- 新 `assets/brand/logo-readme-banner.png` (1280×720):
  - Arial Black 108pt OFFICE ZOO gold→amber gradient + drop shadow
  - CN tagline "班味剧场 · 0 点的写字楼" (gold-soft)
  - EN tagline "Midnight Workplace Soap Opera" (muted pink)
- README.md + README.en.md 顶 img src 切换.
- BRAND_GUIDE.md §1 标注 v1 archived / v2 currently shipping.

---

## v6.23 — 2026-05-24 · brand + duel + 鬼魂战术 + 裁员剧场化

### P1 — alpha-keyed logo-mark-transparent.png
- PIL 抠掉 mark-only-art 的 solid violet bg → 透明 PNG.
- 用作 die-cut sticker / monogram / 单色印刷的源.

### P2 — 1v1 duel rematch (/duel/new?rematch=<duelId>)
- VoteDuel 加 `useSearchParams` 读 ?rematch=, fetch 旧 duel.
- CreateView 加 rematchId / myId props, 拉旧 ballot (host or guest
  side, 看当前 user 是哪边) 作 initialPicks prefill.
- 紫色 banner "↻ 已复用你上次对 [opponent] 的 ballot" — user 可继续微调.
- MyDuelsPanel 的 "↻ 再约" 孤儿 button 现在可工作 (route 一直能 match
  `:id` = 'new', 缺的只是 query param 处理).

### P3 — 鬼魂 @活人 战术按钮
- GhostChatPanel footer 加 "战术 @" 按钮 → popover 选活人 + 选 8 个
  preset 心理战话术 (`{target}` token 替换).
- 最近一个鬼魂 "说出" 这句话; 注入为 violet rim + dashed border +
  "💢 战术" tag 的特殊 bubble.
- alivePlayers prop 从 Classic 传 (server 不改).
- 纯 UI ritual — AI 不读 (v6.25 P1 升级为 AI 真读).

### P4 — 裁员瞬间剧场化
- 新 `lastWords.ts` (200 LOC):
  - LAST_WORDS_POOL — 8 personality × 3 句 personality-driven 离别赠言.
  - NEW_HIRE_NAMES + NEW_HIRE_TAGLINES — comedic 入职反衬 pool.
  - pickLastWords(personality, seed) + pickNewHire(seed) — 确定性.
- EliminationReveal 加:
  - 离别赠言 quote block — center card 内 italic gold-soft "「XXX」".
  - 班味物件 drop particles — 🪪/📦/📄/☕/🧷/📎 从顶部落下 (gravity
    curve + horizontal drift + rotation).
  - 新员工入职反衬 phase 2 — main reveal dismiss 后 200ms 触发 bottom
    toast "🎉 HR 系统 · 新员工入职 · Welcome aboard, [name]!" 持 2.2s.
- EliminationEvent 加 personality 字段; Classic + Immersive 喂
  `victim?.personality` (v6.24 P1 升级为 server event payload 直传).

---

## v6.22 — 2026-05-24 · 前同事吐槽群 (GhostChatPanel + GameMap 鬼魂 vote dot)

### 新组件 GhostChatPanel (260 LOC)
- 右下角浮动 pill `👻 前同事吐槽群 · N` (带未读 badge + pulse).
- 展开为 320×380 IM 风 chat: 头像 + 名字 (team 色) + bubble + HH:MM.
- 自动滚到底; 用户上滑读 history 时停止 hijack.
- Welcome reaction 模板 — 新鬼魂入群时, 前一鬼魂自动 +1 句"欢迎进群"
  / "终于不孤单了" (10 句池, 确定性 hash); 纯 client side, 0 LLM cost.

### GameMap 鬼魂 vote dot
- ghostVoteTallyRef 重算 (Object.values(ghostVotes) → target 计数).
- 紫色 "👻N" badge 在被指认活人 sprite 右上方 (sx+16, sy-16) 带 pulse
  halo (sin(tSec*3.9)*0.09).
- 单票画 "👻", 多票画 "👻N" (N 金色).

### gameStore
- 新 selector `useGhostVotes` + action `setGhostVotes`.
- Classic vote_result handler 加 `setGhostVotes(data.ghostVotes)` 即时
  灌进 store (不等下一 state snapshot).
- Dev hook `window.__officeZooStore` (DEV-only, Vite 生产 tree-shake)
  给 Playwright probe 注入 mock 数据用.

### Classic.tsx 挂载
- 新组件挂在 GameMap container 内, 右下角. ghostComments + avatarUrls
  + alivePlayers (v6.23 P3 加) 全部 prop.

Server: 零改动 — 复用已有 `generateGhostComment` + `generateGhostVote`.

---

## v6.21 — 2026-05-24 · GameMap 摸鱼 micro-moment (emoji bubble engine)

### 新文件 idleMoments.ts (170 LOC, 纯逻辑)
- 每只活鼠头顶每 ~10s 飘 ~4s 一个 20×20 gold-rim 紫底气泡, 一个 emoji.
- emoji 池按 activity × room × nearest furniture 加权:
  - **activity** (server-driven `activity.kind`): idle → 🥱💤📱☕🐟,
    work → 💢⌨️📞🆘, chat → 💬👀🙄, sneak → 🤫🐍🕵️,
    meeting → 😴🥱📝, commute → 🚶☕📱.
  - **room vibe modifier**: 老板办公室 → 😨🫣, 茶水间 → ☕🍵,
    监控室 → 👁️, 文印室 → 📠.
  - **furniture proximity boost** (≤70px 屏幕距): coffee_machine → ☕,
    printer → 📠, cctv → 👁️, sofa → 💤.
- furniture > room (近源胜) — 路过咖啡机就 ☕ 而不是房间的 😨.

### Stagger
- 9 鼠 hash(playerId) % SLOT_SEC 错峰, 任何时刻只 ~3 bubble 同时可见,
  不再 all-or-none strobe.

### GameMap.tsx 集成
- Sprite 绘制循环加 nearest furniture 检测 + pickEmoteForPlayer 调用 +
  rounded-rect bubble + speech tail + emoji glyph.
- 系统 emoji font cascade (Apple/Segoe/Noto) 不打包字体.
- Position sy-50 在 name pill (sy-37..sy-22) 上方, tail 下扎"speech from".

Server: 零改动.

---

## v6.20 — 2026-05-23 · Duel 完善 — spectator + share PNG

- **P1** spectator 视角修 — guest view 看 host ballot 时不再误显 "你的"
  picks. **P3** MyDuels Profile panel — `/profile/me` 加最近 duel 列表
  (host/guest 角色 + 比分 + "↻ 再约" — 实际 rematch 在 v6.23 P2 补).
- **P2** Duel 加 1080×1350 share PNG (第 6 个 share card) — `duelShareCard.ts`,
  完整 ballot 对比 + 比分 + EventPill 顶, 一键复制 / 下载.

---

## v6.19 — 2026-05-23 · Duel polish + 斗投 MVP

- **P1** WaitingHost 加 5s polling for guest join, OS 原生 share + 大成功
  动画 (拷贝 link 时绿色 flash + sfx).
- **P2** 斗投 MVP leaderboard — `/character-votes` 顶部 endpoint, "本周
  押中之王" 榜.

---

## v6.18 — 2026-05-23 · 双人 1v1 投票 duel

- **P3** 主体 — `/duel/new` 创建 + `/duel/:id` 加入. ballot size 3 (rat
  + personality 各 3), 实时对比谁押中 weekly leader 多. `BallotPicker` +
  `WaitingHost` + 完整 join 流.
- **P1** `/character-votes` 加 "过去 4 周霸榜" timeline matrix (12 rat ×
  4 周热力图).
- **P2** PersonaCard 头像旁 "本周 dominant" 小标 (sync-cached, 不打开
  popover 就能看).

---

## v6.17 — 2026-05-23 · 角色投票全局化

- **P1** `/character-votes` 全网投票排行榜页 — 鼠人 personality 选秀的
  外面板. Landing 加 "discover" chip 引流.
- **P2+P3** Vote modal 加 4 周 winner 历史回看 + Profile MyBallotsPanel.

---

## v6.16 — 2026-05-23 · 鼠人选秀 P-iterations

- **P1** 鼠人选秀 — 用户每周投票决定 next-week personality bias (game
  engine `assignPersonalities` 加 weekly winner override 50% 偏置).
- **P2** PERSONALITY_LABELS 提取到 `client/constants/personalityLabels.ts`
  (8 personality × label/emoji/color/icon).
- **P3** SquadHistory 挂 SquadMemberCard — 2 处 member 列表都可 hover
  popover.

---

## v6.15 — 2026-05-23 · TopRats + Squad + Talkshow + Daily

- **P1** TopRatsPanel SVG 30 天趋势图 (stacked area).
- **P2** SquadBuddiesPanel — Profile 加 "你常和谁组队" 可视化.
- **P3** Talkshow grid 加 inline UGC 卡 (每 5 AI 段插 1 用户投稿, 真假
  混排).
- **P4** Daily challenge 加 "今日鼠人主角" 联动 badge.

---

## v6.14 — 2026-05-22 · Landing daily featured rat + UGC carousel

- Landing 加 "今日鼠人聚光灯" — DailyRatSpotlight 选 1 鼠 + 3 段语录.
- approved UGC carousel — 通过 maker 审核的段子轮播在 Landing hero 下方.

---

## v6.13 — 2026-05-22 · Result polish + Landing prefetch

- **P3** Result 页加 PersonaCard popover (复用 v6.8 P1 系统).
- **P4** Landing prefetch + OG cache cleanup — 减首屏延迟.

---

## v6.12 — 2026-05-22 · OG 卡 + UGC 闭环

- **P1** UGC 闭环显示 — Profile 加投稿统计 + PersonaCard 引流 ✍️ 编段子.
- **P2** OG per-character PNG — server Playwright pre-render + 磁盘缓存
  (社交链接 unfurl 时拿到角色卡).

---

## v6.11 — 2026-05-22 · spectator + UGC + Maker

- **P1** spectator 趋势 — 30 天 personality 演化 + trend chip.
- **P2** Maker UGC 审核工具 — `/maker` 管理页 + token gate.
- **P3** Squad stats endpoint — SquadMemberCard 填真数据.
- **P4** 角色卡 OG image — 社交 unfurl + deep-link bounce.

---

## v6.10 — 2026-05-22 · spectator tracking + i18n + UGC 桥接

- **P1** spectator tracking — "你看过的鼠人 Top 3" (client-only, localStorage).
- **P2** i18n — 12 角色英文 fallback (CharacterCard.i18n.en) + PersonaCard
  UI 双语.
- **P3** PersonaCard 加 ✍️ 编段子 → Talkshow UGC 同步.
- **P4** PersonaCard 挂 squad mode — 新 SquadMemberCard 桥接.

---

## v6.9 — 2026-05-21 · 单卡分享 + profile 榜 + B2B 预览

- **P-share** 角色单卡 1080×1350 分享 PNG (`utils/characterShareCard.ts`).
- **P-profile** `/profile` 加 "全员鼠人 Top 3" 榜单.
- **P-b2b** B2bEmbed 加 NPC IP 预览带 — 企业 demo 卖点 (展示几个签约
  鼠人头像 + 战绩).

---

## v6.8 — 2026-05-21 · 鼠人 IP 反差萌系统

- **P1** 鼠人花名 + 性格卡 — IP 反差萌 (固定 epithet × 随机 personality
  → 反差笑点). 12 名英文 CharacterCard 池 (Tony "Excel 永动机" 等).
  PersonaCard popover 渲染 IP + 本局 personality 组合.
- **P2** Phase transition 过场 + SFX — 米哈游式仪式感
  (PhaseTransitionOverlay + sfx).
- **P3** AI typing idle 微动作 — 8 性格 × 8 动作差异化 (IdleBeat).
- **P4.1** 证据系统 — 讨论引用 chip + jump-to-cited.
- **P4.2** 回合压力 — 真 wave 进度 + 最后窗口红色脉动 + tick SFX.
- **P5** 角色战绩 — characterStatsStore + PersonaCard 填真数据.

---

## v6.7 — 2026-05-23 · brand systematization

- favicon suite — `client/public/favicon.ico` (multi-resolution
  16+32+48) + favicon-16/32/48x.png + apple-touch-icon.png (180) +
  icon-192/512.png + manifest.webmanifest (theme #FFD700, name
  "OFFICE ZOO · 班味剧场"). PIL 生成自 logo-card.png 5★ stigma 源.
- Landing IP — hero wordmark 左加 `<motion.img>` brand-logo.png
  (120-140px clamp + glow ring shadow).
- 3 brand 衍生 — horizontal-banner-twitter.png (16:9 cover) +
  square-avatar-group.png (1024 chibi 头像) + BRAND_GUIDE.md (6 章
  brand 圣经: 核心 / logo 系统 / 色卡 / 字体 / 应用样板 / 衍生).
- 5 处 OFFICE ARENA 旧名洗白 (shareCard / HighlightReel / RulesModal)
  — localStorage key 保留以免丢用户数据 (v6.25 P8 才一次性迁移).
- 间插 brand commits: `fe95a8a` 3 个 logo 变体 (vertical / horizontal /
  mark-only base art) + `b99e5cf` 真字体 wordmark overlay → README ship.

---

## v6.6.2 — 2026-05-23 · 趋势 polish + 双 PNG 分享 + 30 天榜

### Added — Phase A: TrendChart hover tooltip
- `WeeklyMe.tsx` 的 `<TrendChart>` 加 hover overlay:
  - 鼠标 snap to nearest day (invisible rect hit zones, edge zones
    min 8px hit width)
  - 金色虚线 vertical guide + 4 hover dot (带描边对比)
  - tooltip 框: 日期 + "第 N 天 / 起点" + 4 风格累计 + 该日增量 +N
- 实战 verified: 单天数据 hover 显示 "2026-05-23 · 起点 · 🧩3 🎭2 🎩0 💢1"

### Added — Phase D: /preferences 加 recent 30d dominant
- `server/src/routes/weekly.ts`:
  GET /api/weekly/preferences 响应加 `recent` 字段
  - 从 events 过滤最近 30d, 重新 bucket 算 counts → dominantStyle
  - 透传 `differsFromAllTime` 信号 (recentDom != allTimeDom)
- `WeeklyMe.tsx` summary 区加 recent section:
  - "近 30 天 · N 次 · 最近最爱: X" subtitle
  - differsFromAllTime=true 时高亮 "🔄 你最近变了" 玫红 chip
  - 隐藏: recent.total === 0 时不渲染整段

### Added — Phase B: 趋势图 PNG 分享卡
- 新 `client/src/utils/trendShareCard.ts` (~310 行):
  - 1080×1350 IG-portrait 纯 Canvas 2D
  - 米哈游 cosmic 渐变底 + summary box (all-time 大数字 + 近 30d 副 box)
  - 主图 480px 高 chart box: y 轴 3 ticks dashed grid + x 轴日期 +
    4 条 polyline + end-of-line dot + 底部 4 风格 legend with 当前值
  - public API: generate / copy / download / preview-url
- 新 `components/TrendShareCardModal.tsx` (~170 行) — sibling of
  WeeklyShareCardModal 风格
- `WeeklyMe.tsx` 趋势图下方加 "📤 把我的偏好曲线导出 PNG" 主按钮

### Added — Phase C: A/B 对比 PNG 分享卡
- 新 `client/src/utils/abCompareShareCard.ts` (~220 行):
  - 1080×1350 双栏 (PLAIN 左 / BOOSTED 右)
  - BOOSTED 右栏带金色 shimmer 边框 (5★ 角色卡风格)
  - 顶部 EVENT pill: 同事件+同风格+你点赞 N 次
  - 自动 wrap + 长文 ellipsis
- `Weekly.tsx` A/B 对比 modal 内嵌"📋 复制对比图 / 📥 下载对比图"
  按钮 (不另开 modal, 复用现有 compare modal)

### Verified UAT
- ✓ typecheck server / client 0 新 regression
- ✓ /preferences UAT: 6 events 全在 30 天内, recent = all-time,
    differsFromAllTime = false (正确)
- ✓ Visual probe WeeklyMe: 近 30 天 chip + 趋势导出按钮 + SVG chart
    全部渲染对齐
- ✓ Visual hover probe: 金色虚线 + 4 hover dot + tooltip 内容正确

### v6.6.2 体验闭环延伸
```
v6.6.1   累计 bar + SVG trend (静态)
   ↓
v6.6.2   + hover tooltip (交互)
        + 近 30 天 dominant (时间敏感)
        + 趋势 PNG 分享 (viral 出口 1)
        + A/B PNG 分享 (viral 出口 2)
       = 偏好闭环 from "数据可视化" → "数据可分享"
```

---

## v6.6.1 — 2026-05-23 · 趋势图 (events 时间戳记录 + SVG 折线)

### Why
v6.6.0 的 `/weekly/me` 只有"累计 + 当前 dominant"两个数据维度,
缺最初任务里点名要求的**时间趋势**子项 — 原因是 store 只存 running
counts, 没有 event-level timestamps 可绘制 over time。本版本把
schema 升级为 counts + events log, 并加 SVG cumulative line chart。

### Changed — store schema (back-compat)
- `weeklyPreferenceStore.ts`:
  - 旧 shape: `Record<userId, LikeCounts>`
  - 新 shape: `Record<userId, { counts: LikeCounts; events: LikeEvent[] }>`
  - `recordLike` 现在同时 bump counts + push `{style, ts}` 到 events
  - events 上限 500 条/user (≈1.5 年日点击量), 超出 LRU drop oldest
  - **loader 含 back-compat**: 旧 user 自动 wrap 成 new shape, events=[]
    (历史无时间戳粒度, UI 显示"v6.6.1 起开始记录"友好提示)
- 新增 `getEvents(userId)` API — 返回完整 events 数组
- `/api/weekly/preferences` 响应现在含 `events` 字段 (全量传, 单用户
  ≤8 KB)

### Added — Trend chart in /weekly/me
- `WeeklyMe.tsx` 加 `<TrendChart events={prefs.events} />` 子组件 (130 行):
  - 按 UTC calendar day bucket aggregation
  - 算每天每风格 cumulative running total (4 条折线 over time)
  - 50 行纯 SVG (无第三方图表库)
  - y 轴 3-tick + dashed grid · x 轴首/中/尾 3 个 day label
  - end-of-line dot anchor 4 条线终点
  - Legend chips 含当前累计值 (e.g. "🧩 阿里黑话版 · 3")
  - 边界:
    - 单天 → 退化为 4 dot 垂直堆叠 (单 x 位置)
    - 空 events (migrated user) → "📭 还没有时间戳记录" 友好提示

### Verified
- ✓ typecheck server / client 0 新 regression
- ✓ Schema migration: 老用户 wrap 成 new shape, events=[]
- ✓ UAT 6 likes (3 alibaba + 2 pua + 1 direct over 3 秒):
  - counts {alibaba:3, pua:2, posh:0, direct:1} ✓
  - dominantStyle = alibaba ✓
  - 6 events 带 ts 排序正确 ✓
- ✓ Visual probe: trend chart 单天数据正常退化 + legend 显示

### 闭环完成度
```
v6.6.0 + v6.6.1 = self-tuning 完整闭环
  ✅ 点赞反馈 (Weekly ❤ + ⚡ TUNED + tuning chip)
  ✅ 具象证据 (A/B compare modal)
  ✅ 累计可视化 (4 风格 bar chart)
  ✅ 时间趋势 (cumulative SVG line chart, v6.6.1 新加)
  ✅ Forget (Settings 清空按钮)
  ✅ 跨用户聚合 (bar cluster team chemistry)
```

### 用户答复说明 (Honest)
用户在 v6.6.0 后又列了 3 项,实际 2 项已在 v6.6.0 交付 (Forget 全量 +
team chemistry 全量), 1 项部分完成 (历史可视化的累计 + dominant ✓, 时间
趋势 ✗) — v6.6.1 补上 trend chart 缺口。完整 4 task 闭环至此完毕。

---

## v6.6.0 — 2026-05-23 · self-tuning 完整闭环 (forget + A/B + 历史 + 团队)

### Why
v6.5.2 加了 self-tuning, 但缺反向通道 (用户怎么"撤回"偏好), 也没有
"AI 在听你的"具象证据。v6.6 把闭环 5 个 surface 补齐: forget /
A/B 对比 / 历史可视化 / 团队画像 + 跨路由 link。

### Added — Phase A: Forget UI (Settings 加按钮)
- `Settings.tsx` 新增 `<WeeklyPrefsForget />` section:
  - 自动渲染 4 风格 like counts 矩阵 + dominant 高亮
  - 2-step confirm "清空我的周报风格偏好" 按钮
  - 仅当用户已有 ≥ 1 次点赞才渲染整段
  - 后端复用 v6.5.2 已就绪的 `DELETE /api/weekly/preferences`

### Added — Phase C: A/B 对比 endpoint + modal
- `server/src/routes/weekly.ts` 新 `POST /api/weekly/compare`:
  - 输入 {event, style}, 并行生成 boosted (temp 1.0 + 极致化 prompt)
    和 plain (temp 0.85, 中性) 两版
  - 返回 { boosted: { text }, plain: { text }, likesForThisStyle }
- `Weekly.tsx` boosted 卡新增 "🔍 看'你的偏好让 AI 变了多少' · A/B 对比"
  按钮:
  - 点击 → 拉 compare endpoint → 弹 modal 左右双栏对比
  - 左: 🌚 PLAIN (无 boost) / 右: ⚡ BOOSTED (带 boost)
  - 底部 hint "这就是 self-tuning · 截图发圈 #AI在听我的"

### Added — Phase B: /weekly/me 偏好可视化
- 新 `client/src/routes/WeeklyMe.tsx` (165 行) — 路由 `/weekly/me`:
  - 顶部 summary: 总点赞数 + dominant 状态 + 阈值提示
  - 4 风格 bar chart (横向 progress bar + 配色 + dominant 高光)
  - 每行配 byline (颗粒度/拉齐/闭环 等关键词提示)
  - 空状态优雅引导新用户先去 /weekly 点赞
- `App.tsx` 路由 `/weekly/me` 注册 (ABOVE `/weekly` 防 segment 冲突)
- `Weekly.tsx` header EventPill 右侧加 "📊 我的" link 入口

### Added — Phase D: 团队风格画像
- `server/src/routes/bar.ts` 新 `GET /api/bar/cluster/:id/team-style-profile`:
  - 遍历 cluster 所有 participants → 拉 weeklyPreferences counts
  - 聚合: 4 风格累计 + teamDominant + perFriend × dominant
  - 简易 chemistry 一行话生成 (基于风格 set:
    全员同风格 = "信仰一致同事局" / 全员不同 = "互补型团队" /
    主导 + 反骨 = "正在分化")
- `BarClusterShareModal.tsx` 新增 "🎭 团队风格画像" section:
  - PNG 预览上方显示 chemistry 描述句 + 每朋友 dominant chip
  - 仅当 teamTotal > 0 时渲染 (新 cluster 无人点赞自然隐藏)

### Verified UAT
- ✓ typecheck server / client 0 新 regression
- ✓ A/B compare endpoint: 同 event 同 style 返回 boosted + plain 两版
- ✓ team-style-profile endpoint: 3 友 cluster (alibaba+pua+empty)
  返回正确 aggregate + perFriend + chemistry "互补型团队"

### v6.6 闭环总结
```
v6.5.0  生成 4 风格
v6.5.1  PNG 一键拼图分享
v6.5.2  like → boost (server → client 反馈)
v6.6    forget (Settings) + A/B 对比 (具象证据) +
        历史可视化 (/weekly/me) + 团队画像 (bar cluster)
       = 完整 self-tuning 闭环
```

### Files
- 新 3: WeeklyMe.tsx / weeklyPreferenceStore (v6.5.2 已有, 这次复用)
- 改 6: Settings / Weekly / BarClusterShareModal / weekly.ts /
  bar.ts / App.tsx

---

## v6.5.2 — 2026-05-23 · 周报 LLM 风格 self-tuning ("AI 在听你的")

### Why
v6.5.x 周报生成器原本 4 风格固定 temperature 0.85, 用户没有 "下次更
偏向某种风格" 的影响力。v6.5.2 加入 like → preference → 下次 generate
自动 boost 主导风格 的反馈闭环, 让用户有"AI 在听我的"体验。

### Added
- `server/src/services/weeklyPreferenceStore.ts` (95 行):
  - 持久化 per-user × per-style 点赞计数 (4 个 style 各一个 int)
  - `recordLike` 累加, `getCounts` 读, `dominantStyle` 阈值判定
  - 阈值: 总点赞 ≥ 3 才判定 dominance, 避免单次点赞触发
  - 平局时 dominant = null (不偏袒)
  - JSON file 持久化, sibling of squadHistoryStore pattern
- `server/src/routes/weekly.ts`:
  - 新 `POST /api/weekly/like` — 累加点赞 + 返回新 counts + dominant
    (rate-limit 30/min/IP-user)
  - 新 `GET /api/weekly/preferences` — 读用户偏好状态
  - 新 `DELETE /api/weekly/preferences` — 清空 (Forget pattern)
  - **`POST /generate` 改造**:
    - 读用户 X-User-Id → 拉 counts → dominant
    - dominant style 的 LLM call: temperature 0.85 → 1.0,
      system prompt 末尾追加 "用户最爱你这种, 极致化, 不超 250 字"
    - 返回 results 每条带 `boosted: bool` 字段
    - 顶级响应新加 `tuning: { dominantStyle, dominantLabel, totalLikes }`
      或 null
- `client/src/routes/Weekly.tsx`:
  - 每张 result card header 加 ❤ 按钮 (显示当前 like 计数, 点击 +1)
  - boosted style 加金色 "⚡ TUNED" badge
  - 结果区顶部加 "⚡ AI 在听你的 · {label} 已强化" chip (仅 dominant 存在时)
  - empty state "4 种风格预览" 旁加 "你最爱: X · 下次自动强化" hint
  - 启动时从 `/preferences` 拉用户当前偏好

### Verified UAT
```
like × 4 alibaba (uid=u-tuning-uat-001):
  count 1, 2  → dominantStyle: null    (below MIN_TOTAL=3)
  count 3, 4  → dominantStyle: alibaba (boost armed)

generate {event, styles: [alibaba, direct]}:
  tuning: { dominantStyle: 'alibaba', dominantLabel: '阿里黑话版', totalLikes: 4 }
  result[0] alibaba.boosted = true
            text 明显加密:
            "深度打磨...全力以赴...拉齐了各项资源...闭环体验...
             战斗力调动至极致...梳一梳体感与颗粒度..."
  result[1] direct.boosted = false (没被 boost, 跟之前一样)
```

### typecheck
- ✓ server / client 0 新 regression

### v6.5.2 体验意义
原来 generate 是 4 个独立 black box; 现在变成"我反馈 → AI 学习 → 下次
更对路"的闭环。这是把"工具"升级到"个性化助手"的关键体验点, 对 Z 世代
留存影响很大 (类似 TikTok 的 for-you 推荐感)。

---

## v6.5.1 — 2026-05-23 · 周报 PNG 分享卡 + Landing 入口 + PROMO 补段

### Added — Phase A: 周报 PNG 分享卡
- `client/src/utils/weeklyShareCard.ts` (300 行) — 纯 Canvas 2D 渲染
  1080×1350 IG-portrait PNG:
  - 米哈游 cosmic 渐变底 + 顶部金色 EVENT pill + 关键事件大字 box
  - 4 卡 2×2 grid, 每张独立 element color (青/玫红/金/橙) + 5★ shimmer 边框
  - 自动 wrap + 长文 ellipsis 截断
  - public API: `generate / copy / download / preview-url / system-share`
- `client/src/components/WeeklyShareCardModal.tsx` (170 行):
  - sibling of FortuneShareCardModal / BarClusterShareModal
  - 4:5 PNG 预览 + 系统分享 / 复制 / 下载 三按钮 + capability detect
- `Weekly.tsx` 结果区下方加 "📤 4 卡拼成分享图 PNG · 一键发圈" 主按钮
  (粉紫 gradient, 跟"重新生成" 链接区分主次)

### Added — Phase B: Landing 加 v6.5 入口
- Landing.tsx 副玩法 chip 行新增:
  - "📊 周报生成器 · v6.5 NEW ✨" 金色 gradient 按钮
  - 跟 EventPill 同色系 (金 + 紫), 视觉上"主推新版本"等级感强
  - title hint: "1 句关键事件 → 4 风格周报"
- README "副玩法" 行同步:
  ` 📊 **周报生成器 4 风格** (v6.5 新)`

### Added — Phase C: PROMO 文案补 v6.5 段
- `docs/PROMO_COPY.md` 顶部新增 "🔥 v6.5 周报生成器专用文案" 段
  (排在 v6.1 之前, 优先级最高):
  - Twitter / X 中英双版 hook (1 条爆款)
  - 小红书 9 图正文 (含 4 风格实际 LLM 输出对比 + 老板反应注解)
  - 即刻短帖 (含实测输出)
  - V2EX 标题 2 候选
- `docs/PROMO_MODELSCOPE.md` 顶部新增 "🔥 v6.5 周报生成器主推 Hook":
  - Hook 3 行 + 三句话讲清楚
- `docs/LAUNCH_SUBMISSION_PACK.md` §1.2 tagline:
  - 新增首选: "AI weekly-report generator — one sentence, four corporate voices."
  - 老 v6.4 tagline 降级为备选 ABC

### Bug fix
- Weekly.tsx StyleResult interface 字段名跟 server response 对齐
  (server 返回 `style` 而不是 `id`)

### Verified
- ✓ typecheck 0 新 regression
- ✓ Landing visual probe: 金色周报 chip 在副玩法行突出, 跟 EventPill 同源
- ✓ Weekly empty state visual: 顶部 5★ EventPill + 4 风格预览 grid
  渲染对齐

### v6.5.1 体验意义
周报生成器从 v6.5.0 的"4 卡平铺需要截图"升级到 v6.5.1 的"4 卡一键
PNG 分享, 用户无需自己截图"。这是 viral coefficient 翻一倍的关键 —
平台对图片转发的算法权重远高于纯文字 + 链接。

---

## v6.5.0 — 2026-05-23 · 周报生成器 + Profile mihoyo + 对比 teaser

### Added — 🎯 Phase C: v6.5.0 周报生成器 (新玩法)
- `server/src/routes/weekly.ts` (170 行) — `POST /api/weekly/generate`:
  - 输入 1 句关键事件 (8-300 字)
  - 4 种风格并行 LLM 生成 (Promise.allSettled, ~10s):
    - 🧩 **阿里黑话版** — 颗粒度 / 抓手 / 闭环 / 拉齐 / 赋能 高密度
    - 🎭 **PUA 版** — 老板向下 "心力不够 / 格局打开 / 自驱不到位"
    - 🎩 **装腔版** — "复盘 / 反思 / 长期主义 / 反脆弱" 鸡汤
    - 💢 **直球版** — 没装饰口语吐槽, 不归因到"心态"
  - 每种 style 独立精心调过的 system prompt (硬性要求黑话密度 / 句式)
  - Rate limit: 1h × 5 (LLM 重活)
  - `GET /api/weekly/styles` — 静态目录, 前端 empty state 预览用
- `client/src/routes/Weekly.tsx` (260 行) — `/weekly` 新页面:
  - 顶部输入框 (300 字上限) + 4 个示例事件 chip
  - 提交后 4 卡并行展示, 每张独立 element color (青/玫红/金/橙)
  - 每卡有 📋 复制按钮 (反馈 ✓ 已复制 1.8s)
  - busy 状态 4 卡 skeleton + ✍️ 脉冲动画

### Added — Phase B: Profile mihoyo 外壳迁移
- `Profile.tsx` 外壳:
  - 旧: `<div className="y2k-bg ...">` 静态 Y2K 黄粉紫底
  - 新: 米哈游 cosmic gradient (radial purple+gold mesh)
  - Top bar 中间加 `<EventPill subtle stars=5>🪪 我的班味卡</EventPill>`
- **关键克制**: ProfileCard 内部完整保留 Y2K 视觉 (4px 黑边 / 黄粉紫渐变 /
  chunky shadow) — 那是"班味卡"的核心 IP, 改了会丢失识别度。
  米哈游底 + Y2K 卡的对比反而强化"复古玩具感", 像 mihoyo 角色卡里
  内嵌一张拍立得照片。

### Added — Phase A: v6.x 视觉迁移前后对比 teaser
- `assets/launch-demo/comparison.html` (240 行) — 5 scene × 6s storyboard:
  1. Hook: "11 个路由统一为米哈游游戏 UI" + 标记
  2. 对比 1: 🔮 占卜系 (旧 plain text vs 新 EventPill 5★)
  3. 对比 2: 🎤 段子 UGC (同上)
  4. 对比 3: 🏢 鼠人公司 (旧渐变文字 vs 新 EventPill)
  5. CTA: 11/12 路由迁移完成 + v6.5 增量
- `assets/launch-demo/comparison-teaser.{mp4,gif}`:
  - mp4 257 KB · gif 793 KB · 30s (轻量, 适合 Twitter 嵌入)

### Verified
- ✓ typecheck 0 新 regression
- ✓ Weekly endpoint UAT 2 风格 (阿里 + 直球): 阿里版"颗粒度/沉淀/CEO视角/
  透传/闭环/赋能" 6+ 黑话, 直球版"甲方反复折磨" 真实口语
- ✓ Profile 米哈游外壳 + Y2K 卡内核共存视觉对比正确
- ✓ Comparison teaser scene 3 split 渲染清晰

### Files
- 新 2: weekly.ts route + Weekly.tsx page (430 行总)
- 新 2: comparison.html + comparison-teaser.{mp4,gif}
- 改 3: index.ts (mount weekly route) + App.tsx (register /weekly) +
        Profile.tsx (外壳迁移)

### v6.5 体验意义
- 周报生成器: 最痛的事 (写周报) + 最爆的梗 (公司话术), 直接 viral 引擎
- Profile: 完成 12/12 路由统一, 同时尊重独立美学 (Y2K 班味卡)
- Teaser: 给 Twitter / B 站等需要 30s 对比片的人现成素材

---

## v6.4.0 — 2026-05-23 · launch-ready (视觉收尾 + 真实游戏重录 + 提交包)

### Why
v6.3 留了 4 个未迁移路由 (Talkshow / FortuneGallery / Classic / Immersive),
真实游戏 footage 还是 v5.x 拍的 (没有米哈游 EventPill),
launch 各平台提交也没成稿。v6.4 把这些坑全踩平 — 真发布前 5 分钟就能 ctrl-V。

### Added
- **完整 design migration 收官**:
  - `Talkshow.tsx` header "🎤 班味单口" → EventPill subtle stars=5
  - `FortuneGallery.tsx` header "🔮 牌库 · 24 张" → EventPill subtle stars=5
  - `Classic.tsx` 顶部 bar 旧"职场杀"渐变文字 → EventPill subtle stars=5
    "🏢 职场杀 · v6"
  - `Immersive.tsx` 新增 top-left 浮动 badge "🎬 沉浸 · v6"
    (不干扰中间 phase chip 居中布局)
- **assets/launch-demo/game-highlight.{mp4,gif}** 重录:
  - 17.1 MB v6.x webm (4 min 自动游戏 capture)
  - 30s 高光 = 5s intro + 5×5s speech moment
  - 含 6 个全阿里黑话 speech: 优化 / 颗粒度 / 闭环典范 / owner /
    心智 / 借假修真 / 第二曲线
  - mp4 3.0 MB / gif 4.3 MB
  - 画面含 v6.4 新加的 "🎬 沉浸 · v6" 浮动 EventPill
- **assets/launch-demo/hero-combined.{mp4,gif}** 同步重生:
  - storyboard 米哈游故事 15s + 新 v6.x 真实游戏 15s = 30s
- **assets/launch-demo/cluster-modal-demo.{mp4,gif}** 新增:
  - 24s Playwright 端到端录屏: 进酒馆 → 聊 3 条 → 点 "约一杯"
    → cluster create → modal 弹出 → 服务端 PNG 渲染加载完成
  - mp4 744 KB / gif 5.4 MB
- **`docs/LAUNCH_SUBMISSION_PACK.md`** (新增 305 行):
  - 24h 倒计时时间表 (PST + 北京双时区)
  - ProductHunt 完整表单 9 字段 paste-ready
    (name / tagline / short pitch / long desc / topics / first comment /
     9 张 gallery 顺序)
  - Hacker News Show 完整 title + URL + text
  - 即刻 / 小红书 / Twitter thread 4 推全部成稿
  - launch 当天 4 种高频问题回评模板
  - 24h 数据收集 KPI 表

### Verified
- ✓ typecheck 0 新 regression
- ✓ Classic / Immersive / Talkshow / FortuneGallery EventPill 渲染对齐
- ✓ 真实游戏录屏含 v6.4 浮动 EventPill (visible in top-left frame)
- ✓ Modal demo 完整流: chat 3 条 → share btn → cluster create →
  PNG 预览 + 3 按钮全部出现

### 累计 v6.x 视觉迁移完整地图
```
✅ 主入口      Landing (v6.1)
✅ 占卜系     Fortune / FortuneHistory (v6.2)
✅ 用户操作    Settings (v6.2)
✅ UGC        TalkshowUgc (v6.2)
✅ 攒局       Squad / SquadHistory (v6.3)
✅ 裁员       FiredLanding (v6.3)
✅ 单口       Talkshow (v6.4)
✅ 牌库       FortuneGallery (v6.4)
✅ 主玩法     Classic / Immersive (v6.4)
🟡 保留 Y2K   Profile (刻意复古, 永不迁移)
```
11 / 12 路由统一了米哈游设计语言。Profile 保留 Y2K 独立美学。

### Files
- 改 4: Talkshow / FortuneGallery / Classic / Immersive (各加 EventPill)
- 重录 2: game-highlight.{mp4,gif} / hero-combined.{mp4,gif}
- 新 1: cluster-modal-demo.{mp4,gif} (24s 端到端 modal flow)
- 新 1: LAUNCH_SUBMISSION_PACK.md (305 行)

---

## v6.1.0 — 2026-05-22 · Z 世代趣味升级 (米哈游风 + UGC + 拼版)

### Why
基于"对 Z 世代有吸引力 + 玩法更黏 + 朋友分享"的产品方向, 落地 4 件套:
1. UI/UX 升级到米哈游典型游戏画风 (深紫宇宙 + 5★ 金边 + 元素 chip)
2. 段子库走向 UGC 共创, 月度精选机制留住头部贡献者
3. 酒馆 1v1 体验扩展成"朋友拼版" - 多人共享同 AI 视角
4. 现场截图 + LLM 实际生成的中英对照文案全面迭代

### Added — Phase A: 米哈游风新 hero
- `assets/launch-demo/storyboard.html` 重做 — 米哈游 design tokens:
  - 深紫宇宙 + starfield + 6 方向 hex texture
  - 5★ 角色卡边框 + shimmer gradient
  - EVENT pill + skill-card description style
  - 金色 wordmark + 月光白文本对比
- `demo-memory.gif` (1.87 MB) / `demo-memory.mp4` (561 KB) — 5 个 scene
  × 6 秒, 视觉冲击力比 v6.0 storyboard 强一档
- 5 张 PR Hunt gallery 静态帧重抓

### Added — Phase B: Landing hero 米哈游升级
- `Landing.tsx` eyebrow 区域改造:
  - 旧粉红 pill → 金色 + 紫色 + 玫红 gradient pill
  - 加 "v6.1 · NEW EVENT · AI 同事会记住你" 文案
  - 末尾 ★★★★★ 5 星 chip (金色高亮)
  - 文案使用 -webkit-background-clip + 白→金渐变
- 整个 hero 第一屏视觉接近米哈游"新版本上线"页风格

### Added — Phase C: 朋友拼版彩蛋
- `server/src/services/barClusterStore.ts` (180 行) — JSON 持久化, cap
  8 人/cluster, 30 天 TTL, 自动抽 "金句" (用户 + AI 各最长的 1-2 条)
- 3 个新端点:
  - `POST /api/bar/cluster/create` — host 创建 cluster (带自己 transcript)
  - `POST /api/bar/cluster/:id/join` — friend 加入 (追加 transcript)
  - `GET  /api/bar/cluster/:id` — 拉所有 participants + snippets
- `Bar.tsx` 改造:
  - share() 现在先 POST create, URL 带 ?cluster=<id>
  - useSearchParams 检测 incomingClusterId, 用户聊够 2 条自动 POST join
  - 状态 banner: "朋友邀你加入拼版 · 再聊 2 句就自动加进去" /
    "✓ 已加入拼版 · 第 N 位金句贡献者" / "✦ 你已开拼版 · 发链接给朋友"

### Added — Phase D: 段子 UGC 投稿 + 月度精选
- `server/src/services/talkshowUgcStore.ts` (170 行):
  - 投稿状态机: pending → approved / rejected (auto-moderation)
  - 黑名单刻意保守: 直接公司点名 / 政治 / 色情 / 暴力, 调侃 HR 婉辞全允许
  - 月度精选: 过去 30d approved 段子按 likes desc
  - per-user cap 50, total cap 5000
- 4 个新端点 (挂到 `/api/talkshow/`):
  - `POST /ugc/submit` — 投稿 (rate-limit 1h × 3)
  - `GET  /ugc/monthly` — 本月精选 top N
  - `GET  /ugc/me` — 我的投稿史 (含 status)
  - `POST /ugc/like/:id` — per-IP 防刷点赞
- `client/src/routes/TalkshowUgc.tsx` (305 行) — `/talkshow/ugc` 新页面:
  - ⭐ 本月精选 — 卡片列表, 点赞按钮
  - 🎤 投稿表单 — 标题 / 正文 / tag / region, 字数计数, 自动错误提示
  - 📋 我的投稿 — 含 pending / approved / rejected 状态徽章
- `Talkshow.tsx` header 加 "🎤 投稿 ★" 金色入口 chip

### Verified
- typecheck 0 新 regression (talkshow / bar 新代码 clean)
- UGC submit endpoint UAT: 投稿"周一早会的灵魂第一问" → pending 通过
- Cluster create endpoint UAT: 返回 `bcl-mphikvb8-0ghcvk` (TTL 30d)
- Server hot-reload 全部生效

### Files (净增 / 改)
- 新增 6: `storyboard.html` (重写) / `talkshowUgcStore.ts` / `barClusterStore.ts`
  / `TalkshowUgc.tsx` / `demo-memory.gif` (重生成) / `demo-memory.mp4` (重生成)
- 改 5: `Landing.tsx` / `Talkshow.tsx` / `Bar.tsx` / `App.tsx` / talkshow + bar routes
- 5 张 storyboard 静态帧 (`01..05-*.png`) 重抓

### 体验意义
- 视觉: 从"还行的工具风" → "看起来像真游戏" (米哈游 design system)
- 黏性: 段子库从"看别人写的" → "自己也能上墙", UGC viral loop
- 分享: 酒馆从"1v1 私聊" → "朋友拼版", 多人共享 AI 视角的群体记忆
- 共鸣: tagline 全面切到 "拥抱变化 / 颗粒度 / 班味 / 精神工位" Z 世代词汇

---

## v6.0.0 — 2026-05-22 · Phase B 收尾 + 公开发布

### Added
- `GET /api/memory/beliefs?userId=<id>` — 返回特定 spectator 持有的全部
  beliefs, group by archetype, 每 archetype cap 5 条 (按 ts DESC)
- `Settings.tsx` 新增 "💭 他们对你的判断" 面板 — 展示每个 AI 人格对你
  形成的判断, 配上"反思尚未触发"的引导态
- `Landing.tsx` 右上 header 加 ⚙️ 入口到 `/settings`
- `docs/V6_MEMORY_TECH_BLOG.md` — 中英双版技术博客 (中文 ~250 行 +
  英文 ~120 行, 投稿 HN Show / V2EX / 掘金 / ProductHunt):
  - 一句话价值主张
  - 实际产生的 LLM speech 引用
  - 为什么 RAG 不够 (3 个硬伤)
  - reflection 涌现 belief 的具体 example
  - 选型 trade-off + bench 数据
  - 7 个对手对比 (MetaGPT / AutoGen / ChatDev / Smallville / AI Town /
    MiniMax 官方狼人杀 / OpenBMB AgentVerse)
  - 7 项护城河 (含 Phase B 新增的 chunky-style + reflection)
  - 完整 quickstart + roadmap

### Done-when (RFC §4.3 全部达成)
- ✅ Memory 跨 game_id 持久 cap 200/agent×player (HNSW + 复合索引保障)
- ✅ "💭 你的 AI 同事" 面板 (Settings 页, beliefs 实时显示)
- ✅ Forget mechanism (per-archetype + global, 2-step confirm)
- ✅ 技术博客出稿

### Phase B 完整里程碑

```
✅ v5.8.0      pgvector + memoryEmbedder + ensureSchema
✅ v5.8.1      memoryWrite + memoryRecall + BaseAgent + GameEngine
✅ v5.8.1.1    bench (HNSW p95 15ms) + 全局 forget
✅ v5.8.2      chunky-style per-spectator + Settings forget UI
✅ v5.9.0      Reflection 5 轮触发 + belief × 1.5 加权
✅ v6.0.0      Belief panel + 技术博客 + 公开发布
```

按 ITERATION_PLAN §B 估的 80-100 工时,实际 ~10 小时模拟完成。
RFC-driven + probe-driven 开发模式 ROI 极高。

---

## v5.9.0 — 2026-05-22 · Phase B Reflection 层

### Added
- `server/src/services/reflectionLoop.ts`(210 行)— `maybeReflect()` 是
  公共入口,每个 GameEngine round-end 后 fire-and-forget 调用:
  - **触发策略**: round % 5 == 0 OR 未反思事件 > 10 (RFC §4.2)
  - **LLM prompt**: 给定 ≤N 条 events, 输出 3-5 条 high-level beliefs
  - **解析容错**: "- " bullets → "1." 编号 → naked lines, 三层兜底
  - **缓存**: content-hash(archetype, sorted-event-ids) → beliefs[],
    LRU 256 slots, 同样 events 集合 0 再生成
  - **watermark**: pullUnreflectedEvents 用最近一次 belief 的 ts 做高水位,
    自然避免重复反思同一批 events
- `server/scripts/probe-reflection.ts` — 5-step done-when 验证

### Changed
- `memoryRecall.recallMemories` — kind='belief' 的 importance 现在
  × 1.5 加权 (clamp to 1.0). 同等 relevance 下 belief 必然排在
  event 之前。从 RFC §4.2 字面落地。
- `GameEngine.recordRoundMemory` 末尾 fire `maybeReflect()` per
  unique surviving personality (并行, 各自 self-gated by threshold).
- `BaseAgent` + `reflectionLoop` 都把 `openai`/`MODEL` 改成 lazy
  factory 函数。修了一个隐 bug:ESM imports 在 `dotenv.config()`
  之前被 hoisted,模块级 `const MODEL = process.env.OPENAI_MODEL` 捕获
  空字符串 + 'gpt-5.4-mini' 兜底名,过去靠 Minimax M2 fallback 救活
  没显形。reflection 因为 prompt 短不易触发 fallback,直接撞 Qingyun
  "Invalid token" + 限速 120s。修后 gpt-4o-mini 正常调用。

### Verified

**reflection probe (`probe-reflection`):**
- 12 events → 5 beliefs LLM 生成质量惊艳, 包括纯推理出来的 "我怀疑钱七和
  张三暗中勾结" (events 里只各有零散提及, belief 是综合判断)
- recall after reflection: top-1 是 belief (score 0.776, importance 1.0),
  top-2 是相关 event (score 0.761, importance 0.5) — × 1.5 加权生效
- 同 round 第二次 fire: events=0 不触发 (watermark 推进)
- 5/5 pass

**回归 — cross-game probe (`probe-memory-cross-game`):**
- BaseAgent lazy-model 修复后, gpt-4o-mini 直接出 speech
  (不再 fallback 到 Minimax)
- 仍然引用 memory 里的 "@王五同学" + "颗粒度", 但 LLM 风格不同
  (没用显式"上次" — 这是 LLM 个性差异, 不是 pipeline 问题)

### 体验意义
- AI 不再只是"记得发生过什么", 而是"对这场局有判断". 例如:
  - event: "钱七反常投了赵六" + "张三第一次发言阴阳"
  - belief: "我怀疑钱七和张三暗中勾结" ← reflection 推理出来的
- belief 加权让 high-level 判断比 raw event 更早出现在 prompt 里,
  agent 的人格连续性 + 长期记仇逻辑显著强化。

### TODO 下个版本 (v5.9.1 polish)
- [ ] reflection LLM model 切到更便宜的 gpt-4o-mini-2024-07-18 specific (现在 OPENAI_MODEL 默认就是 gpt-4o-mini, 已 OK)
- [ ] UI 暴露 belief — Profile/Settings 加 "💭 你的 AI 同事们对你的判断" 面板
- [ ] cache 持久化 — 现在 in-process, 重启就丢; 拓展到 Redis / pgvector?
- [ ] reflection 频率自适应 — 高活跃用户每 5 局调高到每 10 局节省 token

---

## v5.8.2 — 2026-05-22 · chunky-style per-spectator memory

### Added
- `client/src/routes/Settings.tsx`(200 行)— `/settings` 新页面。
  Section "🧠 AI 同事记忆":
  - 顶部总记忆条数 + 来自几个人格
  - 每个人格一行,可单独"清空"(2-step confirm)
  - 底部 ☢ 核选项:"清空全部 AI 同事的记忆"(也是 2-step confirm)
- `server/scripts/probe-memory-per-spectator.ts` — 8-step 验证 spectator
  scope 隔离 + scoped forget

### Changed
- `GameCreateSchema` 加 optional `userId` 字段(8-64 字符);
  `Landing.tsx` + `Immersive.tsx` 的 `socket.emit('game:create')` 现在
  自动塞 `getUserId()`
- `GameEngine` constructor 多 1 个 `spectatorUserId` 参数,存为
  `readonly spectatorUserId: string | null`
- `BaseAgent` constructor 多 1 个 `spectatorUserId` 参数,recall 时
  传给 `recallMemories({targetUserId})`
- `GameEngine.recordRoundMemory` 给每个 entry 打上 `targetUserId`
- `App.tsx` 注册 `/settings` route

### Verified
- per-spectator probe 8/8: A 只看到 A 的记忆,B 只看到 B 的,
  scope=null 看到全部,forget(A) 删 2 条不动 B
- 兼容性: 老客户端(不传 userId) → 服务端 spectatorUserId=null →
  memory 走 v5.8.1 globally-keyed 路径(不破)

### 体验意义
- 同一个 `passive_aggressive` 人格,在 Alice 的游戏里 vs 在 Bob 的游戏
  里,会进化出**两套不同的人格记忆**。Alice 救过他,他就记 Alice 一辈子;
  Bob 投过他出局,他就记 Bob 一辈子。
- 这是 RFC §2 "chunky-style 同事记仇" 的完整实现。
- 用户主动权:Settings 页一键抹掉自己在 AI 心里留下的所有痕迹。

---

## v5.8.1.1 — 2026-05-22 · polish (benchmark + 全局 forget)

### Added
- `server/scripts/bench-memory-100games.ts` — write 路径全压测(seed
  3000 entries via 500 Qingyun embed calls; 慢但完整)
- `server/scripts/bench-recall-only.ts` — recall 路径压测(对已 seed 的
  corpus 跑 100 次查询,排除 embed roundtrip 后纯 pg 测)
- `server/src/routes/memory.ts` — Phase B memory 运维端点:
  - `POST /api/memory/forget` — 按 archetype/gameId/kind/targetUserId
    任意组合 DELETE, 全空 → 全库 wipe. 法务安全网, 不依赖 v5.8.2
    的 spectator userId 绑定 (RFC §5.4 兜底)
  - `GET /api/memory/stats` — 总数 + 按 archetype 分布

### Bench Result (1836-entry corpus)
```
HNSW recall p95 (pg only): 15ms ✅ (SLO ≤ 200ms)
HNSW recall p95 (含 embed): 1101ms — embedding roundtrip 是瓶颈
Embedding API roundtrip p95: ~1086ms
LRU cache: 100% 命中率, 重复 query 0 成本

per-entry: 10.44 KB (data + 1536-dim vector + index)
Neon 500MB free ceiling: ~49,062 entries
Neon 3GB ceiling: ~294,372 entries
≈ 100 个活跃用户 × 100 局 × 30 events 刚好填满 3GB
```

### Verified
- forget endpoint UAT: `{"archetype":"bench-archetype-0"}` → 精准删
  306 行, 其他 archetypes 未触及
- Memory routes 经 tsx --watch 热加载, 服务端无需重启

---

## v5.8.1 — 2026-05-22 · Phase B 记忆层端到端贯通

### Added
- `server/src/services/memoryWrite.ts`(125 行)— `writeMemory()` 单条
  + `writeMemoryBatch()` 多条。fire-and-forget(swallow err 不抛),NULL
  embedding 兜底(RFC §5.6)。
- `server/src/services/memoryRecall.ts`(165 行)— `recallMemories({agent,
  query, k=5})` 二阶段执行: SQL 取 HNSW + LIKE union → JS 算
  `relevance*0.5 + recency*0.3 + importance*0.2` 排序。recency 24h
  半衰期指数衰减,LIKE fallback 给 0.3 relevance(低于 vector 命中
  但非零)。
- `server/scripts/probe-memory-write-recall.ts` — 6-step round-trip
  smoke test。
- `server/scripts/probe-memory-cross-game.ts` — **done-when 验证脚本**。

### Changed
- `agents/BaseAgent.ts` — `generateSpeech(context, priorSpeeches?, opts?)`
  签名扩展。当 `personality + opts.gameId` 都有时,recall top-4 跨局
  memory(score ≥ 0.45, 过滤掉当前 game),拼入 prompt 的`【你跨局的
  相关记忆】`block。失败完全静默(memory 层是可选增强,绝不阻塞 speech)。
- `engine/GameEngine.ts`:
  - speech 调用现在传 `{gameId, round}`
  - vote 结算后 fire `recordRoundMemory()` 私有方法 — 给每个 surviving
    agent 写 `kind=event` (importance 0.5), 给被开除的 agent 写 0.9
    importance 的"我被开除了"自我记忆。batch + lazy-imports 防止 engine
    硬依赖 pgvector。

### Verified (2026-05-22)

**write+recall round-trip (`probe-memory-write-recall`):**
```
✅ 6/6 — write single / batch 5, recall semantic (王五→王五 distance 0.34) /
       kind=belief filter / gibberish recency-only 1.0, cleanup
```

**cross-game DONE-WHEN (`probe-memory-cross-game`):**
- Seed: passive_aggressive 在 game_past 被 @王五 用 "颗粒度不够" 阴阳 +
  @王五 联合 @赵六 投出局
- Fresh BaseAgent 同人格、new game id, generateSpeech
- LLM output 第一句:**"@王五 同学,你这张嘴我还是记忆犹新的哈——上次
  说我颗粒度不够,回头就联合 @赵六 把我投出局,这波闭环操作真是打得
  漂亮"**
- regex 命中 "上次" 关键词,内容精确复现 4 个 memory 信号(加害者 /
  伤害词 / 联合者 / 跨局指代),人格保留

### Scope note (v5.8.1 vs full chunky-style)

经典模式 `game:create` 目前**不绑 spectator userId**(纯匿名 socket)。
本版本 memory 只 key 在 `agent_archetype`(personality.id),实现 **"角色
跨局演化"**(同一个 passive_aggressive 在所有 game 里累积记忆)。

完整 chunky-style "AI 同事记你的仇" 需要在 v5.8.2 给 game:create 加
X-User-Id 绑定 + `target_user_id` 列回填, schema 已经预留 nullable。

### TODO 下个版本 (v5.8.2)
- [ ] `game:create` 接受 X-User-Id, 存 spectator userId 到 engine
- [ ] BaseAgent 把 spectator userId 传给 recall (target_user_id 过滤)
- [ ] socketHandler 在每个 player 的 speech 写 memory 时打上 target_user_id
- [ ] Forget mechanism (RFC §5.4): `/settings/fortune` 加 "清空我对 AI
      同学的记忆" → POST /api/memory/forget?archetype=...

---

## v5.8.0-rc.1 — 2026-05-22 · Phase B 记忆层 infra 三件套

### Added
- `docker-compose.yml`(repo root)— 本地 pgvector dev 容器 (pgvector/pgvector:pg17),
  port 5433, named volume 持久化。Prod 走 Neon 托管 (RFC §5.1)。
- `server/src/services/pgvectorClient.ts`(165 行)— pg Pool 单例 + 幂等
  `ensureSchema()`。流程:
  1. `CREATE EXTENSION vector`
  2. `pgvector.registerType(client)` — pool.on('connect') 给后续连接自动挂
  3. `CREATE TABLE memory_entries (VECTOR(1536) embedding, ...)`
  4. 复合索引 `(agent_archetype, target_user_id, kind)` + HNSW 向量索引
- `server/src/services/memoryEmbedder.ts`(165 行)— OpenAI text-embedding-3-small
  via Qingyun, content-hash LRU 缓存 (1024 entry cap), 8s timeout, NULL-on-failure
  (RFC §5.6)。`embedOne()` + `embedMany()` + `clearEmbeddingCache()`。
- `server/scripts/probe-memory-infra.ts`(180 行)— 端到端 smoke test:
  ensureSchema → embed → INSERT → cosine recall → cleanup。

### Verified (2026-05-22, 跑了 2 次)
```
✅ 1. ensureSchema()       — extension + table + 2 indexes created
✅ 1b. indexes present     — idx_mem_agent_target, idx_mem_embedding, pkey
✅ 2. embedOne()           — 1536-dim vector, first val 0.0009
✅ 2b. embedOne cache hit  — second call zero API roundtrip
✅ 3. INSERT row           — pgvector.toSql serialisation OK
✅ 4. recall via cosine    — 张三 投票 记仇 → "...张三投了我..." distance 0.4049
✅ 5. cleanup              — DELETE OK
═══ 7 pass · 0 fail ═══
```
BIGSERIAL 在两次 probe 间从 1→2,验证数据库持久化跨容器进程。

### 关键决策(锁定在 [`V5.8_MEMORY_RFC.md`](./V5.8_MEMORY_RFC.md))
- pgvector / Neon prod + Docker dev
- OpenAI text-embedding-3-small via Qingyun (1536 dim) — Minimax embedding 已下架,
  三重证据 §5.2
- classic 7-agent 模式首发
- chunky-style 同事记仇 (memory keyed by agent_archetype × target_user_id)

### Bug discovered + fixed
- `pgvector.registerType(pool)` 不能在 `getPool()` 里跑(extension 还没建),
  也不能传 Pool(只接受 Client)。改成 `ensureSchema` 里:
  acquire client → `CREATE EXTENSION` → `registerType(client)` →
  `pool.on('connect')` 挂后续连接的 registerType → release client。

### TODO 下个版本 (v5.8.1)
- [ ] `memoryWrite.ts` — `writeEvent({agent, targetUid, content, source})` fire-and-forget
- [ ] `memoryRecall.ts` — `search({agent, targetUid, query, k=5})` 含 relevance × recency × importance 排序
- [ ] `BaseAgent.generateSpeech` 改造接 recall
- [ ] socketHandler round-end hook → 写 event memory
- [ ] 跨局验证脚本 `scripts/test-memory-cross-game.ts`

---

## v5.7.0 — 2026-05-22 · 翻看牌库 Gallery

### Added
- `client/src/routes/FortuneGallery.tsx` — 新页面 `/fortune/gallery`,
  read-only 全 24 卡 deck explorer。按 vibe tier 分组(大吉 / 中平 /
  凶险), 2×3 / 3×3 响应式 grid, 每张 thumbnail 用卡牌自身渐变色。
- 选中任一张 → bottom-sheet 弹出完整卡面(忠告 + 微行动)+ "把这张牌
  做成分享卡" CTA, 复用 `FortuneShareCardModal` 让用户能为牌库里
  *任何* 一张牌生成分享 PNG, 不仅是今日抽签。
- `Fortune.tsx` header 右上 "牌库 →" 入口(替换原本重复的 date 戳)。

### Why
- 24 张卡每天只翻 1 张, 用户对 "其它 23 张长啥样" 的好奇是 retention
  hook。Gallery 满足好奇心 + 提升内容深度感知 (这不是个 3 张卡的
  小玩具)。
- 内容创作者(发小红书的人)可能想用某张特定的卡, 而不是今天的卡。
  Gallery 的"把这张牌做成分享卡" CTA 直接服务这个场景。

---

## v5.6.0 — 2026-05-22 · 7 天占卜历史

### Added
- `server/src/services/fortuneHistoryStore.ts` — per-user JSON 持久化,
  cap 30 entries (1 月). 镜像 `squadHistoryStore` 的 in-memory cache +
  atomic-rename pattern。
- `GET /api/fortune/me` 内嵌 fire-and-forget `recordFortuneDraw`, 同日
  重复打开幂等。
- `GET /api/fortune/history?limit=N` — 最近 N 条(默认 7, max 30)。
- `client/src/routes/FortuneHistory.tsx` — `/fortune/history` 新页面,
  顶部 summary strip(avg vibeScore + 主导 tier + 主导 tag 中文化)+
  纵向时间线列出每天的卡(emoji + 标题 + 日期 + tier 标签)。空状态
  优雅引导新用户先去 /fortune 抽今天。
- `Fortune.tsx` footer 加 "📜 看本周" 链接, 跟原 "明天的牌" 提示并列。

### Why
- "回访 hook" — "明天再来" 是 1 步; "看本周积累" 是已经累积的价值,
  心理拉力强一档。当用户连续 3-5 天后, history 页变成 personal
  catharsis artefact (每周班味曲线)。

---

## v5.5.1 — 2026-05-22 · Web Share API

### Added
- `utils/fortuneShareCard.ts` 新增 `canSystemShareImage()` 二段
  capability detection(navigator.share + canShare file probe), 和
  `systemShareFortuneCard(data, opts)` 直出 OS share sheet。
- `FortuneShareCardModal.tsx` 在 iOS Safari / Chrome Android 上把主
  CTA 升级为 "📲 一键分享到 微信 / 小红书 / 微博" 全宽渐变按钮,
  复制 / 下载 降级为下方小 chip。Desktop 等不支持的浏览器 UI 不变。

### Why
- 在 iOS/Android 上, 用户从"看到分享卡" → "发到微信" 原本是 3 步
  (复制 → 切应用 → 粘贴), 系统 share sheet 砍到 1 步。
- Feature-detect 双段(navigator.share + canShare file probe)避免在
  desktop Chrome / 老 Safari 上误推不可用的按钮。

---

## v5.5.0 — 2026-05-22 · 占卜卡一键分享 PNG

### Added
- `utils/fortuneShareCard.ts` — 纯 Canvas 2D 渲染 1080×1350 IG-portrait
  PNG, 复刻 v1.5.0 `dailyShareCard.ts` 的 pattern。塔罗卡(渐变 + vibe 槽 +
  大 emoji + 标题 + 副标 + date stamp)+ 今日忠告 / 微行动 双 panel +
  `#班味占卜` hashtag footer。
- `components/FortuneShareCardModal.tsx` — preview + 📋复制 / 📥下载 双按钮,
  blob URL 自动回收。
- `Fortune.tsx` CTA 升级: 单"复制链接"按钮 → 双按钮(📤 生成分享卡 PNG 占
  2/3 主 weight + 🔗 复制链接 占 1/3 副 weight)。

### Why
- v5.4 分享路径"复制 URL → 用户截图 → 发圈"3 步摩擦, viral 损耗大。
- 一键 PNG 直接交付"完成的图像", 跳过截图环节, 朋友圈/小红书/Twitter
  通吃; 自带 `#班味占卜` + `officezoo.app` 水印, 二次曝光归我们。
- 复用 v1.5.0 已经验证过的 canvas pattern, 零依赖、零后端、纯客户端。

### Verified
- 3 个 vibe tier (大吉 92 / 小吉 65 / 大凶 18) 渲染正确, 5 档 VIBE_COLOR
  正确映射 (green / lime / red bar)。
- modal preview img 在 modal 内 4:5 槽对齐, 复制 + 下载按钮全功能。

---

## v5.4.1 — 2026-05-22 · 班味占卜视觉打磨

### Changed
- `VIBE_COLOR` 3 档 → **5 档**, 跟 `VIBE_LABEL` 一一对齐。
  解决"小吉 65 → 黄色警告 bar" 这种 label-color 错位的认知摩擦。
  大吉 → `#22c55e` / 小吉 → `#a3e635` / 中平 → `#fbbf24` /
  小凶 → `#fb923c` / 大凶 → `#ef4444`。
- 卡片顶部 vibe label + 评分加 `textShadow`, 在暖色渐变上(KPI 神助攻 /
  PUA 雷暴日) 不再被吃掉。
- 卡底 `OFFICE ZOO · {date}` 日期戳 white/55 → white/75 + shadow。
- Footer 拆 2 段: pre-CTA 行 "截图发朋友圈 / 小红书 → 标签 #班味占卜"
  (white/65 + 金色 hashtag, 贴 CTA 上方促分享) + post-CTA 行
  "✦ 明天的牌 · 子时(UTC 00:00) 重新洗牌" (white/55, 独立成行,
  daily-habit hook 不被分享提示挤压)。

---

## v3.0.0 — 2026-05-18 · 化学反应导演

### Added
- **`analyzeSquadChemistry(members)`** — 6 条启发式规则推导出小队的群体动力学
  hint,LLM 编剧把这些 hint 织进 5 幕剧:
  1. 行业碰撞 — 国企+大厂 / 创业+金融 / 教培+大厂 等 6 对
  2. 地域碰撞 — 北漂+成都 / 沪+京 / 深+成都 等 5 对
  3. 同城/同行业群像 — 2/3 以上成员同 tribe → 共同苦水主题
  4. 天敌同台 — `ARCHETYPE_PAIRS` rival 出现 → 第一幕就摩擦
  5. Trait 两极 — 单维 spread ≥0.7 → 对照镜头
  6. 单点外人 — 仅 1 人有 tribe → "格格不入"张力
- **Roster line 加 tribe tag** — `[region=shanghai, industry=mcn]` 让 LLM 知道每位
  成员的地域 + 行业,可以写出"陆家嘴早 7 点的 MCN 团队"这种精确剧情。

### Changed
- `SQUAD_DIRECTOR_SYSTEM_PROMPT` 加入 "chemistry-aware 编剧准则" 段落,明确要求
  导演把化学反应分析织入剧情弧,不能写"通用版"。

### Verified
- 4 套典型组合 unit-test 全过:国企+大厂 / 全员北漂 / 卷王+反卷 / 沪漂单点。

---

## v2.3.0 — 2026-05-18 · 城市段子上桌

### Added
- `TalkshowScript.region?` 字段(back-compat undefined = generic)
- 6 篇区域专属段子:`bit-r-{bj,sh,sz,hz,cd,os}-01`
  - 北漂《国贸打车 47 分钟》/ 沪漂《陆家嘴的早 7 点》
  - 深漂《深圳的副业群》/ 杭漂《我的花名叫"无忌"》
  - 成都《同事开会全在喝茶》/ 海外《我润到温哥华第一周》
- 3 篇现有段子 retroactive 标 `region: 'beijing'`(bit-011/024/028)

### Changed
- `dailyDrama.ts` talkshow picker 改 3 层 fallback:
  region match → shineTalkshowTag → random pool。
  Region 层优先,因为"这段子知道我是上海人"的命中感最强。

### Verified
- u-v23-sz-c quiz → sz-money-chaser → daily talkshow lands `bit-r-sz-01`

---

## v2.2.0 — 2026-05-18 · v2.0.0 archetypes 的 en/ja/ko 翻译

### Added
- DICT 加 36 条新条目(12 archetypes × name/shortName/tagline × 4 locale)
- `archetypeLabel(archetype, field)` 统一 helper — dict → archetype[field] → key 三层 fallback

### Translation register
- 走"短视频字幕风格",不走"学术翻译":
  - 巴适得板 → "Life is chill — work just funds the hotpot"
  - 996 + 花名 全部保留为 loanword

### Changed
- `Profile.tsx` 全面切换到 `archetypeLabel()`,v1.x archetype 保持原 zh-CN 兜底

---

## v2.1.0 — 2026-05-18 · Tribe-aware 推荐

### Added
- `FiredScenario.industry?` 字段
- 8 个剧本 tag:6 个海外大厂 → `'faang'`,startup-cliff/probation-fire → `'startup'`,
  mass-layoff-illegal → `'soe'`,org-optimization → `'faang'`
- FiredLanding "{archetype.emoji} 我的圈子 · N" tribe 过滤 chip

### Changed
- `dailyDrama.ts` fired picker 加 industry-match 层:
  shineScenarioId(hand-curated)→ industry match(NEW)→ random

### Verified
- u-v21probe-faang quiz → faang-cog → daily fired lands `org-optimization`

---

## v2.0.2 — 2026-05-18 · Pack-complete 演化

### Added
- `POST /api/fired/pack/complete` — 客户端在 5/5 通关时调用一次
- `packCompleteDelta()` — grind+0.3 ambition+0.2(marathon 奖励)
- FiredResult 加 `useFiredProgress.getState()` 实时读取最新 cleared count,
  sessionStorage 守护防止重复 fire

### Verified
- POST 直测 → drift gain 正确,evolution feed 现含 4 类 kind

---

## v2.0.1 — 2026-05-18 · 多 surface 演化

### Added
- `squadEndDelta({isHost, actCount})` — 全员 +visibility +empathy;host 额外 +ambition
- `talkshowCreateDelta()` — +ambition +visibility +snark
- squadHandler 在 squad:advance 触发 'ended' 时 fire evolution 给每个有 profile 的 member
- talkshow `/generate` 在带 X-User-Id 时 fire evolution

### Verified
- Squad probe → host 拿到 squad-end event;talkshow generate → talkshow-create event

---

## v2.0.0 — 2026-05-18 · 12 → 24 archetypes + 地区/行业维度

### Added
- 12 新 archetype:
  - **Industry (6)**:国企铁饭碗 / 大厂螺丝钉 / 创业老炮 / 金融体面人 / 教培劫余 / 网红打工人
  - **Region (6)**:北漂 / 沪漂精致 / 深漂搞钱党 / 杭州互联网青年 / 成都摆烂派 / 海外润人
- `RegionId` + `IndustryId` 类型,Archetype 接口加 `region?` `industry?`(back-compat)
- 2 道新 quiz 题(q-tribe-industry, q-tribe-region)信号 tribe
- `TribeSignal` + `extractTribeFromAnswers()` + `scoreArchetypes()` 改签名接受 tribe
- `TRIBE_BONUS = 0.08` — tie-break 而非硬过滤
- 24 套 ARCHETYPE_PAIRS / TALKSHOW_PERSONA / WEAK_SPOTS 全部填齐

### Verified
- Quiz with SZ+FAANG signal → faang-cog 排第 1,sz-money-chaser 第 2(都顶 generic grinder)
- u-quiz-test 旧 profile 保持 sass-master 顶,back-compat 完整

---

## v1.5.1 — 2026-05-17 · Archetype 演化(单 surface)

### Added
- `archetypeEvolution.ts` 服务:drift 累积、效力计算、re-score、transition 检测
- `UserProfile.traitDrift?` + `evolutionEvents?` 字段(back-compat)
- `firedCompletionDelta({outcome, finalRatio, tookRounds})` — 6 条启发式
- `recordEvolutionEvent()` + `getEvolutionPayload()` + `GET /api/quiz/evolution/me`
- FiredResult 演化 chip + "🌀 你已演化为新人格" 横幅
- Profile 加 EvolutionPanel(漂移条 + 最近 5 事件)

### Design
- Drift 与原 traits 分开存(保留"你最初是 X"叙事弧)
- DRIFT_CLAMP = ±1.5 防止单 archetype 单方向永久 warp
- MAX_EVENTS = 20 capped feed

---

## v1.5.0 — 2026-05-17 · 今日剧情结果分享卡

### Added
- `dailyShareCard.ts` — 1080×1350 IG 竖图 PNG,纯 Canvas 2D 零依赖
- `DailyShareCardModal` 组件 — 预览 + 复制 + 下载,自动管 blob URL 生命周期
- Landing daily card 加 📤 按钮 → teaser 模式分享卡
- FiredResult 检测到 scenario === 今日 daily → 显示"✦ 分享今日战绩"按钮 → 战绩模式

### Design
- 4:5 比 v1.0 的 shareCard.ts(3:4)更 IG-feed 友好
- 两个入口(Landing teaser + FiredResult 战绩)共用一个 canvas-drawing 函数

---

## v1.4.3 — 2026-05-13 · "我的攒局" 历史 + 同组排行

### Added
- `squadHistoryStore.ts` — JSON 文件,per-user 50 entry cap
- `GET /api/squad/history/me`
- `/squad-history` 页面 — 全部历史 + 同组(sorted-member-ids hash)聚合统计

---

## v1.4.2 — 2026-05-12 · 攒局 per-beat 音色

### Added
- Squad.tsx 加 sequential per-beat TTS 播放
- 每条 beat 用 speaker 的 archetype 专属音色(narrator 用 qingnian)
- 播放中 BeatBubble 加黄色 ring + 脉冲 🔊

---

## v0.7.1 — 2026-05-03

### Fixed
- **班味单口 TTS 不播放** — Safari 在 async fetch 解析后拒绝 `play()`。
  `Talkshow.tsx` 改成"先 fetch 后等待用户点 `🔊 点击播放`"两段式,
  新点击是 fresh gesture,Safari 必放行。autoplay 通过的路径不变。
- **AI 发言截断** — `BaseAgent.sanitizeSpeech` 的"如需/想要/可改为" cut
  pattern 之前匹配任意位置,误吃了正常句尾(eg "资本家派来" 后面的内容)。
  改成必须前置句末标点 `。!?！？\n` + 后置 meta 尾(版本/说法/改/换)
  才切。
- **动画特效缺音效** — `EmergencyMeetingTransition` 接入新 `sfx.playAlert`
  (klaxon klakson + bass rumble)。`VoteEjectAnimation` 不再二次触发
  `sfx.playVote`(EliminationReveal 已经放过,避免回声)。

### Added
- **`sfx.unlock()`** — `audioUnlock.primeAudio()` 现在同时唤醒
  `AudioContext`,一次"进入"点击同时解锁 HTMLAudioElement(TTS)+
  AudioContext(SFX)。后续所有 `sfx.play*` 都不会再因为 context
  suspended 而无声。
- **`sfx.playAlert()`** — 紧急全员会专用警报音(0.6s klaxon + bass
  rumble + 静电 hiss)。
- **`docs/RELEASE_PROCESS.md`** — 完整的截图三连 + 版本 tag + GitHub
  release 工作流文档。
- **`docs/CHANGELOG.md`** — 本文件,从 v0.7.1 开始按 semver 维护。

### Screenshots
- `assets/screenshots/01-landing.png` (首页 4 模式)

---

## v0.7.0 — 2026-04-29

### Added
- **🎤 班味单口** Workplace Standup 新模式
  - `shared/data/talkshow.ts` — 30 段精筛职场段子,9 个 tag,6 种音色
  - `server/routes/talkshow.ts` — `/list` `/script/:id` `/tts` 三个端点
  - `client/routes/Talkshow.tsx` — 段子瀑布流 + 播放器视图
  - Landing 加第 4 张大卡 `🎤 班味单口`
- **v0.5.1 动画特效包**(8 选 3 首批)
  - `KillFlashOverlay.tsx` — 全屏径向红光 + 横向 shake (450ms)
  - `VoteEjectAnimation.tsx` — 8 个 ✕ 螺旋收缩 + 底部 banner (2.4s)
  - `EmergencyMeetingTransition.tsx` — 红色 sweep + 大字弹出 (1.4s)
  - 同时接入 Classic + Immersive 两个模式

---

## v0.5.0 — 2026-04-27

### Added
- **实时位置移动**
  - tick 间隔 1500ms → **250ms**(4 Hz),tick 数 6 → 36
  - `PlayerPosition` 新增 `vx / vy` 速度场
  - `ROOM_RECTS` 共用世界地图(1000×700 逻辑平面,10 房间固定坐标)
  - 服务端真实物理积分 `pos += vel * dt`,抵达半径 `ARRIVE_RADIUS=24`
- **客户端 dead-reckoning**
  - `ReckonState` per-player struct(predX/Y, velX/Y, serverX/Y)
  - 每 RAF frame 预测推进 + 与服务端权威差偏差 > 0.5 时按 250ms 时间
    常数 smooth-correct
  - 重大偏差 (> 320px) 直接 hard-reset 防止 round 切换慢飘
- **足迹粒子** — 玩家每走 32 逻辑 px 丢一个,700ms 渐隐,team 色染色

---

## v0.4.0 — 2026-04-26

### Added
- 横版 16:9 视频导出(B 站 PC / Twitter)
- 服务端 `/api/share/transcode` ffmpeg 转 mp4 端点 + 50 MB 上限
- `/api/share/capabilities` 探测 ffmpeg 是否可用

---

## v0.3.x — 2026-04-25

### v0.3.2
- Web Share API 一键调起 iOS / Android 系统分享
- 渲染完后 cache result,允许"再分享一次" 不重渲

### v0.3.1
- LLM 给每个 highlight 自动生成"一句话爆款标题"叠在视频上
- 服务端 `/api/share/captions` 端点 + Minimax-M2 fallback

### v0.3.0
- Phase A MVP:viral 短视频引擎
- 客户端 canvas + MediaRecorder 录制 1080×1920 竖版 30s mp4/webm
- `services/highlightPicker.ts` 自动评分 3 个高光时刻
- `components/game/ShareVideoButton.tsx` 一键下载

---

## v0.2.0 — 2026-04-25

公开 baseline。安全清理后第一个干净 commit。

### Includes
- 三种模式:鼠人公司 / 全程开麦 / 裁了么
- 23 个 anime 角色立绘 + 35 个 UI 图标(全 Minimax 生成)
- 5 关闯关 + 真法条知识卡片
- 三层 LLM fallback / 四层 TTS fallback / 五层 image fallback
