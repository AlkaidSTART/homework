"use client";

import { type FormEvent, useState } from "react";
import { motion } from "motion/react";
import type { LearnerProfile, LearningGoal, ViewId, WorkspaceDatabase } from "@/lib/types";
import {
  PageHeader,
  staggerContainer,
  staggerItem,
} from "../motion-primitives";
import { Icon } from "../ui-icon";

const CARD_CLASS =
  "rounded-[18px] border border-line bg-paper p-5 shadow-xs";

const EXPLANATION_STYLE_LABELS: Record<
  LearnerProfile["explanationStyle"],
  { title: string; desc: string }
> = {
  analogy: { title: "生活类比优先", desc: "先用日常场景建立直觉，再过渡到抽象概念" },
  "code-first": { title: "最小代码优先", desc: "先给可运行的最小示例，再反推设计原理" },
  concise: { title: "极简结论优先", desc: "直接给出判断规则与核心要点，减少铺垫" },
};

export function UserCenterView({
  db,
  overallMastery,
  notify,
  onNavigate,
  onSaveSettings,
  onResetDemo,
}: {
  db: WorkspaceDatabase;
  overallMastery: number;
  notify: (message: string) => void;
  onNavigate: (view: ViewId) => void;
  onSaveSettings: (payload: {
    profile: Partial<LearnerProfile>;
    goal: Partial<LearningGoal>;
  }) => Promise<void>;
  onResetDemo: () => Promise<void>;
}) {
  const [name, setName] = useState(db.profile.name);
  const [levelLabel, setLevelLabel] = useState(db.profile.levelLabel);
  const [goalTitle, setGoalTitle] = useState(db.goal.title);
  const [goalDescription, setGoalDescription] = useState(db.goal.description);
  const [weeklyHours, setWeeklyHours] = useState(db.profile.weeklyHoursTarget);
  const [style, setStyle] = useState<LearnerProfile["explanationStyle"]>(
    db.profile.explanationStyle,
  );
  const [remindersEnabled, setRemindersEnabled] = useState(db.profile.remindersEnabled);
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resetting, setResetting] = useState(false);

  const completedToday = db.todayTasks.filter((t) => t.completed).length;
  const totalToday = db.todayTasks.length;

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    const trimmedName = name.trim() || db.profile.name;
    await onSaveSettings({
      profile: {
        name: trimmedName,
        avatarChar: trimmedName.slice(0, 1),
        levelLabel: levelLabel.trim() || db.profile.levelLabel,
        weeklyHoursTarget: Math.min(30, Math.max(2, Number(weeklyHours) || 6)),
        explanationStyle: style,
        remindersEnabled,
      },
      goal: {
        title: goalTitle.trim() || db.goal.title,
        description: goalDescription.trim() || db.goal.description,
      },
    });
    setSaving(false);
    notify("用户中心设置已保存");
  };

  const handleReset = async () => {
    setResetting(true);
    await onResetDemo();
    setResetting(false);
    setConfirmReset(false);
    notify("学习工作台演示数据已重置");
  };

  return (
    <motion.div
      className="page-content"
      variants={staggerContainer}
      initial="hidden"
      animate="show"
    >
      <PageHeader
        eyebrow="个人账户 · 学习画像"
        title="用户中心"
        description="管理你的个人学习档案、阶段目标、AI 讲解偏好与本地工作台数据。"
        actions={
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.97 }}
            className="button secondary compact"
            type="button"
            onClick={() => onNavigate("report")}
          >
            <Icon name="chart" size={15} /> 查看学习报告
          </motion.button>
        }
      />

      {/* Profile Hero Summary — Pure White Card with 5-Color Decorative Ribbon */}
      <motion.section
        className="hero-obsidian relative flex flex-col justify-between gap-5 overflow-hidden rounded-[var(--radius-xl)] px-6 py-6 sm:px-7 md:flex-row md:items-center"
        variants={staggerItem}
      >
        <div className="flex items-center gap-4">
          <span className="grid h-14 w-14 flex-none place-items-center rounded-[16px] border border-[var(--line-tint)] bg-surface-tint font-serif text-[24px] font-bold text-accent">
            {db.profile.avatarChar}
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="m-0 text-[20px] font-bold tracking-[-0.02em] text-ink">
                {db.profile.name}
              </h2>
              <span className="rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-[2px] text-[11.5px] font-semibold text-success">
                {db.profile.levelLabel}
              </span>
            </div>
            <p className="mt-1.5 mb-0 text-[13px] text-muted">
              当前目标：{db.goal.title} · {db.goal.deadlineLabel}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3 sm:gap-4">
          <div className="rounded-[14px] border border-line bg-surface-subtle px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#ffd000]" aria-hidden="true" />
              连续学习
            </span>
            <strong className="mt-0.5 block font-serif text-[22px] leading-tight font-normal text-ink tabular-nums">
              {db.profile.streakDays} 天
            </strong>
          </div>
          <div className="rounded-[14px] border border-line bg-surface-subtle px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#77a88d]" aria-hidden="true" />
              综合掌握度
            </span>
            <strong className="mt-0.5 block font-serif text-[22px] leading-tight font-normal text-success tabular-nums">
              {overallMastery}%
            </strong>
          </div>
          <div className="rounded-[14px] border border-line bg-surface-subtle px-3.5 py-2.5">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] text-muted">
              <i className="h-1.5 w-1.5 rounded-full bg-[#598987]" aria-hidden="true" />
              今日专注
            </span>
            <strong className="mt-0.5 block font-serif text-[22px] leading-tight font-normal text-ink tabular-nums">
              {db.profile.todayFocusMinutes}m
            </strong>
          </div>
        </div>
      </motion.section>

      {/* Main Content Grid */}
      <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Editable Profile & Preferences Form */}
        <motion.section className={CARD_CLASS} variants={staggerItem}>
          <div className="mb-4 flex items-center justify-between border-b border-line pb-3.5">
            <div>
              <h3 className="m-0 text-[16px] font-bold text-ink">学习档案与偏好设置</h3>
              <p className="mt-1 mb-0 text-[12.5px] text-muted">
                修改会实时同步至学习计划、伴学助手回答风格与侧边栏目标卡片。
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="user-name" className="text-[12.5px] font-semibold text-ink-soft">
                  用户昵称
                </label>
                <input
                  id="user-name"
                  className="field-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="输入你的昵称"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="user-level" className="text-[12.5px] font-semibold text-ink-soft">
                  当前学习标签
                </label>
                <input
                  id="user-level"
                  className="field-input"
                  value={levelLabel}
                  onChange={(e) => setLevelLabel(e.target.value)}
                  placeholder="例如：Java 进阶"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-goal-title" className="text-[12.5px] font-semibold text-ink-soft">
                当前阶段目标
              </label>
              <input
                id="user-goal-title"
                className="field-input"
                value={goalTitle}
                onChange={(e) => setGoalTitle(e.target.value)}
                placeholder="输入你的核心学习目标"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="user-goal-desc" className="text-[12.5px] font-semibold text-ink-soft">
                目标背景说明
              </label>
              <textarea
                id="user-goal-desc"
                rows={2}
                className="field-input resize-none"
                value={goalDescription}
                onChange={(e) => setGoalDescription(e.target.value)}
                placeholder="补充考试时间、项目场景或期望达成标准"
              />
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-weekly-hours"
                  className="text-[12.5px] font-semibold text-ink-soft"
                >
                  每周可用时长（小时）
                </label>
                <input
                  id="user-weekly-hours"
                  type="number"
                  min={2}
                  max={30}
                  className="field-input"
                  value={weeklyHours}
                  onChange={(e) => setWeeklyHours(Number(e.target.value))}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="user-explain-style"
                  className="text-[12.5px] font-semibold text-ink-soft"
                >
                  AI 默认讲解风格
                </label>
                <select
                  id="user-explain-style"
                  className="field-input"
                  value={style}
                  onChange={(e) =>
                    setStyle(e.target.value as LearnerProfile["explanationStyle"])
                  }
                >
                  <option value="analogy">生活类比优先</option>
                  <option value="code-first">最小代码优先</option>
                  <option value="concise">极简结论优先</option>
                </select>
              </div>
            </div>

            <div className="rounded-[12px] border border-line bg-surface-subtle px-3.5 py-2.5 text-[12.5px] text-muted">
              <strong className="font-semibold text-ink-soft">
                {EXPLANATION_STYLE_LABELS[style].title}：
              </strong>
              {EXPLANATION_STYLE_LABELS[style].desc}
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-[12px] border border-line bg-surface-subtle px-3.5 py-3">
              <div>
                <strong className="block text-[13px] font-semibold text-ink">
                  每日学习与复习提醒
                </strong>
                <span className="text-[12px] text-muted">
                  当出现薄弱知识点补救建议或未完成测评时在通知中心提醒。
                </span>
              </div>
              <input
                type="checkbox"
                checked={remindersEnabled}
                onChange={(e) => setRemindersEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald"
              />
            </label>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                className="button secondary compact"
                onClick={() => onNavigate("today")}
              >
                返回今日学习
              </button>
              <button type="submit" className="button primary compact" disabled={saving}>
                <Icon name="check" size={14} />
                {saving ? "保存中…" : "保存个人设置"}
              </button>
            </div>
          </form>
        </motion.section>

        {/* Right Column: Overview & Data Privacy */}
        <div className="flex flex-col gap-5">
          <motion.section className={CARD_CLASS} variants={staggerItem}>
            <h3 className="m-0 mb-3.5 text-[15.5px] font-bold text-ink">学习资产概览</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-[12px] border border-line bg-surface-subtle p-3">
                <span className="text-[12px] text-muted">今日任务进度</span>
                <strong className="mt-1 block text-[18px] font-bold text-ink tabular-nums">
                  {completedToday} / {totalToday}
                </strong>
              </div>
              <div className="rounded-[12px] border border-line bg-surface-subtle p-3">
                <span className="text-[12px] text-muted">本周目标进度</span>
                <strong className="mt-1 block text-[18px] font-bold text-emerald tabular-nums">
                  {db.goal.weeklyProgress}%
                </strong>
              </div>
              <div className="rounded-[12px] border border-line bg-surface-subtle p-3">
                <span className="text-[12px] text-muted">已索引资料</span>
                <strong className="mt-1 block text-[18px] font-bold text-ink tabular-nums">
                  {db.materials.length} 份
                </strong>
              </div>
              <div className="rounded-[12px] border border-line bg-surface-subtle p-3">
                <span className="text-[12px] text-muted">历史测评次数</span>
                <strong className="mt-1 block text-[18px] font-bold text-ink tabular-nums">
                  {db.assessmentHistory.length} 次
                </strong>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="button secondary compact"
                onClick={() => onNavigate("plan")}
              >
                <Icon name="map" size={14} /> 调整学习计划
              </button>
              <button
                type="button"
                className="button secondary compact"
                onClick={() => onNavigate("library")}
              >
                <Icon name="book" size={14} /> 管理资料库
              </button>
            </div>
          </motion.section>

          <motion.section className={CARD_CLASS} variants={staggerItem}>
            <h3 className="m-0 text-[15.5px] font-bold text-ink">数据与隐私</h3>
            <p className="mt-1.5 mb-4 text-[12.5px] leading-[1.6] text-muted">
              你的学习画像、上传资料索引与测评记录仅保存在当前本地工作台，可随时导出备份或恢复默认演示数据。
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <a
                href="/api/export"
                className="button secondary compact no-underline"
              >
                <Icon name="download" size={14} /> 导出 JSON 数据
              </a>
              {!confirmReset ? (
                <button
                  type="button"
                  className="button ghost compact text-red hover:bg-[var(--red-bg)] hover:text-red"
                  disabled={resetting}
                  onClick={() => setConfirmReset(true)}
                >
                  <Icon name="refresh" size={14} /> 重置演示数据
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    className="button secondary compact"
                    onClick={() => setConfirmReset(false)}
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    className="button danger compact"
                    disabled={resetting}
                    onClick={() => void handleReset()}
                  >
                    {resetting ? "重置中…" : "确认重置"}
                  </button>
                </div>
              )}
            </div>
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
}
