import { skillCatalog } from "../../lib/skills";

export default function SkillsPage() {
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
          <div className="kicker">设备技能</div>
          <h1>先用默认技能包。</h1>
          <p className="lead">第一版不让用户在技能列表里迷路。平台会把已适配的技能随方案一起装进设备大脑。</p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">返回装机工作台</a>
            <a className="btn" href="/skills-lab">查看后台审核</a>
          </div>
        </div>
        <div className="simple-project">
          <span>内置技能</span>
          <strong>{skillCatalog.length} 个已适配技能</strong>
          <em>随安装包自动装入</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台自动安装</h2>
          <p>用户只确认“要不要这个设备大脑”，不用逐项调权限。</p>
        </div>
        <div className="auto-list">
          {skillCatalog.slice(0, 6).map((skill) => <span key={skill.id}>{skill.name}</span>)}
        </div>
        <details className="technical-details">
          <summary>查看技能细节</summary>
          <div className="tech-grid">
            {skillCatalog.map((skill) => (
              <div className="tech-card" key={skill.id}>
                <strong>{skill.name}</strong>
                <span>{skill.trustLevel} · {skill.mvpStatus} · {skill.permissions.length} permissions</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
