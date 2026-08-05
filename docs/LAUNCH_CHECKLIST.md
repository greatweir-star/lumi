# LumiForge Launch Checklist

Status: preview launch checklist. Do not mark hardware production-ready until a physical ESP32-S3 run is recorded.

## Launch Gate

Run:

```bash
pnpm preview:release
```

This runs the complete preview release gate: Web typecheck, Runtime FS image generation, firmware artifact collection, ESP32-S3 merged image generation, launch gate and hardware smoke-plan generation.

Lower-level commands:

```bash
pnpm launch:check
pnpm claw:smoke-plan
```

Outputs:

```text
dist/launch/lumiforge-preview-release.json
dist/launch/lumiforge-preview-release.md
dist/launch/lumiforge-launch-report.json
dist/launch/lumiforge-launch-report.md
dist/hardware-smoke/esp32s3-agent-demo-smoke-plan.json
dist/hardware-smoke/esp32s3-agent-demo-smoke-plan.md
```

The gate passes when:

- Required firmware artifacts exist.
- `runtimefs.bin` exists and matches the `runtimefs` partition offset and size.
- ESP Web Tools preview manifest points at the merged image.
- P0 readiness has no untouched gap items.

The gate still warns when:

- Physical chip detect / erase / write / verify has not been done.
- Serial JSON-RPC has not been tested on a connected board.
- FATFS `/fatfs` and `/storage` mounts have not been validated on hardware.
- LLM and Lua are still preview/mock/shim paths.

## Same-Day Launch Positioning

Allowed claim:

- LumiForge preview is locally buildable and can produce ESP32-S3 firmware, runtimefs image, merged flash image, manifest, readiness API, Browser Flash entry, and Device Debugger JSON-RPC preview.

Not allowed claim:

- Hardware has been flashed successfully.
- Serial JSON-RPC has been verified on a real ESP32-S3.
- Lua VM or cloud LLM runs inside firmware.
- Runtime FS has been mounted successfully on a physical board.

## Final Hardware Smoke Test

1. Open `/flash`.
2. Confirm readiness is `ready_to_flash`.
3. Connect ESP32-S3 in Chrome or Edge.
4. Run ESP Web Tools install flow.
5. Open `/debugger`.
6. Connect serial at 115200.
7. Run `ping`, `runtime.get_state`, `event.inject`, `lua.run_script`, `fs.read`, `memory.append`.
8. Save logs and update Claw Dataset / compatibility matrix.

Record a real run with:

```bash
pnpm claw:write-result esp32s3-agent-demo-smoke-001 passing \
  --compatibility esp32-s3-display-devkit-agent-c-core \
  --hardware-claw esp32-s3-display-devkit-lumiforge-agent-c \
  --runtime-profile lumiforge-agent-c \
  --latency-ms 120 \
  --flash-kb 251 \
  --ram-kb 96 \
  --boot-ms 1800 \
  --pass-rate 1 \
  --log logs/esp32s3-smoke.log \
  --coverage browserFlash=validated \
  --coverage eventRouter=validated \
  --coverage memory=validated \
  --notes "Physical ESP32-S3 smoke run."
```

Use `--dry-run` first when checking the writeback payload. Do not write `passing` until the physical board has actually completed erase, write, verify, serial JSON-RPC and storage checks.
