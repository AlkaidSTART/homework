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

const KNOWLEDGE_STATUS_STYLES: Record<string, string> = {
  strong: "bg-[#e7f3e4] text-[#4c7143]",
  weak: "bg-[#faebe1] text-[#a75c3b]",
  growing: "bg-[#f6efd9] text-[#866e2f]",
  new: "bg-[#eff2ee] text-[#798479]",
};

const KNOWLEDGE_BAR_STYLES: Record<string, string> = {
  strong: "bg-[#7fb26c]",
  weak: "bg-[#e0966e]",
  growing: "bg-[#dbb960]",
  new: "bg-[#d4dad2]",
};

const COMPARE_AFTER_STYLES: Record<string, string> = {
  strong: "bg-[#6da462]",
  weak: "bg-[#dd8c61]",
  growing: "bg-[#d4b457]",
  new: "bg-[#d4dad2]",
};

const FORMAT_BADGE_STYLES: Record<string, string> = {
  pdf: "bg-[#f9e9e2] text-[#b5684d]",
  docx: "bg-[#e8eef7] text-[#547293]",
  md: "bg-[#e9f1e9] text-[#507557]",
  txt: "bg-[#e9f1e9] text-[#507557]",
};

const DIFFICULTY_STYLES: Record<string, string> = {
  基础: "bg-[#e8f2e4] text-[#4d7044]",
  进阶: "bg-[#f7ecdc] text-[#906739]",
  迁移: "bg-[#ebe7f6] text-[#675888]",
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
        title={
          <>
            先看清会什么，
            <br className="block" />
            再决定学什么。
          </>
        }
        description="每一项掌握度结论都关联具体作答与学习行为证据，支持随时验证并刷新置信度。"
        actions={
          <>
            <span className="status-chip complete">
              <i className="h-[6px] w-[6px] rounded-full bg-[#649b70]" /> 诊断已完成
            </span>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("根据我的诊断报告，重新分析我的薄弱点")}
            >
              <Icon name="refresh" size={15} /> AI 复核诊断
            </motion.button>
          </>
        }
      />

      <motion.div
        className="grid grid-cols-[minmax(0,1.4fr)_minmax(290px,0.85fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card p-6">
          <div className="card-heading">
            <div>
              <span className="section-kicker">KNOWLEDGE MAP</span>
              <h3>Java 与 Spring Boot 掌握图谱</h3>
            </div>
            <div className="flex items-baseline gap-[2px]">
              <strong className="font-serif text-[38px] leading-none font-normal tracking-[-0.04em]">
                {overallMastery}
              </strong>
              <span className="text-[13px] text-muted-light">/100</span>
            </div>
          </div>

          <div className="my-[18px] mb-5 flex items-center gap-4 rounded-[16px] border border-[#e1e8dc] bg-[#f6f8f3] p-4">
            <div
              className="flex h-[72px] w-[72px] flex-[0_0_72px] flex-col items-center justify-center rounded-full"
              style={{
                background: `radial-gradient(circle at center, #f6f8f3 58%, transparent 59%), conic-gradient(#a6d276 0 ${overallMastery}%, #e4eae0 ${overallMastery}% 100%)`,
              }}
            >
              <span className="text-[10px] text-[#7b887d]">整体</span>
              <strong className="mt-px font-serif text-[26px] leading-none font-normal">
                {overallMastery}
              </strong>
            </div>
            <div className="min-w-0 flex-1">
              <strong className="mb-1 block text-[14.5px] font-[680]">
                基础概念已建立，实践迁移证据仍需补强。
              </strong>
              <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
                优先修复「依赖注入方式」和「Bean 生命周期」，再顺次推进配置管理与 AOP 基础。
              </p>
            </div>
            <span className="self-start rounded-[7px] bg-[#e8f4e2] px-[9px] py-[5px] text-[11px] font-[650] whitespace-nowrap text-[#4c743c]">
              +6 本周
            </span>
          </div>

          <div className="flex flex-col">
            {db.knowledgePoints.map((point, index) => (
              <div
                className="grid min-h-[60px] grid-cols-[minmax(165px,1.12fr)_minmax(145px,0.96fr)_1.12fr] items-center gap-[14px] border-t border-[#edf0ea] py-2"
                key={point.id}
              >
                <div className="flex items-center gap-2">
                  <span className={`knowledge-dot ${point.tone}`} />
                  <strong className="text-[13.5px] font-[650]">{point.name}</strong>
                  <span
                    className={`rounded-[5px] px-[7px] py-[3px] text-[10.5px] font-[650] ${
                      KNOWLEDGE_STATUS_STYLES[point.tone] ?? ""
                    }`}
                  >
                    {point.status}
                  </span>
                </div>
                <div className="flex items-center gap-[10px]">
                  <div className="h-[6px] flex-1 overflow-hidden rounded-full bg-[#ebefe9]">
                    <motion.i
                      className={`block h-full rounded-[inherit] ${
                        KNOWLEDGE_BAR_STYLES[point.tone] ?? ""
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${point.score}%` }}
                      transition={{
                        duration: 0.72,
                        delay: 0.08 + index * 0.06,
                        ease: EASE_EDITORIAL,
                      }}
                    />
                  </div>
                  <strong className="w-[34px] text-right font-mono text-[12px] font-semibold text-ink-soft">
                    {point.score > 0 ? `${point.score}%` : "—"}
                  </strong>
                </div>
                <p className="m-0 text-[12px] leading-[1.5] text-muted">{point.note}</p>
              </div>
            ))}
          </div>

          <div className="mt-5 flex gap-[10px] border-t border-[#edf0ea] pt-[18px]">
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              onClick={() => onNavigate("plan")}
            >
              查看补救计划 <Icon name="arrowRight" size={15} />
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

        <div className="flex flex-col gap-[14px]">
          <section className="card p-[21px]">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">EVIDENCE CHAIN</span>
                <h3>薄弱点证据</h3>
              </div>
              <span className="rounded-full bg-[#f4ece0] px-[9px] py-1 text-[11px] font-[650] text-[#966d3e]">
                {db.evidence.length} 条
              </span>
            </div>
            {latestFail && (
              <div className="mt-4 flex items-start gap-[10px] rounded-[13px] border border-[#eeded0] bg-[#fcf6ef] p-[13px]">
                <span className="grid h-8 w-8 flex-[0_0_32px] place-items-center rounded-[9px] bg-[#f6e2d2] text-[#b57249]">
                  <Icon name="alert" size={19} />
                </span>
                <div>
                  <small className="text-[11px] font-[650] text-[#9a6140]">
                    {latestFail.knowledgePointName} · 关键证据
                  </small>
                  <p className="mt-1 mb-0 text-[12.5px] leading-[1.55] text-[#745e50]">
                    {latestFail.detail}
                  </p>
                </div>
              </div>
            )}
            <div className="my-4 flex flex-col gap-[11px]">
              {db.evidence.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="grid grid-cols-[10px_76px_1fr] items-center gap-[6px]"
                >
                  <i
                    className={`h-[6px] w-[6px] rounded-full ${
                      item.outcome === "fail" ? "bg-[#d79672]" : "bg-[#7da968]"
                    }`}
                  />
                  <span className="text-[11px] text-muted-light">{item.timeLabel}</span>
                  <strong className="text-[12.5px] font-semibold text-ink-soft">
                    {item.summary}
                  </strong>
                </div>
              ))}
            </div>
            <button
              className="text-button"
              type="button"
              onClick={() => onAskAgent("我想查看依赖注入薄弱点的完整证据记录")}
            >
              查看完整证据 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>

          <section className="relative flex items-center gap-[13px] overflow-hidden rounded-[var(--radius-lg)] bg-[radial-gradient(circle_at_100%_0%,rgba(201,239,127,0.16),transparent_40%),var(--forest)] p-[19px] text-[#f2f7ef] shadow-forest">
            <span className="self-start font-serif text-[15px] text-lime">01</span>
            <div className="min-w-0 flex-1">
              <small className="text-[11px] text-[rgba(240,247,238,0.54)]">建议从这里开始</small>
              <h3 className="my-1 text-[15px] leading-[1.4] font-[650]">
                用「必需 / 可选」二分法重新判断依赖
              </h3>
              <p className="m-0 text-[11.5px] text-[rgba(239,246,236,0.62)]">
                预计 18 分钟 · 2 个示例 + 3 道变式题
              </p>
            </div>
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              className="grid h-9 w-9 flex-[0_0_36px] place-items-center rounded-[10px] border-0 bg-lime text-forest"
              onClick={() => onNavigate("tutor")}
              aria-label="开始建议学习"
            >
              <Icon name="arrowRight" size={17} />
            </motion.button>
          </section>
        </div>
      </motion.div>

      <motion.section
        className="card mt-[14px] grid grid-cols-[minmax(220px,0.65fr)_minmax(0,1.35fr)] gap-[26px] p-6"
        variants={staggerItem}
      >
        <div>
          <span className="eyebrow">
            <span />
            验证一下
          </span>
          <h3 className="mt-0 mb-2 text-[19px] font-bold tracking-[-0.025em]">2 分钟快速检查</h3>
          <p className="m-0 text-[13px] leading-[1.65] text-muted">
            提交后后端将实时更新你的「依赖注入方式」掌握度并写入证据链。
          </p>
          <span className="mt-[18px] inline-block font-mono text-[11px] font-semibold tracking-[0.08em] text-muted-light">
            QUICK CHECK · 01
          </span>
        </div>
        <div>
          <p className="mt-0 mb-[14px] text-[15px] leading-[1.55] font-[650]">
            如果一个类必须依赖另一个 Bean 才能正常工作，下面哪种注入方式更合适？
          </p>
          <div className="grid grid-cols-2 gap-[9px]">
            {["字段注入", "构造器注入", "Setter 注入", "方法注入"].map((option, index) => {
              const chosen = submitted ? db.diagnosisCheck.answer : selected;
              const isSelected = chosen === index;
              const isCorrect = submitted && index === correctAnswer;
              const isWrong = submitted && chosen === index && index !== correctAnswer;

              const btnState = isCorrect
                ? "border-[#95be7b] bg-[#edf7e6] text-[#2f5125]"
                : isWrong
                  ? "border-[#e4ab90] bg-[#fcf0e8] text-[#844e38]"
                  : isSelected
                    ? "border-[#84b064] bg-[#eef6e6] text-[#2b4523]"
                    : "border-[#dde2d9] bg-[#fbfcf8] text-ink-soft hover:enabled:border-[#b7cca9] hover:enabled:bg-[#f4f9ef]";

              const badgeState = isCorrect
                ? "border-[#4f7742] bg-[#4f7742] text-white"
                : isWrong
                  ? "border-[#c77b58] bg-[#c77b58] text-white"
                  : isSelected
                    ? "border-forest bg-forest text-lime"
                    : "border-[#d5dcd0] bg-white text-[#7d8980]";

              return (
                <motion.button
                  key={option}
                  whileTap={!submitted ? { scale: 0.98 } : undefined}
                  className={`flex min-h-[44px] items-center gap-[9px] rounded-[11px] border px-3 text-left text-[13px] font-[540] transition-colors duration-150 ${btnState}`}
                  type="button"
                  onClick={() => !submitted && setSelected(index)}
                  disabled={submitted}
                >
                  <span
                    className={`grid h-[22px] w-[22px] flex-[0_0_22px] place-items-center rounded-[6px] border font-mono text-[11px] font-[650] ${badgeState}`}
                  >
                    {String.fromCharCode(65 + index)}
                  </span>
                  {option}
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
              className="button primary compact mt-[13px]"
              type="button"
              onClick={() => selected !== null && onSubmitQuickCheck(selected)}
              disabled={selected === null}
            >
              提交答案 <Icon name="arrowRight" size={15} />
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
    return <span className="text-[#e8c77b]">{line}</span>;
  }
  const tokens = line.split(
    /(\b(?:public|class|return|new)\b|\b(?:CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)\b)/g,
  );
  return tokens.map((part, idx) => {
    if (/^(public|class|return|new)$/.test(part)) {
      return (
        <span key={idx} className="text-lime">
          {part}
        </span>
      );
    }
    if (/^(CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)$/.test(part)) {
      return (
        <span key={idx} className="text-[#95d3d4]">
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
        title={
          <>
            把「构造器注入」
            <br className="block" />
            真正讲明白。
          </>
        }
        description="AI 已结合当前任务、昨天的错题和已上传的 2 份资料生成这节结构化辅导。"
        actions={
          <span className="inline-flex items-center gap-[6px] rounded-full border border-[#d5e2ce] bg-[#f3f8ed] px-3 py-2 text-[12px] font-[620] whitespace-nowrap text-[#4e6f41]">
            <Icon name="sparkles" size={14} /> AI 生成 · 已核对 {Math.min(2, db.materials.length)}{" "}
            份资料
          </span>
        }
      />

      <motion.div
        className="grid grid-cols-[minmax(0,1.43fr)_minmax(265px,0.73fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card overflow-hidden">
          <div
            className="flex gap-[5px] border-b border-[var(--line)] bg-[#f7f9f4] px-3 py-[10px]"
            role="tablist"
            aria-label="辅导内容"
          >
            {tabs.map((item) => {
              const isActive = tab === item.id;
              return (
                <button
                  key={item.id}
                  className={`relative inline-flex min-h-[36px] items-center gap-[7px] rounded-[9px] border-0 bg-transparent px-[13px] text-[13px] font-semibold transition-colors duration-150 ${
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
                      className="absolute inset-0 z-0 rounded-[9px] border border-[#dce3d5] bg-white shadow-[0_4px_12px_rgba(20,33,26,0.06)]"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-[1] inline-flex items-center gap-[6px]">
                    <Icon name={item.icon} size={15} /> {item.label}
                  </span>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            {tab === "explain" && (
              <motion.div
                key="tab-explain"
                className="p-[26px]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <div className="grid grid-cols-[44px_1fr] gap-[14px] border-b border-[#edf0e9] pb-[22px]">
                  <span className="font-serif text-[32px] leading-none text-[#8da977]">01</span>
                  <div>
                    <span className="section-kicker">核心直觉</span>
                    <h2 className="my-2 text-[22px] leading-[1.38] font-[710] tracking-[-0.03em]">
                      构造器注入，把依赖从「藏起来」变成「写在门口」。
                    </h2>
                    <p className="m-0 text-[13.5px] leading-[1.75] text-muted">
                      如果一个对象没有某个依赖就无法工作，就应该在创建它时明确要求这个依赖。Spring 容器会在构造对象前准备好并传入它。
                    </p>
                  </div>
                </div>

                <div className="flex flex-col">
                  <article className="grid grid-cols-[30px_1fr] gap-[14px] border-b border-[#edf0e9] py-5">
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-[#c9dbb9] bg-[#f3f9ed] font-serif text-[14px] text-[#527445]">
                      1
                    </span>
                    <div>
                      <small className="text-[10.5px] font-bold tracking-[0.1em] text-[#82917e]">
                        WHY · 为什么需要
                      </small>
                      <h3 className="mt-[5px] mb-[6px] text-[15.5px] font-[680] tracking-[-0.02em]">
                        让「缺失依赖」在启动期提前暴露
                      </h3>
                      <p className="m-0 text-[13px] leading-[1.72] text-muted">
                        字段注入可能让对象先创建成功，直到调用方法才抛出空指针。构造器注入会在应用启动时立即失败，问题更早、更清晰。
                      </p>
                    </div>
                  </article>
                  <article className="grid grid-cols-[30px_1fr] gap-[14px] border-b border-[#edf0e9] py-5">
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-[#c9dbb9] bg-[#f3f9ed] font-serif text-[14px] text-[#527445]">
                      2
                    </span>
                    <div>
                      <small className="text-[10.5px] font-bold tracking-[0.1em] text-[#82917e]">
                        HOW · 怎么判断
                      </small>
                      <h3 className="mt-[5px] mb-[6px] text-[15.5px] font-[680] tracking-[-0.02em]">
                        先问：它是必需品还是可选项？
                      </h3>
                      <p className="m-0 text-[13px] leading-[1.72] text-muted">
                        必需依赖优先使用构造器注入（并搭配 final 字段）；可选依赖再考虑 Setter 注入。字段注入虽然短，但隐藏了真实依赖。
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <span className="inline-flex items-center gap-[6px] rounded-[8px] bg-[#f2f6ee] px-[11px] py-[6px] text-[12px] font-[560] text-[#4f634c]">
                          <i className="h-[6px] w-[6px] rounded-full bg-[#75a35f]" /> 必需 → 构造器注入
                        </span>
                        <span className="inline-flex items-center gap-[6px] rounded-[8px] bg-[#f2f6ee] px-[11px] py-[6px] text-[12px] font-[560] text-[#4f634c]">
                          <i className="h-[6px] w-[6px] rounded-full bg-[#cca54d]" /> 可选 → Setter 注入
                        </span>
                      </div>
                    </div>
                  </article>
                  <article className="grid grid-cols-[30px_1fr] gap-[14px] border-b border-[#edf0e9] py-5">
                    <span className="grid h-7 w-7 place-items-center rounded-full border border-[#c9dbb9] bg-[#f3f9ed] font-serif text-[14px] text-[#527445]">
                      3
                    </span>
                    <div>
                      <small className="text-[10.5px] font-bold tracking-[0.1em] text-[#82917e]">
                        TRANSFER · 迁移到代码
                      </small>
                      <h3 className="mt-[5px] mb-[6px] text-[15.5px] font-[680] tracking-[-0.02em]">
                        在 CoffeeMaker 中观察容器装配
                      </h3>
                      <p className="m-0 text-[13px] leading-[1.72] text-muted">
                        把 CoffeeBean 写进 CoffeeMaker 的构造参数，观察 Spring 如何先准备 Bean 再调用构造器。
                      </p>
                      <button
                        className="mt-3 inline-flex items-center gap-[6px] border-0 bg-transparent p-0 text-[12.5px] font-[680] text-[#436438]"
                        type="button"
                        onClick={() => setTab("code")}
                      >
                        查看对应的 Java 代码 <Icon name="arrowRight" size={14} />
                      </button>
                    </div>
                  </article>
                </div>

                <div className="mt-[18px] flex items-start gap-2 rounded-[11px] bg-[#f6f4ec] px-[14px] py-3 text-[12px] leading-[1.6] text-[#7e7460] [&_svg]:mt-[2px] [&_svg]:flex-none">
                  <Icon name="info" size={16} />
                  <span>
                    这不是唯一写法。BeanFactory、ApplicationContext 与循环依赖处理会在后续任务中展开。
                  </span>
                </div>
              </motion.div>
            )}

            {tab === "code" && (
              <motion.div
                key="tab-code"
                className="p-[26px]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <div className="flex items-start justify-between gap-[15px]">
                  <div>
                    <span className="section-kicker">MINIMAL SPRING BOOT EXAMPLE</span>
                    <h2 className="mt-[7px] mb-[6px] text-[21px] font-bold tracking-[-0.03em]">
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
                    <Icon name="copy" size={15} /> 复制代码
                  </motion.button>
                </div>

                <div className="mt-[18px] overflow-hidden rounded-[15px] border border-white/[0.06] bg-[#142019] shadow-[0_18px_34px_-10px_rgba(18,30,22,0.35)]">
                  <div className="flex h-10 items-center justify-between border-b border-white/[0.07] px-[15px] text-[11.5px] text-[rgba(240,246,237,0.5)]">
                    <span className="flex gap-[6px]">
                      <i className="h-2 w-2 rounded-full bg-[#a86c5a]" />
                      <i className="h-2 w-2 rounded-full bg-[#bfa868]" />
                      <i className="h-2 w-2 rounded-full bg-[#73a36d]" />
                    </span>
                    <strong className="font-mono text-[12px] font-medium text-[rgba(244,249,241,0.85)]">
                      CoffeeConfig.java
                    </strong>
                    <span>Java 21 · Spring Boot 3</span>
                  </div>
                  <div className="overflow-x-auto py-[18px] font-mono text-[13px] leading-[1.8] text-[#dbe9d4]">
                    {CODE_SAMPLE.split("\n").map((line, index) => (
                      <div
                        className="flex px-[18px] hover:bg-white/[0.03]"
                        key={index}
                      >
                        <span className="w-7 flex-[0_0_28px] text-[11.5px] text-[rgba(219,233,212,0.28)] select-none">
                          {index + 1}
                        </span>
                        <span>{renderHighlightedLine(line)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-[32px_1fr] gap-[10px] rounded-[11px] border border-[#e6ebe1] bg-[#fafbf8] px-[14px] py-3">
                  <span className="font-serif text-[16px] text-[#8da183]">01</span>
                  <div>
                    <strong className="block text-[13px]">Bean 声明</strong>
                    <p className="mt-[3px] mb-0 text-[12.5px] leading-[1.55] text-muted">
                      <code className="rounded-[4px] bg-[#ebf0e6] px-[5px] py-px font-mono text-[11.5px] text-[#445f3d]">
                        @Bean
                      </code>{" "}
                      告诉 Spring：该方法返回的对象交由 IoC 容器统一托管。
                    </p>
                  </div>
                </div>
                <div className="mt-3 grid grid-cols-[32px_1fr] gap-[10px] rounded-[11px] border border-[#e6ebe1] bg-[#fafbf8] px-[14px] py-3">
                  <span className="font-serif text-[16px] text-[#8da183]">02</span>
                  <div>
                    <strong className="block text-[13px]">构造器参数注入</strong>
                    <p className="mt-[3px] mb-0 text-[12.5px] leading-[1.55] text-muted">
                      Spring 检测到{" "}
                      <code className="rounded-[4px] bg-[#ebf0e6] px-[5px] py-px font-mono text-[11.5px] text-[#445f3d]">
                        CoffeeBean
                      </code>{" "}
                      参数后，会先准备该 Bean 实例，再注入构造器。
                    </p>
                  </div>
                </div>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="button primary compact mt-[18px]"
                  type="button"
                  onClick={() => setTab("check")}
                >
                  我理解了，去做理解检查 <Icon name="arrowRight" size={15} />
                </motion.button>
              </motion.div>
            )}

            {tab === "check" && (
              <motion.div
                key="tab-check"
                className="p-[26px]"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <span className="eyebrow">
                  <span />
                  理解检查 · 01
                </span>
                <h2 className="mt-3 mb-[7px] max-w-[560px] text-[22px] leading-[1.4] font-bold tracking-[-0.03em]">
                  如果 CoffeeMaker 的奶泡机依赖是可选的，哪种方式更合适？
                </h2>
                <p className="mt-0 mb-[18px] text-[13px] text-muted">
                  先凭直觉判断，提交后系统会记录本次掌握证据并给出解析。
                </p>
                <div className="flex flex-col gap-[10px]">
                  {["字段注入", "构造器注入", "Setter 注入"].map((option, index) => {
                    const chosen = checked ? db.tutor.understandingAnswer : selected;
                    const isSelected = chosen === index;
                    const isCorrect = checked && index === 2;
                    const isWrong = checked && chosen === index && index !== 2;

                    const btnState = isCorrect
                      ? "border-[#91bc79] bg-[#eef7e8]"
                      : isWrong
                        ? "border-[#e3ac91] bg-[#fcf0e9]"
                        : isSelected
                          ? "border-[#8cb56e] bg-[#f0f7ea]"
                          : "border-[#dee4da] bg-[#fbfcf9] hover:enabled:border-[#bfd3b2] hover:enabled:bg-[#f5f9f1]";

                    const badgeState = isCorrect
                      ? "border-[#4f7742] bg-[#4f7742] text-white"
                      : isWrong
                        ? "border-[#c47a57] bg-[#c47a57] text-white"
                        : isSelected
                          ? "border-forest bg-forest text-lime"
                          : "border-[#d5ddd2] text-[#79877c]";

                    return (
                      <motion.button
                        key={option}
                        whileTap={!checked ? { scale: 0.985 } : undefined}
                        className={`grid min-h-[62px] grid-cols-[30px_1fr] grid-rows-[auto_auto] gap-x-3 rounded-[13px] border px-[14px] py-[11px] text-left transition-colors duration-150 ${btnState}`}
                        type="button"
                        onClick={() => !checked && setSelected(index)}
                        disabled={checked}
                      >
                        <span
                          className={`row-span-2 grid h-[29px] w-[29px] place-items-center place-self-center rounded-[8px] border font-mono text-[12px] font-[650] ${badgeState}`}
                        >
                          {String.fromCharCode(65 + index)}
                        </span>
                        <strong className="self-end text-[14px] font-[650]">{option}</strong>
                        <small className="mt-[2px] self-start text-[12px] text-muted">
                          {index === 0
                            ? "代码最短，但隐藏依赖"
                            : index === 1
                              ? "强制在创建时提供必需依赖"
                              : "适合可选依赖，允许按需装配"}
                        </small>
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
                    <div className="mt-[14px] flex items-center gap-[7px] border-t border-[#e8ece4] pt-[14px] text-[12.5px] font-[560] text-[#5b794f]">
                      <Icon name="checkCircle" size={16} />
                      <span>本次理解检查已同步至学习证据库</span>
                      <button
                        type="button"
                        className="ml-auto border-0 bg-transparent p-0 text-[12.5px] font-[680] text-[#3d5d33]"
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
                    className="button primary compact mt-[13px]"
                    type="button"
                    disabled={selected === null}
                    onClick={() => selected !== null && onSubmitTutorCheck(selected)}
                  >
                    提交理解检查 <Icon name="arrowRight" size={15} />
                  </motion.button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="flex flex-col gap-[14px]">
          <section className="card p-5">
            <span className="section-kicker">LESSON GOAL</span>
            <h3 className="mt-2 mb-[13px] text-[15.5px] leading-[1.4] font-bold">
              这节结束后，你应该能…
            </h3>
            <ul className="m-0 flex list-none flex-col gap-[9px] p-0">
              <li className="flex items-center gap-2 text-[13px] text-ink-soft [&_svg]:text-[#6c965a]">
                <Icon name="check" size={14} /> 清晰区分 IoC 与 DI
              </li>
              <li className="flex items-center gap-2 text-[13px] text-ink-soft [&_svg]:text-[#6c965a]">
                <Icon name="check" size={14} /> 解释构造器注入的核心优势
              </li>
              <li className="flex items-center gap-2 text-[13px] text-ink-soft [&_svg]:text-[#6c965a]">
                <Icon name="check" size={14} /> 准确判断必需 / 可选依赖
              </li>
            </ul>
            <div className="mt-[15px] flex items-center gap-[6px] border-t border-[#edf0e9] pt-3 text-[12px] text-muted">
              <Icon name="clock" size={14} /> 建议用时 18 分钟
            </div>
          </section>

          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">SOURCES</span>
                <h3>本次引用</h3>
              </div>
              <Icon name="bookOpen" size={18} />
            </div>
            {db.materials.slice(0, 2).map((mat, index) => (
              <button
                key={mat.id}
                type="button"
                className={`flex w-full items-center gap-[10px] border-0 border-t border-[#edf0e9] bg-transparent py-[11px] text-left ${
                  index === 0 ? "mt-[11px]" : ""
                }`}
                onClick={() => onNavigate("library")}
              >
                <span
                  className={`grid h-[38px] w-[34px] flex-[0_0_34px] place-items-center rounded-[8px] font-mono text-[9.5px] font-bold ${
                    mat.format === "PDF"
                      ? "bg-[#f8e9e3] text-[#b5684d]"
                      : "bg-[#e8eef7] text-[#547293]"
                  }`}
                >
                  {mat.format}
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-[2px]">
                  <strong className="truncate text-[13px] font-[650]">{mat.name}</strong>
                  <small className="text-[11.5px] text-muted">
                    {mat.concepts.slice(0, 2).join(" · ")} · {mat.quotePage}
                  </small>
                </span>
                <Icon name="chevronRight" size={15} />
              </button>
            ))}
          </section>

          <section className="mt-auto rounded-[var(--radius-lg)] bg-forest p-[21px] text-[#f2f6ef] shadow-forest">
            <span className="text-[10.5px] font-[750] tracking-[0.13em] text-lime">接下来</span>
            <h3 className="mt-[9px] mb-[7px] text-[16px] leading-[1.45] font-[650]">
              用 3 道自适应题验证是否真正掌握
            </h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-[rgba(239,246,236,0.64)]">
              AI 会依据你的答题结果与用时，自动调整明天的迁移练习。
            </p>
            <button
              type="button"
              className="mt-[14px] flex items-center gap-[6px] border-0 bg-transparent p-0 text-[12.5px] font-[680] text-lime"
              onClick={() => onNavigate("assessment")}
            >
              进入模拟测评 <Icon name="arrowRight" size={15} />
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
        title={
          <>
            把资料变成
            <br className="block" />
            可学习、可引用的知识。
          </>
        }
        description="上传课程讲义或技术文档后，后端会自动解析知识点、建立原文页码定位，并注入 AI 答疑上下文。"
        actions={
          <>
            <span className="status-chip complete">
              <span className="h-[7px] w-[7px] rounded-full bg-[#679c5b] shadow-[0_0_0_4px_rgba(103,156,91,0.16)]" />{" "}
              解析服务在线
            </span>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
            >
              <Icon name="upload" size={15} /> {uploading ? "解析中…" : "上传资料"}
            </motion.button>
          </>
        }
      />

      <input
        ref={fileInputRef}
        className="sr-only"
        type="file"
        accept=".pdf,.doc,.docx,.md,.txt"
        multiple
        onChange={handleFileChange}
      />

      <motion.div
        className="grid grid-cols-[minmax(0,1.4fr)_minmax(290px,0.82fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="flex min-w-0 flex-col gap-[14px]">
          <div
            className={`flex min-h-[174px] items-center gap-[22px] rounded-[var(--radius-lg)] border-[1.5px] border-dashed px-7 py-6 transition-colors duration-[160ms] ${
              dragActive
                ? "border-[#8cb266] bg-[#f2f8ea]"
                : "border-[#c4d3bc] bg-[linear-gradient(135deg,rgba(247,250,243,0.94),rgba(252,249,242,0.88))] hover:border-[#8cb266] hover:bg-[#f2f8ea]"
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
            <div className="relative h-[88px] w-[96px] flex-[0_0_96px]">
              <span className="absolute top-[5px] left-[13px] flex h-[68px] w-[55px] -rotate-[11deg] flex-col gap-1 rounded-[9px] bg-[#edf1e8] p-[10px] shadow-[0_10px_22px_rgba(45,65,44,0.1)]" />
              <span className="absolute top-[9px] left-[26px] flex h-[68px] w-[55px] rotate-[5deg] flex-col gap-1 rounded-[9px] bg-white p-[10px] text-[#799a69] shadow-[0_10px_22px_rgba(45,65,44,0.1)]">
                <Icon name="file" size={22} />
                <i className="h-[2.5px] w-[27px] rounded-[3px] bg-[#dce2d8]" />
                <i className="h-[2.5px] w-[27px] rounded-[3px] bg-[#dce2d8]" />
                <i className="h-[2.5px] w-[19px] rounded-[3px] bg-[#dce2d8]" />
              </span>
              <span className="absolute right-[2px] bottom-[2px] grid h-8 w-8 place-items-center rounded-full border-[3px] border-[#f6f9f1] bg-forest text-lime">
                <Icon name="plus" size={16} />
              </span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="mt-0 mb-[5px] text-[17px] font-bold tracking-[-0.02em]">
                拖入资料，自动解析知识点
              </h3>
              <p className="mt-0 mb-[13px] text-[12.5px] text-muted">
                支持 PDF、DOCX、Markdown，单文件上限 50 MB，实时建立引用索引
              </p>
              <button
                className="button secondary compact"
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                选择本地文件
              </button>
            </div>
            <div className="flex max-w-[150px] items-start gap-[6px] text-[11px] leading-[1.55] text-muted-light [&_svg]:mt-[2px] [&_svg]:flex-none [&_svg]:text-[#8c9984]">
              <Icon name="lock" size={14} /> 资料仅用于你的个人学习服务，不进入公共训练集
            </div>
          </div>

          <section className="card p-[22px]">
            <div className="card-heading">
              <div>
                <span className="section-kicker">MY MATERIALS</span>
                <h3>我的资料库</h3>
              </div>
              <span className="duration-badge">{db.materials.length} 份资料</span>
            </div>

            <div className="mt-3 flex flex-col gap-1">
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
                      className={`flex min-h-[68px] w-full cursor-pointer items-center gap-3 rounded-[12px] border px-[11px] py-[10px] text-left transition-colors duration-150 ${
                        isSelected
                          ? "border-[#d6e4cc] bg-[#f3f8ee]"
                          : "border-transparent bg-transparent hover:bg-[#f8faf5]"
                      }`}
                      onClick={() => setSelectedId(doc.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") setSelectedId(doc.id);
                      }}
                    >
                      <span
                        className={`grid h-[42px] w-9 flex-[0_0_36px] place-items-center rounded-[8px] font-mono text-[9.5px] font-bold ${
                          FORMAT_BADGE_STYLES[doc.format.toLowerCase()] ??
                          "bg-[#e9f1e9] text-[#507557]"
                        }`}
                      >
                        {doc.format}
                      </span>
                      <span className="flex min-w-0 flex-1 flex-col gap-[3px]">
                        <strong className="truncate text-[13.5px] font-[650]">{doc.name}</strong>
                        <small className="text-[11.5px] text-muted">
                          {doc.size} · {doc.pages} · {doc.uploadedAt}
                        </small>
                      </span>
                      <span
                        className={`flex min-w-[58px] items-center justify-end gap-1 text-[11.5px] font-semibold ${
                          doc.status === "processing" ? "text-[#9c8148]" : "text-[#5e8253]"
                        }`}
                      >
                        <Icon name="check" size={13} /> 已解析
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

        <aside className="flex flex-col gap-[14px]">
          {selectedDocument && (
            <>
              <section className="card p-[21px]">
                <div className="flex items-center gap-[10px]">
                  <span className="grid h-[38px] w-[38px] flex-[0_0_38px] place-items-center rounded-[11px] bg-[#e4f0dc] text-[#4e7142]">
                    <Icon name="sparkles" size={19} />
                  </span>
                  <div>
                    <small className="text-[11px] text-muted-light">AI 知识提取</small>
                    <h3 className="mt-[2px] mb-0 text-[15.5px] font-bold">
                      已建立 {selectedDocument.concepts.length} 个关联知识点
                    </h3>
                  </div>
                </div>
                <div className="mt-[15px] mb-[10px] truncate rounded-[9px] bg-[#f4f6f0] px-[11px] py-[9px] text-[12.5px] font-[560] text-ink-soft">
                  {selectedDocument.name}
                </div>
                <div className="flex items-center justify-between text-[12px] text-muted">
                  <span>大纲覆盖率</span>
                  <strong className="font-mono text-[13px] text-[#47683c]">
                    {selectedDocument.coverage}%
                  </strong>
                </div>
                <div className="mt-[7px] h-[5px] overflow-hidden rounded-full bg-[#e9ede6]">
                  <motion.i
                    key={selectedDocument.id}
                    className="block h-full rounded-[inherit] bg-[linear-gradient(90deg,#8ec06f,#b9dd82)]"
                    initial={{ width: 0 }}
                    animate={{ width: `${selectedDocument.coverage}%` }}
                    transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                  />
                </div>
                <div className="mt-[13px] flex flex-wrap gap-[6px]">
                  {selectedDocument.concepts.map((concept, index) => (
                    <span
                      key={concept}
                      className="inline-flex items-center gap-[6px] rounded-[8px] border border-[#dfe5da] bg-white px-[9px] py-[6px] text-[12px] font-[540] text-ink-soft"
                    >
                      <i
                        className={`h-[5px] w-[5px] rounded-full ${
                          index === 1
                            ? "bg-[#77a859] shadow-[0_0_0_3px_rgba(119,168,89,0.16)]"
                            : "bg-[#9db097]"
                        }`}
                      />{" "}
                      {concept}
                    </span>
                  ))}
                </div>
                <div className="mt-[14px] flex items-start gap-2 rounded-[11px] border border-[#dfe7d7] bg-[#f5f9f0] px-3 py-[11px] [&_svg]:mt-[2px] [&_svg]:flex-none [&_svg]:text-[#78995e]">
                  <Icon name="lightbulb" size={15} />
                  <p className="m-0 text-[12px] leading-[1.55] text-muted">
                    <strong className="font-[680] text-[#496640]">已映射到当前学习计划</strong>
                    <br />「{selectedDocument.concepts[0]}」已关联至今日与本周核心任务。
                  </p>
                </div>
              </section>

              <section className="card p-5">
                <div className="card-heading items-center">
                  <div>
                    <span className="section-kicker">REFERENCE PREVIEW</span>
                    <h3>可追溯原文片段</h3>
                  </div>
                  <span className="rounded-[6px] bg-[#f0f3ec] px-2 py-1 font-mono text-[11px] font-semibold text-[#6b786d]">
                    {selectedDocument.quotePage}
                  </span>
                </div>
                <blockquote className="mt-[14px] mr-0 mb-3 ml-0 border-l-[2.5px] border-[#bed6ac] pl-[14px] font-serif text-[15.5px] leading-[1.65] text-[#435548] italic">
                  “{selectedDocument.quote}”
                </blockquote>
                <div className="flex items-center gap-[6px] text-[11.5px] text-muted">
                  <Icon name="file" size={14} />
                  <span>{selectedDocument.name}</span>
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

          <section className="flex items-center gap-3 rounded-[var(--radius-md)] bg-forest p-[18px] text-[#f2f6ef] shadow-forest [&>svg]:text-lime">
            <Icon name="layers" size={20} />
            <div className="flex flex-col gap-[2px]">
              <strong className="font-serif text-[24px] leading-[1.1] font-normal">
                {db.materials.length} 份
              </strong>
              <span className="text-[11px] text-[rgba(240,246,237,0.56)]">资料已入库</span>
            </div>
            <div className="ml-auto flex flex-col gap-[2px] border-l border-white/[0.14] pl-[15px]">
              <strong className="font-serif text-[24px] leading-[1.1] font-normal">
                {totalConcepts}
              </strong>
              <span className="text-[11px] text-[rgba(240,246,237,0.56)]">个知识点索引</span>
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
        title={
          <>
            做题不是目的，
            <br className="block" />
            看清掌握程度才是。
          </>
        }
        description="3 道自适应题，覆盖概念判断、场景选择与代码阅读；交卷后实时更新掌握度与学习计划。"
        actions={
          <span className="inline-flex items-center gap-[6px] rounded-[10px] border border-[#e4dbc7] bg-[#fbf7ed] px-3 py-2 font-mono text-[13px] font-semibold text-[#84663a] tabular-nums">
            <Icon name="timer" size={15} /> {formatTime(timeLeft)}
          </span>
        }
      />

      <motion.div
        className="grid grid-cols-[minmax(0,1.43fr)_minmax(275px,0.72fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between gap-[15px] border-b border-[var(--line)] px-6 pt-5 pb-[17px]">
            <div>
              <span className="section-kicker">ADAPTIVE CHECK · 01</span>
              <h3 className="mt-1 mb-0 text-[17px] font-bold">依赖注入掌握检查</h3>
            </div>
            <div className="flex items-center gap-[6px]" aria-label="测评进度">
              {questions.map((item, index) => {
                const isDone = index < questionIndex || completed;
                const isActive = index === questionIndex && !completed;
                return (
                  <span
                    key={item.id}
                    className={`grid h-[27px] w-[27px] place-items-center rounded-full border font-mono text-[11px] font-[650] transition-all duration-200 ${
                      isActive
                        ? "border-forest bg-forest text-lime"
                        : isDone
                          ? "border-[#aed08f] bg-[#e6f3dc] text-[#4b6d3c]"
                          : "border-[#dce1d7] bg-[#fafbf8] text-muted-light"
                    }`}
                  >
                    {isDone ? <Icon name="check" size={11} /> : index + 1}
                  </span>
                );
              })}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!completed ? (
              <motion.div
                key={question.id}
                className="px-[26px] pt-[26px] pb-[22px]"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                <div className="flex items-center gap-2 text-[12px] text-muted">
                  <span className="rounded-[6px] bg-[#edf2e7] px-2 py-1 text-[11px] font-[650] text-[#546e48]">
                    {question.type}
                  </span>
                  <span
                    className={`rounded-[6px] px-2 py-1 text-[11px] font-[650] ${
                      DIFFICULTY_STYLES[question.difficulty] ?? ""
                    }`}
                  >
                    {question.difficulty}
                  </span>
                  <span>预计 2 分钟</span>
                </div>
                <div className="mt-[18px] mb-5 grid grid-cols-[38px_1fr] gap-[10px]">
                  <span className="font-serif text-[30px] leading-none text-[#96ad8b]">
                    {String(questionIndex + 1).padStart(2, "0")}
                  </span>
                  <h2 className="m-0 text-[20px] leading-[1.48] font-[680] tracking-[-0.025em]">
                    {question.prompt}
                  </h2>
                </div>

                <div className="flex flex-col gap-[9px]">
                  {question.options.map((option, index) => {
                    const isSelected = selected === index;
                    const isCorrect = submitted && index === question.correct;
                    const isWrong = submitted && selected === index && index !== question.correct;

                    const btnState = isCorrect
                      ? "border-[#93bd7b] bg-[#edf7e6] text-[#2f5223]"
                      : isWrong
                        ? "border-[#e2ab91] bg-[#fcf0e9] text-[#844e39]"
                        : isSelected
                          ? "border-[#84b06a] bg-[#eff7e8] text-[#2d4924]"
                          : "border-[#dfe4dc] bg-[#fbfcf9] text-ink-soft hover:enabled:border-[#c2d4ba] hover:enabled:bg-[#f6faf2]";

                    const badgeState = isCorrect
                      ? "border-[#4f7742] bg-[#4f7742] text-white"
                      : isWrong
                        ? "border-[#c57c58] bg-[#c57c58] text-white"
                        : isSelected
                          ? "border-forest bg-forest text-lime"
                          : "border-[#d7ded3] bg-white text-[#7e8a81]";

                    return (
                      <motion.button
                        key={option}
                        type="button"
                        whileHover={!submitted ? { x: 3 } : undefined}
                        whileTap={!submitted ? { scale: 0.99 } : undefined}
                        className={`flex min-h-[54px] items-center gap-3 rounded-[13px] border px-[14px] text-left transition-colors duration-150 ${btnState}`}
                        onClick={() => !submitted && setSelected(index)}
                        disabled={submitted}
                      >
                        <span
                          className={`grid h-7 w-7 flex-[0_0_28px] place-items-center rounded-[8px] border font-mono text-[11.5px] font-[650] ${badgeState}`}
                        >
                          {String.fromCharCode(65 + index)}
                        </span>
                        <strong className="flex-1 text-[14px] font-[560]">{option}</strong>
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
                    className={`answer-feedback relative pr-[110px] ${
                      selected === question.correct ? "success" : "review"
                    }`}
                  >
                    <Icon
                      name={selected === question.correct ? "checkCircle" : "lightbulb"}
                      size={18}
                    />
                    <div>
                      <strong>
                        {selected === question.correct ? "回答正确" : "这题需要再看一步"}
                      </strong>
                      <p>{question.explanation}</p>
                    </div>
                    <span className="absolute top-[10px] right-[10px] rounded-[6px] bg-white/[0.72] px-2 py-1 text-[10.5px] font-semibold">
                      已记入证据
                    </span>
                  </motion.div>
                )}

                <div className="mt-5 flex items-center justify-between gap-[10px] border-t border-[#edf0ea] pt-4">
                  <span className="flex items-center gap-[5px] text-[12px] text-muted-light">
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
                      <Icon name="arrowRight" size={15} />
                    </motion.button>
                  ) : (
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      className="button primary compact"
                      type="button"
                      onClick={submitAnswer}
                      disabled={selected === null}
                    >
                      提交答案 <Icon name="arrowRight" size={15} />
                    </motion.button>
                  )}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="result"
                className="relative flex min-h-[480px] flex-col items-center justify-center overflow-hidden px-7 py-[38px] text-center"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_SNAPPY}
              >
                <motion.span
                  className="mb-4 grid h-[68px] w-[68px] place-items-center rounded-[20px] bg-[#ebf5da] text-[#5b853e] shadow-[0_12px_28px_rgba(91,133,62,0.18)]"
                  initial={{ scale: 0.5, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SPRING_SNAPPY}
                >
                  <Icon name="trophy" size={32} />
                </motion.span>
                <span className="section-kicker">CHECK COMPLETE</span>
                <h2 className="mt-[6px] mb-0 text-[26px] font-[710] tracking-[-0.035em]">
                  这次测评，比上一次更稳了。
                </h2>
                <p className="mt-[10px] mb-[22px] max-w-[460px] text-[13.5px] leading-[1.7] text-muted">
                  你答对了 {score} / {questions.length} 题。掌握度、证据链与明日计划建议已同步刷新。
                </p>
                <div className="mb-5 flex gap-[10px]">
                  <div className="min-w-[104px] rounded-[13px] border border-[#e4e8e0] bg-[#fbfcf9] px-4 py-[13px]">
                    <span className="mb-1 block text-[11.5px] text-muted">正确率</span>
                    <strong className="font-serif text-[28px] font-normal tabular-nums">
                      {Math.round((score / questions.length) * 100)}%
                    </strong>
                  </div>
                  <div className="min-w-[104px] rounded-[13px] border border-[#e4e8e0] bg-[#fbfcf9] px-4 py-[13px]">
                    <span className="mb-1 block text-[11.5px] text-muted">用时</span>
                    <strong className="font-serif text-[28px] font-normal tabular-nums">
                      {formatTime(8 * 60 + 30 - timeLeft)}
                    </strong>
                  </div>
                  <div className="min-w-[104px] rounded-[13px] border border-[#e4e8e0] bg-[#fbfcf9] px-4 py-[13px]">
                    <span className="mb-1 block text-[11.5px] text-muted">掌握度</span>
                    <strong className="font-serif text-[28px] font-normal text-[#4e7e38] tabular-nums">
                      +{masteryDelta}
                    </strong>
                  </div>
                </div>
                <div className="mb-5 flex w-full max-w-[460px] items-center gap-[11px] rounded-[13px] border border-[#d9e6d0] bg-[#f3f9ee] px-[14px] py-[13px] text-left">
                  <span className="ai-badge">
                    <Icon name="sparkles" size={15} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-[13px] text-[#3c5b33]">
                      学习计划建议已自动更新
                    </strong>
                    <p className="mt-[3px] mb-0 text-[12px] leading-[1.55] text-muted">
                      可前往「学习计划」查看最新的差异对比，并决定是否应用或撤回。
                    </p>
                  </div>
                </div>
                <div className="flex gap-[10px]">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button primary compact"
                    type="button"
                    onClick={() => onNavigate("report")}
                  >
                    查看学习报告 <Icon name="arrowRight" size={15} />
                  </motion.button>
                  <button className="button secondary compact" type="button" onClick={restart}>
                    <Icon name="refresh" size={15} /> 再练一次
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        <aside className="flex flex-col gap-[14px]">
          <section className="card p-[21px]">
            <span className="section-kicker">THIS CHECK</span>
            <h3 className="mt-[6px] mb-[14px] text-[16px] font-bold">本次测评概览</h3>
            <div className="flex justify-between border-t border-[#edf0e9] py-[9px] text-[12.5px] text-muted">
              <span>题目数量</span>
              <strong className="font-mono text-[12.5px] font-semibold text-ink">
                {questions.length} 题
              </strong>
            </div>
            <div className="flex justify-between border-t border-[#edf0e9] py-[9px] text-[12.5px] text-muted">
              <span>已用时间</span>
              <strong className="font-mono text-[12.5px] font-semibold text-ink">
                {formatTime(8 * 60 + 30 - timeLeft)}
              </strong>
            </div>
            <div className="flex justify-between border-t border-[#edf0e9] py-[9px] text-[12.5px] text-muted">
              <span>当前得分</span>
              <strong className="font-mono text-[12.5px] font-semibold text-ink">
                {score} / {completed ? questions.length : questionIndex + 1}
              </strong>
            </div>
            <div className="mt-[14px] border-t border-[#edf0e9] pt-3">
              <span className="mb-[10px] block text-[11.5px] font-semibold text-muted">
                知识点覆盖
              </span>
              {[
                { label: "依赖注入 48%", width: "48%" },
                { label: "Bean 生命周期 32%", width: "32%" },
                { label: "配置管理 20%", width: "20%" },
              ].map((bar) => (
                <div
                  key={bar.label}
                  className="relative mb-[7px] flex h-6 items-center overflow-hidden rounded-[6px] bg-[#f2f4ee]"
                >
                  <i
                    className="absolute inset-y-0 left-0 rounded-[6px] bg-[#dbe9cf]"
                    style={{ width: bar.width }}
                  />
                  <em className="relative z-[1] pl-[9px] text-[11px] font-semibold text-[#3f5739] not-italic">
                    {bar.label}
                  </em>
                </div>
              ))}
            </div>
          </section>

          <section className="card p-[21px]">
            <span className="mb-3 grid h-9 w-9 place-items-center rounded-[10px] bg-[#ebf3e4] text-[#4e7142]">
              <Icon name="target" size={18} />
            </span>
            <h3 className="mt-0 mb-[7px] text-[15.5px] font-bold">怎么判断是否掌握？</h3>
            <p className="mt-0 mb-3 text-[12.5px] leading-[1.6] text-muted">
              不是答对一次就算掌握。系统会结合题型、难度、作答时长与间隔复习共同更新。
            </p>
            <ul className="m-0 flex list-none flex-col gap-[7px] p-0">
              <li className="flex items-center gap-[7px] text-[12.5px] text-ink-soft [&_svg]:text-[#679455]">
                <Icon name="check" size={13} /> 客观题即时批改与归因
              </li>
              <li className="flex items-center gap-[7px] text-[12.5px] text-ink-soft [&_svg]:text-[#679455]">
                <Icon name="check" size={13} /> 证据写入学习者模型
              </li>
              <li className="flex items-center gap-[7px] text-[12.5px] text-ink-soft [&_svg]:text-[#679455]">
                <Icon name="check" size={13} /> 自动生成计划调整建议
              </li>
            </ul>
          </section>

          <button
            className="flex items-center gap-[11px] rounded-[var(--radius-md)] border border-[#dce5d4] bg-[#f5f9f0] p-4 text-left text-[#3f5d36] transition-colors duration-150 hover:border-[#c5d7b7] hover:bg-[#edf5e4]"
            type="button"
            onClick={() =>
              onAskAgent(
                `我在做这道题有点卡住：${question.prompt}，请只给我思路提示，不要直接给答案`,
              )
            }
          >
            <Icon name="lightbulb" size={19} />
            <span className="flex flex-1 flex-col gap-[2px]">
              <strong className="text-[13.5px] font-[680]">被卡住了？</strong>
              <small className="text-[11.5px] text-muted">向 AI 索要一个不直接剧透的思路提示</small>
            </span>
            <Icon name="arrowUpRight" size={15} />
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

const REPORT_KPI_CLASS =
  "rounded-[18px] border border-[var(--line)] bg-white/[0.84] px-5 py-[19px] shadow-sm";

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

  // Build SVG coordinates for trendPoints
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
        title={
          <>
            你的进步，
            <br className="block" />
            藏在每一次练习里。
          </>
        }
        description={`本周你已完成 ${report.completedTasks} / ${report.totalTasks} 个计划任务，所有指标由后端学习记录实时汇总。`}
        actions={
          <>
            <span className="status-chip">
              <Icon name="calendar" size={13} /> 本周实时汇总
            </span>
            <motion.button
              whileTap={{ scale: 0.97 }}
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("请帮我总结本周学习报告，并给出下周建议")}
            >
              <Icon name="sparkles" size={15} /> 让 AI 解读
            </motion.button>
          </>
        }
      />

      <motion.div className="grid grid-cols-4 gap-3" variants={staggerItem}>
        <motion.article
          className={REPORT_KPI_CLASS}
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-semibold text-muted">
            <span>学习时长</span>
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#f1f4ee] text-[#546e5a]">
              <Icon name="clock" size={17} />
            </span>
          </div>
          <strong className="mt-3 mb-[6px] block font-serif text-[36px] leading-none font-normal tracking-[-0.03em] tabular-nums">
            {report.hours}
            <small className="ml-[2px] font-sans text-[13px] font-[550] text-muted">h</small>{" "}
            {report.minutes}
            <small className="ml-[2px] font-sans text-[13px] font-[550] text-muted">m</small>
          </strong>
          <p className="m-0 flex items-center gap-1 text-[12px] font-[560] text-[#4d783d]">
            <Icon name="arrowUpRight" size={13} /> 比上周多 38 分钟
          </p>
        </motion.article>

        <motion.article
          className={REPORT_KPI_CLASS}
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-semibold text-muted">
            <span>任务完成率</span>
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#f1f4ee] text-[#546e5a]">
              <Icon name="checkCircle" size={17} />
            </span>
          </div>
          <strong className="mt-3 mb-[6px] block font-serif text-[36px] leading-none font-normal tracking-[-0.03em] tabular-nums">
            {report.completionRate}
            <small className="ml-[2px] font-sans text-[13px] font-[550] text-muted">%</small>
          </strong>
          <p className="m-0 flex items-center gap-1 text-[12px] font-[560] text-[#4d783d]">
            <Icon name="arrowUpRight" size={13} /> 已完成 {report.completedTasks} 项
          </p>
        </motion.article>

        <motion.article
          className={REPORT_KPI_CLASS}
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-semibold text-muted">
            <span>知识掌握</span>
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[#f1f4ee] text-[#546e5a]">
              <Icon name="target" size={17} />
            </span>
          </div>
          <strong className="mt-3 mb-[6px] block font-serif text-[36px] leading-none font-normal tracking-[-0.03em] tabular-nums">
            {report.overallMastery}
            <small className="ml-[2px] font-sans text-[13px] font-[550] text-muted">/100</small>
          </strong>
          <p className="m-0 flex items-center gap-1 text-[12px] font-[560] text-[#4d783d]">
            <Icon name="arrowUpRight" size={13} /> 本周 {report.masteryDelta >= 0 ? "+" : ""}
            {report.masteryDelta}
          </p>
        </motion.article>

        <motion.article
          className="rounded-[18px] border border-transparent bg-[radial-gradient(circle_at_100%_0%,rgba(201,239,127,0.16),transparent_44%),var(--forest)] px-5 py-[19px] text-[#f4f8f0] shadow-forest"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between text-[12px] font-semibold text-[rgba(240,247,237,0.65)]">
            <span>学习连续性</span>
            <span className="grid h-8 w-8 place-items-center rounded-[9px] bg-[rgba(201,239,127,0.14)] text-lime">
              <Icon name="flame" size={17} />
            </span>
          </div>
          <strong className="mt-3 mb-[6px] block font-serif text-[36px] leading-none font-normal tracking-[-0.03em] tabular-nums">
            {report.streakDays}
            <small className="ml-[2px] font-sans text-[13px] font-[550] text-[rgba(240,247,237,0.65)]">
              天
            </small>
          </strong>
          <p className="m-0 flex items-center gap-1 text-[12px] text-lime">
            距离个人新纪录还差 3 天
          </p>
        </motion.article>
      </motion.div>

      <motion.div
        className="mt-[14px] grid grid-cols-[minmax(0,1.46fr)_minmax(275px,0.78fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card p-[23px]">
          <div className="card-heading">
            <div>
              <span className="section-kicker">MASTERY TREND</span>
              <h3>知识掌握趋势</h3>
            </div>
            <div className="flex gap-[14px] text-[11.5px] text-muted">
              <span className="inline-flex items-center gap-[6px]">
                <i className="h-[3px] w-[10px] rounded-full bg-forest" /> 掌握度
              </span>
              <span className="inline-flex items-center gap-[6px]">
                <i className="h-[3px] w-[10px] rounded-full bg-[#9db885]" /> 目标线
              </span>
            </div>
          </div>

          <div className="mt-[14px] mb-2 flex items-end gap-3">
            <div className="flex items-baseline gap-2">
              <strong className="font-serif text-[40px] leading-none font-normal">
                {activePoint?.value ?? report.overallMastery}
              </strong>
              <span className="text-[12px] text-muted">
                {activePoint?.note ?? "当前掌握度"}
              </span>
            </div>
            <span className="mb-1 inline-flex items-center gap-[3px] rounded-[7px] bg-[#e9f5e3] px-2 py-1 text-[11.5px] font-[650] text-[#487338]">
              <Icon name="arrowUpRight" size={13} /> +{Math.max(1, report.masteryDelta)} 本周
            </span>
          </div>

          <div className="w-full overflow-visible">
            <svg
              className="h-auto w-full overflow-visible"
              viewBox="0 0 760 245"
              role="img"
              aria-label="本周知识掌握度趋势图"
            >
              <defs>
                <linearGradient id="reportAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#bce774" stopOpacity="0.4" />
                  <stop offset="100%" stopColor="#bce774" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g className="[&_line]:stroke-[#ebefe8] [&_line]:stroke-[1] [&_text]:fill-[#8c978e] [&_text]:font-mono [&_text]:text-[11px]">
                <line x1="56" y1="42" x2="736" y2="42" />
                <line x1="56" y1="96" x2="736" y2="96" />
                <line x1="56" y1="150" x2="736" y2="150" />
                <line x1="56" y1="204" x2="736" y2="204" />
                <text x="16" y="46">78</text>
                <text x="16" y="100">68</text>
                <text x="16" y="154">58</text>
                <text x="16" y="208">48</text>
              </g>
              <path
                className="fill-none stroke-[#b4c8a2] stroke-[1.5]"
                strokeDasharray="5 5"
                d="M56 88 H736"
              />
              <motion.path
                d={areaD}
                fill="url(#reportAreaGrad)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7 }}
              />
              <motion.path
                className="fill-none stroke-forest stroke-[2.6]"
                strokeLinecap="round"
                strokeLinejoin="round"
                d={lineD}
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
                    className={`transition-[r] duration-150 ${
                      hoveredIndex === idx
                        ? "fill-lime stroke-forest stroke-[3]"
                        : "fill-white stroke-forest stroke-[2.4]"
                    }`}
                  />
                </g>
              ))}
              <g className="[&_text]:fill-[#8c978e] [&_text]:font-mono [&_text]:text-[11px]">
                {coords.map((pt) => (
                  <text key={pt.label} x={pt.x} y="236" textAnchor="middle">
                    {pt.label}
                  </text>
                ))}
              </g>
            </svg>
          </div>
        </section>

        <aside className="card flex flex-col border-[#d8e3cf] bg-[linear-gradient(155deg,#f6faf0,#eef4e6)] p-[22px]">
          <div className="flex items-center gap-2 text-[12px] font-bold text-[#4c6946]">
            <span className="ai-badge">
              <Icon name="sparkles" size={15} />
            </span>
            <span>AI 周报解读</span>
          </div>
          <h3 className="mt-[14px] mb-2 text-[18px] leading-[1.4] font-[710]">
            你正在从“知道定义”走向“稳定判断”。
          </h3>
          <p className="mt-0 mb-4 text-[13px] leading-[1.65] text-[#586a55]">
            本周最大的进步不是刷了多少题，而是开始稳定使用「必需 / 可选」规则区分注入方式。
          </p>
          <div className="mb-[18px] flex flex-col gap-3">
            <div className="flex gap-[10px] rounded-[11px] border border-[#dde6d5] bg-white/[0.65] p-[11px]">
              <span className="font-serif text-[15px] text-[#849d6e]">01</span>
              <p className="m-0 text-[12px] leading-[1.55] text-muted">
                <strong className="mb-[2px] block text-[13px] text-ink">最明显的进步</strong>
                IoC 容器稳定保持已掌握，依赖注入得分稳步抬升。
              </p>
            </div>
            <div className="flex gap-[10px] rounded-[11px] border border-[#dde6d5] bg-white/[0.65] p-[11px]">
              <span className="font-serif text-[15px] text-[#849d6e]">02</span>
              <p className="m-0 text-[12px] leading-[1.55] text-muted">
                <strong className="mb-[2px] block text-[13px] text-ink">仍需关注</strong>
                Bean 生命周期缺少代码验证证据，建议下周安排 2 次小实验。
              </p>
            </div>
          </div>
          <button
            className="text-button mt-auto"
            type="button"
            onClick={() => onAskAgent("详细解读我本周的学习报告")}
          >
            展开完整解读 <Icon name="arrowUpRight" size={14} />
          </button>
        </aside>
      </motion.div>

      <motion.div
        className="mt-[14px] grid grid-cols-[minmax(0,1.32fr)_minmax(290px,0.92fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card p-[23px]">
          <div className="card-heading">
            <div>
              <span className="section-kicker">KNOWLEDGE CHANGE</span>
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
          <div className="mt-[18px] mb-4 flex flex-col gap-4">
            {report.knowledgeComparison.map((item) => {
              const delta = Math.max(0, item.score - item.previousScore);
              return (
                <div
                  className="grid grid-cols-[124px_1fr_44px_40px] items-center gap-3"
                  key={item.id}
                >
                  <div className="flex items-center gap-2">
                    <span className={`knowledge-dot ${item.tone}`} />
                    <strong className="text-[13px] font-[640]">{item.name}</strong>
                  </div>
                  <div className="relative h-[9px] overflow-hidden rounded-full bg-[#edf0ea]">
                    <motion.i
                      className="absolute inset-y-0 left-0 rounded-full bg-[#cfd8c9]"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.previousScore}%` }}
                      transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                    />
                    <motion.i
                      className={`absolute inset-y-0 rounded-full ${
                        COMPARE_AFTER_STYLES[item.tone] ?? "bg-[#6da462]"
                      }`}
                      initial={{ width: 0 }}
                      animate={{ width: `${delta}%` }}
                      style={{ left: `${item.previousScore}%` }}
                      transition={{ duration: 0.7, delay: 0.15, ease: EASE_EDITORIAL }}
                    />
                  </div>
                  <span className="text-right font-mono text-[12px] font-[650] text-[#4c783b]">
                    +{delta}
                  </span>
                  <strong className="text-right font-mono text-[12.5px] text-ink">
                    {item.score}%
                  </strong>
                </div>
              );
            })}
          </div>
          <div className="flex gap-4 text-[11.5px] text-muted">
            <span className="inline-flex items-center gap-[6px]">
              <i className="h-[9px] w-[9px] rounded-[3px] bg-[#cfd8c9]" /> 上周基线
            </span>
            <span className="inline-flex items-center gap-[6px]">
              <i className="h-[9px] w-[9px] rounded-[3px] bg-[#6da462]" /> 本周提升
            </span>
          </div>
        </section>

        <section className="flex flex-col rounded-[var(--radius-lg)] bg-[radial-gradient(circle_at_100%_0%,rgba(201,239,127,0.16),transparent_44%),var(--forest)] p-6 text-[#f3f7ef] shadow-forest">
          <div className="flex items-center justify-between">
            <span className="section-kicker !text-[rgba(236,244,232,0.52)]">NEXT WEEK</span>
            <span className="rounded-full bg-[rgba(201,239,127,0.14)] px-[9px] py-1 text-[11px] font-[650] text-lime">
              AI 建议
            </span>
          </div>
          <h3 className="mt-[14px] mb-2 text-[20px] leading-[1.38] font-[680]">
            下周，把 Bean 生命周期补成下一块拼图。
          </h3>
          <p className="m-0 text-[13px] leading-[1.65] text-[rgba(238,245,234,0.68)]">
            基于本周证据，建议减少重复阅读讲解，增加 2 次代码验证和 1 次间隔延迟测评。
          </p>
          <div className="mt-[18px] mb-5 flex items-center gap-[11px] rounded-[13px] border border-white/[0.11] bg-white/[0.055] p-[13px]">
            <span className="grid h-[34px] w-[34px] place-items-center rounded-[9px] bg-[rgba(201,239,127,0.15)] text-lime">
              <Icon name="target" size={17} />
            </span>
            <div>
              <small className="block text-[11px] text-[rgba(238,245,234,0.55)]">下周核心目标</small>
              <strong className="text-[13.5px] font-[650]">
                独立完成 Bean 生命周期初始化实验
              </strong>
            </div>
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="button lime mt-auto"
            type="button"
            onClick={() => onAskAgent("帮我制定下周学习计划")}
          >
            让 AI 制定下周计划 <Icon name="arrowRight" size={16} />
          </motion.button>
        </section>
      </motion.div>
    </motion.div>
  );
}
