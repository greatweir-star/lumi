import { mockRuntimeState, runtimeBlueprint } from "../../lib/runtime";
import { DeviceDebuggerClient } from "./DeviceDebuggerClient";

export default function DebuggerPage() {
  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/ai-native">装机工作台</a>
          <a href="/flash">写入设备</a>
          <a href="/launch">上线记录</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">开机检查</div>
          <h1>写入后，确认设备能正常跑。</h1>
          <p className="lead">
            普通用户只需要看设备是否在线、能否返回状态、能否保存结果。详细串口、文件和规则调试放在高级检查里。
          </p>
          <div className="actions">
            <a className="btn primary" href="/flash">先去写入设备</a>
            <a className="btn" href="/ai-native">返回 4 步流程</a>
          </div>
        </div>
        <div className="simple-project">
          <span>当前连接</span>
          <strong>{mockRuntimeState.device.status}</strong>
          <em>{mockRuntimeState.device.protocol} · preview</em>
        </div>
      </section>

      <section className="focus-card">
        <div className="focus-card-main">
          <span className="state-pill state-waiting">待真机</span>
          <h2>等设备写入完成后再检查。</h2>
          <p>现在看到的是 preview runtime。真实设备接入后，这里会检查启动状态、日志、文件、记忆和事件规则。</p>
          <div className="focus-next">不要把 preview 结果写成真机验证通过。</div>
        </div>

        <div className="user-checks">
          <h3>你只需要确认</h3>
          <p>设备已经重新启动</p>
          <p>浏览器能连接串口</p>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>高级检查</h2>
          <p>需要排查时再打开，默认不打扰装机流程。</p>
        </div>
        <div className="auto-list">
          <span>设备状态</span>
          <span>串口日志</span>
          <span>文件系统</span>
          <span>记忆写入</span>
          <span>事件规则</span>
        </div>
        <details className="technical-details">
          <summary>打开高级检查工具</summary>
          <div className="tech-full">
            <DeviceDebuggerClient initialState={mockRuntimeState} />
          </div>
          <div className="tech-grid">
            <div className="tech-card"><strong>Runtime</strong><span>{runtimeBlueprint.id}</span></div>
            <div className="tech-card"><strong>Capabilities</strong><span>{runtimeBlueprint.capabilities.length}</span></div>
            <div className="tech-card"><strong>Modules</strong><span>{runtimeBlueprint.modules.length}</span></div>
          </div>
        </details>
      </section>
    </main>
  );
}
