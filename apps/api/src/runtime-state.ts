import {
  DEVICE_DEBUGGER_PROTOCOL,
  DeviceJsonRpcRequest,
  createPreviewDeviceRuntimeState,
  handleDeviceJsonRpcRequest,
  snapshotDeviceRuntimeState
} from "@lumiforge/agent-runtime";

export const previewRuntimeModel = createPreviewDeviceRuntimeState();

export function getRuntimeStateSnapshot() {
  return snapshotDeviceRuntimeState(previewRuntimeModel);
}

export async function handleRuntimeJsonRpc(body: unknown) {
  return handleDeviceJsonRpcRequest(previewRuntimeModel, body as DeviceJsonRpcRequest);
}

export const runtimeDebuggerProtocol = DEVICE_DEBUGGER_PROTOCOL;

// Backward-compatible name for older routes that still render preview data.
export const mockRuntimeState = getRuntimeStateSnapshot();
