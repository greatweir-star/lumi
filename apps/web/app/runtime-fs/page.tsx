import { getRuntimeFsPreviewPackage } from "../../lib/runtime-fs-package";

export default function RuntimeFsPage() {
  const runtimeFsPackage = getRuntimeFsPreviewPackage();
  const filesByKind = runtimeFsPackage.files.reduce<Record<string, number>>((acc, file) => {
    acc[file.kind] = (acc[file.kind] ?? 0) + 1;
    return acc;
  }, {});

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
          <div className="kicker">后台任务</div>
          <h1>安装包已经准备好。</h1>
          <p className="lead">
            平台已经把设备大脑、技能、记忆和规则打包好。普通用户不用处理文件路径和校验值，下一步直接写入设备。
          </p>
          <div className="actions">
            <a className="btn primary" href="/flash">去写入设备</a>
            <a className="btn" href="/ai-native">返回 4 步流程</a>
          </div>
        </div>
        <div className="simple-project">
          <span>安装包状态</span>
          <strong>{runtimeFsPackage.manifest.fileCount} 个运行文件</strong>
          <em>{Math.ceil(runtimeFsPackage.manifest.totalSizeBytes / 1024)}KB · 已生成</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台自动完成</h2>
          <p>这些工作已经由平台处理，用户不需要手动操作。</p>
        </div>
        <div className="auto-list">
          <span>整理设备配置</span>
          <span>打包技能和记忆</span>
          <span>生成校验信息</span>
          <span>对齐设备分区</span>
        </div>
        <details className="technical-details">
          <summary>查看安装包技术细节</summary>
          <div className="tech-grid">
            <div className="tech-card">
              <strong>{runtimeFsPackage.manifest.id}</strong>
              <span>{runtimeFsPackage.manifest.format} · {runtimeFsPackage.manifest.version}</span>
            </div>
            <div className="tech-card">
              <strong>Checksum</strong>
              <span>{runtimeFsPackage.manifest.checksum}</span>
            </div>
            <div className="tech-card">
              <strong>Root</strong>
              <span>{runtimeFsPackage.manifest.root}</span>
            </div>
            {Object.entries(filesByKind).map(([kind, count]) => (
              <div className="tech-card" key={kind}>
                <strong>{kind}</strong>
                <span>{count} files</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
