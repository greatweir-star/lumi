"use client";

import { createElement, useEffect, useMemo, useState } from "react";

type WriterStage = "checking" | "blocked" | "ready" | "connecting" | "error";

type ReadinessResponse = {
  status: "missing_binaries" | "ready_to_flash";
  blockers: string[];
  missingArtifacts: Array<{ name: string }>;
  realFlashAllowed: boolean;
};

const firmwareId = "lumiforge-runtime-esp32s3-preview";
const espWebToolsScriptId = "esp-web-tools-install-button";
const espWebToolsScriptUrl = "https://unpkg.com/esp-web-tools@10/dist/web/install-button.js?module";

function getApiBase() {
  return process.env.NEXT_PUBLIC_LUMIFORGE_API_BASE ?? "http://127.0.0.1:8787";
}

function stateLabel(stage: WriterStage) {
  if (stage === "checking") return "正在检查";
  if (stage === "ready") return "可以写入";
  if (stage === "connecting") return "正在连接";
  if (stage === "error") return "出错了";
  return "暂不能写入";
}

export function BrowserFlashWriter() {
  const [stage, setStage] = useState<WriterStage>("checking");
  const [readiness, setReadiness] = useState<ReadinessResponse | null>(null);
  const [message, setMessage] = useState("平台正在确认写入前需要的文件。");
  const [webSerialSupported, setWebSerialSupported] = useState(false);
  const [secureContext, setSecureContext] = useState(false);

  const baseUrl = useMemo(() => getApiBase(), []);
  const manifestUrl = `${baseUrl}/flash/esp-web-tools/${firmwareId}`;

  useEffect(() => {
    setWebSerialSupported("serial" in navigator);
    setSecureContext(window.isSecureContext);

    let cancelled = false;
    fetch(`${baseUrl}/flash/readiness/${firmwareId}`)
      .then((response) => response.json())
      .then((payload: ReadinessResponse) => {
        if (cancelled) return;
        setReadiness(payload);
        if (payload.status !== "ready_to_flash" || !payload.realFlashAllowed) {
          setStage("blocked");
          setMessage("后台文件还没完全准备好，所以真实写入按钮保持关闭。");
          return;
        }
        setStage("ready");
        setMessage("文件已经准备好。连接 ESP32-S3 后，就可以开始写入。");
      })
      .catch((error: Error) => {
        if (cancelled) return;
        setStage("error");
        setMessage(error.message);
      });

    return () => {
      cancelled = true;
    };
  }, [baseUrl]);

  useEffect(() => {
    if (stage !== "ready" || document.getElementById(espWebToolsScriptId)) return;
    const script = document.createElement("script");
    script.id = espWebToolsScriptId;
    script.type = "module";
    script.src = espWebToolsScriptUrl;
    script.addEventListener("error", () => {
      setStage("error");
      setMessage("写入工具加载失败，请稍后重试。");
    });
    document.head.appendChild(script);
  }, [stage]);

  const canOpenWriter = stage === "ready" && readiness?.realFlashAllowed && webSerialSupported && secureContext;

  return (
    <section className="focus-card" aria-label="写入设备">
      <div className="focus-card-main">
        <span className={`state-pill ${canOpenWriter ? "state-active" : "state-blocked"}`}>{stateLabel(stage)}</span>
        <h2>连接设备，然后一键写入。</h2>
        <p>写入前的文件检查、清单准备和安全拦截都由后台完成。文件没准备好时，按钮不会开放。</p>
        <div className="focus-next">{message}</div>
        <div className="focus-actions">
          {canOpenWriter ? (
            <div className="install-button-wrap" onClickCapture={() => setStage("connecting")}>
              {createElement("esp-web-install-button", { manifest: manifestUrl })}
            </div>
          ) : (
            <button className="btn primary" disabled>暂不能写入</button>
          )}
          <span>{webSerialSupported ? "浏览器支持串口" : "当前浏览器不支持串口"}</span>
        </div>
      </div>

      <div className="user-checks">
        <h3>你只需要确认</h3>
        <p>USB 已连接开发板</p>
        <p>浏览器弹窗里选择正确设备</p>
      </div>

      <details className="technical-details">
        <summary>查看后台写入细节</summary>
        <div className="tech-grid">
          <div className="tech-card"><strong>readiness</strong><span>{readiness?.status ?? "checking"}</span></div>
          <div className="tech-card"><strong>Web Serial</strong><span>{webSerialSupported ? "supported" : "unsupported"}</span></div>
          <div className="tech-card"><strong>secure context</strong><span>{secureContext ? "ok" : "required"}</span></div>
          {readiness?.blockers?.map((blocker) => (
            <div className="tech-card" key={blocker}>
              <strong>需要处理</strong>
              <span>{blocker}</span>
            </div>
          ))}
        </div>
      </details>
    </section>
  );
}
