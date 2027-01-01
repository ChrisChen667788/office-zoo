# 谁改了票 · The Swing Vote

[线上单人对话](https://www.openagent.org/zh-CN/agents/agent-065034507d025f82) · [English](https://www.openagent.org/agents/agent-065034507d025f82) · [实机图集](../../docs/FIELD-NOTES.md)

在仓库根目录使用 Node 22 和 `npm ci`。本地复现使用主项目的关系引擎。无需联网调用模型，也不会访问平台账号。命令行只返回判定结果，线上主持人负责对话。

```sh
echo '{"caseId":1,"checks":[1,3],"lang":"zh"}' | node --import tsx examples/openagent/desk.cjs
echo '{"caseId":1,"checks":[1,3],"lang":"zh","vote":"Ruby"}' | node --import tsx examples/openagent/desk.cjs
echo '{"caseId":1,"checks":[1,2],"lang":"zh","vote":"Ruby","undo":true}' | node --import tsx examples/openagent/desk.cjs
node --import tsx examples/openagent/verify.cjs
```

每次输入完整局面。三案依次为《消失的第七页》《谁换了样片？》《凌晨的群发》。先看 `correct` 和 `fullyProved` 是否一致，再只改 `undo` 比较 `finalPick`。避免剧透，可从空数组 `checks: []` 开始，暂不填 `vote`。

The local example uses the same three cases as the OpenAgent chat edition. Set `lang` to `en` for English. Send the full state each time. Choose up to two distinct checks per case, then vote. A correct guess may lack proof. Set `undo` to true to remove one earlier elimination and compare the coworker's ballot. The test covers 60 open states, 360 verdicts and seven invalid requests. Platform hosting, chat wording and pricing are separate.
