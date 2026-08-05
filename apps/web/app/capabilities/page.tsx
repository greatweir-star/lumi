import { capabilityCatalog } from "../../lib/capability-catalog";

export default function CapabilitiesPage() {
  const groups = Array.from(new Set(capabilityCatalog.map((item) => item.group)));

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
          <div className="kicker">后台能力库</div>
          <h1>能力已经预先配好。</h1>
          <p className="lead">
            普通用户不需要理解 Capability。平台会根据设备方案自动打开文件、网络、Lua、技能和调试能力。
          </p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">返回装机工作台</a>
            <a className="btn" href="/runtime">查看设备大脑</a>
          </div>
        </div>
        <div className="simple-project">
          <span>后台能力</span>
          <strong>{capabilityCatalog.length} 项能力</strong>
          <em>{groups.length} 个能力分组</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台自动选择</h2>
          <p>能力库负责支撑 4 步装机流程，不作为用户的默认配置页。</p>
        </div>
        <div className="auto-list">
          {groups.map((group) => <span key={group}>{group}</span>)}
        </div>
        <details className="technical-details">
          <summary>查看能力库细节</summary>
          <div className="tech-grid">
            {capabilityCatalog.map((item) => (
              <div className="tech-card" key={item.id}>
                <strong>{item.name}</strong>
                <span>{item.group} · {item.mvpStatus}</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
