import skillTestsJson from "../../../datasets/skill-tests/skill-tests.json";
import compatibilityJson from "../../../datasets/compatibility/compatibility-matrix.json";
import hardwareSmokePlanJson from "../../../datasets/hardware-smoke-plans/esp32s3-agent-demo-smoke-plan.json";

export type SkillTestAsset = {
  id: string;
  skillId: string;
  target: {
    runtimeProfile: string;
    hardwareClaw: string;
    chip?: string;
  };
  quality: {
    priority: string;
    status: string;
    notes?: string;
  };
};

export type CompatibilityAsset = {
  id: string;
  hardwareClaw: string;
  runtimeProfile: string;
  skillIds: string[];
  status: string;
  coverage: Record<string, string>;
  metrics: Record<string, number | string | null>;
  notes: string;
};

export type HardwareSmokePlanAsset = {
  id: string;
  title: string;
  target: {
    hardwareClaw: string;
    runtimeProfile: string;
    chip: string;
  };
  boundaries: {
    realBuild: string[];
    preview: string[];
    hardwarePending: string[];
  };
  browserFlashSteps: Array<{
    id: string;
    action: string;
    expected: string;
  }>;
  serialJsonRpc: Array<{
    id: string;
    method: string;
    params: Record<string, unknown>;
    expected: string;
  }>;
  resultCommandExample: string;
};

export const skillTests = skillTestsJson as SkillTestAsset[];
export const compatibilityMatrix = compatibilityJson as CompatibilityAsset[];
export const hardwareSmokePlan = hardwareSmokePlanJson as HardwareSmokePlanAsset;
