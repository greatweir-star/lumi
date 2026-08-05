const productStages = [
  ["1", "想清楚", "描述你想做的设备，平台生成推荐方案和清单。", "/design"],
  ["2", "装进设备", "确认方案后，跟着 4 步把系统写进开发板。", "/ai-native"],
  ["3", "用起来", "上线后的接口、OTA 和设备管理后续接入。", "/launch"]
];

export default function HomePage() {
  return (
    <main className="shell">
      <nav className="nav">
        <div className="brand"><div className="logo" /> 灵机工坊 LumiForge</div>
        <div className="nav-links">
          <a href="/design">想清楚</a>
          <a href="/ai-native">装进设备</a>
          <a href="/flash">写入设备</a>
          <a href="/debugger">开机检查</a>
          <a href="/launch">上线记录</a>
        </div>
      </nav>

      <section className="simple-hero">
        <div>
          <div className="kicker">AI 智能硬件创造平台</div>
          <h1>先想清楚，再把智能体装进设备。</h1>
          <p className="lead">
            LumiForge 把硬件选择、设备大脑、技能、安装包和写入检查串成一条路。第一版先做“想法到装机”的极简闭环。
          </p>
          <div className="actions">
            <a className="btn primary" href="/design">开始设计</a>
            <a className="btn" href="/ai-native">直接装机</a>
          </div>
        </div>
        <div className="simple-project">
          <span>v0.2.0 Preview</span>
          <strong>想清楚 + 装进设备</strong>
          <em>运行态管理预留入口</em>
        </div>
      </section>

      <section className="simple-workbench">
        <nav className="simple-flow stage-flow" aria-label="LumiForge 产品流程">
          {productStages.map(([index, title, desc, href]) => (
            <a className="flow-card" href={href} key={title}>
              <span>{index}</span>
              <strong>{title}</strong>
              <em>{desc}</em>
            </a>
          ))}
        </nav>

        <section className="auto-work">
          <div>
            <h2>复杂的事，后台做</h2>
            <p>用户只看到关键选择，工程细节作为平台能力自动完成。</p>
          </div>
          <div className="auto-list">
            <span>推荐硬件方案</span>
            <span>生成软硬件清单</span>
            <span>生成安装包</span>
            <span>检查刷机文件</span>
            <span>准备写入清单</span>
            <span>记录开机检查</span>
            <span>保存上线证据</span>
          </div>
          <details className="technical-details">
            <summary>查看平台底层能力</summary>
            <div className="tech-grid">
              {["运行安装包", "浏览器写入", "开机检查", "硬件适配数据", "技能审核", "设备大脑"].map((item) => (
                <div className="tech-card" key={item}>
                  <strong>{item}</strong>
                  <span>作为后台能力服务 4 步装机流程。</span>
                </div>
              ))}
            </div>
          </details>
        </section>
      </section>

      <footer className="footer">LumiForge · 简化智能硬件生产态闭环 · 2026</footer>
    </main>
  );
}
