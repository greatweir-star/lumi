import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { compileRuntimeFsPackage, createRuntimeDeploymentUnit } from "@lumiforge/agent-runtime";
import {
  createDesignPlans,
  getDesignPlanByIdFromPlans,
  matchDesignPlanId,
  scoreHardwareForTemplate
} from "@lumiforge/core";
import {
  agentTemplates,
  capabilityCatalog,
  clawPackages,
  compatibilityMatrix,
  devices,
  hardwareComponents,
  installPackageCatalog,
  modelServices,
  runtimeBlueprints,
  skillCatalog,
  skillsLabPackages
} from "./data";
import { getFirmwareReadiness, type FirmwareArtifact } from "./firmware-readiness";
import { getRuntimeStateSnapshot } from "./runtime-state";

const root = process.cwd().includes("apps/api") ? join(process.cwd(), "../..") : process.cwd();
const firmwareManifest = JSON.parse(
  readFileSync(join(root, "templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json"), "utf-8")
);
const espWebToolsManifest = JSON.parse(
  readFileSync(join(root, "templates/firmware/esp32s3/esp-web-tools.preview.json"), "utf-8")
);

function firmwareReadiness() {
  return getFirmwareReadiness({
    root,
    buildProject: firmwareManifest.buildProject,
    artifacts: firmwareManifest.artifacts as FirmwareArtifact[]
  });
}

function designPlans() {
  return createDesignPlans({
    devices,
    agentTemplates,
    skills: skillCatalog
  });
}

function selectedSkillManifests(skillIds: string[]) {
  return skillCatalog
    .filter((skill) => skillIds.includes(skill.id))
    .map((skill) => ({
      id: skill.id,
      name: skill.name,
      entry: "SKILL.md" as const,
      permissions: skill.permissions.filter((permission) =>
        ["filesystem", "network", "hardware", "mcp", "llm", "scheduler"].includes(permission)
      ) as Array<"filesystem" | "network" | "hardware" | "mcp" | "llm" | "scheduler">,
      installSource: skill.installSource === "builtin" ? "local" as const : "skills_lab" as const,
      trustLevel: skill.trustLevel === "builtin" ? "builtin" as const : "community" as const
    }));
}

function createInstallPackage(planId?: string | null) {
  const plans = designPlans();
  const plan = getDesignPlanByIdFromPlans(plans, planId);
  const agent = agentTemplates.find((item) => item.id === plan.agent.id) ?? agentTemplates[0];
  const catalogPackage = installPackageCatalog.find((item) => item.planId === plan.id);
  const runtimeProfile = runtimeBlueprints[0];
  const runtimeState = getRuntimeStateSnapshot();
  const skillIds = plan.skills.map((skill) => skill.id);
  const routerRules = runtimeState.eventRouter.map((rule) => ({
    id: rule.id,
    source: Array.isArray(rule.when.source) ? rule.when.source.join(",") : (rule.when.source ?? "any"),
    action: rule.action.type,
    status: (rule.enabled ? "enabled" : "disabled") as "draft" | "enabled" | "disabled"
  }));
  const agentConfig = {
    projectId: `design-${plan.id}`,
    deviceId: plan.hardware.id,
    agentTemplateId: plan.agent.id,
    persona: plan.agent.persona,
    wakeWord: plan.agent.wakeWord,
    llmProvider: "openai-compatible",
    memoryMode: "local",
    skillIds,
    rules: runtimeState.eventRouter
  };
  const deployment = createRuntimeDeploymentUnit({
    id: `lumiforge-esp32s3-agent-${plan.id}`,
    projectId: `design-${plan.id}`,
    deviceId: plan.hardware.id,
    runtimeProfile,
    agentConfig
  });
  const enrichedDeployment = {
    ...deployment,
    firmwareManifestId: firmwareManifest.id,
    skills: selectedSkillManifests(skillIds),
    routerRules
  };
  const runtimeFsPackage = compileRuntimeFsPackage(enrichedDeployment, {
    generatedAt: "2026-07-08T00:00:00.000Z"
  });
  const readiness = firmwareReadiness();
  const planReady = plan.handoff.readyForInstall;
  const installStatus = !planReady
    ? "design_preview_only"
    : readiness.status === "ready_to_flash"
      ? "ready_to_flash"
      : "missing_binaries";

  return {
    id: enrichedDeployment.id,
    kind: "esp32s3_agent_install_package",
    status: installStatus,
    catalog: catalogPackage ?? null,
    plan,
    target: {
      chip: firmwareManifest.targetChip,
      hardwareId: plan.hardware.id,
      hardwareName: plan.hardware.name,
      firmwareProfileId: firmwareManifest.id,
      runtimeProfileId: runtimeProfile.id
    },
    agentPackage: {
      id: `agent-package-${agent.id}`,
      agentTemplateId: agent.id,
      name: agent.name,
      persona: plan.agent.persona,
      wakeWord: plan.agent.wakeWord,
      skills: plan.skills,
      config: agentConfig
    },
    commercialBundle: {
      hardwareComponents: hardwareComponents.filter((component) => component.compatibleHardwareIds.includes(plan.hardware.id)),
      modelServices: modelServices.filter((service) =>
        plan.id === "vision-assistant" ? service.useCases.includes("vision") : service.useCases.includes("chat")
      ),
      channelNote: "平台基础能力免费；硬件、模型服务、认证 Runtime/Skill 和后续运行态服务可通过 LumiForge 渠道商业化。"
    },
    runtimeFs: {
      manifest: runtimeFsPackage.manifest,
      filePreview: runtimeFsPackage.files.map((file) => ({
        path: file.path,
        kind: file.kind,
        sizeBytes: file.sizeBytes,
        checksum: file.checksum
      })),
      image: {
        url: "/runtime/fs-package/image.bin",
        buildOutput: "dist/runtime-fs/runtimefs.bin",
        offset: "0x210000",
        format: "fat16",
        note: "Runtime FS image 由 pnpm runtime-fs:pack 生成，写入 runtimefs 分区。"
      }
    },
    firmware: {
      manifestId: firmwareManifest.id,
      manifestEndpoint: `/flash/manifests/${firmwareManifest.id}`,
      espWebToolsEndpoint: `/flash/esp-web-tools/${firmwareManifest.id}`,
      readinessEndpoint: `/flash/readiness/${firmwareManifest.id}`,
      targetChip: firmwareManifest.targetChip,
      artifacts: readiness.artifacts
    },
    writer: {
      type: "esp-web-tools",
      manifest: espWebToolsManifest,
      canWriteNow: installStatus === "ready_to_flash",
      guardrail: "readiness 不是 ready_to_flash 时，Browser Flash writer 必须禁止真实写入。"
    },
    installPlan: [
      "确认硬件来自认证组件库。",
      "生成 Runtime FS 安装包。",
      "准备 ESP32-S3 固件 manifest 和 ESP Web Tools manifest。",
      "连接设备后先做芯片识别，再擦除、写入、校验。",
      "写入完成后进入开机检查和上线记录。"
    ],
    boundaries: {
      preview: [
        "设计推荐、Skills 和 Runtime FS 文件内容可预览。",
        "模型服务 Key、真实价格和库存尚未接入。"
      ],
      realBuild: readiness.artifacts
        .filter((artifact) => artifact.available)
        .map((artifact) => `${artifact.name} binary available`),
      notVerified: [
        "没有宣称真机烧录成功。",
        "芯片识别、擦除、写入、校验和串口运行状态仍需实体 ESP32-S3 验证。"
      ]
    }
  };
}

export async function registerDesignRoutes(app: FastifyInstance) {
  app.get("/design/component-library", async () => ({
    status: "preview_library",
    hardware: devices,
    hardwareComponents,
    agents: agentTemplates,
    skills: skillCatalog,
    modelServices,
    installPackages: installPackageCatalog,
    runtimeProfiles: runtimeBlueprints.map((runtime) => ({
      id: runtime.id,
      name: runtime.name,
      modules: runtime.modules,
      capabilities: runtime.capabilities
    })),
    capabilities: capabilityCatalog,
    claws: clawPackages,
    compatibility: compatibilityMatrix,
    skillsLab: {
      packages: skillsLabPackages.length,
      approved: skillsLabPackages.filter((item) => item.quality.status === "approved").length,
      reviewing: skillsLabPackages.filter((item) => item.quality.status === "reviewing").length
    },
    firmwareProfiles: [
      {
        id: firmwareManifest.id,
        name: firmwareManifest.name,
        targetChip: firmwareManifest.targetChip,
        deviceTargets: firmwareManifest.deviceTargets,
        readiness: firmwareReadiness()
      }
    ]
  }));

  app.get("/design/plans", async () => designPlans());

  app.get("/design/plans/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const plan = designPlans().find((item) => item.id === id);
    return plan ?? reply.code(404).send({ message: "Design plan not found" });
  });

  app.post("/design/recommend", async (request) => {
    const body = request.body as { idea?: string };
    const plans = designPlans();
    const planId = matchDesignPlanId(body.idea ?? "", plans);
    const plan = getDesignPlanByIdFromPlans(plans, planId);
    const recommendations = devices
      .map((device) => ({
        device,
        score: scoreHardwareForTemplate(device, agentTemplates.find((template) => template.id === plan.agent.id) ?? agentTemplates[0])
      }))
      .sort((a, b) => b.score - a.score);
    return {
      idea: body.idea ?? "",
      source: "component_library",
      plan,
      recommendations
    };
  });

  app.get("/design/plans/:id/install-package", async (request, reply) => {
    const { id } = request.params as { id: string };
    const plan = designPlans().find((item) => item.id === id);
    if (!plan) return reply.code(404).send({ message: "Design plan not found" });
    return createInstallPackage(id);
  });

  app.get("/design/install-packages/esp32s3/:planId", async (request, reply) => {
    const { planId } = request.params as { planId: string };
    const plan = designPlans().find((item) => item.id === planId);
    if (!plan) return reply.code(404).send({ message: "Design plan not found" });
    return createInstallPackage(planId);
  });
}
