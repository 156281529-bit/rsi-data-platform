# rsi-data-platform

本项目基于课程前端 `ymxiong/rsi-data-platform` 的 `master` 提交 `19320a16b6527c21dea0d7cd23bfcad75c955205`。保留课程的登录首页、Redux 和 `@horsecoder/flow`，从首页的「EvoAgentBench 十条案例」进入 `/cases`。

## 启动

需要 Node.js 20.9+ 和 npm。先按后端说明启动课程后端，再运行以下命令。

```sh
npm ci
npm run build
npm start
```

浏览器打开 `http://127.0.0.1:3000/cases`。后端地址默认是 `http://127.0.0.1:39915`，可通过 `CASE_BACKEND_URL` 设置。

## 十条案例

`public/cases/case1.json` 至 `case10.json` 是对应的前端流程。每条流程校验编号、经同源 API 调用原 Spring Boot 的 `/api/engine/flow`，再检查并展示真实返回值。修订后的输出应与同一公开输入的期望值一致。点击「运行全部 10 条」可一次复现。

后端项目见 [rsi-data-spring-boot](https://github.com/156281529-bit/rsi-data-spring-boot)。课程源仓库见 [ymxiong/rsi-data-platform](https://github.com/ymxiong/rsi-data-platform/tree/19320a16b6527c21dea0d7cd23bfcad75c955205)。

## 可编辑流程画布

启动两端后打开 `http://127.0.0.1:3000/cases/canvas?case=6`。先运行默认流程，再删除「匹配经验」，添加「生成摘要」，运行修改后的流程。两次使用案例 6 的同一公开输入，修订前输出 `3`，修订后输出 `2`，与期望值一致。回执显示引擎实际完成的节点及各自的调用号。把「复核输出」移到「运行修订」之前再执行，后端应提示缺少前置输出。

验收材料见 [实际请求与回执](docs/canvas-acceptance.json) 和 [Edge 截图](docs/canvas-acceptance.png)。
