# 让下一局更好玩

先按[首页](README.md)跑一局。桌面与手机都能复现时，把最短的失败路径交给我们。一个问题用一条记录，角色台词可以改写成虚构句子。

## 改代码

使用 Node 22，执行 `npm ci`、`npm run hooks:install`。从主线分出短分支。页面改动附 390 与 1360 像素两张截图和键盘操作路径。协议改动要测试旧客户端、丢包、重复提交和重新连接。模型适配用本地 HTTP 夹具，至少覆盖成功、超时、拒绝和空正文。禁止在 CI 请求计费服务。

```sh
npm run gen:modelscope-intro
npm run typecheck
npm test
npm run build
npm run secret-scan
```

涉及新台词或声音，需注明作者、来源和可用范围，留一段文字降级样例。涉及私密内容、付费、联网或持续播放，说明谁启动、怎样停止、失败后是否重复计费。请先本机验证，不提交配置、原始会话或浏览器存储。

## 提交反馈

用[问题表单](https://github.com/ChrisChen667788/office-zoo/issues/new/choose)提供版本、是否本机、浏览器、入口、预期和实际结果。安全问题按[安全说明](SECURITY.md)处理。
