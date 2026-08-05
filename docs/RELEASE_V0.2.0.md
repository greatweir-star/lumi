# LumiForge v0.2.0 Preview

发布日期：2026-08-05

## 版本定位

v0.2.0 是 LumiForge 第一版可发布 Preview，围绕 PRD v0.3 的“轻量设计入口 + 四步装机闭环”提供可构建、可检查、不会伪造真机结果的演示版本。

## 用户可见能力

- 从一句话或模板生成受控组件库内的推荐方案。
- 查看软硬件 BOM、能力、Skills、模型路径与装机交接。
- 通过四步工作台完成选方案、确认大脑、准备写入和开机检查。
- 生成 Agent Config、Runtime FS FAT16 image、固件 manifest 与 ESP Web Tools 合并镜像。
- 使用 Browser Flash 入口连接 ESP32-S3，并在文件不完整时阻止写入。
- 使用统一 JSON-RPC Preview 协议检查 runtime state、日志、文件、事件、Memory 和 Lua Shim。

## 发布证据

发布前必须通过：

```bash
pnpm test
pnpm build
pnpm claw:validate
pnpm preview:release
```

固件源码发生变化后，还必须在 ESP-IDF 5.5 环境执行：

```bash
cd firmware/lumiforge-agent-c/examples/esp_idf_agent_demo
idf.py build
```

## 未完成的真机边界

- 未记录实体 ESP32-S3 的芯片识别、擦除、写入和校验结果。
- 未记录实体设备串口 JSON-RPC 测试。
- 未记录 `/fatfs` 挂载和 `/storage` 重启持久化测试。
- 固件内 LLM 仍为 stub，Lua 仍为 Preview Shim，MCP 和 IM transport 尚未实现。

因此，本版本可以标记为 `v0.2.0 Preview`，不能标记为 Production 或硬件量产就绪。
