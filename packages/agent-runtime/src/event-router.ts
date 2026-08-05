export type RuntimeEventKind =
  | "button"
  | "timer"
  | "sensor"
  | "vision"
  | "voice"
  | "im"
  | "system"
  | "text"
  | "tool_result";

export type RuntimeEventEnvelope = {
  id: string;
  type: RuntimeEventKind;
  source: string;
  name: string;
  payload: Record<string, unknown>;
  timestamp: string;
};

export type EventRouterAction =
  | {
      type: "agent.chat.start";
      prompt?: string;
      channel?: string;
    }
  | {
      type: "skill.run";
      skillId: string;
      input?: Record<string, unknown>;
    }
  | {
      type: "mcp.client.call";
      serverId: string;
      tool: string;
      input?: Record<string, unknown>;
    }
  | {
      type: "lua.run_script";
      scriptId: string;
      input?: Record<string, unknown>;
    }
  | {
      type: "memory.append";
      text?: string;
      tags?: string[];
    }
  | {
      type: "noop";
      reason?: string;
    };

export type EventRouterCondition = {
  type?: RuntimeEventKind | RuntimeEventKind[];
  source?: string | string[];
  name?: string | string[];
  payloadEquals?: Record<string, string | number | boolean | null>;
  payloadContains?: Record<string, string>;
};

export type EventRouterRule = {
  id: string;
  description: string;
  enabled: boolean;
  priority: number;
  when: EventRouterCondition;
  action: EventRouterAction;
};

export type EventRouterMatch = {
  rule: EventRouterRule;
  event: RuntimeEventEnvelope;
  matchedAt: string;
};

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

function matchesOne<T extends string>(candidate: T, allowed: T | T[] | undefined) {
  const values = asArray(allowed);
  return values.length === 0 || values.includes(candidate);
}

function payloadValue(payload: Record<string, unknown>, key: string) {
  return key.split(".").reduce<unknown>((current, segment) => {
    if (current && typeof current === "object" && segment in current) {
      return (current as Record<string, unknown>)[segment];
    }
    return undefined;
  }, payload);
}

export function createRuntimeEvent(input: {
  type: RuntimeEventKind;
  source: string;
  name?: string;
  payload?: Record<string, unknown>;
  timestamp?: string;
  id?: string;
}): RuntimeEventEnvelope {
  const timestamp = input.timestamp ?? new Date().toISOString();
  const name = input.name ?? `${input.source}.${input.type}`;
  return {
    id: input.id ?? `${input.source}.${name}.${timestamp}`,
    type: input.type,
    source: input.source,
    name,
    payload: input.payload ?? {},
    timestamp
  };
}

export function matchEventRouterRule(rule: EventRouterRule, event: RuntimeEventEnvelope) {
  if (!rule.enabled) return false;
  if (!matchesOne(event.type, rule.when.type)) return false;
  if (!matchesOne(event.source, rule.when.source)) return false;
  if (!matchesOne(event.name, rule.when.name)) return false;

  for (const [key, expected] of Object.entries(rule.when.payloadEquals ?? {})) {
    if (payloadValue(event.payload, key) !== expected) return false;
  }

  for (const [key, expected] of Object.entries(rule.when.payloadContains ?? {})) {
    const value = payloadValue(event.payload, key);
    if (typeof value !== "string" || !value.includes(expected)) return false;
  }

  return true;
}

export function routeRuntimeEvent(
  rules: EventRouterRule[],
  event: RuntimeEventEnvelope,
  options: { matchedAt?: string } = {}
): EventRouterMatch[] {
  const matchedAt = options.matchedAt ?? new Date().toISOString();
  return rules
    .filter((rule) => matchEventRouterRule(rule, event))
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
    .map((rule) => ({ rule, event, matchedAt }));
}

export const DEFAULT_EVENT_ROUTER_RULES: EventRouterRule[] = [
  {
    id: "button.single_click.chat",
    description: "Start local chat when the primary button is clicked once.",
    enabled: true,
    priority: 100,
    when: { type: "button", source: "button.primary", name: "single_click" },
    action: {
      type: "agent.chat.start",
      prompt: "The user clicked the primary button. Start a short friendly conversation.",
      channel: "local"
    }
  },
  {
    id: "timer.morning_greeting.skill",
    description: "Run the daily greeting skill from the scheduler.",
    enabled: true,
    priority: 80,
    when: { type: "timer", source: "scheduler", name: "morning_greeting" },
    action: {
      type: "skill.run",
      skillId: "daily_greeting",
      input: { tone: "warm" }
    }
  },
  {
    id: "system.boot.memory",
    description: "Record boot information in local memory.",
    enabled: true,
    priority: 60,
    when: { type: "system", source: "runtime", name: "boot" },
    action: {
      type: "memory.append",
      text: "Runtime boot event observed.",
      tags: ["system", "boot"]
    }
  },
  {
    id: "button.double_click.lua",
    description: "Run a deterministic Lua script on a double click.",
    enabled: true,
    priority: 70,
    when: { type: "button", source: "button.primary", name: "double_click" },
    action: {
      type: "lua.run_script",
      scriptId: "button_chat",
      input: { event: "double_click" }
    }
  }
];
