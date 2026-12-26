# 对照笔记 · 2026-12-27

审阅七个公开仓库的首页、.github 目录和最近发布条目。比较用户看见什么、如何试用、出错怎么恢复。各项目服务对象不同，未做同机性能评测，也没有用星标推断留存。版本为本次抽样的节点。

| 样本与原始资料 | 值得借用的做法 | 在本项目如何验证 |
| --- | --- | --- |
| [AIRI](https://github.com/moeru-ai/airi) · [v0.17.1](https://github.com/moeru-ai/airi/releases/tag/v0.17.1) | 进展、开发日志和路线分列，预览修复写清用户看见的空白页 | 首页只呈现稳定体验，预览标识与完整版本记录分开。新访客能否辨认哪些入口还未开放 |
| [Open-LLM-VTuber](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber) · [v1.2.1](https://github.com/Open-LLM-VTuber/Open-LLM-VTuber/releases/tag/v1.2.1) | 先展示角色，升级、卸载和素材许可各有入口。修复版直接点出受影响版本 | 发行记录给受影响人群与回退方法。空目录复跑，语音失败还能读字幕 |
| [SillyTavern](https://github.com/SillyTavern/SillyTavern) · [1.20.1](https://github.com/SillyTavern/SillyTavern/releases/tag/1.20.1) | 首页先回答硬件门槛，补丁列出升级故障与范围，多语言、反馈和发布模板独立 | 给出无密钥路径。缺陷报告固定携带部署方式、入口与最短复现 |
| [Pipecat](https://github.com/pipecat-ai/pipecat) · [v1.19.0](https://github.com/pipecat-ai/pipecat/releases/tag/v1.19.0) | 演示、服务矩阵与代码样例独立，音频接口变化给出适用条件 | 分开记录文字、语音、数据格式、首声和终止时刻。不能用文本连接成功推断声音可用 |
| [LiveKit Agents](https://github.com/livekit/agents) · [发行轨道](https://github.com/livekit/agents/releases) | 示例与核心概念分层，稳定修订与下一代测试版本并行 | 稳定版维持可玩，实验预览须单独进入。验证旧客户端、停播和过期回复 |
| [ChatArena](https://github.com/Farama-Foundation/ChatArena) · [v0.1.18](https://github.com/Farama-Foundation/ChatArena/releases/tag/v0.1.18) | 场景与开发接口分离，热修说明限定受影响环境 | 固定种子、身份与回合，比较不同模型的发言、合法投票率和私密信息边界 |
| [ChatDev](https://github.com/OpenBMB/ChatDev) · [v2.2.0](https://github.com/OpenBMB/ChatDev/releases/tag/v2.2.0) | 将精选工作流和开发者入口分开 | 用一局完整回放说明角色互相影响，技术协议另页维护 |

## 内容生产中的代价

- **剪辑对得上，翻译才有用。** [Descript 的多语配音实践](https://openai.com/index/descript/)同时处理意义和时长。在专场里给每个笑点一个时间窗，锁定反应停顿。替换一句后比较下一个笑点时间、断行与口形，不满意只退这一句。
- **一处错音会拖累整条导出。** [ElevenLabs Studio](https://elevenlabs.io/docs/eleven-creative/products/studio)将分段制作和重新生成放在编辑流程内。拟保留原录音、字典版本与单句替换的记录，评估每个可用分钟需要重做多少秒。这里是工作流推论，供应商文档没有证明本项目会节省多少。
- **附和与真正打断很难用音量区分。** [LiveKit 的打断判定](https://docs.livekit.io/agents/logic/turns/adaptive-interruption-handling/)给出语境判定思路。先做立即生效的手动停止，再用耳机、外放和重叠发言三组样例统计误停、漏停和残留声音。
- **角色边界出错需要证据。** [SillyTavern #3550](https://github.com/SillyTavern/SillyTavern/issues/3550) 是群聊场景的用户报告，未能复现。作为测试线索，用两名虚构同事、两个事实和一次换房验证信息归属，不能据此断言竞品有缺陷。

## 复测约定

记录版本、设备、网络、模型、并发、冷暖启动、样本总数和失败数。分开测请求到首个可见字、首个可听音、停止到最后一帧。报告 P50/P95，附静音、掉线、损坏分片和预算耗尽的结果。脚本、内测与真实用户分表。访谈只记录经同意的匿名事件和时间点。每轮把新反馈落到最短复现、负责人、可验收改动和撤回条件。没有同条件样本时不做速度或品质领先声明。
