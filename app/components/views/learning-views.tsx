"use client";

import { type ChangeEvent, type DragEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { AssessmentQuestion, ViewId, WorkspaceDatabase } from "@/lib/types";
import { useUIStore } from "@/store";
import {
  EASE_EDITORIAL,
  PageHeader,
  SPRING_SNAPPY,
  staggerContainer,
  staggerItem,
} from "../motion-primitives";
import { Icon } from "../ui-icon";

const TONE_BADGE: Record<string, string> = {
  strong: "bg-[#e7f4ec] text-[#24663f]",
  growing: "bg-[#fcf3df] text-[#966519]",
  weak: "bg-[#fdeee9] text-[#b84c35]",
  new: "bg-[#f0f3ee] text-[#66746b]",
};

const TONE_BAR: Record<string, string> = {
  strong: "bg-[#2c7a4b]",
  growing: "bg-[#d69e2e]",
  weak: "bg-[#df744a]",
  new: "bg-[#b9c4bc]",
};

export function DiagnosisView({
  db,
  overallMastery,
  onNavigate,
  onAskAgent,
  onSubmitQuickCheck,
}: {
  db: WorkspaceDatabase;
  overallMastery: number;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onSubmitQuickCheck: (answer: number) => Promise<void>;
}) {
  const [selected, setSelected] = useState<number | null>(db.diagnosisCheck.answer);
  const submitted = db.diagnosisCheck.submitted;
  const correctAnswer = 1;
  const latestFail = db.evidence.find((e) => e.outcome === "fail") ?? db.evidence[0];

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="实时学情诊断 · 证据驱动"
        title="先看清会什么，再决定学什么"
        description="每一项掌握度结论都关联具体作答与学习行为证据，支持随时验证并刷新置信度。"
        actions={
          <>
            <span className="status-chip complete">
              <i className="h-[6px] w-[6px] rounded-full bg-emerald" /> 诊断已完成
            </span>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("根据我的诊断报告，重新分析我的薄弱点")}
            >
              <Icon name="refresh" size={14} /> AI 复核诊断
            </motion.button>
          </>
        }
      />

      <motion.div
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="card p-5">
          <div className="card-heading">
            <div>
              <span className="section-kicker">掌握图谱</span>
              <h3>Java 与 Spring Boot 知识点掌握</h3>
            </div>
            <div className="flex items-baseline gap-0.5 tabular-nums">
              <strong className="font-serif text-[28px] leading-none font-normal text-forest">
                {overallMastery}
              </strong>
              <span className="text-[12px] font-medium text-muted-light">/100</span>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-4 rounded-[14px] border border-[#dce7df] bg-[#f4faf6] p-4">
            <div
              className="flex h-[70px] w-[70px] flex-none flex-col items-center justify-center rounded-full"
              style={{
                background: `radial-gradient(circle at center, #ffffff 59%, transparent 60%), conic-gradient(#2c7a4b 0 ${overallMastery}%, #dce8df ${overallMastery}% 100%)`,
              }}
            >
              <span className="text-[10px] font-medium text-muted-light">整体</span>
              <strong className="font-serif text-[20px] leading-none font-normal text-forest tabular-nums">
                {overallMastery}
              </strong>
            </div>
            <div className="min-w-0 flex-1">
              <strong className="block text-[13.5px] font-semibold text-ink">
                基础概念已建立，实践迁移证据仍需补强
              </strong>
              <p className="mt-1 mb-0 text-[12px] leading-[1.55] text-muted">
                优先修复「依赖注入方式」和「Bean 生命周期」，再顺次推进配置管理与 AOP 基础。
              </p>
            </div>
            <span className="hidden flex-none rounded-[8px] bg-[#e3f3e8] px-2.5 py-1 text-[11.5px] font-semibold text-emerald sm:inline-flex">
              +6 本周
            </span>
          </div>

          <div className="mt-4 flex flex-col gap-3.5">
            {db.knowledgePoints.map((point, index) => (
              <div
                className="rounded-[12px] border border-[#edf1eb] bg-[#fbfcf9] p-3.5"
                key={point.id}
              >
                <div className="flex items-center gap-2">
                  <span className={`knowledge-dot ${point.tone}`} />
                  <strong className="text-[13.5px] font-semibold text-ink">{point.name}</strong>
                  <span
                    className={`rounded-[6px] px-2 py-[2px] text-[10.5px] font-semibold ${TONE_BADGE[point.tone] ?? TONE_BADGE.new}`}
                  >
                    {point.status}
                  </span>
                  <strong className="ml-auto font-mono text-[12.5px] font-semibold text-ink tabular-nums">
                    {point.score > 0 ? `${point.score}%` : "—"}
                  </strong>
                </div>
                <div className="mt-2 h-[6px] overflow-hidden rounded-full bg-[#e8ede7]">
                  <motion.i
                    className={`block h-full rounded-[inherit] ${TONE_BAR[point.tone] ?? TONE_BAR.new}`}
                    initial={{ width: 0 }}
                    animate={{ width: `${point.score}%` }}
                    transition={{
                      duration: 0.72,
                      delay: 0.06 + index * 0.05,
                      ease: EASE_EDITORIAL,
                    }}
                  />
                </div>
                <p className="mt-2 mb-0 text-[12px] leading-[1.55] text-muted">{point.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[var(--line)] pt-4">
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              onClick={() => onNavigate("plan")}
            >
              查看补救计划 <Icon name="arrowRight" size={14} />
            </motion.button>
            <button
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("帮我解释诊断报告中依赖注入薄弱的具体证据")}
            >
              查看判定依据
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">证据链</span>
                <h3>薄弱点证据</h3>
              </div>
              <span className="duration-badge">{db.evidence.length} 条</span>
            </div>
            {latestFail && (
              <div className="mt-3.5 flex items-start gap-2.5 rounded-[12px] border border-[#f2d6cc] bg-[#fdf5f2] p-3.5">
                <span className="mt-0.5 grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-[#fbe5dc] text-orange">
                  <Icon name="alert" size={16} />
                </span>
                <div className="min-w-0">
                  <small className="block text-[11px] font-semibold text-[#a84a31]">
                    {latestFail.knowledgePointName} · 关键证据
                  </small>
                  <p className="mt-1 mb-0 text-[12.5px] leading-[1.55] text-ink-soft">
                    {latestFail.detail}
                  </p>
                </div>
              </div>
            )}
            <div className="mt-4 flex flex-col gap-2.5">
              {db.evidence.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="flex items-start gap-2.5 text-[12.5px] leading-[1.45]"
                >
                  <i
                    className={`mt-1.5 h-2 w-2 flex-none rounded-full ${
                      item.outcome === "fail" ? "bg-orange" : "bg-emerald"
                    }`}
                  />
                  <span className="w-12 flex-none text-[11.5px] text-muted-light">
                    {item.timeLabel}
                  </span>
                  <strong className="font-medium text-ink-soft">{item.summary}</strong>
                </div>
              ))}
            </div>
            <button
              className="text-button mt-4"
              type="button"
              onClick={() => onAskAgent("我想查看依赖注入薄弱点的完整证据记录")}
            >
              查看完整证据 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>

          <section className="flex items-center gap-3.5 rounded-[var(--radius-lg)] bg-[linear-gradient(135deg,#183022,#234230)] p-5 text-[#f4f8f0] shadow-forest">
            <span className="font-serif text-[28px] leading-none text-lime opacity-90">01</span>
            <div className="min-w-0 flex-1">
              <small className="text-[11px] font-semibold text-lime">建议从这里开始</small>
              <h3 className="mt-1 mb-1 text-[15px] leading-[1.35] font-bold">
                用「必需 / 可选」二分法重新判断依赖
              </h3>
              <p className="m-0 text-[12px] text-[rgba(240,247,237,0.72)]">
                预计 18 分钟 · 2 个示例 + 3 道变式题
              </p>
            </div>
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              className="grid h-9 w-9 flex-none place-items-center rounded-full border-0 bg-lime text-forest"
              onClick={() => onNavigate("tutor")}
              aria-label="开始建议学习"
            >
              <Icon name="arrowRight" size={16} />
            </motion.button>
          </section>
        </div>
      </motion.div>

      <motion.section
        className="card mt-4 grid grid-cols-1 gap-6 p-6 lg:grid-cols-[minmax(240px,0.75fr)_minmax(0,1.25fr)]"
        variants={staggerItem}
      >
        <div className="flex flex-col justify-between">
          <div>
            <span className="eyebrow">
              <span />
              验证一下
            </span>
            <h3 className="m-0 text-[19px] font-bold text-ink">2 分钟快速检查</h3>
            <p className="mt-2 mb-0 text-[13px] leading-[1.6] text-muted">
              提交后系统将实时更新你的「依赖注入方式」掌握度并写入证据链。
            </p>
          </div>
          <span className="mt-4 inline-block font-mono text-[11px] font-semibold tracking-[0.08em] text-muted-light">
            QUICK CHECK · 01
          </span>
        </div>

        <div>
          <p className="m-0 text-[15px] leading-[1.55] font-semibold text-ink">
            如果一个类必须依赖另一个 Bean 才能正常工作，下面哪种注入方式更合适？
          </p>
          <div className="mt-3.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {["字段注入", "构造器注入", "Setter 注入", "方法注入"].map((option, index) => {
              const chosen = submitted ? db.diagnosisCheck.answer : selected;
              const isSelected = chosen === index;
              const isCorrect = submitted && index === correctAnswer;
              const isWrong = submitted && chosen === index && index !== correctAnswer;
              return (
                <motion.button
                  key={option}
                  whileTap={!submitted ? { scale: 0.985 } : undefined}
                  className={`flex items-center gap-2.5 rounded-[12px] border px-3.5 py-3 text-left text-[13.5px] font-medium transition-all duration-150 ${
                    isCorrect
                      ? "border-[#8ecba1] bg-[#eef8f1] font-semibold text-[#1f5c37]"
                      : isWrong
                        ? "border-[#ebada2] bg-[#fdf2f0] text-[#a33d2e]"
                        : isSelected
                          ? "border-forest bg-[#f2f7f3] font-semibold text-forest"
                          : "border-[var(--line)] bg-white text-ink-soft hover:border-[var(--line-strong)] hover:bg-[#f9faf7]"
                  }`}
                  type="button"
                  onClick={() => !submitted && setSelected(index)}
                  disabled={submitted}
                >
                  <span
                    className={`grid h-6 w-6 flex-none place-items-center rounded-[7px] font-mono text-[11.5px] font-bold ${
                      isCorrect
                        ? "bg-emerald text-white"
                        : isWrong
                          ? "bg-red text-white"
                          : isSelected
                            ? "bg-forest text-lime"
                            : "bg-[#f1f4ee] text-muted"
                    }`}
                  >
                    {String.fromCharCode(65 + index)}
                  </span>
                  <span>{option}</span>
                </motion.button>
              );
            })}
          </div>
          {submitted ? (
            <motion.div
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`answer-feedback ${db.diagnosisCheck.correct ? "success" : "review"}`}
            >
              <Icon
                name={db.diagnosisCheck.correct ? "checkCircle" : "lightbulb"}
                size={18}
              />
              <div>
                <strong>
                  {db.diagnosisCheck.correct
                    ? "判断正确，掌握度与诊断置信度已同步提升。"
                    : "还差一步：必需依赖优先使用构造器注入。"}
                </strong>
                <p>构造器会强制在对象创建时提供必需依赖，避免运行期出现空指针。</p>
              </div>
            </motion.div>
          ) : (
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact mt-4"
              type="button"
              onClick={() => selected !== null && onSubmitQuickCheck(selected)}
              disabled={selected === null}
            >
              提交答案 <Icon name="arrowRight" size={14} />
            </motion.button>
          )}
        </div>
      </motion.section>
    </motion.div>
  );
}

type TutorTab = "explain" | "code" | "check";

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

function renderHighlightedLine(line: string) {
  if (line.trim().startsWith("@")) {
    return <span className="text-[#c7ee7a]">{line}</span>;
  }
  const tokens = line.split(
    /(\b(?:public|class|return|new)\b|\b(?:CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)\b)/g,
  );
  return tokens.map((part, idx) => {
    if (/^(public|class|return|new)$/.test(part)) {
      return (
        <span key={idx} className="text-[#8ad4a4]">
          {part}
        </span>
      );
    }
    if (/^(CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)$/.test(part)) {
      return (
        <span key={idx} className="text-[#f3d18a]">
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
  onSubmitTutorCheck,
  onQueueReview,
}: {
  db: WorkspaceDatabase;
  notify: (message: string) => void;
  onNavigate: (view: ViewId) => void;
  onSubmitTutorCheck: (answer: number) => Promise<void>;
  onQueueReview: () => Promise<void>;
}) {
  const tab = useUIStore((s) => s.activeTutorTab);
  const setTab = useUIStore((s) => s.setActiveTutorTab);
  const [selected, setSelected] = useState<number | null>(db.tutor.understandingAnswer);
  const checked = db.tutor.understandingChecked;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(CODE_SAMPLE);
      notify("代码已复制到剪贴板");
    } catch {
      notify("复制失败，请手动选择代码");
    }
  };

  const tabs: { id: TutorTab; label: string; icon: "lightbulb" | "code" | "checkCircle" }[] = [
    { id: "explain", label: "分步讲解", icon: "lightbulb" },
    { id: "code", label: "示例代码", icon: "code" },
    { id: "check", label: "理解检查", icon: "checkCircle" },
  ];

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="当前任务 · 依赖注入"
        title="把「构造器注入」真正讲明白"
        description="AI 已结合当前任务、昨天的错题和已上传的 2 份资料生成这节结构化辅导。"
        actions={
          <span className="status-chip complete">
            <Icon name="sparkles" size={14} /> 已核对 {Math.min(2, db.materials.length)} 份资料
          </span>
        }
      />

      <motion.div
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.75fr)]"
        variants={staggerItem}
      >
        <section className="card overflow-hidden">
          <div
            className="flex gap-1 border-b border-[var(--line)] bg-[#f8faf6] p-2"
            role="tablist"
            aria-label="辅导内容"
          >
            {tabs.map((item) => {
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  className={`relative flex flex-1 items-center justify-center rounded-[10px] border-0 bg-transparent px-3 py-2 text-[13px] font-semibold transition-colors duration-150 ${
                    isActive ? "text-forest" : "text-muted hover:text-ink"
                  }`}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setTab(item.id)}
                >
                  {isActive && (
                    <motion.span
                      layoutId="tutor-tab-pill"
                      className="absolute inset-0 z-0 rounded-[10px] border border-[var(--line)] bg-white shadow-xs"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-[1] flex items-center gap-1.5">
                    <Icon name={item.icon} size={15} /> {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="p-6">
            <AnimatePresence mode="wait">
              {tab === "explain" && (
                <motion.div
                  key="tab-explain"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                >
                  <div className="flex items-start gap-4 rounded-[15px] border border-[#dce8df] bg-[#f4faf6] p-4">
                    <span className="font-serif text-[30px] leading-none text-emerald">01</span>
                    <div>
                      <span className="section-kicker">核心直觉</span>
                      <h2 className="mt-1 mb-1.5 text-[18px] leading-[1.35] font-bold text-ink">
                        构造器注入，把依赖从「藏起来」变成「写在门口」。
                      </h2>
                      <p className="m-0 text-[13px] leading-[1.65] text-ink-soft">
                        如果一个对象没有某个依赖就无法工作，就应该在创建它时明确要求这个依赖。Spring 容器会在构造对象前准备好并传入它。
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 flex flex-col gap-4">
                    <article className="flex items-start gap-3.5 rounded-[14px] border border-[var(--line)] bg-[#fbfcf9] p-4">
                      <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-forest font-mono text-[12px] font-bold text-lime">
                        1
                      </span>
                      <div>
                        <small className="text-[11px] font-semibold text-muted-light">
                          为什么需要
                        </small>
                        <h3 className="mt-0.5 mb-1 text-[15px] font-bold text-ink">
                          让「缺失依赖」在启动期提前暴露
                        </h3>
                        <p className="m-0 text-[13px] leading-[1.65] text-muted">
                          字段注入可能让对象先创建成功，直到调用方法才抛出空指针。构造器注入会在应用启动时立即失败，问题更早、更清晰。
                        </p>
                      </div>
                    </article>

                    <article className="flex items-start gap-3.5 rounded-[14px] border border-[var(--line)] bg-[#fbfcf9] p-4">
                      <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-forest font-mono text-[12px] font-bold text-lime">
                        2
                      </span>
                      <div>
                        <small className="text-[11px] font-semibold text-muted-light">
                          怎么判断
                        </small>
                        <h3 className="mt-0.5 mb-1 text-[15px] font-bold text-ink">
                          先问：它是必需品还是可选项？
                        </h3>
                        <p className="m-0 text-[13px] leading-[1.65] text-muted">
                          必需依赖优先使用构造器注入（并搭配 final 字段）；可选依赖再考虑 Setter 注入。字段注入虽然短，但隐藏了真实依赖。
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#e6f4ea] px-2.5 py-1 text-[12px] font-semibold text-[#23633d]">
                            <i className="h-1.5 w-1.5 rounded-full bg-emerald" /> 必需 → 构造器注入
                          </span>
                          <span className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#fcf2df] px-2.5 py-1 text-[12px] font-semibold text-[#8f5b19]">
                            <i className="h-1.5 w-1.5 rounded-full bg-amber" /> 可选 → Setter 注入
                          </span>
                        </div>
                      </div>
                    </article>

                    <article className="flex items-start gap-3.5 rounded-[14px] border border-[var(--line)] bg-[#fbfcf9] p-4">
                      <span className="grid h-7 w-7 flex-none place-items-center rounded-full bg-forest font-mono text-[12px] font-bold text-lime">
                        3
                      </span>
                      <div>
                        <small className="text-[11px] font-semibold text-muted-light">
                          迁移到代码
                        </small>
                        <h3 className="mt-0.5 mb-1 text-[15px] font-bold text-ink">
                          在 CoffeeMaker 中观察容器装配
                        </h3>
                        <p className="m-0 text-[13px] leading-[1.65] text-muted">
                          把 CoffeeBean 写进 CoffeeMaker 的构造参数，观察 Spring 如何先准备 Bean 再调用构造器。
                        </p>
                        <button
                          className="text-button mt-2.5"
                          type="button"
                          onClick={() => setTab("code")}
                        >
                          查看对应的 Java 代码 <Icon name="arrowRight" size={14} />
                        </button>
                      </div>
                    </article>
                  </div>

                  <div className="mt-4 flex items-center gap-2 rounded-[11px] bg-[#f4f6f1] px-3.5 py-2.5 text-[12px] text-muted">
                    <Icon name="info" size={15} />
                    <span>
                      这不是唯一写法。BeanFactory、ApplicationContext 与循环依赖处理会在后续任务中展开。
                    </span>
                  </div>
                </motion.div>
              )}

              {tab === "code" && (
                <motion.div
                  key="tab-code"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <span className="section-kicker">最小代码示范</span>
                      <h2 className="mt-1 mb-1 text-[18px] font-bold text-ink">
                        把依赖写进构造参数
                      </h2>
                      <p className="m-0 text-[13px] text-muted">
                        下面是一个最小化的 Spring Boot 配置示例，注意 CoffeeMaker 的构造器签名。
                      </p>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      className="button secondary compact"
                      type="button"
                      onClick={copyCode}
                    >
                      <Icon name="copy" size={14} /> 复制代码
                    </motion.button>
                  </div>

                  <div className="mt-4 overflow-hidden rounded-[15px] border border-[#24392b] bg-[#16241b] text-[#e8f0e9] shadow-md">
                    <div className="flex items-center justify-between border-b border-white/10 bg-white/[0.04] px-4 py-2.5 text-[12px]">
                      <div className="flex items-center gap-1.5">
                        <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
                        <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
                        <i className="h-2.5 w-2.5 rounded-full bg-white/20" />
                        <strong className="ml-2 font-mono text-[12px] font-medium text-white/90">
                          CoffeeConfig.java
                        </strong>
                      </div>
                      <span className="font-mono text-[11px] text-white/50">
                        Java 21 · Spring Boot 3
                      </span>
                    </div>
                    <div className="overflow-x-auto p-4 font-mono text-[13px] leading-[1.75]">
                      {CODE_SAMPLE.split("\n").map((line, index) => (
                        <div className="flex gap-4" key={index}>
                          <span className="w-5 flex-none text-right text-white/30 select-none">
                            {index + 1}
                          </span>
                          <span className="whitespace-pre">{renderHighlightedLine(line)}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="flex items-start gap-3 rounded-[12px] border border-[var(--line)] bg-[#fbfcf9] p-3.5">
                      <span className="font-serif text-[20px] leading-none text-emerald">01</span>
                      <div>
                        <strong className="block text-[13px] font-semibold text-ink">
                          Bean 声明
                        </strong>
                        <p className="mt-1 mb-0 text-[12px] leading-[1.55] text-muted">
                          <code className="rounded bg-[#edf2ec] px-1 py-0.5 font-mono text-[11.5px] text-forest">
                            @Bean
                          </code>{" "}
                          告诉 Spring：该方法返回的对象交由 IoC 容器统一托管。
                        </p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-[12px] border border-[var(--line)] bg-[#fbfcf9] p-3.5">
                      <span className="font-serif text-[20px] leading-none text-emerald">02</span>
                      <div>
                        <strong className="block text-[13px] font-semibold text-ink">
                          构造器参数注入
                        </strong>
                        <p className="mt-1 mb-0 text-[12px] leading-[1.55] text-muted">
                          Spring 检测到{" "}
                          <code className="rounded bg-[#edf2ec] px-1 py-0.5 font-mono text-[11.5px] text-forest">
                            CoffeeBean
                          </code>{" "}
                          参数后，会先准备该 Bean 实例，再注入构造器。
                        </p>
                      </div>
                    </div>
                  </div>

                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button primary compact mt-5"
                    type="button"
                    onClick={() => setTab("check")}
                  >
                    我理解了，去做理解检查 <Icon name="arrowRight" size={14} />
                  </motion.button>
                </motion.div>
              )}

              {tab === "check" && (
                <motion.div
                  key="tab-check"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                >
                  <span className="eyebrow">
                    <span />
                    理解检查 · 01
                  </span>
                  <h2 className="m-0 text-[19px] leading-[1.4] font-bold text-ink">
                    如果 CoffeeMaker 的奶泡机依赖是可选的，哪种方式更合适？
                  </h2>
                  <p className="mt-1.5 mb-0 text-[13px] text-muted">
                    先凭直觉判断，提交后系统会记录本次掌握证据并给出解析。
                  </p>
                  <div className="mt-4 flex flex-col gap-2.5">
                    {["字段注入", "构造器注入", "Setter 注入"].map((option, index) => {
                      const chosen = checked ? db.tutor.understandingAnswer : selected;
                      const isSelected = chosen === index;
                      const isCorrect = checked && index === 2;
                      const isWrong = checked && chosen === index && index !== 2;
                      return (
                        <motion.button
                          key={option}
                          whileTap={!checked ? { scale: 0.99 } : undefined}
                          className={`flex items-center gap-3.5 rounded-[13px] border px-4 py-3.5 text-left transition-all duration-150 ${
                            isCorrect
                              ? "border-[#8ecba1] bg-[#eef8f1]"
                              : isWrong
                                ? "border-[#ebada2] bg-[#fdf2f0]"
                                : isSelected
                                  ? "border-forest bg-[#f2f7f3]"
                                  : "border-[var(--line)] bg-white hover:border-[var(--line-strong)] hover:bg-[#f9faf7]"
                          }`}
                          type="button"
                          onClick={() => !checked && setSelected(index)}
                          disabled={checked}
                        >
                          <span
                            className={`grid h-7 w-7 flex-none place-items-center rounded-[8px] font-mono text-[12px] font-bold ${
                              isCorrect
                                ? "bg-emerald text-white"
                                : isWrong
                                  ? "bg-red text-white"
                                  : isSelected
                                    ? "bg-forest text-lime"
                                    : "bg-[#f1f4ee] text-muted"
                            }`}
                          >
                            {String.fromCharCode(65 + index)}
                          </span>
                          <div className="min-w-0 flex-1">
                            <strong className="block text-[14px] font-semibold text-ink">
                              {option}
                            </strong>
                            <small className="text-[12px] text-muted">
                              {index === 0
                                ? "代码最短，但隐藏依赖"
                                : index === 1
                                  ? "强制在创建时提供必需依赖"
                                  : "适合可选依赖，允许按需装配"}
                            </small>
                          </div>
                        </motion.button>
                      );
                    })}
                  </div>
                  {checked ? (
                    <>
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`answer-feedback ${db.tutor.understandingCorrect ? "success" : "review"}`}
                      >
                        <Icon
                          name={db.tutor.understandingCorrect ? "checkCircle" : "lightbulb"}
                          size={18}
                        />
                        <div>
                          <strong>
                            {db.tutor.understandingCorrect
                              ? "正确，你已经抓住「可选」这个关键判断点。"
                              : "再想一步：可选依赖不该强制在构造时提供。"}
                          </strong>
                          <p>
                            Setter 注入允许对象先完成创建，再按需设置可选依赖；若是必需依赖，构造器注入仍是首选。
                          </p>
                        </div>
                      </motion.div>
                      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-[var(--line)] bg-[#f8faf6] px-4 py-3 text-[12.5px] text-ink-soft">
                        <span className="flex items-center gap-2 text-emerald">
                          <Icon name="checkCircle" size={16} />
                          本次理解检查已同步至学习证据库
                        </span>
                        <button
                          type="button"
                          className="button secondary compact"
                          disabled={db.tutor.inReviewQueue}
                          onClick={onQueueReview}
                        >
                          {db.tutor.inReviewQueue ? "已在复习队列" : "加入明日复习队列"}
                        </button>
                      </div>
                    </>
                  ) : (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      className="button primary compact mt-4"
                      type="button"
                      disabled={selected === null}
                      onClick={() => selected !== null && onSubmitTutorCheck(selected)}
                    >
                      提交理解检查 <Icon name="arrowRight" size={14} />
                    </motion.button>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="card p-5">
            <span className="section-kicker">本节目标</span>
            <h3 className="mt-1 mb-3 text-[15.5px] font-bold text-ink">
              这节结束后，你应该能…
            </h3>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0 text-[13px] text-ink-soft">
              <li className="flex items-center gap-2">
                <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#e6f4ea] text-emerald">
                  <Icon name="check" size={12} />
                </span>
                清晰区分 IoC 与 DI
              </li>
              <li className="flex items-center gap-2">
                <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#e6f4ea] text-emerald">
                  <Icon name="check" size={12} />
                </span>
                解释构造器注入的核心优势
              </li>
              <li className="flex items-center gap-2">
                <span className="grid h-5 w-5 flex-none place-items-center rounded-full bg-[#e6f4ea] text-emerald">
                  <Icon name="check" size={12} />
                </span>
                准确判断必需 / 可选依赖
              </li>
            </ul>
            <div className="mt-4 flex items-center gap-1.5 border-t border-[var(--line)] pt-3 text-[12px] font-medium text-muted">
              <Icon name="clock" size={14} /> 建议用时 18 分钟
            </div>
          </section>

          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">知识来源</span>
                <h3>本次引用</h3>
              </div>
              <span className="text-muted-light">
                <Icon name="bookOpen" size={17} />
              </span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              {db.materials.slice(0, 2).map((mat) => (
                <button
                  key={mat.id}
                  type="button"
                  className="flex w-full items-center gap-2.5 rounded-[11px] border border-[var(--line)] bg-[#fbfcf9] p-2.5 text-left transition-colors duration-150 hover:border-[#c7ddc9] hover:bg-[#f3faf5]"
                  onClick={() => onNavigate("library")}
                >
                  <span
                    className={`rounded-[6px] px-2 py-1 font-mono text-[10px] font-bold ${
                      mat.format === "PDF"
                        ? "bg-[#fdeee9] text-[#b84c35]"
                        : "bg-[#e7f1fa] text-[#2c5f8a]"
                    }`}
                  >
                    {mat.format}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block truncate text-[12.5px] font-semibold text-ink">
                      {mat.name}
                    </strong>
                    <small className="block truncate text-[11px] text-muted">
                      {mat.concepts.slice(0, 2).join(" · ")} · {mat.quotePage}
                    </small>
                  </span>
                  <span className="text-muted-light">
                    <Icon name="chevronRight" size={14} />
                  </span>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-[var(--radius-lg)] bg-[linear-gradient(140deg,#183022,#234330)] p-5 text-[#f4f8f0] shadow-forest">
            <span className="text-[11px] font-semibold text-lime">接下来</span>
            <h3 className="mt-1 mb-1.5 text-[16px] leading-[1.35] font-bold">
              用 3 道自适应题验证是否真正掌握
            </h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-[rgba(240,247,237,0.74)]">
              AI 会依据你的答题结果与用时，自动调整明天的迁移练习。
            </p>
            <button
              type="button"
              className="button lime compact full mt-4"
              onClick={() => onNavigate("assessment")}
            >
              进入模拟测评 <Icon name="arrowRight" size={14} />
            </button>
          </section>
        </aside>
      </motion.div>
    </motion.div>
  );
}

export function LibraryView({
  db,
  initialSelectedId,
  notify,
  onUploadMaterials,
  onDeleteMaterial,
}: {
  db: WorkspaceDatabase;
  initialSelectedId?: string;
  notify: (message: string) => void;
  onUploadMaterials: (files: FileList | File[]) => Promise<void>;
  onDeleteMaterial: (id: string) => Promise<void>;
}) {
  const storeSelectedId = useUIStore((s) => s.selectedMaterialId);
  const setSelectedId = useUIStore((s) => s.setSelectedMaterialId);
  const selectedId = storeSelectedId || initialSelectedId || db.materials[0]?.id || "";
  const [dragActive, setDragActive] = useState(false);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selectedDocument = db.materials.find((m) => m.id === selectedId) ?? db.materials[0];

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

  const totalConcepts = db.materials.reduce((sum, m) => sum + m.concepts.length, 0);

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow={`知识来源 · ${db.materials.length} 份已索引`}
        title="把资料变成可学习、可引用的知识"
        description="上传课程讲义或技术文档后，系统会自动解析知识点、建立原文页码定位，并注入 AI 答疑上下文。"
        actions={
          <>
            <span className="status-chip complete">
              <i className="h-[6px] w-[6px] rounded-full bg-emerald" /> 解析服务在线
            </span>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon name="upload" size={14} /> {uploading ? "解析中…" : "上传资料"}
            </motion.button>
          </>
        }
      />

      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".pdf,.doc,.docx,.md,.txt"
        multiple
        onChange={handleFileChange}
      />

      <motion.div
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="flex flex-col gap-4">
          <div
            className={`flex flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed p-6 text-center transition-colors duration-150 ${
              dragActive
                ? "border-emerald bg-[#edf7f0]"
                : "border-[#d4ddd4] bg-[#fbfcf9] hover:border-[#b7cbbd]"
            }`}
            onDragEnter={(event) => {
              event.preventDefault();
              setDragActive(true);
            }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => {
              event.preventDefault();
              setDragActive(false);
            }}
            onDrop={handleDrop}
          >
            <div className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#e6f3ea] text-emerald">
              <Icon name="upload" size={22} />
            </div>
            <h3 className="mt-3 mb-1 text-[15.5px] font-bold text-ink">
              拖入资料，自动解析知识点
            </h3>
            <p className="m-0 text-[12.5px] text-muted">
              支持 PDF、DOCX、Markdown，单文件上限 50 MB，实时建立引用索引
            </p>
            <button
              className="button secondary compact mt-3.5"
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              选择本地文件
            </button>
            <div className="mt-3.5 flex items-center gap-1.5 text-[11.5px] text-muted-light">
              <Icon name="lock" size={13} /> 资料仅用于你的个人学习服务，不进入公共训练集
            </div>
          </div>

          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">已入库资料</span>
                <h3>我的资料库</h3>
              </div>
              <span className="duration-badge">{db.materials.length} 份资料</span>
            </div>

            <div className="mt-3.5 flex flex-col gap-1.5">
              <AnimatePresence initial={false}>
                {db.materials.map((doc) => {
                  const isSelected = selectedDocument?.id === doc.id;
                  return (
                    <motion.div
                      key={doc.id}
                      layout
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, height: 0 }}
                      className={`flex cursor-pointer items-center gap-3 rounded-[12px] border px-3.5 py-3 transition-colors duration-150 ${
                        isSelected
                          ? "border-[#bfe0c9] bg-[#f2faf4]"
                          : "border-transparent bg-transparent hover:bg-[#f7f9f5]"
                      }`}
                      onClick={() => setSelectedId(doc.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setSelectedId(doc.id);
                      }}
                    >
                      <span
                        className={`rounded-[7px] px-2 py-1 font-mono text-[10.5px] font-bold ${
                          doc.format === "PDF"
                            ? "bg-[#fdeee9] text-[#b84c35]"
                            : doc.format === "MD"
                              ? "bg-[#eeecf9] text-[#5c4b8f]"
                              : "bg-[#e7f1fa] text-[#2c5f8a]"
                        }`}
                      >
                        {doc.format}
                      </span>
                      <span className="min-w-0 flex-1">
                        <strong className="block truncate text-[13.5px] font-semibold text-ink">
                          {doc.name}
                        </strong>
                        <small className="text-[11.5px] text-muted">
                          {doc.size} · {doc.pages} · {doc.uploadedAt}
                        </small>
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#e8f5ec] px-2.5 py-0.5 text-[11px] font-semibold text-emerald">
                        <Icon name="check" size={12} /> 已解析
                      </span>
                      {db.materials.length > 1 && (
                        <button
                          type="button"
                          className="delete-task-btn"
                          aria-label={`删除 ${doc.name}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            void onDeleteMaterial(doc.id);
                          }}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      )}
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          </section>
        </section>

        <aside className="flex flex-col gap-4">
          {selectedDocument && (
            <>
              <section className="card border-[#d4e5d9] bg-[linear-gradient(155deg,#f4fbf6,#edf6f0)] p-5">
                <div className="flex items-center gap-2.5">
                  <span className="ai-badge">
                    <Icon name="sparkles" size={15} />
                  </span>
                  <div>
                    <small className="block text-[11px] font-semibold text-muted">AI 知识提取</small>
                    <h3 className="m-0 text-[15.5px] font-bold text-ink">
                      已建立 {selectedDocument.concepts.length} 个关联知识点
                    </h3>
                  </div>
                </div>
                <div className="mt-3 rounded-[10px] border border-[#d6e4d9] bg-white/80 px-3 py-2 text-[12.5px] font-semibold text-ink">
                  {selectedDocument.name}
                </div>
                <div className="mt-3.5 flex items-center justify-between text-[12px]">
                  <span className="text-muted">大纲覆盖率</span>
                  <strong className="font-mono font-bold text-forest">
                    {selectedDocument.coverage}%
                  </strong>
                </div>
                <div className="mt-1.5 h-[6px] overflow-hidden rounded-full bg-[#dce7df]">
                  <motion.i
                    key={selectedDocument.id}
                    className="block h-full rounded-[inherit] bg-emerald"
                    initial={{ width: 0 }}
                    animate={{ width: `${selectedDocument.coverage}%` }}
                    transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                  />
                </div>
                <div className="mt-3.5 flex flex-wrap gap-1.5">
                  {selectedDocument.concepts.map((concept, index) => (
                    <span
                      key={concept}
                      className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d6e4d9] bg-white px-2.5 py-1 text-[11.5px] font-medium text-ink-soft"
                    >
                      <i
                        className={`h-1.5 w-1.5 rounded-full ${
                          index === 1 ? "bg-amber" : "bg-emerald"
                        }`}
                      />
                      {concept}
                    </span>
                  ))}
                </div>
                <div className="mt-3.5 flex items-start gap-2 rounded-[11px] border border-[#d6e4d9] bg-white/75 p-3 text-[12px] leading-[1.55] text-ink-soft">
                  <span className="mt-0.5 text-emerald">
                    <Icon name="lightbulb" size={14} />
                  </span>
                  <p className="m-0">
                    <strong className="text-ink">已映射到当前学习计划</strong>
                    <br />「{selectedDocument.concepts[0]}」已关联至今日与本周核心任务。
                  </p>
                </div>
              </section>

              <section className="card p-5">
                <div className="card-heading items-center">
                  <div>
                    <span className="section-kicker">原文引用</span>
                    <h3>可追溯原文片段</h3>
                  </div>
                  <span className="duration-badge font-mono">{selectedDocument.quotePage}</span>
                </div>
                <blockquote className="my-3.5 rounded-[12px] border-l-[3px] border-emerald bg-[#f7faf7] px-3.5 py-3 text-[13px] leading-[1.65] text-ink-soft">
                  “{selectedDocument.quote}”
                </blockquote>
                <div className="flex items-center gap-1.5 text-[12px] text-muted">
                  <Icon name="file" size={14} />
                  <span className="truncate">{selectedDocument.name}</span>
                </div>
                <button
                  className="text-button mt-3"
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
                  复制引用出处 <Icon name="copy" size={13} />
                </button>
              </section>
            </>
          )}

          <section className="card flex items-center justify-between gap-4 p-4">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[#e6f3ea] text-emerald">
                <Icon name="layers" size={18} />
              </span>
              <div>
                <strong className="block font-serif text-[20px] leading-none font-normal text-ink">
                  {db.materials.length} 份
                </strong>
                <span className="text-[11.5px] text-muted">资料已入库</span>
              </div>
            </div>
            <div className="h-8 w-px bg-[var(--line)]" />
            <div className="pr-2 text-right">
              <strong className="block font-serif text-[20px] leading-none font-normal text-ink">
                {totalConcepts}
              </strong>
              <span className="text-[11.5px] text-muted">个知识点索引</span>
            </div>
          </section>
        </aside>
      </motion.div>
    </motion.div>
  );
}

export function AssessmentView({
  questions,
  onNavigate,
  onAskAgent,
  onCompleteAssessment,
}: {
  questions: AssessmentQuestion[];
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onCompleteAssessment: (
    answers: number[],
    elapsedSeconds: number,
  ) => Promise<{ masteryDelta: number } | null>;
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

  if (!question) return null;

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

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="Spring Boot · 自适应测评"
        title="做题不是目的，看清掌握程度才是"
        description="3 道自适应题，覆盖概念判断、场景选择与代码阅读；交卷后实时更新掌握度与学习计划。"
        actions={
          <span className="status-chip font-mono text-forest">
            <Icon name="timer" size={14} /> {formatTime(timeLeft)}
          </span>
        }
      />

      <motion.div
        className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.45fr)_minmax(260px,0.75fr)]"
        variants={staggerItem}
      >
        <section className="card p-6">
          <div className="flex items-center justify-between gap-4 border-b border-[var(--line)] pb-4">
            <div>
              <span className="section-kicker">自适应检查 · 01</span>
              <h3 className="mt-0.5 mb-0 text-[16px] font-bold text-ink">依赖注入掌握检查</h3>
            </div>
            <div className="flex items-center gap-1.5" aria-label="测评进度">
              {questions.map((item, index) => {
                const isDone = index < questionIndex || completed;
                const isActive = index === questionIndex && !completed;
                return (
                  <span
                    key={item.id}
                    className={`grid h-7 w-7 place-items-center rounded-full font-mono text-[11.5px] font-bold transition-colors ${
                      isDone
                        ? "bg-emerald text-white"
                        : isActive
                          ? "bg-forest text-lime"
                          : "bg-[#eff2ec] text-muted-light"
                    }`}
                  >
                    {isDone ? <Icon name="check" size={12} /> : index + 1}
                  </span>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!completed ? (
              <motion.div
                key={question.id}
                className="pt-5"
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -12 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                <div className="flex flex-wrap items-center gap-2 text-[12px] text-muted">
                  <span className="rounded-[6px] bg-[#e9f4ec] px-2 py-0.5 text-[11px] font-semibold text-emerald">
                    {question.type}
                  </span>
                  <span className="rounded-[6px] bg-[#fcf0e1] px-2 py-0.5 text-[11px] font-semibold text-[#9a5b1f]">
                    {question.difficulty}
                  </span>
                  <span>预计 2 分钟</span>
                </div>

                <div className="mt-3.5 flex items-start gap-3">
                  <span className="font-serif text-[26px] leading-none text-emerald">
                    {String(questionIndex + 1).padStart(2, "0")}
                  </span>
                  <h2 className="m-0 text-[18px] leading-[1.45] font-bold text-ink">
                    {question.prompt}
                  </h2>
                </div>

                <div className="mt-5 flex flex-col gap-2.5">
                  {question.options.map((option, index) => {
                    const isSelected = selected === index;
                    const isCorrect = submitted && index === question.correct;
                    const isWrong = submitted && selected === index && index !== question.correct;
                    return (
                      <motion.button
                        key={option}
                        type="button"
                        whileHover={!submitted ? { x: 2 } : undefined}
                        whileTap={!submitted ? { scale: 0.99 } : undefined}
                        className={`flex items-center gap-3 rounded-[13px] border px-4 py-3.5 text-left text-[13.5px] transition-all duration-150 ${
                          isCorrect
                            ? "border-[#8ecba1] bg-[#eef8f1] text-[#1f5c37]"
                            : isWrong
                              ? "border-[#ebada2] bg-[#fdf2f0] text-[#a33d2e]"
                              : isSelected
                                ? "border-forest bg-[#f2f7f3] text-forest"
                                : "border-[var(--line)] bg-white text-ink-soft hover:border-[var(--line-strong)] hover:bg-[#f9faf7]"
                        }`}
                        onClick={() => !submitted && setSelected(index)}
                        disabled={submitted}
                      >
                        <span
                          className={`grid h-7 w-7 flex-none place-items-center rounded-[8px] font-mono text-[12px] font-bold ${
                            isCorrect
                              ? "bg-emerald text-white"
                              : isWrong
                                ? "bg-red text-white"
                                : isSelected
                                  ? "bg-forest text-lime"
                                  : "bg-[#f1f4ee] text-muted"
                          }`}
                        >
                          {String.fromCharCode(65 + index)}
                        </span>
                        <strong className="flex-1 font-medium">{option}</strong>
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
                    className={`answer-feedback ${selected === question.correct ? "success" : "review"}`}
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
                    <span className="flex-none rounded-[6px] bg-white/80 px-2 py-0.5 text-[11px] font-semibold">
                      已记入证据
                    </span>
                  </motion.div>
                )}

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
                  <span className="flex items-center gap-1.5 text-[12px] text-muted-light">
                    <Icon name="check" size={13} /> 作答状态实时记录
                  </span>
                  {submitted ? (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      className="button primary compact"
                      type="button"
                      onClick={() => void nextQuestion()}
                    >
                      {questionIndex === questions.length - 1 ? "提交并查看结果" : "下一题"}{" "}
                      <Icon name="arrowRight" size={14} />
                    </motion.button>
                  ) : (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      className="button primary compact"
                      type="button"
                      onClick={submitAnswer}
                      disabled={selected === null}
                    >
                      提交答案 <Icon name="arrowRight" size={14} />
                    </motion.button>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="result"
                className="flex flex-col items-center py-6 text-center"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_SNAPPY}
              >
                <motion.span
                  className="grid h-16 w-16 place-items-center rounded-[20px] bg-[#e6f4ea] text-emerald"
                  initial={{ scale: 0.5, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SPRING_SNAPPY}
                >
                  <Icon name="trophy" size={30} />
                </motion.span>
                <span className="section-kicker mt-4">测评完成</span>
                <h2 className="mt-1 mb-1.5 text-[22px] font-bold text-ink">
                  这次测评，比上一次更稳了。
                </h2>
                <p className="m-0 max-w-[420px] text-[13px] text-muted">
                  你答对了 {score} / {questions.length} 题。掌握度、证据链与明日计划建议已同步刷新。
                </p>
                <div className="mt-5 grid w-full max-w-[420px] grid-cols-3 gap-2.5">
                  <div className="rounded-[12px] border border-[var(--line)] bg-[#fbfcf9] p-3">
                    <span className="block text-[11px] text-muted">正确率</span>
                    <strong className="font-serif text-[24px] font-normal text-ink">
                      {Math.round((score / questions.length) * 100)}%
                    </strong>
                  </div>
                  <div className="rounded-[12px] border border-[var(--line)] bg-[#fbfcf9] p-3">
                    <span className="block text-[11px] text-muted">用时</span>
                    <strong className="font-serif text-[24px] font-normal text-ink">
                      {formatTime(8 * 60 + 30 - timeLeft)}
                    </strong>
                  </div>
                  <div className="rounded-[12px] border border-[#cde4d4] bg-[#eef8f1] p-3">
                    <span className="block text-[11px] text-emerald">掌握度</span>
                    <strong className="font-serif text-[24px] font-normal text-emerald">
                      +{masteryDelta}
                    </strong>
                  </div>
                </div>
                <div className="mt-4 flex w-full max-w-[420px] items-start gap-2.5 rounded-[12px] border border-[#d6e4d9] bg-[#f4faf6] p-3.5 text-left">
                  <span className="ai-badge">
                    <Icon name="sparkles" size={14} />
                  </span>
                  <div>
                    <strong className="block text-[13px] font-semibold text-ink">
                      学习计划建议已自动更新
                    </strong>
                    <p className="mt-0.5 mb-0 text-[12px] text-muted">
                      可前往「学习计划」查看最新的差异对比，并决定是否应用或撤回。
                    </p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button primary compact"
                    type="button"
                    onClick={() => onNavigate("report")}
                  >
                    查看学习报告 <Icon name="arrowRight" size={14} />
                  </motion.button>
                  <button className="button secondary compact" type="button" onClick={restart}>
                    <Icon name="refresh" size={14} /> 再练一次
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="flex flex-col gap-4">
          <section className="card p-5">
            <span className="section-kicker">测评概览</span>
            <h3 className="mt-1 mb-3 text-[15.5px] font-bold text-ink">本次测评信息</h3>
            <div className="flex flex-col gap-2 text-[13px]">
              <div className="flex items-center justify-between border-b border-[#f0f2ec] pb-2">
                <span className="text-muted">题目数量</span>
                <strong className="font-semibold text-ink">{questions.length} 题</strong>
              </div>
              <div className="flex items-center justify-between border-b border-[#f0f2ec] pb-2">
                <span className="text-muted">已用时间</span>
                <strong className="font-mono font-semibold text-ink">
                  {formatTime(8 * 60 + 30 - timeLeft)}
                </strong>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted">当前得分</span>
                <strong className="font-mono font-semibold text-emerald">
                  {score} / {completed ? questions.length : questionIndex + 1}
                </strong>
              </div>
            </div>
            <div className="mt-4 border-t border-[var(--line)] pt-3.5">
              <span className="mb-2 block text-[11.5px] font-semibold text-muted">知识点覆盖</span>
              <div className="flex flex-col gap-2 text-[12px]">
                {[
                  { label: "依赖注入", pct: 48 },
                  { label: "Bean 生命周期", pct: 32 },
                  { label: "配置管理", pct: 20 },
                ].map((row) => (
                  <div key={row.label}>
                    <div className="mb-1 flex justify-between text-ink-soft">
                      <span>{row.label}</span>
                      <span className="font-mono text-muted">{row.pct}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-[#e9eee8]">
                      <i
                        className="block h-full rounded-full bg-emerald"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>

          <section className="card p-5">
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#e6f3ea] text-emerald">
              <Icon name="target" size={16} />
            </span>
            <h3 className="mt-2.5 mb-1 text-[15px] font-bold text-ink">怎么判断是否掌握？</h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
              不是答对一次就算掌握。系统会结合题型、难度、作答时长与间隔复习共同更新。
            </p>
            <ul className="mt-3 mb-0 flex list-none flex-col gap-1.5 p-0 text-[12px] text-ink-soft">
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={13} /> 客观题即时批改与归因
              </li>
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={13} /> 证据写入学习者模型
              </li>
              <li className="flex items-center gap-1.5">
                <Icon name="check" size={13} /> 自动生成计划调整建议
              </li>
            </ul>
          </section>

          <button
            className="flex w-full items-center gap-3 rounded-[var(--radius-lg)] border border-[#d4e5d9] bg-[#f3faf5] p-4 text-left transition-colors duration-150 hover:border-[#b5d4be] hover:bg-[#eaf6ee]"
            type="button"
            onClick={() =>
              onAskAgent(
                `我在做这道题有点卡住：${question.prompt}，请只给我思路提示，不要直接给答案`,
              )
            }
          >
            <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-white text-emerald shadow-xs">
              <Icon name="lightbulb" size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <strong className="block text-[13.5px] font-bold text-forest">被卡住了？</strong>
              <small className="text-[11.5px] text-muted">向 AI 索要一个不剧透的思路提示</small>
            </span>
            <span className="text-emerald">
              <Icon name="arrowUpRight" size={15} />
            </span>
          </button>
        </aside>
      </motion.div>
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
}: {
  report: ReportData;
  onAskAgent: (prompt: string) => void;
}) {
  const defaultIdx = Math.max(
    0,
    report.trendPoints.findIndex((p) => p.active),
  );
  const [hoveredIndex, setHoveredIndex] = useState<number>(defaultIdx);

  const minVal = 48;
  const maxVal = 82;
  const coords = report.trendPoints.map((pt, idx) => {
    const x = 56 + (idx * (732 - 56)) / Math.max(1, report.trendPoints.length - 1);
    const ratio = (pt.value - minVal) / (maxVal - minVal);
    const y = 198 - Math.max(0.05, Math.min(0.95, ratio)) * 162;
    return { ...pt, x, y };
  });

  const lineD = coords
    .map((pt, idx) => `${idx === 0 ? "M" : "L"} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
    .join(" ");
  const areaD = `${lineD} L ${coords[coords.length - 1]?.x.toFixed(1)} 214 L ${coords[0]?.x.toFixed(1)} 214 Z`;
  const activePoint = coords[hoveredIndex] ?? coords[defaultIdx];

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="11月30日 – 12月6日 · 第 49 周"
        title="你的进步，藏在每一次练习里"
        description={`本周你已完成 ${report.completedTasks} / ${report.totalTasks} 个计划任务，所有指标由学习记录实时汇总。`}
        actions={
          <>
            <span className="status-chip">
              <Icon name="calendar" size={13} /> 本周实时汇总
            </span>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              onClick={() => onAskAgent("请帮我总结本周学习报告，并给出下周建议")}
            >
              <Icon name="sparkles" size={14} /> 让 AI 解读
            </motion.button>
          </>
        }
      />

      <motion.div className="grid grid-cols-2 gap-3 lg:grid-cols-4" variants={staggerItem}>
        <motion.article
          className="card flex flex-col justify-between p-4"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-muted">
            <span>学习时长</span>
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#e6f3ea] text-emerald">
              <Icon name="clock" size={15} />
            </span>
          </div>
          <strong className="mt-2 font-serif text-[28px] leading-none font-normal text-ink tabular-nums">
            {report.hours}
            <small className="ml-0.5 font-sans text-[12px] text-muted">h</small> {report.minutes}
            <small className="ml-0.5 font-sans text-[12px] text-muted">m</small>
          </strong>
          <p className="mt-2 mb-0 flex items-center gap-1 text-[11.5px] font-medium text-emerald">
            <Icon name="arrowUpRight" size={12} /> 比上周多 38 分钟
          </p>
        </motion.article>

        <motion.article
          className="card flex flex-col justify-between p-4"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-muted">
            <span>任务完成率</span>
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#e6f3ea] text-emerald">
              <Icon name="checkCircle" size={15} />
            </span>
          </div>
          <strong className="mt-2 font-serif text-[28px] leading-none font-normal text-ink tabular-nums">
            {report.completionRate}
            <small className="ml-0.5 font-sans text-[12px] text-muted">%</small>
          </strong>
          <p className="mt-2 mb-0 flex items-center gap-1 text-[11.5px] font-medium text-emerald">
            <Icon name="arrowUpRight" size={12} /> 已完成 {report.completedTasks} 项
          </p>
        </motion.article>

        <motion.article
          className="card flex flex-col justify-between p-4"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-muted">
            <span>知识掌握</span>
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-[#eeecf9] text-[#625296]">
              <Icon name="target" size={15} />
            </span>
          </div>
          <strong className="mt-2 font-serif text-[28px] leading-none font-normal text-ink tabular-nums">
            {report.overallMastery}
            <small className="ml-0.5 font-sans text-[12px] text-muted">/100</small>
          </strong>
          <p className="mt-2 mb-0 flex items-center gap-1 text-[11.5px] font-medium text-emerald">
            <Icon name="arrowUpRight" size={12} /> 本周 {report.masteryDelta >= 0 ? "+" : ""}
            {report.masteryDelta}
          </p>
        </motion.article>

        <motion.article
          className="flex flex-col justify-between rounded-[var(--radius-lg)] bg-[linear-gradient(135deg,#183022,#244330)] p-4 text-[#f5f9f2] shadow-forest"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-medium text-[rgba(240,247,237,0.75)]">
            <span>学习连续性</span>
            <span className="grid h-7 w-7 place-items-center rounded-[8px] bg-white/10 text-lime">
              <Icon name="flame" size={15} />
            </span>
          </div>
          <strong className="mt-2 font-serif text-[28px] leading-none font-normal text-white tabular-nums">
            {report.streakDays}
            <small className="ml-0.5 font-sans text-[12px] text-lime">天</small>
          </strong>
          <p className="mt-2 mb-0 text-[11.5px] text-[rgba(240,247,237,0.72)]">
            距离个人新纪录还差 3 天
          </p>
        </motion.article>
      </motion.div>

      <motion.div
        className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(270px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="card p-5">
          <div className="card-heading items-center">
            <div>
              <span className="section-kicker">掌握趋势</span>
              <h3>知识掌握度变化</h3>
            </div>
            <div className="flex items-center gap-3 text-[11.5px] text-muted">
              <span className="flex items-center gap-1.5">
                <i className="h-2 w-2 rounded-full bg-emerald" /> 掌握度
              </span>
              <span className="flex items-center gap-1.5">
                <i className="h-[2px] w-3.5 border-t border-dashed border-[#a5b5a9]" /> 目标线
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2.5">
              <strong className="font-serif text-[32px] leading-none font-normal text-forest tabular-nums">
                {activePoint?.value ?? report.overallMastery}
              </strong>
              <span className="text-[12.5px] text-muted">
                {activePoint?.note ?? "当前掌握度"}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-[7px] bg-[#eaf5ed] px-2 py-0.5 text-[11.5px] font-semibold text-emerald">
              <Icon name="arrowUpRight" size={12} /> +{Math.max(1, report.masteryDelta)} 本周
            </span>
          </div>

          <div className="mt-2 w-full overflow-hidden">
            <svg
              className="h-auto w-full"
              viewBox="0 0 760 245"
              role="img"
              aria-label="本周知识掌握度趋势图"
            >
              <defs>
                <linearGradient id="reportAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2c7a4b" stopOpacity="0.26" />
                  <stop offset="100%" stopColor="#2c7a4b" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g stroke="#eaeee8" strokeWidth="1">
                <line x1="56" y1="42" x2="736" y2="42" />
                <line x1="56" y1="96" x2="736" y2="96" />
                <line x1="56" y1="150" x2="736" y2="150" />
                <line x1="56" y1="204" x2="736" y2="204" />
              </g>
              <g fill="#8a998f" fontSize="11" fontFamily="var(--font-mono)">
                <text x="16" y="46">78</text>
                <text x="16" y="100">68</text>
                <text x="16" y="154">58</text>
                <text x="16" y="208">48</text>
              </g>
              <path
                d="M56 88 H736"
                fill="none"
                stroke="#b2c4b7"
                strokeWidth="1.5"
                strokeDasharray="5 5"
              />
              <motion.path
                d={areaD}
                fill="url(#reportAreaGrad)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7 }}
              />
              <motion.path
                d={lineD}
                fill="none"
                stroke="#2c7a4b"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.0, ease: EASE_EDITORIAL }}
              />
              {coords.map((pt, idx) => (
                <g
                  key={pt.label}
                  className="cursor-pointer"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onClick={() => setHoveredIndex(idx)}
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIndex === idx ? 6 : 4}
                    fill={hoveredIndex === idx ? "#183022" : "#ffffff"}
                    stroke="#2c7a4b"
                    strokeWidth={hoveredIndex === idx ? 3 : 2.5}
                  />
                </g>
              ))}
              <g fill="#7c8b81" fontSize="11.5">
                {coords.map((pt) => (
                  <text key={pt.label} x={pt.x} y="236" textAnchor="middle">
                    {pt.label}
                  </text>
                ))}
              </g>
            </svg>
          </div>
        </section>

        <aside className="card flex flex-col justify-between border-[#d4e5d9] bg-[linear-gradient(155deg,#f4fbf6,#ecf5ee)] p-5">
          <div>
            <div className="flex items-center gap-2 text-[12px] font-bold text-forest">
              <span className="ai-badge">
                <Icon name="sparkles" size={14} />
              </span>
              <span>AI 周报解读</span>
            </div>
            <h3 className="mt-3 mb-2 text-[16.5px] leading-[1.4] font-bold text-ink">
              你正在从“知道定义”走向“稳定判断”。
            </h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-ink-soft">
              本周最大的进步不是刷了多少题，而是开始稳定使用「必需 / 可选」规则区分注入方式。
            </p>
            <div className="mt-4 flex flex-col gap-3">
              <div className="flex items-start gap-2.5 rounded-[11px] border border-[#d6e4d9] bg-white/80 p-3">
                <span className="font-serif text-[16px] leading-none text-emerald">01</span>
                <p className="m-0 text-[12px] leading-[1.55] text-muted">
                  <strong className="mb-0.5 block text-[12.5px] text-ink">最明显的进步</strong>
                  IoC 容器稳定保持已掌握，依赖注入得分稳步抬升。
                </p>
              </div>
              <div className="flex items-start gap-2.5 rounded-[11px] border border-[#d6e4d9] bg-white/80 p-3">
                <span className="font-serif text-[16px] leading-none text-amber">02</span>
                <p className="m-0 text-[12px] leading-[1.55] text-muted">
                  <strong className="mb-0.5 block text-[12.5px] text-ink">仍需关注</strong>
                  Bean 生命周期缺少代码验证证据，建议下周安排 2 次小实验。
                </p>
              </div>
            </div>
          </div>
          <button
            className="text-button mt-4"
            type="button"
            onClick={() => onAskAgent("详细解读我本周的学习报告")}
          >
            展开完整解读 <Icon name="arrowUpRight" size={14} />
          </button>
        </aside>
      </motion.div>

      <motion.div
        className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(280px,0.9fr)]"
        variants={staggerItem}
      >
        <section className="card p-5">
          <div className="card-heading items-center">
            <div>
              <span className="section-kicker">分项变化</span>
              <h3>本周知识点变化</h3>
            </div>
            <button
              className="text-button"
              type="button"
              onClick={() => onAskAgent("帮我分析本周知识点掌握度变化的原因")}
            >
              查看依据 <Icon name="arrowRight" size={13} />
            </button>
          </div>
          <div className="mt-4 flex flex-col gap-3">
            {report.knowledgeComparison.map((item) => {
              const delta = Math.max(0, item.score - item.previousScore);
              return (
                <div
                  className="grid grid-cols-[120px_minmax(0,1fr)_42px_42px] items-center gap-3 text-[12.5px]"
                  key={item.id}
                >
                  <div className="flex items-center gap-2 truncate">
                    <span className={`knowledge-dot ${item.tone}`} />
                    <strong className="truncate font-medium text-ink">{item.name}</strong>
                  </div>
                  <div className="relative h-2 overflow-hidden rounded-full bg-[#eaeee8]">
                    <motion.i
                      className="absolute top-0 left-0 block h-full rounded-l-full bg-[#c6d3c9]"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.previousScore}%` }}
                      transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                    />
                    <motion.i
                      className={`absolute top-0 block h-full rounded-r-full ${TONE_BAR[item.tone] ?? TONE_BAR.strong}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${delta}%` }}
                      style={{ left: `${item.previousScore}%` }}
                      transition={{ duration: 0.7, delay: 0.15, ease: EASE_EDITORIAL }}
                    />
                  </div>
                  <span className="text-right font-mono text-[11.5px] font-semibold text-emerald">
                    +{delta}
                  </span>
                  <strong className="text-right font-mono text-[12.5px] font-semibold text-ink">
                    {item.score}%
                  </strong>
                </div>
              );
            })}
          </div>
          <div className="mt-4 flex items-center gap-4 border-t border-[var(--line)] pt-3 text-[11.5px] text-muted">
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#c6d3c9]" /> 上周基线
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-emerald" /> 本周提升
            </span>
          </div>
        </section>

        <section className="flex flex-col justify-between rounded-[var(--radius-lg)] bg-[linear-gradient(140deg,#183022,#234230)] p-6 text-[#f5f9f2] shadow-forest">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold tracking-[0.06em] text-[rgba(240,247,237,0.65)]">
                下周建议
              </span>
              <span className="rounded-full border border-[rgba(199,238,122,0.28)] bg-[rgba(199,238,122,0.12)] px-2.5 py-0.5 text-[11px] font-semibold text-lime">
                AI 规划
              </span>
            </div>
            <h3 className="mt-3 mb-2 text-[19px] leading-[1.35] font-bold">
              下周，把 Bean 生命周期补成下一块拼图。
            </h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-[rgba(240,247,237,0.74)]">
              基于本周证据，建议减少重复阅读讲解，增加 2 次代码验证和 1 次间隔延迟测评。
            </p>
            <div className="mt-4 flex items-center gap-3 rounded-[12px] border border-white/12 bg-white/[0.06] p-3">
              <span className="grid h-8 w-8 flex-none place-items-center rounded-[9px] bg-[rgba(199,238,122,0.16)] text-lime">
                <Icon name="target" size={16} />
              </span>
              <div>
                <small className="block text-[11px] text-[rgba(240,247,237,0.64)]">
                  下周核心目标
                </small>
                <strong className="text-[13px] font-semibold text-white">
                  独立完成 Bean 生命周期初始化实验
                </strong>
              </div>
            </div>
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="button lime compact full mt-5"
            type="button"
            onClick={() => onAskAgent("帮我制定下周学习计划")}
          >
            让 AI 制定下周计划 <Icon name="arrowRight" size={15} />
          </motion.button>
        </section>
      </motion.div>
    </motion.div>
  );
}
