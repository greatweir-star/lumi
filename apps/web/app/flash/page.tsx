import { espWebToolsManifest, firmwareManifest, getFlashReadiness } from "../../lib/flash";
import { BrowserFlashWriter } from "./BrowserFlashWriter";

export default function FlashPage() {
  const readiness = getFlashReadiness();
  const parts = espWebToolsManifest.builds[0]?.parts ?? [];

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/ai-native">装机工作台</a>
          <a href="/runtime-fs">安装包</a>
          <a href="/debugger">开机检查</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">一键写入</div>
          <h1>把系统和设备大脑写进去。</h1>
          <p className="lead">
            用户只需要连接设备并点击写入。后台会检查文件是否齐全，没准备好时不会开放真实写入。
          </p>
          <div className="actions">
            <a className="btn" href="/ai-native">返回 4 步流程</a>
            <a className="btn" href="/debugger">写完后去检查</a>
          </div>
        </div>
        <div className="simple-project">
          <span>写入准备</span>
          <strong>{readiness.available}/{readiness.required} 个文件已准备</strong>
          <em>{readiness.status === "ready_to_flash" ? "可以尝试写入" : "后台还在准备"}</em>
        </div>
      </section>

      <BrowserFlashWriter />

      <section className="auto-work">
        <div>
          <h2>后台自动处理</h2>
          <p>这些信息保留给排查使用，不放在主流程里打扰用户。</p>
        </div>
        <div className="auto-list">
          <span>识别芯片</span>
          <span>擦除旧内容</span>
          <span>写入系统</span>
          <span>校验结果</span>
        </div>
        <details className="technical-details">
          <summary>查看写入技术细节</summary>
          <div className="tech-grid">
            <div className="tech-card">
              <strong>目标芯片</strong>
              <span>{firmwareManifest.targetChip} · {firmwareManifest.flashSizeMB}MB</span>
            </div>
            {readiness.artifacts.map((artifact) => (
              <div className="tech-card" key={artifact.name}>
                <strong>{artifact.name}</strong>
                <span>{artifact.available ? "available" : "missing"} · offset {artifact.offset}</span>
              </div>
            ))}
            {parts.map((part) => (
              <div className="tech-card" key={`${part.path}-${part.offset}`}>
                <strong>{part.path}</strong>
                <span>offset {part.offset}</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
