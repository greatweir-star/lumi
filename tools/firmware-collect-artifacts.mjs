#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, statSync } from "node:fs";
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

const copied = [];
const missing = [];

for (const artifact of manifest.artifacts) {
  const source = buildOutputPath(artifact);
  const target = repoPath(artifact.path);
  if (!source || source === target) continue;
  if (!existsSync(source)) {
    if (artifact.required) missing.push({ name: artifact.name, source });
    continue;
  }
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
  copied.push({ name: artifact.name, source, target, sizeBytes: statSync(target).size });
}

console.log(JSON.stringify({
  manifest: manifest.id,
  copied,
  missingRequiredArtifacts: missing
}, null, 2));

if (missing.length > 0) process.exitCode = 1;
