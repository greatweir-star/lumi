import { summarizeReadiness } from "../../lib/ai-native-readiness";
import { getDesignPlanById } from "../../lib/design-stage";
import { getFlashReadiness } from "../../lib/flash";
import { getRuntimeFsPreviewPackage } from "../../lib/runtime-fs-package";
import { LaunchWorkbench } from "./LaunchWorkbench";

type AiNativePageProps = {
  searchParams?: Promise<{
    plan?: string | string[];
  }>;
};

export default async function AiNativePage({ searchParams }: AiNativePageProps) {
  const params = searchParams ? await searchParams : {};
  const planParam = Array.isArray(params.plan) ? params.plan[0] : params.plan;
  const designPlan = getDesignPlanById(planParam);
  const flash = getFlashReadiness();
  const runtimeFsPackage = getRuntimeFsPreviewPackage();
  const readiness = summarizeReadiness();

  return (
    <main className="shell">
      <nav className="nav">
        <a className="brand" href="/"><div className="logo" /> 灵机工坊 LumiForge</a>
        <div className="nav-links">
          <a href="/design">想清楚</a>
          <a href="/ai-native">装进设备</a>
          <a href="/runtime-fs">安装包</a>
          <a href="/flash">写入设备</a>
          <a href="/debugger">开机检查</a>
          <a href="/">首页</a>
        </div>
      </nav>

      <LaunchWorkbench
        designPlan={{
          id: designPlan.id,
          title: designPlan.title,
          plainName: designPlan.plainName,
          status: designPlan.status,
          summary: designPlan.summary,
          hardware: designPlan.hardware,
          agent: designPlan.agent,
          abilities: designPlan.abilities
        }}
        flash={{
          status: flash.status,
          available: flash.available,
          required: flash.required,
          missing: flash.missing,
          artifacts: flash.artifacts.map((artifact) => ({
            name: artifact.name,
            offset: artifact.offset,
            available: artifact.available,
            required: artifact.required,
            sizeBytes: artifact.sizeBytes ?? null
          }))
        }}
        runtimeFs={{
          fileCount: runtimeFsPackage.manifest.fileCount,
          totalSizeBytes: runtimeFsPackage.manifest.totalSizeBytes,
          checksum: runtimeFsPackage.manifest.checksum,
          root: runtimeFsPackage.manifest.root,
          runtimeProfileId: runtimeFsPackage.manifest.runtimeProfileId
        }}
        readiness={{
          averageScore: readiness.averageScore,
          p0: readiness.p0,
          partial: readiness.partial,
          gaps: readiness.gaps
        }}
      />
    </main>
  );
}
