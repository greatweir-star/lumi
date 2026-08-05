#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = join(root, "templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json");
const manifest = JSON.parse(readFileSync(manifestPath, "utf-8"));

function repoPath(path) {
  return join(root, path.replace(/^\//, ""));
}

function buildOutputPath(artifact) {
  if (!artifact.buildOutput) return undefined;
  if (artifact.buildOutput.startsWith("/") || artifact.buildOutput.startsWith("dist/")) {
    return repoPath(artifact.buildOutput);
  }
  return join(repoPath(manifest.buildProject), artifact.buildOutput);
}

function resolveArtifact(artifact) {
  const targetFile = repoPath(artifact.path);
  const buildOutputFile = buildOutputPath(artifact);
  const targetExists = existsSync(targetFile);
  const buildOutputExists = buildOutputFile ? existsSync(buildOutputFile) : false;
  const resolvedFile = targetExists ? targetFile : buildOutputExists ? buildOutputFile : undefined;
  return {
    ...artifact,
    declaredAvailable: artifact.available,
    available: artifact.available || targetExists || buildOutputExists,
    targetFile,
    targetExists,
    buildOutputFile,
    buildOutputExists,
    sizeBytes: resolvedFile ? statSync(resolvedFile).size : undefined
  };
}

const artifacts = manifest.artifacts.map((artifact) => resolveArtifact(artifact));
const required = artifacts.filter((artifact) => artifact.required);
const missing = required.filter((artifact) => !artifact.available);
function blockersForMissingArtifacts(items) {
  return items.map((artifact) => {
    if (artifact.name === "runtime-fs") return "Runtime FS image is required at dist/runtime-fs/runtimefs.bin.";
    if (artifact.name === "bootloader") return "ESP-IDF bootloader binary has not been built.";
    if (artifact.name === "partition-table") return "ESP-IDF partition table binary has not been built.";
    if (artifact.name === "app") return "ESP-IDF app binary has not been built.";
    return `Required firmware artifact is missing: ${artifact.name}.`;
  });
}

const plan = {
  id: manifest.id,
  status: missing.length === 0 ? "ready_to_flash" : "missing_binaries",
  buildProject: manifest.buildProject,
  partitionTable: manifest.partitionTable,
  commands: [
    "cd firmware/lumiforge-agent-c/examples/esp_idf_agent_demo",
    "idf.py set-target esp32s3",
    "idf.py build"
  ],
  artifacts: artifacts.map((artifact) => ({
    name: artifact.name,
    required: artifact.required,
    available: artifact.available,
    declaredAvailable: artifact.declaredAvailable,
    offset: artifact.offset,
    buildOutput: artifact.buildOutput,
    targetPath: artifact.path,
    targetExists: artifact.targetExists,
    buildOutputExists: artifact.buildOutputExists,
    sizeBytes: artifact.sizeBytes
  })),
  missingRequiredArtifacts: missing.map((artifact) => artifact.name),
  blockers: missing.length === 0 ? [] : blockersForMissingArtifacts(missing)
};

console.log(JSON.stringify(plan, null, 2));
