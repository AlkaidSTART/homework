"use client";

import Link from "next/link";
import { type FormEvent, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { NAV_COMMANDS } from "@/lib/routes";
import type {
  LearnerProfile,
  LearningGoal,
  NotificationItem,
  PlanTask,
  StudyMaterial,
  ViewId,
  WorkspaceDatabase,
} from "@/lib/types";
import { SPRING_SNAPPY } from "./motion-primitives";
import { Icon } from "./ui-icon";

const MODAL_BACKDROP_CLASS =
  "fixed inset-0 z-[60] grid place-items-center bg-[rgba(15,26,19,0.42)] p-6 backdrop-blur-[8px]";

const MODAL_PANEL_CLASS =
  "w-full max-w-[520px] overflow-hidden rounded-[22px] border border-white/40 bg-paper shadow-[0_32px_72px_-16px_rgba(15,26,19,0.36)]";

const FIELD_INPUT_CLASS =
  "rounded-[10px] border border-[#d7ded3] bg-white px-3 py-[10px] text-[13.5px] text-ink";

const COMMAND_ITEM_CLASS =
  "flex w-full items-center gap-[10px] rounded-[11px] border-0 bg-transparent px-3 py-[10px] text-left text-[13.5px] text-ink-soft transition-colors duration-[120ms] hover:bg-[#eef4e8] hover:text-forest";

export function CommandPalette({
  open,
  onClose,
  db,
  onNavigate,
  onAskAgent,
}: {
  open: boolean;
  onClose: () => void;
  db: WorkspaceDatabase | null;
  onNavigate: (view: ViewId) => void;
  onAskAgent: (prompt: string) => void;
}) {
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();

  const matchedNav = useMemo(
    () => NAV_COMMANDS.filter((item) => !q || item.label.toLowerCase().includes(q)),
    [q],
  );

  const matchedMaterials: StudyMaterial[] = useMemo(
    () =>
      (db?.materials ?? []).filter(
        (m) =>
          !q ||
          m.name.toLowerCase().includes(q) ||
          m.concepts.some((c) => c.toLowerCase().includes(q)),
      ),
    [db, q],
  );

  const matchedKnowledge = useMemo(
    () =>
      (db?.knowledgePoints ?? []).filter(
        (kp) => !q || kp.name.toLowerCase().includes(q) || kp.status.includes(q),
      ),
    [db, q],
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={MODAL_BACKDROP_CLASS}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={`${MODAL_PANEL_CLASS} max-w-[580px]`}
            initial={{ opacity: 0, scale: 0.95, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-[10px] border-b border-[var(--line)] px-[18px] py-[15px] text-muted">
              <Icon name="search" size={18} />
              <input
                autoFocus
                className="flex-1 border-0 bg-transparent text-[15px] text-ink outline-none"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索页面、知识点、资料，或直接向 AI 提问…"
                aria-label="全局搜索"
              />
              <button
                type="button"
                className="tiny-icon-button"
                onClick={onClose}
                aria-label="关闭搜索"
              >
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="max-h-[360px] overflow-y-auto p-[10px]">
              {q && (
                <>
                  <div className="px-[10px] py-[6px] text-[10.5px] font-bold tracking-[0.12em] text-muted-light uppercase">
                    问伴学助手
                  </div>
                  <button
                    type="button"
                    className={COMMAND_ITEM_CLASS}
                    onClick={() => {
                      onAskAgent(query);
                      setQuery("");
                      onClose();
                    }}
                  >
                    <Icon name="sparkles" size={16} />
                    <span>向 AI 提问：「{query}」</span>
                    <small className="ml-auto text-[11.5px] text-muted-light">回车发送</small>
                  </button>
                </>
              )}

              {matchedNav.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[10.5px] font-bold tracking-[0.12em] text-muted-light uppercase">
                    工作台视图
                  </div>
                  {matchedNav.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className={COMMAND_ITEM_CLASS}
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                    >
                      <Icon name={item.icon} size={16} />
                      <span>{item.label}</span>
                      <small className="ml-auto text-[11.5px] text-muted-light">{item.hint}</small>
                    </button>
                  ))}
                  {(!q ||
                    "大模型配置".includes(q) ||
                    "model".includes(q) ||
                    "llm".includes(q) ||
                    "ai sdk".includes(q)) && (
                    <Link
                      href="/models"
                      className={COMMAND_ITEM_CLASS}
                      onClick={onClose}
                    >
                      <Icon name="cpu" size={16} />
                      <span>大模型配置（Vercel AI SDK）</span>
                      <small className="ml-auto text-[11.5px] text-muted-light">/models</small>
                    </Link>
                  )}
                </>
              )}

              {matchedKnowledge.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[10.5px] font-bold tracking-[0.12em] text-muted-light uppercase">
                    知识点掌握
                  </div>
                  {matchedKnowledge.map((kp) => (
                    <button
                      key={kp.id}
                      type="button"
                      className={COMMAND_ITEM_CLASS}
                      onClick={() => {
                        onNavigate("diagnosis");
                        onClose();
                      }}
                    >
                      <Icon name="target" size={16} />
                      <span>{kp.name}</span>
                      <small className="ml-auto text-[11.5px] text-muted-light">
                        {kp.status} · {kp.score > 0 ? `${kp.score}%` : "待评估"}
                      </small>
                    </button>
                  ))}
                </>
              )}

              {matchedMaterials.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[10.5px] font-bold tracking-[0.12em] text-muted-light uppercase">
                    个人资料库
                  </div>
                  {matchedMaterials.map((mat) => (
                    <button
                      key={mat.id}
                      type="button"
                      className={COMMAND_ITEM_CLASS}
                      onClick={() => {
                        onNavigate("library");
                        onClose();
                      }}
                    >
                      <Icon name="file" size={16} />
                      <span>{mat.name}</span>
                      <small className="ml-auto text-[11.5px] text-muted-light">{mat.format}</small>
                    </button>
                  ))}
                </>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function NotificationPopover({
  open,
  notifications,
  onMarkRead,
  onMarkAllRead,
  onNavigate,
  onClose,
}: {
  open: boolean;
  notifications: NotificationItem[];
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onNavigate: (view: ViewId) => void;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="absolute top-11 right-[104px] z-[45] w-[340px] overflow-hidden rounded-[18px] border border-[var(--line-strong)] bg-paper shadow-[0_24px_52px_-12px_rgba(15,26,19,0.2)]"
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-[14px]">
            <strong className="text-[14px]">学习动态与提醒</strong>
            <button type="button" className="text-button" onClick={onMarkAllRead}>
              全部已读
            </button>
          </div>
          <div className="max-h-[320px] overflow-y-auto p-2">
            {notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`flex w-full flex-col gap-1 rounded-[12px] border-0 px-3 py-[11px] text-left transition-colors duration-[140ms] hover:bg-[#f3f6ef] ${
                  !item.read ? "bg-[#f5faee]" : "bg-transparent"
                }`}
                onClick={() => {
                  onMarkRead(item.id);
                  onNavigate(item.targetView);
                  onClose();
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-[13px] text-ink">{item.title}</strong>
                  <span className="text-[11px] text-muted-light">{item.timeLabel}</span>
                </div>
                <p className="m-0 text-[12px] leading-[1.5] text-muted">{item.body}</p>
              </button>
            ))}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function AddTaskModal({
  open,
  defaultDay,
  onClose,
  onSubmit,
}: {
  open: boolean;
  defaultDay: number;
  onClose: () => void;
  onSubmit: (payload: {
    day: number;
    title: string;
    tag: PlanTask["tag"];
    durationMinutes: number;
  }) => Promise<void>;
}) {
  const [title, setTitle] = useState("");
  const [day, setDay] = useState(defaultDay);
  const [tag, setTag] = useState<PlanTask["tag"]>("练习");
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    await onSubmit({ day, title: title.trim(), tag, durationMinutes });
    setSaving(false);
    setTitle("");
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={MODAL_BACKDROP_CLASS}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={MODAL_PANEL_CLASS}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-[22px] py-[18px]">
              <h3 className="m-0 text-[17px] font-bold">新建学习任务</h3>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={onClose}
                aria-label="关闭"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="flex flex-col gap-[15px] px-[22px] py-5">
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="task-title-input" className="text-[12px] font-[650] text-ink-soft">
                    任务目标（具体可执行）
                  </label>
                  <input
                    id="task-title-input"
                    className={FIELD_INPUT_CLASS}
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：编写 Controller 与 Service 构造器注入示例"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-[6px]">
                    <label htmlFor="task-day-select" className="text-[12px] font-[650] text-ink-soft">
                      安排日期
                    </label>
                    <select
                      id="task-day-select"
                      className={FIELD_INPUT_CLASS}
                      value={day}
                      onChange={(e) => setDay(Number(e.target.value))}
                    >
                      <option value={1}>周一 · 11/30</option>
                      <option value={2}>周二 · 12/1</option>
                      <option value={3}>周三 · 12/2</option>
                      <option value={4}>周四 · 12/3</option>
                      <option value={5}>周五 · 12/4（今天）</option>
                      <option value={6}>周六 · 12/5</option>
                      <option value={7}>周日 · 12/6</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-[6px]">
                    <label htmlFor="task-tag-select" className="text-[12px] font-[650] text-ink-soft">
                      任务类型
                    </label>
                    <select
                      id="task-tag-select"
                      className={FIELD_INPUT_CLASS}
                      value={tag}
                      onChange={(e) => setTag(e.target.value as PlanTask["tag"])}
                    >
                      <option value="核心">核心</option>
                      <option value="练习">练习</option>
                      <option value="概念">概念</option>
                      <option value="资料">资料</option>
                      <option value="复习">复习</option>
                      <option value="预习">预习</option>
                      <option value="复盘">复盘</option>
                    </select>
                  </div>
                </div>
                <div className="flex flex-col gap-[6px]">
                  <label
                    htmlFor="task-duration-input"
                    className="text-[12px] font-[650] text-ink-soft"
                  >
                    预计时长（10–120 分钟）
                  </label>
                  <input
                    id="task-duration-input"
                    className={FIELD_INPUT_CLASS}
                    type="number"
                    min={10}
                    max={120}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="flex items-center justify-end gap-[9px] border-t border-[var(--line)] bg-[#f8f9f5] px-[22px] py-[14px]">
                <button type="button" className="button secondary compact" onClick={onClose}>
                  取消
                </button>
                <button
                  type="submit"
                  className="button primary compact"
                  disabled={saving || !title.trim()}
                >
                  {saving ? "保存中…" : "加入本周计划"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SettingsModal({
  open,
  profile,
  goal,
  onClose,
  onSave,
  onResetDemo,
}: {
  open: boolean;
  profile: LearnerProfile;
  goal: LearningGoal;
  onClose: () => void;
  onSave: (payload: {
    profile: Partial<LearnerProfile>;
    goal: Partial<LearningGoal>;
  }) => Promise<void>;
  onResetDemo: () => Promise<void>;
}) {
  const [goalTitle, setGoalTitle] = useState(goal.title);
  const [weeklyHours, setWeeklyHours] = useState(profile.weeklyHoursTarget);
  const [style, setStyle] = useState<LearnerProfile["explanationStyle"]>(
    profile.explanationStyle,
  );
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      goal: { title: goalTitle.trim() || goal.title },
      profile: { weeklyHoursTarget: weeklyHours, explanationStyle: style },
    });
    setSaving(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className={MODAL_BACKDROP_CLASS}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className={MODAL_PANEL_CLASS}
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-[22px] py-[18px]">
              <h3 className="m-0 text-[17px] font-bold">学习画像、偏好与隐私</h3>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={onClose}
                aria-label="关闭"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="flex flex-col gap-[15px] px-[22px] py-5">
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="goal-title-input" className="text-[12px] font-[650] text-ink-soft">
                    当前阶段目标
                  </label>
                  <input
                    id="goal-title-input"
                    className={FIELD_INPUT_CLASS}
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex flex-col gap-[6px]">
                    <label
                      htmlFor="weekly-hours-input"
                      className="text-[12px] font-[650] text-ink-soft"
                    >
                      每周可用时长（小时）
                    </label>
                    <input
                      id="weekly-hours-input"
                      className={FIELD_INPUT_CLASS}
                      type="number"
                      min={2}
                      max={30}
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    />
                  </div>
                  <div className="flex flex-col gap-[6px]">
                    <label
                      htmlFor="explain-style-select"
                      className="text-[12px] font-[650] text-ink-soft"
                    >
                      AI 默认讲解风格
                    </label>
                    <select
                      id="explain-style-select"
                      className={FIELD_INPUT_CLASS}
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
                <div className="flex items-center justify-between gap-[10px] rounded-[12px] border border-[var(--line)] bg-[#f6f8f3] px-[14px] py-3">
                  <div>
                    <strong className="block text-[13px]">个人数据导出与重置</strong>
                    <span className="text-[11.5px] text-muted">
                      你的资料与学习记录仅保存在本地工作台，可随时导出 JSON 或重置。
                    </span>
                  </div>
                  <div className="flex gap-[6px]">
                    <a
                      href="/api/export"
                      className="button secondary compact no-underline"
                    >
                      <Icon name="download" size={14} /> 导出
                    </a>
                    <button
                      type="button"
                      className="button ghost compact"
                      onClick={async () => {
                        await onResetDemo();
                        onClose();
                      }}
                    >
                      重置数据
                    </button>
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-[9px] border-t border-[var(--line)] bg-[#f8f9f5] px-[22px] py-[14px]">
                <button type="button" className="button secondary compact" onClick={onClose}>
                  取消
                </button>
                <button type="submit" className="button primary compact" disabled={saving}>
                  {saving ? "保存中…" : "保存偏好"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
