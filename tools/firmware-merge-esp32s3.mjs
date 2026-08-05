import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const manifestFile = join(root, "templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json");
const manifest = JSON.parse(readFileSync(manifestFile, "utf-8"));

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

function artifactByName(name) {
  const artifact = manifest.artifacts.find((item) => item.name === name);
  if (!artifact) throw new Error(`Missing firmware artifact in manifest: ${name}`);
  return artifact;
}

function resolveArtifactFile(name) {
  const artifact = artifactByName(name);
  const targetFile = repoPath(artifact.path);
  const outputFile = buildOutputPath(artifact);
  if (existsSync(targetFile)) return { artifact, file: targetFile };
  if (outputFile && existsSync(outputFile)) return { artifact, file: outputFile };
  throw new Error(`Missing firmware artifact file: ${name}`);
}

function pythonCandidates() {
  const candidates = [];
  if (process.env.IDF_PYTHON_ENV_PATH) candidates.push(join(process.env.IDF_PYTHON_ENV_PATH, "bin/python"));
  if (process.env.ESP_PYTHON) candidates.push(process.env.ESP_PYTHON);
  if (process.env.PYTHON) candidates.push(process.env.PYTHON);

  const envRoot = join(homedir(), ".espressif/python_env");
  if (existsSync(envRoot)) {
    for (const entry of readdirSync(envRoot).sort().reverse()) {
      candidates.push(join(envRoot, entry, "bin/python"));
    }
  }

  candidates.push("python3", "python");
  return [...new Set(candidates)];
}

function supportsEsptool(python) {
  const result = spawnSync(python, ["-m", "esptool", "version"], { encoding: "utf-8" });
  return result.status === 0;
}

function findPython() {
  for (const python of pythonCandidates()) {
    if ((python.includes("/") && !existsSync(python)) || !supportsEsptool(python)) continue;
    return python;
  }
  throw new Error("Unable to find a Python environment with esptool. Run ESP-IDF install.sh first.");
}

const parts = [
  resolveArtifactFile("bootloader"),
  resolveArtifactFile("partition-table"),
  resolveArtifactFile("ota-data"),
  resolveArtifactFile("app"),
  resolveArtifactFile("runtime-fs")
];
const merged = artifactByName("merged-firmware");
const output = repoPath(merged.path);
mkdirSync(dirname(output), { recursive: true });

const mergeArgs = [
  "-m",
  "esptool",
  "--chip",
  "esp32s3",
  "merge_bin",
  "-o",
  output,
  "--flash_mode",
  "dio",
  "--flash_size",
  `${manifest.flashSizeMB}MB`,
  "--flash_freq",
  "80m"
];

for (const { artifact, file } of parts) {
  mergeArgs.push(artifact.offset, file);
}

const python = findPython();
const result = spawnSync(python, mergeArgs, { stdio: "inherit" });
if (result.status !== 0) process.exit(result.status ?? 1);

const sizeBytes = statSync(output).size;
console.log(JSON.stringify({ output, sizeBytes, python }, null, 2));
