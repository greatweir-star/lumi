import { createReadStream, existsSync, statSync } from "node:fs";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { compileRuntimeFsPackage, createRuntimeDeploymentUnit } from "@lumiforge/agent-runtime";
import { runtimeBlueprints, skillCatalog } from "./data";
import { getRuntimeStateSnapshot } from "./runtime-state";

const root = process.cwd().includes("apps/api") ? join(process.cwd(), "../..") : process.cwd();
const runtimeFsImagePath = join(root, "dist/runtime-fs/runtimefs.bin");

function createPreviewDeploymentUnit() {
  const runtimeProfile = runtimeBlueprints[0];
  const runtimeState = getRuntimeStateSnapshot();
  const routerRules = runtimeState.eventRouter.map((rule) => ({
    id: rule.id,
    source: Array.isArray(rule.when.source) ? rule.when.source.join(",") : (rule.when.source ?? "any"),
    action: rule.action.type,
    status: (rule.enabled ? "enabled" : "disabled") as "draft" | "enabled" | "disabled"
  }));
  const skills = skillCatalog.map((skill) => ({
    id: skill.id,
    name: skill.name,
    entry: "SKILL.md" as const,
    permissions: skill.permissions.filter((permission) => ["filesystem", "network", "hardware", "mcp", "llm", "scheduler"].includes(permission)) as Array<"filesystem" | "network" | "hardware" | "mcp" | "llm" | "scheduler">,
    installSource: skill.installSource === "builtin" ? "local" as const : "skills_lab" as const,
    trustLevel: skill.trustLevel === "builtin" ? "builtin" as const : "community" as const
  }));
  const deployment = createRuntimeDeploymentUnit({
    id: "runtime-fs-preview",
    projectId: "preview-project",
    deviceId: runtimeState.device.id,
    runtimeProfile,
    agentConfig: {
      projectId: "preview-project",
      persona: "你是一个运行在智能硬件上的 LumiForge Agent。",
      llmProvider: "openai",
      memoryMode: "local",
      skillIds: skillCatalog.map((skill) => skill.id),
      rules: runtimeState.eventRouter
    }
  });
  return {
    ...deployment,
    skills,
    routerRules
  };
}

function summarizePackage() {
  const runtimeFsPackage = compileRuntimeFsPackage(createPreviewDeploymentUnit(), {
    generatedAt: "2026-06-30T00:00:00.000Z"
  });
  return runtimeFsPackage;
}

export async function registerRuntimeFsRoutes(app: FastifyInstance) {
  app.get("/runtime/fs-package/preview", async () => {
    const runtimeFsPackage = summarizePackage();
    return {
      manifest: runtimeFsPackage.manifest,
      image: {
        path: "dist/runtime-fs/runtimefs.bin",
        url: "/runtime/fs-package/image.bin",
        available: existsSync(runtimeFsImagePath),
        sizeBytes: existsSync(runtimeFsImagePath) ? statSync(runtimeFsImagePath).size : 0,
        format: "fat16"
      },
      files: runtimeFsPackage.files.map((file) => ({
        path: file.path,
        kind: file.kind,
        sizeBytes: file.sizeBytes,
        checksum: file.checksum
      }))
    };
  });

  app.get("/runtime/fs-package/manifest", async () => summarizePackage().manifest);

  app.get("/runtime/fs-package/files", async () =>
    summarizePackage().files.map((file) => ({
      path: file.path,
      kind: file.kind,
      sizeBytes: file.sizeBytes,
      checksum: file.checksum,
      contentPreview: file.content.length > 500 ? `${file.content.slice(0, 500)}...` : file.content
    }))
  );

  app.get("/runtime/fs-package/image.bin", async (_request, reply) => {
    if (!existsSync(runtimeFsImagePath)) {
      return reply.code(404).send({
        message: "Runtime FS image not found. Run pnpm runtime-fs:pack first.",
        path: "dist/runtime-fs/runtimefs.bin"
      });
    }
    reply.type("application/octet-stream");
    return reply.send(createReadStream(runtimeFsImagePath));
  });
}
