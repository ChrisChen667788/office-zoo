# 经典局的关系、档案和导出

本页对应 M73 与 M74 的开发分支。默认沿用原 JSON 目录。界面已在分支开放，发布仍需完成前序试玩、授权清单和真机验证。

## 读懂一段关系

选择「恩怨录」中的性格，查看这一方记住了谁。条形向左代表疏远，向右代表亲近，同时保留符号、数值和文字。切换视角时显示另一方的实际记录。没有反向记录时不推算数值。这里按性格汇总，不能当成玩家个人档案。解释只指向最近一次变化，旧档缺轮次时不补造。

终局才写入可能揭示阵营的投票和同队关系。托管模式不返回来源房间号或回放链接。自托管模式只给仍在目录中的有效对局链接。跨局关系共用性格 ID，模型回忆的自由文本按语言和用户范围分开。中文沿用旧键，英日韩使用各自后缀，中文反思不借给其他语言。匿名查询仅读无目标用户的数据。客户端传入的用户标识不能替代认证。

## 可选 SQLite 迁移

使用 Node 22.22.2 验证，内置 node:sqlite 仍有实验性提示。以下命令从仓库根目录执行。先用副本演练。关闭所有写进程，指定现有数据目录的绝对路径，保存目录备份，保证同一时间只有一种写入方式。迁移前后均不要把数据库、快照或报告目录放入静态资源路径。

```sh
export FURBALL_DATA_DIR=/absolute/path/to/server/data
node --import tsx packages/server/src/scripts/publicArchive.ts import "$FURBALL_DATA_DIR"
node --import tsx packages/server/src/scripts/publicArchive.ts verify "$FURBALL_DATA_DIR"
```

只处理 replays.json、betting_runs.json、relations.json。至少要有一份。缺项按空表准备，损坏的 JSON、对不上号的键、重复队列项、异常筹码和符号链接会中止。保留原 JSON 和 before-* 子目录的只读文件。检查逐表数量、ID 摘要、内容摘要、回放顺序及总筹码。首次导入的 signature 应等于 verify 的 baseline 和 report.signature。新写入后 report.signature 允许变化。重复导入相同来源应返回 inserted 为 0。原文件被改过则拒绝重导，不合并两条历史。

核对后设置 OFFICE_ZOO_PUBLIC_STORE=sqlite 并重启。每进程使用同步连接，小规模本地试用，事务串行写入。既有 50 局回放、2,000 名竞猜用户上限仍有效。数据文件是 zoo-games-v1.sqlite。请保留原文件和 before-*，启动会核验。大库、磁盘满、长期高并发和真实断电仍需另测。

再次停止所有写入后，运行下列命令回到 JSON。

```sh
node --import tsx packages/server/src/scripts/publicArchive.ts verify "$FURBALL_DATA_DIR"
node --import tsx packages/server/src/scripts/publicArchive.ts rollback "$FURBALL_DATA_DIR"
```

核对两份 report 完全一致。rollback 从当前事务快照重建三份 JSON，包含迁后新增和替换，保留已执行的容量淘汰。只在重新读入校验成功后公布新的 rollback-* 路径。将返回的 directory 绝对路径设为 FURBALL_PUBLIC_JSON_DIR，移除 OFFICE_ZOO_PUBLIC_STORE，保留原 FURBALL_DATA_DIR，再启动。其他存储不换位置。切回后保留 SQL 副本，不要把切回前的数据库再直接启用。若要重新迁移，从最新 JSON 在全新目录重新演练。

## 结算与视频

- 经典局、裁了么、班味单口共用横竖版卡片。图片在本机生成。谈判只取模拟评分与月数，经典局只取结果与人数，节目卡显示标题与预计时长。节目标题是可见信息，下载前检查。
- 经典局 30 秒集锦为无声字幕视频。默认排除发言、个人竞猜，字幕润色需要主动勾选，启用后会将选中的片段发送到本站并可能调用模型。姓名和胜负可出现在视频中。
- 单口正文最多 120 秒。浏览器朗读无法录入视频，音频不可解码时导出字幕版。录制可取消，丢弃尚未完成的结果。Chrome 有声录制优先 WebM/Opus。可用时用户主动选择上传到本站转 MP4，WebKit 优先本机 MP4。转码不补造声音。
- 服务使用 FFmpeg，允许 WebM 和 MP4 容器，输入上限 50 MiB，每进程最多两个任务，超时 60 秒，限制输出大小。每次使用独立临时目录，正常完成、取消和错误后清理。宿主突然终止后按主机临时目录策略回收。设置 OFFICE_ZOO_DISABLE_TRANSCODE=1 可关闭转码并保留本机导出。普通 MP4 要求可寻址文件以便重排索引，见 [FFmpeg 格式说明](https://ffmpeg.org/ffmpeg-formats.html#Fragmentation)。
- 字幕按时间估算。实验室音画长度接近不代表口型同步、真实设备播放、授权或标识合规已经验收。

## 回归

```sh
npm run typecheck
npm test -- publicArchive memoryBoundaries relationshipModel seatText scorecard transcodeVideo talkshowVideoExport
npm test -- --maxWorkers=3
npm run build
```

转码集成测试需 ffmpeg、ffprobe 和对应编解码器。检查跳过项。匿名和多语言 SQL 分支使用替身，未验证真实 PostgreSQL。浏览器验证时每个规格使用独立数据目录，以免前一局改变默认排序和最近回放。另做一组连续对局，检查来源已经过期时链接正确消失。
