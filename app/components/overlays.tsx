"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { NAV_COMMANDS } from "@/lib/routes";
import { exportWorkspaceJSONFromIDB } from "@/lib/workspace-service";
import type {
  LearnerProfile,
  NotificationItem,
  StudyMaterial,
  ViewId,
  WorkspaceDatabase,
} from "@/lib/types";
import { SPRING_SNAPPY } from "./motion-primitives";
import { Icon } from "./ui-icon";

const MODAL_BACKDROP_CLASS =
  "fixed inset-0 z-[60] grid place-items-center bg-[var(--backdrop)] p-4 sm:p-6 backdrop-blur-[8px]";

const MODAL_PANEL_CLASS =
  "w-full max-w-[520px] overflow-hidden rounded-[22px] border border-line-strong bg-paper text-ink shadow-md";

const COMMAND_ITEM_CLASS =
  "flex w-full min-h-[40px] items-center gap-[10px] rounded-[11px] border-0 bg-transparent px-3 py-[9px] text-left text-[13.5px] text-ink-soft transition-colors duration-[120ms] hover:bg-surface-tint hover:text-ink";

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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (query.trim()) {
      onAskAgent(query.trim());
      setQuery("");
      onClose();
    }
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
            role="dialog"
            aria-modal="true"
            aria-label="全局搜索与快捷指令"
            className={`${MODAL_PANEL_CLASS} max-w-[580px]`}
            initial={{ opacity: 0, scale: 0.96, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -6 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <form
              onSubmit={handleSubmit}
              className="flex items-center gap-[10px] border-b border-line px-[18px] py-[14px] text-muted"
            >
              <Icon name="search" size={18} />
              <input
                autoFocus
                className="flex-1 border-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-muted-light"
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
            </form>
            <div className="max-h-[380px] overflow-y-auto p-[10px]">
              {q && (
                <>
                  <div className="px-[10px] py-[6px] text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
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
                    <span className="text-emerald">
                      <Icon name="sparkles" size={16} />
                    </span>
                    <span className="truncate">向 AI 提问：「{query}」</span>
                    <small className="ml-auto flex-none text-[11.5px] text-muted">回车发送</small>
                  </button>
                </>
              )}

              {matchedNav.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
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
                      <small className="ml-auto text-[11.5px] text-muted">{item.hint}</small>
                    </button>
                  ))}
                  {(!q ||
                    "大模型配置".includes(q) ||
                    "model".includes(q) ||
                    "llm".includes(q) ||
                    "ai sdk".includes(q)) && (
                    <Link href="/models" className={COMMAND_ITEM_CLASS} onClick={onClose}>
                      <Icon name="cpu" size={16} />
                      <span>大模型配置（Vercel AI SDK）</span>
                      <small className="ml-auto font-mono text-[11.5px] text-muted">/models</small>
                    </Link>
                  )}
                </>
              )}

              {matchedKnowledge.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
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
                      <small className="ml-auto text-[11.5px] text-muted">
                        {kp.status} · {kp.score > 0 ? `${kp.score}%` : "待评估"}
                      </small>
                    </button>
                  ))}
                </>
              )}

              {matchedMaterials.length > 0 && (
                <>
                  <div className="px-[10px] py-[6px] text-[11px] font-bold tracking-[0.08em] text-muted uppercase">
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
                      <span className="truncate">{mat.name}</span>
                      <small className="ml-auto font-mono text-[11.5px] text-muted">
                        {mat.format}
                      </small>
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
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onMouseDown = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    return () => window.removeEventListener("mousedown", onMouseDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={popoverRef}
          role="dialog"
          aria-label="学习动态与提醒"
          className="absolute top-11 right-0 z-[45] w-[min(340px,calc(100vw-32px))] overflow-hidden rounded-[18px] border border-line-strong bg-paper shadow-md sm:right-[104px]"
          initial={{ opacity: 0, y: -8, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.96 }}
          transition={SPRING_SNAPPY}
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-[14px]">
            <strong className="text-[14px] text-ink">学习动态与提醒</strong>
            <button type="button" className="text-button" onClick={onMarkAllRead}>
              全部已读
            </button>
          </div>
          <div className="max-h-[320px] overflow-y-auto p-2">
            {notifications.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-muted">暂无新的学习提醒</p>
            ) : (
              notifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className={`flex w-full flex-col gap-1 rounded-[12px] border-0 px-3 py-[11px] text-left transition-colors duration-[140ms] hover:bg-surface-hover ${
                    !item.read ? "bg-surface-tint" : "bg-transparent"
                  }`}
                  onClick={() => {
                    onMarkRead(item.id);
                    onNavigate(item.targetView);
                    onClose();
                  }}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <strong className="text-[13px] text-ink">{item.title}</strong>
                    <span className="flex-none text-[11.5px] text-muted">{item.timeLabel}</span>
                  </div>
                  <p className="m-0 text-[12.5px] leading-[1.5] text-muted">{item.body}</p>
                </button>
              ))
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function SettingsModal({
  open,
  profile,
  onClose,
  onSave,
  onResetDemo,
}: {
  open: boolean;
  profile: LearnerProfile;
  onClose: () => void;
  onSave: (payload: {
    profile: Partial<LearnerProfile>;
  }) => Promise<void>;
  onResetDemo: () => Promise<void>;
}) {
  const [style, setStyle] = useState<LearnerProfile["explanationStyle"]>(
    profile.explanationStyle,
  );
  const [saving, setSaving] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await onSave({
      profile: { explanationStyle: style },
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
          onClick={() => {
            setConfirmReset(false);
            onClose();
          }}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-modal-title"
            className={MODAL_PANEL_CLASS}
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_SNAPPY}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-line px-[22px] py-[18px]">
              <h3 id="settings-modal-title" className="m-0 text-[17px] font-bold text-ink">
                学习偏好与隐私
              </h3>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={() => {
                  setConfirmReset(false);
                  onClose();
                }}
                aria-label="关闭"
              >
                <Icon name="x" size={16} />
              </button>
            </div>
            <form onSubmit={handleSave}>
              <div className="flex flex-col gap-[15px] px-[22px] py-5">
                <div className="flex flex-col gap-[6px]">
                  <label
                    htmlFor="explain-style-select"
                    className="text-[12.5px] font-semibold text-ink-soft"
                  >
                    AI 默认讲解风格
                  </label>
                  <select
                    id="explain-style-select"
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
                <div className="flex flex-col gap-3 rounded-[12px] border border-line bg-surface-subtle px-[14px] py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <strong className="block text-[13px] text-ink">个人数据导出与重置</strong>
                    <span className="text-[12px] text-muted">
                      你的资料与学习记录保存在浏览器本地 IndexedDB 中，可随时导出 JSON 或重置。
                    </span>
                  </div>
                  <div className="flex flex-none items-center gap-[6px]">
                    <button
                      type="button"
                      className="button secondary compact"
                      onClick={() => void exportWorkspaceJSONFromIDB()}
                    >
                      <Icon name="download" size={14} /> 导出
                    </button>
                    {!confirmReset ? (
                      <button
                        type="button"
                        className="button ghost compact text-red hover:bg-[var(--red-bg)] hover:text-red"
                        onClick={() => setConfirmReset(true)}
                      >
                        重置数据
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="button danger compact"
                        onClick={async () => {
                          setConfirmReset(false);
                          await onResetDemo();
                          onClose();
                        }}
                      >
                        确认重置
                      </button>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-[9px] border-t border-line bg-surface-subtle px-[22px] py-[14px]">
                <button
                  type="button"
                  className="button secondary compact"
                  onClick={() => {
                    setConfirmReset(false);
                    onClose();
                  }}
                >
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
