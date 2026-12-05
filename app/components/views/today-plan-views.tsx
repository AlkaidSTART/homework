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
  "flex min-h-[82px] items-center gap-3 rounded-[18px] border border-[var(--line)] bg-white/[0.82] px-[17px] py-[15px] shadow-sm";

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
  const radius = 76;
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
              className="ml-1 inline-block -translate-y-[2px] text-[0.65em] text-[#8ec146]"
              animate={{ rotate: [0, 12, -8, 0], scale: [1, 1.12, 1] }}
              transition={{ duration: 4.5, repeat: Infinity, repeatDelay: 2 }}
            >
              ✦
            </motion.span>
          </>
        }
        description="今天的学习路径已根据昨天的答题证据重新编排，每一步都有可验证产出。"
        actions={
          <>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button secondary compact"
              type="button"
              onClick={() => onNavigate("report")}
            >
              <Icon name="chart" size={16} /> 查看进展
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button primary compact"
              type="button"
              onClick={() => onNavigate("tutor")}
            >
              <Icon name="play" size={14} /> 开始学习
            </motion.button>
          </>
        }
      />

      <motion.section
        className="relative flex min-h-[274px] overflow-hidden rounded-[var(--radius-xl)] bg-[radial-gradient(circle_at_78%_28%,rgba(201,239,127,0.14),transparent_32%),linear-gradient(122deg,#15241b_0%,#1d3326_54%,#182b20_100%)] px-[34px] py-8 text-[#f6f9f2] shadow-forest before:pointer-events-none before:absolute before:-top-[100px] before:-right-[30px] before:h-[400px] before:w-[400px] before:rounded-full before:border before:border-[rgba(205,240,144,0.09)] before:shadow-[0_0_0_50px_rgba(205,240,144,0.022),0_0_0_100px_rgba(205,240,144,0.014)] before:content-['']"
        variants={staggerItem}
      >
        <div className="relative z-[2] flex max-w-[57%] flex-col items-start">
          <div className="flex flex-wrap items-center gap-2 text-[12px] font-semibold text-[rgba(240,247,237,0.76)]">
            <span className="grid h-[25px] w-[25px] place-items-center rounded-[8px] bg-[rgba(201,239,127,0.15)] text-lime">
              <Icon name="sparkles" size={14} />
            </span>
            今日学习路径已更新
            <span className="rounded-full border border-[rgba(201,239,127,0.22)] bg-[rgba(201,239,127,0.1)] px-[9px] py-[3px] text-[11px] font-[640] text-lime">
              {db.planAdjustment.status === "accepted" ? "已应用补救" : "+1 个补救建议"}
            </span>
          </div>
          <h2 className="mt-[18px] mb-[11px] text-[clamp(27px,2.9vw,35px)] leading-[1.24] font-[690] tracking-[-0.04em]">
            把依赖注入，
            <br />
            从「看懂」练到「会用」。
          </h2>
          <p className="m-0 max-w-[440px] text-[13.5px] leading-[1.7] text-[rgba(237,244,234,0.72)]">
            昨天有 2 道错题集中在注入方式的选择上。今天用 {totalMinutes} 分钟，完成概念、最小代码与迁移测评闭环。
          </p>
          <div className="mt-auto flex gap-[10px] pt-[22px]">
            <motion.button
              whileHover={{ y: -2, scale: 1.01 }}
              whileTap={{ scale: 0.97 }}
              className="button lime"
              type="button"
              onClick={() => onNavigate("tutor")}
            >
              继续学习 <Icon name="arrowRight" size={16} />
            </motion.button>
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              className="button glass"
              type="button"
              onClick={() => onNavigate("plan")}
            >
              查看完整安排
            </motion.button>
          </div>
        </div>

        <div
          className="absolute top-0 right-0 z-[1] h-full w-[44%]"
          aria-label={`本周目标完成 ${progress}%`}
        >
          <motion.div
            className="absolute top-1/2 right-6 h-[260px] w-[260px] -translate-y-1/2 rounded-full border border-[rgba(200,236,140,0.11)]"
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
          />
          <motion.div
            className="absolute top-1/2 right-14 h-[196px] w-[196px] -translate-y-1/2 rounded-full border border-dashed border-[rgba(200,236,140,0.11)]"
            animate={{ rotate: -360 }}
            transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
          />

          <motion.div
            className="absolute top-[34px] right-5 z-[3] flex items-center gap-2 rounded-[12px] border border-white/[0.13] bg-[rgba(18,33,24,0.78)] px-3 py-[9px] shadow-[0_12px_28px_rgba(0,0,0,0.2)] backdrop-blur-[14px]"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="grid h-[25px] w-[25px] place-items-center rounded-[8px] bg-[rgba(201,239,127,0.14)] text-lime">
              <Icon name="flame" size={14} />
            </span>
            <span className="flex flex-col gap-px">
              <strong className="text-[12px] font-[650] text-[#f2f7ef]">
                {db.profile.streakDays} 天
              </strong>
              <small className="text-[10px] text-[rgba(237,244,233,0.56)]">连续学习</small>
            </span>
          </motion.div>

          <div className="absolute top-1/2 right-[68px] grid h-[172px] w-[172px] -translate-y-1/2 place-items-center rounded-full bg-[radial-gradient(circle_at_50%_30%,rgba(201,239,127,0.11),transparent_52%),#192d21] shadow-[0_22px_50px_rgba(0,0,0,0.3),0_0_0_8px_rgba(255,255,255,0.03)]">
            <svg className="absolute inset-0 h-full w-full -rotate-90" viewBox="0 0 172 172">
              <circle
                cx="86"
                cy="86"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="7"
              />
              <motion.circle
                cx="86"
                cy="86"
                r={radius}
                fill="none"
                stroke="#c9ef7f"
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                initial={{ strokeDashoffset: circumference }}
                animate={{ strokeDashoffset: strokeOffset }}
                transition={{ duration: 1.1, ease: EASE_EDITORIAL }}
              />
            </svg>
            <div className="relative z-[2] flex flex-col items-center text-center">
              <span className="text-[11px] font-medium text-[rgba(236,245,232,0.58)]">
                本周目标
              </span>
              <strong className="my-[2px] font-serif text-[48px] leading-none font-normal tracking-[-0.04em] text-[#f4f9ef] tabular-nums">
                {progress}
                <small className="ml-[2px] font-sans text-[14px] font-[650]">%</small>
              </strong>
              <span className="text-[11px] font-semibold text-lime">
                {db.goal.remainingTasks > 0
                  ? `今日余 ${db.goal.remainingTasks} 项`
                  : "今日已清空"}
              </span>
            </div>
          </div>

          <motion.div
            className="absolute right-[170px] bottom-[26px] z-[3] flex items-center gap-2 rounded-[12px] border border-white/[0.13] bg-[rgba(18,33,24,0.78)] px-3 py-[9px] shadow-[0_12px_28px_rgba(0,0,0,0.2)] backdrop-blur-[14px]"
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
          >
            <span className="grid h-[25px] w-[25px] place-items-center rounded-[8px] bg-[rgba(201,239,127,0.14)] text-lime">
              <Icon name="check" size={13} />
            </span>
            <span className="flex flex-col gap-px">
              <strong className="text-[12px] font-[650] text-[#f2f7ef]">依赖注入</strong>
              <small className="text-[10px] text-[rgba(237,244,233,0.56)]">掌握度持续上升</small>
            </span>
          </motion.div>
        </div>
      </motion.section>

      <motion.div className="mt-[14px] grid grid-cols-3 gap-3" variants={staggerItem}>
        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] bg-[#e1efe5] text-[#446f50]">
            <Icon name="clock" size={18} />
          </div>
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[12px] text-muted">今日专注</span>
            <strong className="font-serif text-[26px] leading-[1.05] font-normal tracking-[-0.02em] tabular-nums">
              {db.profile.todayFocusMinutes}{" "}
              <small className="ml-[2px] font-sans text-[11.5px] font-medium text-muted">
                分钟
              </small>
            </strong>
          </div>
          <span className="ml-auto rounded-[7px] bg-[#eaf5e5] px-2 py-1 text-[11px] font-[650] text-[#4a743b]">
            +8%
          </span>
        </motion.article>

        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] bg-[#f6ead0] text-[#9c6a2b]">
            <Icon name="flame" size={18} />
          </div>
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[12px] text-muted">连续学习</span>
            <strong className="font-serif text-[26px] leading-[1.05] font-normal tracking-[-0.02em] tabular-nums">
              {db.profile.streakDays}{" "}
              <small className="ml-[2px] font-sans text-[11.5px] font-medium text-muted">
                天
              </small>
            </strong>
          </div>
          <div className="ml-auto flex gap-[3.5px]" aria-label="本周学习 5 天">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <i
                key={day}
                className={`h-4 w-[5px] rounded-full ${
                  day === 5 ? "bg-forest" : day < 5 ? "bg-[#b2d787]" : "bg-[#e6eae3]"
                }`}
              />
            ))}
          </div>
        </motion.article>

        <motion.article className={STAT_CARD_CLASS} whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="grid h-[38px] w-[38px] flex-none place-items-center rounded-[11px] bg-[#eae6f7] text-[#67579a]">
            <Icon name="target" size={18} />
          </div>
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[12px] text-muted">今日任务</span>
            <strong className="font-serif text-[26px] leading-[1.05] font-normal tracking-[-0.02em] tabular-nums">
              {completedCount}{" "}
              <small className="ml-[2px] font-sans text-[11.5px] font-medium text-muted">
                / {db.todayTasks.length}
              </small>
            </strong>
          </div>
          <div className="ml-auto h-[5px] w-14 overflow-hidden rounded-full bg-[#e7ebe5]">
            <motion.i
              className="block h-full rounded-[inherit] bg-[linear-gradient(90deg,#8ab770,#5d8f4f)]"
              initial={{ width: 0 }}
              animate={{
                width: `${(completedCount / Math.max(1, db.todayTasks.length)) * 100}%`,
              }}
              transition={SPRING_GENTLE}
            />
          </div>
        </motion.article>
      </motion.div>

      <motion.div
        className="mt-[14px] grid grid-cols-[minmax(0,1.36fr)_minmax(280px,0.84fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card px-[22px] pt-[22px] pb-4">
          <div className="card-heading">
            <div>
              <span className="section-kicker">TODAY&apos;S PATH</span>
              <h3>今日学习路径</h3>
            </div>
            <span className="duration-badge">
              <Icon name="clock" size={14} /> {totalMinutes} 分钟
            </span>
          </div>

          <div className="mt-[14px]">
            {db.todayTasks.map((task, index) => {
              const done = task.completed;
              const active = index === activeTaskIndex;
              return (
                <motion.article
                  key={task.id}
                  layout
                  className={`grid min-h-[74px] grid-cols-[34px_minmax(0,1fr)_auto] items-center gap-3 rounded-[13px] px-[11px] py-3 transition-colors duration-[160ms] ${
                    active
                      ? "my-1 border border-[#d5e3cd] bg-[linear-gradient(135deg,#f6faf1,#eff6e8)] shadow-[0_8px_20px_-6px_rgba(65,90,60,0.1)]"
                      : "border-t border-[#edf0e9] first:border-t-transparent hover:bg-[#f8faf5]"
                  }`}
                >
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    className={`task-check ${
                      done
                        ? "!border-forest !bg-forest !text-lime"
                        : active
                          ? "!border-[#96bc68] !bg-[#eaf5dc] !text-[#3f602b]"
                          : ""
                    }`}
                    type="button"
                    aria-label={done ? `标记${task.title}为未完成` : `完成${task.title}`}
                    aria-pressed={done}
                    onClick={() => onToggleTodayTask(task.id, !done)}
                  >
                    {done ? (
                      <Icon name="check" size={15} />
                    ) : (
                      <span>{String(index + 1).padStart(2, "0")}</span>
                    )}
                  </motion.button>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4
                        className={`m-0 truncate text-[14px] leading-[1.4] font-[660] ${
                          done ? "text-[#7e8b81] line-through decoration-[#b4bfb1]" : "text-ink"
                        }`}
                      >
                        {task.title}
                      </h4>
                      <span className={`task-type type-${task.type}`}>{task.type}</span>
                    </div>
                    <p className="mt-1 mb-0 truncate text-[12px] text-muted">{task.description}</p>
                  </div>
                  <div className="flex items-center gap-[10px] text-[12px] whitespace-nowrap text-muted-light">
                    <span>{task.durationMinutes} 分钟</span>
                    {active && (
                      <motion.button
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        className="grid h-8 w-8 place-items-center rounded-full border-0 bg-forest text-lime hover:bg-forest-3"
                        onClick={() =>
                          onNavigate(task.type === "测评" ? "assessment" : "tutor")
                        }
                        aria-label="开始当前任务"
                      >
                        <Icon name="arrowRight" size={16} />
                      </motion.button>
                    )}
                    {done && (
                      <span className="text-[11.5px] font-semibold text-[#5b8151]">已完成</span>
                    )}
                  </div>
                </motion.article>
              );
            })}
          </div>

          <div className="mt-[10px] flex items-center justify-between gap-[10px] border-t border-dashed border-[#dce1d7] pt-[14px]">
            <span className="flex items-center gap-[6px] text-[12px] text-muted [&_svg]:text-[#769c57]">
              <Icon name="lightbulb" size={15} /> 完成全部任务后，AI 会依据证据更新明日计划
            </span>
            <button
              type="button"
              className="flex items-center gap-1 border-0 bg-transparent p-0 text-[12px] font-[680] whitespace-nowrap text-[#3d6134]"
              onClick={() => onNavigate("assessment")}
            >
              去测评 <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-[14px]">
          <section className="card relative overflow-hidden border-[#d2e2cf] bg-[radial-gradient(circle_at_100%_0%,rgba(190,227,167,0.45),transparent_40%),linear-gradient(148deg,#eef6ea,#e5f0e2)] p-[21px] after:pointer-events-none after:absolute after:-right-[38px] after:-bottom-[42px] after:h-[120px] after:w-[120px] after:rounded-full after:border after:border-[rgba(109,148,96,0.12)] after:shadow-[0_0_0_22px_rgba(109,148,96,0.04)] after:content-['']">
            <div className="relative z-[1] flex items-center gap-2 text-[12px] font-bold text-[#4c6946]">
              <span className="ai-badge">
                <Icon name="sparkles" size={15} />
              </span>
              <span>AI 学情洞察</span>
              <span className="ml-auto text-[11px] font-semibold text-[#677d62]">
                置信度 {db.knowledgePoints[1]?.confidence ?? 82}%
              </span>
            </div>
            <h3 className="relative z-[1] mt-[13px] mb-2 text-[17px] leading-[1.45] font-bold tracking-[-0.025em] text-[#1e3322]">
              你的薄弱点不在语法，而在「何时选哪种注入」。
            </h3>
            <p className="relative z-[1] m-0 text-[12.5px] leading-[1.65] text-[#546952]">
              两次错题都发生在可选依赖和必需依赖的判断上。建议先建立二分判断规则，再进入代码实战。
            </p>
            <div className="relative z-[1] my-[14px] flex gap-[7px]">
              <span className="inline-flex items-center gap-[5px] rounded-[7px] border border-[rgba(76,108,66,0.16)] bg-white/[0.56] px-[9px] py-[5px] text-[11px] font-[560] text-[#4f664a]">
                <i className="h-[5px] w-[5px] rounded-full bg-[#d48e59]" /> 2 道错题
              </span>
              <span className="inline-flex items-center gap-[5px] rounded-[7px] border border-[rgba(76,108,66,0.16)] bg-white/[0.56] px-[9px] py-[5px] text-[11px] font-[560] text-[#4f664a]">
                <i className="h-[5px] w-[5px] rounded-full bg-[#d48e59]" /> 回答犹豫 18s
              </span>
            </div>
            <button
              type="button"
              className="text-button relative z-[1]"
              onClick={() =>
                onAskAgent("帮我理解什么时候该用构造器注入，什么时候该用 setter 注入")
              }
            >
              和 AI 聊聊这个盲点 <Icon name="arrowUpRight" size={15} />
            </button>
          </section>

          <section className="card flex-1 px-5 py-[19px]">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">THIS WEEK</span>
                <h3>本周节奏</h3>
              </div>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={() => onNavigate("plan")}
                aria-label="查看本周计划"
              >
                <Icon name="arrowUpRight" size={16} />
              </button>
            </div>
            <div className="mt-[14px] flex h-[86px] items-end justify-between gap-2">
              {db.weeklyRhythm.map((height, index) => (
                <div
                  className="flex h-full flex-1 flex-col items-center justify-end gap-[6px]"
                  key={index}
                >
                  <div className="flex h-[62px] w-full items-end justify-center">
                    <motion.i
                      className={`block min-h-[5px] w-[min(14px,72%)] rounded-[5px_5px_3px_3px] ${
                        index === 4
                          ? "bg-forest shadow-[0_5px_12px_rgba(21,36,27,0.22)]"
                          : index < 4
                            ? "bg-[#bfd6b2]"
                            : "bg-[#e1e6dd]"
                      }`}
                      initial={{ height: 0 }}
                      animate={{ height: `${height}%` }}
                      transition={{
                        duration: 0.65,
                        delay: 0.1 + index * 0.05,
                        ease: EASE_EDITORIAL,
                      }}
                    />
                  </div>
                  <span className="text-[11px] font-[540] text-muted-light">
                    {["一", "二", "三", "四", "五", "六", "日"][index]}
                  </span>
                </div>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-[7px] border-t border-[#edf0ea] pt-[11px] text-[11.5px] text-muted">
              <span className="h-[6px] w-[6px] rounded-full bg-[#7aa35b] shadow-[0_0_0_3.5px_rgba(122,163,91,0.15)]" />{" "}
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
        eyebrow="11月30日 – 12月6日 · WEEK 49"
        title="一周学习计划"
        description="每一天都有明确产出，支持锁定关键任务、新增自定义任务，所有自动调整均可撤回。"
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
        className="flex items-center gap-[26px] rounded-[var(--radius-lg)] border border-[#d5e1ce] bg-[radial-gradient(circle_at_100%_0%,rgba(201,239,127,0.42),transparent_38%),linear-gradient(120deg,#e8f0dc,#f3f5e9_66%,#f6efe3)] px-[26px] py-6 shadow-sm"
        variants={staggerItem}
      >
        <div className="min-w-0 flex-1">
          <span className="section-kicker">WEEK 49 · TARGET</span>
          <h2 className="mt-[7px] mb-[6px] text-[21px] leading-[1.38] font-[710] tracking-[-0.03em]">
            本周再用 {totalHours} 小时，完成依赖注入模块。
          </h2>
          <p className="m-0 text-[13px] leading-[1.6] text-[#5f6d5a]">
            已根据每周 {db.profile.weeklyHoursTarget} 小时预算自动分配，重复概念讲解已替换为迁移练习。
          </p>
        </div>
        <div className="flex flex-none gap-[10px]">
          <div className="min-w-[94px] rounded-[14px] border border-[rgba(72,102,58,0.13)] bg-white/[0.56] px-[14px] py-3 backdrop-blur-[6px]">
            <span className="mb-[3px] block text-[11px] font-[550] text-[#6d7c66]">计划完成</span>
            <strong className="font-serif text-[26px] font-normal tracking-[-0.02em] tabular-nums">
              {totalDone}
              <small className="ml-[2px] font-sans text-[11px] font-medium text-[#73806e]">
                {" "}
                / {db.planTasks.length}
              </small>
            </strong>
          </div>
          <div className="min-w-[94px] rounded-[14px] border border-[rgba(72,102,58,0.13)] bg-white/[0.56] px-[14px] py-3 backdrop-blur-[6px]">
            <span className="mb-[3px] block text-[11px] font-[550] text-[#6d7c66]">预计时长</span>
            <strong className="font-serif text-[26px] font-normal tracking-[-0.02em] tabular-nums">
              {totalHours}
              <small className="ml-[2px] font-sans text-[11px] font-medium text-[#73806e]">
                {" "}
                小时
              </small>
            </strong>
          </div>
          <div className="min-w-[94px] rounded-[14px] border border-[rgba(72,102,58,0.13)] bg-white/[0.56] px-[14px] py-3 backdrop-blur-[6px]">
            <span className="mb-[3px] block text-[11px] font-[550] text-[#6d7c66]">任务锁定</span>
            <strong className="font-serif text-[26px] font-normal tracking-[-0.02em] tabular-nums">
              {lockedCount}
              <small className="ml-[2px] font-sans text-[11px] font-medium text-[#73806e]">
                {" "}
                项
              </small>
            </strong>
          </div>
        </div>
      </motion.section>

      <motion.section
        className="card mt-[14px] grid grid-cols-7 gap-1 p-2"
        aria-label="本周日期"
        variants={staggerItem}
      >
        {PLAN_DAYS.map((day) => {
          const isSelected = selectedDay === day.day;
          const hasTasks = db.planTasks.some((task) => task.day === day.day);
          return (
            <button
              key={day.day}
              className={`relative flex min-h-[66px] flex-col items-center justify-center gap-[3px] rounded-[13px] border-0 bg-transparent transition-colors duration-[160ms] ${
                isSelected
                  ? "text-[rgba(245,249,241,0.68)]"
                  : "text-muted hover:bg-[rgba(20,33,26,0.035)]"
              } ${
                day.today
                  ? "before:absolute before:top-[6px] before:z-[2] before:h-[5px] before:w-[5px] before:rounded-full before:bg-[#9bc464] before:content-['']"
                  : ""
              }`}
              type="button"
              onClick={() => setSelectedDay(day.day)}
            >
              {isSelected && (
                <motion.span
                  layoutId="week-day-pill"
                  className="absolute inset-0 z-0 rounded-[13px] bg-[linear-gradient(145deg,#1d3124,var(--forest))] shadow-[0_10px_22px_-6px_rgba(21,36,27,0.28)]"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="relative z-[1] flex flex-col items-center gap-[3px]">
                <span className="text-[11px] font-[550]">周{day.label}</span>
                <strong
                  className={`font-serif text-[21px] leading-[1.1] font-normal ${
                    isSelected ? "text-white" : "text-ink"
                  }`}
                >
                  {day.date}
                </strong>
                <i
                  className={`h-1 w-1 rounded-full ${
                    hasTasks ? (isSelected ? "bg-lime" : "bg-[#8bb067]") : "bg-transparent"
                  }`}
                />
              </span>
            </button>
          );
        })}
      </motion.section>

      <motion.div
        className="mt-[14px] grid grid-cols-[minmax(0,1.38fr)_minmax(280px,0.82fr)] gap-[14px]"
        variants={staggerItem}
      >
        <section className="card px-[22px] pt-[22px] pb-4">
          <div className="card-heading">
            <div>
              <span className="section-kicker">{selectedLabel} · TASKS</span>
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
              <Icon name="plus" size={17} />
            </motion.button>
          </div>

          <div className="mt-[14px]">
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
                    className={`flex min-h-[76px] items-center gap-3 rounded-[12px] border-t border-[#edf0e9] px-[10px] py-3 transition-colors duration-[160ms] first:border-t-transparent ${
                      task.locked ? "bg-[#faf7ef]" : "hover:bg-[#f8faf6]"
                    }`}
                  >
                    <div className="flex w-[42px] flex-[0_0_42px] flex-col items-center gap-0 text-[#69786d]">
                      <span className="font-serif text-[21px] leading-[1.1] font-normal">
                        {task.durationMinutes}
                      </span>
                      <small className="text-[9px] font-bold tracking-[0.08em]">MIN</small>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      className={`task-check ${
                        task.completed ? "!border-[#36563b] !bg-[#36563b] !text-[#e7f8cf]" : ""
                      }`}
                      type="button"
                      onClick={() => onTogglePlanTask(task.id, !task.completed)}
                      aria-label={task.completed ? "标记未完成" : "标记完成"}
                    >
                      {task.completed ? <Icon name="check" size={14} /> : <span />}
                    </motion.button>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-[7px]">
                        <h4
                          className={`m-0 truncate text-[14px] font-[650] ${
                            task.completed
                              ? "text-[#849087] line-through decoration-[#bbc4b9]"
                              : ""
                          }`}
                        >
                          {task.title}
                        </h4>
                        <span className={`task-type type-${task.tag}`}>{task.tag}</span>
                      </div>
                      <p className="mt-1 mb-0 text-[11.5px] text-muted">
                        {task.durationMinutes} 分钟 ·{" "}
                        {task.locked ? "已锁定，不参与 AI 自动调整" : "可随学习反馈动态重排"}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        className={`grid h-8 w-8 flex-[0_0_32px] place-items-center rounded-[9px] border transition-all duration-150 ${
                          task.locked
                            ? "border-[#e6dcc6] bg-[#fbf5e6] text-[#a87f3d]"
                            : "border-transparent bg-transparent text-[#9ba59d] hover:border-[var(--line)] hover:bg-white hover:text-ink-soft"
                        }`}
                        type="button"
                        onClick={() => onToggleLockTask(task.id, !task.locked)}
                        aria-label={task.locked ? "解锁任务" : "锁定任务"}
                        title={task.locked ? "点击解锁" : "锁定后 AI 不会修改"}
                      >
                        <Icon name={task.locked ? "lock" : "unlock"} size={16} />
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
                  className="flex min-h-[220px] flex-col items-center justify-center text-center"
                >
                  <span className="grid h-12 w-12 place-items-center rounded-[14px] bg-[#f1f4ed] text-[#8c978d]">
                    <Icon name="calendar" size={24} />
                  </span>
                  <h4 className="mt-[13px] mb-[5px] text-[15px] font-[680]">
                    这一天暂时没有安排任务
                  </h4>
                  <p className="m-0 text-[12.5px] text-muted">
                    留白用于复盘，或点击右上角「+」添加自定义任务。
                  </p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="mt-[10px] flex items-center justify-between gap-[10px] border-t border-dashed border-[#dde2d9] pt-[13px] text-[12px] text-muted">
            <span className="flex items-center gap-[6px] [&_svg]:text-[#a87f3d]">
              <Icon name="lock" size={14} /> 锁定任务不会被 AI 自动修改
            </span>
            <button
              type="button"
              className="flex items-center gap-[6px] border-0 bg-transparent p-0 text-[12px] font-[650] text-[#46663d]"
              onClick={() => {
                window.open("/api/export", "_blank");
                notify("已触发学习计划与数据导出");
              }}
            >
              <Icon name="download" size={14} /> 导出计划数据
            </button>
          </div>
        </section>

        <div className="flex flex-col gap-[14px]">
          <section
            className={`card border-[#d9e2ce] p-5 ${
              db.planAdjustment.status !== "pending"
                ? "bg-[#f8faf5]"
                : "bg-[linear-gradient(148deg,#f7faef,#eff4e6)]"
            }`}
          >
            <div className="flex items-center gap-[10px]">
              <span className="ai-badge">
                <Icon name="sparkles" size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <small className="text-[11px] font-semibold text-[#6e7d67]">
                  计划调整建议 · {db.planAdjustment.ruleVersion}
                </small>
                <h3 className="mt-[2px] mb-0 text-[16px] font-bold">
                  {db.planAdjustment.status === "accepted"
                    ? "调整已应用"
                    : db.planAdjustment.status === "declined"
                      ? "调整已暂缓"
                      : db.planAdjustment.title}
                </h3>
              </div>
              <span className="rounded-[8px] bg-white/[0.72] px-[9px] py-[5px] text-[11px] font-[650] text-[#5b6d54]">
                {db.planAdjustment.changes.length} 项
              </span>
            </div>

            {db.planAdjustment.status === "pending" ? (
              <>
                {db.planAdjustment.changes.map((chg) => (
                  <div
                    className="mt-[11px] flex items-start gap-[9px] rounded-[12px] border border-[#dce5d2] bg-white/[0.68] p-[11px]"
                    key={chg.title}
                  >
                    <span
                      className={`flex-none rounded-[5px] px-[7px] py-[3px] text-[10.5px] font-bold ${
                        chg.kind === "added"
                          ? "bg-[#e1f1d6] text-[#466a38]"
                          : "bg-[#f4e9d6] text-[#8d6533]"
                      }`}
                    >
                      {chg.kind === "added" ? "新增" : "顺延"}
                    </span>
                    <div className="flex flex-col gap-[2px]">
                      <strong className="text-[13px] font-[650]">{chg.title}</strong>
                      <small className="text-[11.5px] text-muted">{chg.detail}</small>
                    </div>
                  </div>
                ))}
                <p className="mt-3 mb-0 flex items-start gap-[6px] text-[12px] leading-[1.55] text-[#62725d] [&_svg]:mt-[2px] [&_svg]:flex-none [&_svg]:text-[#7a9858]">
                  <Icon name="lightbulb" size={14} /> 依据：{db.planAdjustment.reason}
                </p>
                <div className="mt-[14px] flex gap-2">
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
              <div className="mt-4 flex flex-col items-start gap-[10px]">
                <span className="grid h-10 w-10 place-items-center rounded-[12px] bg-[#e5f0dc] text-[#537542]">
                  <Icon
                    name={db.planAdjustment.status === "accepted" ? "check" : "clock"}
                    size={20}
                  />
                </span>
                <p className="m-0 text-[12.5px] leading-[1.65] text-muted">
                  {db.planAdjustment.status === "accepted"
                    ? "补救任务已写入周六计划，所有变更已记录审计日志并支持一键撤回。"
                    : "原计划保持不变，系统在一个学习周期内不会重复推送该建议。"}
                </p>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onAdjustPlan("undo")}
                >
                  {db.planAdjustment.status === "accepted" ? "撤回调整" : "重新考虑"}{" "}
                  <Icon name="arrowRight" size={14} />
                </button>
              </div>
            )}
          </section>

          <section className="card p-5">
            <div className="card-heading items-center">
              <div>
                <span className="section-kicker">WHY THIS PLAN</span>
                <h3>为什么这样安排？</h3>
              </div>
              <span className="grid h-7 w-7 place-items-center rounded-[8px] border border-[#dce2d8] font-serif text-[16px] text-[#7c8d77] italic">
                ?
              </span>
            </div>
            <ul className="my-4 flex list-none flex-col gap-[14px] p-0">
              <li className="flex gap-[11px]">
                <span className="font-serif text-[14px] leading-[1.4] text-[#8ea37a]">01</span>
                <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
                  <strong className="mb-[2px] block text-[13px] text-ink-soft">先补先修缺口</strong>
                  注解与反射是理解 Spring IoC 容器的前置知识。
                </p>
              </li>
              <li className="flex gap-[11px]">
                <span className="font-serif text-[14px] leading-[1.4] text-[#8ea37a]">02</span>
                <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
                  <strong className="mb-[2px] block text-[13px] text-ink-soft">小步实践</strong>
                  每个概念后紧跟一次代码对比任务，避免只看不练。
                </p>
              </li>
              <li className="flex gap-[11px]">
                <span className="font-serif text-[14px] leading-[1.4] text-[#8ea37a]">03</span>
                <p className="m-0 text-[12.5px] leading-[1.6] text-muted">
                  <strong className="mb-[2px] block text-[13px] text-ink-soft">间隔复习</strong>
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
