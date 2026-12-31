# 历史开发快照 · v3.1 至 v5.4

从主线提交说明恢复 23 个开发编号。按当时的锁文件在 Node 22 构建客户端，Chromium 在 390 和 1360 像素宽度各加载首页、谈判、单口、测评。共 184 次加载，正文均非空且未触发页面脚本异常。测试屏蔽外部请求，本地 API 和 Socket.IO 返回 503。旧快照没有根级 test 和 typecheck 脚本。这里的结果只覆盖构建和页面加载，不能证明历史线上服务、模型、音色或完整操作可用。没有追加发行标签。

| 开发编号 | 日期 | 提交 | 当时改动 |
|---|---|---|---|
| v3.1.0 | 2026-05-18 | [87f172b02](https://github.com/ChrisChen667788/office-zoo/commit/87f172b029e6bb704c435bb1ae564131de189577) | 组队默契预览 |
| v3.1.1 | 2026-05-18 | [d0f558040](https://github.com/ChrisChen667788/office-zoo/commit/d0f558040f45b4749b674d3621b4afd0e53dbd8c) | 组队结局和创作反馈 |
| v3.1.2 | 2026-05-18 | [82c04b011](https://github.com/ChrisChen667788/office-zoo/commit/82c04b0110e7617300e4555116338800796bf703) | 测评第 11 题扩充人群 |
| v3.2.0 | 2026-05-18 | [c65a0a446](https://github.com/ChrisChen667788/office-zoo/commit/c65a0a446b340d61ba2b08a0b730ecd1e1add155) | 单口地域筛选与结局默契 |
| v3.3.0 | 2026-05-18 | [8ca94247c](https://github.com/ChrisChen667788/office-zoo/commit/8ca94247c4b809a6fa30c87340a7125e696db8a0) | 个人档案下一里程碑 |
| v3.3.1 | 2026-05-18 | [32505ddc8](https://github.com/ChrisChen667788/office-zoo/commit/32505ddc81025b3f484448d4df4807a92f8ede7b) | 分享卡成长提示 |
| v3.3.2 | 2026-05-18 | [8faf08807](https://github.com/ChrisChen667788/office-zoo/commit/8faf088077872b46c58258438376b47b887bd7d8) | 每日剧本加入地区偏好 |
| v3.4.0 | 2026-05-18 | [904fc80b9](https://github.com/ChrisChen667788/office-zoo/commit/904fc80b936f0fbb76de571ea969a9b4d5c4591e) | 默契提示多语言 |
| v3.5.0 | 2026-05-18 | [6c596aa8c](https://github.com/ChrisChen667788/office-zoo/commit/6c596aa8cc310525260c4514755adf94374767ed) | 组队导演模型调整 |
| v3.6.0 | 2026-05-18 | [472e5a265](https://github.com/ChrisChen667788/office-zoo/commit/472e5a265c29091e942579e9c3e91003d5c55aaa) | Safari 单口语音与成长面板多语言 |
| v3.7.0 | 2026-05-18 | [344133367](https://github.com/ChrisChen667788/office-zoo/commit/3441333672c7b7240c00e8ab7e3f70467e60bed3) | 谈判台词模型调整 |
| v4.0.0 | 2026-05-18 | [20c8246fc](https://github.com/ChrisChen667788/office-zoo/commit/20c8246fca76e3150584ddfd009c88af20cbdde4) | 双人挑战对照 |
| v4.1.0 | 2026-05-20 | [3045c62a1](https://github.com/ChrisChen667788/office-zoo/commit/3045c62a155adb81f85510b6832a39aa6f65bde7) | 对决结果分享卡 |
| v4.2.0 | 2026-05-20 | [7163724f1](https://github.com/ChrisChen667788/office-zoo/commit/7163724f1d87f82f635c12883b8e510f42f9732d) | 每日卡片挑战入口 |
| v4.2.1 | 2026-05-20 | [fbccc564a](https://github.com/ChrisChen667788/office-zoo/commit/fbccc564a002864b8fca1ba30fbec8664b224fd7) | 初始 12 种人格成长提示翻译 |
| v4.3.0 | 2026-05-20 | [dea8cf1e9](https://github.com/ChrisChen667788/office-zoo/commit/dea8cf1e9a1b8fa13cb255ba16fc627a2cd22a3a) | 最近对决与分差榜 |
| v5.0.0 | 2026-05-20 | [f5d991014](https://github.com/ChrisChen667788/office-zoo/commit/f5d991014bbfd660fa7cbbf1f7e1301a3c4d211f) | 今日挑战总榜 |
| v5.0.1 | 2026-05-20 | [bca30d621](https://github.com/ChrisChen667788/office-zoo/commit/bca30d621dac3babb0a8c1a2d4b5d52c58b63098) | 修复单口语音等待不结束 |
| v5.1.0 | 2026-05-20 | [095526313](https://github.com/ChrisChen667788/office-zoo/commit/0955263139e3b8e6add462cf01f8bd5bc6803c95) | 演员插画 |
| v5.1.1 | 2026-05-20 | [e592a39a1](https://github.com/ChrisChen667788/office-zoo/commit/e592a39a1adc3202f3f32bdae197828607bc4bc4) | 开发预览头像代理 |
| v5.2.0 | 2026-05-21 | [3d2eee09b](https://github.com/ChrisChen667788/office-zoo/commit/3d2eee09b005442904ca6aafd7b3a60eb405260a) | 24 种人格按需加载头像 |
| v5.3.0 | 2026-05-21 | [cf301b4d2](https://github.com/ChrisChen667788/office-zoo/commit/cf301b4d2e071ae8d27f4ada0b02d6c3e4474832) | 单口新增 20 篇 |
| v5.4.0 | 2026-05-21 | [ea2fee93f](https://github.com/ChrisChen667788/office-zoo/commit/ea2fee93f162b09a332e049b843ee8659b245c6a) | 每日抽卡 |
