#!/usr/bin/env node
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const paths = {
  claws: join(root, "datasets/claws/claws.json"),
  skills: join(root, "templates/skills/skills.json"),
  skillTests: join(root, "datasets/skill-tests/skill-tests.json"),
  compatibility: join(root, "datasets/compatibility/compatibility-matrix.json"),
  resultsDir: join(root, "datasets/results"),
  smokePlan: join(root, "datasets/hardware-smoke-plans/esp32s3-agent-demo-smoke-plan.json"),
  smokePlanDistDir: join(root, "dist/hardware-smoke")
};

function readJson(path) {
  return JSON.parse(readFileSync(path, "utf-8"));
}

function writeJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`);
}

function parseArgs(argv) {
  const positionals = [];
  const flags = {};
  for (let index = 0; index < argv.length; index++) {
    const item = argv[index];
    if (!item.startsWith("--")) {
      positionals.push(item);
      continue;
    }
    const separator = item.indexOf("=");
    let key;
    let value;
    if (separator >= 0) {
      key = item.slice(2, separator);
      value = item.slice(separator + 1);
    } else {
      key = item.slice(2);
      if (argv[index + 1] && !argv[index + 1].startsWith("--")) {
        value = argv[index + 1];
        index++;
      } else {
        value = true;
      }
    }
    if (flags[key] === undefined) flags[key] = value;
    else if (Array.isArray(flags[key])) flags[key].push(value);
    else flags[key] = [flags[key], value];
  }
  return { positionals, flags };
}

function flagValues(flags, key) {
  if (flags[key] === undefined) return [];
  return Array.isArray(flags[key]) ? flags[key] : [flags[key]];
}

function textFlag(flags, key, fallback = undefined) {
  const values = flagValues(flags, key);
  return values.length ? String(values[values.length - 1]) : fallback;
}

function numberFlag(flags, key) {
  const value = textFlag(flags, key);
  if (value === undefined || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) {
    console.error(`Invalid numeric flag --${key}: ${value}`);
    process.exitCode = 1;
    return null;
  }
  return parsed;
}

function coverageFlags(flags) {
  const updates = {};
  for (const value of flagValues(flags, "coverage")) {
    const [key, state] = String(value).split("=");
    if (!key || !state) {
      console.error(`Invalid --coverage value: ${value}. Expected key=value.`);
      process.exitCode = 1;
      continue;
    }
    updates[key] = state;
  }
  return updates;
}

function normalizeStatus(status) {
  const valid = new Set(["draft", "passing", "failing", "blocked"]);
  if (valid.has(status)) return status;
  console.error(`Invalid result status: ${status}. Use draft, passing, failing or blocked.`);
  process.exitCode = 1;
  return "draft";
}

function scoreClaw(claw) {
  const quality = claw.quality?.score ?? 0;
  const capabilityBonus = Math.min((claw.capabilities?.length ?? 0) * 2, 20);
  const runtimeBonus = Math.min((claw.runtimeProfiles?.length ?? 0) * 5, 15);
  const skillBonus = Math.min((claw.skills?.length ?? 0) * 3, 15);
  const testedBonus = claw.quality?.tested ? 20 : 0;
  return Math.min(100, quality + capabilityBonus + runtimeBonus + skillBonus + testedBonus);
}

function stats() {
  const claws = readJson(paths.claws);
  const skills = readJson(paths.skills);
  const tests = readJson(paths.skillTests);
  const matrix = readJson(paths.compatibility);
  const avg = claws.length ? claws.reduce((sum, claw) => sum + scoreClaw(claw), 0) / claws.length : 0;
  console.log(JSON.stringify({ claws: claws.length, skills: skills.length, skillTests: tests.length, compatibilityRows: matrix.length, averageScore: Number(avg.toFixed(2)) }, null, 2));
}

function validate() {
  const claws = readJson(paths.claws);
  const skills = new Set(readJson(paths.skills).map((skill) => skill.id));
  const tests = readJson(paths.skillTests);
  const errors = [];
  for (const claw of claws) {
    for (const skill of claw.skills ?? []) if (!skills.has(skill)) errors.push(`${claw.id}: missing skill ${skill}`);
    if (claw.provenance?.rewritePolicy !== "clean_room_rewrite") errors.push(`${claw.id}: rewritePolicy should be clean_room_rewrite before production use`);
    if (!Array.isArray(claw.artifacts) || claw.artifacts.length === 0) errors.push(`${claw.id}: artifacts required`);
  }
  for (const test of tests) {
    if (!skills.has(test.skillId)) errors.push(`${test.id}: missing skill ${test.skillId}`);
  }
  if (errors.length) {
    console.error(errors.join("\n"));
    process.exitCode = 1;
    return;
  }
  console.log("Claw dataset validation passed.");
}

function observationFor(test) {
  const memory = test.skillId.includes("memory") || test.id.includes("memory");
  const dailyGreeting = test.skillId.includes("daily_greeting") || test.id.includes("daily-greeting");
  return {
    output: memory ? "已记住桌面机器人" : dailyGreeting ? "早上好，你好，LumiForge ready" : "你好 capability tool ready",
    calledTools: memory ? ["memory_write"] : dailyGreeting ? ["get_current_time"] : ["get_current_time", "heap_info"],
    wroteMemory: memory,
    latencyMs: 120
  };
}

function evaluate(test, observation) {
  const failures = [];
  for (const tool of test.expected?.mustCallTools ?? []) {
    if (!observation.calledTools.includes(tool)) failures.push(`missing tool: ${tool}`);
  }
  if (test.expected?.mustWriteMemory === true && !observation.wroteMemory) failures.push("missing memory write");
  if (typeof test.expected?.maxLatencyMs === "number" && observation.latencyMs > test.expected.maxLatencyMs) failures.push("latency exceeded");
  for (const text of test.expected?.expectedOutputContains ?? []) {
    if (!observation.output.includes(text)) failures.push(`missing output: ${text}`);
  }
  return { id: test.id, skillId: test.skillId, passed: failures.length === 0, failures };
}

function test() {
  const tests = readJson(paths.skillTests);
  const results = tests.map((item) => evaluate(item, observationFor(item)));
  const passed = results.filter((item) => item.passed).length;
  console.log(JSON.stringify({ summary: { total: results.length, passed, failed: results.length - passed, passRate: results.length ? passed / results.length : 0 }, results }, null, 2));
}

function listText(items) {
  return items.map((item) => `- ${item}`).join("\n");
}

function smokePlanMarkdown(plan) {
  const artifactLines = plan.artifacts.map((artifact) => `- ${artifact.name}: ${artifact.path} @ ${artifact.offset}`);
  const browserLines = plan.browserFlashSteps.map((step) => `- ${step.id}: ${step.action} Expected: ${step.expected}`);
  const rpcLines = plan.serialJsonRpc.map((request) => `- ${request.id}: ${request.method} ${JSON.stringify(request.params)} Expected: ${request.expected}`);
  return `# ${plan.title}

Plan ID: ${plan.id}

Target:

- Hardware Claw: ${plan.target.hardwareClaw}
- Runtime Profile: ${plan.target.runtimeProfile}
- Chip: ${plan.target.chip}

## Artifacts

${artifactLines.join("\n")}

## Real Build Evidence

${listText(plan.boundaries.realBuild)}

## Preview Boundaries

${listText(plan.boundaries.preview)}

## Hardware Pending

${listText(plan.boundaries.hardwarePending)}

## Browser Flash Steps

${browserLines.join("\n")}

## Serial JSON-RPC Steps

${rpcLines.join("\n")}

## Result Command

\`\`\`bash
${plan.resultCommandExample}
\`\`\`
`;
}

function smokePlan() {
  const plan = readJson(paths.smokePlan);
  const outputJson = join(paths.smokePlanDistDir, `${plan.id}-plan.json`);
  const outputMarkdown = join(paths.smokePlanDistDir, `${plan.id}-plan.md`);
  writeJson(outputJson, plan);
  mkdirSync(paths.smokePlanDistDir, { recursive: true });
  writeFileSync(outputMarkdown, smokePlanMarkdown(plan));
  console.log(JSON.stringify({
    status: "smoke_plan_ready",
    planId: plan.id,
    target: plan.target,
    outputs: {
      json: outputJson,
      markdown: outputMarkdown
    },
    hardwarePending: plan.boundaries.hardwarePending
  }, null, 2));
}

function findCompatibilityRow(matrix, result) {
  if (result.compatibilityId) {
    return matrix.find((row) => row.id === result.compatibilityId);
  }
  if (result.hardwareClaw && result.runtimeProfile) {
    return matrix.find((row) => row.hardwareClaw === result.hardwareClaw && row.runtimeProfile === result.runtimeProfile);
  }
  return undefined;
}

function updateCompatibilityMatrix(result, flags) {
  const matrix = readJson(paths.compatibility);
  const row = findCompatibilityRow(matrix, result);
  if (!row) return null;

  row.status = result.status;
  if (result.skillId && !row.skillIds.includes(result.skillId)) {
    row.skillIds.push(result.skillId);
  }

  if (result.metrics.flashKb !== null) row.metrics.flashKb = result.metrics.flashKb;
  if (result.metrics.ramKb !== null) row.metrics.ramKb = result.metrics.ramKb;
  if (result.metrics.bootMs !== null) row.metrics.bootMs = result.metrics.bootMs;
  if (result.metrics.latencyMs !== null) row.metrics.eventLatencyMs = result.metrics.latencyMs;
  if (result.metrics.passRate !== null) row.metrics.skillPassRate = result.metrics.passRate;

  const coverageUpdates = coverageFlags(flags);
  for (const [key, value] of Object.entries(coverageUpdates)) {
    row.coverage[key] = value;
  }

  const resultNote = result.notes ? ` ${result.notes}` : "";
  row.notes = `Latest result ${result.id} (${result.status}) captured at ${result.capturedAt}.${resultNote}`;
  writeJson(paths.compatibility, matrix);
  return row.id;
}

function writeResult() {
  const { positionals, flags } = parseArgs(process.argv.slice(3));
  const testId = positionals[0] ?? "manual-test";
  const status = normalizeStatus(positionals[1] ?? "draft");
  if (process.exitCode) return;

  const outputPath = join(paths.resultsDir, `${testId}.json`);
  const result = {
    id: testId,
    status,
    capturedAt: new Date().toISOString(),
    source: "clawctl",
    metrics: {
      latencyMs: numberFlag(flags, "latency-ms"),
      flashKb: numberFlag(flags, "flash-kb"),
      ramKb: numberFlag(flags, "ram-kb"),
      bootMs: numberFlag(flags, "boot-ms"),
      passRate: numberFlag(flags, "pass-rate")
    },
    logs: flagValues(flags, "log").map(String),
    notes: textFlag(flags, "notes", "Manual result placeholder. Replace metrics after hardware run.")
  };
  if (process.exitCode) return;

  const hardwareClaw = textFlag(flags, "hardware-claw");
  const runtimeProfile = textFlag(flags, "runtime-profile");
  const skillId = textFlag(flags, "skill-id");
  const compatibilityId = textFlag(flags, "compatibility");
  if (hardwareClaw) result.hardwareClaw = hardwareClaw;
  if (runtimeProfile) result.runtimeProfile = runtimeProfile;
  if (skillId) result.skillId = skillId;
  if (compatibilityId) result.compatibilityId = compatibilityId;

  if (flags["dry-run"]) {
    const matrix = readJson(paths.compatibility);
    const row = findCompatibilityRow(matrix, result);
    console.log(JSON.stringify({
      status: "dry_run",
      wouldWrite: outputPath,
      result,
      compatibilityRow: row?.id ?? null
    }, null, 2));
    return;
  }

  writeJson(outputPath, result);
  const compatibilityRow = updateCompatibilityMatrix(result, flags);
  console.log(JSON.stringify({
    status: "result_written",
    result: outputPath,
    compatibilityMatrixUpdated: Boolean(compatibilityRow),
    compatibilityRow
  }, null, 2));
}

function help() {
  console.log(`Usage: node tools/clawctl.mjs <command>

Commands:
  stats                                  Print dataset stats
  validate                               Validate basic dataset consistency
  test                                   Run mock Skill Test evaluator
  smoke-plan                             Write the ESP32-S3 hardware smoke plan to dist/hardware-smoke
  write-result <testId> <status>         Write a hardware test result and update compatibility matrix

write-result options:
  --compatibility <rowId>                Compatibility matrix row to update
  --hardware-claw <id>                   Hardware Claw id
  --runtime-profile <id>                 Runtime profile id
  --skill-id <id>                        Skill id covered by this result
  --latency-ms <number>                  Event or skill latency metric
  --flash-kb <number>                    Firmware flash usage metric
  --ram-kb <number>                      Runtime RAM usage metric
  --boot-ms <number>                     Boot time metric
  --pass-rate <number>                   Skill pass rate, 0..1
  --log <pathOrNote>                     Repeatable log reference
  --coverage <key=value>                 Repeatable explicit coverage update
  --notes <text>                         Human notes
  --dry-run                              Print without writing files
`);
}

const command = process.argv[2];
if (!command || command === "help") help();
else if (command === "stats") stats();
else if (command === "validate") validate();
else if (command === "test") test();
else if (command === "smoke-plan") smokePlan();
else if (command === "write-result") writeResult();
else {
  console.error(`Unknown command: ${command}`);
  help();
  process.exitCode = 1;
}
