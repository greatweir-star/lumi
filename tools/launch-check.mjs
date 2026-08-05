#!/usr/bin/env node
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist/launch");
const firmwareManifestPath = join(root, "templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json");
const espWebToolsManifestPath = join(root, "templates/firmware/esp32s3/esp-web-tools.preview.json");
const readinessPath = join(root, "templates/runtime/ai-native-readiness.json");
const partitionTablePath = join(root, "firmware/lumiforge-agent-c/examples/esp_idf_agent_demo/partitions.csv");

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf-8"));
}

function repoPath(path) {
  return join(root, path.replace(/^\//, ""));
}

function buildOutputPath(manifest, artifact) {
  if (!artifact.buildOutput) return undefined;
  if (artifact.buildOutput.startsWith("/") || artifact.buildOutput.startsWith("dist/")) return repoPath(artifact.buildOutput);
  return join(repoPath(manifest.buildProject), artifact.buildOutput);
}

function fileSha256(file) {
  return createHash("sha256").update(readFileSync(file)).digest("hex");
}

function nonEmptyFile(file) {
  if (!file || !existsSync(file)) return false;
  try {
    const state = statSync(file);
    return state.isFile() && state.size > 0;
  } catch {
    return false;
  }
}

function latestFirmwareSourceMtime(directory) {
  let latest = 0;
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === "build") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) {
      latest = Math.max(latest, latestFirmwareSourceMtime(path));
      continue;
    }
    if (/\.(c|h|csv|defaults)$/.test(entry.name) || entry.name === "CMakeLists.txt") {
      latest = Math.max(latest, statSync(path).mtimeMs);
    }
  }
  return latest;
}

function resolveArtifact(manifest, artifact) {
  const targetFile = repoPath(artifact.path);
  const buildOutputFile = buildOutputPath(manifest, artifact);
  const targetExists = nonEmptyFile(targetFile);
  const buildOutputExists = nonEmptyFile(buildOutputFile);
  const resolvedFile = targetExists ? targetFile : buildOutputExists ? buildOutputFile : undefined;
  return {
    name: artifact.name,
    required: artifact.required === true,
    offset: artifact.offset,
    path: artifact.path,
    url: artifact.url,
    targetExists,
    buildOutputExists,
    available: targetExists || buildOutputExists,
    sizeBytes: resolvedFile ? statSync(resolvedFile).size : 0,
    sha256: resolvedFile ? fileSha256(resolvedFile) : null,
    mtimeMs: resolvedFile ? statSync(resolvedFile).mtimeMs : 0
  };
}

function parsePartitions(csv) {
  return csv
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const [name, type, subtype, offset, size] = line.split(",").map((item) => item.trim());
      return { name, type, subtype, offset, size };
    });
}

function check(status, id, label, detail) {
  return { status, id, label, detail };
}

function markdownReport(report) {
  const lines = [
    "# LumiForge Launch Report",
    "",
    `Generated: ${report.generatedAt}`,
    "",
    `Launch status: **${report.launchStatus}**`,
    "",
    "## Checks",
    "",
    "| Status | Check | Detail |",
    "| --- | --- | --- |",
    ...report.checks.map((item) => `| ${item.status} | ${item.label} | ${String(item.detail).replace(/\|/g, "\\|")} |`),
    "",
    "## Artifacts",
    "",
    "| Artifact | Offset | Size | SHA-256 |",
    "| --- | ---: | ---: | --- |",
    ...report.artifacts.map((item) => `| ${item.name} | ${item.offset} | ${item.sizeBytes} | ${item.sha256 ?? "missing"} |`),
    "",
    "## Launch Boundary",
    "",
    ...report.boundaries.map((item) => `- ${item}`),
    ""
  ];
  return `${lines.join("\n")}\n`;
}

const firmwareManifest = readJson(firmwareManifestPath);
const espWebToolsManifest = readJson(espWebToolsManifestPath);
const readiness = readJson(readinessPath);
const artifacts = firmwareManifest.artifacts.map((artifact) => resolveArtifact(firmwareManifest, artifact));
const missingRequired = artifacts.filter((artifact) => artifact.required && !artifact.available);
const partitions = parsePartitions(readFileSync(partitionTablePath, "utf-8"));
const runtimefsPartition = partitions.find((partition) => partition.name === "runtimefs");
const storagePartition = partitions.find((partition) => partition.name === "storage");
const runtimefsArtifact = artifacts.find((artifact) => artifact.name === "runtime-fs");
const mergedArtifact = artifacts.find((artifact) => artifact.name === "merged-firmware");
const appArtifact = artifacts.find((artifact) => artifact.name === "app");
const firmwareSourceMtime = latestFirmwareSourceMtime(repoPath(firmwareManifest.buildProject));
const espWebToolsPart = espWebToolsManifest.builds?.[0]?.parts?.[0];
const p0Areas = readiness.areas.filter((area) => area.priority === "P0");
const p0Ready = p0Areas.filter((area) => area.status === "ready").length;
const p0Partial = p0Areas.filter((area) => area.status === "partial").length;
const checks = [
  check(
    missingRequired.length === 0 ? "pass" : "fail",
    "required_artifacts",
    "Required firmware/runtime artifacts",
    missingRequired.length === 0 ? "All required artifacts exist." : `Missing: ${missingRequired.map((item) => item.name).join(", ")}`
  ),
  check(
    appArtifact?.available && appArtifact.mtimeMs >= firmwareSourceMtime ? "pass" : "fail",
    "firmware_freshness",
    "Firmware source freshness",
    appArtifact?.available && appArtifact.mtimeMs >= firmwareSourceMtime
      ? "ESP-IDF app binary is newer than the current firmware sources."
      : "ESP-IDF app binary is missing or older than current firmware sources; run idf.py build."
  ),
  check(
    runtimefsPartition?.offset?.toLowerCase() === runtimefsArtifact?.offset?.toLowerCase() ? "pass" : "fail",
    "runtimefs_offset",
    "Runtime FS offset",
    `partition=${runtimefsPartition?.offset ?? "missing"} artifact=${runtimefsArtifact?.offset ?? "missing"}`
  ),
  check(
    runtimefsPartition?.size?.toLowerCase() === "0x5c0000" && runtimefsArtifact?.sizeBytes === 0x5c0000 ? "pass" : "fail",
    "runtimefs_size",
    "Runtime FS size",
    `partition=${runtimefsPartition?.size ?? "missing"} image=${runtimefsArtifact?.sizeBytes ?? 0} bytes`
  ),
  check(
    storagePartition?.offset?.toLowerCase() === "0x7d0000" ? "pass" : "fail",
    "storage_partition",
    "Writable storage partition",
    storagePartition ? `storage offset=${storagePartition.offset} size=${storagePartition.size}` : "storage partition missing"
  ),
  check(
    espWebToolsPart?.path === mergedArtifact?.url && espWebToolsPart?.offset === 0 ? "pass" : "fail",
    "esp_web_tools_manifest",
    "ESP Web Tools merged image",
    `part=${espWebToolsPart?.path ?? "missing"} offset=${espWebToolsPart?.offset ?? "missing"}`
  ),
  check(
    p0Partial + p0Ready === p0Areas.length ? "pass" : "warn",
    "p0_readiness",
    "P0 readiness matrix",
    `${p0Ready} ready, ${p0Partial} partial, ${p0Areas.length - p0Ready - p0Partial} gaps`
  ),
  check(
    "warn",
    "hardware_validation",
    "Physical ESP32-S3 validation",
    "Not claimed. Real erase/write/verify, FATFS mount, and serial JSON-RPC still need a connected device."
  )
];

const failedChecks = checks.filter((item) => item.status === "fail");
const report = {
  id: `lumiforge-v${firmwareManifest.version}-preview-launch`,
  version: firmwareManifest.version,
  generatedAt: new Date().toISOString(),
  launchStatus: failedChecks.length === 0 ? "preview_launch_ready" : "blocked",
  productionHardwareLaunch: false,
  firmwareManifestId: firmwareManifest.id,
  targetChip: firmwareManifest.targetChip,
  flashSizeMB: firmwareManifest.flashSizeMB,
  artifacts,
  checks,
  boundaries: [
    "可以上线为 preview/demo：Web Console、Runtime FS image、Browser Flash readiness、ESP Web Tools manifest、ESP-IDF binary 均可展示。",
    "不能声明真机量产可用：尚未连接实体 ESP32-S3 完成芯片识别、擦除、写入、校验、串口 JSON-RPC、FATFS 挂载验证。",
    "默认 LLM Provider 与 Lua VM 仍是 preview/mock/shim；不会假装云端 LLM 或真实 Lua VM 已在固件中跑通。"
  ],
  nextActions: [
    "连接 ESP32-S3，使用 /flash 执行一次 Browser Flash 写入并记录结果。",
    "在 /debugger 连接串口，依次验证 ping、runtime.get_state、event.inject、lua.run_script、fs.read、memory.append。",
    "把真机日志和失败状态写回 Claw Dataset / compatibility matrix。"
  ]
};

mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "lumiforge-launch-report.json"), `${JSON.stringify(report, null, 2)}\n`);
writeFileSync(join(outDir, "lumiforge-launch-report.md"), markdownReport(report));
console.log(JSON.stringify(report, null, 2));
if (failedChecks.length > 0) process.exit(1);
