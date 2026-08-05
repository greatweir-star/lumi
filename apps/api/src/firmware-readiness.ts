import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

export type FirmwareArtifact = {
  name: string;
  offset: string;
  path: string;
  buildOutput?: string;
  url: string;
  required: boolean;
  available?: boolean;
  notes?: string;
};

export type ResolvedFirmwareArtifact = FirmwareArtifact & {
  available: boolean;
  declaredAvailable: boolean;
  targetFile: string;
  targetExists: boolean;
  buildOutputFile?: string;
  buildOutputExists: boolean;
  resolvedFile?: string;
  sizeBytes?: number;
};

type FirmwareReadinessInput = {
  root: string;
  buildProject: string;
  artifacts: FirmwareArtifact[];
};

function repoPath(root: string, path: string) {
  return join(root, path.replace(/^\//, ""));
}

function nonEmptyFile(path?: string) {
  if (!path || !existsSync(path)) return false;
  try {
    return statSync(path).isFile() && statSync(path).size > 0;
  } catch {
    return false;
  }
}

function buildOutputPath(input: FirmwareReadinessInput, artifact: FirmwareArtifact) {
  if (!artifact.buildOutput) return undefined;
  if (artifact.buildOutput.startsWith("/") || artifact.buildOutput.startsWith("dist/")) {
    return repoPath(input.root, artifact.buildOutput);
  }
  return join(repoPath(input.root, input.buildProject), artifact.buildOutput);
}

export function resolveFirmwareArtifacts(input: FirmwareReadinessInput): ResolvedFirmwareArtifact[] {
  return input.artifacts.map((artifact) => {
    const targetFile = repoPath(input.root, artifact.path);
    const outputFile = buildOutputPath(input, artifact);
    const targetExists = nonEmptyFile(targetFile);
    const buildOutputExists = nonEmptyFile(outputFile);
    const resolvedFile = targetExists ? targetFile : buildOutputExists ? outputFile : undefined;

    return {
      ...artifact,
      declaredAvailable: artifact.available === true,
      available: Boolean(resolvedFile),
      targetFile,
      targetExists,
      buildOutputFile: outputFile,
      buildOutputExists,
      resolvedFile,
      sizeBytes: resolvedFile ? statSync(resolvedFile).size : undefined
    };
  });
}

function blockerFor(artifact: ResolvedFirmwareArtifact) {
  if (artifact.name === "runtime-fs") return "Runtime FS image is required at dist/runtime-fs/runtimefs.bin.";
  if (artifact.name === "bootloader") return "ESP-IDF bootloader binary is missing or empty.";
  if (artifact.name === "partition-table") return "ESP-IDF partition table binary is missing or empty.";
  if (artifact.name === "app") return "ESP-IDF app binary is missing or empty.";
  return `Required firmware artifact is missing or empty: ${artifact.name}.`;
}

function publicArtifact(artifact: ResolvedFirmwareArtifact) {
  return {
    name: artifact.name,
    offset: artifact.offset,
    url: artifact.url,
    required: artifact.required,
    available: artifact.available,
    declaredAvailable: artifact.declaredAvailable,
    targetPath: artifact.path,
    targetExists: artifact.targetExists,
    buildOutput: artifact.buildOutput,
    buildOutputExists: artifact.buildOutputExists,
    sizeBytes: artifact.sizeBytes,
    notes: artifact.notes
  };
}

export function getFirmwareReadiness(input: FirmwareReadinessInput) {
  const resolved = resolveFirmwareArtifacts(input);
  const required = resolved.filter((artifact) => artifact.required);
  const missing = required.filter((artifact) => !artifact.available);
  const status = missing.length === 0 ? "ready_to_flash" as const : "missing_binaries" as const;

  return {
    status,
    requiredArtifacts: required.length,
    missingRequiredArtifacts: missing.length,
    availableArtifacts: required.filter((artifact) => artifact.available).length,
    artifacts: resolved.map(publicArtifact),
    missingArtifacts: missing.map((artifact) => ({
      name: artifact.name,
      offset: artifact.offset,
      buildOutput: artifact.buildOutput,
      targetPath: artifact.path
    })),
    blockers: missing.map(blockerFor),
    nextActions: status === "ready_to_flash"
      ? ["Run browser serial chip detection, erase, write and verify before claiming device validation."]
      : [
          "Build every required ESP-IDF artifact and Runtime FS image.",
          "Serve the non-empty binaries from the same origin as the ESP Web Tools manifest.",
          "Re-run readiness before enabling browser flash."
        ],
    previewBoundary: "Preview only until physical ESP32-S3 erase, write, verify and runtime checks are recorded.",
    realFlashAllowed: status === "ready_to_flash"
  };
}
