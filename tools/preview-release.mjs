#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = join(root, "dist/launch");
const releaseJsonPath = join(outDir, "lumiforge-preview-release.json");
const releaseMdPath = join(outDir, "lumiforge-preview-release.md");
const launchReportPath = join(outDir, "lumiforge-launch-report.json");
const smokePlanPath = join(root, "dist/hardware-smoke/esp32s3-agent-demo-smoke-plan.json");

function run(label, command, args) {
  const startedAt = new Date().toISOString();
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env
  });
  return {
    label,
    command: [command, ...args].join(" "),
    startedAt,
    finishedAt: new Date().toISOString(),
    status: result.status === 0 ? "pass" : "fail",
    exitCode: result.status ?? 1,
    signal: result.signal
  };
}

function readJsonIfExists(file) {
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf-8")) : null;
}

function markdown(release) {
  const lines = [
    "# LumiForge Preview Release",
    "",
    `Generated: ${release.generatedAt}`,
    "",
    `Status: **${release.status}**`,
    "",
    "## Release Steps",
    "",
    "| Status | Step | Command |",
    "| --- | --- | --- |",
    ...release.steps.map((step) => `| ${step.status} | ${step.label} | \`${step.command}\` |`),
    "",
    "## Launch Gate",
    "",
    `Launch status: **${release.launchReport?.launchStatus ?? "missing"}**`,
    "",
    "| Status | Check | Detail |",
    "| --- | --- | --- |",
    ...(release.launchReport?.checks ?? []).map((check) =>
      `| ${check.status} | ${check.label} | ${String(check.detail).replace(/\|/g, "\\|")} |`
    ),
    "",
    "## Hardware Boundary",
    "",
    ...release.hardwarePending.map((item) => `- ${item}`),
    "",
    "## App Entry",
    "",
    "- 装机工作台: http://127.0.0.1:3000/ai-native",
    "- 写入设备: http://127.0.0.1:3000/flash",
    "- 上线记录: http://127.0.0.1:3000/launch",
    ""
  ];
  return `${lines.join("\n")}\n`;
}

const steps = [
  run("Workspace tests", "pnpm", ["test"]),
  run("Workspace build", "pnpm", ["build"]),
  run("Runtime FS image", "node", ["tools/runtime-fs-pack.mjs"]),
  run("Collect firmware artifacts", "node", ["tools/firmware-collect-artifacts.mjs"]),
  run("Merge ESP32-S3 image", "node", ["tools/firmware-merge-esp32s3.mjs"]),
  run("Launch gate", "node", ["tools/launch-check.mjs"]),
  run("Hardware smoke plan", "node", ["tools/clawctl.mjs", "smoke-plan"])
];

const failed = steps.filter((step) => step.status === "fail");
const launchReport = readJsonIfExists(launchReportPath);
const smokePlan = readJsonIfExists(smokePlanPath);
const release = {
  id: "lumiforge-v0.2.0-preview-release",
  version: "0.2.0",
  generatedAt: new Date().toISOString(),
  status: failed.length === 0 && launchReport?.launchStatus === "preview_launch_ready"
    ? "preview_release_ready"
    : "blocked",
  productionHardwareLaunch: false,
  steps,
  launchReport,
  smokePlan,
  hardwarePending: smokePlan?.hardwarePending ?? [
    "Physical ESP32-S3 erase/write/verify has not been recorded.",
    "Serial JSON-RPC has not been verified on a connected board.",
    "FATFS mount and storage persistence still need hardware validation."
  ],
  outputs: {
    launchReport: "dist/launch/lumiforge-launch-report.json",
    launchMarkdown: "dist/launch/lumiforge-launch-report.md",
    previewRelease: "dist/launch/lumiforge-preview-release.json",
    previewReleaseMarkdown: "dist/launch/lumiforge-preview-release.md",
    smokePlan: "dist/hardware-smoke/esp32s3-agent-demo-smoke-plan.json",
    smokePlanMarkdown: "dist/hardware-smoke/esp32s3-agent-demo-smoke-plan.md"
  }
};

mkdirSync(outDir, { recursive: true });
writeFileSync(releaseJsonPath, `${JSON.stringify(release, null, 2)}\n`);
writeFileSync(releaseMdPath, markdown(release));
console.log(JSON.stringify({
  status: release.status,
  outputs: release.outputs,
  failedSteps: failed.map((step) => step.label),
  hardwarePending: release.hardwarePending
}, null, 2));

if (release.status !== "preview_release_ready") process.exit(1);
