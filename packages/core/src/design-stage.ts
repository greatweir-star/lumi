import type { AgentTemplate, HardwareTarget } from "./index";

export type DesignSkillCatalogItem = {
  id: string;
  name: string;
  description: string;
  permissions?: string[];
  triggers?: string[];
  installSource?: string;
  trustLevel?: string;
  mvpStatus?: string;
};

export type DesignBomItem = {
  name: string;
  role: string;
  note: string;
  source: "认证库" | "可选配件" | "后续确认";
};

export type DesignPlan = {
  id: string;
  title: string;
  plainName: string;
  summary: string;
  idealUser: string;
  status: "可装机预览" | "方案预览";
  confidence: number;
  agent: {
    id: string;
    name: string;
    persona: string;
    wakeWord: string;
  };
  hardware: {
    id: string;
    name: string;
    chip: string;
    memory: string;
    note: string;
  };
  hardwareBom: DesignBomItem[];
  softwareBom: DesignBomItem[];
  abilities: string[];
  skills: Array<{
    id: string;
    name: string;
    description: string;
    status: string;
  }>;
  handoff: {
    readyForInstall: boolean;
    headline: string;
    nextHref: string;
    notes: string[];
  };
};

const abilityLabels: Record<string, string> = {
  agent_runtime: "能运行智能体",
  wifi: "能联网",
  ble: "能蓝牙配网",
  display: "能显示表情和文字",
  touch: "能触控",
  microphone: "能听到声音",
  speaker: "能说话",
  camera: "能拍照识别",
  button: "能按键触发",
  led: "能用灯光反馈",
  battery: "能移动使用",
  web_serial_flash: "能浏览器写入",
  ota: "预留远程更新",
  gpio: "能接扩展硬件",
  i2c: "能接传感器",
  uart: "能串口通信"
};

const planOrder = [
  "desktop-pet",
  "voice-assistant-kit",
  "ai-badge-companion",
  "vision-assistant"
];

const plainNames: Record<string, string> = {
  "desktop-pet": "桌面陪伴助手",
  "voice-assistant-kit": "语音问答盒子",
  "ai-badge-companion": "会聊天的吧唧",
  "vision-assistant": "拍照识别助手"
};

const idealUsers: Record<string, string> = {
  "desktop-pet": "适合想做工位陪伴、礼品硬件、直播互动设备的团队。",
  "voice-assistant-kit": "适合先把语音唤醒、问答和工具调用跑通的团队。",
  "ai-badge-companion": "适合 IP 周边、活动胸牌、粉丝互动硬件。",
  "vision-assistant": "适合学习助手、物品识别、轻量视觉问答原型。"
};

function findAgent(agentTemplates: AgentTemplate[], id: string) {
  const agent = agentTemplates.find((item) => item.id === id);
  if (!agent) throw new Error(`Missing agent template: ${id}`);
  return agent;
}

function findDevice(devices: HardwareTarget[], id: string) {
  const device = devices.find((item) => item.id === id);
  if (!device) throw new Error(`Missing device template: ${id}`);
  return device;
}

function findSkill(skills: DesignSkillCatalogItem[], id: string) {
  return skills.find((item) => item.id === id);
}

function requiredAccessoryFor(agent: AgentTemplate): DesignBomItem[] {
  const items: DesignBomItem[] = [
    {
      name: "USB-C 数据线",
      role: "连接电脑并写入设备",
      note: "需要支持数据传输，不只是充电线。",
      source: "可选配件"
    },
    {
      name: "外壳 / 支架",
      role: "让原型更接近产品形态",
      note: "第一版可先用 3D 打印或通用支架。",
      source: "后续确认"
    }
  ];

  if (agent.requiredCapabilities.includes("speaker")) {
    items.push({
      name: "扬声器组件",
      role: "语音播报",
      note: "若开发板已集成扬声器，可不单独购买。",
      source: "可选配件"
    });
  }

  if (agent.requiredCapabilities.includes("microphone")) {
    items.push({
      name: "麦克风组件",
      role: "语音输入",
      note: "若开发板已集成麦克风，可不单独购买。",
      source: "可选配件"
    });
  }

  if (agent.requiredCapabilities.includes("camera")) {
    items.push({
      name: "摄像头组件",
      role: "拍照识别",
      note: "优先选择组件库中已适配的 ESP32-S3 摄像头方案。",
      source: "认证库"
    });
  }

  return items;
}

export function matchDesignPlanId(text: string, plans: Pick<DesignPlan, "id">[]) {
  const input = text.toLowerCase();
  if (input.includes("语音") || input.includes("问答") || input.includes("说话")) return "voice-assistant-kit";
  if (input.includes("拍照") || input.includes("识别") || input.includes("摄像") || input.includes("视觉")) return "vision-assistant";
  if (input.includes("吧唧") || input.includes("胸牌") || input.includes("周边")) return "ai-badge-companion";
  if (input.includes("桌") || input.includes("宠物") || input.includes("陪伴")) return "desktop-pet";
  return plans[0]?.id ?? "";
}

export function createDesignPlan(input: {
  agentId: string;
  devices: HardwareTarget[];
  agentTemplates: AgentTemplate[];
  skills: DesignSkillCatalogItem[];
}): DesignPlan {
  const agent = findAgent(input.agentTemplates, input.agentId);
  const hardware = findDevice(input.devices, agent.recommendedHardwareIds[0]);
  const matchedSkills = agent.skills.map((agentSkill) => {
    const skill = findSkill(input.skills, agentSkill.id);
    return {
      id: agentSkill.id,
      name: agentSkill.name,
      description: skill?.description ?? agentSkill.description,
      status: skill?.mvpStatus === "mock" ? "预览技能" : "已适配技能"
    };
  });
  const readyForInstall = agent.maturity === "mvp" && hardware.maturity === "mvp";

  return {
    id: agent.id,
    title: agent.name,
    plainName: plainNames[agent.id] ?? agent.name,
    summary: agent.tagline,
    idealUser: idealUsers[agent.id] ?? agent.description,
    status: readyForInstall ? "可装机预览" : "方案预览",
    confidence: readyForInstall ? 86 : 62,
    agent: {
      id: agent.id,
      name: agent.name,
      persona: agent.defaultPersona,
      wakeWord: agent.defaultWakeWord ?? "灵机灵机"
    },
    hardware: {
      id: hardware.id,
      name: hardware.name,
      chip: hardware.chip,
      memory: `${hardware.flashMB}MB Flash / ${hardware.psramMB ?? 0}MB PSRAM`,
      note: hardware.purchaseNotes ?? "选择认证渠道中同规格硬件。"
    },
    hardwareBom: [
      {
        name: hardware.name,
        role: "主控开发板",
        note: `${hardware.chip}，${hardware.flashMB}MB Flash，${hardware.psramMB ?? 0}MB PSRAM。`,
        source: "认证库"
      },
      ...requiredAccessoryFor(agent)
    ],
    softwareBom: [
      {
        name: "LumiForge Runtime ESP32-S3",
        role: "设备系统和智能体运行环境",
        note: "当前可生成安装包和刷机清单，真机写入仍需连接设备验证。",
        source: "认证库"
      },
      {
        name: agent.name,
        role: "默认设备大脑",
        note: agent.description,
        source: "认证库"
      },
      {
        name: "模型服务",
        role: "对话、理解和生成",
        note: "可绑定自己的模型 Key，后续预留平台模型额度购买。",
        source: "后续确认"
      }
    ],
    abilities: hardware.capabilities
      .filter((capability) => agent.requiredCapabilities.includes(capability) || ["wifi", "web_serial_flash", "ota"].includes(capability))
      .map((capability) => abilityLabels[capability] ?? capability)
      .slice(0, 8),
    skills: matchedSkills,
    handoff: {
      readyForInstall,
      headline: readyForInstall ? "这套方案可以交给装机工作台继续。" : "这套方案还在预览，需要更多适配后再装机。",
      nextHref: `/ai-native?plan=${encodeURIComponent(agent.id)}`,
      notes: [
        "硬件和软件都来自当前限定组件库。",
        "价格不在本地写死，以认证采购渠道报价为准。",
        "设计结果会进入装机 4 步：确认方案、确认大脑、一键写入、开机检查。"
      ]
    }
  };
}

export function createDesignPlans(input: {
  devices: HardwareTarget[];
  agentTemplates: AgentTemplate[];
  skills: DesignSkillCatalogItem[];
}) {
  return planOrder.map((agentId) => createDesignPlan({ ...input, agentId }));
}

export function getDesignPlanByIdFromPlans(plans: DesignPlan[], id?: string | null) {
  return plans.find((plan) => plan.id === id) ?? plans[0];
}
