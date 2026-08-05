# Hardware Test Results

本目录用于沉淀真实硬件测试结果。

LumiForge 的数据闭环是：

```text
Claw Package -> Skill Test Case -> Hardware Run -> Test Result -> Compatibility Matrix -> Quality Score
```

## 写入方式

先生成 ESP32-S3 冒烟计划：

```bash
pnpm claw:smoke-plan
```

写入真实结果前先 dry-run：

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
  --notes "Physical ESP32-S3 smoke run." \
  --dry-run
```

确认无误后去掉 `--dry-run`，CLI 会写入 `datasets/results/<id>.json`，并更新匹配的 Compatibility Matrix 行。

结果至少应补齐：

- hardwareClaw
- runtimeProfile
- skillId
- compatibilityId
- metrics.latencyMs
- metrics.flashKb
- metrics.ramKb
- metrics.bootMs
- metrics.passRate
- logs
- notes

## 质量升级规则

- `draft`：只有建档，没有真机结果。
- `bench_tested`：至少一块开发板本地通过。
- `field_tested`：至少两个真实场景测试通过。
- `production_ready`：具备稳定烧录、回归测试、异常恢复和 OTA 策略。
