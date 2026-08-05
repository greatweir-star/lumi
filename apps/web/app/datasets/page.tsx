import { clawPackages, computeClawStats } from "../../lib/claws";
import { compatibilityMatrix, hardwareSmokePlan, skillTests } from "../../lib/dataset-assets";

export default function DatasetsPage() {
  const stats = computeClawStats();
  const smokeCount = hardwareSmokePlan.browserFlashSteps.length + hardwareSmokePlan.serialJsonRpc.length;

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
          <div className="kicker">后台资产</div>
          <h1>适配数据放在后台。</h1>
          <p className="lead">
            用户不需要理解 Claw、兼容矩阵和冒烟计划。平台会用这些数据判断方案是否可靠，并把结果带回 4 步装机流程。
          </p>
          <div className="actions">
            <a className="btn primary" href="/ai-native">返回装机工作台</a>
            <a className="btn" href="/launch">查看上线边界</a>
          </div>
        </div>
        <div className="simple-project">
          <span>后台已有</span>
          <strong>{stats.claws} 个硬件适配包</strong>
          <em>{skillTests.length} 个技能测试 · {compatibilityMatrix.length} 条兼容记录</em>
        </div>
      </section>

      <section className="auto-work">
        <div>
          <h2>平台自动使用</h2>
          <p>这些资产用于推荐方案、判断兼容性和留存上线证据，不要求用户手动选择。</p>
        </div>
        <div className="auto-list">
          <span>硬件适配</span>
          <span>技能测试</span>
          <span>兼容矩阵</span>
          <span>开机检查计划</span>
        </div>
        <details className="technical-details">
          <summary>查看数据集细节</summary>
          <div className="tech-grid">
            {clawPackages.map((claw) => (
              <div className="tech-card" key={claw.id}>
                <strong>{claw.name}</strong>
                <span>{claw.target.chip} · {claw.target.board} · score {claw.quality.score}</span>
              </div>
            ))}
            <div className="tech-card"><strong>Skill Tests</strong><span>{skillTests.length} tests</span></div>
            <div className="tech-card"><strong>Compatibility</strong><span>{compatibilityMatrix.length} rows</span></div>
            <div className="tech-card"><strong>Smoke Plan</strong><span>{smokeCount} checks pending hardware</span></div>
          </div>
        </details>
      </section>
    </main>
  );
}
