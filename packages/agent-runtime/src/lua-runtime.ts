export type LuaPermission = "log" | "memory" | "tool" | "event";

export type LuaScript = {
  id: string;
  path: string;
  description: string;
  content: string;
  permissions: LuaPermission[];
  timeoutMs: number;
};

export type LuaRunRequest = {
  scriptId?: string;
  script?: string;
  input?: Record<string, unknown>;
  permissions?: LuaPermission[];
  timeoutMs?: number;
};

export type LuaRunResult = {
  engine: "lumiforge-lua-shim";
  status: "ok" | "error" | "timeout" | "permission_denied";
  returnValue: unknown;
  logs: string[];
  memoryWrites: string[];
  toolCalls: Array<{ tool: string; input: unknown }>;
  durationMs: number;
  error?: string;
  note: string;
};

const FORBIDDEN_LUA_PATTERNS = [
  /\brequire\s*\(/,
  /\bdofile\s*\(/,
  /\bloadfile\s*\(/,
  /\bload\s*\(/,
  /\bio\./,
  /\bos\.execute/,
  /\bdebug\./,
  /\bpackage\./
];

function permissionDenied(permission: LuaPermission, start: number): LuaRunResult {
  return {
    engine: "lumiforge-lua-shim",
    status: "permission_denied",
    returnValue: null,
    logs: [],
    memoryWrites: [],
    toolCalls: [],
    durationMs: Date.now() - start,
    error: `Missing Lua permission: ${permission}`,
    note: "This is the LumiForge deterministic Lua shim. Firmware Lua VM integration is still a separate hardware task."
  };
}

function parseLuaLiteral(value: string): unknown {
  const trimmed = value.trim().replace(/;$/, "");
  const stringMatch = trimmed.match(/^["']([\s\S]*)["']$/);
  if (stringMatch) return stringMatch[1];
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "nil") return null;
  const numberValue = Number(trimmed);
  if (!Number.isNaN(numberValue) && trimmed !== "") return numberValue;
  return trimmed;
}

function extractCallArgs(line: string, functionName: string) {
  const escapedName = functionName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escapedName}\\s*\\((.*)\\)`);
  return line.match(pattern)?.[1];
}

export function runLuaScript(request: LuaRunRequest): LuaRunResult {
  const start = Date.now();
  const script = request.script ?? "";
  const permissions = new Set(request.permissions ?? ["log"]);
  const timeoutMs = request.timeoutMs ?? 1000;
  const logs: string[] = [];
  const memoryWrites: string[] = [];
  const toolCalls: Array<{ tool: string; input: unknown }> = [];
  let returnValue: unknown = null;

  if (script.length > 16_384) {
    return {
      engine: "lumiforge-lua-shim",
      status: "error",
      returnValue: null,
      logs,
      memoryWrites,
      toolCalls,
      durationMs: Date.now() - start,
      error: "Script is too large for preview execution.",
      note: "This is the LumiForge deterministic Lua shim. Firmware Lua VM integration is still a separate hardware task."
    };
  }

  if (FORBIDDEN_LUA_PATTERNS.some((pattern) => pattern.test(script))) {
    return {
      engine: "lumiforge-lua-shim",
      status: "permission_denied",
      returnValue: null,
      logs,
      memoryWrites,
      toolCalls,
      durationMs: Date.now() - start,
      error: "Script uses a blocked Lua API.",
      note: "This is the LumiForge deterministic Lua shim. Firmware Lua VM integration is still a separate hardware task."
    };
  }

  const lines = script.split(/\r?\n/);
  for (const line of lines) {
    if (Date.now() - start > timeoutMs) {
      return {
        engine: "lumiforge-lua-shim",
        status: "timeout",
        returnValue,
        logs,
        memoryWrites,
        toolCalls,
        durationMs: Date.now() - start,
        error: `Script exceeded ${timeoutMs}ms.`,
        note: "This is the LumiForge deterministic Lua shim. Firmware Lua VM integration is still a separate hardware task."
      };
    }

    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("--")) continue;

    const logArgs = extractCallArgs(trimmed, "log");
    if (logArgs !== undefined) {
      if (!permissions.has("log")) return permissionDenied("log", start);
      logs.push(String(parseLuaLiteral(logArgs)));
      continue;
    }

    const memoryArgs = extractCallArgs(trimmed, "memory.append");
    if (memoryArgs !== undefined) {
      if (!permissions.has("memory")) return permissionDenied("memory", start);
      memoryWrites.push(String(parseLuaLiteral(memoryArgs)));
      continue;
    }

    const toolArgs = extractCallArgs(trimmed, "tool.call");
    if (toolArgs !== undefined) {
      if (!permissions.has("tool")) return permissionDenied("tool", start);
      const [toolName, ...rest] = toolArgs.split(",");
      toolCalls.push({ tool: String(parseLuaLiteral(toolName)), input: rest.join(",").trim() || {} });
      continue;
    }

    if (trimmed.startsWith("return ")) {
      returnValue = parseLuaLiteral(trimmed.slice("return ".length));
      continue;
    }
  }

  return {
    engine: "lumiforge-lua-shim",
    status: "ok",
    returnValue,
    logs,
    memoryWrites,
    toolCalls,
    durationMs: Date.now() - start,
    note: "This is the LumiForge deterministic Lua shim. Firmware Lua VM integration is still a separate hardware task."
  };
}

export const DEFAULT_LUA_SCRIPTS: LuaScript[] = [
  {
    id: "button_chat",
    path: "/fatfs/scripts/button_chat.lua",
    description: "Preview script used by the button double-click router rule.",
    permissions: ["log", "memory"],
    timeoutMs: 1000,
    content: [
      "-- LumiForge preview Lua script",
      "log('button double click routed to Lua')",
      "memory.append('User double-clicked the primary button.')",
      "return 'lua_button_chat_ok'"
    ].join("\n")
  },
  {
    id: "daily_greeting",
    path: "/fatfs/scripts/daily_greeting.lua",
    description: "Preview daily greeting script.",
    permissions: ["log"],
    timeoutMs: 1000,
    content: ["log('daily greeting executed')", "return 'good_morning'"].join("\n")
  }
];
