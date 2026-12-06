"use client";

import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type {
  DiagnosisReportOutput,
  ReportInsightsOutput,
  TutorHintOutput,
} from "@/lib/schemas/learning";
import type { AssessmentQuestion, ViewId, WorkspaceDatabase } from "@/lib/types";
import { useUIStore } from "@/store";
import {
  EASE_EDITORIAL,
  SPRING_SNAPPY,
  staggerContainer,
  staggerItem,
} from "../motion-primitives";
import { Icon } from "../ui-icon";

const TONE_BADGE: Record<string, string> = {
  strong: "bg-success-bg text-success",
  growing: "bg-[var(--amber-bg)] text-amber",
  weak: "bg-[var(--orange-bg)] text-orange",
  new: "bg-surface-hover text-muted",
};

const TONE_BAR: Record<string, string> = {
  strong: "bg-success",
  growing: "bg-amber",
  weak: "bg-orange",
  new: "bg-muted-light",
};

export function DiagnosisView({
  db,
  overallMastery,
  onNavigate,
  onAskAgent,
  diagnosisAnalysis,
  diagnosisAnalyzing,
  onRunDiagnosisAnalysis,
}: {
  db: WorkspaceDatabase;
  overallMastery: number;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onSubmitQuickCheck?: (answer: number) => Promise<void>;
  diagnosisAnalysis?: { data: DiagnosisReportOutput; modelLabel: string } | null;
  diagnosisAnalyzing?: boolean;
  onRunDiagnosisAnalysis?: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | "weak" | "growing" | "strong">("all");

  const filteredPoints =
    filter === "all"
      ? db.knowledgePoints
      : db.knowledgePoints.filter((kp) => kp.tone === filter);

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Editorial Top Score Banner — Zero Cards */}
      <motion.header
        className="flex flex-col justify-between gap-6 border-b border-[var(--line)] pb-6 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div className="max-w-[580px]">
          <div className="eyebrow">
            实时学情诊断 · 基于 {db.evidence.length} 条学习证据
          </div>
          <h1 className="m-0 text-[clamp(24px,2.6vw,32px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            {db.knowledgePoints.length > 0
              ? "知识点掌握度与诊断证据总览。"
              : "暂无诊断数据，开始学习后将自动生成学情画像。"}
          </h1>
          <p className="mt-1.5 mb-0 text-[13.5px] text-muted">
            {(() => {
              const weakNames = db.knowledgePoints
                .filter((kp) => kp.tone === "weak")
                .slice(0, 2)
                .map((kp) => `「${kp.name}」`);
              if (weakNames.length > 0) {
                return `建议优先巩固 ${weakNames.join("和")}，结合练习与测评持续更新掌握度。`;
              }
              return "上传学习资料、制定学习计划或完成自适应测评后，这里会实时追踪各知识点掌握情况。";
            })()}
          </p>
        </div>

        <div className="flex flex-none items-baseline gap-4">
          <div className="text-right">
            <span className="block text-[11px] text-muted-light">综合掌握度</span>
            <strong className="font-serif text-[46px] leading-none font-normal text-ink tabular-nums">
              {overallMastery}
              <small className="ml-0.5 font-sans text-[13px] font-medium text-muted-light">
                /100
              </small>
            </strong>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onRunDiagnosisAnalysis && (
              <button
                className="button primary compact"
                type="button"
                disabled={diagnosisAnalyzing}
                onClick={() => void onRunDiagnosisAnalysis()}
              >
                <Icon name="sparkles" size={14} />{" "}
                {diagnosisAnalyzing ? "诊断生成中…" : "AI 深度诊断"}
              </button>
            )}
            <button
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("根据我的诊断报告，重新分析我的薄弱点")}
            >
              <Icon name="refresh" size={14} /> AI 复核
            </button>
          </div>
        </div>
      </motion.header>

      {diagnosisAnalysis && (
        <motion.section
          className="mt-6 rounded-[16px] border border-[var(--line-tint)] bg-surface-tint p-5"
          variants={staggerItem}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald">
              <Icon name="sparkles" size={13} /> 结构化诊断结论 · {diagnosisAnalysis.modelLabel}
            </span>
            <span className="rounded-full border border-[var(--line-tint)] bg-paper px-2.5 py-0.5 text-[11px] text-emerald">
              Schema 校验通过
            </span>
          </div>
          <h2 className="mt-2 mb-2 text-[17px] font-bold text-ink">
            {diagnosisAnalysis.data.headline}
          </h2>
          <div className="grid gap-3 text-[13px] leading-[1.6] md:grid-cols-2">
            <div className="rounded-[12px] border border-line bg-paper p-3.5">
              <span className="text-[11.5px] font-semibold text-orange">薄弱根因</span>
              <p className="mt-1 mb-0 text-ink-soft">{diagnosisAnalysis.data.weakPointRootCause}</p>
            </div>
            <div className="rounded-[12px] border border-line bg-paper p-3.5">
              <span className="text-[11.5px] font-semibold text-emerald">稳固优势</span>
              <p className="mt-1 mb-0 text-ink-soft">{diagnosisAnalysis.data.strengthHighlight}</p>
            </div>
          </div>
          <div className="mt-3 space-y-2">
            <span className="block text-[11.5px] font-semibold text-muted">建议立即执行的补救动作</span>
            <div className="grid gap-2.5 md:grid-cols-2">
              {diagnosisAnalysis.data.recommendedActions.map((act, idx) => (
                <div
                  key={`${act.title}-${idx}`}
                  className="rounded-[12px] border border-line bg-paper p-3 text-[12.5px]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className="text-ink">{act.title}</strong>
                    <span className="flex-none font-mono text-[11px] text-emerald">
                      {act.durationMinutes}m
                    </span>
                  </div>
                  <p className="mt-1 mb-0 text-muted">{act.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.section>
      )}

      {/* Filter Bar + Structured Evidence Table (No Card Boxes) */}
      <motion.section className="mt-6" variants={staggerItem}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: "all", label: "全部知识点" },
                { id: "weak", label: "薄弱项" },
                { id: "growing", label: "提升中" },
                { id: "strong", label: "已掌握" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full border px-3 py-1 text-[12px] font-medium transition-colors ${
                  filter === item.id
                    ? "border-forest bg-forest text-white"
                    : "border-line bg-paper text-muted hover:text-ink"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[var(--line)]">
          {filteredPoints.length === 0 && (
            <div className="border-b border-[var(--line)] py-8 text-center text-[13px] text-muted">
              当前筛选下暂无知识点记录，可通过学习计划或资料解析自动沉淀知识点。
            </div>
          )}
          {filteredPoints.map((point, index) => (
            <div
              key={point.id}
              className="group grid grid-cols-1 items-center gap-3 border-b border-[var(--line)] py-4 transition-colors hover:bg-surface-hover md:grid-cols-[190px_120px_minmax(0,1fr)_auto]"
            >
              <div className="flex items-center gap-2.5">
                <div>
                  <strong className="block text-[14px] font-semibold text-ink">
                    {point.name}
                  </strong>
                  <span
                    className={`mt-0.5 inline-block rounded px-1.5 py-px text-[10px] font-semibold ${TONE_BADGE[point.tone] ?? TONE_BADGE.new}`}
                  >
                    {point.status}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-hover">
                  <motion.i
                    className={`block h-full rounded-full ${TONE_BAR[point.tone] ?? TONE_BAR.new}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${point.score}%` }}
                    transition={{ duration: 0.65, delay: index * 0.04, ease: EASE_EDITORIAL }}
                  />
                </div>
                <span className="w-8 text-right font-mono text-[12px] font-semibold text-ink tabular-nums">
                  {point.score > 0 ? `${point.score}%` : "—"}
                </span>
              </div>

              <p className="m-0 text-[12.5px] leading-[1.55] text-muted">{point.note}</p>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="rounded-[7px] border border-line bg-paper px-2.5 py-1 text-[11.5px] font-medium text-ink-soft hover:border-[var(--line-strong)] hover:text-ink"
                  onClick={() => onAskAgent(`帮我解释「${point.name}」的掌握依据和提升建议`)}
                >
                  问依据
                </button>
                {point.tone === "weak" && (
                  <button
                    type="button"
                    className="rounded-[7px] bg-accent px-2.5 py-1 text-[11.5px] font-semibold text-white hover:bg-accent-strong"
                    onClick={() => onNavigate("tutor")}
                  >
                    去补救
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Bottom: Evidence Timeline + Inline 2-Min Verification */}
      <motion.section
        className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(260px,0.8fr)_1px_minmax(0,1.2fr)]"
        variants={staggerItem}
      >
        <div>
          <span className="section-kicker">近期证据链</span>
          <h3 className="mt-1 mb-3 text-[15px] font-bold text-ink">系统如何得出结论</h3>
          <div className="flex flex-col gap-3">
            {db.evidence.length === 0 && (
              <p className="m-0 py-4 text-[12.5px] text-muted">
                暂无诊断证据，完成学习任务或测评后将自动记录。
              </p>
            )}
            {db.evidence.slice(0, 4).map((item) => (
              <div key={item.id} className="flex items-start gap-2.5 text-[12.5px]">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <strong className="font-medium text-ink">{item.summary}</strong>
                    <span className="text-[11px] text-muted-light">{item.timeLabel}</span>
                  </div>
                  <p className="mt-0.5 mb-0 text-[12px] text-muted">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="hidden bg-[var(--line)] lg:block" />

        <div className="rounded-[16px] border border-[var(--line-tint)] bg-surface-tint p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11.5px] font-semibold text-emerald">
              AI 诊断复核
            </span>
            <span className="font-mono text-[11px] text-muted-light">DIAGNOSIS</span>
          </div>
          <p className="mt-2.5 mb-2 text-[15px] leading-[1.5] font-bold text-ink">
            {db.knowledgePoints.length > 0
              ? "随时向伴学智能体发起一轮针对性诊断。"
              : "还没有诊断记录？先向伴学智能体说明你的学习主题。"}
          </p>
          <p className="m-0 mb-4 text-[13px] leading-[1.6] text-muted">
            智能体会结合你上传的资料和测评结果，动态定位薄弱环节并更新掌握度。
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              className="button primary compact"
              type="button"
              onClick={() => onAskAgent("请根据我当前的学习情况，出 1 道快速诊断题")}
            >
              向智能体发起诊断 <Icon name="arrowRight" size={14} />
            </button>
            <button
              className="button secondary compact"
              type="button"
              onClick={() => onNavigate("assessment")}
            >
              前往模拟测评
            </button>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}

const CODE_SAMPLE = `@Configuration
public class CoffeeConfig {

  @Bean
  public CoffeeBean coffeeBean() {
    return new ArabicaCoffeeBean();
  }

  @Bean
  public CoffeeMaker coffeeMaker(CoffeeBean bean) {
    return new CoffeeMaker(bean);
  }
}`;

const TUTOR_STEPS = [
  {
    id: 0,
    num: "01",
    tag: "为什么需要",
    title: "让「缺失依赖」在启动期提前暴露",
    body: "字段注入可能让对象先创建成功，直到调用方法才抛出空指针。构造器注入会在应用启动时立即失败，问题更早、更清晰。",
    highlightLines: [0, 1],
    askPrompt: "为什么字段注入容易在运行期才暴露空指针，而构造器注入不会？",
  },
  {
    id: 1,
    num: "02",
    tag: "核心判断口诀",
    title: "先问：它是必需品还是可选项？",
    body: "必需依赖优先使用构造器注入（并搭配 final 字段）；可选依赖再考虑 Setter 注入。字段注入虽然短，但隐藏了真实依赖。",
    highlightLines: [3, 4, 5],
    askPrompt: "再举两个真实业务里的例子，区分必需依赖和可选依赖",
  },
  {
    id: 2,
    num: "03",
    tag: "代码装配过程",
    title: "在 CoffeeMaker 中观察容器装配",
    body: "把 CoffeeBean 写进 CoffeeMaker 的构造参数，Spring 检测到参数后会先准备 Bean 实例，再注入构造器完成对象创建。",
    highlightLines: [8, 9, 10],
    askPrompt: "Spring 容器是如何按依赖顺序先创建 CoffeeBean 再创建 CoffeeMaker 的？",
  },
];

function renderHighlightedLine(line: string) {
  if (line.trim().startsWith("@")) {
    return <span className="text-[#77a88d]">{line}</span>;
  }
  const tokens = line.split(
    /(\b(?:public|class|return|new)\b|\b(?:CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)\b)/g,
  );
  return tokens.map((part, idx) => {
    if (/^(public|class|return|new)$/.test(part)) {
      return (
        <span key={idx} className="text-[#ffd000]">
          {part}
        </span>
      );
    }
    if (/^(CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)$/.test(part)) {
      return (
        <span key={idx} className="text-[#ff8a92]">
          {part}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function TutorView({
  db,
  notify,
  onNavigate,
  onAskAgent,
  onSubmitTutorCheck,
  onQueueReview,
  tutorHint,
  tutorHintLoading,
  onRequestTutorHint,
}: {
  db: WorkspaceDatabase;
  notify: (message: string) => void;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onSubmitTutorCheck: (answer: number) => Promise<void>;
  onQueueReview: () => Promise<void>;
  tutorHint?: { data: TutorHintOutput; modelLabel: string } | null;
  tutorHintLoading?: boolean;
  onRequestTutorHint?: (questionPrompt: string, knowledgePointId?: string) => Promise<void>;
}) {
  const [activeStep, setActiveStep] = useState<number>(2);
  const [selected, setSelected] = useState<number | null>(db.tutor.understandingAnswer);
  const checked = db.tutor.understandingChecked;

  const highlightedLines = TUTOR_STEPS[activeStep]?.highlightLines ?? [];

  if (!db.tutor.lessonTitle) {
    return (
      <motion.div
        className="page-content"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div
          className="mx-auto mt-8 max-w-[640px] rounded-[18px] border border-line bg-paper p-8 text-center"
          variants={staggerItem}
        >
          <div className="eyebrow">AI 互动精读</div>
          <h1 className="mt-2 mb-2 text-[22px] font-bold text-ink">
            暂无正在精读的课程主题
          </h1>
          <p className="mx-auto mb-5 max-w-[440px] text-[13.5px] leading-[1.6] text-muted">
            请先在「资料库」上传学习资料、在「学习计划」生成路径，或直接向右侧伴学智能体提问你想深入理解的概念。
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              className="button primary compact"
              onClick={() => onNavigate("plan")}
            >
              制定学习计划 <Icon name="arrowRight" size={14} />
            </button>
            <button
              type="button"
              className="button secondary compact"
              onClick={() => onAskAgent("请为我安排一节分步互动讲解课")}
            >
              <Icon name="sparkles" size={14} /> 让智能体开讲
            </button>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(CODE_SAMPLE);
      notify("代码已复制到剪贴板");
    } catch {
      notify("复制失败，请手动选择代码");
    }
  };

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Top Lesson Bar */}
      <motion.header
        className="flex flex-col justify-between gap-4 border-b border-[var(--line)] pb-5 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div>
          <div className="eyebrow">
            AI 分步精读 · Spring Boot 依赖注入 · 建议 18 分钟
          </div>
          <h1 className="m-0 text-[clamp(24px,2.5vw,30px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            把依赖从「藏起来」变成「写在门口」
          </h1>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="button secondary compact"
            onClick={() => onNavigate("library")}
          >
            <Icon name="bookOpen" size={14} /> 已引用 {Math.min(2, db.materials.length)} 份原文
          </button>
          <button
            type="button"
            className="button primary compact"
            onClick={() => onNavigate("assessment")}
          >
            去模拟测评 <Icon name="arrowRight" size={14} />
          </button>
        </div>
      </motion.header>

      {/* Split-Pane Interactive Reading Studio (Left: Guided Narrative | Right: Linked Code + Mini-Check) */}
      <motion.div
        className="mt-6 grid grid-cols-1 items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]"
        variants={staggerItem}
      >
        {/* Left: Interactive Narrative Steps */}
        <section className="flex flex-col">
          <p className="mt-0 mb-5 text-[14px] leading-[1.75] text-ink-soft">
            如果一个对象没有某个依赖就无法工作，就应该在创建它时明确要求这个依赖。点击下方任意步骤，右侧代码将自动高亮对应装配位置。
          </p>

          <div className="border-t border-[var(--line)]">
            {TUTOR_STEPS.map((step) => {
              const isCurrent = activeStep === step.id;
              return (
                <div
                  key={step.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveStep(step.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") setActiveStep(step.id);
                  }}
                  className={`cursor-pointer border-b border-[var(--line)] py-5 pl-4 transition-all ${
                    isCurrent
                      ? "border-l-2 border-l-emerald bg-surface-tint pr-4"
                      : "border-l-2 border-l-transparent hover:bg-surface-hover"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`font-serif text-[20px] leading-none ${
                          isCurrent ? "text-emerald" : "text-muted-light"
                        }`}
                      >
                        {step.num}
                      </span>
                      <span className="text-[11px] font-semibold tracking-[0.04em] text-muted-light">
                        {step.tag}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 rounded-[6px] border border-line bg-paper px-2 py-0.5 text-[11px] font-medium text-muted hover:border-emerald hover:text-emerald"
                      onClick={(e) => {
                        e.stopPropagation();
                        onAskAgent(step.askPrompt);
                      }}
                    >
                      <Icon name="sparkles" size={11} /> 问 AI
                    </button>
                  </div>
                  <h2 className="mt-2 mb-1.5 text-[16px] font-bold text-ink">{step.title}</h2>
                  <p className="m-0 text-[13px] leading-[1.7] text-muted">{step.body}</p>
                  {step.id === 1 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className="rounded-[6px] bg-mint px-2.5 py-1 text-[11.5px] font-semibold text-emerald">
                        必需依赖 → 构造器注入
                      </span>
                      <span className="rounded-[6px] bg-[var(--amber-bg)] px-2.5 py-1 text-[11.5px] font-semibold text-amber">
                        可选依赖 → Setter 注入
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center gap-2 text-[12px] text-muted-light">
            <Icon name="info" size={14} />
            <span>BeanFactory、ApplicationContext 与循环依赖将在下一节实战中展开。</span>
          </div>
        </section>

        {/* Right: Sticky Code Playground + Inline Understanding Check */}
        <aside className="flex flex-col gap-6 lg:sticky lg:top-6">
          <div className="overflow-hidden rounded-[16px] border border-[var(--code-border)] bg-[var(--code-bg)] text-[#e2e8f0] shadow-md">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5 text-[12px]">
              <div className="flex items-center gap-2">
                <span className="font-mono font-medium text-white/90">CoffeeConfig.java</span>
                <span className="rounded bg-white/10 px-1.5 py-px font-mono text-[10px] text-[#fff6cc]">
                  步骤 {TUTOR_STEPS[activeStep]?.num} 联动
                </span>
              </div>
              <button
                type="button"
                className="inline-flex items-center gap-1 rounded-[6px] border border-white/15 bg-white/5 px-2 py-1 text-[11px] text-white/80 hover:bg-white/15"
                onClick={copyCode}
              >
                <Icon name="copy" size={12} /> 复制
              </button>
            </div>
            <div className="overflow-x-auto py-3 font-mono text-[12.5px] leading-[1.8]">
              {CODE_SAMPLE.split("\n").map((line, index) => {
                const isHighlighted = highlightedLines.includes(index);
                return (
                  <div
                    className={`flex gap-4 px-4 transition-colors ${
                      isHighlighted
                        ? "border-l-2 border-l-[#77a88d] bg-white/[0.08]"
                        : "border-l-2 border-l-transparent opacity-65"
                    }`}
                    key={index}
                  >
                    <span className="w-4 flex-none text-right text-white/30 select-none">
                      {index + 1}
                    </span>
                    <span className="whitespace-pre">{renderHighlightedLine(line)}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Inline 1-Question Understanding Check */}
          <div className="border-t border-[var(--line)] pt-5">
            <div className="flex items-center justify-between">
              <span className="text-[11.5px] font-semibold text-emerald">随堂理解检查</span>
              <span className="text-[11px] text-muted-light">1 题 · 记入掌握证据</span>
            </div>
            <p className="mt-2 mb-3 text-[14.5px] leading-[1.5] font-bold text-ink">
              如果 CoffeeMaker 的奶泡机依赖是「可选」的，哪种方式更合适？
            </p>
            <div className="flex flex-col gap-2">
              {["字段注入", "构造器注入", "Setter 注入"].map((option, index) => {
                const chosen = checked ? db.tutor.understandingAnswer : selected;
                const isSelected = chosen === index;
                const isCorrect = checked && index === 2;
                const isWrong = checked && chosen === index && index !== 2;
                return (
                  <button
                    key={option}
                    type="button"
                    disabled={checked}
                    onClick={() => !checked && setSelected(index)}
                    className={`flex items-center justify-between rounded-[10px] border px-3.5 py-2.5 text-left text-[13px] transition-colors ${
                      isCorrect
                        ? "border-[var(--line-tint)] bg-surface-tint font-semibold text-emerald"
                        : isWrong
                          ? "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                          : isSelected
                            ? "border-forest bg-forest text-white"
                            : "border-line bg-paper text-ink-soft hover:border-line-strong"
                    }`}
                  >
                    <span>
                      <strong className="mr-2 font-mono text-[11px] opacity-70">
                        {String.fromCharCode(65 + index)}
                      </strong>
                      {option}
                    </span>
                    <small className={`text-[11px] ${isSelected && !checked ? "text-white/75" : "text-muted-light"}`}>
                      {index === 0 ? "隐藏依赖" : index === 1 ? "必需依赖" : "按需装配"}
                    </small>
                  </button>
                );
              })}
            </div>

            {checked ? (
              <div className="mt-3">
                <div
                  className={`answer-feedback ${db.tutor.understandingCorrect ? "success" : "review"}`}
                >
                  <Icon
                    name={db.tutor.understandingCorrect ? "checkCircle" : "lightbulb"}
                    size={17}
                  />
                  <div>
                    <strong>
                      {db.tutor.understandingCorrect
                        ? "正确！你已抓住「可选」这个判断点。"
                        : "可选依赖不该强制在构造时提供，应选 Setter 注入。"}
                    </strong>
                    <p>Setter 注入允许对象先完成创建，再按需设置可选依赖。</p>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <button
                    type="button"
                    className="text-button"
                    disabled={db.tutor.inReviewQueue}
                    onClick={onQueueReview}
                  >
                    {db.tutor.inReviewQueue ? "✓ 已加入明日复习队列" : "+ 加入明日复习队列"}
                  </button>
                  <button
                    type="button"
                    className="button primary compact"
                    onClick={() => onNavigate("assessment")}
                  >
                    进入 3 题测评 <Icon name="arrowRight" size={14} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="button primary compact"
                    disabled={selected === null}
                    onClick={() => selected !== null && onSubmitTutorCheck(selected)}
                  >
                    提交检查
                  </button>
                  {onRequestTutorHint && (
                    <button
                      type="button"
                      className="button secondary compact"
                      disabled={tutorHintLoading}
                      onClick={() =>
                        void onRequestTutorHint(
                          "如果 CoffeeMaker 的奶泡机依赖是「可选」的，哪种方式更合适？",
                          db.tutor.knowledgePointId,
                        )
                      }
                    >
                      <Icon name="lightbulb" size={14} />{" "}
                      {tutorHintLoading ? "生成提示中…" : "AI 启发提示"}
                    </button>
                  )}
                </div>
                {tutorHint && (
                  <div className="rounded-[12px] border border-[var(--line-tint)] bg-surface-tint p-3.5 text-[12.5px] leading-[1.6]">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-emerald">
                      <span>启发式提示 · {tutorHint.modelLabel}</span>
                      <span>不剧透引导</span>
                    </div>
                    <p className="mt-1.5 mb-1 font-medium text-ink">
                      {tutorHint.data.guidingQuestion}
                    </p>
                    <p className="mt-1 mb-1 text-ink-soft">
                      <strong className="text-emerald">判断口诀：</strong>
                      {tutorHint.data.keyRule}
                    </p>
                    <p className="mt-1 mb-0 text-muted">
                      <strong className="text-orange">避坑提醒：</strong>
                      {tutorHint.data.avoidPitfall}
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </aside>
      </motion.div>
    </motion.div>
  );
}

export function LibraryView({
  db,
  initialSelectedId,
  notify,
  onAskAgent,
  onUploadMaterials,
  onDeleteMaterial,
  onReanalyzeMaterial,
  reanalyzingMaterialId,
}: {
  db: WorkspaceDatabase;
  initialSelectedId?: string;
  notify: (message: string) => void;
  onAskAgent: (prompt: string) => void;
  onUploadMaterials: (files: FileList | File[]) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
  onReanalyzeMaterial?: (id: string) => Promise<void>;
  reanalyzingMaterialId?: string | null;
}) {
  const storeSelectedId = useUIStore((s) => s.selectedMaterialId);
  const setSelectedId = useUIStore((s) => s.setSelectedMaterialId);
  const selectedId = storeSelectedId || initialSelectedId || db.materials[0]?.id || "";
  const [query, setQuery] = useState("");
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredMaterials = db.materials.filter(
    (m) =>
      !query.trim() ||
      m.name.toLowerCase().includes(query.toLowerCase()) ||
      m.concepts.some((c) => c.toLowerCase().includes(query.toLowerCase())),
  );

  const selectedDocument =
    filteredMaterials.find((m) => m.id === selectedId) ??
    db.materials.find((m) => m.id === selectedId) ??
    filteredMaterials[0] ??
    db.materials[0];

  const handleFiles = async (files: FileList | File[]) => {
    if (!files.length || uploading) return;
    setUploading(true);
    await onUploadMaterials(files);
    setUploading(false);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      void handleFiles(event.target.files);
    }
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    void handleFiles(event.dataTransfer.files);
  };

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".pdf,.doc,.docx,.md,.txt"
        multiple
        onChange={handleFileChange}
      />

      {/* Master-Detail Reader Shell — Zero Card Grid */}
      <motion.div
        className="grid min-h-[calc(100dvh-140px)] grid-cols-1 overflow-hidden rounded-[18px] border border-line bg-paper lg:grid-cols-[310px_minmax(0,1fr)]"
        variants={staggerItem}
      >
        {/* Left Column: Search + Upload Drop Strip + Document List */}
        <aside
          className={`flex flex-col border-b border-line bg-sidebar lg:border-r lg:border-b-0 ${
            dragActive ? "bg-surface-tint" : ""
          }`}
          onDragEnter={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragOver={(e) => e.preventDefault()}
          onDragLeave={(e) => {
            e.preventDefault();
            setDragActive(false);
          }}
          onDrop={handleDrop}
        >
          <div className="border-b border-[var(--line)] p-4">
            <div className="flex items-center justify-between">
              <h1 className="m-0 text-[16px] font-bold text-ink">
                资料库{" "}
                <span className="font-mono text-[12px] font-normal text-muted-light">
                  {db.materials.length}
                </span>
              </h1>
              <button
                type="button"
                className="button primary compact"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                <Icon name="upload" size={13} /> {uploading ? "解析中…" : "上传"}
              </button>
            </div>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="筛选文件名或知识点…"
              aria-label="筛选资料库"
              className="field-input mt-3 !min-h-[34px] !py-1.5 text-[12.5px]"
            />
          </div>

          <div className="flex-1 divide-y divide-line overflow-y-auto">
            {filteredMaterials.map((doc) => {
              const isSelected = selectedDocument?.id === doc.id;
              return (
                <div
                  key={doc.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setSelectedId(doc.id)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelectedId(doc.id);
                    }
                  }}
                  className={`group flex cursor-pointer items-start gap-2.5 px-4 py-3.5 transition-colors ${
                    isSelected ? "bg-paper" : "hover:bg-surface-hover"
                  }`}
                >
                  <span
                    className={`mt-0.5 rounded px-1.5 py-0.5 font-mono text-[11px] font-bold ${
                      doc.format === "PDF"
                        ? "bg-[var(--orange-bg)] text-orange"
                        : "bg-mint text-emerald"
                    }`}
                  >
                    {doc.format}
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong
                      className={`block truncate text-[13px] ${
                        isSelected ? "font-bold text-ink" : "font-medium text-ink-soft"
                      }`}
                    >
                      {doc.name}
                    </strong>
                    <small className="mt-0.5 block text-[11px] text-muted-light">
                      {doc.pages} · 覆盖 {doc.coverage}% · {doc.concepts.length} 考点
                    </small>
                  </div>
                  {db.materials.length > 0 && (
                    <button
                      type="button"
                      className="delete-task-btn opacity-0 group-hover:opacity-100"
                      aria-label={`删除 ${doc.name}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void onDeleteMaterial(doc.id);
                      }}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <div className="border-t border-[var(--line)] px-4 py-2.5 text-[11px] text-muted-light">
            支持拖入 PDF / DOCX / MD · 仅限个人学习引用
          </div>
        </aside>

        {/* Right Column: Full-Height Document Reader Canvas */}
        <main className="flex flex-col p-7">
          {selectedDocument ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] pb-5">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="section-kicker">
                      {selectedDocument.format} · {selectedDocument.size} · {selectedDocument.pages}
                    </span>
                    {selectedDocument.difficulty && (
                      <span className="rounded-full border border-line bg-surface-subtle px-2 py-0.5 text-[11px] text-muted">
                        难度：{selectedDocument.difficulty}
                      </span>
                    )}
                  </div>
                  <h2 className="mt-1 mb-0 text-[22px] font-bold tracking-[-0.02em] text-ink">
                    {selectedDocument.name}
                  </h2>
                  {selectedDocument.summary && (
                    <p className="mt-2 mb-0 max-w-[600px] text-[13px] leading-[1.6] text-muted">
                      {selectedDocument.summary}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-4">
                  {onReanalyzeMaterial && (
                    <button
                      type="button"
                      className="button secondary compact"
                      disabled={reanalyzingMaterialId === selectedDocument.id}
                      onClick={() => void onReanalyzeMaterial(selectedDocument.id)}
                    >
                      <Icon name="refresh" size={13} />{" "}
                      {reanalyzingMaterialId === selectedDocument.id ? "索引中…" : "重新索引"}
                    </button>
                  )}
                  <div className="text-right">
                    <span className="block text-[11px] text-muted-light">大纲覆盖率</span>
                    <strong className="font-serif text-[26px] leading-none font-normal text-emerald">
                      {selectedDocument.coverage}%
                    </strong>
                  </div>
                </div>
              </div>

              {/* Clickable Concept Pills → Direct AI Q&A */}
              <div className="mt-6">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-semibold text-ink">
                    AI 提取的关联考点（点击直接提问）
                  </span>
                  <button
                    type="button"
                    className="text-button"
                    onClick={() =>
                      onAskAgent(`基于《${selectedDocument.name}》帮我出 2 道核心检验题`)
                    }
                  >
                    基于此资料出题 <Icon name="arrowUpRight" size={13} />
                  </button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {selectedDocument.concepts.map((concept) => (
                    <button
                      key={concept}
                      type="button"
                      onClick={() =>
                        onAskAgent(`结合《${selectedDocument.name}》帮我精讲「${concept}」`)
                      }
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line-tint)] bg-surface-tint px-3 py-1 text-[12.5px] font-medium text-accent transition-colors hover:border-accent hover:bg-mint"
                    >
                      <Icon name="sparkles" size={12} /> {concept}
                    </button>
                  ))}
                </div>
              </div>

              {/* Magazine-Style Verifiable Excerpt */}
              <div className="mt-8 flex-1">
                <div className="flex items-center justify-between text-[12px] text-muted">
                  <span className="font-semibold text-ink">原文核心摘录</span>
                  <span className="font-mono">{selectedDocument.quotePage}</span>
                </div>
                <blockquote className="mt-3 mb-0 border-l-2 border-emerald py-1 pl-5 font-serif text-[19px] leading-[1.7] text-ink">
                  “{selectedDocument.quote}”
                </blockquote>
                <div className="mt-4 flex items-center gap-4">
                  <button
                    className="text-button"
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          `${selectedDocument.name} (${selectedDocument.quotePage}): "${selectedDocument.quote}"`,
                        );
                        notify("已复制原文引用出处");
                      } catch {
                        notify("已复制引用出处");
                      }
                    }}
                  >
                    <Icon name="copy" size={13} /> 复制引用出处
                  </button>
                  <span className="text-[12px] text-muted-light">
                    · 已自动映射至今日「{selectedDocument.concepts[0]}」任务
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="m-auto text-center text-muted">请选择一份资料查看详情</div>
          )}
        </main>
      </motion.div>
    </motion.div>
  );
}

export function AssessmentView({
  questions,
  onNavigate,
  onAskAgent,
  onCompleteAssessment,
  onGenerateAssessment,
  assessmentGenerating,
  assessmentFocusSummary,
  assessmentModelLabel,
}: {
  questions: AssessmentQuestion[];
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onCompleteAssessment: (
    answers: number[],
    elapsedSeconds: number,
  ) => Promise<{ masteryDelta: number } | null>;
  onGenerateAssessment?: (count?: number, focusKnowledgePointId?: string) => Promise<void>;
  assessmentGenerating?: boolean;
  assessmentFocusSummary?: string | null;
  assessmentModelLabel?: string | null;
}) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [answers, setAnswers] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [masteryDelta, setMasteryDelta] = useState(8);
  const [timeLeft, setTimeLeft] = useState(8 * 60 + 30);

  const question = questions[questionIndex];

  useEffect(() => {
    if (completed) return;
    const timer = window.setInterval(() => {
      setTimeLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [completed]);

  if (!question) {
    return (
      <motion.div
        className="mx-auto w-full max-w-[720px] px-7 pt-12 pb-16"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <motion.div
          className="rounded-[18px] border border-line bg-paper p-8 text-center"
          variants={staggerItem}
        >
          <div className="eyebrow">自适应测评</div>
          <h2 className="mt-2 mb-2 text-[22px] font-bold text-ink">
            暂无可作答的测评题目
          </h2>
          <p className="mx-auto mb-5 max-w-[440px] text-[13.5px] leading-[1.6] text-muted">
            请先在「资料库」上传学习资料或在「学习计划」中设定目标，也可以直接向右侧伴学智能体发起出题。
          </p>
          <div className="flex flex-wrap justify-center gap-2.5">
            <button
              type="button"
              className="button primary compact"
              onClick={() => onNavigate("plan")}
            >
              前往学习计划 <Icon name="arrowRight" size={14} />
            </button>
            <button
              type="button"
              className="button secondary compact"
              onClick={() => onAskAgent("请根据我当前的学习目标生成 3 道自适应测评题")}
            >
              <Icon name="sparkles" size={14} /> 让智能体出题
            </button>
          </div>
        </motion.div>
      </motion.div>
    );
  }

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60)
      .toString()
      .padStart(2, "0");
    const rest = (seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${rest}`;
  };

  const submitAnswer = () => {
    if (selected === null || submitted) return;
    setSubmitted(true);
    setAnswers((prev) => [...prev, selected]);
    if (selected === question.correct) setScore((current) => current + 1);
  };

  const nextQuestion = async () => {
    if (questionIndex < questions.length - 1) {
      setQuestionIndex((current) => current + 1);
      setSelected(null);
      setSubmitted(false);
    } else {
      const elapsed = 8 * 60 + 30 - timeLeft;
      const res = await onCompleteAssessment(answers, elapsed);
      if (res) setMasteryDelta(res.masteryDelta);
      setCompleted(true);
    }
  };

  const restart = () => {
    setQuestionIndex(0);
    setSelected(null);
    setSubmitted(false);
    setAnswers([]);
    setScore(0);
    setCompleted(false);
    setTimeLeft(8 * 60 + 30);
  };

  const progressPct = completed
    ? 100
    : Math.round(((questionIndex + (submitted ? 1 : 0)) / Math.max(1, questions.length)) * 100);

  return (
    <motion.div
      className="mx-auto w-full max-w-[720px] px-7 pt-8 pb-16"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Focused Distraction-Free Exam Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-muted">
        <div className="flex items-center gap-2.5">
          <span className="font-mono font-semibold text-accent">
            {completed
              ? "测评已完成"
              : `第 ${questionIndex + 1} / ${questions.length} 题`}
          </span>
          <span>·</span>
          <span>依赖注入自适应测评</span>
          {assessmentModelLabel && (
            <span className="rounded-full border border-[var(--line-tint)] bg-surface-tint px-2 py-0.5 text-[11px] text-emerald">
              {assessmentModelLabel}
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {onGenerateAssessment && (
            <button
              type="button"
              className="button secondary compact"
              disabled={assessmentGenerating}
              onClick={async () => {
                await onGenerateAssessment(3);
                restart();
              }}
            >
              <Icon name="sparkles" size={13} />{" "}
              {assessmentGenerating ? "组卷中…" : "AI 自适应出题"}
            </button>
          )}
          {!completed && (
            <button
              type="button"
              className="text-button"
              onClick={() =>
                onAskAgent(
                  `我在做这道题有点卡住：${question.prompt}，请只给我思路提示，不要直接给答案`,
                )
              }
            >
              <Icon name="lightbulb" size={14} /> 要一个不剧透的提示
            </button>
          )}
          <span className="inline-flex items-center gap-1.5 font-mono text-[12.5px] font-semibold text-ink tabular-nums">
            <Icon name="timer" size={14} /> {formatTime(timeLeft)}
          </span>
        </div>
      </div>

      {assessmentFocusSummary && (
        <div className="mt-3 rounded-[12px] border border-[var(--line-tint)] bg-surface-tint px-3.5 py-2.5 text-[12.5px] leading-[1.6] text-ink-soft">
          <strong className="mr-1.5 text-emerald">本次组卷策略：</strong>
          {assessmentFocusSummary}
        </div>
      )}

      {/* Ultra-slim Progress Bar */}
      <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-surface-hover">
        <motion.div
          className="h-full bg-emerald"
          initial={{ width: 0 }}
          animate={{ width: `${progressPct}%` }}
          transition={{ duration: 0.35, ease: EASE_EDITORIAL }}
        />
      </div>

      <AnimatePresence mode="wait">
        {!completed ? (
          <motion.section
            key={question.id}
            className="mt-10"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
          >
            <div className="flex items-center gap-2 text-[12px]">
              <span className="rounded bg-mint px-2 py-0.5 font-semibold text-emerald">
                {question.type}
              </span>
              <span className="rounded bg-[var(--amber-bg)] px-2 py-0.5 font-semibold text-amber">
                {question.difficulty}
              </span>
            </div>

            <h1 className="mt-4 mb-7 text-[clamp(21px,2.4vw,26px)] leading-[1.45] font-bold tracking-[-0.02em] text-ink">
              {question.prompt}
            </h1>

            <div className="flex flex-col gap-3">
              {question.options.map((option, index) => {
                const isSelected = selected === index;
                const isCorrect = submitted && index === question.correct;
                const isWrong = submitted && selected === index && index !== question.correct;
                return (
                  <motion.button
                    key={option}
                    type="button"
                    whileTap={!submitted ? { scale: 0.99 } : undefined}
                    onClick={() => !submitted && setSelected(index)}
                    disabled={submitted}
                    className={`flex items-center gap-3.5 rounded-[14px] border px-4 py-4 text-left text-[14.5px] transition-all ${
                      isCorrect
                        ? "border-[var(--line-tint)] bg-surface-tint text-emerald"
                        : isWrong
                          ? "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                          : isSelected
                            ? "border-forest bg-forest text-white shadow-sm"
                            : "border-line bg-paper text-ink hover:border-line-strong"
                    }`}
                  >
                    <span
                      className={`grid h-7 w-7 flex-none place-items-center rounded-[8px] font-mono text-[12px] font-bold ${
                        isCorrect
                          ? "bg-success text-white"
                          : isWrong
                            ? "bg-red text-white"
                            : isSelected
                              ? "bg-white/20 text-white"
                              : "bg-surface-hover text-muted"
                      }`}
                    >
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="flex-1 font-medium">{option}</span>
                    {isCorrect && <Icon name="checkCircle" size={18} />}
                    {isWrong && <Icon name="x" size={18} />}
                  </motion.button>
                );
              })}
            </div>

            {submitted && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className={`answer-feedback mt-5 ${selected === question.correct ? "success" : "review"}`}
              >
                <Icon
                  name={selected === question.correct ? "checkCircle" : "lightbulb"}
                  size={18}
                />
                <div className="min-w-0 flex-1">
                  <strong>
                    {selected === question.correct ? "回答正确" : "这题需要再看一步"}
                  </strong>
                  <p>{question.explanation}</p>
                </div>
              </motion.div>
            )}

            <div className="mt-8 flex items-center justify-between border-t border-[var(--line)] pt-5">
              <span className="text-[12px] text-muted-light">
                作答记录将自动更新诊断与掌握度
              </span>
              {submitted ? (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="button primary"
                  type="button"
                  onClick={() => void nextQuestion()}
                >
                  {questionIndex === questions.length - 1 ? "完成并查看成绩" : "下一题"}{" "}
                  <Icon name="arrowRight" size={15} />
                </motion.button>
              ) : (
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="button primary"
                  type="button"
                  onClick={submitAnswer}
                  disabled={selected === null}
                >
                  确认答案 <Icon name="arrowRight" size={15} />
                </motion.button>
              )}
            </div>
          </motion.section>
        ) : (
          <motion.section
            key="result"
            className="mt-12 text-center"
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={SPRING_SNAPPY}
          >
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-mint text-emerald">
              <Icon name="trophy" size={26} />
            </span>
            <h1 className="mt-4 mb-2 text-[26px] font-bold text-ink">
              这次测评，比上一次更稳了。
            </h1>
            <p className="m-0 text-[13.5px] text-muted">
              答对 {score} / {questions.length} 题，掌握度与诊断证据已实时更新。
            </p>

            <div className="mx-auto mt-8 flex max-w-[440px] items-center justify-around border-y border-[var(--line)] py-5">
              <div>
                <span className="block text-[11px] text-muted-light">正确率</span>
                <strong className="font-serif text-[32px] font-normal text-ink">
                  {Math.round((score / questions.length) * 100)}%
                </strong>
              </div>
              <span className="h-9 w-px bg-[var(--line)]" />
              <div>
                <span className="block text-[11px] text-muted-light">用时</span>
                <strong className="font-serif text-[32px] font-normal text-ink">
                  {formatTime(8 * 60 + 30 - timeLeft)}
                </strong>
              </div>
              <span className="h-9 w-px bg-[var(--line)]" />
              <div>
                <span className="block text-[11px] text-muted-light">掌握度</span>
                <strong className="font-serif text-[32px] font-normal text-emerald">
                  +{masteryDelta}
                </strong>
              </div>
            </div>

            <div className="mt-8 flex justify-center gap-3">
              <button
                className="button primary"
                type="button"
                onClick={() => onNavigate("report")}
              >
                查看本周学习报告 <Icon name="arrowRight" size={15} />
              </button>
              <button className="button secondary" type="button" onClick={restart}>
                再练一次
              </button>
            </div>
          </motion.section>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export interface ReportData {
  hours: number;
  minutes: number;
  completionRate: number;
  completedTasks: number;
  totalTasks: number;
  overallMastery: number;
  masteryDelta: number;
  streakDays: number;
  trendPoints: { label: string; value: number; note: string; active?: boolean }[];
  knowledgeComparison: WorkspaceDatabase["knowledgePoints"];
}

export function ReportView({
  report,
  onAskAgent,
  reportInsights,
  reportAnalyzing,
  onGenerateReportInsights,
}: {
  report: ReportData;
  onAskAgent: (prompt: string) => void;
  reportInsights?: { data: ReportInsightsOutput; modelLabel: string } | null;
  reportAnalyzing?: boolean;
  onGenerateReportInsights?: () => Promise<void>;
}) {
  const defaultIdx = Math.max(
    0,
    report.trendPoints.findIndex((p) => p.active),
  );
  const [hoveredIndex, setHoveredIndex] = useState<number>(defaultIdx);

  const minVal = 48;
  const maxVal = 82;
  const coords = report.trendPoints.map((pt, idx) => {
    const x = 48 + (idx * (736 - 48)) / Math.max(1, report.trendPoints.length - 1);
    const ratio = (pt.value - minVal) / (maxVal - minVal);
    const y = 186 - Math.max(0.05, Math.min(0.95, ratio)) * 150;
    return { ...pt, x, y };
  });

  const lineD = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const areaD =
    coords.length > 0
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} 200 L ${coords[0].x.toFixed(1)} 200 Z`
      : "";
  const activePoint = coords[hoveredIndex] ?? coords[defaultIdx];

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Editorial Magazine Weekly Review Header */}
      <motion.header
        className="flex flex-col justify-between gap-4 border-b border-[var(--line)] pb-6 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div>
          <div className="eyebrow">
            学习报告 · 实时统计
          </div>
          <h1 className="m-0 text-[clamp(26px,2.8vw,34px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            {report.overallMastery > 0
              ? `当前综合掌握度 ${report.overallMastery}%，继续保持节奏。`
              : "暂无学习数据，开始练习后将实时生成报告。"}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {onGenerateReportInsights && (
            <button
              className="button primary compact"
              type="button"
              disabled={reportAnalyzing}
              onClick={() => void onGenerateReportInsights()}
            >
              <Icon name="sparkles" size={14} />{" "}
              {reportAnalyzing ? "解读中…" : "AI 周报深度解读"}
            </button>
          )}
          <button
            className="button secondary compact"
            type="button"
            onClick={() => onAskAgent("请帮我总结本周学习报告，并给出下周建议")}
          >
            <Icon name="message" size={14} /> 伴学追问
          </button>
        </div>
      </motion.header>

      {reportInsights && (
        <motion.section
          className="mt-6 rounded-[16px] border border-[var(--line-tint)] bg-surface-tint p-5"
          variants={staggerItem}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald">
              <Icon name="sparkles" size={13} /> 周报结构化解读 · {reportInsights.modelLabel}
            </span>
            <span className="rounded-full border border-[var(--line-tint)] bg-paper px-2.5 py-0.5 text-[11px] font-medium text-emerald">
              趋势：{reportInsights.data.masteryTrend}
            </span>
          </div>
          <p className="mt-2 mb-3 text-[14px] leading-[1.6] font-medium text-ink">
            {reportInsights.data.periodSummary}
          </p>
          <div className="grid gap-3 text-[12.5px] leading-[1.6] md:grid-cols-2">
            <div className="rounded-[12px] border border-line bg-paper p-3.5">
              <span className="font-semibold text-emerald">本周亮点</span>
              <p className="mt-1 mb-0 text-ink-soft">{reportInsights.data.keyWin}</p>
            </div>
            <div className="rounded-[12px] border border-line bg-paper p-3.5">
              <span className="font-semibold text-orange">风险预警</span>
              <p className="mt-1 mb-0 text-ink-soft">{reportInsights.data.riskAlert}</p>
            </div>
          </div>
          <div className="mt-3 grid gap-2.5 md:grid-cols-3">
            {reportInsights.data.nextWeekFocus.map((item, idx) => (
              <div
                key={`${item.topic}-${idx}`}
                className="rounded-[12px] border border-line bg-paper p-3 text-[12.5px]"
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-ink">{item.topic}</strong>
                  <span className="font-mono text-[11px] text-emerald">
                    {item.suggestedMinutes}m
                  </span>
                </div>
                <p className="mt-1 mb-0 text-muted">{item.goal}</p>
              </div>
            ))}
          </div>
        </motion.section>
      )}

      {/* Pure Editorial Metrics Band — Hairline Divided, Zero Cards */}
      <motion.section
        className="grid grid-cols-2 gap-6 border-b border-[var(--line)] py-6 lg:grid-cols-4"
        variants={staggerItem}
      >
        <div>
          <span className="text-[12px] text-muted">本周投入</span>
          <strong className="mt-1 block font-serif text-[34px] leading-none font-normal text-ink tabular-nums">
            {report.hours}
            <small className="font-sans text-[13px] text-muted">h</small> {report.minutes}
            <small className="font-sans text-[13px] text-muted">m</small>
          </strong>
          <span className="mt-1.5 block text-[11.5px] text-muted">累计专注时长</span>
        </div>
        <div className="lg:border-l lg:border-[var(--line)] lg:pl-6">
          <span className="text-[12px] text-muted">今日任务完成率</span>
          <strong className="mt-1 block font-serif text-[34px] leading-none font-normal text-ink tabular-nums">
            {report.completionRate}
            <small className="font-sans text-[13px] text-muted">%</small>
          </strong>
          <span className="mt-1.5 block text-[11.5px] text-muted">
            已完成 {report.completedTasks} / {report.totalTasks} 项
          </span>
        </div>
        <div className="lg:border-l lg:border-[var(--line)] lg:pl-6">
          <span className="text-[12px] text-muted">综合掌握度</span>
          <strong className="mt-1 block font-serif text-[34px] leading-none font-normal text-emerald tabular-nums">
            {report.overallMastery}
            <small className="font-sans text-[13px] text-muted">/100</small>
          </strong>
          <span className="mt-1.5 block text-[11.5px] text-emerald">
            本周 {report.masteryDelta >= 0 ? "+" : ""}
            {report.masteryDelta} 分
          </span>
        </div>
        <div className="lg:border-l lg:border-[var(--line)] lg:pl-6">
          <span className="text-[12px] text-muted">连续学习</span>
          <strong className="mt-1 block font-serif text-[34px] leading-none font-normal text-ink tabular-nums">
            {report.streakDays}
            <small className="font-sans text-[13px] text-muted">天</small>
          </strong>
          <span className="mt-1.5 block text-[11.5px] text-muted">距个人纪录差 3 天</span>
        </div>
      </motion.section>

      {/* Open Full-Width Trend Canvas */}
      <motion.section className="border-b border-[var(--line)] py-7" variants={staggerItem}>
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <span className="section-kicker">掌握度曲线</span>
            <div className="mt-1 flex items-baseline gap-3">
              <strong className="font-serif text-[32px] leading-none font-normal text-ink tabular-nums">
                {activePoint?.value ?? report.overallMastery}
              </strong>
              <span className="text-[13px] text-muted">
                {activePoint?.label} · {activePoint?.note ?? "当前掌握度"}
              </span>
            </div>
          </div>
          <span className="text-[11.5px] text-muted-light">悬停或点击节点查看每日突破</span>
        </div>

        <div className="mt-3 w-full">
          <svg
            className="h-auto w-full"
            viewBox="0 0 760 228"
            role="img"
            aria-label="本周知识掌握度趋势图"
          >
            <defs>
              <linearGradient id="reportAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--emerald)" stopOpacity="0.22" />
                <stop offset="100%" stopColor="var(--emerald)" stopOpacity="0" />
              </linearGradient>
            </defs>
            <g stroke="var(--line)" strokeWidth="1">
              <line x1="48" y1="38" x2="736" y2="38" />
              <line x1="48" y1="90" x2="736" y2="90" />
              <line x1="48" y1="142" x2="736" y2="142" />
              <line x1="48" y1="194" x2="736" y2="194" />
            </g>
            <g fill="var(--muted)" fontSize="11" fontFamily="var(--font-mono)">
              <text x="14" y="42">78</text>
              <text x="14" y="94">68</text>
              <text x="14" y="146">58</text>
              <text x="14" y="198">48</text>
            </g>
            <path
              d="M48 82 H736"
              fill="none"
              stroke="var(--line-strong)"
              strokeWidth="1.2"
              strokeDasharray="4 4"
            />
            <motion.path
              d={areaD}
              fill="url(#reportAreaGrad)"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.6 }}
            />
            <motion.path
              d={lineD}
              fill="none"
              stroke="var(--emerald)"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: 1 }}
              transition={{ duration: 0.9, ease: EASE_EDITORIAL }}
            />
            {coords.map((pt, idx) => (
              <g
                key={pt.label}
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${pt.label}：掌握度 ${pt.value} 分，${pt.note}`}
                onMouseEnter={() => setHoveredIndex(idx)}
                onFocus={() => setHoveredIndex(idx)}
                onClick={() => setHoveredIndex(idx)}
              >
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={hoveredIndex === idx ? 5.5 : 3.5}
                  fill={hoveredIndex === idx ? "var(--ink)" : "var(--paper)"}
                  stroke="var(--emerald)"
                  strokeWidth={hoveredIndex === idx ? 2.5 : 2}
                />
              </g>
            ))}
            <g fill="var(--muted)" fontSize="11.5">
              {coords.map((pt) => (
                <text key={pt.label} x={pt.x} y="220" textAnchor="middle">
                  {pt.label}
                </text>
              ))}
            </g>
          </svg>
        </div>
      </motion.section>

      {/* Bottom Open Two-Column Split: Knowledge Delta | Next Week Action */}
      <motion.section
        className="mt-7 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.25fr)_1px_minmax(280px,0.85fr)]"
        variants={staggerItem}
      >
        <div>
          <div className="flex items-baseline justify-between">
            <h3 className="m-0 text-[15px] font-bold text-ink">各知识点本周增幅</h3>
            <button
              className="text-button"
              type="button"
              onClick={() => onAskAgent("帮我分析本周知识点掌握度变化的原因")}
            >
              分析原因 <Icon name="arrowRight" size={13} />
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-3.5">
            {report.knowledgeComparison.map((item) => {
              const delta = Math.max(0, item.score - item.previousScore);
              return (
                <div
                  className="grid grid-cols-[120px_minmax(0,1fr)_40px_40px] items-center gap-3 text-[12.5px]"
                  key={item.id}
                >
                  <span className="truncate font-medium text-ink">{item.name}</span>
                  <div className="relative h-1.5 overflow-hidden rounded-full bg-surface-hover">
                    <motion.i
                      className="absolute top-0 left-0 block h-full bg-mint-deep"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.previousScore}%` }}
                      transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                    />
                    <motion.i
                      className={`absolute top-0 block h-full ${TONE_BAR[item.tone] ?? TONE_BAR.strong}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${delta}%` }}
                      style={{ left: `${item.previousScore}%` }}
                      transition={{ duration: 0.7, delay: 0.12, ease: EASE_EDITORIAL }}
                    />
                  </div>
                  <span className="text-right font-mono text-[11.5px] font-semibold text-emerald">
                    +{delta}
                  </span>
                  <strong className="text-right font-mono text-[12.5px] text-ink">
                    {item.score}%
                  </strong>
                </div>
              );
            })}
          </div>
        </div>

        <div className="hidden bg-[var(--line)] lg:block" />

        <div className="flex flex-col justify-between">
          <div>
            <span className="text-[11.5px] font-semibold text-emerald">下一步建议</span>
            <h3 className="mt-1.5 mb-2 text-[18px] leading-[1.35] font-bold text-ink">
              {report.knowledgeComparison.length > 0
                ? "针对薄弱知识点安排一次迁移测评。"
                : "先制定学习计划或上传资料，开启第一轮诊断。"}
            </h3>
            <p className="m-0 text-[13px] leading-[1.65] text-muted">
              {report.knowledgeComparison.length > 0
                ? "结合已有掌握度数据，建议优先对薄弱项进行变式练习，并让伴学智能体总结复盘。"
                : "完成学习任务、资料解析或自适应测评后，这里会生成你的个性化复盘建议。"}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              className="button primary compact"
              type="button"
              onClick={() => onAskAgent("根据我当前的学习情况，给我出 2 道针对性练习题")}
            >
              生成针对性练习 <Icon name="arrowRight" size={14} />
            </button>
            <button
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("详细解读我本周的学习报告")}
            >
              展开周报全文
            </button>
          </div>
        </div>
      </motion.section>
    </motion.div>
  );
}
