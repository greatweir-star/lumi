# 《灵机工坊 LumiForge》产品需求文档 PRD v0.3

## 1. 产品定位

灵机工坊英文名统一为 LumiForge。LumiForge 是 AI Native 一站式智能硬件创造平台，面向 AI 硬件创业者、独立开发者、方案商和内容型硬件产品团队，最终提供从产品设计、端侧 Agent Runtime、能力配置、浏览器烧录、在线调试、接口协议、OTA 到模板与技能市场的完整链路。

一句话：让开发者不用从 0 搭嵌入式系统，也能把具备 Agent Core、LLM+Lua、事件路由、本地记忆、Skills、MCP 和 Web Console 的智能体灌进真实硬件。

### 1.1 产品三阶段

LumiForge 的长期产品形态分为三个阶段：

1. 想清楚要做什么：用户通过自然语言和交互式问答描述想创造的智能硬件。平台在限定组件库内完成需求收敛，生成产品方案、软硬件 BOM、成本估算、能力清单、推荐模型、推荐 Skills、硬件连接关系和装机计划。早期组件库以 ESP32-S3、已适配传感器/外设、已验证智能体版本、Skills 和模型服务为主。
2. 装进设备：用户拿到一个已选定的硬件与智能体方案后，只需要完成选方案、确认大脑、一键写入、开机检查四个显性步骤。生成安装包、准备刷机、产物检查、manifest 对齐和结果留档应尽量由后台自动完成。
3. 用起来和持续更新：设备上线后，平台提供设备身份、接口协议、用户自有管理软件对接、OTA、远程配置、日志、遥测、运行状态、模型/Skill/规则更新和运维权限。

V1 优先制作“想清楚 + 装进设备”的极简闭环，其中显性界面先聚焦“装进设备”。“用起来和持续更新”先在数据模型、接口协议和页面入口上预留，不作为第一版上线验收范围。

### 1.2 商业模式

LumiForge 平台基础能力免费，降低智能硬件创造门槛。商业化不依赖对平台本身收费，而是围绕“认证组件库 + 供应渠道 + 软件服务 + 模型服务 + 运行态服务”变现：

- 硬件渠道：用户可从 LumiForge 推荐或认证渠道购买开发板、传感器、屏幕、音频、外壳、线材和量产套件。
- 软件组件：认证 Runtime、固件 Profile、Skills、Agent 模板、行业能力包和集成服务可以形成付费或分成。
- 模型服务：支持用户绑定自己的模型 API Key，也预留通过 LumiForge 购买模型额度、托管推理或企业模型网关的路径。
- 运行态服务：OTA、设备管理、日志、遥测、灰度发布、远程配置、团队协作和企业支持可作为后续付费能力。
- 生态认证：通过 LumiForge Certified Hardware / Runtime / Skill / Model 标识建立兼容性背书，提升平台供应链议价能力和用户购买信任。

## 2. V1 MVP 重定义：轻量设计入口 + 四步装机闭环

V1 不是普通的项目创建器，也不是单独的在线烧录器。V1 先把“想清楚”和“装进设备”合并成一条小白能理解的路线：先在限定组件库里生成一套可装机方案，再围绕“已知硬件 + 已知 Runtime + 已知 Skills/模型配置”跑通生产态闭环，证明一个智能体部署单元可以被构建、烧录、验收和保存。

V1 暂不覆盖：

- 自动生成完整硬件 BOM 与工业设计方案。
- 开放式第三方硬件自由组合。
- 小批量量产、批次管理和出厂质检。
- 完整 OTA 与远程设备运营。
- 第三方 Skill 商店交易闭环。

V1 仍必须保留 AI Native Runtime 的能力骨架：

- Agent Core：设备端 Agent Loop、上下文组装、工具调用、会话管理。
- LLM + Lua：LLM 动态决策，Lua 确定性本地规则执行。
- Event Router：按钮、传感器、视觉、语音、IM、定时、系统事件统一路由。
- Capability Runtime：硬件、系统、网络、IM、MCP、Lua、Skill、文件等能力统一注册和启停。
- Local Memory：本地结构化长期记忆、标签索引、用户画像、身份、灵魂文件。
- Skills：SKILL.md、脚本、资源、安装、启停、权限和市场化分发。
- MCP Server / Client：设备既能被外部 Agent 调用，也能主动调用外部服务。
- IM Platform：Local Chat、微信、QQ、飞书、Telegram、Custom Webhook 的接口层。
- Web Console：状态、聊天、设置、记忆、Capabilities、Lua 模块、文件、规则、调度、Skills。
- Runtime FS：sessions、memory、skills、scripts、router_rules、scheduler、static、inbox。

## 3. 目标用户

- AI 硬件创业者：需要快速做原型并验证可量产链路。
- 独立开发者：希望低门槛制作 AI 吧唧、桌宠、语音助手等设备。
- 方案商：需要更快交付客户项目，并沉淀可复用 Runtime 和模板。
- 内容/IP 团队：希望把角色、人格、内容做成可交互硬件周边。

## 4. 首批硬件

- ESP32-S3 屏幕开发板
- M5Stack CoreS3
- 小智 ESP32 语音硬件
- Seeed XIAO ESP32S3 Sense
- 后续扩展 ESP32-P4 / ESP32-C5 / ESP32-S31 / Raspberry Pi / nRF / STM32 / Linux SBC

## 5. V1 核心流程

1. 想清楚：用户用一句话或模板描述想做的智能硬件。平台在认证组件库里推荐硬件、智能体模板、Skills、模型服务路径和采购提示。
2. 生成清单：平台输出第一版软硬件 BOM、能力清单、技能清单和装机交接说明。价格和库存以认证渠道为准，不在本地静态承诺。
3. 选方案：用户选择一个平台已经适配过的设备方案，例如 ESP32-S3 + LumiForge Agent Demo。
4. 确认大脑：用户确认智能体模板、默认技能、记忆和规则。小白用户可以直接使用默认值。
5. 一键写入：用户连接设备并点击写入。平台在后台自动生成 Runtime FS image、检查 bootloader/partition/app/runtimefs、准备 manifest，并在 readiness 不满足时禁止真实写入。
6. 开机检查：用户确认设备能启动、通信和保存结果。平台后台读取 runtime state、日志、文件、事件路由、Lua 调用和 memory 写入结果，并保存上线记录。

## 6. V1 MVP 验收标准

- 前端默认进入“想清楚/装进设备”主流程，而不是模块说明页。
- 设计工作台能基于限定组件库给出推荐方案、软硬件 BOM、能力清单、技能清单和装机交接，不假装已经完成完整工业设计或真实报价。
- 装机工作台能用 4 个显性步骤引导用户完成选方案、确认大脑、一键写入和开机检查；生成安装包、准备刷机、结果留档等技术步骤默认后台自动完成。
- API 能返回 Runtime Blueprint。
- 项目能生成 Agent Config、Capability Manifest、Memory Config、MCP Config、Web Console Modules。
- 部署单元包含固件 Profile、Agent Config、Skills、Router Rules、Runtime FS image 和设备身份。
- readiness 能根据真实 binary 是否存在，从 `missing_binaries` 进入 `ready_to_flash`。
- Browser Flash 在 readiness 不满足时禁止真实写入；满足时进入芯片识别、擦除、写入、校验状态机。
- Debugger 能查看 runtime state、事件路由、记忆、Capabilities、Skills、文件系统和串口日志。
- 所有页面必须清楚标注真实构建、Preview、Mock 和待真机验证状态，不能假装真机已验证。
