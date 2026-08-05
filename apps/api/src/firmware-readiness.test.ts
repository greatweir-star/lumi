import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { getFirmwareReadiness, type FirmwareArtifact } from "./firmware-readiness";

const appArtifact: FirmwareArtifact = {
  name: "app",
  offset: "0x20000",
  path: "/firmware/esp32s3/app.bin",
  buildOutput: "build/app.bin",
  url: "/firmware/esp32s3/app.bin",
  required: true,
  available: true
};

async function withRoot(run: (root: string) => Promise<void>) {
  const root = await mkdtemp(join(tmpdir(), "lumiforge-readiness-"));
  try {
    await run(root);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

test("declared availability cannot bypass a missing required binary", async () => {
  await withRoot(async (root) => {
    const result = getFirmwareReadiness({ root, buildProject: "firmware/demo", artifacts: [appArtifact] });
    assert.equal(result.status, "missing_binaries");
    assert.equal(result.realFlashAllowed, false);
    assert.equal(result.missingRequiredArtifacts, 1);
    assert.equal(result.artifacts[0].declaredAvailable, true);
    assert.equal(result.artifacts[0].available, false);
  });
});

test("empty required binaries remain blocked", async () => {
  await withRoot(async (root) => {
    const target = join(root, "firmware/esp32s3");
    await mkdir(target, { recursive: true });
    await writeFile(join(target, "app.bin"), "");
    const result = getFirmwareReadiness({ root, buildProject: "firmware/demo", artifacts: [appArtifact] });
    assert.equal(result.status, "missing_binaries");
    assert.equal(result.artifacts[0].sizeBytes, undefined);
  });
});

test("a non-empty target binary enables readiness", async () => {
  await withRoot(async (root) => {
    const target = join(root, "firmware/esp32s3");
    await mkdir(target, { recursive: true });
    await writeFile(join(target, "app.bin"), Buffer.from([1]));
    const result = getFirmwareReadiness({ root, buildProject: "firmware/demo", artifacts: [appArtifact] });
    assert.equal(result.status, "ready_to_flash");
    assert.equal(result.realFlashAllowed, true);
    assert.equal(result.availableArtifacts, 1);
  });
});

test("a non-empty build output is a valid fallback and optional files do not block", async () => {
  await withRoot(async (root) => {
    const build = join(root, "firmware/demo/build");
    await mkdir(build, { recursive: true });
    await writeFile(join(build, "app.bin"), Buffer.from([1, 2]));
    const result = getFirmwareReadiness({
      root,
      buildProject: "firmware/demo",
      artifacts: [{ ...appArtifact, available: false }, { ...appArtifact, name: "ota-data", required: false }]
    });
    assert.equal(result.status, "ready_to_flash");
    assert.equal(result.artifacts[0].buildOutputExists, true);
    assert.equal(result.missingRequiredArtifacts, 0);
  });
});
