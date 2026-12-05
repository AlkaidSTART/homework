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
              className="title-spark"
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

      <motion.section className="hero-card" variants={staggerItem}>
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="kicker-icon">
              <Icon name="sparkles" size={14} />
            </span>
            今日学习路径已更新
            <span className="kicker-change">
              {db.planAdjustment.status === "accepted" ? "已应用补救" : "+1 个补救建议"}
            </span>
          </div>
          <h2>
            把依赖注入，
            <br />
            从「看懂」练到「会用」。
          </h2>
          <p>
            昨天有 2 道错题集中在注入方式的选择上。今天用 {totalMinutes} 分钟，完成概念、最小代码与迁移测评闭环。
          </p>
          <div className="hero-actions">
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

        <div className="hero-visual" aria-label={`本周目标完成 ${progress}%`}>
          <motion.div
            className="hero-orbit orbit-one"
            animate={{ rotate: 360 }}
            transition={{ duration: 48, repeat: Infinity, ease: "linear" }}
          />
          <motion.div
            className="hero-orbit orbit-two"
            animate={{ rotate: -360 }}
            transition={{ duration: 36, repeat: Infinity, ease: "linear" }}
          />

          <motion.div
            className="floating-note note-top"
            animate={{ y: [0, -5, 0] }}
            transition={{ duration: 5.2, repeat: Infinity, ease: "easeInOut" }}
          >
            <span className="floating-icon">
              <Icon name="flame" size={14} />
            </span>
            <span>
              <strong>{db.profile.streakDays} 天</strong>
              <small>连续学习</small>
            </span>
          </motion.div>

          <div className="progress-orb-svg-wrap">
            <svg className="progress-orb-svg" viewBox="0 0 172 172">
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
            <div className="progress-orb-center">
              <span className="orb-caption">本周目标</span>
              <strong>
                {progress}
                <small>%</small>
              </strong>
              <span className="orb-meta">
                {db.goal.remainingTasks > 0
                  ? `今日余 ${db.goal.remainingTasks} 项`
                  : "今日已清空"}
              </span>
            </div>
          </div>

          <motion.div
            className="floating-note note-bottom"
            animate={{ y: [0, 5, 0] }}
            transition={{ duration: 5.8, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
          >
            <span className="mini-check">
              <Icon name="check" size={13} />
            </span>
            <span>
              <strong>依赖注入</strong>
              <small>掌握度持续上升</small>
            </span>
          </motion.div>
        </div>
      </motion.section>

      <motion.div className="quick-stats" variants={staggerItem}>
        <motion.article className="stat-card" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="stat-icon green">
            <Icon name="clock" size={18} />
          </div>
          <div>
            <span>今日专注</span>
            <strong>
              {db.profile.todayFocusMinutes} <small>分钟</small>
            </strong>
          </div>
          <span className="stat-trend positive">+8%</span>
        </motion.article>

        <motion.article className="stat-card" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="stat-icon yellow">
            <Icon name="flame" size={18} />
          </div>
          <div>
            <span>连续学习</span>
            <strong>
              {db.profile.streakDays} <small>天</small>
            </strong>
          </div>
          <div className="mini-week" aria-label="本周学习 5 天">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => (
              <i key={day} className={day <= 5 ? "done" : ""} />
            ))}
          </div>
        </motion.article>

        <motion.article className="stat-card" whileHover={{ y: -2 }} transition={SPRING_SNAPPY}>
          <div className="stat-icon lavender">
            <Icon name="target" size={18} />
          </div>
          <div>
            <span>今日任务</span>
            <strong>
              {completedCount} <small>/ {db.todayTasks.length}</small>
            </strong>
          </div>
          <div className="tiny-progress">
            <motion.i
              className="tiny-progress-fill"
              initial={{ width: 0 }}
              animate={{
                width: `${(completedCount / Math.max(1, db.todayTasks.length)) * 100}%`,
              }}
              transition={SPRING_GENTLE}
            />
          </div>
        </motion.article>
      </motion.div>

      <motion.div className="home-grid" variants={staggerItem}>
        <section className="card learning-path-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">TODAY&apos;S PATH</span>
              <h3>今日学习路径</h3>
            </div>
            <span className="duration-badge">
              <Icon name="clock" size={14} /> {totalMinutes} 分钟
            </span>
          </div>

          <div className="path-list">
            {db.todayTasks.map((task, index) => {
              const done = task.completed;
              const active = index === activeTaskIndex;
              return (
                <motion.article
                  key={task.id}
                  layout
                  className={`path-item ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}
                >
                  <motion.button
                    whileTap={{ scale: 0.88 }}
                    className="task-check"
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
                  <div className="path-copy">
                    <div className="path-title-row">
                      <h4>{task.title}</h4>
                      <span className={`task-type type-${task.type}`}>{task.type}</span>
                    </div>
                    <p>{task.description}</p>
                  </div>
                  <div className="path-meta">
                    <span>{task.durationMinutes} 分钟</span>
                    {active && (
                      <motion.button
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.94 }}
                        type="button"
                        className="round-link"
                        onClick={() =>
                          onNavigate(task.type === "测评" ? "assessment" : "tutor")
                        }
                        aria-label="开始当前任务"
                      >
                        <Icon name="arrowRight" size={16} />
                      </motion.button>
                    )}
                    {done && <span className="done-label">已完成</span>}
                  </div>
                </motion.article>
              );
            })}
          </div>

          <div className="path-footer">
            <span>
              <Icon name="lightbulb" size={15} /> 完成全部任务后，AI 会依据证据更新明日计划
            </span>
            <button type="button" onClick={() => onNavigate("assessment")}>
              去测评 <Icon name="arrowRight" size={14} />
            </button>
          </div>
        </section>

        <div className="home-side-stack">
          <section className="card insight-card">
            <div className="insight-top">
              <span className="ai-badge">
                <Icon name="sparkles" size={15} />
              </span>
              <span>AI 学情洞察</span>
              <span className="confidence">
                置信度 {db.knowledgePoints[1]?.confidence ?? 82}%
              </span>
            </div>
            <h3>你的薄弱点不在语法，而在「何时选哪种注入」。</h3>
            <p>
              两次错题都发生在可选依赖和必需依赖的判断上。建议先建立二分判断规则，再进入代码实战。
            </p>
            <div className="evidence-row">
              <span>
                <i /> 2 道错题
              </span>
              <span>
                <i /> 回答犹豫 18s
              </span>
            </div>
            <button
              type="button"
              className="text-button"
              onClick={() =>
                onAskAgent("帮我理解什么时候该用构造器注入，什么时候该用 setter 注入")
              }
            >
              和 AI 聊聊这个盲点 <Icon name="arrowUpRight" size={15} />
            </button>
          </section>

          <section className="card rhythm-card">
            <div className="card-heading compact-heading">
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
            <div className="rhythm-bars">
              {db.weeklyRhythm.map((height, index) => (
                <div className="rhythm-day" key={index}>
                  <div className="bar-track">
                    <motion.i
                      className={`bar-fill ${index === 4 ? "today" : index < 4 ? "done" : ""}`}
                      initial={{ height: 0 }}
                      animate={{ height: `${height}%` }}
                      transition={{
                        duration: 0.65,
                        delay: 0.1 + index * 0.05,
                        ease: EASE_EDITORIAL,
                      }}
                    />
                  </div>
                  <span>{["一", "二", "三", "四", "五", "六", "日"][index]}</span>
                </div>
              ))}
            </div>
            <div className="rhythm-note">
              <span className="pulse-dot" /> 本周专注节律稳定，适合安排一次迁移练习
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

      <motion.section className="plan-overview" variants={staggerItem}>
        <div className="plan-overview-copy">
          <span className="section-kicker">WEEK 49 · TARGET</span>
          <h2>本周再用 {totalHours} 小时，完成依赖注入模块。</h2>
          <p>
            已根据每周 {db.profile.weeklyHoursTarget} 小时预算自动分配，重复概念讲解已替换为迁移练习。
          </p>
        </div>
        <div className="overview-metrics">
          <div>
            <span>计划完成</span>
            <strong>
              {totalDone}
              <small> / {db.planTasks.length}</small>
            </strong>
          </div>
          <div>
            <span>预计时长</span>
            <strong>
              {totalHours}
              <small> 小时</small>
            </strong>
          </div>
          <div>
            <span>任务锁定</span>
            <strong>
              {lockedCount}
              <small> 项</small>
            </strong>
          </div>
        </div>
      </motion.section>

      <motion.section className="week-strip card" aria-label="本周日期" variants={staggerItem}>
        {PLAN_DAYS.map((day) => {
          const isSelected = selectedDay === day.day;
          const hasTasks = db.planTasks.some((task) => task.day === day.day);
          return (
            <button
              key={day.day}
              className={`${isSelected ? "selected" : ""} ${day.today ? "today" : ""}`}
              type="button"
              onClick={() => setSelectedDay(day.day)}
            >
              {isSelected && (
                <motion.span
                  layoutId="week-day-pill"
                  className="week-day-pill"
                  transition={SPRING_SNAPPY}
                />
              )}
              <span className="week-day-inner">
                <span>周{day.label}</span>
                <strong>{day.date}</strong>
                <i className={hasTasks ? "has-task" : ""} />
              </span>
            </button>
          );
        })}
      </motion.section>

      <motion.div className="plan-layout" variants={staggerItem}>
        <section className="card plan-list-card">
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

          <div className="plan-tasks">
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
                    className={`plan-task ${task.completed ? "done" : ""} ${task.locked ? "locked" : ""}`}
                  >
                    <div className="plan-task-time">
                      <span>{task.durationMinutes}</span>
                      <small>MIN</small>
                    </div>
                    <motion.button
                      whileTap={{ scale: 0.88 }}
                      className="task-check"
                      type="button"
                      onClick={() => onTogglePlanTask(task.id, !task.completed)}
                      aria-label={task.completed ? "标记未完成" : "标记完成"}
                    >
                      {task.completed ? <Icon name="check" size={14} /> : <span />}
                    </motion.button>
                    <div className="plan-task-copy">
                      <div>
                        <h4>{task.title}</h4>
                        <span className={`task-type type-${task.tag}`}>{task.tag}</span>
                      </div>
                      <p>
                        {task.durationMinutes} 分钟 ·{" "}
                        {task.locked ? "已锁定，不参与 AI 自动调整" : "可随学习反馈动态重排"}
                      </p>
                    </div>
                    <div className="plan-task-actions">
                      <button
                        className={`lock-button ${task.locked ? "is-locked" : ""}`}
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
                  className="empty-state small-empty"
                >
                  <span>
                    <Icon name="calendar" size={24} />
                  </span>
                  <h4>这一天暂时没有安排任务</h4>
                  <p>留白用于复盘，或点击右上角「+」添加自定义任务。</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div className="plan-legend">
            <span>
              <Icon name="lock" size={14} /> 锁定任务不会被 AI 自动修改
            </span>
            <button
              type="button"
              onClick={() => {
                window.open("/api/export", "_blank");
                notify("已触发学习计划与数据导出");
              }}
            >
              <Icon name="download" size={14} /> 导出计划数据
            </button>
          </div>
        </section>

        <div className="side-stack">
          <section
            className={`card adjustment-card ${db.planAdjustment.status !== "pending" ? "resolved" : ""}`}
          >
            <div className="adjustment-head">
              <span className="ai-badge">
                <Icon name="sparkles" size={15} />
              </span>
              <div>
                <small>计划调整建议 · {db.planAdjustment.ruleVersion}</small>
                <h3>
                  {db.planAdjustment.status === "accepted"
                    ? "调整已应用"
                    : db.planAdjustment.status === "declined"
                      ? "调整已暂缓"
                      : db.planAdjustment.title}
                </h3>
              </div>
              <span className="change-count">{db.planAdjustment.changes.length} 项</span>
            </div>

            {db.planAdjustment.status === "pending" ? (
              <>
                {db.planAdjustment.changes.map((chg) => (
                  <div className={`change-row ${chg.kind}`} key={chg.title}>
                    <span>{chg.kind === "added" ? "新增" : "顺延"}</span>
                    <div>
                      <strong>{chg.title}</strong>
                      <small>{chg.detail}</small>
                    </div>
                  </div>
                ))}
                <p className="adjust-reason">
                  <Icon name="lightbulb" size={14} /> 依据：{db.planAdjustment.reason}
                </p>
                <div className="adjust-actions">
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
              <div className="resolved-state">
                <span className="resolved-icon">
                  <Icon
                    name={db.planAdjustment.status === "accepted" ? "check" : "clock"}
                    size={20}
                  />
                </span>
                <p>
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

          <section className="card plan-why-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">WHY THIS PLAN</span>
                <h3>为什么这样安排？</h3>
              </div>
              <span className="question-mark">?</span>
            </div>
            <ul className="reason-list">
              <li>
                <span>01</span>
                <p>
                  <strong>先补先修缺口</strong>注解与反射是理解 Spring IoC 容器的前置知识。
                </p>
              </li>
              <li>
                <span>02</span>
                <p>
                  <strong>小步实践</strong>每个概念后紧跟一次代码对比任务，避免只看不练。
                </p>
              </li>
              <li>
                <span>03</span>
                <p>
                  <strong>间隔复习</strong>周日复盘会再次提取本周错题与核心判断规则。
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
