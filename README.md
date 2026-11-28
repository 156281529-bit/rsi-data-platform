# rsi-data-platform

第四周任务 4.2 的独立前端项目，提交者 156281529-bit。
页面展示人工确认的流程画布，并通过实际后端调用重放十题、呈现每题诊断、分支及正式判分记录。

## 配套项目

- 后端项目 https://github.com/156281529-bit/rsi-data-spring-boot
- 完整实验与十四道正式修复 https://github.com/156281529-bit/evoagentbench-qwen35plus/tree/main/week4-2

## 环境与启动

需要 Node.js 20.9+、npm 和访问 npm registry 的网络。实际构建版本为 Node.js 24.22.3、Next.js 16.2.6。
先按后端仓库的 README 构建并运行 python start.py，确认 39914 和 39915 已启动。

```sh
git clone https://github.com/156281529-bit/rsi-data-platform.git
cd rsi-data-platform
npm ci
npm run build
npm start
```

打开 http://127.0.0.1:3000 ，首页进入原生模式画布。
点击“运行 10 题”后，页面通过同源 API 调用后端，返回十个独立原生调用号。
原冻结批的历史 Linux 正式判分为 8/10，另两题显示失败和人工分支。
页面重跑公开程序，隐藏组正式分数来自与代码哈希绑定的历史回执。

## 后端地址

服务端默认连接 http://127.0.0.1:39915。
如在不同机器部署，配置环境变量 RSI_RUNNER_URL 为可达的 Python 执行器地址，然后启动或重新构建本项目。
不要将模型密钥写入前端环境变量。

## 编排框架与来源

vendor/visual-core 收录原 visual-core 0.3.12 的发布代码和类型定义。
来源为 https://github.com/ymxiong/rsi-flow-visual ，提交 43b8f53a7c77cbc6ea5f655820dfbe9336cb4452。
框架实现未修改。业务画布与调用页面在 app/context-repair。
前端 SDD 的类型、事件、接口契约及错误处理原则作为参考，本项目沿用 Next.js App Router。

node_modules、.next 和构建缓存不入库。锁文件及兼容原画布 peer dependency 的 .npmrc 已收录。
此前生产构建与实际后端调用已通过，但完全无缓存的 npm ci 尚未完成验证。

