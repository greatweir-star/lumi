import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import firmwareManifestJson from "../../../templates/firmware/esp32s3/lumiforge-runtime-esp32s3.firmware.json";
import espWebToolsManifestJson from "../../../templates/firmware/esp32s3/esp-web-tools.preview.json";

export type FirmwareArtifact = {
  name: string;
  offset: string;
  path: string;
  buildOutput?: string;
  url: string;
  required: boolean;
  available: boolean;
  notes: string;
};

export type LumiForgeFirmwareManifest = {
  id: string;
  name: string;
  version: string;
  targetChip: string;
  chipFamily: string;
  runtime: string;
  status: "missing_binaries" | "ready_to_flash";
  deviceTargets: string[];
  flashSizeMB: number;
  partitionScheme: string;
  buildProject: string;
  artifacts: FirmwareArtifact[];
  provisioning: Record<string, string>;
  blockers: string[];
};

export type EspWebToolsPreviewManifest = {
  name: string;
  version: string;
  home_assistant_domain?: string;
  new_install_prompt_erase: boolean;
  builds: Array<{
    chipFamily: string;
    improv: boolean;
    parts: Array<{ path: string; offset: number }>;
  }>;
  x_lumiforge: {
    status: string;
    firmwareManifestId: string;
    firmwareManifestEndpoint: string;
    readinessEndpoint: string;
    runtimeFsPackageEndpoint: string;
    runtimeFsImageEndpoint: string;
    notes: string;
  };
};

export const firmwareManifest = firmwareManifestJson as LumiForgeFirmwareManifest;
export const espWebToolsManifest = espWebToolsManifestJson as EspWebToolsPreviewManifest;

const root = process.cwd().endsWith("apps/web") ? join(process.cwd(), "../..") : process.cwd();

function repoPath(path: string) {
  return join(root, path.replace(/^\//, ""));
}

function buildOutputPath(artifact: FirmwareArtifact) {
  if (!artifact.buildOutput) return undefined;
  if (artifact.buildOutput.startsWith("/") || artifact.buildOutput.startsWith("dist/")) {
    return repoPath(artifact.buildOutput);
  }
  return join(repoPath(firmwareManifest.buildProject), artifact.buildOutput);
}

function nonEmptyFile(path?: string) {
  if (!path || !existsSync(path)) return false;
  try {
    return statSync(path).isFile() && statSync(path).size > 0;
  } catch {
    return false;
  }
}

export function resolveFirmwareArtifact(artifact: FirmwareArtifact) {
  const targetFile = repoPath(artifact.path);
  const outputFile = buildOutputPath(artifact);
  const targetExists = nonEmptyFile(targetFile);
  const buildOutputExists = nonEmptyFile(outputFile);
  const resolvedFile = targetExists ? targetFile : buildOutputExists ? outputFile : undefined;
  return {
    ...artifact,
    available: targetExists || buildOutputExists,
    declaredAvailable: artifact.available,
    targetExists,
    buildOutputExists,
    sizeBytes: resolvedFile ? statSync(resolvedFile).size : undefined
  };
}

export function getFlashReadiness() {
  const artifacts = firmwareManifest.artifacts.map(resolveFirmwareArtifact);
  const required = artifacts.filter((artifact) => artifact.required);
  const missing = required.filter((artifact) => !artifact.available);
  return {
    status: missing.length === 0 ? "ready_to_flash" : "missing_binaries",
    required: required.length,
    missing: missing.length,
    available: required.length - missing.length,
    artifacts,
    blockers: missing.length === 0 ? [] : firmwareManifest.blockers
  };
}
