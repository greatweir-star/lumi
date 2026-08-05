import assert from "node:assert/strict";
import test from "node:test";
import { buildApp } from "./app";

test("V1 API exposes the design-to-install preview contract", async () => {
  const app = await buildApp();
  try {
    const library = await app.inject({ method: "GET", url: "/design/component-library" });
    assert.equal(library.statusCode, 200);
    assert.equal(library.json().status, "preview_library");
    assert.ok(library.json().hardware.length > 0);
    assert.ok(library.json().skills.length > 0);

    const recommendation = await app.inject({
      method: "POST",
      url: "/design/recommend",
      payload: { idea: "做一个能聊天的 ESP32-S3 桌面伙伴" }
    });
    assert.equal(recommendation.statusCode, 200);
    const recommendedPlan = recommendation.json().plan;
    assert.ok(recommendedPlan.hardwareBom.length > 0);
    assert.ok(recommendedPlan.softwareBom.length > 0);
    assert.ok(recommendedPlan.abilities.length > 0);
    assert.ok(recommendedPlan.skills.length > 0);

    const installPackage = await app.inject({
      method: "GET",
      url: `/design/plans/${recommendedPlan.id}/install-package`
    });
    assert.equal(installPackage.statusCode, 200);
    const body = installPackage.json();
    assert.ok(body.agentPackage.config);
    assert.ok(body.runtimeFs.manifest);
    assert.ok(body.firmware.manifestId);
    assert.ok(body.writer.guardrail.includes("ready_to_flash"));
    assert.ok(body.boundaries.notVerified.length > 0);
  } finally {
    await app.close();
  }
});

test("V1 API exposes runtime, debugger and evidence-based flash readiness", async () => {
  const app = await buildApp();
  try {
    const blueprint = await app.inject({ method: "GET", url: "/runtime/blueprint" });
    assert.equal(blueprint.statusCode, 200);
    for (const field of ["modules", "fileSystem", "memory", "mcp", "im", "webConsole", "capabilities"]) {
      assert.ok(field in blueprint.json(), `runtime blueprint is missing ${field}`);
    }

    const runtimeFs = await app.inject({ method: "GET", url: "/runtime/fs-package/manifest" });
    assert.equal(runtimeFs.statusCode, 200);
    assert.ok(runtimeFs.json().fileCount > 0);

    const debuggerState = await app.inject({
      method: "POST",
      url: "/runtime/json-rpc",
      payload: { jsonrpc: "2.0", id: "acceptance-state", method: "runtime.get_state", params: {} }
    });
    assert.equal(debuggerState.statusCode, 200);
    assert.equal(debuggerState.json().jsonrpc, "2.0");
    assert.ok(debuggerState.json().result.device);

    const readiness = await app.inject({
      method: "GET",
      url: "/flash/readiness/lumiforge-runtime-esp32s3-preview"
    });
    assert.equal(readiness.statusCode, 200);
    const readinessBody = readiness.json();
    assert.equal(readinessBody.realFlashAllowed, readinessBody.missingRequiredArtifacts === 0);
    assert.equal(
      readinessBody.availableArtifacts + readinessBody.missingRequiredArtifacts,
      readinessBody.requiredArtifacts
    );
    assert.match(readinessBody.previewBoundary, /Preview/);
  } finally {
    await app.close();
  }
});

test("legacy deployment planning never reports a simulated device as online", async () => {
  const app = await buildApp();
  try {
    const devices = await app.inject({ method: "GET", url: "/devices" });
    const device = devices.json().find((item: { capabilities: string[] }) =>
      item.capabilities.includes("web_serial_flash")
    );
    assert.ok(device);

    const deployment = await app.inject({
      method: "POST",
      url: "/deployments",
      payload: {
        projectId: "acceptance-project",
        deviceId: device.id,
        firmwareProfile: device.firmwareProfiles[0],
        agentConfig: {}
      }
    });
    assert.equal(deployment.statusCode, 201);
    assert.equal(deployment.json().mode, "preview_plan");
    assert.equal(deployment.json().realFlashPerformed, false);
    assert.equal(deployment.json().deployment.status, "preview");
  } finally {
    await app.close();
  }
});
