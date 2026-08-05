import { skillsLabImportSnapshot, skillsLabReviewQueue, skillsLabUpstreams } from "../../lib/skills-lab-imports";
import { computeSkillsLabStats, skillsLabPackages } from "../../lib/skills-lab";

export default function SkillsLabPage() {
  const stats = computeSkillsLabStats();

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/ai-native">装机工作台</a>
          <a href="/skills">设备技能</a>
          <a href="/debugger">开机检查</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">技能审核</div>
          <h1>第三方技能先由平台把关。</h1>
          <p className="lead">
            普通用户不需要面对许可证、权限和兼容性判断。平台先做审核，可靠的技能才会进入设备方案。
          </p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">返回装机工作台</a>
            <a className="btn" href="/skills">查看已适配技能</a>
          </div>
        </div>
        <div className="simple-project">
          <span>审核队列</span>
          <strong>{skillsLabReviewQueue.summary.pending} 个待审核</strong>
          <em>{stats.packages} 个社区包 · {skillsLabImportSnapshot.items.length} 个导入元数据</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>后台安全门</h2>
          <p>社区技能不会直接进入设备，先经过来源、权限、风险和兼容性检查。</p>
        </div>
        <div className="auto-list">
          <span>导入元数据</span>
          <span>检查权限</span>
          <span>沙箱验证</span>
          <span>写入兼容矩阵</span>
        </div>
        <details className="technical-details">
          <summary>查看审核细节</summary>
          <div className="tech-grid">
            {skillsLabUpstreams.map((upstream) => (
              <div className="tech-card" key={upstream.id}>
                <strong>{upstream.name}</strong>
                <span>{upstream.type} · {upstream.syncMode} · {upstream.licensePolicy}</span>
              </div>
            ))}
            {skillsLabPackages.map((item) => (
              <div className="tech-card" key={item.id}>
                <strong>{item.name}</strong>
                <span>{item.quality.status} · risk {item.security.riskLevel}</span>
              </div>
            ))}
            {skillsLabReviewQueue.reviews.map((review) => (
              <div className="tech-card" key={review.id}>
                <strong>{review.title}</strong>
                <span>{review.decision} · {review.findings.length} findings</span>
              </div>
            ))}
          </div>
        </details>
      </section>
    </main>
  );
}
