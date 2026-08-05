import { createReadStream, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import {
  getFirmwareReadiness,
  resolveFirmwareArtifacts,
  type FirmwareArtifact
} from "./firmware-readiness";

const root = process.cwd().includes("apps/api") ? join(process.cwd(), "../..") : process.cwd();
const firmwareManifest = JSON.parse(
  readFileSync(join(root, "templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json"), "utf-8")
);
const espWebToolsManifest = JSON.parse(
  readFileSync(join(root, "templates/firmware/esp32s3/esp-web-tools.preview.json"), "utf-8")
);

function artifacts() {
  return resolveFirmwareArtifacts({
    root,
    buildProject: firmwareManifest.buildProject,
    artifacts: firmwareManifest.artifacts as FirmwareArtifact[]
  });
}

function readiness() {
  return getFirmwareReadiness({
    root,
    buildProject: firmwareManifest.buildProject,
    artifacts: firmwareManifest.artifacts as FirmwareArtifact[]
  });
}

function buildPlan() {
  return {
    id: firmwareManifest.id,
    buildProject: firmwareManifest.buildProject,
    partitionTable: firmwareManifest.partitionTable,
    targetChip: firmwareManifest.targetChip,
    status: readiness().status,
    commands: [
      "cd firmware/lumiforge-agent-c/examples/esp_idf_agent_demo",
      "idf.py set-target esp32s3",
      "idf.py build"
    ],
    artifacts: artifacts().map((artifact) => ({
      name: artifact.name,
      required: artifact.required,
      available: artifact.available,
      offset: artifact.offset,
      buildOutput: artifact.buildOutput,
      targetPath: artifact.path,
      serveUrl: artifact.url,
      notes: artifact.notes
    })),
    readiness: readiness()
  };
}

export async function registerFlashRoutes(app: FastifyInstance) {
  app.get("/flash/manifests", async () => [
    {
      id: firmwareManifest.id,
      name: firmwareManifest.name,
      version: firmwareManifest.version,
      targetChip: firmwareManifest.targetChip,
      status: readiness().status,
      artifacts: firmwareManifest.artifacts.length,
      readiness: readiness()
    }
  ]);

  app.get("/flash/manifests/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    return id === firmwareManifest.id
      ? { ...firmwareManifest, status: readiness().status, artifacts: artifacts(), readiness: readiness() }
      : reply.code(404).send({ message: "Firmware manifest not found" });
  });

  app.get("/flash/esp-web-tools/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    if (id !== firmwareManifest.id) return reply.code(404).send({ message: "ESP Web Tools manifest not found" });
    return {
      ...espWebToolsManifest,
      x_lumiforge: {
        ...espWebToolsManifest.x_lumiforge,
        status: readiness().status
      }
    };
  });

  app.get("/flash/readiness/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    return id === firmwareManifest.id ? readiness() : reply.code(404).send({ message: "Firmware manifest not found" });
  });

  app.get("/flash/build-plan/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    return id === firmwareManifest.id ? buildPlan() : reply.code(404).send({ message: "Firmware manifest not found" });
  });

  app.get("/firmware/esp32s3/:file", async (request, reply) => {
    const { file } = request.params as { file: string };
    const artifact = artifacts().find((item) => item.url === `/firmware/esp32s3/${file}`);
    if (!artifact?.resolvedFile) return reply.code(404).send({ message: "Firmware binary not found", file });
    reply.type("application/octet-stream");
    return reply.send(createReadStream(artifact.resolvedFile));
  });
}
