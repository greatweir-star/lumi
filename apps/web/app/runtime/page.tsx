import { getRuntimeModuleLabel, runtimeBlueprint } from "../../lib/runtime";

export default function RuntimePage() {
  const fsEntries = Object.entries(runtimeBlueprint.fileSystem);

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
          <div className="kicker">设备大脑</div>
          <h1>默认大脑已经配好。</h1>
          <p className="lead">
            V1 先给用户一个可直接使用的默认方案。模块、文件系统、记忆和工具权限都由平台放到后台管理。
          </p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">返回装机工作台</a>
            <a className="btn" href="/runtime-fs">查看安装包</a>
          </div>
        </div>
        <div className="simple-project">
          <span>当前方案</span>
          <strong>{runtimeBlueprint.id}</strong>
          <em>{runtimeBlueprint.modules.length} 个模块 · {runtimeBlueprint.capabilities.length} 项能力</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台自动装入</h2>
          <p>这些内容会进入安装包，不要求用户逐项配置。</p>
        </div>
        <div className="auto-list">
          {runtimeBlueprint.modules.slice(0, 6).map((moduleId) => <span key={moduleId}>{getRuntimeModuleLabel(moduleId)}</span>)}
        </div>
        <details className="technical-details">
          <summary>查看设备大脑细节</summary>
          <div className="tech-grid">
            {runtimeBlueprint.capabilities.map((capability) => (
              <div className="tech-card" key={capability.id}>
                <strong>{capability.name}</strong>
                <span>{capability.category} · {capability.tools.length} tools</span>
              </div>
            ))}
            {fsEntries.map(([key, value]) => (
              <div className="tech-card" key={key}>
                <strong>{key}</strong>
                <span>{value}</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
