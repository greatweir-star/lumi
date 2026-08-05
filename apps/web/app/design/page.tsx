import { getDesignPlans } from "../../lib/design-stage";
import { DesignWorkbench } from "./DesignWorkbench";

export default function DesignPage() {
  const plans = getDesignPlans();

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/design">想清楚</a>
          <a href="/ai-native">装进设备</a>
          <a href="/flash">写入设备</a>
          <a href="/debugger">开机检查</a>
          <a href="/launch">上线记录</a>
        </div>
      </nav>

      <DesignWorkbench plans={plans} />
    </main>
  );
}
