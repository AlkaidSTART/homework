"use client";

import { type FormEvent, useEffect, useState } from "react";
import { motion } from "motion/react";
import type { ViewId, WorkspaceDatabase } from "@/lib/types";
import {
  EASE_EDITORIAL,
  staggerContainer,
  staggerItem,
} from "../motion-primitives";
import { Icon } from "../ui-icon";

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
            {new Date().toLocaleDateString("zh-CN", {
              month: "long",
              day: "numeric",
              weekday: "long",
            })}
          </div>
          <h1 className="m-0 text-[clamp(26px,2.8vw,34px)] leading-[1.2] font-bold tracking-[-0.03em] text-ink">
            {db.profile.name && db.profile.name !== "学习者"
              ? `你好，${db.profile.name}。`
              : "欢迎来到智学伴。"}
          </h1>
          <p className="mt-1.5 mb-0 text-[13.5px] text-muted">
            {db.todayTasks.length > 0 ? (
              <>
                今日路径还有{" "}
                <strong className="font-semibold text-ink">{remainingMinutes} 分钟</strong>{" "}
                待完成，{activeTask ? `建议优先「${activeTask.title}」。` : "继续保持节奏。"}
              </>
            ) : (
              "暂无待办任务，可前往「学习计划」生成路径或直接向右侧智能体提问。"
            )}
          </p>
        </div>

        {/* Pure Typographic KPIs — Hairline Divided */}
        <div className="flex flex-none items-center gap-5 sm:gap-6">
          <div>
            <span className="inline-flex items-center text-[11.5px] text-muted">
              今日专注
            </span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {db.profile.todayFocusMinutes}
              <small className="ml-0.5 font-sans text-[12px] text-muted">m</small>
            </strong>
          </div>
          <span className="h-7 w-px bg-line" aria-hidden="true" />
          <div>
            <span className="inline-flex items-center text-[11.5px] text-muted">
              连续学习
            </span>
            <strong className="block font-serif text-[26px] leading-none font-normal text-ink tabular-nums">
              {db.profile.streakDays}
              <small className="ml-0.5 font-sans text-[12px] text-muted">天</small>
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
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-semibold ${
                  timerRunning
                    ? "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                    : "border-[var(--amber-border)] bg-[var(--amber-bg)] text-amber"
                }`}
              >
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
        </div>

        <div className="border-t border-line">
          {db.todayTasks.length === 0 && (
            <div className="flex flex-col items-start justify-between gap-3 border-b border-line px-3 py-6 sm:flex-row sm:items-center">
              <div>
                <p className="m-0 text-[13.5px] font-medium text-ink">今日暂无学习任务</p>
                <p className="mt-1 mb-0 text-[12.5px] text-muted">
                  你可以上传资料并生成个性化学习计划，再把阶段任务同步到今日路径。
                </p>
              </div>
              <button
                type="button"
                className="button secondary compact"
                onClick={() => onNavigate("plan")}
              >
                去制定学习计划 <Icon name="arrowRight" size={13} />
              </button>
            </div>
          )}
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
            {db.knowledgePoints[0] && (
              <span className="font-normal text-muted">
                · 置信度 {db.knowledgePoints[0].confidence}%
              </span>
            )}
          </div>
          {(() => {
            const weakKp = db.knowledgePoints.find((kp) => kp.tone === "weak");
            if (weakKp) {
              return (
                <>
                  <h3 className="mt-2 mb-1.5 text-[17px] leading-[1.4] font-bold text-ink">
                    当前重点关注：「{weakKp.name}」（{weakKp.score} 分）
                  </h3>
                  <p className="m-0 text-[13.5px] leading-[1.65] text-muted">
                    {weakKp.note || "建议结合右侧伴学智能体进行针对性巩固练习。"}
                  </p>
                </>
              );
            }
            return (
              <>
                <h3 className="mt-2 mb-1.5 text-[17px] leading-[1.4] font-bold text-ink">
                  随时向伴学智能体提问，开启你的学习记录。
                </h3>
                <p className="m-0 text-[13.5px] leading-[1.65] text-muted">
                  完成学习计划或自适应测评后，这里会自动汇总你的薄弱点与学习洞察。
                </p>
              </>
            );
          })()}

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
            {db.profile.streakDays > 0
              ? `已连续学习 ${db.profile.streakDays} 天，继续保持专注节奏。`
              : "开始今日专注计时后，这里将记录你的每日学习节律。"}
          </p>
        </div>
      </motion.section>
    </motion.div>
  );
}

