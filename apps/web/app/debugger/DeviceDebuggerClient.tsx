"use client";

import { useMemo, useState } from "react";
import type { DeviceJsonRpcRequest, DeviceJsonRpcResponse, DeviceRuntimeState } from "@lumiforge/agent-runtime";
import { LUMIFORGE_API_URL } from "../../lib/api";
import { WebSerialConnection } from "../../lib/web-serial";

type Props = {
  initialState: DeviceRuntimeState;
};

type RpcLog = {
  id: string;
  direction: "api" | "serial" | "device";
  message: string;
};

function jsonPreview(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function formatUptime(ms?: number) {
  if (!ms) return "unknown";
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ${seconds % 60}s`;
}

export function DeviceDebuggerClient({ initialState }: Props) {
  const [runtimeState, setRuntimeState] = useState(initialState);
  const [serialStatus, setSerialStatus] = useState("idle");
  const [rpcLogs, setRpcLogs] = useState<RpcLog[]>([
    {
      id: "boot",
      direction: "api",
      message: "Preview runtime state loaded. Serial JSON-RPC is available when a real device is connected."
    }
  ]);
  const [lastResult, setLastResult] = useState<unknown>(initialState);

  const connection = useMemo(
    () =>
      new WebSerialConnection(
        (line) =>
          setRpcLogs((current) => [
            ...current.slice(-60),
            { id: crypto.randomUUID(), direction: "device", message: line }
          ]),
        setSerialStatus,
        (message: DeviceJsonRpcRequest | DeviceJsonRpcResponse) =>
          setRpcLogs((current) => [
            ...current.slice(-60),
            { id: crypto.randomUUID(), direction: "device", message: JSON.stringify(message) }
          ])
      ),
    []
  );

  async function callApi(method: string, params?: unknown) {
    const request = {
      jsonrpc: "2.0",
      id: `web_api_${Date.now()}`,
      method,
      params
    };
    const response = await fetch(`${LUMIFORGE_API_URL}/runtime/json-rpc`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request)
    });
    const payload = (await response.json()) as DeviceJsonRpcResponse;
    setLastResult(payload);
    setRpcLogs((current) => [
      ...current.slice(-60),
      { id: crypto.randomUUID(), direction: "api", message: `${method}: ${JSON.stringify(payload)}` }
    ]);
    if ("result" in payload && method === "runtime.get_state") {
      setRuntimeState(payload.result as DeviceRuntimeState);
    } else {
      await refreshState();
    }
  }

  async function refreshState() {
    const response = await fetch(`${LUMIFORGE_API_URL}/runtime/state`, { cache: "no-store" });
    const state = (await response.json()) as DeviceRuntimeState;
    setRuntimeState(state);
  }

  async function connectSerial() {
    try {
      await connection.connect(115200);
    } catch (error) {
      setRpcLogs((current) => [
        ...current.slice(-60),
        {
          id: crypto.randomUUID(),
          direction: "serial",
          message: error instanceof Error ? error.message : String(error)
        }
      ]);
    }
  }

  async function serialGetState() {
    await callSerial("runtime.get_state", undefined, true);
  }

  async function callSerial(method: string, params?: unknown, updateState = false) {
    try {
      const result = await connection.request<unknown>(method, params);
      setLastResult(result);
      if (updateState) setRuntimeState(result as DeviceRuntimeState);
      setRpcLogs((current) => [
        ...current.slice(-60),
        { id: crypto.randomUUID(), direction: "serial", message: `${method}: ${JSON.stringify(result)}` }
      ]);
    } catch (error) {
      setRpcLogs((current) => [
        ...current.slice(-60),
        {
          id: crypto.randomUUID(),
          direction: "serial",
          message: error instanceof Error ? error.message : String(error)
        }
      ]);
    }
  }

  return (
    <>
      <section>
        <div className="section-title">
          <div>
            <h2>Device Runtime State</h2>
            <p>API preview 已接入 LumiForge JSON-RPC；真机串口使用同一组 method。</p>
          </div>
          <div className="tags">
            <span className="tag">{runtimeState.device.protocol}</span>
            <span className="tag">source: {runtimeState.device.source}</span>
            <span className="tag">serial: {serialStatus}</span>
          </div>
        </div>
        <div className="debugger-grid">
          <article className="panel writer-panel">
            <div className="step">
              <div className="step-num">{runtimeState.device.status}</div>
              <div>
                <h3>{runtimeState.device.name}</h3>
                <p>{runtimeState.device.firmware}</p>
              </div>
            </div>
            <div className="tags">
              <span className="tag">heap {runtimeState.device.heapFreeBytes ?? 0} bytes</span>
              <span className="tag">uptime {formatUptime(runtimeState.device.uptimeMs)}</span>
              <span className="tag">{runtimeState.capabilities.length} capabilities</span>
            </div>
          </article>
          <article className="panel writer-panel">
            <h3>Protocol Actions</h3>
            <div className="actions" style={{ marginTop: 0 }}>
              <button className="btn primary" onClick={() => callApi("runtime.get_state")}>拉取状态</button>
              <button
                className="btn"
                onClick={() =>
                  callApi("event.inject", {
                    type: "button",
                    source: "button.primary",
                    name: "single_click",
                    payload: { pressed: true }
                  })
                }
              >
                注入按钮事件
              </button>
              <button className="btn" onClick={() => callApi("lua.run_script", { scriptId: "button_chat" })}>
                运行 Lua
              </button>
              <button className="btn" onClick={() => callApi("memory.search", { tags: ["button", "lua", "system"], includePrivate: false })}>
                搜索记忆
              </button>
            </div>
            <div className="actions" style={{ marginTop: 8 }}>
              <button className="btn" onClick={connectSerial}>连接串口</button>
              <button className="btn" onClick={serialGetState}>串口拉状态</button>
              <button className="btn" onClick={() => callSerial("ping")}>串口 Ping</button>
              <button
                className="btn"
                onClick={() =>
                  callSerial("event.inject", {
                    type: "button",
                    source: "button.primary",
                    name: "single_click",
                    text: "debugger button press"
                  })
                }
              >
                串口注入
              </button>
              <button className="btn" onClick={() => callSerial("lua.run_script", { scriptId: "button_chat" })}>
                串口 Lua
              </button>
              <button className="btn" onClick={() => connection.disconnect()}>断开</button>
            </div>
          </article>
        </div>
      </section>

      <section>
        <div className="section-title">
          <div>
            <h2>Event Router DSL</h2>
            <p>规则包含 source/type/name/payload 条件、priority 和 action，API 与 Runtime FS 共用。</p>
          </div>
        </div>
        <div className="grid">
          {runtimeState.eventRouter.map((rule) => (
            <article className="card" key={rule.id}>
              <h3>{rule.id}</h3>
              <p>{rule.description}</p>
              <div className="tags">
                <span className="tag">{rule.enabled ? "enabled" : "disabled"}</span>
                <span className="tag">priority {rule.priority}</span>
                <span className="tag">{rule.action.type}</span>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section>
        <div className="section-title">
          <div>
            <h2>Memory / Lua / Files</h2>
            <p>结构化 memory_records、Lua script registry 和 Runtime FS 文件视图均来自 runtime state。</p>
          </div>
        </div>
        <div className="debugger-grid">
          <article className="panel writer-panel">
            <h3>Memory Digest</h3>
            <pre className="console-output">{runtimeState.memory.digest}</pre>
          </article>
          <article className="panel writer-panel">
            <h3>Lua Scripts</h3>
            <pre className="console-output">{runtimeState.luaScripts.map((script) => `${script.id} ${script.path}`).join("\n")}</pre>
          </article>
          <article className="panel writer-panel">
            <h3>Runtime Files</h3>
            <pre className="console-output">{runtimeState.files.map((file) => `${file.path} ${file.sizeBytes}b`).join("\n")}</pre>
          </article>
          <article className="panel writer-panel">
            <h3>Last Result</h3>
            <pre className="console-output">{jsonPreview(lastResult)}</pre>
          </article>
        </div>
      </section>

      <section>
        <div className="section-title">
          <div>
            <h2>Protocol Logs</h2>
            <p>API preview 和串口设备都会写入同一个调试日志面板。</p>
          </div>
        </div>
        <pre className="console-output">
          {rpcLogs.map((entry, index) => `${String(index + 1).padStart(3, "0")} [${entry.direction}] ${entry.message}`).join("\n")}
        </pre>
      </section>
    </>
  );
}
