# LumiForge Device Debugger JSON-RPC Protocol

Status: preview protocol implemented in API, Web Serial client, and ESP32-S3 demo firmware dispatcher. The firmware build passes locally; physical serial interaction still needs hardware validation.

## Transport

- Browser/API preview: `POST /runtime/json-rpc`
- Real device path: Web Serial, line-delimited JSON, 115200 baud by default.
- Message shape: JSON-RPC 2.0 request/response, one JSON object per line.

## Methods

```json
{ "jsonrpc": "2.0", "id": "1", "method": "runtime.get_state" }
```

Supported preview methods:

- `ping`
- `runtime.get_state`
- `runtime.get_logs`
- `fs.list`
- `fs.read`
- `fs.write`
- `event.inject`
- `router.match`
- `memory.append`
- `memory.search`
- `lua.run_script`
- `llm.complete`
- `capability.set_enabled`

## Runtime Boundaries

Implemented now:

- TypeScript runtime state model.
- Event Router DSL and matcher.
- Structured local memory append/search/index/digest with privacy redaction.
- OpenAI-compatible LLM provider adapter with deterministic mock fallback.
- Lua run-script preview shim with blocked API checks.
- Browser Web Serial request/response plumbing.
- ESP32-S3 demo firmware line-delimited JSON-RPC dispatcher for `ping`, `runtime.get_state`, `runtime.get_logs`, `fs.list`, `fs.read`, `fs.write`, `memory.append`, `memory.search`, `router.match`, `event.inject`, and `lua.run_script`.
- ESP32-S3 demo firmware attempts to mount the `runtimefs` FAT partition read-only at `/fatfs` on boot.
- ESP32-S3 demo firmware attempts to mount the `storage` FAT partition read-write at `/storage` for local memory/debugger writes, formatting it on first mount failure.

Not yet claimed as complete:

- Physical device state sync.
- Hardware-verified FATFS mount and serial file read/write.
- Real Lua VM on ESP-IDF.
- Real cloud LLM call from ESP-IDF HTTP client.
- Hardware-verified erase/write/verify flow.

## Example Event Injection

```json
{
  "jsonrpc": "2.0",
  "id": "button-1",
  "method": "event.inject",
  "params": {
    "type": "button",
    "source": "button.primary",
    "name": "single_click",
    "payload": { "pressed": true }
  }
}
```

The API preview runtime returns the normalized event, matched router rules, and side effects such as LLM mock completion, memory append, or Lua preview execution. The ESP-IDF demo firmware returns a compact match/effect summary suitable for Web Serial smoke testing.
