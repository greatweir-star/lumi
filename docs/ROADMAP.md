# 《灵机工坊 LumiForge》开发路线图

## 产品阶段总览

LumiForge 的长期产品路径分为三个用户能理解的阶段：

- 想清楚要做什么：通过交互式需求收集生成产品方案、软硬件 BOM、能力清单、成本估算和推荐采购清单。该阶段依赖平台认证组件库，早期限定在 ESP32-S3 及已适配组件、Runtime、Skills 和模型服务内。
- 装进设备：把已选定方案变成可构建、可烧录、可验收的设备部署包。V1 的显性流程只聚焦这一阶段。
- 用起来和持续更新：设备上线后的接口协议、OTA、远程配置、日志、遥测、设备管理和用户自有管理软件对接。

商业化路径：平台基础能力免费，主要通过认证硬件渠道、软件组件、模型服务、运行态服务和企业支持变现。

## V1 范围：轻量设计入口 + 四步装机闭环

第一版不追求完整自动工业设计，也不开放任意硬件自由组合。V1 先把“想清楚”和“装进设备”合在一起：用户先用自然语言或模板选择描述想做的设备，平台在限定组件库内生成推荐方案、软硬件清单、能力清单和采购提示，然后交给四步装机流程。

```text
想法描述 -> 推荐方案 -> 生成清单 -> 选方案 -> 确认大脑 -> 一键写入 -> 开机检查
```

V1 的用户体验应以“设计工作台 + 装机工作台”为中心，而不是以分散模块页面为中心。Runtime、Runtime FS、Browser Flash、Device Debugger、Skills Lab 和 Dataset 都应该在后台服务于这条主流程，技术名只在展开的技术细节和研发视图中出现。

## Milestone 0：命名与架构校准

状态：已完成。

- 英文名统一为 LumiForge。
- npm workspace scope 统一为 `@lumiforge/*`。
- README / PRD / 前端文案升级为 AI Native Runtime 定位。
- 新增 `AiNativeRuntimeBlueprint`、Capability、Memory、Skills、MCP、IM、Web Console、Runtime FS 类型抽象。
- 新增 ESP-Claw 能力对齐清单。

## Milestone 1：AI Native Runtime Blueprint API

目标：让平台能返回完整 Runtime Blueprint，而不是只返回设备和模板。

任务：

- 新增 `/runtime/blueprint` API。
- 新增 `/runtime/capabilities` API。
- 新增 `/runtime/filesystem` API。
- 新增 `/runtime/web-console-modules` API。
- 新增 Runtime Profile 模板数据。
- Agent Studio 显示 Runtime 配置矩阵。

验收：前端可以看到 Agent Core、Capability Runtime、Event Router、LLM+Lua、Memory、Skills、MCP、IM、Web Console、Runtime FS 的完整配置面。

## Milestone 2：ESP-Claw Compatible Runtime Profile

目标：复刻 ESP-Claw 的能力面，形成 `esp-claw-compatible` Profile。

任务：

- Agent Core 配置结构。
- Capability Registry。
- Event Router Rules。
- Local Memory 文件布局。
- Skills 包结构。
- MCP Server / Client 配置。
- IM 平台配置。
- Web Console 信息架构。
- Runtime FS 初始化包。

验收：部署单元不再只是固件，而是 Firmware + Runtime FS + Agent Config + Skills + Router Rules + Memory Seed。

## Milestone 3：Web Console / Device Debugger

目标：在平台侧实现 ESP-Claw Web 控制台能力的开发者版本。

任务：

- 系统状态页。
- 在线聊天页。
- 基础设置页。
- LLM 设置页。
- IM 设置页。
- 网络与搜索设置页。
- 记忆管理页。
- Capabilities 管理页。
- Lua 模块管理页。
- 文件管理页。
- Scheduler / Router Rules / Skills 管理页。

验收：即使还没连真机，也能通过模拟 runtime state 展示完整调试体验。

## Milestone 4：真实设备连接

目标：通过浏览器连接真实 ESP32-S3 设备。

任务：

- Web Serial 连接封装。
- 串口日志读取。
- 串口断开和错误处理。
- 浏览器兼容性提示。
- 设备身份识别。

## Milestone 5：真实烧录与灌装

目标：能刷写 ESP32-S3 固件，并灌装 Runtime Profile。

任务：

- 接入 esptool-js 或 ESP Web Tools 能力。
- 固件 manifest 管理。
- bootloader / partition / app offset 配置。
- Runtime FS 初始化包写入。
- Agent Config 写入。
- Skills / Lua / Router Rules 写入。
- 烧录进度和错误诊断。

## Milestone 6：Skills / Lua / MCP 生态

目标：LumiForge 从开发工具升级为智能硬件 Agent 生态平台。

任务：

- Skills Marketplace。
- Lua 脚本管理。
- Capability 权限模型。
- MCP 工具目录。
- Skill 安全审查和信任等级。
- 模板发布、复制和版本管理。

## Milestone 7：量产与设备运营

目标：支持硬件团队使用 LumiForge 做小批量量产和设备运营。

任务：

- PostgreSQL 数据模型。
- 用户项目保存。
- 批量烧录。
- OTA 任务模型。
- 设备分组。
- 远程日志。
- 灰度发布。
- 团队协作和权限。

## Milestone 8：设计态产品创造

目标：把 LumiForge 从生产态工具升级为智能硬件创造入口。

任务：

- 状态：V1 已新增轻量设计工作台，支持自然语言/模板输入、认证组件库匹配、推荐方案、软硬件 BOM、能力清单、技能清单和装机交接。
- 自然语言需求收集继续增强为多轮问答。
- 产品方案生成继续增强为可保存项目。
- 认证组件库匹配继续扩展更多硬件、传感器、外壳和模型服务。
- 软硬件 BOM 继续接入真实渠道价格和库存。
- 成本估算和采购建议。
- 硬件连接图和装配说明。
- 从设计方案一键生成生产态项目。
