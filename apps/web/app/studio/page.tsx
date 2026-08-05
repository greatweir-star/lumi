import { AgentStudioWizard } from "../../components/agent-studio-wizard";
import { agentTemplates, devices } from "../../lib/mock";

export default function StudioPage() {
  const defaultTemplate = agentTemplates[0];
  const defaultDevice = devices[0];

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/ai-native">装机工作台</a>
          <a href="/runtime">设备大脑</a>
          <a href="/debugger">开机检查</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">方案确认</div>
          <h1>先不用自己搭设备大脑。</h1>
          <p className="lead">V1 默认给出一套已适配方案。用户只需要确认这套方案能不能用于当前设备，复杂配置放到高级入口。</p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">回到 4 步流程</a>
            <a className="btn" href="/runtime-fs">查看安装包</a>
          </div>
        </div>
        <div className="simple-project">
          <span>当前默认</span>
          <strong>{defaultTemplate.name}</strong>
          <em>{defaultDevice.name}</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台自动配置</h2>
          <p>硬件、智能体、技能和运行时会一起进入 4 步流程。</p>
        </div>
        <div className="auto-list">
          <span>选择硬件</span>
          <span>匹配智能体</span>
          <span>装入技能</span>
          <span>生成安装包</span>
        </div>
        <details className="technical-details">
          <summary>打开高级方案配置</summary>
          <div className="tech-full">
            <AgentStudioWizard devices={devices} templates={agentTemplates} />
          </div>
        </details>
      </section>
    </main>
  );
}
