"use client";

import Link from "next/link";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { AgentMessage, ViewId } from "@/lib/types";
import { EASE_EDITORIAL, SPRING_SNAPPY } from "./motion-primitives";
import { Icon } from "./ui-icon";

const QUICK_PROMPTS: Record<ViewId, string[]> = {
  today: ["再举一个例子", "出 3 道练习题", "帮我调整今日计划"],
  plan: ["检查本周计划是否合理", "为什么安排注解与反射复习", "帮我制定下周计划"],
  diagnosis: ["解释依赖注入薄弱的证据", "给我 1 道快速验证题", "制定补救路径"],
  tutor: ["再举个生活类比", "只给思路不给答案", "检查我是否理解"],
  library: ["总结已上传资料的核心考点", "基于资料出 2 道题", "怎么映射进计划"],
  assessment: ["给我一个不剧透的提示", "解释必需与可选依赖区别", "复盘最近错题"],
  report: ["详细解读本周学习报告", "分析掌握度变化原因", "帮我制定下周计划"],
  user: ["帮我调整每周学习时长目标", "哪种讲解风格最适合我", "总结我目前的薄弱环节"],
};

const VIEW_CONTEXT_TITLE: Record<ViewId, { title: string; step: string }> = {
  today: { title: "Spring Boot · 依赖注入", step: "03 / 06" },
  plan: { title: "第 49 周 · 动态计划", step: "PLAN" },
  diagnosis: { title: "掌握图谱 · 证据链", step: "MAP" },
  tutor: { title: "构造器注入 · 分步辅导", step: "LESSON" },
  library: { title: "知识库 · 原文引用索引", step: "RAG" },
  assessment: { title: "自适应测评 · 实时诊断", step: "CHECK" },
  report: { title: "第 49 周 · 进展复盘", step: "WEEK 49" },
  user: { title: "用户中心 · 个人偏好", step: "PROFILE" },
};

export function AgentPanel({
  open,
  currentView,
  messages,
  isStreaming,
  onSend,
  onFeedback,
  onClear,
  onOpenCitation,
  onCollapse,
}: {
  open: boolean;
  currentView: ViewId;
  messages: AgentMessage[];
  isStreaming: boolean;
  onSend: (message: string) => void;
  onFeedback: (messageId: string, feedback: "helpful" | "inaccurate") => void;
  onClear: () => void;
  onOpenCitation: (materialId?: string) => void;
  onCollapse: () => void;
}) {
  const [input, setInput] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const element = scrollRef.current;
    if (element) {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isStreaming, open]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
        setConfirmClear(false);
      }
    };
    window.addEventListener("mousedown", handleOutside);
    return () => window.removeEventListener("mousedown", handleOutside);
  }, [menuOpen]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim() || isStreaming) return;
    onSend(input);
    setInput("");
  };

  const contextInfo = VIEW_CONTEXT_TITLE[currentView];
  const prompts = QUICK_PROMPTS[currentView];

  return (
    <>
      {/* Backdrop for compact/tablet overlay mode (< xl) */}
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-[34] bg-[rgba(15,26,19,0.36)] backdrop-blur-[4px] xl:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCollapse}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed top-0 right-0 z-[35] h-dvh w-[min(368px,100vw)] min-w-0 overflow-hidden border-l bg-canvas-deep transition-[transform,padding,border-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] xl:relative xl:z-[15] xl:w-auto xl:translate-x-0 ${
          open
            ? "translate-x-0 border-line p-2.5 opacity-100"
            : "pointer-events-none translate-x-full border-transparent px-0 py-2.5 opacity-0 xl:translate-x-0"
        }`}
        aria-label="伴学助手"
        aria-hidden={!open}
        inert={!open}
      >
        <div className="flex h-full w-full flex-col overflow-hidden rounded-[20px] border border-line bg-paper shadow-md xl:w-[348px] xl:min-w-[348px]">
          <header className="flex min-h-[64px] items-center justify-between border-b border-line px-4 py-3">
            <div className="flex items-center gap-2.5">
              <motion.span
                className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-forest text-lime shadow-[0_6px_14px_rgba(24,48,34,0.18)]"
                whileHover={{ rotate: 6, scale: 1.03 }}
                transition={SPRING_SNAPPY}
              >
                <Icon name="sparkles" size={18} />
              </motion.span>
              <div>
                <div className="flex items-center gap-2">
                  <strong className="text-[14px] font-bold text-ink">伴学助手</strong>
                  <span className="inline-flex items-center gap-[5px] text-[11.5px] font-semibold text-emerald before:h-[6px] before:w-[6px] before:rounded-full before:bg-emerald before:content-['']">
                    {isStreaming ? "生成中" : "在线"}
                  </span>
                </div>
                <p className="mt-px mb-0 text-[11.5px] text-muted">
                  结合学情与资料实时解答
                </p>
              </div>
            </div>
            <div className="relative flex items-center gap-0.5" ref={menuRef}>
              <button
                type="button"
                className="grid h-8 w-8 place-items-center rounded-[9px] border-0 bg-transparent text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-ink"
                aria-label="更多操作"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                title="更多操作"
                onClick={() => {
                  setMenuOpen((openMenu) => !openMenu);
                  setConfirmClear(false);
                }}
              >
                <Icon name="more" size={18} />
              </button>
              <button
                type="button"
                className="grid h-8 w-8 place-items-center rounded-[9px] border-0 bg-transparent text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-ink"
                aria-label="收起伴学助手"
                title="收起伴学助手 (⌘J)"
                onClick={() => {
                  setMenuOpen(false);
                  setConfirmClear(false);
                  onCollapse();
                }}
              >
                <Icon name="panelRightClose" size={17} />
              </button>
              <AnimatePresence>
                {menuOpen && (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, scale: 0.94, y: -4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.94, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="absolute top-[38px] right-0 z-30 min-w-[172px] rounded-[12px] border border-line-strong bg-paper p-[5px] shadow-md"
                  >
                    <Link
                      href="/models"
                      role="menuitem"
                      className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-surface-tint hover:text-ink"
                      onClick={() => setMenuOpen(false)}
                    >
                      <Icon name="cpu" size={14} /> 大模型配置
                    </Link>
                    {!confirmClear ? (
                      <button
                        type="button"
                        role="menuitem"
                        className="flex w-full items-center gap-2 rounded-[9px] border-0 bg-transparent px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-[var(--red-bg)] hover:text-red"
                        onClick={() => setConfirmClear(true)}
                      >
                        <Icon name="trash" size={14} /> 清空当前会话
                      </button>
                    ) : (
                      <div className="mt-1 rounded-[9px] border border-[var(--red-border)] bg-[var(--red-bg)] p-2">
                        <p className="m-0 mb-2 text-[11.5px] font-medium text-red">
                          确认清空当前会话记录？
                        </p>
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            className="button secondary compact flex-1 !min-h-[28px] !text-[11.5px]"
                            onClick={() => setConfirmClear(false)}
                          >
                            取消
                          </button>
                          <button
                            type="button"
                            className="button danger compact flex-1 !min-h-[28px] !text-[11.5px]"
                            onClick={() => {
                              setConfirmClear(false);
                              setMenuOpen(false);
                              onClear();
                            }}
                          >
                            确认清空
                          </button>
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </header>

          <div className="mx-3.5 mt-3 flex items-center gap-2.5 rounded-[12px] border border-[var(--line-tint)] bg-surface-subtle px-3 py-2">
            <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-mint text-emerald">
              <Icon name="code" size={15} />
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <small className="text-[11px] text-muted">当前上下文</small>
              <strong className="truncate text-[12.5px] font-semibold text-ink">
                {contextInfo.title}
              </strong>
            </div>
            <span className="rounded-[6px] bg-surface-hover px-[6px] py-[2px] font-mono text-[11px] font-semibold text-muted">
              {contextInfo.step}
            </span>
          </div>

          <div
            className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-3.5 pt-3.5 pb-4"
            ref={scrollRef}
            aria-live="polite"
          >
            <div className="mt-1 mb-4 flex items-center gap-2.5 before:h-px before:flex-1 before:bg-line before:content-[''] after:h-px after:flex-1 after:bg-line after:content-['']">
              <span className="whitespace-nowrap text-[11px] text-muted">
                今天 · 实时学情同步
              </span>
            </div>
            <AnimatePresence initial={false}>
              {messages.map((message) => {
                const isUser = message.role === "user";
                return (
                  <motion.div
                    key={message.id}
                    className={`mb-3.5 flex items-start gap-2 ${isUser ? "justify-end pl-6" : ""}`}
                    initial={{ opacity: 0, y: 8, scale: 0.99 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                  >
                    {!isUser && (
                      <span className="mt-[2px] grid h-[26px] w-[26px] flex-[0_0_26px] place-items-center rounded-[8px] bg-mint text-emerald">
                        <Icon name="sparkles" size={13} />
                      </span>
                    )}
                    <div
                      className={`flex min-w-0 max-w-[calc(100%-34px)] flex-col gap-1.5 ${
                        isUser ? "items-end" : "items-start"
                      }`}
                    >
                      <div
                        className={`px-3.5 py-2.5 text-[13.5px] leading-[1.65] whitespace-pre-wrap [&_p]:m-0 [&_p]:mb-1.5 [&_p:last-child]:mb-0 ${
                          isUser
                            ? "rounded-[15px_5px_15px_15px] bg-forest text-[#f4f7f2] shadow-[0_4px_12px_-4px_rgba(24,48,34,0.2)]"
                            : "rounded-[5px_15px_15px_15px] bg-surface-subtle text-ink"
                        }`}
                      >
                        {message.body.split("\n").map((line, index) =>
                          line ? (
                            <p key={`${message.id}-${index}`}>{line}</p>
                          ) : (
                            <br key={`${message.id}-br-${index}`} />
                          ),
                        )}
                      </div>
                      {!isUser && message.body.length > 0 && (
                        <div className="flex w-full flex-wrap items-center gap-1.5">
                          {message.modelLabel && (
                            <span className="inline-flex max-w-full items-center gap-1 rounded-[7px] border border-line bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-muted">
                              <Icon name="cpu" size={11} />
                              <span className="truncate">{message.modelLabel}</span>
                            </span>
                          )}
                          {message.citation && (
                            <motion.button
                              whileHover={{ y: -1 }}
                              whileTap={{ scale: 0.98 }}
                              className="inline-flex min-h-[28px] max-w-full items-center gap-1 rounded-[7px] border border-[var(--line-tint)] bg-surface-tint px-2 py-1 text-left text-[11.5px] font-medium text-emerald transition-colors duration-150 hover:bg-mint"
                              type="button"
                              onClick={() => onOpenCitation(message.citationMaterialId)}
                            >
                              <Icon name="bookOpen" size={12} />
                              <span className="truncate">{message.citation}</span>
                              <Icon name="external" size={11} />
                            </motion.button>
                          )}
                          <div className="ml-auto inline-flex items-center gap-1">
                            <button
                              type="button"
                              aria-pressed={message.feedback === "helpful"}
                              className={`min-h-[28px] rounded-[7px] border px-2 py-0.5 text-[11.5px] transition-all duration-150 ${
                                message.feedback === "helpful"
                                  ? "border-[var(--line-tint)] bg-surface-tint font-semibold text-emerald"
                                  : "border-transparent bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                              }`}
                              onClick={() => onFeedback(message.id, "helpful")}
                            >
                              有帮助
                            </button>
                            <button
                              type="button"
                              aria-pressed={message.feedback === "inaccurate"}
                              className={`min-h-[28px] rounded-[7px] border px-2 py-0.5 text-[11.5px] transition-all duration-150 ${
                                message.feedback === "inaccurate"
                                  ? "border-[var(--amber-border)] bg-[var(--amber-bg)] font-semibold text-amber"
                                  : "border-transparent bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                              }`}
                              onClick={() => onFeedback(message.id, "inaccurate")}
                            >
                              不准确
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>

            {isStreaming && messages[messages.length - 1]?.role !== "assistant" && (
              <motion.div
                className="mb-3.5 flex items-start gap-2"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <span className="mt-[2px] grid h-[26px] w-[26px] flex-[0_0_26px] place-items-center rounded-[8px] bg-mint text-emerald">
                  <Icon name="sparkles" size={13} />
                </span>
                <div
                  className="flex items-center gap-2 rounded-[5px_15px_15px_15px] bg-surface-subtle px-3.5 py-2.5 text-[12.5px] text-muted"
                  role="status"
                  aria-label="正在结合学情与资料生成解答"
                >
                  <span className="flex items-center gap-1" aria-hidden="true">
                    <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out] rounded-full bg-emerald" />
                    <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out_150ms] rounded-full bg-emerald" />
                    <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out_300ms] rounded-full bg-emerald" />
                  </span>
                  <span>正在结合学情与资料生成解答…</span>
                </div>
              </motion.div>
            )}
          </div>

          <div className="flex gap-1.5 overflow-x-auto border-t border-line px-3.5 pt-2.5 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {prompts.map((prompt) => (
              <motion.button
                key={prompt}
                type="button"
                className="flex min-h-[30px] flex-none items-center gap-1 rounded-full border border-line bg-surface-subtle px-3 text-[12px] font-medium whitespace-nowrap text-ink-soft transition-colors duration-150 hover:border-[var(--line-tint)] hover:bg-surface-tint hover:text-ink disabled:opacity-50"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onSend(prompt)}
                disabled={isStreaming}
              >
                {prompt}
                <Icon name="arrowUpRight" size={11} />
              </motion.button>
            ))}
          </div>

          <form className="px-3.5 pt-1.5 pb-3" onSubmit={submit}>
            <div className="flex min-h-[44px] items-center gap-1 rounded-[13px] border border-line-strong bg-paper py-1 pr-1.5 pl-2 shadow-xs transition-[border-color,box-shadow] duration-150 focus-within:border-emerald focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--emerald)_16%,transparent)]">
              <button
                type="button"
                className="grid h-8 w-8 flex-none place-items-center rounded-[7px] border-0 bg-transparent text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-ink"
                aria-label="引用资料"
                title="查看并引用知识库资料"
                onClick={() => onSend("我想把资料库里的最新内容加入当前答疑上下文")}
                disabled={isStreaming}
              >
                <Icon name="paperclip" size={16} />
              </button>
              <input
                className="min-w-0 flex-1 border-0 bg-transparent text-[13.5px] text-ink outline-none placeholder:text-muted-light"
                value={input}
                onChange={(event) => setInput(event.target.value)}
                placeholder="接着问，或让我调整计划…"
                aria-label="向伴学助手提问"
              />
              <motion.button
                whileTap={{ scale: 0.92 }}
                className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border-0 bg-forest text-lime transition-colors duration-150 hover:bg-forest-2 disabled:opacity-35"
                type="submit"
                disabled={!input.trim() || isStreaming}
                aria-label="发送消息"
              >
                <Icon name="send" size={15} />
              </motion.button>
            </div>
            <p className="mt-1.5 mb-0 flex items-center justify-center gap-1 text-center text-[11px] text-muted">
              <Icon name="sparkles" size={11} /> AI 生成内容仅供参考 · 重要结论请核对原文
            </p>
          </form>
        </div>
      </aside>
    </>
  );
}
