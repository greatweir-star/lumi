import {
  type AgentTemplate,
  createDesignPlans,
  getDesignPlanByIdFromPlans,
  type HardwareTarget,
  matchDesignPlanId,
  type DesignBomItem,
  type DesignSkillCatalogItem,
  type DesignPlan
} from "@lumiforge/core";
import agentsJson from "../../../templates/agents/agents.json";
import devicesJson from "../../../templates/devices/devices.json";
import skillsJson from "../../../templates/skills/skills.json";

export type { DesignBomItem, DesignPlan };

export function getDesignPlans() {
  return createDesignPlans({
    devices: devicesJson as HardwareTarget[],
    agentTemplates: agentsJson as AgentTemplate[],
    skills: skillsJson as DesignSkillCatalogItem[]
  });
}

export function getDesignPlanById(id?: string | null) {
  return getDesignPlanByIdFromPlans(getDesignPlans(), id);
}

export function matchLocalDesignPlanId(text: string) {
  return matchDesignPlanId(text, getDesignPlans());
}
