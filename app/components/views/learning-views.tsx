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
            <br className="desktop-break" />
            再决定学什么。
          </>
        }
        description="每一项掌握度结论都关联具体作答与学习行为证据，支持随时验证并刷新置信度。"
        actions={
          <>
            <span className="status-chip complete">
              <i /> 诊断已完成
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

      <motion.div className="diagnosis-grid" variants={staggerItem}>
        <section className="card mastery-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">KNOWLEDGE MAP</span>
              <h3>Java 与 Spring Boot 掌握图谱</h3>
            </div>
            <div className="mastery-score">
              <strong>{overallMastery}</strong>
              <span>/100</span>
            </div>
          </div>

          <div className="mastery-summary">
            <div
              className="summary-ring"
              style={{
                background: `radial-gradient(circle at center, #f6f8f3 58%, transparent 59%), conic-gradient(#a6d276 0 ${overallMastery}%, #e4eae0 ${overallMastery}% 100%)`,
              }}
            >
              <span>整体</span>
              <strong>{overallMastery}</strong>
            </div>
            <div className="summary-copy">
              <strong>基础概念已建立，实践迁移证据仍需补强。</strong>
              <p>优先修复「依赖注入方式」和「Bean 生命周期」，再顺次推进配置管理与 AOP 基础。</p>
            </div>
            <span className="mastery-delta">+6 本周</span>
          </div>

          <div className="knowledge-list">
            {db.knowledgePoints.map((point, index) => (
              <div className="knowledge-row" key={point.id}>
                <div className="knowledge-name">
                  <span className={`knowledge-dot ${point.tone}`} />
                  <strong>{point.name}</strong>
                  <span className={`knowledge-status ${point.tone}`}>{point.status}</span>
                </div>
                <div className="knowledge-bar-row">
                  <div className="knowledge-bar">
                    <motion.i
                      className={`knowledge-bar-fill ${point.tone}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${point.score}%` }}
                      transition={{
                        duration: 0.72,
                        delay: 0.08 + index * 0.06,
                        ease: EASE_EDITORIAL,
                      }}
                    />
                  </div>
                  <strong>{point.score > 0 ? `${point.score}%` : "—"}</strong>
                </div>
                <p>{point.note}</p>
              </div>
            ))}
          </div>

          <div className="diagnosis-actions">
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

        <div className="side-stack">
          <section className="card evidence-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">EVIDENCE CHAIN</span>
                <h3>薄弱点证据</h3>
              </div>
              <span className="evidence-count">{db.evidence.length} 条</span>
            </div>
            {latestFail && (
              <div className="evidence-main">
                <span className="evidence-icon">
                  <Icon name="alert" size={19} />
                </span>
                <div>
                  <small>{latestFail.knowledgePointName} · 关键证据</small>
                  <p>{latestFail.detail}</p>
                </div>
              </div>
            )}
            <div className="evidence-timeline">
              {db.evidence.slice(0, 4).map((item) => (
                <div key={item.id}>
                  <i className={item.outcome === "fail" ? "" : "mint"} />
                  <span>{item.timeLabel}</span>
                  <strong>{item.summary}</strong>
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

          <section className="next-step-card">
            <span className="next-step-number">01</span>
            <div>
              <small>建议从这里开始</small>
              <h3>用「必需 / 可选」二分法重新判断依赖</h3>
              <p>预计 18 分钟 · 2 个示例 + 3 道变式题</p>
            </div>
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => onNavigate("tutor")}
              aria-label="开始建议学习"
            >
              <Icon name="arrowRight" size={17} />
            </motion.button>
          </section>
        </div>
      </motion.div>

      <motion.section className="card quick-check-card" variants={staggerItem}>
        <div className="quick-check-copy">
          <span className="eyebrow">
            <span />
            验证一下
          </span>
          <h3>2 分钟快速检查</h3>
          <p>提交后后端将实时更新你的「依赖注入方式」掌握度并写入证据链。</p>
          <span className="question-number">QUICK CHECK · 01</span>
        </div>
        <div className="quick-check-question">
          <p className="question-text">
            如果一个类必须依赖另一个 Bean 才能正常工作，下面哪种注入方式更合适？
          </p>
          <div className="answer-options">
            {["字段注入", "构造器注入", "Setter 注入", "方法注入"].map((option, index) => {
              const chosen = submitted ? db.diagnosisCheck.answer : selected;
              return (
                <motion.button
                  key={option}
                  whileTap={!submitted ? { scale: 0.98 } : undefined}
                  className={`${chosen === index ? "selected" : ""} ${submitted && index === correctAnswer ? "correct" : ""} ${submitted && chosen === index && index !== correctAnswer ? "wrong" : ""}`}
                  type="button"
                  onClick={() => !submitted && setSelected(index)}
                  disabled={submitted}
                >
                  <span>{String.fromCharCode(65 + index)}</span>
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
              className="button primary compact check-submit"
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
    return <span className="tok-anno">{line}</span>;
  }
  const tokens = line.split(/(\b(?:public|class|return|new)\b|\b(?:CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)\b)/g);
  return tokens.map((part, idx) => {
    if (/^(public|class|return|new)$/.test(part)) {
      return (
        <span key={idx} className="tok-kw">
          {part}
        </span>
      );
    }
    if (/^(CoffeeConfig|CoffeeBean|ArabicaCoffeeBean|CoffeeMaker)$/.test(part)) {
      return (
        <span key={idx} className="tok-type">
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
            <br className="desktop-break" />
            真正讲明白。
          </>
        }
        description="AI 已结合当前任务、昨天的错题和已上传的 2 份资料生成这节结构化辅导。"
        actions={
          <span className="ai-generated-chip">
            <Icon name="sparkles" size={14} /> AI 生成 · 已核对 {Math.min(2, db.materials.length)} 份资料
          </span>
        }
      />

      <motion.div className="tutor-layout" variants={staggerItem}>
        <section className="card tutor-main-card">
          <div className="tutor-tabs" role="tablist" aria-label="辅导内容">
            {tabs.map((item) => (
              <button
                key={item.id}
                className={`tutor-tab-btn ${tab === item.id ? "active" : ""}`}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {tab === item.id && (
                  <motion.span
                    layoutId="tutor-tab-pill"
                    className="tutor-tab-pill"
                    transition={SPRING_SNAPPY}
                  />
                )}
                <span className="tutor-tab-label">
                  <Icon name={item.icon} size={15} /> {item.label}
                </span>
              </button>
            ))}
          </div>

          <AnimatePresence mode="wait">
            {tab === "explain" && (
              <motion.div
                key="tab-explain"
                className="tutor-tab-content"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <div className="tutor-intro">
                  <span className="tutor-number">01</span>
                  <div>
                    <span className="section-kicker">核心直觉</span>
                    <h2>构造器注入，把依赖从「藏起来」变成「写在门口」。</h2>
                    <p>
                      如果一个对象没有某个依赖就无法工作，就应该在创建它时明确要求这个依赖。Spring 容器会在构造对象前准备好并传入它。
                    </p>
                  </div>
                </div>

                <div className="explain-steps">
                  <article>
                    <span>1</span>
                    <div>
                      <small>WHY · 为什么需要</small>
                      <h3>让「缺失依赖」在启动期提前暴露</h3>
                      <p>
                        字段注入可能让对象先创建成功，直到调用方法才抛出空指针。构造器注入会在应用启动时立即失败，问题更早、更清晰。
                      </p>
                    </div>
                  </article>
                  <article>
                    <span>2</span>
                    <div>
                      <small>HOW · 怎么判断</small>
                      <h3>先问：它是必需品还是可选项？</h3>
                      <p>
                        必需依赖优先使用构造器注入（并搭配 final 字段）；可选依赖再考虑 Setter 注入。字段注入虽然短，但隐藏了真实依赖。
                      </p>
                      <div className="rule-pills">
                        <span>
                          <i className="mint" /> 必需 → 构造器注入
                        </span>
                        <span>
                          <i className="sand" /> 可选 → Setter 注入
                        </span>
                      </div>
                    </div>
                  </article>
                  <article>
                    <span>3</span>
                    <div>
                      <small>TRANSFER · 迁移到代码</small>
                      <h3>在 CoffeeMaker 中观察容器装配</h3>
                      <p>
                        把 CoffeeBean 写进 CoffeeMaker 的构造参数，观察 Spring 如何先准备 Bean 再调用构造器。
                      </p>
                      <button
                        className="inline-code-link"
                        type="button"
                        onClick={() => setTab("code")}
                      >
                        查看对应的 Java 代码 <Icon name="arrowRight" size={14} />
                      </button>
                    </div>
                  </article>
                </div>

                <div className="tutor-bottom-note">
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
                className="tutor-tab-content"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <div className="code-intro">
                  <div>
                    <span className="section-kicker">MINIMAL SPRING BOOT EXAMPLE</span>
                    <h2>把依赖写进构造参数</h2>
                    <p>下面是一个最小化的 Spring Boot 配置示例，注意 CoffeeMaker 的构造器签名。</p>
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

                <div className="code-window">
                  <div className="code-window-bar">
                    <span>
                      <i />
                      <i />
                      <i />
                    </span>
                    <strong>CoffeeConfig.java</strong>
                    <span>Java 21 · Spring Boot 3</span>
                  </div>
                  <div className="code-body">
                    {CODE_SAMPLE.split("\n").map((line, index) => (
                      <div className="code-line" key={index}>
                        <span className="code-ln">{index + 1}</span>
                        <span>{renderHighlightedLine(line)}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="code-annotation">
                  <span className="annotation-index">01</span>
                  <div>
                    <strong>Bean 声明</strong>
                    <p>
                      <code>@Bean</code> 告诉 Spring：该方法返回的对象交由 IoC 容器统一托管。
                    </p>
                  </div>
                </div>
                <div className="code-annotation">
                  <span className="annotation-index">02</span>
                  <div>
                    <strong>构造器参数注入</strong>
                    <p>
                      Spring 检测到 <code>CoffeeBean</code> 参数后，会先准备该 Bean 实例，再注入构造器。
                    </p>
                  </div>
                </div>
                <motion.button
                  whileTap={{ scale: 0.97 }}
                  className="button primary compact code-next"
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
                className="tutor-tab-content check-tab-content"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
              >
                <span className="eyebrow">
                  <span />
                  理解检查 · 01
                </span>
                <h2>如果 CoffeeMaker 的奶泡机依赖是可选的，哪种方式更合适？</h2>
                <p className="check-lead">先凭直觉判断，提交后系统会记录本次掌握证据并给出解析。</p>
                <div className="large-answer-options">
                  {["字段注入", "构造器注入", "Setter 注入"].map((option, index) => {
                    const chosen = checked ? db.tutor.understandingAnswer : selected;
                    return (
                      <motion.button
                        key={option}
                        whileTap={!checked ? { scale: 0.985 } : undefined}
                        className={`${chosen === index ? "selected" : ""} ${checked && index === 2 ? "correct" : ""} ${checked && chosen === index && index !== 2 ? "wrong" : ""}`}
                        type="button"
                        onClick={() => !checked && setSelected(index)}
                        disabled={checked}
                      >
                        <span>{String.fromCharCode(65 + index)}</span>
                        <strong>{option}</strong>
                        <small>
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
                    <div className="check-complete">
                      <Icon name="checkCircle" size={16} />
                      <span>本次理解检查已同步至学习证据库</span>
                      <button
                        type="button"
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
                    className="button primary compact check-submit"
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

        <aside className="tutor-side">
          <section className="card lesson-goal-card">
            <span className="section-kicker">LESSON GOAL</span>
            <h3>这节结束后，你应该能…</h3>
            <ul>
              <li>
                <Icon name="check" size={14} /> 清晰区分 IoC 与 DI
              </li>
              <li>
                <Icon name="check" size={14} /> 解释构造器注入的核心优势
              </li>
              <li>
                <Icon name="check" size={14} /> 准确判断必需 / 可选依赖
              </li>
            </ul>
            <div className="lesson-time">
              <Icon name="clock" size={14} /> 建议用时 18 分钟
            </div>
          </section>

          <section className="card citation-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">SOURCES</span>
                <h3>本次引用</h3>
              </div>
              <Icon name="bookOpen" size={18} />
            </div>
            {db.materials.slice(0, 2).map((mat) => (
              <button key={mat.id} type="button" onClick={() => onNavigate("library")}>
                <span
                  className={`file-type ${mat.format === "PDF" ? "pdf" : "doc"}`}
                >
                  {mat.format}
                </span>
                <span>
                  <strong>{mat.name}</strong>
                  <small>
                    {mat.concepts.slice(0, 2).join(" · ")} · {mat.quotePage}
                  </small>
                </span>
                <Icon name="chevronRight" size={15} />
              </button>
            ))}
          </section>

          <section className="up-next-card">
            <span>接下来</span>
            <h3>用 3 道自适应题验证是否真正掌握</h3>
            <p>AI 会依据你的答题结果与用时，自动调整明天的迁移练习。</p>
            <button type="button" onClick={() => onNavigate("assessment")}>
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

  const selectedDocument =
    db.materials.find((m) => m.id === selectedId) ?? db.materials[0];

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
            <br className="desktop-break" />
            可学习、可引用的知识。
          </>
        }
        description="上传课程讲义或技术文档后，后端会自动解析知识点、建立原文页码定位，并注入 AI 答疑上下文。"
        actions={
          <>
            <span className="status-chip complete">
              <span className="status-dot-pulse" /> 解析服务在线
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
        className="visually-hidden"
        type="file"
        accept=".pdf,.doc,.docx,.md,.txt"
        multiple
        onChange={handleFileChange}
      />

      <motion.div className="library-grid" variants={staggerItem}>
        <section className="library-main">
          <div
            className={`upload-zone ${dragActive ? "is-dragging" : ""}`}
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
            <div className="upload-illustration">
              <span className="upload-page page-back" />
              <span className="upload-page page-front">
                <Icon name="file" size={22} />
                <i />
                <i />
                <i />
              </span>
              <span className="upload-add">
                <Icon name="plus" size={16} />
              </span>
            </div>
            <div>
              <h3>拖入资料，自动解析知识点</h3>
              <p>支持 PDF、DOCX、Markdown，单文件上限 50 MB，实时建立引用索引</p>
              <button
                className="button secondary compact"
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                选择本地文件
              </button>
            </div>
            <div className="upload-security">
              <Icon name="lock" size={14} /> 资料仅用于你的个人学习服务，不进入公共训练集
            </div>
          </div>

          <section className="card document-library">
            <div className="card-heading">
              <div>
                <span className="section-kicker">MY MATERIALS</span>
                <h3>我的资料库</h3>
              </div>
              <span className="duration-badge">{db.materials.length} 份资料</span>
            </div>

            <div className="document-list">
              <AnimatePresence initial={false}>
                {db.materials.map((doc) => (
                  <motion.div
                    key={doc.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    className={`document-row ${selectedDocument?.id === doc.id ? "selected" : ""}`}
                    onClick={() => setSelectedId(doc.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") setSelectedId(doc.id);
                    }}
                  >
                    <span
                      className={`document-format format-${doc.format.toLowerCase()}`}
                    >
                      {doc.format}
                    </span>
                    <span className="document-copy">
                      <strong>{doc.name}</strong>
                      <small>
                        {doc.size} · {doc.pages} · {doc.uploadedAt}
                      </small>
                    </span>
                    <span className={`parse-status ${doc.status}`}>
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
                ))}
              </AnimatePresence>
            </div>
          </section>
        </section>

        <aside className="library-side">
          {selectedDocument && (
            <>
              <section className="card extraction-card">
                <div className="extraction-head">
                  <span className="extraction-icon">
                    <Icon name="sparkles" size={19} />
                  </span>
                  <div>
                    <small>AI 知识提取</small>
                    <h3>已建立 {selectedDocument.concepts.length} 个关联知识点</h3>
                  </div>
                </div>
                <div className="selected-document-name">{selectedDocument.name}</div>
                <div className="extraction-score-row">
                  <span>大纲覆盖率</span>
                  <strong>{selectedDocument.coverage}%</strong>
                </div>
                <div className="extraction-score-bar">
                  <motion.i
                    key={selectedDocument.id}
                    className="extraction-score-bar-fill"
                    initial={{ width: 0 }}
                    animate={{ width: `${selectedDocument.coverage}%` }}
                    transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
                  />
                </div>
                <div className="concept-cloud">
                  {selectedDocument.concepts.map((concept, index) => (
                    <span key={concept}>
                      <i className={index === 1 ? "related" : ""} /> {concept}
                    </span>
                  ))}
                </div>
                <div className="mapping-note">
                  <Icon name="lightbulb" size={15} />
                  <p>
                    <strong>已映射到当前学习计划</strong>
                    <br />「{selectedDocument.concepts[0]}」已关联至今日与本周核心任务。
                  </p>
                </div>
              </section>

              <section className="card reference-preview">
                <div className="card-heading compact-heading">
                  <div>
                    <span className="section-kicker">REFERENCE PREVIEW</span>
                    <h3>可追溯原文片段</h3>
                  </div>
                  <span className="page-badge">{selectedDocument.quotePage}</span>
                </div>
                <blockquote>“{selectedDocument.quote}”</blockquote>
                <div className="reference-source">
                  <Icon name="file" size={14} />
                  <span>{selectedDocument.name}</span>
                </div>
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
                  复制引用出处 <Icon name="copy" size={13} />
                </button>
              </section>
            </>
          )}

          <section className="library-stat-card">
            <Icon name="layers" size={20} />
            <div>
              <strong>{db.materials.length} 份</strong>
              <span>资料已入库</span>
            </div>
            <div>
              <strong>{totalConcepts}</strong>
              <span>个知识点索引</span>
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
            <br className="desktop-break" />
            看清掌握程度才是。
          </>
        }
        description="3 道自适应题，覆盖概念判断、场景选择与代码阅读；交卷后实时更新掌握度与学习计划。"
        actions={
          <span className="assessment-timer">
            <Icon name="timer" size={15} /> {formatTime(timeLeft)}
          </span>
        }
      />

      <motion.div className="assessment-layout" variants={staggerItem}>
        <section className="card assessment-main">
          <div className="assessment-progress-head">
            <div>
              <span className="section-kicker">ADAPTIVE CHECK · 01</span>
              <h3>依赖注入掌握检查</h3>
            </div>
            <div className="question-progress-dots" aria-label="测评进度">
              {questions.map((item, index) => (
                <span
                  key={item.id}
                  className={`${index === questionIndex && !completed ? "active" : ""} ${index < questionIndex || completed ? "done" : ""}`}
                >
                  {index < questionIndex || completed ? (
                    <Icon name="check" size={11} />
                  ) : (
                    index + 1
                  )}
                </span>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            {!completed ? (
              <motion.div
                key={question.id}
                className="question-stage"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                <div className="question-meta">
                  <span className="question-type">{question.type}</span>
                  <span className={`difficulty difficulty-${question.difficulty}`}>
                    {question.difficulty}
                  </span>
                  <span>预计 2 分钟</span>
                </div>
                <div className="question-title-row">
                  <span className="question-index">
                    {String(questionIndex + 1).padStart(2, "0")}
                  </span>
                  <h2>{question.prompt}</h2>
                </div>

                <div className="exam-options">
                  {question.options.map((option, index) => (
                    <motion.button
                      key={option}
                      type="button"
                      whileHover={!submitted ? { x: 3 } : undefined}
                      whileTap={!submitted ? { scale: 0.99 } : undefined}
                      className={`${selected === index ? "selected" : ""} ${submitted && index === question.correct ? "correct" : ""} ${submitted && selected === index && index !== question.correct ? "wrong" : ""}`}
                      onClick={() => !submitted && setSelected(index)}
                      disabled={submitted}
                    >
                      <span>{String.fromCharCode(65 + index)}</span>
                      <strong>{option}</strong>
                      {submitted && index === question.correct && (
                        <Icon name="checkCircle" size={18} />
                      )}
                      {submitted && selected === index && index !== question.correct && (
                        <Icon name="x" size={18} />
                      )}
                    </motion.button>
                  ))}
                </div>

                {submitted && (
                  <motion.div
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={`answer-feedback exam-feedback ${selected === question.correct ? "success" : "review"}`}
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
                    <span className="evidence-tag">已记入证据</span>
                  </motion.div>
                )}

                <div className="assessment-actions">
                  <span className="autosave">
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
                className="assessment-result"
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={SPRING_SNAPPY}
              >
                <motion.span
                  className="result-icon"
                  initial={{ scale: 0.5, rotate: -14 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={SPRING_SNAPPY}
                >
                  <Icon name="trophy" size={32} />
                </motion.span>
                <span className="section-kicker">CHECK COMPLETE</span>
                <h2>这次测评，比上一次更稳了。</h2>
                <p>
                  你答对了 {score} / {questions.length} 题。掌握度、证据链与明日计划建议已同步刷新。
                </p>
                <div className="result-stats">
                  <div>
                    <span>正确率</span>
                    <strong>{Math.round((score / questions.length) * 100)}%</strong>
                  </div>
                  <div>
                    <span>用时</span>
                    <strong>{formatTime(8 * 60 + 30 - timeLeft)}</strong>
                  </div>
                  <div>
                    <span>掌握度</span>
                    <strong className="green-text">+{masteryDelta}</strong>
                  </div>
                </div>
                <div className="result-plan-change">
                  <span className="ai-badge">
                    <Icon name="sparkles" size={15} />
                  </span>
                  <div>
                    <strong>学习计划建议已自动更新</strong>
                    <p>可前往「学习计划」查看最新的差异对比，并决定是否应用或撤回。</p>
                  </div>
                </div>
                <div className="result-actions">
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

        <aside className="assessment-side">
          <section className="card assessment-overview-card">
            <span className="section-kicker">THIS CHECK</span>
            <h3>本次测评概览</h3>
            <div className="assessment-detail-row">
              <span>题目数量</span>
              <strong>{questions.length} 题</strong>
            </div>
            <div className="assessment-detail-row">
              <span>已用时间</span>
              <strong>{formatTime(8 * 60 + 30 - timeLeft)}</strong>
            </div>
            <div className="assessment-detail-row">
              <span>当前得分</span>
              <strong>
                {score} / {completed ? questions.length : questionIndex + 1}
              </strong>
            </div>
            <div className="weight-chart">
              <span>知识点覆盖</span>
              <div>
                <i style={{ width: "48%" }} />
                <em>依赖注入 48%</em>
              </div>
              <div>
                <i style={{ width: "32%" }} />
                <em>Bean 生命周期 32%</em>
              </div>
              <div>
                <i style={{ width: "20%" }} />
                <em>配置管理 20%</em>
              </div>
            </div>
          </section>

          <section className="card assessment-policy-card">
            <span className="policy-icon">
              <Icon name="target" size={18} />
            </span>
            <h3>怎么判断是否掌握？</h3>
            <p>不是答对一次就算掌握。系统会结合题型、难度、作答时长与间隔复习共同更新。</p>
            <ul>
              <li>
                <Icon name="check" size={13} /> 客观题即时批改与归因
              </li>
              <li>
                <Icon name="check" size={13} /> 证据写入学习者模型
              </li>
              <li>
                <Icon name="check" size={13} /> 自动生成计划调整建议
              </li>
            </ul>
          </section>

          <button
            className="assessment-help-card"
            type="button"
            onClick={() => onAskAgent(`我在做这道题有点卡住：${question.prompt}，请只给我思路提示，不要直接给答案`)}
          >
            <Icon name="lightbulb" size={19} />
            <span>
              <strong>被卡住了？</strong>
              <small>向 AI 索要一个不直接剧透的思路提示</small>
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
            <br className="desktop-break" />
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

      <motion.div className="report-kpis" variants={staggerItem}>
        <motion.article className="report-kpi" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="report-kpi-head">
            <span>学习时长</span>
            <span className="kpi-icon">
              <Icon name="clock" size={17} />
            </span>
          </div>
          <strong>
            {report.hours}
            <small>h</small> {report.minutes}
            <small>m</small>
          </strong>
          <p className="positive">
            <Icon name="arrowUpRight" size={13} /> 比上周多 38 分钟
          </p>
        </motion.article>

        <motion.article className="report-kpi" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="report-kpi-head">
            <span>任务完成率</span>
            <span className="kpi-icon">
              <Icon name="checkCircle" size={17} />
            </span>
          </div>
          <strong>
            {report.completionRate}
            <small>%</small>
          </strong>
          <p className="positive">
            <Icon name="arrowUpRight" size={13} /> 已完成 {report.completedTasks} 项
          </p>
        </motion.article>

        <motion.article className="report-kpi" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="report-kpi-head">
            <span>知识掌握</span>
            <span className="kpi-icon">
              <Icon name="target" size={17} />
            </span>
          </div>
          <strong>
            {report.overallMastery}
            <small>/100</small>
          </strong>
          <p className="positive">
            <Icon name="arrowUpRight" size={13} /> 本周 {report.masteryDelta >= 0 ? "+" : ""}
            {report.masteryDelta}
          </p>
        </motion.article>

        <motion.article
          className="report-kpi highlight"
          whileHover={{ y: -2 }}
          transition={SPRING_SNAPPY}
        >
          <div className="report-kpi-head">
            <span>学习连续性</span>
            <span className="kpi-icon">
              <Icon name="flame" size={17} />
            </span>
          </div>
          <strong>
            {report.streakDays}
            <small>天</small>
          </strong>
          <p>距离个人新纪录还差 3 天</p>
        </motion.article>
      </motion.div>

      <motion.div className="report-grid" variants={staggerItem}>
        <section className="card trend-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">MASTERY TREND</span>
              <h3>知识掌握趋势</h3>
            </div>
            <div className="chart-legend">
              <span>
                <i /> 掌握度
              </span>
              <span className="target-line-legend">
                <i /> 目标线
              </span>
            </div>
          </div>

          <div className="chart-value-row">
            <div>
              <strong>{activePoint?.value ?? report.overallMastery}</strong>
              <span>{activePoint?.note ?? "当前掌握度"}</span>
            </div>
            <span className="chart-delta">
              <Icon name="arrowUpRight" size={13} /> +{Math.max(1, report.masteryDelta)} 本周
            </span>
          </div>

          <div className="trend-chart-wrap">
            <svg
              className="trend-chart"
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
              <g className="chart-grid">
                <line x1="56" y1="42" x2="736" y2="42" />
                <line x1="56" y1="96" x2="736" y2="96" />
                <line x1="56" y1="150" x2="736" y2="150" />
                <line x1="56" y1="204" x2="736" y2="204" />
                <text x="16" y="46">78</text>
                <text x="16" y="100">68</text>
                <text x="16" y="154">58</text>
                <text x="16" y="208">48</text>
              </g>
              <path className="target-path" d="M56 88 H736" />
              <motion.path
                d={areaD}
                fill="url(#reportAreaGrad)"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.7 }}
              />
              <motion.path
                className="line-path"
                d={lineD}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.0, ease: EASE_EDITORIAL }}
              />
              {coords.map((pt, idx) => (
                <g
                  key={pt.label}
                  className="chart-point-btn"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onClick={() => setHoveredIndex(idx)}
                >
                  <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIndex === idx ? 6 : 4}
                    className={`chart-point-dot ${hoveredIndex === idx ? "active" : ""}`}
                  />
                </g>
              ))}
              <g className="chart-labels">
                {coords.map((pt) => (
                  <text key={pt.label} x={pt.x} y="236" textAnchor="middle">
                    {pt.label}
                  </text>
                ))}
              </g>
            </svg>
          </div>
        </section>

        <aside className="card weekly-insight-card">
          <div className="insight-top">
            <span className="ai-badge">
              <Icon name="sparkles" size={15} />
            </span>
            <span>AI 周报解读</span>
          </div>
          <h3>你正在从“知道定义”走向“稳定判断”。</h3>
          <p>
            本周最大的进步不是刷了多少题，而是开始稳定使用「必需 / 可选」规则区分注入方式。
          </p>
          <div className="weekly-wins">
            <div>
              <span>01</span>
              <p>
                <strong>最明显的进步</strong>IoC 容器稳定保持已掌握，依赖注入得分稳步抬升。
              </p>
            </div>
            <div>
              <span>02</span>
              <p>
                <strong>仍需关注</strong>Bean 生命周期缺少代码验证证据，建议下周安排 2 次小实验。
              </p>
            </div>
          </div>
          <button
            className="text-button"
            type="button"
            onClick={() => onAskAgent("详细解读我本周的学习报告")}
          >
            展开完整解读 <Icon name="arrowUpRight" size={14} />
          </button>
        </aside>
      </motion.div>

      <motion.div className="report-bottom-grid" variants={staggerItem}>
        <section className="card mastery-change-card">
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
          <div className="knowledge-change-list">
            {report.knowledgeComparison.map((item) => {
              const delta = Math.max(0, item.score - item.previousScore);
              return (
                <div className="knowledge-change-row" key={item.id}>
                  <div className="knowledge-change-name">
                    <span className={`knowledge-dot ${item.tone}`} />
                    <strong>{item.name}</strong>
                  </div>
                  <div className="compare-bar">
                    <motion.i
                      className="before"
                      initial={{ width: 0 }}
                      animate={{ width: `${item.previousScore}%` }}
                      transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
                    />
                    <motion.i
                      className={`after ${item.tone}`}
                      initial={{ width: 0 }}
                      animate={{ width: `${delta}%` }}
                      style={{ left: `${item.previousScore}%` }}
                      transition={{ duration: 0.7, delay: 0.15, ease: EASE_EDITORIAL }}
                    />
                  </div>
                  <span className="change-value">+{delta}</span>
                  <strong>{item.score}%</strong>
                </div>
              );
            })}
          </div>
          <div className="compare-legend">
            <span>
              <i className="before" /> 上周基线
            </span>
            <span>
              <i className="after" /> 本周提升
            </span>
          </div>
        </section>

        <section className="next-week-card">
          <div className="next-week-head">
            <span className="section-kicker">NEXT WEEK</span>
            <span className="next-week-tag">AI 建议</span>
          </div>
          <h3>下周，把 Bean 生命周期补成下一块拼图。</h3>
          <p>基于本周证据，建议减少重复阅读讲解，增加 2 次代码验证和 1 次间隔延迟测评。</p>
          <div className="next-week-focus">
            <span>
              <Icon name="target" size={17} />
            </span>
            <div>
              <small>下周核心目标</small>
              <strong>独立完成 Bean 生命周期初始化实验</strong>
            </div>
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            className="button lime"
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
