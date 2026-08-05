import { aiNativeReadiness, summarizeReadiness } from "../../lib/ai-native-readiness";
import { getFlashReadiness } from "../../lib/flash";
import { formatArtifactSize, getLaunchReport, type LaunchCheckStatus } from "../../lib/launch-report";
import { getRuntimeFsPreviewPackage } from "../../lib/runtime-fs-package";

const checkLabel: Record<LaunchCheckStatus, string> = {
  pass: "已通过",
  warn: "待真机",
  fail: "需处理"
};

const checkClass: Record<LaunchCheckStatus, string> = {
  pass: "state-done",
  warn: "state-waiting",
  fail: "state-blocked"
};

const friendlyCheckName: Record<string, string> = {
  required_artifacts: "系统文件",
  firmware_freshness: "固件与源码一致",
  runtimefs_offset: "安装包位置",
  runtimefs_size: "安装包大小",
  storage_partition: "设备存储区",
  esp_web_tools_manifest: "浏览器写入清单",
  p0_readiness: "核心能力清单",
  hardware_validation: "真机验证"
};

const visibleBoundaries = [
  "可以说：今天这版能做本机预览和流程演示。",
  "不能说：真机已经烧录成功或量产可用。",
  "下一步：接真实 ESP32-S3 做写入、开机和串口检查。"
];

export default function LaunchPage() {
  const flash = getFlashReadiness();
  const runtimeFsPackage = getRuntimeFsPreviewPackage();
  const readiness = summarizeReadiness();
  const launchReport = getLaunchReport();
  const p0Areas = aiNativeReadiness.areas.filter((area) => area.priority === "P0");
  const p0Gaps = p0Areas.filter((area) => area.status === "gap");
  const previewReady = launchReport
    ? launchReport.launchStatus === "preview_launch_ready"
    : flash.status === "ready_to_flash" && p0Gaps.length === 0;
  const launchChecks = launchReport?.checks ?? [
    {
      status: previewReady ? "pass" as const : "fail" as const,
      id: "flash_readiness",
      label: "写入文件准备",
      detail: `${flash.available}/${flash.required} 个必需文件已准备`
    },
    {
      status: "warn" as const,
      id: "hardware_validation",
      label: "真机验证",
      detail: "还没有连接真实 ESP32-S3 完成写入和开机检查。"
    }
  ];
  const launchBoundaries = launchReport?.boundaries ?? [
    "可以展示 4 步流程、安装包和写入准备状态。",
    "不能声明真机已经烧录成功或量产可用。"
  ];
  const launchArtifacts = launchReport?.artifacts ?? flash.artifacts.map((artifact) => ({
    name: artifact.name,
    required: artifact.required,
    offset: artifact.offset,
    path: artifact.path,
    url: artifact.url,
    available: artifact.available,
    sizeBytes: artifact.sizeBytes ?? 0,
    sha256: null
  }));
  const generatedAt = launchReport
    ? new Intl.DateTimeFormat("zh-CN", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Shanghai"
      }).format(new Date(launchReport.generatedAt))
    : "还未生成本机报告";

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/ai-native">装机工作台</a>
          <a href="/flash">写入设备</a>
          <a href="/debugger">开机检查</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">上线记录</div>
          <h1>{previewReady ? "今天这版可以做预览展示。" : "还不能对外展示。"}</h1>
          <p className="lead">
            LumiForge 可以展示本机已构建、已生成安装包、已准备写入流程。但真机写入、串口检查和 FATFS 挂载完成前，不能写成量产验证通过。
          </p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">回到 4 步流程</a>
            <a className="btn" href="/flash">继续写入设备</a>
          </div>
        </div>
        <div className="simple-project">
          <span>当前口径</span>
          <strong>{previewReady ? "预览版就绪" : "待真机验证"}</strong>
          <em>{generatedAt}</em>
        </div>
      </section>

      <section className="focus-card">
        <div className="focus-card-main">
          <span className={`state-pill ${previewReady ? "state-active" : "state-waiting"}`}>
            {previewReady ? "可预览" : "待设备"}
          </span>
          <h2>上线前，只保留一句话口径。</h2>
          <p>可以说：平台已能生成设备安装包、固件产物、合并镜像、写入清单和预览版检查报告。</p>
          <div className="focus-next">不能说：真机已经烧录成功、量产可用，或 Lua VM / 云端 LLM 已经在固件内真实跑通。</div>
        </div>

        <div className="user-checks">
          <h3>对外展示边界</h3>
          <p>可以展示 4 步流程</p>
          <p>必须标注待真机验证</p>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>上线检查</h2>
          <p>这些检查来自本机上线报告。</p>
        </div>
        <div className="auto-list">
          {launchChecks.map((check) => (
            <span key={check.id}>{friendlyCheckName[check.id] ?? check.label}: {checkLabel[check.status]}</span>
          ))}
        </div>
        <details className="technical-details">
          <summary>查看上线检查和产物</summary>
          <div className="tech-grid">
            {launchChecks.map((check) => (
              <div className="tech-card" key={check.id}>
                <strong>{check.label}</strong>
                <span>{check.detail}</span>
                <em className={`state-pill compact ${checkClass[check.status]}`}>{checkLabel[check.status]}</em>
              </div>
            ))}
            <div className="tech-card"><strong>AI Native Score</strong><span>{Math.round(readiness.averageScore)} · P0 gaps {p0Gaps.length}</span></div>
            <div className="tech-card"><strong>Runtime FS</strong><span>{runtimeFsPackage.manifest.fileCount} files · {runtimeFsPackage.manifest.checksum}</span></div>
            {launchArtifacts.map((artifact) => (
              <div className="tech-card" key={artifact.name}>
                <strong>{artifact.name}</strong>
                <span>{artifact.available ? "available" : "missing"} · {artifact.offset} · {formatArtifactSize(artifact.sizeBytes)}</span>
              </div>
            ))}
          </div>
        </details>
      </section>

      <section className="auto-work">
        <div>
          <h2>可说 / 不可说</h2>
          <p>避免 preview 版本被误解成真机量产验证。</p>
        </div>
        <div className="auto-list">
          {visibleBoundaries.map((boundary) => <span key={boundary}>{boundary}</span>)}
        </div>
        {launchReport && (
          <details className="technical-details">
            <summary>查看完整边界和真机验证下一步</summary>
            <div className="tech-grid">
              {launchBoundaries.map((boundary) => (
                <div className="tech-card" key={boundary}>
                  <strong>边界</strong>
                  <span>{boundary}</span>
                </div>
              ))}
              {launchReport.nextActions.map((action) => (
                <div className="tech-card" key={action}>
                  <strong>下一步</strong>
                  <span>{action}</span>
                </div>
              ))}
            </div>
          </details>
        )}
      </section>
    </main>
  );
}
