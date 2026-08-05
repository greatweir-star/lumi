import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export type LaunchCheckStatus = "pass" | "warn" | "fail";

export type LaunchReportCheck = {
  status: LaunchCheckStatus;
  id: string;
  label: string;
  detail: string;
};

export type LaunchReportArtifact = {
  name: string;
  required: boolean;
  offset: string;
  path: string;
  url: string;
  available: boolean;
  sizeBytes: number;
  sha256: string | null;
};

export type LaunchReport = {
  id: string;
  generatedAt: string;
  launchStatus: "preview_launch_ready" | "blocked";
  productionHardwareLaunch: boolean;
  firmwareManifestId: string;
  targetChip: string;
  flashSizeMB: number;
  artifacts: LaunchReportArtifact[];
  checks: LaunchReportCheck[];
  boundaries: string[];
  nextActions: string[];
};

const root = process.cwd().endsWith("apps/web") ? join(process.cwd(), "../..") : process.cwd();
const reportPath = join(root, "dist/launch/lumiforge-launch-report.json");

export function getLaunchReport() {
  if (!existsSync(reportPath)) return null;
  return JSON.parse(readFileSync(reportPath, "utf-8")) as LaunchReport;
}

export function formatArtifactSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}
