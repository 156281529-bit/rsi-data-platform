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

## 第五周编排对照

`/week5` 选用上周已接入课程后端的十条公开案例。同一案例分别交给同一模型做两次编排，两组使用相同的原子节点目录、公开输入、期望值和一次候选预算。干预组向模型加入上周的结构，并在执行前核对其顺序。界面保留模型提议的节点顺序、实际执行的节点、通过状态、耗时及原生后端调用 ID，可下载对照回执。

课程后端重新构建后，按原方式启动。在启动前端的终端中设置以下环境变量，填写实际模型地址和名称，密钥仅放在服务端。示例使用 PowerShell。

```powershell
$env:WEEK5_LLM_URL = '<兼容 chat/completions 的完整地址>'
$env:WEEK5_LLM_MODEL = '<模型 ID>'
$env:WEEK5_LLM_KEY = Read-Host '模型服务 API 密钥' -MaskInput
npm run build
npm start
```

`WEEK5_RUN_BASELINE` 和 `WEEK5_RUN_CANDIDATE` 分别运行一份已归档程序。经验匹配、复核和摘要也注册为原生 Skill。服务器从引擎读取 Skill 及签名，要求模型生成完整的 `id/params/results/nodes/routes` JSON，再由后端核对签名与路由，通过 `FlowEngine.addFlow` 注册并运行。干预组同时提供从原生引擎读出的人工 Flow JSON 示例。干预组执行通过后，点击「复用已验证流程」可把生成流程作为一个新 Skill，交给模型与摘要 Skill 组合。

签名模板消融组可通过 `POST /api/week5` 运行，例如请求体 `{"caseNumber":1,"mode":"signature"}`。这一组在基线提示中加上参数和结果的签名模板，使用和基线组相同的引擎校验。回执保留模板、模型原始回复及原生执行结果。

留出案例 11–19 通过同一接口运行，请求体使用 `{"caseNumber":11,"mode":"direct"}`、`"random"` 或 `"retrieval"`。三组共享签名模板、题目约束、失败标签和基线引擎校验。随机组由固定的按题种子从兼容节点顺序中抽取，重复顺序只计一次。检索组排除包含当前不可用 Skill 的结构后，约束标签每项计 3 分，失败标签每项计 2 分，同分时选编号更小的来源案例。随机和检索示例使用相同的提示格式，回执保存抽取种子或匹配排名，以及原生执行结果。

请求可加 `"library":"diverse"` 选用四种经过原生验证的节点顺序。案例 11 和 12 还可以同时传入 `"probe":"regression"`。此时三组都会看到旧程序在当前输入上已经正确的证据，检索会排除要求旧程序必须出错的节点顺序。

两输入递归复核使用 `mode: "recursive_suite"`，适用于案例 11 和 12。传入已在同一个 RSI-Flow 进程验证通过的 `parent` 流程 ID。模型生成外层流程，复用父流程和摘要 Skill。后端分别执行原反例和独立回归输入，`suite` 保存逐输入回执，`verification.passed` 表示两条输入均通过。进化对照只在检测到旧输出已正确而被错例检查阻断时尝试移除该检查，两条输入均通过才采用候选结构。

独立验收可以在原生引擎请求中传入 `"probe":"acceptance"`，使用案例 11 或 12 冻结的第三条输入。回退实测在案例 11 注入一条过度乐观的基线复用规则，该规则通过开发输入，但在留出的输入上失败。保留原父流程的结果由重新执行独立输入核实。

剩余 67 题的前瞻评测使用 `POST /api/week5/full-benchmark`，请求体包含 `task` 和 `stage`。`baseline` 优先复判已归档程序，缺失时调用 Qwen 生成程序。正式判分失败后可以进入一次 `revision`。原生 `WEEK5_FULL_JUDGE` 节点用固定版本的禁网 Linux 镜像执行完整测试组。模型请求只包含题面、接口、待修订程序和判题错误类别。

运行页 `/week5` 默认开启「按基线结果调整人工结构」。启用后，后端会复用同一请求的基线回执，并继续验证修订候选。第五周新题对照使用 `POST /api/week5`，传入 `study: "prospective_structure"`，案例范围为 20–31，支持 `signature`、`guided` 和 `concise`。可启用 `checkApplicability` 与 `reuseBaseline`。

[完整验收和启动说明](https://github.com/156281529-bit/evoagentbench-qwen35plus/tree/main/week5)
