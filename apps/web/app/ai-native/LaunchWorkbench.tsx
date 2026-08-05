"use client";

import { useMemo, useState } from "react";
import type { DesignPlan } from "../../lib/design-stage";

type FlashArtifactSummary = {
  name: string;
  offset: string;
  available: boolean;
  required: boolean;
  sizeBytes: number | null;
};

type WorkbenchProps = {
  designPlan: Pick<DesignPlan, "id" | "title" | "plainName" | "status" | "summary" | "hardware" | "agent" | "abilities">;
  flash: {
    status: string;
    available: number;
    required: number;
    missing: number;
    artifacts: FlashArtifactSummary[];
  };
  runtimeFs: {
    fileCount: number;
    totalSizeBytes: number;
    checksum: string;
    root: string;
    runtimeProfileId: string;
  };
  readiness: {
    averageScore: number;
    p0: number;
    partial: number;
    gaps: number;
  };
};

type StepState = "done" | "active" | "blocked" | "waiting" | "preview";

type Evidence = {
  label: string;
  value: string;
  tone: "real" | "preview" | "waiting" | "missing";
};

type SimpleStep = {
  id: string;
  index: number;
  title: string;
  summary: string;
  state: StepState;
  actionLabel: string;
  actionHref: string;
  nextText: string;
  userChecks: string[];
  automaticWork: string[];
  evidence: Evidence[];
};

const stateText: Record<StepState, string> = {
  done: "已完成",
  active: "现在做",
  blocked: "需要处理",
  waiting: "待设备",
  preview: "预览"
};

const stateClass: Record<StepState, string> = {
  done: "state-done",
  active: "state-active",
  blocked: "state-blocked",
  waiting: "state-waiting",
  preview: "state-preview"
};

function formatBytes(bytes: number | null) {
  if (!bytes) return "暂无大小";
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

function evidenceText(tone: Evidence["tone"]) {
  if (tone === "real") return "真实";
  if (tone === "preview") return "预览";
  if (tone === "missing") return "缺失";
  return "待真机";
}

export function LaunchWorkbench({ designPlan, flash, runtimeFs, readiness }: WorkbenchProps) {
  const steps = useMemo<SimpleStep[]>(() => {
    const flashReady = flash.status === "ready_to_flash";
    const requiredArtifacts = flash.artifacts.filter((artifact) => artifact.required);
    const planIsPreview = designPlan.status === "方案预览";

    return [
      {
        id: "plan",
        index: 1,
        title: "确认方案",
        summary: `确认这次要装进设备的是「${designPlan.plainName}」。`,
        state: planIsPreview ? "preview" : "done",
        actionLabel: "回到设计方案",
        actionHref: `/design`,
        nextText: `设计阶段已推荐 ${designPlan.hardware.name} 和 ${designPlan.agent.name}。${planIsPreview ? "这套方案还属于预览，适合先看清单，不建议直接真机写入。" : "这套方案来自已适配组件库，可以继续进入装机预览。"}`,
        userChecks: ["确认设备用途", "确认推荐硬件可以买到"],
        automaticWork: ["匹配硬件能力", "读取 Claw 适配数据", "选择默认固件模板"],
        evidence: [
          { label: "设备", value: `${designPlan.hardware.name} / ${designPlan.hardware.chip}`, tone: "real" },
          { label: "方案", value: designPlan.plainName, tone: planIsPreview ? "preview" : "real" },
          { label: "能力", value: designPlan.abilities.slice(0, 3).join("、"), tone: "preview" }
        ]
      },
      {
        id: "brain",
        index: 2,
        title: "确认大脑",
        summary: "确认设备里要放哪个智能体、技能和记忆。",
        state: "done",
        actionLabel: "查看设备大脑",
        actionHref: "/runtime",
        nextText: "设备大脑已经生成默认配置，小白用户可以直接用默认值。",
        userChecks: ["确认智能体模板", "确认默认技能够不够用"],
        automaticWork: ["生成 Agent 配置", "准备技能和记忆", "同步规则和工具权限"],
        evidence: [
          { label: "设备大脑", value: designPlan.agent.name, tone: "real" },
          { label: "Runtime", value: runtimeFs.runtimeProfileId, tone: "real" },
          { label: "AI Native", value: `${readiness.averageScore} 分`, tone: "preview" }
        ]
      },
      {
        id: "install",
        index: 3,
        title: "一键写入",
        summary: "连接设备，然后把系统和设备大脑写进去。",
        state: planIsPreview ? "blocked" : flashReady ? "active" : "blocked",
        actionLabel: planIsPreview ? "回到设计方案" : flashReady ? "去写入设备" : "查看缺少什么",
        actionHref: planIsPreview ? "/design" : "/flash",
        nextText: planIsPreview
          ? "这套方案还没有进入可装机预览，先不要真实写入设备。"
          : flashReady
          ? "文件已准备好，连接开发板后就可以开始写入。"
          : `系统还差 ${flash.missing} 个必需文件，先让后台完成构建。`,
        userChecks: ["用 USB 连接开发板", "确认浏览器允许串口连接"],
        automaticWork: [
          "生成安装包",
          "检查刷机文件",
          "准备 ESP Web Tools 写入清单",
          "写入前再次校验文件"
        ],
        evidence: [
          { label: "安装包", value: `${runtimeFs.fileCount} 个文件 / ${formatBytes(runtimeFs.totalSizeBytes)}`, tone: "real" },
          { label: "刷机文件", value: `${flash.available}/${flash.required} 已生成`, tone: flashReady ? "real" : "missing" },
          ...requiredArtifacts.slice(0, 2).map((artifact) => ({
            label: artifact.name,
            value: `${artifact.offset} / ${formatBytes(artifact.sizeBytes)}`,
            tone: artifact.available ? "real" as const : "missing" as const
          }))
        ]
      },
      {
        id: "verify",
        index: 4,
        title: "开机检查",
        summary: "写入完成后，看设备能不能启动、通信和保存结果。",
        state: "waiting",
        actionLabel: "打开检查工具",
        actionHref: "/debugger",
        nextText: "等真实设备写入完成后，再做开机检查和上线记录。",
        userChecks: ["确认设备已重启", "确认串口能连上"],
        automaticWork: ["读取设备状态", "检查日志和文件", "记录测试结果", "保存上线记录"],
        evidence: [
          { label: "检查协议", value: "JSON-RPC preview", tone: "preview" },
          { label: "真机结果", value: "待设备连接后确认", tone: "waiting" },
          { label: "剩余 P0", value: `${readiness.p0} 项`, tone: "preview" }
        ]
      }
    ];
  }, [designPlan, flash, readiness, runtimeFs]);

  const firstActionable = steps.findIndex((step) => step.state === "preview" || step.state === "active" || step.state === "blocked" || step.state === "waiting");
  const [activeStepId, setActiveStepId] = useState(steps[Math.max(firstActionable, 0)].id);
  const activeStep = steps.find((step) => step.id === activeStepId) ?? steps[0];
  const completedCount = steps.filter((step) => step.state === "done").length;
  const progress = Math.round((completedCount / steps.length) * 100);

  return (
    <>
      <section className="simple-hero" aria-label="当前装机项目">
        <div>
          <div className="kicker">装进设备</div>
          <h1>方案确认后，只要 4 步跑起来。</h1>
          <p className="lead">
            前面已经把想法收敛成设备方案。这里负责自动准备安装包、检查刷机文件和写入清单，你只需要确认、连接、写入、检查。
          </p>
        </div>
        <div className="simple-project">
          <span>来自设计方案</span>
          <strong>{designPlan.plainName} / {designPlan.hardware.chip}</strong>
          <em>{progress}% 已准备</em>
        </div>
      </section>

      <section className="simple-workbench" aria-label="四步装机流程">
        <nav className="simple-flow" aria-label="流程步骤">
          {steps.map((step) => {
            const isActive = step.id === activeStep.id;
            return (
              <button
                aria-pressed={isActive}
                className={`flow-card ${isActive ? "active" : ""} ${step.state === "done" ? "complete" : ""}`}
                key={step.id}
                onClick={() => setActiveStepId(step.id)}
                type="button"
              >
                <span>{step.index}</span>
                <strong>{step.title}</strong>
                <em className={`state-pill ${stateClass[step.state]}`}>{stateText[step.state]}</em>
              </button>
            );
          })}
        </nav>

        <section className="focus-card" aria-label="当前步骤">
          <div className="focus-card-main">
            <span className={`state-pill ${stateClass[activeStep.state]}`}>{stateText[activeStep.state]}</span>
            <h2>{activeStep.title}</h2>
            <p>{activeStep.summary}</p>
            <div className="focus-next">{activeStep.nextText}</div>
            <div className="focus-actions">
              <a className="btn primary" href={activeStep.actionHref}>{activeStep.actionLabel}</a>
              <span>{activeStep.state === "blocked" ? "先处理阻塞项" : "可以直接继续"}</span>
            </div>
          </div>

          <div className="user-checks" aria-label="用户只需要确认">
            <h3>你只需要确认</h3>
            {activeStep.userChecks.map((item) => <p key={item}>{item}</p>)}
          </div>
        </section>

        <section className="auto-work" aria-label="后台自动完成">
          <div>
            <h2>后台会自动处理这些</h2>
            <p>默认不打扰用户，需要排查时再展开技术细节。</p>
          </div>
          <div className="auto-list">
            {activeStep.automaticWork.map((item) => <span key={item}>{item}</span>)}
          </div>
          <details className="technical-details">
            <summary>查看技术细节</summary>
            <div className="tech-grid">
              {activeStep.evidence.map((item) => (
                <div className="tech-card" key={`${item.label}-${item.value}`}>
                  <strong>{item.label}</strong>
                  <span>{item.value}</span>
                  <em className={`evidence-badge evidence-${item.tone}`}>{evidenceText(item.tone)}</em>
                </div>
              ))}
            </div>
          </details>
        </section>
      </section>
    </>
  );
}
