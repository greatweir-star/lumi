import {
  DEFAULT_EVENT_ROUTER_RULES,
  EventRouterMatch,
  EventRouterRule,
  RuntimeEventEnvelope,
  createRuntimeEvent,
  routeRuntimeEvent
} from "./event-router";
import {
  LocalMemoryStore,
  appendMemoryRecord,
  createLocalMemoryStore,
  searchMemoryRecords,
  serializeMemoryRecordsJsonl
} from "./local-memory";
import {
  LlmProviderConfig,
  completeWithLlmProvider,
  createDefaultLlmProviders,
  describeLlmProvider
} from "./llm-provider";
import { DEFAULT_LUA_SCRIPTS, LuaRunResult, LuaScript, runLuaScript } from "./lua-runtime";

export type DeviceRuntimeStatus = "preview" | "serial_connected" | "online" | "offline" | "error";

export type RuntimeFileEntry = {
  path: string;
  kind: "manifest" | "memory" | "skill" | "lua" | "router_rules" | "scheduler" | "system" | "static";
  sizeBytes: number;
  writable: boolean;
};

export type DeviceRuntimeState = {
  device: {
    id: string;
    name: string;
    status: DeviceRuntimeStatus;
    firmware: string;
    protocol: "lumiforge-json-rpc-0.1";
    ip?: string;
    heapFreeBytes?: number;
    uptimeMs?: number;
    source: "preview" | "serial";
  };
  capabilities: Array<{
    id: string;
    enabled: boolean;
    health: "ok" | "degraded" | "unavailable";
    visibleToLLM: boolean;
  }>;
  eventRouter: EventRouterRule[];
  files: RuntimeFileEntry[];
  logs: string[];
  memory: LocalMemoryStore;
  luaScripts: LuaScript[];
  llmProviders: ReturnType<typeof describeLlmProvider>[];
  lastEvents: RuntimeEventEnvelope[];
  lastRouterMatches: EventRouterMatch[];
  lastLuaRuns: LuaRunResult[];
};

export type DeviceRuntimeModel = DeviceRuntimeState & {
  fileContents: Record<string, string>;
  llmProviderConfigs: LlmProviderConfig[];
};

export type DeviceJsonRpcId = string | number;

export type DeviceJsonRpcRequest = {
  jsonrpc: "2.0";
  id: DeviceJsonRpcId;
  method: string;
  params?: unknown;
};

export type DeviceJsonRpcSuccess = {
  jsonrpc: "2.0";
  id: DeviceJsonRpcId;
  result: unknown;
};

export type DeviceJsonRpcFailure = {
  jsonrpc: "2.0";
  id: DeviceJsonRpcId | null;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
};

export type DeviceJsonRpcResponse = DeviceJsonRpcSuccess | DeviceJsonRpcFailure;

function byteLength(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

function fileEntry(path: string, kind: RuntimeFileEntry["kind"], content: string, writable = true): RuntimeFileEntry {
  return {
    path,
    kind,
    sizeBytes: byteLength(content),
    writable
  };
}

function json(value: unknown) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

export function snapshotDeviceRuntimeState(model: DeviceRuntimeModel): DeviceRuntimeState {
  return {
    device: model.device,
    capabilities: model.capabilities,
    eventRouter: model.eventRouter,
    files: Object.entries(model.fileContents)
      .map(([path, content]) => {
        const existing = model.files.find((item) => item.path === path);
        return fileEntry(path, existing?.kind ?? "system", content, existing?.writable ?? true);
      })
      .sort((a, b) => a.path.localeCompare(b.path)),
    logs: model.logs.slice(-200),
    memory: model.memory,
    luaScripts: model.luaScripts,
    llmProviders: model.llmProviderConfigs.map(describeLlmProvider),
    lastEvents: model.lastEvents.slice(-20),
    lastRouterMatches: model.lastRouterMatches.slice(-20),
    lastLuaRuns: model.lastLuaRuns.slice(-10)
  };
}

export function createPreviewDeviceRuntimeState(options: { now?: string } = {}): DeviceRuntimeModel {
  const now = options.now ?? new Date().toISOString();
  let memory = createLocalMemoryStore();
  memory = appendMemoryRecord(memory, {
    id: "mem_boot_preview",
    createdAt: now,
    source: "runtime",
    kind: "system",
    text: "LumiForge preview runtime booted with JSON-RPC debugger enabled.",
    tags: ["system", "boot", "preview"]
  }).store;

  const fileContents: Record<string, string> = {
    "/fatfs/memory/MEMORY.md": `# MEMORY\n\n${memory.digest}\n`,
    "/fatfs/memory/memory_records.jsonl": serializeMemoryRecordsJsonl(memory.records),
    "/fatfs/memory/memory_index.json": json(memory.index),
    "/fatfs/memory/memory_digest.md": `${memory.digest}\n`,
    "/fatfs/router_rules/rules.json": json(DEFAULT_EVENT_ROUTER_RULES),
    "/fatfs/scripts/button_chat.lua": DEFAULT_LUA_SCRIPTS[0]?.content ?? "",
    "/fatfs/scripts/daily_greeting.lua": DEFAULT_LUA_SCRIPTS[1]?.content ?? "",
    "/fatfs/scheduler/scheduler.json": json([{ id: "morning_greeting", action: "skill.daily_greeting", enabled: true }]),
    "/fatfs/device/identity.json": json({
      deviceId: "dev_local_esp32s3",
      projectId: "preview-project",
      runtimeProfileId: "esp-claw-compatible"
    })
  };

  const files = Object.entries(fileContents).map(([path, content]) =>
    fileEntry(
      path,
      path.includes("/memory/")
        ? "memory"
        : path.includes("/router_rules/")
          ? "router_rules"
          : path.includes("/scripts/")
            ? "lua"
            : path.includes("/scheduler/")
              ? "scheduler"
              : "system",
      content
    )
  );

  return {
    device: {
      id: "dev_local_esp32s3",
      name: "ESP32-S3 DevKit",
      status: "preview",
      firmware: "lumiforge-runtime-esp32s3@0.2.0",
      protocol: "lumiforge-json-rpc-0.1",
      ip: "192.168.4.2",
      heapFreeBytes: 176 * 1024,
      uptimeMs: 12 * 60 * 1000 + 48 * 1000,
      source: "preview"
    },
    capabilities: [
      { id: "cap_system", enabled: true, health: "ok", visibleToLLM: true },
      { id: "cap_files", enabled: true, health: "ok", visibleToLLM: true },
      { id: "cap_memory", enabled: true, health: "ok", visibleToLLM: true },
      { id: "cap_event_router", enabled: true, health: "ok", visibleToLLM: true },
      { id: "cap_lua", enabled: true, health: "degraded", visibleToLLM: true },
      { id: "cap_llm", enabled: true, health: "degraded", visibleToLLM: true }
    ],
    eventRouter: DEFAULT_EVENT_ROUTER_RULES,
    files,
    fileContents,
    logs: [
      "[boot] LumiForge Runtime preview starting",
      "[debugger] JSON-RPC protocol enabled: lumiforge-json-rpc-0.1",
      "[router] loaded 4 event rules",
      "[memory] initialized structured memory store",
      "[lua] lua_run_script preview shim registered",
      "[llm] OpenAI-compatible provider adapter registered; mock provider active"
    ],
    memory,
    luaScripts: DEFAULT_LUA_SCRIPTS,
    llmProviderConfigs: createDefaultLlmProviders(),
    llmProviders: createDefaultLlmProviders().map(describeLlmProvider),
    lastEvents: [],
    lastRouterMatches: [],
    lastLuaRuns: []
  };
}

function rpcSuccess(id: DeviceJsonRpcId, result: unknown): DeviceJsonRpcSuccess {
  return { jsonrpc: "2.0", id, result };
}

export function rpcError(id: DeviceJsonRpcId | null, code: number, message: string, data?: unknown): DeviceJsonRpcFailure {
  return { jsonrpc: "2.0", id, error: { code, message, data } };
}

function paramsObject(params: unknown): Record<string, unknown> {
  return params && typeof params === "object" && !Array.isArray(params) ? (params as Record<string, unknown>) : {};
}

function requireString(params: Record<string, unknown>, key: string) {
  const value = params[key];
  if (typeof value !== "string" || !value) throw new Error(`Missing string param: ${key}`);
  return value;
}

function syncMemoryFiles(model: DeviceRuntimeModel) {
  model.fileContents["/fatfs/memory/memory_records.jsonl"] = serializeMemoryRecordsJsonl(model.memory.records);
  model.fileContents["/fatfs/memory/memory_index.json"] = json(model.memory.index);
  model.fileContents["/fatfs/memory/memory_digest.md"] = `${model.memory.digest}\n`;
  model.fileContents["/fatfs/memory/MEMORY.md"] = `# MEMORY\n\n${model.memory.digest}\n`;
}

async function applyRouterAction(model: DeviceRuntimeModel, match: EventRouterMatch) {
  const { action } = match.rule;
  if (action.type === "memory.append") {
    const appended = appendMemoryRecord(model.memory, {
      text: action.text ?? `Event ${match.event.name} matched ${match.rule.id}.`,
      source: match.event.source,
      kind: "observation",
      tags: action.tags ?? ["event_router", match.event.type]
    });
    model.memory = appended.store;
    syncMemoryFiles(model);
    return { action, memoryRecord: appended.record };
  }
  if (action.type === "lua.run_script") {
    const script = model.luaScripts.find((item) => item.id === action.scriptId);
    const result = runLuaScript({
      scriptId: action.scriptId,
      script: script?.content,
      input: action.input,
      permissions: script?.permissions,
      timeoutMs: script?.timeoutMs
    });
    model.lastLuaRuns.push(result);
    for (const text of result.memoryWrites) {
      const appended = appendMemoryRecord(model.memory, {
        text,
        source: `lua:${action.scriptId}`,
        kind: "observation",
        tags: ["lua", action.scriptId]
      });
      model.memory = appended.store;
    }
    syncMemoryFiles(model);
    return { action, lua: result };
  }
  if (action.type === "agent.chat.start") {
    const provider = model.llmProviderConfigs.find((item) => item.enabled) ?? model.llmProviderConfigs[0];
    const completion = await completeWithLlmProvider(provider, {
      system: "You are a LumiForge hardware runtime agent.",
      prompt: action.prompt ?? `Handle event ${match.event.name}.`
    });
    return { action, completion };
  }
  return { action };
}

export async function handleDeviceJsonRpcRequest(
  model: DeviceRuntimeModel,
  request: DeviceJsonRpcRequest
): Promise<DeviceJsonRpcResponse> {
  if (request.jsonrpc !== "2.0") return rpcError(request.id ?? null, -32600, "Invalid JSON-RPC version");
  try {
    const params = paramsObject(request.params);
    switch (request.method) {
      case "ping":
        return rpcSuccess(request.id, { ok: true, protocol: model.device.protocol, timestamp: new Date().toISOString() });
      case "runtime.get_state":
        return rpcSuccess(request.id, snapshotDeviceRuntimeState(model));
      case "runtime.get_logs":
        return rpcSuccess(request.id, { logs: model.logs.slice(-Number(params.limit ?? 80)) });
      case "fs.list":
        return rpcSuccess(request.id, { files: snapshotDeviceRuntimeState(model).files });
      case "fs.read": {
        const path = requireString(params, "path");
        if (!(path in model.fileContents)) return rpcError(request.id, -32004, "File not found", { path });
        return rpcSuccess(request.id, { path, content: model.fileContents[path] });
      }
      case "fs.write": {
        const path = requireString(params, "path");
        const content = requireString(params, "content");
        if (!path.startsWith("/fatfs/")) return rpcError(request.id, -32010, "Only /fatfs paths are writable", { path });
        model.fileContents[path] = content;
        model.logs.push(`[fs] wrote ${path} (${byteLength(content)} bytes)`);
        return rpcSuccess(request.id, { path, sizeBytes: byteLength(content) });
      }
      case "event.inject": {
        const event = createRuntimeEvent({
          type: (params.type as RuntimeEventEnvelope["type"]) ?? "system",
          source: typeof params.source === "string" ? params.source : "debugger",
          name: typeof params.name === "string" ? params.name : undefined,
          payload: params.payload && typeof params.payload === "object" ? (params.payload as Record<string, unknown>) : {}
        });
        const matches = routeRuntimeEvent(model.eventRouter, event);
        model.lastEvents.push(event);
        model.lastRouterMatches.push(...matches);
        model.logs.push(`[event] ${event.source}:${event.name} matched ${matches.length} rule(s)`);
        const effects = [];
        for (const match of matches) effects.push(await applyRouterAction(model, match));
        return rpcSuccess(request.id, { event, matches, effects });
      }
      case "router.match": {
        const event = createRuntimeEvent({
          type: (params.type as RuntimeEventEnvelope["type"]) ?? "system",
          source: typeof params.source === "string" ? params.source : "debugger",
          name: typeof params.name === "string" ? params.name : undefined,
          payload: params.payload && typeof params.payload === "object" ? (params.payload as Record<string, unknown>) : {}
        });
        return rpcSuccess(request.id, { event, matches: routeRuntimeEvent(model.eventRouter, event) });
      }
      case "memory.append": {
        const appended = appendMemoryRecord(model.memory, {
          text: requireString(params, "text"),
          source: typeof params.source === "string" ? params.source : "debugger",
          tags: Array.isArray(params.tags) ? params.tags.filter((tag): tag is string => typeof tag === "string") : []
        });
        model.memory = appended.store;
        syncMemoryFiles(model);
        return rpcSuccess(request.id, { record: appended.record, memory: model.memory });
      }
      case "memory.search":
        return rpcSuccess(request.id, {
          results: searchMemoryRecords(model.memory, {
            text: typeof params.text === "string" ? params.text : undefined,
            tags: Array.isArray(params.tags) ? params.tags.filter((tag): tag is string => typeof tag === "string") : [],
            includePrivate: params.includePrivate === true
          })
        });
      case "lua.run_script": {
        const scriptId = typeof params.scriptId === "string" ? params.scriptId : undefined;
        const script = scriptId ? model.luaScripts.find((item) => item.id === scriptId) : undefined;
        const result = runLuaScript({
          scriptId,
          script: typeof params.script === "string" ? params.script : script?.content,
          input: params.input && typeof params.input === "object" ? (params.input as Record<string, unknown>) : {},
          permissions: script?.permissions,
          timeoutMs: script?.timeoutMs
        });
        model.lastLuaRuns.push(result);
        for (const text of result.memoryWrites) {
          const appended = appendMemoryRecord(model.memory, {
            text,
            source: `lua:${scriptId ?? "inline"}`,
            kind: "observation",
            tags: ["lua", scriptId ?? "inline"]
          });
          model.memory = appended.store;
        }
        syncMemoryFiles(model);
        return rpcSuccess(request.id, result);
      }
      case "llm.complete": {
        const providerId = typeof params.providerId === "string" ? params.providerId : "mock-local";
        const provider = model.llmProviderConfigs.find((item) => item.id === providerId) ?? model.llmProviderConfigs[0];
        const completion = await completeWithLlmProvider(provider, {
          system: typeof params.system === "string" ? params.system : undefined,
          prompt: requireString(params, "prompt")
        });
        return rpcSuccess(request.id, completion);
      }
      case "capability.set_enabled": {
        const capabilityId = requireString(params, "id");
        const capability = model.capabilities.find((item) => item.id === capabilityId);
        if (!capability) return rpcError(request.id, -32004, "Capability not found", { id: capabilityId });
        capability.enabled = params.enabled === true;
        model.logs.push(`[capability] ${capability.id} enabled=${capability.enabled}`);
        return rpcSuccess(request.id, capability);
      }
      default:
        return rpcError(request.id, -32601, "Method not found", { method: request.method });
    }
  } catch (error) {
    return rpcError(request.id, -32602, error instanceof Error ? error.message : String(error));
  }
}

export function parseJsonRpcLine(line: string): DeviceJsonRpcRequest | DeviceJsonRpcResponse | null {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const parsed = JSON.parse(trimmed) as DeviceJsonRpcRequest | DeviceJsonRpcResponse;
  if (!parsed || parsed.jsonrpc !== "2.0") return null;
  return parsed;
}

export function createJsonRpcRequest(method: string, params?: unknown, id: DeviceJsonRpcId = Date.now()): DeviceJsonRpcRequest {
  return {
    jsonrpc: "2.0",
    id,
    method,
    params
  };
}

export const DEVICE_DEBUGGER_PROTOCOL = {
  id: "lumiforge-json-rpc-0.1",
  transport: "web_serial_line_delimited_json",
  methods: [
    "ping",
    "runtime.get_state",
    "runtime.get_logs",
    "fs.list",
    "fs.read",
    "fs.write",
    "event.inject",
    "router.match",
    "memory.append",
    "memory.search",
    "lua.run_script",
    "llm.complete",
    "capability.set_enabled"
  ],
  note: "Preview protocol. Serial transport is implemented in the browser client; physical ESP32-S3 verification is still required."
};
