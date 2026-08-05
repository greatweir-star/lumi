# LumiForge AI Native MVP 定义

## 1. 结论

LumiForge 的第一版 MVP 聚焦“轻量设计入口 + 四步装机”。它不是普通的智能硬件模板平台，也不是单独的在线烧录器，而是先把用户想法收敛成限定组件库内的可装机方案，再把这个硬件与智能体方案配置、构建、烧录、验收并保存成可复用部署 Profile。

MVP 目标：

> 通过浏览器完成 Runtime 配置、固件烧录与 Runtime FS 灌装，让设备运行一个具备 Agent Core、LLM+Lua、Event Router、Capability Runtime、本地记忆、Skills、MCP 双向能力、IM 接口与 Web Console 骨架的端侧智能体。

长期产品会覆盖“想清楚要做什么、装进设备、用起来和持续更新”。V1 承诺“想清楚”的轻量版和装机闭环：

- 想清楚要做什么：V1 做自然语言/模板输入、推荐方案、限定组件库匹配、第一版软硬件 BOM、能力清单、技能清单和装机交接；暂不做开放式硬件组合、完整工业设计、真实报价和库存承诺。
- 装进设备：V1 主战场，用户显性流程收敛为选方案、确认大脑、一键写入、开机检查；生成安装包、准备刷机、结果留档等技术步骤默认后台自动完成。
- 用起来和持续更新：暂不做完整 OTA、设备分组、远程遥测和用户自有管理软件对接，只预留设备身份、接口协议和 manifest 数据。

## 2. MVP 必须包含的运行时模块

### 2.1 Agent Core

- Agent Loop
- 会话管理
- 上下文组装
- 工具调用
- LLM 调用策略
- 云边协同策略
- 运行时状态机

### 2.2 LLM + Lua 混合引擎

- LLM 负责动态决策与生成行为逻辑。
- Lua 负责确定性、本地、毫秒级规则执行。
- 经确认的关键行为应固化为本地脚本或路由规则。

### 2.3 Event Router

- 统一事件总线。
- 支持按钮、传感器、摄像头、音频、IM、定时任务、系统事件。
- 支持本地规则匹配。
- 无本地规则时进入 Agent/LLM 决策。

### 2.4 Capability Runtime

能力统一抽象为 Capability Manifest：

- 硬件能力：屏幕、摄像头、音频、按钮、GPIO、I2C、UART、ADC、触摸、灯带、电量计、IMU、红外等。
- 系统能力：时间、重启、内存、网络状态、文件系统。
- 网络能力：HTTP 请求、Web Search。
- Agent 能力：Skill 管理、路由管理、子 Agent 管理、LLM 图像分析。
- MCP 能力：MCP Server / MCP Client。
- Lua 能力：Lua Runtime 与 Lua 模块管理。

### 2.5 Local Memory

- 本地结构化长期记忆。
- JSONL 记忆记录。
- 标签/关键词索引。
- 人类可读记忆文件。
- 用户画像、身份、灵魂文件。
- 支持本地刷新、检索和导出。

### 2.6 Skills

- Skill 以 SKILL.md 为入口。
- Skill 可以包含脚本和资源。
- Skill 应声明依赖、权限、触发方式和适用硬件。
- 平台需要支持安装、卸载、启用、禁用、更新和安全审查。

### 2.7 MCP Server / Client

- 设备作为 MCP Server，对外暴露自身硬件与 Agent 能力。
- 设备作为 MCP Client，主动调用外部工具和服务。
- LumiForge 平台需要管理 MCP 工具权限、白名单和调用日志。

### 2.8 IM Platform

MVP 至少设计接口，逐步实现：

- Local Chat
- 微信
- QQ
- 飞书
- Telegram
- Custom Webhook

### 2.9 Web Console

Web Console 不是可选项，MVP 必须包含信息架构：

- 系统状态
- 在线聊天
- 基础设置
- LLM 设置
- IM 设置
- 网络和搜索设置
- 记忆管理
- Capabilities 管理
- Lua 模块管理
- 文件管理
- Scheduler
- Router Rules
- Skills 管理

### 2.10 Runtime File System

默认文件系统布局：

```text
/fatfs
  /sessions
  /memory
    MEMORY.md
    memory_records.jsonl
    memory_index.json
    memory_digest.log
    user.md
    soul.md
    identity.md
  /skills
    /skill_id
      SKILL.md
      /scripts
  /scripts
  /router_rules
  /scheduler
  /static
  /inbox
```

## 3. MVP 交付标准

第一版演示不以“能创建项目”为终点，而以“能证明 AI Native Runtime 能被配置、构建、灌装和调试”为终点。

最低验收：

1. 前端默认进入“想清楚/装进设备”主流程，按步骤引导用户完成从方案到验收的闭环。
2. 设计工作台能在限定组件库里推荐硬件、智能体、Skills 和模型服务路径，并生成第一版软硬件 BOM 与装机交接说明。
3. API 能返回 Runtime Blueprint。
4. 项目能生成 Agent Config、Capability Manifest、Memory Config、MCP Config、Web Console Modules。
5. Runtime FS Package 能生成 FATFS/SPIFFS image，并与固件 manifest 分区 offset 对齐。
6. 固件流程能产出 bootloader、partition table、app binary、runtimefs binary 和 ESP Web Tools manifest。
7. Browser Flash readiness 能根据真实产物状态阻止或允许写入。
8. Debugger 能查看 runtime state、事件路由、记忆、Capabilities、Skills、文件系统和串口 JSON-RPC 结果。
9. 所有尚未真机验证的能力必须标记为 preview、mock 或待真机，不能假装已完成硬件验证。
