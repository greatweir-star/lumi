# Changelog

## 2026-08-05 · v0.2.0 Preview

### Added

- 新增统一固件 readiness 契约，只有真实存在且非空的必需产物才能开放 Browser Flash。
- 新增 V1 API 验收测试，覆盖设计推荐、安装包、Runtime Blueprint、Runtime FS、Debugger 和固件 readiness。
- 新增发布门禁中的完整工作区测试、生产构建和固件源码新鲜度检查。

### Changed

- 所有 Workspace、Runtime FS、Firmware Manifest 和 Device Debugger 版本统一升级为 `0.2.0`。
- 模拟部署不再返回设备 `online`，而是明确返回 `preview` 和 `realFlashPerformed: false`。
- API、设计工作台与 Web 写入页统一忽略 manifest 中静态 `available` 声明，以真实非空文件为准。

### Boundaries

- v0.2.0 可以作为 Preview 发布，支持本机构建、安装包、合并镜像、写入入口和调试协议演示。
- 实体 ESP32-S3 的擦除、写入、校验、串口 JSON-RPC、FATFS 与存储持久化仍需真机记录。

## 2026-07-02

### Added

- 新增“想清楚要做什么”轻量设计工作台：支持自然语言/模板输入、认证组件库推荐、软硬件 BOM、能力清单、技能清单和装机交接。
- 新增设计阶段后端 API：组件库、方案列表、按想法推荐、ESP32-S3 智能体安装包预览。
- 新增 ESP32 外设组件库、模型服务库和 ESP32-S3 智能体安装包目录。

### Changed

- V1 目标从单独“四步装机”升级为“轻量设计入口 + 四步装机”，先覆盖从想法到可装机方案的最短闭环。
- 首页入口调整为“开始设计 / 直接装机”，产品阶段使用更通俗的“想清楚、装进设备、用起来”表达。
- 设计工作台会优先调用后端推荐和安装包接口，API 不可用时保留本地预览降级。

## 2026-07-01

### Changed

- 产品规划明确为设计态、生产态 / 配置态、运行态三阶段。
- V1 MVP 收敛为生产态上线闭环，暂不承诺自动 BOM 设计态和完整 OTA 运行态。
- V1 用户流程进一步收敛为 4 个显性步骤：选方案、确认大脑、一键写入、开机检查；生成安装包、准备刷机、结果留档等技术步骤默认后台自动完成。
- 商业模式明确为平台基础能力免费，通过认证硬件渠道、软件组件、模型服务、运行态服务和企业支持变现。
- Roadmap 新增设计态里程碑，并要求 V1 以工作台串联 Runtime、Runtime FS、Browser Flash、Device Debugger、Skills Lab 和 Dataset。

## 2026-06-29

### Changed

- 英文名统一为 LumiForge。
- npm workspace scope 统一为 `@lumiforge/*`。
- MVP 从普通演示版升级为 AI Native Runtime 基线。
- README、PRD、Architecture、Roadmap、Codex 任务入口统一更新。

### Added

- `docs/AI_NATIVE_MVP.md`
- `docs/ESP_CLAW_PARITY.md`
- `docs/API.md`
- `docs/RUNTIME_DEPLOYMENT_UNIT.md`
- `docs/NAMING.md`
- `packages/agent-runtime/src/ai-native.ts`
- `packages/core/src/naming.ts`
- `templates/runtime/esp-claw-compatible.json`
- Runtime Blueprint API endpoints

### Runtime Scope

MVP 基线对齐 ESP-Claw：Agent Core、LLM+Lua、Event Router、Capability Runtime、Local Memory、Skills、MCP Server/Client、IM Platform、Web Console、Runtime FS、Browser Flash。
