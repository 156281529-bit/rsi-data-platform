# 我的前端项目 · rsi-data-platform

在提供的 ymxiong/rsi-flow-platform 原 Next.js、Redux 和 @horsecoder/flow 项目中加入 /cases 页面。
保留原 app、src、登录页、ReduxProvider、前端流程引擎及画布依赖。
后端项目 https://github.com/156281529-bit/rsi-data-spring-boot 。

## 十条案例

public/cases/case1.json—case10.json 是调整后的前端流程定义。
每个 JSON 定义编号校验、调用原后端和结果复核三个节点，由提供的 @horsecoder/flow load/register/run 实际执行。
页面展示公开输入、人工参与调整、原程序与修订程序实际输出，以及为什么出现该结果。
点击“运行全部 10 条”，应显示 10/10。

## 启动

需要 Node.js 20.9+、npm，先启动后端的 python start-cases.py。

```sh
git clone https://github.com/156281529-bit/rsi-data-platform.git
cd rsi-data-platform
npm install
npm run build
npm start
```

默认访问 http://127.0.0.1:3000/cases 。后端地址由 CASE_BACKEND_URL 配置，默认 http://127.0.0.1:39915。
前端同源 API 转发至原后端 /api/engine/flow，不在浏览器中保存模型密钥。
公开重放无需调用模型。内部 SDK 二进制不在本仓库上传。

前端框架实现沿用提供的 @horsecoder/flow 与 visual-core 0.3.12，未修改实现。
vendor/visual-core 中为原项目已发布的前端组件及类型，保留原 package 元信息。
后端 analysis/why1.md—why10.md 和 case-workbench/results/result1.json—result10.json 逐条配对说明。
本次移除了构建期 Google 字体下载依赖，并保留原 Redux 页面布局。

## 本轮验收

2026 年 11 月 28 日原项目 npm run build 及页面实际点击十条运行通过，显示 10/10。构建复用了同版本本机依赖，完全无缓存安装尚未验证。当前 TypeScript 检查覆盖实际 app 入口及导入依赖，保留但未接入的上游模板组件存在缺失生成模型，未列入本次案例验收。
