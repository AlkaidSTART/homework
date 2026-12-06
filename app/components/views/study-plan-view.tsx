"use client";

import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import type {
  StudyPlan,
  StudyPlanLevel,
  StudyPlanTask,
  ViewId,
  WorkspaceDatabase,
} from "@/lib/types";
import { SPRING_SNAPPY, staggerContainer, staggerItem } from "../motion-primitives";
import { Icon } from "../ui-icon";

const DAY_OPTIONS = [7, 14, 21, 30];
const MINUTE_OPTIONS = [30, 45, 60, 90];
const LEVEL_OPTIONS: StudyPlanLevel[] = ["零基础入门", "巩固进阶", "冲刺实战"];

function taskTypeBadgeClass(type: StudyPlanTask["type"]): string {
  switch (type) {
    case "实战":
      return "bg-surface-tint text-accent border-[var(--line-tint)]";
    case "测评":
      return "bg-[var(--amber-bg)] text-amber border-[var(--amber-border)]";
    case "复盘":
      return "bg-[var(--lavender)] text-ink-soft border-line";
    default:
      return "bg-surface-subtle text-muted border-line";
  }
}

function difficultyBadgeClass(difficulty: "基础" | "进阶" | "综合"): string {
  switch (difficulty) {
    case "基础":
      return "bg-[var(--success-bg)] text-[var(--success)] border-[var(--success-border)]";
    case "进阶":
      return "bg-surface-tint text-accent border-[var(--line-tint)]";
    case "综合":
      return "bg-[var(--amber-bg)] text-amber border-[var(--amber-border)]";
  }
}

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function StudyPlanView({
  db,
  onNavigate,
  onAskAgent,
  onGenerateStudyPlan,
  onTogglePlanTask,
  onSyncStageToToday,
  onDeleteStudyPlan,
  onReplanStudyPlan,
  replanningPlanId,
}: {
  db: WorkspaceDatabase;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onGenerateStudyPlan: (payload: {
    files: File[];
    materialIds: string[];
    goal: string;
    targetDays: number;
    dailyMinutes: number;
    level: StudyPlanLevel;
  }) => Promise<StudyPlan | null>;
  onTogglePlanTask: (
    planId: string,
    stageId: string,
    taskId: string,
    completed: boolean,
  ) => Promise<void>;
  onSyncStageToToday: (planId: string, stageId: string) => Promise<void>;
  onDeleteStudyPlan: (planId: string) => Promise<void>;
  onReplanStudyPlan?: (planId: string) => Promise<void>;
  replanningPlanId?: string | null;
}) {
  const plans = useMemo(() => db.studyPlans ?? [], [db.studyPlans]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>(plans[0]?.id ?? "");
  const [composerOpen, setComposerOpen] = useState<boolean>(plans.length === 0);

  // Upload & planning form state
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [selectedMaterialIds, setSelectedMaterialIds] = useState<string[]>([]);
  const [goal, setGoal] = useState("");
  const [targetDays, setTargetDays] = useState<number>(7);
  const [dailyMinutes, setDailyMinutes] = useState<number>(45);
  const [level, setLevel] = useState<StudyPlanLevel>("巩固进阶");
  const [dragActive, setDragActive] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [syncingStageId, setSyncingStageId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activePlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null,
    [plans, selectedPlanId],
  );

  const stats = useMemo(() => {
    if (!activePlan) {
      return { totalTasks: 0, completedTasks: 0, percent: 0, totalDocs: 0 };
    }
    const allTasks = activePlan.stages.flatMap((s) => s.tasks);
    const completedTasks = allTasks.filter((t) => t.completed).length;
    const percent = allTasks.length > 0 ? Math.round((completedTasks / allTasks.length) * 100) : 0;
    return {
      totalTasks: allTasks.length,
      completedTasks,
      percent,
      totalDocs: activePlan.sourceDocuments.length,
    };
  }, [activePlan]);

  const appendFiles = (incoming: FileList | File[]) => {
    const arr = Array.from(incoming);
    if (!arr.length) return;
    setUploadedFiles((prev) => {
      const next = [...prev];
      for (const file of arr) {
        if (!next.some((f) => f.name === file.name && f.size === file.size)) {
          next.push(file);
        }
      }
      return next.slice(0, 6);
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) {
      appendFiles(event.target.files);
    }
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    appendFiles(event.dataTransfer.files);
  };

  const toggleMaterialSelection = (id: string) => {
    setSelectedMaterialIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleGenerate = async (event: FormEvent) => {
    event.preventDefault();
    if (generating) return;
    if (uploadedFiles.length === 0 && selectedMaterialIds.length === 0) return;

    setGenerating(true);
    const created = await onGenerateStudyPlan({
      files: uploadedFiles,
      materialIds: selectedMaterialIds,
      goal,
      targetDays,
      dailyMinutes,
      level,
    });
    setGenerating(false);

    if (created) {
      setSelectedPlanId(created.id);
      setUploadedFiles([]);
      setSelectedMaterialIds([]);
      setGoal("");
      setComposerOpen(false);
    }
  };

  const handleSyncStage = async (planId: string, stageId: string) => {
    setSyncingStageId(stageId);
    await onSyncStageToToday(planId, stageId);
    setSyncingStageId(null);
  };

  const canSubmit = (uploadedFiles.length > 0 || selectedMaterialIds.length > 0) && !generating;

  return (
    <motion.div
      className="page-content space-y-7"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".md,.markdown,.txt,.pdf,.doc,.docx,.json,.csv,.html"
        multiple
        onChange={handleFileChange}
      />

      {/* Editorial Top Header */}
      <motion.header
        className="flex flex-col justify-between gap-6 border-b border-line pb-6 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div>
          <div className="eyebrow">AI 文档解析 · 路径编排</div>
          <h1 className="m-0 text-[clamp(26px,2.8vw,34px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            学习计划规划
          </h1>
          <p className="mt-1.5 mb-0 text-[13.5px] text-muted">
            上传课程讲义、技术文档或复习大纲，由 AI 自动拆解知识点并规划分阶段可执行学习路线。
          </p>
        </div>

        <div className="flex flex-none items-center gap-5 sm:gap-6">
          <div>
            <span className="inline-flex items-center text-[11.5px] text-muted">已生成计划</span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {plans.length}
              <small className="ml-0.5 font-sans text-[12px] text-muted">份</small>
            </strong>
          </div>
          <span className="h-7 w-px bg-line" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center text-[11.5px] text-muted">当前进度</span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {stats.percent}
              <small className="ml-0.5 font-sans text-[12px] text-muted">%</small>
            </strong>
          </div>
          <span className="h-7 w-px bg-line" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center text-[11.5px] text-muted">解析文档</span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {stats.totalDocs}
              <small className="ml-0.5 font-sans text-[12px] text-muted">份</small>
            </strong>
          </div>
        </div>
      </motion.header>

      {/* Plan Switcher + New Plan Toggle */}
      <motion.div
        className="flex flex-wrap items-center justify-between gap-3"
        variants={staggerItem}
      >
        <div className="flex flex-wrap items-center gap-2">
          {plans.map((plan) => {
            const isSelected = activePlan?.id === plan.id && !composerOpen;
            return (
              <button
                key={plan.id}
                type="button"
                onClick={() => {
                  setSelectedPlanId(plan.id);
                  setComposerOpen(false);
                }}
                className={`inline-flex items-center gap-2 rounded-[10px] border px-3 py-1.5 text-[13px] transition-colors ${
                  isSelected
                    ? "border-forest bg-forest font-semibold text-white shadow-xs"
                    : "border-line bg-paper text-ink-soft hover:border-line-strong hover:text-ink"
                }`}
              >
                <Icon name="calendar" size={14} />
                <span className="max-w-[220px] truncate">{plan.title}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          className={composerOpen ? "button ghost compact" : "button primary compact"}
          onClick={() => setComposerOpen((prev) => !prev)}
        >
          <Icon name={composerOpen ? "x" : "plus"} size={14} />
          {composerOpen ? "收起新建面板" : "上传文档新建计划"}
        </button>
      </motion.div>

      {/* Document Upload & AI Planning Composer */}
      <AnimatePresence initial={false}>
        {composerOpen && (
          <motion.section
            key="plan-composer"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={SPRING_SNAPPY}
            className="rounded-[20px] border border-line-strong bg-paper p-5 shadow-xs sm:p-6"
          >
            <div className="mb-4 flex items-start justify-between gap-4">
              <div>
                <div className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-accent">
                  <Icon name="sparkles" size={14} />
                  <span>AI 文档解析与学习规划</span>
                </div>
                <h2 className="mt-1 mb-0 text-[18px] font-bold text-ink">
                  上传你的学习文档，让 AI 制定分阶段路线
                </h2>
              </div>
              <span className="hidden rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] text-muted sm:inline-flex">
                支持 Markdown / TXT / PDF / DOCX
              </span>
            </div>

            <form onSubmit={handleGenerate} className="space-y-5">
              {/* Dropzone */}
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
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
                className={`flex cursor-pointer flex-col items-center justify-center rounded-[16px] border border-dashed px-5 py-7 text-center transition-colors ${
                  dragActive
                    ? "border-accent bg-surface-tint"
                    : "border-line-strong bg-surface-subtle/70 hover:border-accent/60 hover:bg-surface-tint/50"
                }`}
              >
                <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-line bg-paper text-accent shadow-xs">
                  <Icon name="upload" size={18} />
                </span>
                <p className="mt-3 mb-1 text-[14px] font-semibold text-ink">
                  拖拽文档到这里，或点击选择本地文件
                </p>
                <p className="m-0 text-[12.5px] text-muted">
                  最多同时上传 6 份文档（.md / .txt 可提取完整章节正文，PDF / DOCX 自动解析主题与结构）
                </p>
              </div>

              {/* Uploaded file chips */}
              {uploadedFiles.length > 0 && (
                <div className="space-y-2">
                  <p className="m-0 text-[12px] font-semibold text-muted">
                    待解析文档（{uploadedFiles.length}）
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {uploadedFiles.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--line-tint)] bg-surface-tint px-3 py-1.5 text-[12.5px] text-ink"
                      >
                        <Icon name="file" size={14} className="text-accent" />
                        <span className="max-w-[220px] truncate font-medium">{file.name}</span>
                        <span className="font-mono text-[11px] text-muted">
                          {formatSize(file.size)}
                        </span>
                        <button
                          type="button"
                          aria-label={`移除 ${file.name}`}
                          className="ml-0.5 text-muted hover:text-red"
                          onClick={() =>
                            setUploadedFiles((prev) => prev.filter((_, i) => i !== idx))
                          }
                        >
                          <Icon name="x" size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Quick pick from existing library materials */}
              {db.materials.length > 0 && (
                <div className="space-y-2">
                  <p className="m-0 text-[12px] font-semibold text-muted">
                    或直接勾选资料库中已有文档（可与新上传文档合并规划）
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {db.materials.slice(0, 6).map((mat) => {
                      const active = selectedMaterialIds.includes(mat.id);
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          onClick={() => toggleMaterialSelection(mat.id)}
                          className={`inline-flex items-center gap-1.5 rounded-[9px] border px-2.5 py-1.5 text-[12px] transition-colors ${
                            active
                              ? "border-[var(--line-tint)] bg-surface-tint font-semibold text-accent"
                              : "border-line bg-paper text-muted hover:border-line-strong hover:text-ink"
                          }`}
                        >
                          <Icon name={active ? "check" : "book"} size={13} />
                          <span className="max-w-[200px] truncate">{mat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Planning Parameters */}
              <div className="grid grid-cols-1 gap-4 border-t border-line pt-4 lg:grid-cols-2">
                <div className="lg:col-span-2">
                  <label
                    htmlFor="study-plan-goal"
                    className="mb-1.5 block text-[12.5px] font-semibold text-ink"
                  >
                    学习目标（选填，留空则由 AI 根据文档自动提炼）
                  </label>
                  <input
                    id="study-plan-goal"
                    type="text"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="例如：两周内掌握文档核心概念，并能独立完成实战项目与面试高频题"
                    className="field-input"
                  />
                </div>

                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    计划周期
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {DAY_OPTIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setTargetDays(days)}
                        className={`rounded-[9px] border px-3 py-1.5 text-[12.5px] transition-colors ${
                          targetDays === days
                            ? "border-forest bg-forest font-semibold text-white"
                            : "border-line bg-paper text-ink-soft hover:border-line-strong"
                        }`}
                      >
                        {days} 天
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    每日投入时长
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {MINUTE_OPTIONS.map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDailyMinutes(mins)}
                        className={`rounded-[9px] border px-3 py-1.5 text-[12.5px] transition-colors ${
                          dailyMinutes === mins
                            ? "border-forest bg-forest font-semibold text-white"
                            : "border-line bg-paper text-ink-soft hover:border-line-strong"
                        }`}
                      >
                        {mins} 分钟
                      </button>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-2">
                  <span className="mb-1.5 block text-[12.5px] font-semibold text-ink">
                    当前基础定位
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {LEVEL_OPTIONS.map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setLevel(opt)}
                        className={`rounded-[9px] border px-3 py-1.5 text-[12.5px] transition-colors ${
                          level === opt
                            ? "border-[var(--line-tint)] bg-surface-tint font-semibold text-accent"
                            : "border-line bg-paper text-ink-soft hover:border-line-strong"
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <span className="text-[12px] text-muted">
                  {uploadedFiles.length + selectedMaterialIds.length > 0
                    ? `已选择 ${uploadedFiles.length + selectedMaterialIds.length} 份文档，预计耗时 3-15 秒`
                    : "请先上传至少 1 份文档或勾选资料库文档"}
                </span>
                <button
                  type="submit"
                  className="button primary"
                  disabled={!canSubmit}
                >
                  <Icon name="sparkles" size={15} />
                  {generating ? "AI 正在解析文档并规划计划…" : "AI 解析文档并生成学习计划"}
                </button>
              </div>
            </form>
          </motion.section>
        )}
      </AnimatePresence>

      {/* Active Study Plan Details */}
      {activePlan ? (
        <div className="space-y-7">
          {/* Plan Overview & AI Strategy */}
          <motion.section
            className="rounded-[20px] border border-line bg-paper p-5 shadow-xs sm:p-6"
            variants={staggerItem}
          >
            <div className="flex flex-col justify-between gap-4 border-b border-line pb-5 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                  <span className="inline-flex items-center gap-1 rounded-full border border-[var(--line-tint)] bg-surface-tint px-2.5 py-0.5 font-semibold text-accent">
                    <Icon name="sparkles" size={12} />
                    {activePlan.modelLabel}
                  </span>
                  <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-muted">
                    {activePlan.targetDays} 天周期
                  </span>
                  <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-muted">
                    每日 {activePlan.dailyMinutes} 分钟
                  </span>
                  <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-muted">
                    {activePlan.level}
                  </span>
                </div>
                <h2 className="m-0 text-[22px] leading-[1.3] font-bold tracking-[-0.02em] text-ink">
                  {activePlan.title}
                </h2>
                <p className="m-0 text-[13.5px] leading-[1.6] text-muted">
                  目标：{activePlan.goal}
                </p>
              </div>

              <div className="flex flex-none flex-wrap items-center gap-2">
                {onReplanStudyPlan && (
                  <button
                    type="button"
                    className="button secondary compact"
                    disabled={replanningPlanId === activePlan.id}
                    onClick={() => void onReplanStudyPlan(activePlan.id)}
                  >
                    <Icon name="refresh" size={14} />{" "}
                    {replanningPlanId === activePlan.id ? "重规划中…" : "AI 动态重规划"}
                  </button>
                )}
                <button
                  type="button"
                  className="button ghost compact"
                  onClick={() =>
                    onAskAgent(
                      `请结合我当前的学习计划《${activePlan.title}》（目标：${activePlan.goal}，周期：${activePlan.targetDays}天，每日${activePlan.dailyMinutes}分钟），帮我细化第 1 阶段的每日微任务与重点避坑提示。`,
                    )
                  }
                >
                  <Icon name="message" size={14} /> 让伴学助手细化
                </button>
                <button
                  type="button"
                  className="tiny-icon-button"
                  title="删除该学习计划"
                  aria-label="删除该学习计划"
                  onClick={() => void onDeleteStudyPlan(activePlan.id)}
                >
                  <Icon name="trash" size={15} />
                </button>
              </div>
            </div>

            {/* Progress bar */}
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[12.5px]">
                <span className="font-medium text-ink-soft">
                  总体执行进度（已完成 {stats.completedTasks} / {stats.totalTasks} 项任务）
                </span>
                <span className="font-mono font-semibold text-accent tabular-nums">
                  {stats.percent}%
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-mint-deep">
                <div
                  className="h-full rounded-full bg-accent transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>

            {/* AI Strategy & Tips */}
            <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
              <div className="rounded-[14px] border border-line bg-surface-subtle/70 p-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-accent">
                  <Icon name="lightbulb" size={14} />
                  <span>AI 规划策略</span>
                </div>
                <p className="m-0 text-[13px] leading-[1.7] text-ink-soft">
                  {activePlan.strategy}
                </p>
              </div>

              <div className="rounded-[14px] border border-line bg-surface-subtle/70 p-4">
                <div className="mb-1.5 flex items-center gap-1.5 text-[12px] font-semibold text-ink">
                  <Icon name="target" size={14} className="text-accent" />
                  <span>执行建议</span>
                </div>
                <ul className="m-0 space-y-1.5 pl-4 text-[12.5px] leading-[1.6] text-muted">
                  {activePlan.tips.map((tip, idx) => (
                    <li key={idx}>{tip}</li>
                  ))}
                </ul>
              </div>
            </div>
          </motion.section>

          {/* Parsed Documents Breakdown */}
          <motion.section className="space-y-3" variants={staggerItem}>
            <div className="flex items-center justify-between">
              <h3 className="m-0 text-[15px] font-bold text-ink">
                AI 文档解析结果
                <span className="ml-2 font-mono text-[12px] font-normal text-muted">
                  {activePlan.sourceDocuments.length} 份来源文档
                </span>
              </h3>
              <button
                type="button"
                className="text-button"
                onClick={() => onNavigate("library")}
              >
                前往资料库查看原文 <Icon name="arrowRight" size={13} />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {activePlan.sourceDocuments.map((doc) => (
                <article
                  key={doc.id}
                  className="rounded-[16px] border border-line bg-paper p-4 transition-colors hover:border-line-strong"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="grid h-9 w-9 flex-none place-items-center rounded-[10px] border border-line bg-surface-subtle text-accent">
                        <Icon name="file" size={16} />
                      </span>
                      <div className="min-w-0">
                        <h4 className="m-0 truncate text-[14px] font-semibold text-ink">
                          {doc.name}
                        </h4>
                        <p className="m-0 text-[11.5px] text-muted">
                          {doc.format} · {doc.size} · 解析约 {doc.charCount.toLocaleString()} 字
                        </p>
                      </div>
                    </div>
                    <span
                      className={`flex-none rounded-full border px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeClass(
                        doc.difficulty,
                      )}`}
                    >
                      {doc.difficulty}
                    </span>
                  </div>

                  <p className="mt-3 mb-3 text-[12.5px] leading-[1.65] text-ink-soft">
                    {doc.summary}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {doc.keyTopics.map((topic) => (
                      <span
                        key={topic}
                        className="rounded-[7px] border border-line bg-surface-subtle px-2 py-0.5 text-[11.5px] text-muted"
                      >
                        {topic}
                      </span>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </motion.section>

          {/* Stage-by-Stage Learning Roadmap */}
          <motion.section className="space-y-4" variants={staggerItem}>
            <div className="flex items-center justify-between">
              <h3 className="m-0 text-[15px] font-bold text-ink">
                分阶段学习路线
                <span className="ml-2 font-mono text-[12px] font-normal text-muted">
                  共 {activePlan.stages.length} 个阶段
                </span>
              </h3>
            </div>

            <div className="space-y-4">
              {activePlan.stages.map((stage, stageIndex) => {
                const doneInStage = stage.tasks.filter((t) => t.completed).length;
                const stageCompleted = stage.tasks.length > 0 && doneInStage === stage.tasks.length;
                return (
                  <div
                    key={stage.id}
                    className="overflow-hidden rounded-[18px] border border-line bg-paper"
                  >
                    {/* Stage Header */}
                    <div className="flex flex-col justify-between gap-3 border-b border-line bg-surface-subtle/50 px-5 py-4 sm:flex-row sm:items-center">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11.5px] font-semibold text-accent">
                            0{stageIndex + 1}
                          </span>
                          <span className="text-[12px] font-semibold text-muted">
                            {stage.phaseLabel}
                          </span>
                          <span className="text-[12px] text-muted-light">·</span>
                          <span className="inline-flex items-center gap-1 text-[12px] text-muted">
                            <Icon name="clock" size={12} /> 约 {stage.estimatedMinutes} 分钟
                          </span>
                          {stageCompleted && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--success-bg)] px-2 py-0.5 text-[11px] font-semibold text-[var(--success)]">
                              <Icon name="check" size={11} /> 已完成
                            </span>
                          )}
                        </div>
                        <h4 className="m-0 text-[16px] font-bold text-ink">{stage.title}</h4>
                        <p className="m-0 text-[12.5px] text-muted">阶段目标：{stage.goal}</p>
                      </div>

                      <div className="flex flex-none items-center gap-2">
                        <button
                          type="button"
                          className="button ghost compact"
                          disabled={syncingStageId === stage.id}
                          onClick={() => void handleSyncStage(activePlan.id, stage.id)}
                        >
                          <Icon name="arrowUpRight" size={13} />
                          {syncingStageId === stage.id ? "导入中…" : "导入今日学习"}
                        </button>
                      </div>
                    </div>

                    {/* Stage Topics */}
                    {stage.topics.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-line px-5 py-2.5">
                        <span className="mr-1 text-[11.5px] text-muted-light">覆盖知识点：</span>
                        {stage.topics.map((topic) => (
                          <span
                            key={topic}
                            className="rounded-[6px] bg-surface-tint px-2 py-0.5 text-[11.5px] font-medium text-accent"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Stage Tasks */}
                    <div className="divide-y divide-line">
                      {stage.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="flex items-start gap-3.5 px-5 py-3.5 transition-colors hover:bg-surface-hover/50"
                        >
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={task.completed}
                            aria-label={`标记任务 ${task.title}`}
                            onClick={() =>
                              void onTogglePlanTask(
                                activePlan.id,
                                stage.id,
                                task.id,
                                !task.completed,
                              )
                            }
                            className={`mt-0.5 grid h-5 w-5 flex-none place-items-center rounded-[6px] border transition-colors ${
                              task.completed
                                ? "border-accent bg-accent text-white"
                                : "border-line-strong bg-paper hover:border-accent"
                            }`}
                          >
                            {task.completed && <Icon name="check" size={12} strokeWidth={2.6} />}
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`rounded-[6px] border px-1.5 py-0.5 text-[11px] font-semibold ${taskTypeBadgeClass(
                                  task.type,
                                )}`}
                              >
                                {task.type}
                              </span>
                              <span
                                className={`text-[13.5px] font-semibold ${
                                  task.completed ? "text-muted line-through" : "text-ink"
                                }`}
                              >
                                {task.title}
                              </span>
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
                              <span>产出：{task.deliverable}</span>
                              {task.sourceDocName && (
                                <span className="inline-flex items-center gap-1 text-muted-light">
                                  <Icon name="file" size={11} />
                                  {task.sourceDocName}
                                </span>
                              )}
                            </div>
                          </div>

                          <span className="flex-none font-mono text-[12px] text-muted tabular-nums">
                            {task.durationMinutes}m
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.section>
        </div>
      ) : (
        <motion.div
          variants={staggerItem}
          className="rounded-[20px] border border-dashed border-line-strong bg-paper p-10 text-center"
        >
          <p className="m-0 text-[15px] font-semibold text-ink">还没有学习计划</p>
          <p className="mt-1.5 mb-4 text-[13px] text-muted">
            上传任意学习文档（Markdown、TXT、PDF、DOCX），AI 会为你解析重点并生成分阶段学习计划。
          </p>
          <button
            type="button"
            className="button primary compact"
            onClick={() => setComposerOpen(true)}
          >
            <Icon name="upload" size={14} /> 立即上传文档规划
          </button>
        </motion.div>
      )}
    </motion.div>
  );
}
