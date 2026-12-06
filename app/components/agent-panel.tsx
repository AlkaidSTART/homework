"use client";

import Link from "next/link";
import {
  type FormEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "motion/react";
import { MAXKB_CHAT_URL } from "@/lib/maxkb";
import type { AgentMessage, ViewId } from "@/lib/types";
import { DEFAULT_AGENT_PANEL_WIDTH } from "@/store";
import { EASE_EDITORIAL, SPRING_SNAPPY } from "./motion-primitives";
import { Icon } from "./ui-icon";

const QUICK_PROMPTS: Record<ViewId, string[]> = {
  today: ["再举一个例子", "出 3 道练习题", "总结今日要点"],
  plan: ["优化当前计划节奏", "拆解成每日微任务", "分析资料难点"],
  diagnosis: ["解释薄弱点证据", "出 1 道快速验证题", "给出补救建议"],
  tutor: ["换个生活类比", "只给思路不给答案", "检查我是否理解"],
  library: ["总结资料核心考点", "基于资料出 2 道题", "提取原文引用"],
  assessment: ["给一个不剧透的提示", "区分必需与可选依赖", "复盘最近错题"],
  report: ["解读本周学习报告", "分析掌握度变化", "给出下周练习建议"],
  user: ["哪种讲解风格适合我", "梳理近期薄弱环节", "总结近期学习重点"],
};

const VIEW_CONTEXT_TITLE: Record<ViewId, string> = {
  today: "Spring Boot · 依赖注入",
  plan: "学习计划 · 文档规划",
  diagnosis: "掌握图谱 · 诊断分析",
  tutor: "构造器注入 · 辅导课",
  library: "知识库 · 原文引用",
  assessment: "自适应测评",
  report: "第 49 周复盘",
  user: "用户中心",
};

function isCodeLikeBlock(block: string): boolean {
  const trimmed = block.trim();
  if (trimmed.startsWith("```")) return true;
  const lines = trimmed.split("\n");
  if (lines.length < 2) return false;
  return (
    lines[0].trim().startsWith("//") ||
    /^(public|private|class|interface|const|let|function|import|@)\b/.test(lines[0].trim())
  );
}

function FormattedMessageBody({ body }: { body: string }) {
  const blocks = body
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  if (blocks.length === 0) return null;

  return (
    <div className="space-y-3 text-[13.5px] leading-[1.8] text-ink-soft">
      {blocks.map((block, blockIndex) => {
        if (isCodeLikeBlock(block)) {
          const cleanCode = block
            .replace(/^```[a-zA-Z0-9_-]*\n?/, "")
            .replace(/\n?```$/, "");
          return (
            <pre
              key={`code-${blockIndex}`}
              className="m-0 overflow-x-auto rounded-[11px] border border-line bg-surface-subtle px-3.5 py-2.5 font-mono text-[12px] leading-[1.65] text-ink"
            >
              <code>{cleanCode}</code>
            </pre>
          );
        }

        const lines = block
          .split("\n")
          .map((l) => l.trim())
          .filter(Boolean);
        const bulletPattern = /^(?:•|-|\*)\s+/;
        const numberedPattern = /^\d+\.\s+/;

        if (lines.length > 0 && lines.every((l) => bulletPattern.test(l))) {
          return (
            <ul key={`ul-${blockIndex}`} className="m-0 list-none space-y-2 p-0">
              {lines.map((line, itemIdx) => (
                <li key={`li-${blockIndex}-${itemIdx}`} className="flex items-start gap-2.5">
                  <span
                    className="mt-[9px] h-1.5 w-1.5 flex-none rounded-full bg-emerald/75"
                    aria-hidden="true"
                  />
                  <span className="min-w-0 flex-1">{line.replace(bulletPattern, "")}</span>
                </li>
              ))}
            </ul>
          );
        }

        if (lines.length > 0 && lines.every((l) => numberedPattern.test(l))) {
          return (
            <ol key={`ol-${blockIndex}`} className="m-0 list-decimal space-y-2 pl-4">
              {lines.map((line, itemIdx) => (
                <li key={`oli-${blockIndex}-${itemIdx}`} className="pl-1">
                  {line.replace(numberedPattern, "")}
                </li>
              ))}
            </ol>
          );
        }

        return (
          <div key={`p-${blockIndex}`} className="space-y-2">
            {lines.map((line, lineIdx) => (
              <p key={`line-${blockIndex}-${lineIdx}`} className="m-0">
                {line}
              </p>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export function AgentPanel({
  open,
  width,
  currentView,
  messages,
  isStreaming,
  isHumanVerified = false,
  onSend,
  onFeedback,
  onClear,
  onOpenCitation,
  onCollapse,
  onResize,
  onResizeStateChange,
}: {
  open: boolean;
  width: number;
  currentView: ViewId;
  messages: AgentMessage[];
  isStreaming: boolean;
  isHumanVerified?: boolean;
  onSend: (message: string) => void;
  onFeedback: (messageId: string, feedback: "helpful" | "inaccurate") => void;
  onClear: () => void;
  onOpenCitation: (materialId?: string) => void;
  onCollapse: () => void;
  onResize: (width: number) => void;
  onResizeStateChange?: (resizing: boolean) => void;
}) {
  const [input, setInput] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [iframeTick, setIframeTick] = useState(0);
  const [iframeLoading, setIframeLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isUnlocked = open && isHumanVerified;

  useEffect(() => {
    if (!isUnlocked) return;
    const element = scrollRef.current;
    if (element) {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isStreaming, isUnlocked]);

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

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  }, [input]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  const handleResizePointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      setIsDragging(true);
      onResizeStateChange?.(true);

      const handlePointerMove = (moveEvent: PointerEvent) => {
        const nextWidth = window.innerWidth - moveEvent.clientX;
        onResize(nextWidth);
      };

      const handlePointerUp = () => {
        setIsDragging(false);
        onResizeStateChange?.(false);
        window.removeEventListener("pointermove", handlePointerMove);
        window.removeEventListener("pointerup", handlePointerUp);
        window.removeEventListener("pointercancel", handlePointerUp);
      };

      window.addEventListener("pointermove", handlePointerMove);
      window.addEventListener("pointerup", handlePointerUp);
      window.addEventListener("pointercancel", handlePointerUp);
    },
    [onResize, onResizeStateChange],
  );

  const sendCurrentInput = () => {
    const trimmed = input.trim();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setInput("");
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    sendCurrentInput();
  };

  const handleTextareaKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      sendCurrentInput();
    }
  };

  const handleCopyMessage = async (messageId: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(messageId);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => {
        setCopiedId(null);
      }, 1600);
    } catch {
      // Ignore clipboard permission errors silently
    }
  };

  const contextTitle = VIEW_CONTEXT_TITLE[currentView];
  const prompts = QUICK_PROMPTS[currentView];

  return (
    <>
      {/* Backdrop ONLY on small mobile screens (< md). */}
      <AnimatePresence>
        {isUnlocked && (
          <motion.div
            className="fixed inset-0 z-[34] bg-[var(--backdrop)] backdrop-blur-[4px] md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCollapse}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <aside
        className={`fixed top-0 right-0 z-[35] h-dvh w-[min(580px,100vw)] min-w-0 overflow-hidden bg-paper transition-[transform,border-color,opacity] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] md:relative md:top-auto md:right-auto md:z-[15] md:w-full md:translate-x-0 ${
          isDragging ? "!transition-none" : ""
        } ${
          isUnlocked
            ? "translate-x-0 border-l border-line opacity-100 shadow-md md:shadow-none"
            : "pointer-events-none translate-x-full border-l border-transparent opacity-0 md:translate-x-0"
        }`}
        aria-label="伴学助手"
        aria-hidden={!isUnlocked}
        inert={!isUnlocked}
      >
        {/* Resizable left edge handle on md+ */}
        {isUnlocked && (
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label="拖动调整伴学助手宽度"
            aria-valuenow={width}
            title="拖动调整宽度，双击恢复默认"
            onPointerDown={handleResizePointerDown}
            onDoubleClick={() => onResize(DEFAULT_AGENT_PANEL_WIDTH)}
            className={`absolute top-0 bottom-0 left-0 z-20 hidden w-[5px] cursor-col-resize transition-colors duration-150 md:block ${
              isDragging ? "bg-accent/55" : "bg-transparent hover:bg-accent/30"
            }`}
          />
        )}

        {isUnlocked && (
          <div className="flex h-full w-full min-w-0 flex-col bg-paper">
            {/* Single-row calm header aligned to 56px */}
            <header className="surface-glass flex h-14 flex-[0_0_56px] items-center justify-between gap-3 border-b border-line px-5">
              <div className="flex min-w-0 items-center gap-2.5">
                <motion.span
                  className="relative grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-[linear-gradient(135deg,#598987_0%,#678f8d_55%,#77a88d_100%)] text-white shadow-[0_4px_12px_-3px_rgba(89,137,135,0.38)]"
                  whileHover={{ rotate: 6, scale: 1.04 }}
                  transition={SPRING_SNAPPY}
                >
                  <Icon name="sparkles" size={14} />
                  {isStreaming && (
                    <span
                      className="absolute -right-0.5 -bottom-0.5 h-2 w-2 animate-pulse rounded-full border border-paper bg-[#77a88d]"
                      aria-hidden="true"
                    />
                  )}
                </motion.span>
                <div className="flex min-w-0 items-baseline gap-2">
                  <strong className="flex-none text-[14px] font-semibold text-ink">
                    {MAXKB_CHAT_URL ? "MaxKB 伴学" : "伴学助手"}
                  </strong>
                  <span className="truncate text-[12px] text-muted">{MAXKB_CHAT_URL ? "个性化学习智能体" : contextTitle}</span>
                </div>
              </div>

              <div className="relative flex flex-none items-center gap-1" ref={menuRef}>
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
                  <Icon name="more" size={17} />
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
                  <Icon name="panelRightClose" size={16} />
                </button>

                <AnimatePresence>
                  {menuOpen && (
                    <motion.div
                      role="menu"
                      initial={{ opacity: 0, scale: 0.94, y: -4 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.94, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="absolute top-[38px] right-0 z-30 min-w-[176px] rounded-[12px] border border-line-strong bg-paper p-[5px] shadow-md"
                    >
                      {MAXKB_CHAT_URL ? (
                        <>
                          <button
                            type="button"
                            role="menuitem"
                            className="flex w-full items-center gap-2 rounded-[9px] border-0 bg-transparent px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-surface-tint hover:text-ink"
                            onClick={() => {
                              setIframeLoading(true);
                              setIframeTick((tick) => tick + 1);
                              setMenuOpen(false);
                            }}
                          >
                            <Icon name="refresh" size={14} /> 刷新 MaxKB 会话
                          </button>
                          <a
                          href={MAXKB_CHAT_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          role="menuitem"
                          className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-surface-tint hover:text-ink"
                          onClick={() => setMenuOpen(false)}
                        >
                          <Icon name="external" size={14} /> 在新窗口打开
                        </a>
                        </>
                      ) : (
                        <>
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
                                确认清空会话记录？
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
                                  清空
                                </button>
                              </div>
                            </div>
                          )}
                        </>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </header>

            {MAXKB_CHAT_URL ? (
              <div className="relative min-h-0 w-full flex-1 overflow-hidden bg-paper">
                {iframeLoading && (
                  <div className="absolute inset-0 z-10 grid place-items-center bg-paper">
                    <div className="flex flex-col items-center gap-3 text-center">
                      <span className="h-6 w-6 animate-spin rounded-full border-2 border-line-strong border-t-emerald" />
                      <p className="m-0 text-[12.5px] text-muted">正在连接 MaxKB 智能体…</p>
                    </div>
                  </div>
                )}
                <iframe
                  key={iframeTick}
                  src={MAXKB_CHAT_URL}
                  title="MaxKB 伴学智能体"
                  className="h-full w-full border-0 bg-paper"
                  allow="microphone; clipboard-write"
                  referrerPolicy="strict-origin-when-cross-origin"
                  onLoad={() => setIframeLoading(false)}
                />
              </div>
            ) : (
              <>
                {/* Spacious, airy messages viewport */}
                <div
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth px-5 py-6"
                  ref={scrollRef}
                  aria-live="polite"
                >
                  {messages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center px-3 py-8 text-center">
                      <span className="mb-3.5 grid h-11 w-11 place-items-center rounded-[14px] bg-mint text-emerald">
                        <Icon name="sparkles" size={20} />
                      </span>
                      <p className="m-0 text-[15px] font-semibold text-ink">
                        有什么可以帮你？
                      </p>
                      <p className="mt-1.5 mb-0 text-[12.5px] text-muted">
                        结合当前学习内容为你实时解答
                      </p>
                      <div className="mt-6 flex w-full max-w-[290px] flex-col gap-2">
                        {prompts.map((prompt) => (
                          <button
                            key={prompt}
                            type="button"
                            onClick={() => onSend(prompt)}
                            disabled={isStreaming}
                            className="flex w-full items-center justify-between gap-2 rounded-[12px] border border-line bg-surface-subtle/60 px-3.5 py-2.5 text-left text-[12.5px] font-medium text-ink-soft transition-colors duration-150 hover:border-[var(--line-tint)] hover:bg-surface-tint hover:text-ink disabled:opacity-50"
                          >
                            <span className="truncate">{prompt}</span>
                            <Icon name="arrowUpRight" size={13} className="flex-none text-muted" />
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-7">
                      <AnimatePresence initial={false}>
                        {messages.map((message) => {
                          const isUser = message.role === "user";
                          const isCopied = copiedId === message.id;

                          if (isUser) {
                            return (
                              <motion.div
                                key={message.id}
                                className="flex justify-end pl-10"
                                initial={{ opacity: 0, y: 8, scale: 0.99 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
                              >
                                <div className="max-w-[88%] rounded-[18px_18px_4px_18px] bg-accent px-4 py-2.5 text-[13.5px] leading-[1.65] whitespace-pre-wrap text-white shadow-[0_6px_18px_-8px_rgba(89,137,135,0.45)]">
                                  {message.body}
                                </div>
                              </motion.div>
                            );
                          }

                          const showPinnedActions =
                            isCopied || message.feedback === "helpful" || message.feedback === "inaccurate";

                          return (
                            <motion.div
                              key={message.id}
                              className="group flex flex-col gap-2.5"
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                            >
                              <div className="flex items-center gap-2">
                                <span className="grid h-5 w-5 flex-none place-items-center rounded-[6px] bg-mint text-emerald">
                                  <Icon name="sparkles" size={11} />
                                </span>
                                <span className="text-[12px] font-semibold text-ink">
                                  伴学助手
                                </span>
                                {message.modelLabel && (
                                  <span className="truncate text-[11.5px] text-muted-light">
                                    · {message.modelLabel}
                                  </span>
                                )}
                              </div>

                              <div className="pl-7">
                                {message.keyTakeaway && (
                                  <div className="mb-2.5 rounded-[10px] border border-[var(--line-tint)] bg-surface-tint px-3 py-2 text-[12.5px] leading-[1.6] text-ink">
                                    <span className="mr-1.5 font-semibold text-emerald">核心结论：</span>
                                    {message.keyTakeaway}
                                  </div>
                                )}
                                <FormattedMessageBody body={message.body} />

                                {message.followUpPrompts && message.followUpPrompts.length > 0 && (
                                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                                    {message.followUpPrompts.map((followUp) => (
                                      <button
                                        key={followUp}
                                        type="button"
                                        className="rounded-full border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] text-ink-soft transition-colors hover:border-[var(--line-tint)] hover:bg-surface-tint hover:text-emerald"
                                        onClick={() => void onSend(followUp)}
                                      >
                                        {followUp}
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {message.body.length > 0 && (
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                      {message.citation ? (
                                        <button
                                          className="inline-flex min-h-[26px] max-w-full items-center gap-1.5 rounded-full border border-[var(--line-tint)] bg-surface-tint px-2.5 py-0.5 text-left text-[11.5px] font-medium text-emerald transition-colors duration-150 hover:bg-mint"
                                          type="button"
                                          onClick={() => onOpenCitation(message.citationMaterialId)}
                                        >
                                          <Icon name="bookOpen" size={11} className="flex-none" />
                                          <span className="truncate">{message.citation}</span>
                                          <Icon name="external" size={10} className="flex-none" />
                                        </button>
                                      ) : (
                                        <span />
                                      )}

                                      <div
                                        className={`inline-flex items-center gap-1 transition-opacity duration-150 ${
                                          showPinnedActions
                                            ? "opacity-100"
                                            : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
                                        }`}
                                      >
                                        <button
                                          type="button"
                                          className="inline-flex h-6 items-center gap-1 rounded-[6px] border-0 bg-transparent px-1.5 text-[11.5px] text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-ink"
                                          aria-label="复制回答"
                                          title="复制回答"
                                          onClick={() => void handleCopyMessage(message.id, message.body)}
                                        >
                                          <Icon name={isCopied ? "check" : "copy"} size={11} />
                                          <span>{isCopied ? "已复制" : "复制"}</span>
                                        </button>
                                        <button
                                          type="button"
                                          aria-pressed={message.feedback === "helpful"}
                                          className={`h-6 rounded-[6px] border px-1.5 text-[11.5px] transition-colors duration-150 ${
                                            message.feedback === "helpful"
                                              ? "border-[var(--line-tint)] bg-surface-tint font-medium text-emerald"
                                              : "border-transparent bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                                          }`}
                                          onClick={() => onFeedback(message.id, "helpful")}
                                        >
                                          有帮助
                                        </button>
                                        <button
                                          type="button"
                                          aria-pressed={message.feedback === "inaccurate"}
                                          className={`h-6 rounded-[6px] border px-1.5 text-[11.5px] transition-colors duration-150 ${
                                            message.feedback === "inaccurate"
                                              ? "border-[var(--amber-border)] bg-[var(--amber-bg)] font-medium text-amber"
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
                          className="flex flex-col gap-2"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                        >
                          <div className="flex items-center gap-2">
                            <span className="grid h-5 w-5 flex-none place-items-center rounded-[6px] bg-mint text-emerald">
                              <Icon name="sparkles" size={11} />
                            </span>
                            <span className="text-[12px] font-semibold text-ink">伴学助手</span>
                          </div>
                          <div
                            className="flex items-center gap-2.5 pl-7 text-[12.5px] text-muted"
                            role="status"
                            aria-label="正在思考解答"
                          >
                            <span className="flex items-center gap-1" aria-hidden="true">
                              <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out] rounded-full bg-emerald" />
                              <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out_150ms] rounded-full bg-emerald" />
                              <i className="h-[5px] w-[5px] animate-[typing_1.1s_infinite_ease-in-out_300ms] rounded-full bg-emerald" />
                            </span>
                            <span>思考中…</span>
                          </div>
                        </motion.div>
                      )}
                    </div>
                  )}
                </div>

                {/* Clean bottom dock */}
                <div className="bg-paper px-5 pt-2 pb-4">
                  {messages.length > 0 && !input.trim() && (
                    <div className="mb-2.5 flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                      {prompts.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          className="inline-flex h-7 flex-none items-center gap-1 rounded-full border border-line bg-surface-subtle/60 px-3 text-[11.5px] font-medium whitespace-nowrap text-muted transition-colors duration-150 hover:border-[var(--line-tint)] hover:bg-surface-tint hover:text-ink disabled:opacity-50"
                          onClick={() => onSend(prompt)}
                          disabled={isStreaming}
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  )}

                  <form onSubmit={submit}>
                    <div className="flex items-end gap-2 rounded-[16px] border border-line-strong bg-surface-subtle/50 px-2.5 py-2 transition-[border-color,background-color,box-shadow] duration-150 focus-within:border-emerald focus-within:bg-paper focus-within:shadow-[0_0_0_3px_color-mix(in_srgb,var(--emerald)_14%,transparent)]">
                      <button
                        type="button"
                        className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border-0 bg-transparent text-muted transition-colors duration-150 hover:bg-surface-hover hover:text-ink"
                        aria-label="引用资料"
                        title="引用知识库资料"
                        onClick={() => onSend("我想把资料库里的最新内容加入当前答疑上下文")}
                        disabled={isStreaming}
                      >
                        <Icon name="paperclip" size={15} />
                      </button>
                      <textarea
                        ref={textareaRef}
                        rows={1}
                        className="max-h-[120px] min-h-[32px] min-w-0 flex-1 resize-none border-0 bg-transparent py-1.5 text-[13.5px] leading-[1.5] text-ink outline-none placeholder:text-muted-light"
                        value={input}
                        onChange={(event) => setInput(event.target.value)}
                        onKeyDown={handleTextareaKeyDown}
                        placeholder="输入你的问题…"
                        aria-label="向伴学助手提问"
                      />
                      <motion.button
                        whileTap={{ scale: 0.92 }}
                        className="grid h-8 w-8 flex-none place-items-center rounded-[10px] border-0 bg-accent text-white transition-colors duration-150 hover:bg-accent-strong disabled:opacity-35"
                        type="submit"
                        disabled={!input.trim() || isStreaming}
                        aria-label="发送消息"
                      >
                        <Icon name="send" size={14} />
                      </motion.button>
                    </div>
                  </form>
                </div>
              </>
            )}
          </div>
        )}
      </aside>
    </>
  );
}
