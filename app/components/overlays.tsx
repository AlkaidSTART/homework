"use client";

import { type FormEvent, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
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
import { Icon, type IconName } from "./ui-icon";

const NAV_COMMANDS: { id: ViewId; label: string; icon: IconName; hint: string }[] = [
  { id: "today", label: "今日学习工作台", icon: "home", hint: "页面" },
  { id: "plan", label: "一周学习计划", icon: "map", hint: "页面" },
  { id: "diagnosis", label: "学习诊断与掌握图谱", icon: "scan", hint: "页面" },
  { id: "tutor", label: "AI 分步辅导", icon: "message", hint: "页面" },
  { id: "library", label: "资料库与原文引用", icon: "book", hint: "页面" },
  { id: "assessment", label: "自适应模拟测评", icon: "target", hint: "页面" },
  { id: "report", label: "第 49 周学习报告", icon: "chart", hint: "页面" },
];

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
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel command-panel"
            initial={{ opacity: 0, scale: 0.95, y: -12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="command-input-row">
              <Icon name="search" size={18} />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="搜索页面、知识点、资料，或直接向 AI 提问…"
                aria-label="全局搜索"
              />
              <button type="button" className="tiny-icon-button" onClick={onClose} aria-label="关闭搜索">
                <Icon name="x" size={15} />
              </button>
            </div>
            <div className="command-list">
              {q && (
                <>
                  <div className="command-section-label">问伴学助手</div>
                  <button
                    type="button"
                    className="command-item"
                    onClick={() => {
                      onAskAgent(query);
                      setQuery("");
                      onClose();
                    }}
                  >
                    <Icon name="sparkles" size={16} />
                    <span>向 AI 提问：「{query}」</span>
                    <small>回车发送</small>
                  </button>
                </>
              )}

              {matchedNav.length > 0 && (
                <>
                  <div className="command-section-label">工作台视图</div>
                  {matchedNav.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      className="command-item"
                      onClick={() => {
                        onNavigate(item.id);
                        onClose();
                      }}
                    >
                      <Icon name={item.icon} size={16} />
                      <span>{item.label}</span>
                      <small>{item.hint}</small>
                    </button>
                  ))}
                </>
              )}

              {matchedKnowledge.length > 0 && (
                <>
                  <div className="command-section-label">知识点掌握</div>
                  {matchedKnowledge.map((kp) => (
                    <button
                      key={kp.id}
                      type="button"
                      className="command-item"
                      onClick={() => {
                        onNavigate("diagnosis");
                        onClose();
                      }}
                    >
                      <Icon name="target" size={16} />
                      <span>{kp.name}</span>
                      <small>
                        {kp.status} · {kp.score > 0 ? `${kp.score}%` : "待评估"}
                      </small>
                    </button>
                  ))}
                </>
              )}

              {matchedMaterials.length > 0 && (
                <>
                  <div className="command-section-label">个人资料库</div>
                  {matchedMaterials.map((mat) => (
                    <button
                      key={mat.id}
                      type="button"
                      className="command-item"
                      onClick={() => {
                        onNavigate("library");
                        onClose();
                      }}
                    >
                      <Icon name="file" size={16} />
                      <span>{mat.name}</span>
                      <small>{mat.format}</small>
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
          className="notification-popover"
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={SPRING_SNAPPY}
        >
          <div className="popover-head">
            <strong>学习动态与提醒</strong>
            <button type="button" className="text-button" onClick={onMarkAllRead}>
              全部已读
            </button>
          </div>
          <div className="popover-list">
            {notifications.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`popover-item ${!item.read ? "unread" : ""}`}
                onClick={() => {
                  onMarkRead(item.id);
                  onNavigate(item.targetView);
                  onClose();
                }}
              >
                <div className="popover-item-head">
                  <strong>{item.title}</strong>
                  <span>{item.timeLabel}</span>
                </div>
                <p>{item.body}</p>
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
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>新建学习任务</h3>
              <button type="button" className="tiny-icon-button" onClick={onClose} aria-label="关闭">
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                <div className="field-group">
                  <label htmlFor="task-title-input">任务目标（具体可执行）</label>
                  <input
                    id="task-title-input"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="例如：编写 Controller 与 Service 构造器注入示例"
                  />
                </div>
                <div className="field-row">
                  <div className="field-group">
                    <label htmlFor="task-day-select">安排日期</label>
                    <select
                      id="task-day-select"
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
                  <div className="field-group">
                    <label htmlFor="task-tag-select">任务类型</label>
                    <select
                      id="task-tag-select"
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
                <div className="field-group">
                  <label htmlFor="task-duration-input">预计时长（10–120 分钟）</label>
                  <input
                    id="task-duration-input"
                    type="number"
                    min={10}
                    max={120}
                    step={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  />
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="button secondary compact" onClick={onClose}>
                  取消
                </button>
                <button type="submit" className="button primary compact" disabled={saving || !title.trim()}>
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
          className="modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="modal-panel"
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <h3>学习画像、偏好与隐私</h3>
              <button type="button" className="tiny-icon-button" onClick={onClose} aria-label="关闭">
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="modal-body">
                <div className="field-group">
                  <label htmlFor="goal-title-input">当前阶段目标</label>
                  <input
                    id="goal-title-input"
                    value={goalTitle}
                    onChange={(e) => setGoalTitle(e.target.value)}
                  />
                </div>
                <div className="field-row">
                  <div className="field-group">
                    <label htmlFor="weekly-hours-input">每周可用时长（小时）</label>
                    <input
                      id="weekly-hours-input"
                      type="number"
                      min={2}
                      max={30}
                      value={weeklyHours}
                      onChange={(e) => setWeeklyHours(Number(e.target.value))}
                    />
                  </div>
                  <div className="field-group">
                    <label htmlFor="explain-style-select">AI 默认讲解风格</label>
                    <select
                      id="explain-style-select"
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
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    padding: "12px 14px",
                    borderRadius: 12,
                    border: "1px solid var(--line)",
                    background: "#f6f8f3",
                  }}
                >
                  <div>
                    <strong style={{ display: "block", fontSize: 13 }}>个人数据导出与重置</strong>
                    <span style={{ fontSize: 11.5, color: "var(--muted)" }}>
                      你的资料与学习记录仅保存在本地工作台，可随时导出 JSON 或重置。
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6 }}>
                    <a
                      href="/api/export"
                      className="button secondary compact"
                      style={{ textDecoration: "none" }}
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
              <div className="modal-footer">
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
