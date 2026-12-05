"use client";

import { AnimatePresence, motion } from "motion/react";
import type { PlanTask, ViewId, WorkspaceDatabase } from "@/lib/types";
import { useUIStore } from "@/store";
import {
  EASE_EDITORIAL,
  PageHeader,
  SPRING_GENTLE,
  SPRING_SNAPPY,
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

const STAT_CARD_CLASS =
  "flex items-center gap-3 rounded-[16px] border border-[var(--line)] bg-paper px-4 py-3.5 shadow-sm";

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
  const activeTaskIndex = db.todayTasks.findIndex((t) => !t.completed);
  const totalMinutes = db.todayTasks.reduce((sum, t) => sum + t.durationMinutes, 0);
  const progress = db.goal.weeklyProgress;
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const strokeOffset = circumference * (1 - progress / 100);

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="12月5日 · 星期六"
        title={
          <>
            早上好，{db.profile.name.slice(0, 1)}同学{" "}
            <motion.span
              className="ml-0.5 inline-block -translate-y-[2px] text-[0.65em] text-emerald"
              animate={{ rotate: [0, 10, -6, 0], scale: [1, 1.08, 1] }}
              transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 2.5 }}
            >
              ✦
            </motion.span>
          </>
        }
        description="学习路径已按昨天的答题证据重新编排，现在可以接着往下练。"
        actions={
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="button secondary compact"
            type="button"
            onClick={() => onNavigate("report")}
          >
            <Icon name="chart" size={15} /> 本周进展
          </motion.button>
        }
      />

      {/* Compact, high-focus Hero Card */}
      <motion.section
        className="relative flex flex-col justify-between gap-6 overflow-hidden rounded-[var(--radius-xl)] bg-[radial-gradient(circle_at_85%_20%,rgba(199,238,122,0.16),transparent_42%),linear-gradient(125deg,#183022_0%,#21402e_60%,#1a3425_100%)] px-7 py-6 text-[#f6f9f2] shadow-forest sm:flex-row sm:items-center"
        variants={staggerItem}
      >
        <div className="relative z-[2] flex min-w-0 flex-1 flex-col items-start">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-medium text-[rgba(240,247,237,0.8)]">
            <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-[rgba(199,238,122,0.16)] text-lime">
              <Icon name="sparkles" size={13} />
            </span>
            <span>今日聚焦目标</span>
            <span className="rounded-full border border-[rgba(199,238,122,0.26)] bg-[rgba(199,238,122,0.12)] px-2.5 py-[2px] text-[11px] font-semibold text-lime">
              {db.planAdjustment.status === "accepted" ? "已应用补救" : "+1 个补救建议"}
            </span>
          </div>
          <h2 className="mt-3 mb-2 text-[clamp(22px,2.4vw,28px)] leading-[1.28] font-bold tracking-[-0.03em]">
            把依赖注入，从「看懂」练到「会用」
          </h2>
          <p className="m-0 max-w-[480px] text-[13px] leading-[1.65] text-[rgba(237,244,234,0.75)]">
            昨天有 2 道错题集中在注入方式的选择。今天用 {totalMinutes} 分钟完成概念、最小代码与迁移测评闭环。
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button lime compact"
              type="button"
              onClick={() => onNavigate("tutor")}
            >
              继续学习 <Icon name="arrowRight" size={15} />
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button glass compact"
              type="button"
              onClick={() => onNavigate("plan")}
            >
              查看完整安排
            </motion.button>
          </div>
        </div>

        {/* Clean Weekly Progress Ring */}
        <div
          className="relative z-[2] flex flex-none items-center justify-center sm:pr-2"
          aria-label={`本周目标完成 ${progress}%`}
        >
          <div className="relative grid h-[136px] w-[136px] place-items-center rounded-full bg-[rgba(255,255,255,0.04)] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.08)]">
            <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 136 136">
              <circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="6.5"
              />
              <motion.circle
                cx="68"
                cy="68"
                r={radius}
                fill="none"
                stroke="#c7ee7a"
                strokeWidth="6.5"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{ duration: 1.0, ease: EASE_EDITORIAL }}
              />
            </svg>
            <div className="relative z-[2] flex flex-col items-center text-center">
              <span className="text-[10.5px] font-medium text-[rgba(236,245,232,0.62)]">
                本周目标
              </span>
              <strong className="my-0.5 font-serif text-[36px] leading-none font-normal tracking-[-0.03em] text-[#f4f9ef] tabular-nums">
                {progress}
                <small className="ml-[1px] font-sans text-[12px] font-semibold">%</small>
              </strong>
              <span className="text-[10.5px] font-semibold text-lime">
                {db.goal.remainingTasks > 0 ? `今日余 ${db.goal.remainingTasks} 项` : "今日已清空"}
              </span>
            </div>
          </div>
        </div>
      </motion.section>

      {/* Lightweight Metrics Strip */}
      <motion.div className="mt-3.5 grid grid-cols-1 gap-3 sm:grid-cols-3" variants={staggerItem}>
        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-[#e6f3ea] text-emerald">
            <Icon name="clock" size={17} />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-[11.5px] text-muted">今日专注</span>
            <strong className="font-serif text-[23px] leading-[1.1] font-normal tabular-nums text-ink">
              {db.profile.todayFocusMinutes}{" "}
              <small className="font-sans text-[11px] font-medium text-muted">分钟</small>
            </strong>
          </div>
          <span className="ml-auto rounded-[6px] bg-[#eaf5ed] px-2 py-0.5 text-[11px] font-semibold text-emerald">
            +8%
          </span>
        </motion.article>

        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-[#fcf0e1] text-[#b46317]">
            <Icon name="flame" size={17} />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-[11.5px] text-muted">连续学习</span>
            <strong className="font-serif text-[23px] leading-[1.1] font-normal tabular-nums text-ink">
              {db.profile.streakDays}{" "}
              <small className="font-sans text-[11px] font-medium text-muted">天</small>
            </strong>
          </div>
          <div className="ml-auto flex gap-[3px]" aria-label="本周学习 5 天">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <i
                key={day}
                className={`h-3.5 w-[4.5px] rounded-full ${
                  day === 5 ? "bg-forest" : day < 5 ? "bg-[#7bc490]" : "bg-[#e5eae4]"
                }`}
              />
            ))}
          </div>
        </motion.article>

        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-9 w-9 flex-none place-items-center rounded-[10px] bg-[#eeecf9] text-[#625296]">
            <Icon name="target" size={17} />
          </div>
          <div className="flex min-w-0 flex-col">
            <span className="text-[11.5px] text-muted">今日任务</span>
            <strong className="font-serif text-[23px] leading-[1.1] font-normal tabular-nums text-ink">
              {completedCount}{" "}
              <small className="font-sans text-[11px] font-medium text-muted">
                / {db.todayTasks.length}
              </small>
            </strong>
          </div>
          <div className="ml-auto h-[5px] w-14 overflow-hidden rounded-full bg-[#e6ebe5]">
            <motion.i
              className="block h-full rounded-[inherit] bg-emerald"
              initial={{ width: 0 }}
              animate={{
                width: `${(completedCount / Math.max(1, db.todayTasks.length)) * 100}%`,
              }}
              transition={SPRING_GENTLE}
            />
          </div>
        </motion.article>
      </motion.div>

      {/* Main Content: Today's Path + Insights */}
      <motion.div
        className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.42fr)_minmax(270px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="card px-5 pt-5 pb-4">
          <div className="card-heading">
            <div>
              <span className="section-kicker">学习路径</span>
              <h3>今日学习任务</h3>
            </div>
            <span className="duration-badge">
              <Icon name="clock" size={13} /> 共 {totalMinutes} 分钟
            </span>
          </div>

          <div className="mt-3.5 flex flex-col gap-1">
            {db.todayTasks.map((task, index) => {
              const done = task.completed;
              const active = index === activeTaskIndex;
              return (
                <motion.article
                  key={task.id}
                  layout
                  className={`grid min-h-[68px] grid-cols-[32px_minmax(0,1fr)_auto] items-center gap-3 rounded-[13px] px-3 py-2.5 transition-colors duration-150 ${
                    active
                      ? "border border-[#cbe2d2] bg-[linear-gradient(135deg,#f4fbf6,#ecf6ef)] shadow-[0_6px_16px_-6px_rgba(44,122,75,0.12)]"
                      : "border border-transparent hover:bg-[#f7f9f5]"
                  }`}
                >
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    className={`task-check ${
                      done
                        ? "!border-forest !bg-forest !text-lime"
                        : active
                          ? "!border-emerald !bg-[#e3f3e8] !text-emerald"
                          : ""
                    }`}
                    type="button"
                    aria-label={done ? `标记${task.title}为未完成` : `完成${task.title}`}
                    aria-pressed={done}
                    onClick={() => onToggleTodayTask(task.id, !done)}
                  >
                    {done ? (
                      <Icon name="check" size={14} />
                    ) : (
                      <span>{String(index + 1).padStart(2, "0")}</span>
                    )}
                  </motion.button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`m-0 truncate text-[14px] leading-[1.4] font-semibold ${
                          done ? "text-muted-light line-through decoration-[#b8c4bc]" : "text-ink"
                        }`}
                      >
                        {task.title}
                      </h4>
                      <span className={`task-type type-${task.type}`}>{task.type}</span>
                    </div>
                    <p className="mt-0.5 mb-0 truncate text-[12px] text-muted">
                      {task.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 text-[12px] whitespace-nowrap text-muted-light">
                    <span>{task.durationMinutes} 分钟</span>
                    {active && (
                      <motion.button
                        whileHover={{ scale: 1.06 }}
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        className="inline-flex h-8 items-center gap-1 rounded-[9px] border-0 bg-forest px-2.5 text-[12px] font-semibold text-lime hover:bg-forest-2"
                        onClick={() =>
                          onNavigate(task.type === "测评" ? "assessment" : "tutor")
                        }
                        aria-label="开始当前任务"
                      >
                        开始 <Icon name="arrowRight" size={13} />
                      </motion.button>
                    )}
                    {done && (
                      <span className="text-[11.5px] font-semibold text-emerald">已完成</span>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-dashed border-[#dde3da] pt-3">
            <span className="flex items-center gap-1.5 text-[12px] text-muted [&_svg]:text-emerald">
              <Icon name="lightbulb" size={14} /> 完成后，AI 会依据作答证据更新明日计划
            </span>
            <button
              type="button"
              className="text-button whitespace-nowrap"
              onClick={() => onNavigate("assessment")}
            >
              去测评 <Icon name="arrowRight" size={13} />
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section className="card relative overflow-hidden border-[#d4e5d9] bg-[linear-gradient(155deg,#f3faf5,#ebf5ee)] p-5">
            <div className="flex items-center gap-2 text-[12px] font-bold text-forest">
              <span className="ai-badge">
                <Icon name="sparkles" size={14} />
              </span>
              <span>AI 学情洞察</span>
              <span className="ml-auto text-[11px] font-semibold text-muted">
                置信度 {db.knowledgePoints[1]?.confidence ?? 82}%
              </span>
            </div>
            <h3 className="mt-3 mb-1.5 text-[15.5px] leading-[1.45] font-bold tracking-[-0.02em] text-ink">
              你的薄弱点不在语法，而在「何时选哪种注入」。
            </h3>
            <p className="m-0 text-[12.5px] leading-[1.6] text-ink-soft">
              两次错题都发生在可选依赖和必需依赖的判断上。建议先建立二分判断规则，再进入代码实战。
            </p>
            <div className="my-3.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d6e4d9] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-ink-soft">
                <i className="h-[5px] w-[5px] rounded-full bg-orange" /> 2 道错题
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-[7px] border border-[#d6e4d9] bg-white/80 px-2.5 py-1 text-[11px] font-medium text-ink-soft">
                <i className="h-[5px] w-[5px] rounded-full bg-amber" /> 回答犹豫 18s
              </span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                onAskAgent("帮我理解什么时候该用构造器注入，什么时候该用 setter 注入")
              }
            >
              和 AI 聊聊这个盲点 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>

          <section className="card flex-1 p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">本周节律</span>
                <h3>每日投入分布</h3>
              </div>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={() => onNavigate("plan")}
                aria-label="查看本周计划"
              >
                <Icon name="arrowUpRight" size={15} />
              </button>
            </div>
            <div className="mt-4 flex h-[84px] items-end justify-between gap-2">
              {db.weeklyRhythm.map((height, index) => (
                <div
                  className="flex h-full flex-1 flex-col items-center justify-end gap-1.5"
                  key={index}
                >
                  <div className="flex h-[60px] w-full items-end justify-center">
                    <motion.i
                      className={`block min-h-[5px] w-[min(14px,72%)] rounded-[5px_5px_2px_2px] ${
                        index === 4
                          ? "bg-forest shadow-[0_4px_10px_rgba(24,48,34,0.2)]"
                          : index < 4
                            ? "bg-[#8dc49e]"
                            : "bg-[#e3e8e2]"
                      }`}
                      initial={{ height: 0 }}
                      animate={{ height: `${height}%` }}
                      transition={{
                        duration: 0.65,
                        delay: 0.08 + index * 0.04,
                        ease: EASE_EDITORIAL,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      index === 4 ? "font-bold text-forest" : "text-muted-light"
                    }`}
                  >
                    {["一", "二", "三", "四", "五", "六", "日"][index]}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-2 border-t border-[#edf0ea] pt-2.5 text-[11.5px] text-muted">
              <span className="h-[6px] w-[6px] rounded-full bg-emerald shadow-[0_0_0_3px_rgba(44,122,75,0.14)]" />
              本周专注节律稳定，适合安排一次迁移练习
            </div>
          </section>
        </div>
      </motion.div>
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

  const dayTasks = db.planTasks.filter((task) => task.day === selectedDay);
  const totalDone = db.planTasks.filter((task) => task.completed).length;
  const lockedCount = db.planTasks.filter((task) => task.locked).length;
  const totalHours = (
    db.planTasks.reduce((sum, t) => sum + t.durationMinutes, 0) / 60
  ).toFixed(1);

  const selectedLabel = PLAN_DAYS.find((day) => day.day === selectedDay)?.today
    ? "今天"
    : `周${PLAN_DAYS.find((day) => day.day === selectedDay)?.label}`;

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="11月30日 – 12月6日 · 第 49 周"
        title="一周学习计划"
        description="每天都有明确产出，支持锁定关键任务与新增任务，所有自动调整均可撤回。"
        actions={
          <>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button secondary compact"
              type="button"
              onClick={() => onAskAgent("帮我检查本周学习计划是否合理")}
            >
              <Icon name="sparkles" size={15} /> 让 AI 检查
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              onClick={() => onAdjustPlan("replan")}
            >
              <Icon name="refresh" size={15} /> 重新规划
            </motion.button>
          </>
        }
      />

      <motion.section
        className="flex flex-col justify-between gap-5 rounded-[var(--radius-lg)] border border-[#d6e4d9] bg-[linear-gradient(125deg,#edf7f0,#f7faf5_65%,#faf6ec)] px-6 py-5 shadow-sm lg:flex-row lg:items-center"
        variants={staggerItem}
      >
        <div className="min-w-0 flex-1">
          <span className="section-kicker">本周阶段目标</span>
          <h2 className="mt-1.5 mb-1 text-[20px] leading-[1.35] font-bold tracking-[-0.025em] text-ink">
            本周再用 {totalHours} 小时，完成依赖注入模块
          </h2>
          <p className="m-0 text-[13px] leading-[1.6] text-ink-soft">
            已按每周 {db.profile.weeklyHoursTarget} 小时预算自动分配，重复概念讲解已替换为迁移练习。
          </p>
        </div>
        <div className="flex flex-none gap-2.5">
          <div className="min-w-[90px] rounded-[13px] border border-[rgba(44,122,75,0.14)] bg-white/80 px-3.5 py-2.5">
            <span className="mb-0.5 block text-[11px] font-medium text-muted">计划完成</span>
            <strong className="font-serif text-[24px] font-normal tabular-nums text-ink">
              {totalDone}
              <small className="ml-0.5 font-sans text-[11px] font-medium text-muted">
                / {db.planTasks.length}
              </small>
            </strong>
          </div>
          <div className="min-w-[90px] rounded-[13px] border border-[rgba(44,122,75,0.14)] bg-white/80 px-3.5 py-2.5">
            <span className="mb-0.5 block text-[11px] font-medium text-muted">预计时长</span>
            <strong className="font-serif text-[24px] font-normal tabular-nums text-ink">
              {totalHours}
              <small className="ml-0.5 font-sans text-[11px] font-medium text-muted">小时</small>
            </strong>
          </div>
          <div className="min-w-[90px] rounded-[13px] border border-[rgba(44,122,75,0.14)] bg-white/80 px-3.5 py-2.5">
            <span className="mb-0.5 block text-[11px] font-medium text-muted">已锁定</span>
            <strong className="font-serif text-[24px] font-normal tabular-nums text-ink">
              {lockedCount}
              <small className="ml-0.5 font-sans text-[11px] font-medium text-muted">项</small>
            </strong>
          </div>
        </div>
      </motion.section>

      <motion.section
        className="card mt-3.5 grid grid-cols-7 gap-1 p-1.5"
        aria-label="本周日期"
        variants={staggerItem}
      >
        {PLAN_DAYS.map((day) => {
          const isSelected = selectedDay === day.day;
          const hasTasks = db.planTasks.some((task) => task.day === day.day);
          return (
            <button
              key={day.day}
              className={`relative flex min-h-[60px] flex-col items-center justify-center gap-0.5 rounded-[12px] border-0 bg-transparent transition-colors duration-150 ${
                isSelected
                  ? "text-[rgba(245,249,241,0.78)]"
                  : "text-muted hover:bg-[#f3f6f0]"
              } ${
                day.today
                  ? "before:absolute before:top-[5px] before:z-[2] before:h-[5px] before:w-[5px] before:rounded-full before:bg-emerald before:content-['']"
                  : ""
              }`}
              type="button"
              onClick={() => setSelectedDay(day.day)}
            >
              {isSelected && (
                <motion.span
                  layoutId="week-day-pill"
                  className="absolute inset-0 z-0 rounded-[12px] bg-forest shadow-[0_8px_18px_-6px_rgba(24,48,34,0.28)]"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="relative z-[1] flex flex-col items-center gap-0.5">
                <span className="text-[11px] font-medium">周{day.label}</span>
                <strong
                  className={`font-serif text-[20px] leading-[1.1] font-normal ${
                    isSelected ? "text-white" : "text-ink"
                  }`}
                >
                  {day.date}
                </strong>
                <i
                  className={`h-1 w-1 rounded-full ${
                    hasTasks ? (isSelected ? "bg-lime" : "bg-emerald") : "bg-transparent"
                  }`}
                />
              </span>
            </button>
          );
        })}
      </motion.section>

      <motion.div
        className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.85fr)]"
        variants={staggerItem}
      >
        <section className="card px-5 pt-5 pb-4">
          <div className="card-heading">
            <div>
              <span className="section-kicker">{selectedLabel}任务清单</span>
              <h3>{selectedLabel}的学习任务</h3>
            </div>
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.94 }}
              className="tiny-icon-button"
              type="button"
              aria-label="添加任务"
              title="新建学习任务"
              onClick={() => setAddModalOpen(true)}
            >
              <Icon name="plus" size={16} />
            </motion.button>
          </div>

          <div className="mt-3.5">
            <AnimatePresence mode="popLayout">
              {dayTasks.length > 0 ? (
                dayTasks.map((task) => (
                  <motion.article
                    key={task.id}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.96 }}
                    transition={{ duration: 0.22 }}
                    className={`flex min-h-[70px] items-center gap-3 rounded-[12px] border-t border-[#edf0e9] px-2.5 py-2.5 transition-colors duration-150 first:border-t-transparent ${
                      task.locked ? "bg-[#fcf8ee]" : "hover:bg-[#f7f9f5]"
                    }`}
                  >
                    <div className="flex w-10 flex-[0_0_40px] flex-col items-center text-muted">
                      <span className="font-serif text-[20px] leading-[1.1] font-normal text-ink">
                        {task.durationMinutes}
                      </span>
                      <small className="text-[9px] font-bold tracking-[0.06em]">MIN</small>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      className={`task-check ${
                        task.completed ? "!border-forest !bg-forest !text-lime" : ""
                      }`}
                      type="button"
                      onClick={() => onTogglePlanTask(task.id, !task.completed)}
                      aria-label={task.completed ? "标记未完成" : "标记完成"}
                    >
                      {task.completed ? <Icon name="check" size={14} /> : <span />}
                    </motion.button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h4
                          className={`m-0 truncate text-[14px] font-semibold ${
                            task.completed
                              ? "text-muted-light line-through decoration-[#b8c4bc]"
                              : "text-ink"
                          }`}
                        >
                          {task.title}
                        </h4>
                        <span className={`task-type type-${task.tag}`}>{task.tag}</span>
                      </div>
                      <p className="mt-0.5 mb-0 text-[11.5px] text-muted">
                        {task.durationMinutes} 分钟 ·{" "}
                        {task.locked ? "已锁定，不参与 AI 自动调整" : "可随学习反馈动态重排"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        className={`grid h-8 w-8 flex-[0_0_32px] place-items-center rounded-[9px] border transition-all duration-150 ${
                          task.locked
                            ? "border-[#ebdcb9] bg-[#fdf5e4] text-[#a57326]"
                            : "border-transparent bg-transparent text-muted-light hover:border-[var(--line)] hover:bg-white hover:text-ink"
                        }`}
                        type="button"
                        onClick={() => onToggleLockTask(task.id, !task.locked)}
                        aria-label={task.locked ? "解锁任务" : "锁定任务"}
                        title={task.locked ? "点击解锁" : "锁定后 AI 不会修改"}
                      >
                        <Icon name={task.locked ? "lock" : "unlock"} size={15} />
                      </button>
                      {!task.locked && (
                        <button
                          className="delete-task-btn"
                          type="button"
                          onClick={() => onDeletePlanTask(task.id)}
                          aria-label="删除任务"
                          title="删除任务"
                        >
                          <Icon name="trash" size={15} />
                        </button>
                      )}
                    </div>
                  </motion.article>
                ))
              ) : (
                <motion.div
                  key="empty-day"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex min-h-[200px] flex-col items-center justify-center text-center"
                >
                  <span className="grid h-11 w-11 place-items-center rounded-[13px] bg-[#f1f4ee] text-muted-light">
                    <Icon name="calendar" size={22} />
                  </span>
                  <h4 className="mt-3 mb-1 text-[14.5px] font-semibold text-ink">
                    这一天暂时没有安排任务
                  </h4>
                  <p className="m-0 text-[12.5px] text-muted">
                    留白用于复盘，或点击右上角「+」添加自定义任务。
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2.5 border-t border-dashed border-[#dde3da] pt-3 text-[12px] text-muted">
            <span className="flex items-center gap-1.5 [&_svg]:text-[#a57326]">
              <Icon name="lock" size={14} /> 锁定任务不会被 AI 自动修改
            </span>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                window.open("/api/export", "_blank");
                notify("已触发学习计划与数据导出");
              }}
            >
              <Icon name="download" size={13} /> 导出计划
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-4">
          <section
            className={`card border-[#d4e5d9] p-5 ${
              db.planAdjustment.status !== "pending"
                ? "bg-[#f8faf7]"
                : "bg-[linear-gradient(155deg,#f4fbf6,#ecf5ee)]"
            }`}
          >
            <div className="flex items-center gap-2.5">
              <span className="ai-badge">
                <Icon name="sparkles" size={14} />
              </span>
              <div className="min-w-0 flex-1">
                <small className="text-[11px] font-semibold text-muted">
                  计划调整建议 · {db.planAdjustment.ruleVersion}
                </small>
                <h3 className="mt-0.5 mb-0 text-[15.5px] font-bold text-ink">
                  {db.planAdjustment.status === "accepted"
                    ? "调整已应用"
                    : db.planAdjustment.status === "declined"
                      ? "调整已暂缓"
                      : db.planAdjustment.title}
                </h3>
              </div>
              <span className="rounded-[7px] bg-white/80 px-2 py-1 text-[11px] font-semibold text-ink-soft">
                {db.planAdjustment.changes.length} 项
              </span>
            </div>

            {db.planAdjustment.status === "pending" ? (
              <>
                {db.planAdjustment.changes.map((chg) => (
                  <div
                    className="mt-2.5 flex items-start gap-2.5 rounded-[11px] border border-[#d8e5db] bg-white/85 p-2.5"
                    key={chg.title}
                  >
                    <span
                      className={`flex-none rounded-[5px] px-1.5 py-[2px] text-[10.5px] font-bold ${
                        chg.kind === "added"
                          ? "bg-[#e5f4ea] text-emerald"
                          : "bg-[#fcf0e1] text-[#9a5b1f]"
                      }`}
                    >
                      {chg.kind === "added" ? "新增" : "顺延"}
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <strong className="text-[13px] font-semibold text-ink">{chg.title}</strong>
                      <small className="text-[11.5px] text-muted">{chg.detail}</small>
                    </div>
                  </div>
                ))}
                <p className="mt-3 mb-0 flex items-start gap-1.5 text-[12px] leading-[1.55] text-ink-soft [&_svg]:mt-[2px] [&_svg]:flex-none [&_svg]:text-emerald">
                  <Icon name="lightbulb" size={14} /> 依据：{db.planAdjustment.reason}
                </p>
                <div className="mt-3.5 flex gap-2">
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button primary compact full"
                    type="button"
                    onClick={() => onAdjustPlan("accept")}
                  >
                    接受调整
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    className="button ghost compact full"
                    type="button"
                    onClick={() => onAdjustPlan("decline")}
                  >
                    暂不调整
                  </motion.button>
                </div>
              </>
            ) : (
              <div className="mt-3.5 flex flex-col items-start gap-2.5">
                <span className="grid h-9 w-9 place-items-center rounded-[11px] bg-[#e5f4ea] text-emerald">
                  <Icon
                    name={db.planAdjustment.status === "accepted" ? "check" : "clock"}
                    size={18}
                  />
                </span>
                <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
                  {db.planAdjustment.status === "accepted"
                    ? "补救任务已写入周六计划，所有变更已记录并支持一键撤回。"
                    : "原计划保持不变，系统在一个学习周期内不会重复推送该建议。"}
                </p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onAdjustPlan("undo")}
                >
                  {db.planAdjustment.status === "accepted" ? "撤回调整" : "重新考虑"}{" "}
                  <Icon name="arrowRight" size={13} />
                </button>
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">编排逻辑</span>
                <h3>为什么这样安排？</h3>
              </div>
              <span className="grid h-7 w-7 place-items-center rounded-[8px] border border-[var(--line)] font-serif text-[15px] text-muted italic">
                ?
              </span>
            </div>
            <ul className="my-3.5 flex list-none flex-col gap-3 p-0">
              <li className="flex gap-2.5">
                <span className="font-serif text-[14px] leading-[1.4] text-emerald">01</span>
                <p className="m-0 text-[12.5px] leading-[1.55] text-muted">
                  <strong className="mb-0.5 block text-[13px] font-semibold text-ink">
                    先补先修缺口
                  </strong>
                  注解与反射是理解 Spring IoC 容器的前置知识。
                </p>
              </li>
              <li className="flex gap-2.5">
                <span className="font-serif text-[14px] leading-[1.4] text-emerald">02</span>
                <p className="m-0 text-[12.5px] leading-[1.55] text-muted">
                  <strong className="mb-0.5 block text-[13px] font-semibold text-ink">
                    小步实践
                  </strong>
                  每个概念后紧跟一次代码对比任务，避免只看不练。
                </p>
              </li>
              <li className="flex gap-2.5">
                <span className="font-serif text-[14px] leading-[1.4] text-emerald">03</span>
                <p className="m-0 text-[12.5px] leading-[1.55] text-muted">
                  <strong className="mb-0.5 block text-[13px] font-semibold text-ink">
                    间隔复习
                  </strong>
                  周日复盘会再次提取本周错题与核心判断规则。
                </p>
              </li>
            </ul>
            <button
              type="button"
              className="text-button"
              onClick={() => onAskAgent("为什么我的计划里要安排注解与反射的复习？")}
            >
              继续追问计划依据 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>
        </div>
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
