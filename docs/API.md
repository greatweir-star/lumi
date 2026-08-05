# LumiForge API v0.2

## Health

```http
GET /health
```

## AI Native Readiness

```http
GET /ai-native/readiness
GET /ai-native/summary
GET /ai-native/critical-path
GET /ai-native/gaps
```

AI Native Readiness 用于持续追踪 LumiForge 与真正 AI 原生智能硬件平台之间的差距，包括 Agent Core、LLM+Lua、Event Router、Capability Runtime、Local Memory、Skills Lab、MCP、IM、Browser Flash、Claw Dataset 和设备运营。

## Devices

```http
GET /devices
GET /devices/:id
```

## Agent Templates

```http
GET /templates
GET /templates/:id
```

## Design Stage

```http
GET /design/component-library
GET /design/plans
GET /design/plans/:id
POST /design/recommend
GET /design/plans/:id/install-package
GET /design/install-packages/esp32s3/:planId
```

Design Stage 把硬件库、ESP32 外设组件库、Agent 模板、Skill 库、模型服务库、安装包目录、Runtime Profile、固件 manifest 和 readiness 组合成面向用户的“想清楚 -> 装进设备”方案。

`/design/install-packages/esp32s3/:planId` 返回 ESP32-S3 智能体安装包预览，包含：

- Agent package：设备大脑、人格、唤醒词、Skill 列表和 agent config。
- Runtime FS：manifest、文件预览、image endpoint 和 runtimefs 分区 offset。
- Firmware：固件 manifest、ESP Web Tools endpoint、readiness endpoint 和 artifact 状态。
- Commercial bundle：推荐认证硬件组件、模型服务和渠道说明。
- Boundaries：哪些是 preview、哪些是真实 binary 存在、哪些仍未真机验证。

## Skills

```http
GET /skills
GET /skills/:id
```

## Skills Lab

```http
GET /skills-lab/packages
GET /skills-lab/packages/:id
GET /skills-lab/upstreams
GET /skills-lab/imports
GET /skills-lab/imports/:upstreamId
GET /skills-lab/review-queue
GET /skills-lab/review-queue/:id
GET /skills-lab/stats
GET /skills-lab/categories
GET /skills-lab/share-template
POST /skills-lab/packages
POST /skills-lab/packages/:id/install-plan
```

Skills Lab 是社区 Skill / Lua 市场。第三方包默认需要经过来源、许可证、权限、风险和兼容性检查后才能安装。

在线同步和审核工具：

```bash
pnpm skills-lab:sync
pnpm skills-lab:sync:sample
pnpm skills-lab:review
```

同步器只导入 `SKILL.md` 元数据、文件路径、标签和来源指针，不默认复制或执行第三方 Lua。审核器会根据 `datasets/skills-lab/review-rules.json` 生成 review queue。

## Claw Dataset

```http
GET /datasets/claws
GET /datasets/claws/:id
GET /datasets/skill-tests
GET /datasets/skill-tests/results
GET /datasets/compatibility
GET /datasets/hardware-smoke-plan
GET /datasets/hardware-results
GET /datasets/hardware-results/:id
GET /datasets/stats
```

`hardware-smoke-plan` 是 ESP32-S3 Agent Demo 的真机冒烟计划；`hardware-results` 读取 `datasets/results/*.json`，用于把物理板测试证据回流到兼容性矩阵。

## Runtime

```http
GET /runtime/blueprints
GET /runtime/blueprint
GET /runtime/blueprint/:id
GET /runtime/capability-catalog
GET /runtime/capabilities
GET /runtime/filesystem
GET /runtime/web-console-modules
GET /runtime/state
GET /runtime/debugger/protocol
POST /runtime/json-rpc
POST /runtime/events/inject
POST /runtime/memory/search
POST /runtime/lua/run
GET /runtime/deployment-unit
GET /runtime/fs-package/preview
GET /runtime/fs-package/manifest
GET /runtime/fs-package/files
```

Runtime FS Package Compiler 会把 Runtime Profile、Agent Config、Capabilities、Memory Seed、Skills Manifest、Router Rules、Scheduler 和 Device Identity 编译成可写入设备文件系统的 manifest + files。

Device Debugger 使用 LumiForge JSON-RPC preview protocol。API preview 已支持 runtime state、logs、fs read/write、event inject、router match、memory append/search、lua.run_script、llm.complete 和 capability.set_enabled。ESP32-S3 demo 固件已加入可编译的串口 JSON-RPC dispatcher；真机串口交互和文件系统读写仍需硬件验证。

命令行导出：

```bash
pnpm runtime-fs:pack
```

输出目录：

```text
dist/runtime-fs
```

## Browser Flash

```http
GET /flash/manifests
GET /flash/manifests/:id
GET /flash/esp-web-tools/:id
GET /flash/readiness/:id
GET /flash/build-plan/:id
```

Browser Flash 当前提供固件 manifest、ESP Web Tools 预览 manifest、artifact readiness、build plan 和 blocker。真实 binary 缺失时必须保持 `missing_binaries`，不能开放真实写入。

命令行查看固件构建计划：

```bash
pnpm firmware:build-plan
```

## Recommendations

```http
GET /recommendations/:templateId
```

## Projects

```http
POST /projects
GET /projects
GET /projects/:id/agent-config
```

## Deployments

```http
POST /deployments
```

真实部署单元后续必须包含 firmware manifest、runtime profile、runtime fs seed、agent config、skills、skills lab packages、router rules、memory seed 和 device identity。
