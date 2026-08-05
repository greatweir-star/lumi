# LumiForge Remaining Work

## 当前判断

LumiForge 已完成平台骨架、数据资产骨架、端侧 C Runtime 骨架、Skills Lab metadata import/review、Runtime FS Package Compiler、Browser Flash manifest preview 和 ESP-IDF demo build skeleton。

距离真正 AI Native 智能硬件平台，还需要完成以下闭环。

## P0：MVP 必须完成

### 1. 真实固件产物

- 状态：已在本机 ESP-IDF 5.5.4 跑通 `firmware/lumiforge-agent-c/examples/esp_idf_agent_demo` build。
- 已产出 bootloader、partition-table、ota-data、app binary，并可收集到 `firmware/esp32s3/`。
- 已按真实文件存在状态动态计算 readiness；release URL 仍是后续发布链路。

### 2. Runtime FS image

- 状态：已实现 FAT16 image builder。
- 已对齐 `runtimefs` 分区 offset `0x210000` 和 size `0x5c0000`。
- 已生成 `dist/runtime-fs/runtimefs.bin`，并通过 `/runtime/fs-package/image.bin` 提供下载。
- ESP-IDF demo 启动时会尝试把 `runtimefs` 分区只读挂载到 `/fatfs`，并把 `storage` 分区可写挂载到 `/storage` 供本地记忆和调试写入。

### 3. Browser Flash writer

- 状态：已接入 ESP Web Tools install button 和 merged image manifest。
- readiness 不是 `ready_to_flash` 时仍禁止真实写入。
- 已补充 ESP32-S3 硬件冒烟计划，可输出到 `dist/hardware-smoke/`。
- 剩余：实体 ESP32-S3 连接后的芯片识别、擦除、写入、校验、失败回滚尚未真机验证。

### 4. Device Debugger protocol

- 状态：已定义 LumiForge Serial JSON-RPC preview protocol，并接入 API preview runtime、Web Serial client 和 ESP32-S3 demo 固件 dispatcher。
- 已支持状态读取、日志读取、文件读取、文件写入、事件注入、记忆搜索、Lua run-script、LLM complete、capability enable。
- Web Serial client 已支持 line-delimited JSON-RPC request/response；固件 demo 已支持 `ping`、`runtime.get_state`、`runtime.get_logs`、`fs.list`、`fs.read`、`fs.write`、`memory.append`、`memory.search`、`router.match`、`event.inject`、`lua.run_script`。
- 剩余：实体 ESP32-S3 串口交互、真机状态同步、FATFS 挂载与文件读写尚未硬件验证。

### 5. Event Router DSL

- 状态：已定义 TS Event Router DSL 与 matcher，并生成 Runtime FS rules。
- 已加入 C Runtime 轻量规则匹配器，可匹配 type/source/name/payload_contains。
- 剩余：button/timer/system 硬件 adapter 和规则持久化热加载。

### 6. Local Memory structured store

- 状态：已实现 TS 结构化 memory_records append/search、tag index、digest 和隐私/secret 过滤；固件 JSON-RPC demo 已有 `/storage` 可写挂载路径和 `memory.append` 入口。
- Runtime FS preview 已输出 memory_records、memory_index、memory_digest。
- 剩余：ESP-IDF FATFS/NVS 上的结构化检索和 compact/digest 后台任务。

### 7. LLM Provider adapter

- 状态：已实现 OpenAI-compatible / Qwen / DeepSeek / Ollama provider config 与 HTTP request adapter；默认 mock provider 不会假装真实云端调用。
- 已支持 tool result 拼接回 prompt。
- 剩余：ESP-IDF HTTP client adapter、密钥灌装、prompt budget 和真实工具调用循环。

### 8. Lua Engine

- 状态：已实现 TS `lua.run_script` preview shim 和 C `lua_run_script` tool skeleton，固件 JSON-RPC demo 可调用 `lua.run_script` preview，包含 blocked API、权限、超时、日志/错误结构。
- 剩余：真正 Lua VM 选型/集成、ESP-IDF component、异步任务和脚本模块管理。

## P1：生态闭环

### 9. Skills Lab decision flow

- Review Queue 支持 approve / reject / require sandbox / clean-room rewrite。
- Approved package 转 Runtime FS install plan。
- Skill package versioning 和 signing。

### 10. MCP Server / Client

- Device tool manifest。
- MCP server transport。
- MCP client allowed server registry。
- 鉴权与权限边界。

### 11. IM Platform

- Local Chat 到设备事件。
- Telegram / Custom Webhook adapter。
- 消息写入 session 和 memory。

### 12. Claw Dataset pipeline

- `claw:new` 生成器。
- 状态：已增加 ESP32-S3 硬件冒烟计划、`claw:smoke-plan`、`claw:write-result` dry-run/写入和 Compatibility Matrix 指标回写。
- 剩余：真实硬件测试结果采集、日志归档、更多 Claw 生成器和自动化回归执行器。

## P2：量产运营

### 13. 数据库与用户项目

- PostgreSQL。
- 用户/团队/项目/设备模型。
- 项目持久化和模板复制。

### 14. OTA 与设备运营

- OTA manifest。
- 设备分组。
- 远程日志。
- 灰度发布。

## 粗略剩余工作量

以一个人快速推进的 MVP 口径：

- P0 可演示 MVP：约 5-7 个主要开发模块，主要集中在真机验证、固件内真实 FS/LLM/Lua、硬件事件 adapter。
- P1 生态闭环：约 4-6 个主要开发模块。
- P2 量产运营：约 4-5 个主要开发模块。

最短路径不是先做运营，而是先完成：

```text
ESP-IDF build -> Runtime FS image -> Browser Flash writer -> Device Debugger protocol -> Event Router -> Memory -> LLM adapter -> Lua Engine
```
