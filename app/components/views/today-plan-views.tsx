"use client";

import { type FormEvent, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { PlanTask, ViewId, WorkspaceDatabase } from "@/lib/types";
import { useUIStore } from "@/store";
import {
  EASE_EDITORIAL,
  staggerContainer,
  staggerItem,
} from "../motion-primitives";
import { AddTaskModal } from "../overlays";
import { Icon } from "../ui-icon";

const PLAN_DAYS = [
  { day: 1, label: "一", date: "30" },
  { day: 2, label: "二", date: "1" },
  { day: 3, label: "三", date: "2" },
  { day: 4, label: "四", date: "3" },
  { day: 5, label: "五", date: "4", today: true },
  { day: 6, label: "六", date: "5" },
  { day: 7, label: "日", date: "6" },
];

export function TodayView({
  db,
  onNavigate,
  onAskAgent,
  onToggleTodayTask,
}: {
  db: WorkspaceDatabase;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
  onToggleTodayTask: (taskId: string, nextCompleted: boolean) => Promise<void>;
}) {
  const completedCount = db.todayTasks.filter((t) => t.completed).length;
  const firstPendingIndex = db.todayTasks.findIndex((t) => !t.completed);
  const [focusedTaskId, setFocusedTaskId] = useState<string | null>(null);
  const [focusPreset, setFocusPreset] = useState<number>(25);
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [timerRunning, setTimerRunning] = useState<boolean>(false);
  const [quickQuestion, setQuickQuestion] = useState<string>("");

  const activeTask =
    db.todayTasks.find((t) => t.id === focusedTaskId && !t.completed) ??
    db.todayTasks[firstPendingIndex] ??
    db.todayTasks[0];

  const remainingMinutes = db.todayTasks
    .filter((t) => !t.completed)
    .reduce((sum, t) => sum + t.durationMinutes, 0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const selectPreset = (mins: number) => {
    setTimerRunning(false);
    setFocusPreset(mins);
    setSecondsLeft(mins * 60);
  };

  const formatClock = (secs: number) => {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  const handleQuickAsk = (e: FormEvent) => {
    e.preventDefault();
    if (!quickQuestion.trim()) return;
    onAskAgent(quickQuestion.trim());
    setQuickQuestion("");
  };

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Editorial Top Strip — No Cards */}
      <motion.header
        className="flex flex-col justify-between gap-6 border-b border-line pb-6 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div>
          <div className="eyebrow">
            <span aria-hidden="true" />
            12月5日 · 星期六 · 第 49 周
          </div>
          <h1 className="m-0 text-[clamp(26px,2.8vw,34px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            早上好，{db.profile.name.slice(0, 1)}同学。
          </h1>
          <p className="mt-1.5 mb-0 text-[13.5px] text-muted">
            今天把「依赖注入」从看懂练到会用，还剩{" "}
            <strong className="font-semibold text-ink">{remainingMinutes} 分钟</strong>{" "}
            即可清空今日路径。
          </p>
        </div>

        {/* Pure Typographic KPIs — Hairline Divided */}
        <div className="flex flex-none items-center gap-5 sm:gap-6">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#598987]" aria-hidden="true" />
              今日专注
            </span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {db.profile.todayFocusMinutes}
              <small className="ml-0.5 font-sans text-[12px] text-muted">m</small>
            </strong>
          </div>
          <span className="h-7 w-px bg-line" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#ffd000]" aria-hidden="true" />
              连续学习
            </span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {db.profile.streakDays}
              <small className="ml-0.5 font-sans text-[12px] text-muted">天</small>
            </strong>
          </div>
          <span className="h-7 w-px bg-line" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#77a88d]" aria-hidden="true" />
              本周目标
            </span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-success tabular-nums">
              {db.goal.weeklyProgress}
              <small className="ml-0.5 font-sans text-[12px] text-success">%</small>
            </strong>
          </div>
        </div>
      </motion.header>

      {/* Focal Centerpiece: Pure White Card with 5-Color Decorative Ribbon + Pomodoro Timer */}
      {activeTask && (
        <motion.section
          className="hero-obsidian mt-6 flex flex-col justify-between gap-6 rounded-[20px] px-6 py-6 sm:px-7 lg:flex-row lg:items-center"
          variants={staggerItem}
          aria-label="当前专注任务"
        >
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-muted">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-semibold ${
                  timerRunning
                    ? "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                    : "border-[var(--amber-border)] bg-[var(--amber-bg)] text-amber"
                }`}
              >
                <i
                  className={`h-1.5 w-1.5 rounded-full ${
                    timerRunning ? "bg-[#ff6670]" : "bg-[#ffd000]"
                  }`}
                  aria-hidden="true"
                />
                {timerRunning ? "专注进行中" : "当前建议优先"}
              </span>
              <span>预计 {activeTask.durationMinutes} 分钟</span>
              <span aria-hidden="true">·</span>
              <span className={`task-type type-${activeTask.type}`}>{activeTask.type}</span>
            </div>
            <h2 className="mt-2.5 mb-1.5 text-[22px] leading-[1.3] font-bold tracking-[-0.02em] text-ink">
              {activeTask.title}
            </h2>
            <p className="m-0 max-w-[520px] text-[13.5px] leading-[1.6] text-muted">
              {activeTask.description}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                className="button lime compact"
                onClick={() =>
                  onNavigate(activeTask.type === "测评" ? "assessment" : "tutor")
                }
              >
                进入学习 <Icon name="arrowRight" size={14} />
              </motion.button>
              <button
                type="button"
                className="button glass compact"
                onClick={() => void onToggleTodayTask(activeTask.id, !activeTask.completed)}
              >
                <Icon name="check" size={14} /> 标记完成
              </button>
            </div>
          </div>

          {/* Interactive Focus Timer */}
          <div className="flex flex-none flex-col items-start gap-2.5 border-t border-line pt-4 lg:items-end lg:border-t-0 lg:border-l lg:pt-0 lg:pl-7">
            <div className="flex items-center gap-1" role="group" aria-label="专注时长预设">
              {[15, 25, 45].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  aria-pressed={focusPreset === mins}
                  onClick={() => selectPreset(mins)}
                  className={`min-h-[28px] rounded-[7px] border-0 px-2.5 py-0.5 font-mono text-[11.5px] transition-colors ${
                    focusPreset === mins
                      ? "bg-[var(--amber-bg)] font-semibold text-amber"
                      : "bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
            <div
              className="font-mono text-[40px] leading-none font-medium tracking-[-0.03em] text-ink tabular-nums"
              aria-live="off"
            >
              {formatClock(secondsLeft)}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setTimerRunning((r) => !r)}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-[9px] border px-3.5 text-[12.5px] font-semibold transition-colors ${
                  timerRunning
                    ? "border-[var(--red-border)] bg-[var(--red-bg)] text-red hover:bg-[#ff6670] hover:text-white"
                    : "border-transparent bg-[#598987] text-white hover:bg-[#487371]"
                }`}
              >
                <Icon name={timerRunning ? "clock" : "play"} size={13} />
                {timerRunning ? "暂停计时" : "开始专注"}
              </button>
              <button
                type="button"
                onClick={() => selectPreset(focusPreset)}
                className="inline-flex min-h-[34px] items-center rounded-[9px] border-0 bg-transparent px-2.5 text-[12.5px] text-muted transition-colors hover:bg-surface-hover hover:text-ink"
              >
                重置
              </button>
            </div>
          </div>
        </motion.section>
      )}

      {/* Open Canvas Task Stream — Hairline List, Zero Card Boxes */}
      <motion.section className="mt-8" variants={staggerItem}>
        <div className="flex items-baseline justify-between gap-4 pb-3">
          <div className="flex items-baseline gap-3">
            <h2 className="m-0 text-[15.5px] font-bold text-ink">今日路径</h2>
            <span className="font-mono text-[12px] text-muted">
              {completedCount} / {db.todayTasks.length} 已完成
            </span>
          </div>
          <button
            type="button"
            className="text-button"
            onClick={() => onNavigate("plan")}
          >
            调整本周排程 <Icon name="arrowRight" size={13} />
          </button>
        </div>

        <div className="border-t border-line">
          {db.todayTasks.map((task, index) => {
            const done = task.completed;
            const isFocused = activeTask?.id === task.id && !done;
            return (
              <motion.div
                key={task.id}
                layout
                className={`group flex flex-wrap items-center gap-3.5 border-b border-line px-3 py-3.5 transition-colors duration-150 sm:flex-nowrap sm:gap-4 ${
                  isFocused ? "bg-surface-tint" : "hover:bg-surface-hover"
                }`}
              >
                <motion.button
                  whileTap={{ scale: 0.85 }}
                  className={`task-check ${done ? "is-done" : ""}`}
                  type="button"
                  aria-label={done ? `标记「${task.title}」为未完成` : `完成「${task.title}」`}
                  aria-pressed={done}
                  onClick={() => onToggleTodayTask(task.id, !done)}
                >
                  {done && <Icon name="check" size={13} />}
                </motion.button>

                <span className="w-5 flex-none font-mono text-[12px] text-muted">
                  {String(index + 1).padStart(2, "0")}
                </span>

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`truncate text-[14px] font-semibold ${
                        done ? "text-muted line-through" : "text-ink"
                      }`}
                    >
                      {task.title}
                    </span>
                    <span className={`task-type type-${task.type}`}>{task.type}</span>
                    {isFocused && (
                      <span className="text-[11.5px] font-semibold text-emerald">· 专注中</span>
                    )}
                  </div>
                  <p className="mt-0.5 mb-0 truncate text-[12.5px] text-muted">
                    {task.description}
                  </p>
                </div>

                <div className="ml-auto flex items-center gap-3 text-[12px] text-muted">
                  <span className="font-mono tabular-nums">{task.durationMinutes}m</span>
                  {!done && !isFocused && (
                    <button
                      type="button"
                      className="min-h-[28px] rounded-[7px] border border-line bg-paper px-2.5 py-1 text-[12px] font-medium text-ink-soft transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 hover:border-line-strong hover:text-ink"
                      onClick={() => setFocusedTaskId(task.id)}
                    >
                      设为当前
                    </button>
                  )}
                  {!done && (
                    <button
                      type="button"
                      className="text-button"
                      onClick={() =>
                        onNavigate(task.type === "测评" ? "assessment" : "tutor")
                      }
                    >
                      去学习 <Icon name="arrowRight" size={12} />
                    </button>
                  )}
                </div>
              </motion.div>
            );
          })}
        </div>
      </motion.section>

      {/* Bottom Open Editorial Split — AI Blindspot + Quick Ask | 7-Day Rhythm */}
      <motion.section
        className="mt-8 grid grid-cols-1 gap-8 pt-2 lg:grid-cols-[minmax(0,1.25fr)_1px_minmax(260px,0.75fr)]"
        variants={staggerItem}
      >
        <div>
          <div className="flex items-center gap-2 text-[12px] font-semibold text-emerald">
            <Icon name="sparkles" size={14} />
            <span>AI 学情洞察</span>
            <span className="font-normal text-muted">
              · 置信度 {db.knowledgePoints[1]?.confidence ?? 82}%
            </span>
          </div>
          <h3 className="mt-2 mb-1.5 text-[17px] leading-[1.4] font-bold text-ink">
            薄弱点不在语法，而在「何时选哪种注入」。
          </h3>
          <p className="m-0 text-[13.5px] leading-[1.65] text-muted">
            昨天 2 道错题均发生在可选依赖与必需依赖的判断，且平均犹豫 18s。建议先明确二分规则，再进入代码练习。
          </p>

          {/* High-frequency Quick Ask Input */}
          <form onSubmit={handleQuickAsk} className="mt-4 flex items-center gap-2">
            <input
              type="text"
              value={quickQuestion}
              onChange={(e) => setQuickQuestion(e.target.value)}
              placeholder="随时记下你的疑问，直接问伴学助手…"
              aria-label="向伴学助手快速提问"
              className="field-input h-9 min-w-0 flex-1"
            />
            <button
              type="submit"
              className="button primary compact"
              disabled={!quickQuestion.trim()}
            >
              提问
            </button>
          </form>
        </div>

        <div className="hidden bg-line lg:block" aria-hidden="true" />

        <div className="flex flex-col justify-between">
          <div className="flex items-baseline justify-between">
            <h3 className="m-0 text-[14.5px] font-bold text-ink">本周投入节律</h3>
            <button
              type="button"
              className="text-button"
              onClick={() => onNavigate("report")}
            >
              周报 <Icon name="arrowUpRight" size={13} />
            </button>
          </div>
          <div
            className="mt-5 flex h-[88px] items-end justify-between gap-2"
            role="img"
            aria-label="本周周一至周日每日投入节律柱状图"
          >
            {db.weeklyRhythm.map((height, index) => (
              <div
                className="flex h-full flex-1 flex-col items-center justify-end gap-2"
                key={index}
              >
                <div className="flex h-[62px] w-full items-end justify-center">
                  <motion.i
                    className={`block min-h-[4px] w-[14px] rounded-[4px_4px_2px_2px] ${
                      index === 4
                        ? "bg-emerald"
                        : index < 4
                          ? "bg-mint-deep"
                          : "bg-surface-hover"
                    }`}
                    initial={{ height: 0 }}
                    animate={{ height: `${height}%` }}
                    transition={{
                      duration: 0.5,
                      delay: 0.05 + index * 0.03,
                      ease: EASE_EDITORIAL,
                    }}
                  />
                </div>
                <span
                  className={`text-[11.5px] ${
                    index === 4 ? "font-bold text-emerald" : "text-muted"
                  }`}
                >
                  {["一", "二", "三", "四", "五", "六", "日"][index]}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 mb-0 text-[12.5px] text-muted">
            连续 5 天保持稳定节律，适合周六安排一次迁移测评。
          </p>
        </div>
      </motion.section>
    </motion.div>
  );
}

export function PlanView({
  db,
  notify,
  onAskAgent,
  onTogglePlanTask,
  onToggleLockTask,
  onCreatePlanTask,
  onDeletePlanTask,
  onAdjustPlan,
}: {
  db: WorkspaceDatabase;
  notify: (message: string) => void;
  onAskAgent: (prompt: string) => void;
  onTogglePlanTask: (taskId: string, nextCompleted: boolean) => Promise<void>;
  onToggleLockTask: (taskId: string, nextLocked: boolean) => Promise<void>;
  onCreatePlanTask: (payload: {
    day: number;
    title: string;
    tag: PlanTask["tag"];
    durationMinutes: number;
  }) => Promise<void>;
  onDeletePlanTask: (taskId: string) => Promise<void>;
  onAdjustPlan: (action: "accept" | "decline" | "undo" | "replan") => Promise<void>;
}) {
  const selectedDay = useUIStore((s) => s.selectedPlanDay);
  const setSelectedDay = useUIStore((s) => s.setSelectedPlanDay);
  const addModalOpen = useUIStore((s) => s.addTaskModalOpen);
  const setAddModalOpen = useUIStore((s) => s.setAddTaskModalOpen);

  const [quickTitle, setQuickTitle] = useState("");
  const [quickMinutes, setQuickMinutes] = useState(20);
  const [addingQuick, setAddingQuick] = useState(false);

  const dayTasks = db.planTasks.filter((task) => task.day === selectedDay);
  const totalDone = db.planTasks.filter((task) => task.completed).length;
  const totalHours = (
    db.planTasks.reduce((sum, t) => sum + t.durationMinutes, 0) / 60
  ).toFixed(1);

  const selectedLabel = PLAN_DAYS.find((day) => day.day === selectedDay)?.today
    ? "今天（周五）"
    : `周${PLAN_DAYS.find((day) => day.day === selectedDay)?.label}`;

  const handleQuickAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim() || addingQuick) return;
    setAddingQuick(true);
    await onCreatePlanTask({
      day: selectedDay,
      title: quickTitle.trim(),
      tag: "练习",
      durationMinutes: quickMinutes,
    });
    setQuickTitle("");
    setAddingQuick(false);
  };

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      {/* Editorial Header */}
      <motion.header
        className="flex flex-col justify-between gap-4 border-b border-line pb-5 md:flex-row md:items-end"
        variants={staggerItem}
      >
        <div>
          <div className="eyebrow">
            <span aria-hidden="true" />
            11月30日 – 12月6日 · 第 49 周
          </div>
          <h1 className="m-0 text-[clamp(24px,2.5vw,30px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            一周学习排程
          </h1>
          <p className="mt-1 mb-0 text-[13.5px] text-muted">
            已排 <strong className="text-ink">{totalHours} 小时</strong>（目标{" "}
            {db.profile.weeklyHoursTarget}h）· 完成 {totalDone} / {db.planTasks.length}{" "}
            项 · 锁定任务不参与 AI 重排
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="button secondary compact"
            type="button"
            onClick={() => onAskAgent("帮我检查本周学习计划是否合理")}
          >
            <Icon name="sparkles" size={14} /> AI 检查负荷
          </button>
          <button
            className="button primary compact"
            type="button"
            onClick={() => onAdjustPlan("replan")}
          >
            <Icon name="refresh" size={14} /> 重新规划
          </button>
        </div>
      </motion.header>

      {/* 7-Day Workload Matrix Strip — Scrollable on compact widths */}
      <motion.section
        className="mt-5 overflow-x-auto border-b border-line pb-5"
        aria-label="本周每日负荷"
        variants={staggerItem}
      >
        <div className="grid min-w-[540px] grid-cols-7 gap-2">
          {PLAN_DAYS.map((day) => {
            const isSelected = selectedDay === day.day;
            const tasksForDay = db.planTasks.filter((t) => t.day === day.day);
            const mins = tasksForDay.reduce((s, t) => s + t.durationMinutes, 0);
            const loadPct = Math.min(100, Math.round((mins / 90) * 100));
            return (
              <button
                key={day.day}
                type="button"
                aria-pressed={isSelected}
                onClick={() => setSelectedDay(day.day)}
                className={`relative flex flex-col items-start rounded-[12px] border px-3 py-2.5 text-left transition-all duration-150 ${
                  isSelected
                    ? "border-forest bg-forest text-white shadow-sm"
                    : "border-line bg-paper text-ink hover:border-line-strong"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-[11.5px] font-medium ${
                      isSelected ? "text-white/85" : "text-muted"
                    }`}
                  >
                    周{day.label}
                  </span>
                  {day.today && (
                    <span
                      className={`rounded px-1.5 py-px text-[11px] font-bold ${
                        isSelected ? "bg-white/20 text-white" : "bg-mint text-accent"
                      }`}
                    >
                      今
                    </span>
                  )}
                </div>
                <strong className="mt-1 font-serif text-[22px] leading-none font-normal tabular-nums">
                  {day.date}
                </strong>
                <div className="mt-2.5 w-full">
                  <div
                    className={`h-[3px] w-full overflow-hidden rounded-full ${
                      isSelected ? "bg-white/24" : "bg-surface-hover"
                    }`}
                  >
                    <i
                      className={`block h-full rounded-full ${
                        isSelected ? "bg-lime" : "bg-emerald"
                      }`}
                      style={{ width: `${loadPct}%` }}
                    />
                  </div>
                  <span
                    className={`mt-1 block font-mono text-[11px] ${
                      isSelected ? "text-white/85" : "text-muted"
                    }`}
                  >
                    {mins > 0 ? `${mins}m · ${tasksForDay.length}项` : "留白"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </motion.section>

      {/* Split Workspace: Timeline + Inline Quick-Add | AI Adjustment Diff */}
      <motion.div
        className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.45fr)_1px_minmax(280px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="min-w-0">
          <div className="flex items-center justify-between pb-3">
            <h2 className="m-0 text-[15.5px] font-bold text-ink">{selectedLabel}日程</h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                className="text-button"
                onClick={() => setAddModalOpen(true)}
              >
                + 详细添加
              </button>
              <button
                type="button"
                className="min-h-[28px] rounded-[6px] border-0 bg-transparent px-1 text-[12.5px] font-medium text-muted hover:text-ink"
                onClick={() => {
                  window.open("/api/export", "_blank");
                  notify("已触发学习计划与数据导出");
                }}
              >
                导出 JSON
              </button>
            </div>
          </div>

          <div className="border-t border-line">
            <AnimatePresence mode="popLayout">
              {dayTasks.length > 0 ? (
                dayTasks.map((task) => (
                  <motion.article
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className={`flex items-center gap-3.5 border-b border-line px-2 py-3.5 transition-colors ${
                      task.locked ? "bg-[var(--amber-bg)]" : "hover:bg-surface-hover"
                    }`}
                  >
                    <span className="w-11 flex-none font-mono text-[12px] font-medium text-muted tabular-nums">
                      {task.durationMinutes}m
                    </span>
                    <motion.button
                      whileTap={{ scale: 0.85 }}
                      className={`task-check ${task.completed ? "is-done" : ""}`}
                      type="button"
                      onClick={() => onTogglePlanTask(task.id, !task.completed)}
                      aria-label={task.completed ? `标记「${task.title}」为未完成` : `完成「${task.title}」`}
                      aria-pressed={task.completed}
                    >
                      {task.completed && <Icon name="check" size={13} />}
                    </motion.button>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`truncate text-[14px] font-semibold ${
                            task.completed ? "text-muted line-through" : "text-ink"
                          }`}
                        >
                          {task.title}
                        </span>
                        <span className={`task-type type-${task.tag}`}>{task.tag}</span>
                      </div>
                      {task.locked && (
                        <small className="text-[11.5px] font-medium text-amber">
                          已锁定 · AI 调整时将保持不动
                        </small>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        className={`grid h-8 w-8 place-items-center rounded-[8px] border transition-colors ${
                          task.locked
                            ? "border-[var(--amber-border)] bg-paper text-amber"
                            : "border-transparent bg-transparent text-muted hover:border-line hover:bg-paper hover:text-ink"
                        }`}
                        type="button"
                        aria-pressed={task.locked}
                        aria-label={task.locked ? `解锁「${task.title}」` : `锁定「${task.title}」`}
                        onClick={() => onToggleLockTask(task.id, !task.locked)}
                        title={task.locked ? "点击解锁" : "锁定任务"}
                      >
                        <Icon name={task.locked ? "lock" : "unlock"} size={14} />
                      </button>
                      {!task.locked && (
                        <button
                          className="delete-task-btn"
                          type="button"
                          onClick={() => onDeletePlanTask(task.id)}
                          aria-label={`删除「${task.title}」`}
                        >
                          <Icon name="trash" size={14} />
                        </button>
                      )}
                    </div>
                  </motion.article>
                ))
              ) : (
                <div className="py-12 text-center text-[13px] text-muted">
                  这一天留白用于复盘，可在下方直接输入添加任务。
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* High-Frequency Inline Quick-Add Bar */}
          <form onSubmit={handleQuickAdd} className="mt-4 flex flex-wrap items-center gap-2 sm:flex-nowrap">
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder={`向${selectedLabel}快速添加一条任务，回车确认…`}
              aria-label={`向${selectedLabel}快速添加任务`}
              className="field-input h-9 min-w-[200px] flex-1"
            />
            <select
              aria-label="预计时长"
              value={quickMinutes}
              onChange={(e) => setQuickMinutes(Number(e.target.value))}
              className="field-input h-9 !w-auto"
            >
              <option value={15}>15 分钟</option>
              <option value={20}>20 分钟</option>
              <option value={30}>30 分钟</option>
              <option value={45}>45 分钟</option>
            </select>
            <button
              type="submit"
              className="button primary compact"
              disabled={!quickTitle.trim() || addingQuick}
            >
              添加
            </button>
          </form>
        </section>

        <div className="hidden bg-line lg:block" aria-hidden="true" />

        {/* Right Column: AI Plan Adjustment Diff */}
        <aside className="flex flex-col gap-6">
          <div>
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-emerald">
                <Icon name="sparkles" size={14} />
                动态调优建议 · {db.planAdjustment.ruleVersion}
              </span>
              <span className="font-mono text-[11.5px] text-muted">
                {db.planAdjustment.changes.length} 项变更
              </span>
            </div>
            <h3 className="mt-2 mb-2 text-[16px] font-bold text-ink">
              {db.planAdjustment.status === "accepted"
                ? "补救调整已生效"
                : db.planAdjustment.status === "declined"
                  ? "当前调整已暂缓"
                  : db.planAdjustment.title}
            </h3>

            {db.planAdjustment.status === "pending" ? (
              <>
                <div className="mt-3 flex flex-col divide-y divide-line rounded-[12px] border border-line bg-paper">
                  {db.planAdjustment.changes.map((chg) => (
                    <div className="flex items-start gap-2.5 p-3" key={chg.title}>
                      <span
                        className={`mt-0.5 rounded px-1.5 py-[2px] text-[11px] font-bold ${
                          chg.kind === "added"
                            ? "bg-mint text-emerald"
                            : "bg-[var(--amber-bg)] text-amber"
                        }`}
                      >
                        {chg.kind === "added" ? "+ 新增" : "→ 顺延"}
                      </span>
                      <div className="min-w-0 flex-1">
                        <strong className="block text-[13px] font-semibold text-ink">
                          {chg.title}
                        </strong>
                        <small className="text-[12px] text-muted">{chg.detail}</small>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-3 mb-0 text-[12.5px] leading-[1.6] text-muted">
                  依据：{db.planAdjustment.reason}
                </p>
                <div className="mt-3.5 flex gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button primary compact full"
                    type="button"
                    onClick={() => onAdjustPlan("accept")}
                  >
                    应用调整
                  </motion.button>
                  <button
                    className="button secondary compact full"
                    type="button"
                    onClick={() => onAdjustPlan("decline")}
                  >
                    暂不调整
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-2">
                <p className="m-0 text-[13px] leading-[1.6] text-muted">
                  {db.planAdjustment.status === "accepted"
                    ? "补救任务已写入周六排程，支持随时一键撤回。"
                    : "原计划保持不变，本周期内不会重复打扰。"}
                </p>
                <button
                  type="button"
                  className="text-button mt-2.5"
                  onClick={() => onAdjustPlan("undo")}
                >
                  {db.planAdjustment.status === "accepted" ? "撤回此次调整" : "重新查看建议"}{" "}
                  <Icon name="arrowRight" size={13} />
                </button>
              </div>
            )}
          </div>

          <div className="border-t border-line pt-5">
            <h4 className="m-0 text-[13.5px] font-bold text-ink">为什么这样排程？</h4>
            <ol className="mt-3 mb-0 flex list-none flex-col gap-2.5 p-0 text-[12.5px] leading-[1.6] text-muted">
              <li>
                <strong className="text-ink">01 先补先修：</strong>注解与反射是理解 Spring IoC 的前置。
              </li>
              <li>
                <strong className="text-ink">02 学练绑定：</strong>概念后紧跟代码对比，避免只看不练。
              </li>
              <li>
                <strong className="text-ink">03 间隔复盘：</strong>周日自动回顾本周错题与判断规则。
              </li>
            </ol>
            <button
              type="button"
              className="text-button mt-3"
              onClick={() => onAskAgent("为什么我的计划里要安排注解与反射的复习？")}
            >
              追问排程逻辑 <Icon name="arrowUpRight" size={13} />
            </button>
          </div>
        </aside>
      </motion.div>

      <AddTaskModal
        open={addModalOpen}
        defaultDay={selectedDay}
        onClose={() => setAddModalOpen(false)}
        onSubmit={onCreatePlanTask}
      />
    </motion.div>
  );
}
