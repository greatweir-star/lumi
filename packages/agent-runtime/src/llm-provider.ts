export type LlmProviderKind = "openai" | "qwen" | "deepseek" | "ollama" | "custom" | "mock";

export type LlmProviderConfig = {
  id: string;
  provider: LlmProviderKind;
  model: string;
  endpoint: string;
  apiKey?: string;
  apiKeyEnv?: string;
  enabled: boolean;
  timeoutMs: number;
  maxOutputTokens: number;
};

export type LlmToolResult = {
  tool: string;
  output: unknown;
};

export type LlmCompletionRequest = {
  system?: string;
  prompt: string;
  toolResults?: LlmToolResult[];
  temperature?: number;
};

export type LlmCompletionResponse = {
  providerId: string;
  model: string;
  text: string;
  finishReason: "stop" | "length" | "tool_call" | "error" | "mock";
  usage?: {
    inputTokens?: number;
    outputTokens?: number;
  };
  raw?: unknown;
};

export type LlmHttpRequest = {
  url: string;
  init: RequestInit;
  redactedHeaders: Record<string, string>;
};

function defaultEndpoint(provider: LlmProviderKind) {
  if (provider === "openai") return "https://api.openai.com/v1/chat/completions";
  if (provider === "deepseek") return "https://api.deepseek.com/chat/completions";
  if (provider === "qwen") return "https://dashscope.aliyuncs.com/compatible-mode/v1/chat/completions";
  if (provider === "ollama") return "http://localhost:11434/v1/chat/completions";
  return "";
}

export function createDefaultLlmProviders(): LlmProviderConfig[] {
  return [
    {
      id: "mock-local",
      provider: "mock",
      model: "lumiforge-mock",
      endpoint: "",
      enabled: true,
      timeoutMs: 8000,
      maxOutputTokens: 256
    },
    {
      id: "openai-compatible",
      provider: "openai",
      model: "gpt-4.1-mini",
      endpoint: defaultEndpoint("openai"),
      apiKeyEnv: "OPENAI_API_KEY",
      enabled: false,
      timeoutMs: 15000,
      maxOutputTokens: 512
    },
    {
      id: "deepseek-compatible",
      provider: "deepseek",
      model: "deepseek-chat",
      endpoint: defaultEndpoint("deepseek"),
      apiKeyEnv: "DEEPSEEK_API_KEY",
      enabled: false,
      timeoutMs: 15000,
      maxOutputTokens: 512
    },
    {
      id: "qwen-compatible",
      provider: "qwen",
      model: "qwen-plus",
      endpoint: defaultEndpoint("qwen"),
      apiKeyEnv: "DASHSCOPE_API_KEY",
      enabled: false,
      timeoutMs: 15000,
      maxOutputTokens: 512
    }
  ];
}

export function buildOpenAiStyleRequest(
  config: LlmProviderConfig,
  request: LlmCompletionRequest,
  options: { apiKey?: string } = {}
): LlmHttpRequest {
  if (!config.endpoint) throw new Error(`LLM provider ${config.id} is missing an endpoint.`);
  const apiKey = options.apiKey ?? config.apiKey;
  const messages = [
    request.system ? { role: "system", content: request.system } : null,
    {
      role: "user",
      content: request.toolResults?.length
        ? `${request.prompt}\n\nTool results:\n${JSON.stringify(request.toolResults, null, 2)}`
        : request.prompt
    }
  ].filter(Boolean);
  const headers: Record<string, string> = {
    "content-type": "application/json"
  };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;
  return {
    url: config.endpoint,
    init: {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: config.model,
        messages,
        temperature: request.temperature ?? 0.3,
        max_tokens: config.maxOutputTokens
      })
    },
    redactedHeaders: {
      ...headers,
      ...(headers.authorization ? { authorization: "Bearer [redacted]" } : {})
    }
  };
}

export function mockLlmComplete(config: LlmProviderConfig, request: LlmCompletionRequest): LlmCompletionResponse {
  const toolSummary = request.toolResults?.length
    ? ` Tool results received: ${request.toolResults.map((item) => item.tool).join(", ")}.`
    : "";
  return {
    providerId: config.id,
    model: config.model,
    text: `[mock-llm:${config.model}] ${request.prompt.slice(0, 180)}${toolSummary}`,
    finishReason: "mock",
    usage: {
      inputTokens: Math.ceil(request.prompt.length / 4),
      outputTokens: 32
    }
  };
}

export async function completeWithLlmProvider(
  config: LlmProviderConfig,
  request: LlmCompletionRequest,
  options: {
    apiKey?: string;
    fetchImpl?: typeof fetch;
  } = {}
): Promise<LlmCompletionResponse> {
  if (!config.enabled || config.provider === "mock") return mockLlmComplete(config, request);
  const httpRequest = buildOpenAiStyleRequest(config, request, { apiKey: options.apiKey });
  const fetchImpl = options.fetchImpl ?? fetch;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  try {
    const response = await fetchImpl(httpRequest.url, {
      ...httpRequest.init,
      signal: controller.signal
    });
    const raw = (await response.json()) as {
      choices?: Array<{ message?: { content?: string }; finish_reason?: string }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number };
      error?: { message?: string };
    };
    if (!response.ok) {
      return {
        providerId: config.id,
        model: config.model,
        text: raw.error?.message ?? `${response.status} ${response.statusText}`,
        finishReason: "error",
        raw
      };
    }
    const choice = raw.choices?.[0];
    return {
      providerId: config.id,
      model: config.model,
      text: choice?.message?.content ?? "",
      finishReason: choice?.finish_reason === "length" ? "length" : "stop",
      usage: {
        inputTokens: raw.usage?.prompt_tokens,
        outputTokens: raw.usage?.completion_tokens
      },
      raw
    };
  } catch (error) {
    return {
      providerId: config.id,
      model: config.model,
      text: error instanceof Error ? error.message : String(error),
      finishReason: "error"
    };
  } finally {
    clearTimeout(timeout);
  }
}

export function describeLlmProvider(config: LlmProviderConfig) {
  return {
    id: config.id,
    provider: config.provider,
    model: config.model,
    endpoint: config.endpoint,
    apiKeyEnv: config.apiKeyEnv,
    enabled: config.enabled,
    timeoutMs: config.timeoutMs,
    maxOutputTokens: config.maxOutputTokens,
    hasInlineApiKey: Boolean(config.apiKey)
  };
}
