"use client";

import { useEffect, useMemo, useState } from "react";
import { LUMIFORGE_API_URL } from "../../lib/api";
import { matchLocalDesignPlanId, type DesignPlan } from "../../lib/design-stage";

type DesignWorkbenchProps = {
  plans: DesignPlan[];
};

type InstallPackageSummary = {
  id: string;
  status: string;
  kind: string;
  target: {
    chip: string;
    firmwareProfileId: string;
    runtimeProfileId: string;
  };
  runtimeFs: {
    manifest: {
      fileCount: number;
      totalSizeBytes: number;
      checksum: string;
    };
  };
  writer: {
    canWriteNow: boolean;
  };
  commercialBundle: {
    hardwareComponents: unknown[];
    modelServices: unknown[];
  };
};

const exampleIdeas = [
  "我想做一个放在桌上的陪伴设备",
  "我想先做一个语音问答盒子",
  "我想做一个会聊天的吧唧",
  "我想做一个拍照识别助手"
];

function sourceClass(source: string) {
  if (source === "认证库") return "source-real";
  if (source === "可选配件") return "source-option";
  return "source-later";
}

export function DesignWorkbench({ plans }: DesignWorkbenchProps) {
  const [idea, setIdea] = useState(exampleIdeas[0]);
  const [selectedPlanId, setSelectedPlanId] = useState(plans[0]?.id ?? "");
  const [recommendationSource, setRecommendationSource] = useState<"后端推荐" | "本地预览">("本地预览");
  const [installPackage, setInstallPackage] = useState<InstallPackageSummary | null>(null);
  const [packageSource, setPackageSource] = useState<"后端安装包" | "本地预览">("本地预览");

  const selectedPlan = useMemo(
    () => plans.find((plan) => plan.id === selectedPlanId) ?? plans[0],
    [plans, selectedPlanId]
  );

  useEffect(() => {
    if (!selectedPlan) return undefined;
    let cancelled = false;
    async function loadInstallPackage() {
      try {
        const response = await fetch(`${LUMIFORGE_API_URL}/design/plans/${selectedPlan.id}/install-package`);
        if (!response.ok) throw new Error("install package unavailable");
        const payload = await response.json() as InstallPackageSummary;
        if (!cancelled) {
          setInstallPackage(payload);
          setPackageSource("后端安装包");
        }
      } catch {
        if (!cancelled) {
          setInstallPackage(null);
          setPackageSource("本地预览");
        }
      }
    }
    void loadInstallPackage();
    return () => {
      cancelled = true;
    };
  }, [selectedPlan]);

  if (!selectedPlan) return null;

  const chooseByIdea = async () => {
    try {
      const response = await fetch(`${LUMIFORGE_API_URL}/design/recommend`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ idea })
      });
      if (!response.ok) throw new Error("recommendation failed");
      const payload = await response.json() as { plan: DesignPlan };
      setSelectedPlanId(payload.plan.id);
      setRecommendationSource("后端推荐");
    } catch {
      setSelectedPlanId(matchLocalDesignPlanId(idea));
      setRecommendationSource("本地预览");
    }
  };

  const rememberPlan = () => {
    window.localStorage.setItem("lumiforge:selectedDesignPlan", selectedPlan.id);
  };

  return (
    <>
      <section className="designer-hero" aria-label="设计阶段">
        <div className="designer-hero-copy">
          <div className="kicker">想清楚要做什么</div>
          <h1>把想法变成可装机方案。</h1>
          <p className="lead">
            你只需要描述想做什么。平台会在已适配的硬件、智能体、技能和模型服务里推荐一套组合，并生成第一版清单。
          </p>
        </div>
        <div className="designer-status" aria-label="当前阶段">
          <span>当前流程</span>
          <strong>想法 → 方案 → 装进设备</strong>
          <em>第一版先覆盖可装机预览</em>
        </div>
      </section>

      <section className="designer-board" aria-label="设计工作台">
        <section className="idea-panel" aria-label="输入想法">
          <span className="panel-eyebrow">第 1 步</span>
          <h2>你想做什么设备？</h2>
          <textarea
            aria-label="描述想做的智能硬件"
            onChange={(event) => setIdea(event.target.value)}
            value={idea}
          />
          <div className="idea-examples">
            {exampleIdeas.map((example) => (
              <button
                className={idea === example ? "active" : ""}
                key={example}
                onClick={() => {
                  setIdea(example);
                  setSelectedPlanId(matchLocalDesignPlanId(example));
                  setRecommendationSource("本地预览");
                }}
                type="button"
              >
                {example}
              </button>
            ))}
          </div>
          <button className="btn primary wide" onClick={chooseByIdea} type="button">生成推荐方案</button>
        </section>

        <section className="recommend-panel" aria-label="推荐方案">
          <div className="recommend-heading">
            <div>
              <span className="panel-eyebrow">第 2 步</span>
              <h2>平台推荐</h2>
            </div>
            <span className="score-pill">{selectedPlan.confidence} 分匹配</span>
            <span className="score-pill muted">{recommendationSource}</span>
          </div>

          <div className="plan-picker" aria-label="可选方案">
            {plans.map((plan) => (
              <button
                aria-pressed={plan.id === selectedPlan.id}
                className={plan.id === selectedPlan.id ? "active" : ""}
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                type="button"
              >
                <strong>{plan.plainName}</strong>
                <span>{plan.status}</span>
              </button>
            ))}
          </div>

          <article className="selected-plan">
            <div>
              <span className={`state-pill ${selectedPlan.handoff.readyForInstall ? "state-done" : "state-preview"}`}>
                {selectedPlan.status}
              </span>
              <h3>{selectedPlan.title}</h3>
              <p>{selectedPlan.summary}</p>
            </div>
            <div className="plan-facts">
              <div>
                <span>推荐硬件</span>
                <strong>{selectedPlan.hardware.name}</strong>
                <em>{selectedPlan.hardware.chip} · {selectedPlan.hardware.memory}</em>
              </div>
              <div>
                <span>设备大脑</span>
                <strong>{selectedPlan.agent.name}</strong>
                <em>唤醒词：{selectedPlan.agent.wakeWord}</em>
              </div>
            </div>
            <p className="plain-note">{selectedPlan.idealUser}</p>
          </article>
        </section>

        <section className="handoff-panel" aria-label="生成清单">
          <div className="recommend-heading">
            <div>
              <span className="panel-eyebrow">第 3 步</span>
              <h2>生成清单</h2>
            </div>
            <a className="btn primary" href={selectedPlan.handoff.nextHref} onClick={rememberPlan}>去装进设备</a>
          </div>

          <div className="bom-columns">
            <div className="bom-card">
              <h3>硬件清单</h3>
              {selectedPlan.hardwareBom.map((item) => (
                <div className="bom-row" key={`${item.name}-${item.role}`}>
                  <strong>{item.name}</strong>
                  <span>{item.role}</span>
                  <p>{item.note}</p>
                  <em className={sourceClass(item.source)}>{item.source}</em>
                </div>
              ))}
            </div>

            <div className="bom-card">
              <h3>软件和服务</h3>
              {selectedPlan.softwareBom.map((item) => (
                <div className="bom-row" key={`${item.name}-${item.role}`}>
                  <strong>{item.name}</strong>
                  <span>{item.role}</span>
                  <p>{item.note}</p>
                  <em className={sourceClass(item.source)}>{item.source}</em>
                </div>
              ))}
            </div>
          </div>

          <div className="ability-strip" aria-label="能力清单">
            {selectedPlan.abilities.map((ability) => <span key={ability}>{ability}</span>)}
          </div>

          <div className="install-package-card" aria-label="智能体安装包">
            <div>
              <span className="panel-eyebrow">智能体安装包</span>
              <h3>{installPackage?.id ?? `lumiforge-esp32s3-agent-${selectedPlan.id}`}</h3>
              <p>
                {installPackage
                  ? `Runtime FS ${installPackage.runtimeFs.manifest.fileCount} 个文件，目标芯片 ${installPackage.target.chip}。`
                  : "后端 API 未连接时显示本地预览；连接后会返回 Runtime FS、固件 manifest 和写入状态。"}
              </p>
            </div>
            <div className="package-stats">
              <span>{packageSource}</span>
              <strong>{installPackage?.status ?? selectedPlan.status}</strong>
              <em>{installPackage?.writer.canWriteNow ? "可进入写入" : "写入前仍需检查"}</em>
            </div>
            {installPackage ? (
              <div className="package-tags">
                <span>{installPackage.target.firmwareProfileId}</span>
                <span>{installPackage.target.runtimeProfileId}</span>
                <span>{installPackage.commercialBundle.hardwareComponents.length} 个硬件组件</span>
                <span>{installPackage.commercialBundle.modelServices.length} 个模型服务</span>
              </div>
            ) : null}
          </div>

          <div className="skill-strip" aria-label="技能清单">
            {selectedPlan.skills.map((skill) => (
              <div key={skill.id}>
                <strong>{skill.name}</strong>
                <span>{skill.status}</span>
                <p>{skill.description}</p>
              </div>
            ))}
          </div>

          <div className="handoff-note">
            <strong>{selectedPlan.handoff.headline}</strong>
            {selectedPlan.handoff.notes.map((note) => <span key={note}>{note}</span>)}
          </div>
        </section>
      </section>
    </>
  );
}
