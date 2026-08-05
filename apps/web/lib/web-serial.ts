import type { DeviceJsonRpcRequest, DeviceJsonRpcResponse } from "@lumiforge/agent-runtime";

export type SerialLogHandler = (line: string) => void;
export type SerialStatusHandler = (status: "idle" | "unsupported" | "requesting" | "connected" | "reading" | "closed" | "error") => void;
export type SerialJsonRpcHandler = (message: DeviceJsonRpcRequest | DeviceJsonRpcResponse) => void;

type WebSerialPort = {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open(options: { baudRate: number }): Promise<void>;
  close(): Promise<void>;
};

type SerialNavigator = Navigator & {
  serial?: {
    requestPort(): Promise<WebSerialPort>;
    getPorts(): Promise<WebSerialPort[]>;
  };
};

export class WebSerialConnection {
  private port: WebSerialPort | null = null;
  private reader: ReadableStreamDefaultReader<Uint8Array> | null = null;
  private keepReading = false;
  private readonly pending = new Map<
    string,
    {
      resolve: (value: unknown) => void;
      reject: (error: Error) => void;
      timeout: ReturnType<typeof setTimeout>;
    }
  >();

  constructor(
    private readonly onLog: SerialLogHandler,
    private readonly onStatus: SerialStatusHandler,
    private readonly onJsonRpc?: SerialJsonRpcHandler
  ) {}

  isSupported() {
    return typeof navigator !== "undefined" && Boolean((navigator as SerialNavigator).serial);
  }

  async connect(baudRate = 115200) {
    const serial = (navigator as SerialNavigator).serial;
    if (!serial) {
      this.onStatus("unsupported");
      throw new Error("Web Serial is not supported in this browser. Use Chrome or Edge on desktop.");
    }

    this.onStatus("requesting");
    this.port = await serial.requestPort();
    await this.port.open({ baudRate });
    this.keepReading = true;
    this.onStatus("connected");
    void this.readLoop();
  }

  async disconnect() {
    this.keepReading = false;
    try {
      await this.reader?.cancel();
      this.reader?.releaseLock();
    } finally {
      this.reader = null;
    }

    if (this.port) {
      await this.port.close();
      this.port = null;
    }
    this.onStatus("closed");
  }

  async write(text: string) {
    if (!this.port?.writable) throw new Error("Serial port is not writable.");
    const writer = this.port.writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(text));
    } finally {
      writer.releaseLock();
    }
  }

  async request<T = unknown>(method: string, params?: unknown, timeoutMs = 5000): Promise<T> {
    const id = `web_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const message: DeviceJsonRpcRequest = {
      jsonrpc: "2.0",
      id,
      method,
      params
    };
    const pending = new Promise<T>((resolve, reject) => {
      const timeout = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`Serial JSON-RPC timeout: ${method}`));
      }, timeoutMs);
      this.pending.set(id, {
        resolve: (value) => resolve(value as T),
        reject,
        timeout
      });
    });
    await this.write(`${JSON.stringify(message)}\n`);
    this.onLog(`[rpc:write] ${method}`);
    return pending;
  }

  private handleJsonRpcLine(line: string) {
    let parsed: DeviceJsonRpcRequest | DeviceJsonRpcResponse | null = null;
    try {
      parsed = JSON.parse(line) as DeviceJsonRpcRequest | DeviceJsonRpcResponse;
    } catch {
      return false;
    }
    if (!parsed || parsed.jsonrpc !== "2.0") return false;
    this.onJsonRpc?.(parsed);

    if ("id" in parsed && parsed.id !== undefined) {
      const pending = this.pending.get(String(parsed.id));
      if (pending && "result" in parsed) {
        clearTimeout(pending.timeout);
        this.pending.delete(String(parsed.id));
        pending.resolve(parsed.result);
      } else if (pending && "error" in parsed) {
        clearTimeout(pending.timeout);
        this.pending.delete(String(parsed.id));
        pending.reject(new Error(parsed.error.message));
      }
    }
    return true;
  }

  private async readLoop() {
    if (!this.port?.readable) return;
    this.onStatus("reading");
    const decoder = new TextDecoder();
    let buffer = "";

    while (this.keepReading && this.port.readable) {
      this.reader = this.port.readable.getReader();
      try {
        while (this.keepReading) {
          const { value, done } = await this.reader.read();
          if (done) break;
          if (!value) continue;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            if (!line.trim()) continue;
            if (!this.handleJsonRpcLine(line)) this.onLog(line);
          }
        }
      } catch (error) {
        this.onStatus("error");
        this.onLog(`[serial:error] ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        this.reader.releaseLock();
        this.reader = null;
      }
    }
  }
}
