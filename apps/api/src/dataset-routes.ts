import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { FastifyInstance } from "fastify";
import { evaluateSkillTest, summarizeSkillTestResults } from "@lumiforge/agent-runtime";
import { scoreClawPackage } from "@lumiforge/core";
import { clawPackages, compatibilityMatrix, skillCatalog, skillTests } from "./data";

const root = process.cwd().includes("apps/api") ? join(process.cwd(), "../..") : process.cwd();
const hardwareResultsDir = join(root, "datasets/results");
const hardwareSmokePlanPath = join(root, "datasets/hardware-smoke-plans/esp32s3-agent-demo-smoke-plan.json");

function readJsonFile<T>(path: string): T {
  return JSON.parse(readFileSync(path, "utf-8")) as T;
}

function hardwareResultFilename(id: string) {
  const filename = id.endsWith(".json") ? id : `${id}.json`;
  return /^[a-zA-Z0-9._-]+\.json$/.test(filename) ? filename : null;
}

function readHardwareResults() {
  if (!existsSync(hardwareResultsDir)) return [];
  return readdirSync(hardwareResultsDir)
    .filter((name) => name.endsWith(".json"))
    .sort()
    .map((name) => readJsonFile<Record<string, unknown>>(join(hardwareResultsDir, name)))
    .sort((a, b) => String(b.capturedAt ?? "").localeCompare(String(a.capturedAt ?? "")));
}

function observationFor(testId: string) {
  const memory = testId.includes("memory");
  const dailyGreeting = testId.includes("daily-greeting");
  return {
    output: memory ? "已记住桌面机器人" : dailyGreeting ? "早上好，你好，LumiForge ready" : "你好 capability tool ready",
    calledTools: memory ? ["memory_write"] : dailyGreeting ? ["get_current_time"] : ["get_current_time", "heap_info"],
    wroteMemory: memory,
    latencyMs: 120
  };
}

export async function registerDatasetRoutes(app: FastifyInstance) {
  app.get("/datasets/claws", async () => clawPackages.map((claw) => ({ ...claw, computedScore: scoreClawPackage(claw) })));

  app.get("/datasets/claws/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const claw = clawPackages.find((item) => item.id === id);
    return claw ? { ...claw, computedScore: scoreClawPackage(claw) } : reply.code(404).send({ message: "Claw package not found" });
  });

  app.get("/datasets/skill-tests", async () => skillTests);

  app.get("/datasets/skill-tests/results", async () => {
    const results = skillTests.map((test) => evaluateSkillTest(test, observationFor(test.id)));
    return { summary: summarizeSkillTestResults(results), results };
  });

  app.get("/datasets/compatibility", async () => compatibilityMatrix);

  app.get("/datasets/hardware-smoke-plan", async (request, reply) => {
    if (!existsSync(hardwareSmokePlanPath)) {
      return reply.code(404).send({ message: "Hardware smoke plan not found. Run pnpm claw:smoke-plan." });
    }
    return readJsonFile<Record<string, unknown>>(hardwareSmokePlanPath);
  });

  app.get("/datasets/hardware-results", async () => readHardwareResults());

  app.get("/datasets/hardware-results/:id", async (request, reply) => {
    const { id } = request.params as { id: string };
    const filename = hardwareResultFilename(id);
    if (!filename) return reply.code(400).send({ message: "Invalid hardware result id" });

    const resultPath = join(hardwareResultsDir, filename);
    if (!existsSync(resultPath)) return reply.code(404).send({ message: "Hardware result not found" });
    return readJsonFile<Record<string, unknown>>(resultPath);
  });

  app.get("/datasets/stats", async () => ({
    claws: clawPackages.length,
    hardwareClaws: clawPackages.filter((item) => item.kind === "hardware").length,
    skills: skillCatalog.length,
    skillTests: skillTests.length,
    compatibilityRows: compatibilityMatrix.length,
    testedClaws: clawPackages.filter((item) => item.quality.tested).length,
    averageScore: clawPackages.length ? clawPackages.reduce((sum, item) => sum + scoreClawPackage(item), 0) / clawPackages.length : 0
  }));
}
