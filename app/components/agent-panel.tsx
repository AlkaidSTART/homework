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
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const element = scrollRef.current;
    if (element) {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isStreaming, open]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim() || isStreaming) return;
    onSend(input);
    setInput("");
  };

  const contextInfo = VIEW_CONTEXT_TITLE[currentView];
  const prompts = QUICK_PROMPTS[currentView];

  return (
    <aside
      className={`relative z-[15] h-dvh min-w-0 overflow-hidden border-l bg-[#f2f4ee] transition-[padding,border-color,opacity] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
        open
          ? "border-[var(--line)] p-2.5 opacity-100"
          : "pointer-events-none border-transparent px-0 py-2.5 opacity-0"
      }`}
      aria-label="伴学助手"
      aria-hidden={!open}
      inert={!open}
    >
      <div className="flex h-full w-[348px] min-w-[348px] flex-col overflow-hidden rounded-[20px] border border-[var(--line)] bg-paper shadow-md">
        <header className="flex min-h-[64px] items-center justify-between border-b border-[var(--line)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <motion.span
              className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-forest text-lime shadow-[0_6px_14px_rgba(24,48,34,0.18)]"
              whileHover={{ rotate: 8, scale: 1.04 }}
              transition={SPRING_SNAPPY}
            >
              <Icon name="sparkles" size={18} />
            </motion.span>
            <div>
              <div className="flex items-center gap-2">
                <strong className="text-[14px] font-bold text-ink">伴学助手</strong>
                <span className="inline-flex items-center gap-[5px] text-[11px] font-semibold text-emerald before:h-[6px] before:w-[6px] before:rounded-full before:bg-emerald before:shadow-[0_0_0_3px_rgba(44,122,75,0.14)] before:content-['']">
                  {isStreaming ? "思考中" : "在线"}
                </span>
              </div>
              <p className="mt-px mb-0 text-[11px] text-muted-light">
                结合学情与资料实时解答
              </p>
            </div>
          </div>
          <div className="relative flex items-center gap-0.5">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-[9px] border-0 bg-transparent text-muted-light transition-colors duration-150 hover:bg-[#f0f3ec] hover:text-ink"
              aria-label="更多操作"
              title="更多操作"
              onClick={() => setMenuOpen((openMenu) => !openMenu)}
            >
              <Icon name="more" size={18} />
            </button>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-[9px] border-0 bg-transparent text-muted-light transition-colors duration-150 hover:bg-[#f0f3ec] hover:text-ink"
              aria-label="收起伴学助手"
              title="收起伴学助手 (⌘J)"
              onClick={() => {
                setMenuOpen(false);
                onCollapse();
              }}
            >
              <Icon name="panelRightClose" size={17} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -4 }}
                  transition={{ duration: 0.16 }}
                  className="absolute top-[36px] right-0 z-30 min-w-[156px] rounded-[12px] border border-[var(--line-strong)] bg-paper p-[5px] shadow-[0_14px_32px_rgba(15,26,19,0.14)]"
                >
                  <Link
                    href="/models"
                    className="flex w-full items-center gap-2 rounded-[9px] px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-[#edf5ef] hover:text-forest"
                    onClick={() => setMenuOpen(false)}
                  >
                    <Icon name="cpu" size={14} /> 大模型配置
                  </Link>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 rounded-[9px] border-0 bg-transparent px-2.5 py-2 text-left text-[12.5px] text-ink-soft transition-colors duration-150 hover:bg-[#edf5ef] hover:text-forest"
                    onClick={() => {
                      setMenuOpen(false);
                      onClear();
                    }}
                  >
                    <Icon name="trash" size={14} /> 清空当前会话
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </header>

        <div className="mx-3.5 mt-3 flex items-center gap-2.5 rounded-[12px] border border-[#e3eae1] bg-[#f6f9f4] px-3 py-2">
          <span className="grid h-7 w-7 flex-none place-items-center rounded-[8px] bg-[#e3f1e7] text-emerald">
            <Icon name="code" size={15} />
          </span>
          <div className="flex min-w-0 flex-1 flex-col">
            <small className="text-[10.5px] text-muted-light">当前上下文</small>
            <strong className="truncate text-[12.5px] font-semibold text-ink">
              {contextInfo.title}
            </strong>
          </div>
          <span className="rounded-[6px] bg-[#e8eee5] px-[6px] py-[2px] font-mono text-[10px] font-semibold text-muted">
            {contextInfo.step}
          </span>
        </div>

        <div
          className="min-h-0 flex-1 overflow-y-auto scroll-smooth px-3.5 pt-3.5 pb-4"
          ref={scrollRef}
        >
          <div className="mt-1 mb-4 flex items-center gap-2.5 before:h-px before:flex-1 before:bg-[#edf0e9] before:content-[''] after:h-px after:flex-1 after:bg-[#edf0e9] after:content-['']">
            <span className="whitespace-nowrap text-[10.5px] text-muted-light">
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
                  initial={{ opacity: 0, y: 10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
                >
                  {!isUser && (
                    <span className="mt-[2px] grid h-[26px] w-[26px] flex-[0_0_26px] place-items-center rounded-[8px] bg-[#e5f3e9] text-emerald">
                      <Icon name="sparkles" size={13} />
                    </span>
                  )}
                  <div
                    className={`flex min-w-0 max-w-[calc(100%-34px)] flex-col gap-1.5 ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`px-3.5 py-2.5 text-[13px] leading-[1.65] whitespace-pre-wrap [&_p]:m-0 [&_p]:mb-1.5 [&_p:last-child]:mb-0 ${
                        isUser
                          ? "rounded-[15px_5px_15px_15px] bg-forest text-[#f4f7f2] shadow-[0_4px_12px_-4px_rgba(24,48,34,0.2)]"
                          : "rounded-[5px_15px_15px_15px] bg-[#f4f6f1] text-ink"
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
                          <span className="inline-flex max-w-full items-center gap-1 rounded-[7px] border border-[#e0e6dc] bg-[#f7f9f5] px-2 py-0.5 text-[10.5px] font-medium text-muted">
                            <Icon name="cpu" size={11} />
                            <span className="truncate">{message.modelLabel}</span>
                          </span>
                        )}
                        {message.citation && (
                          <motion.button
                            whileHover={{ y: -1 }}
                            whileTap={{ scale: 0.98 }}
                            className="inline-flex max-w-full items-center gap-1 rounded-[7px] border border-[#d6e5da] bg-[#f3faf5] px-2 py-1 text-left text-[11px] font-medium text-emerald transition-colors duration-150 hover:border-[#b6d4be] hover:bg-[#e8f5ec]"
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
                            className={`rounded-[6px] border px-1.5 py-[2px] text-[10.5px] transition-all duration-150 ${
                              message.feedback === "helpful"
                                ? "border-[#c7dfc9] bg-[#ebf5ee] font-semibold text-emerald"
                                : "border-transparent bg-transparent text-muted-light hover:bg-[#eff2eb] hover:text-ink-soft"
                            }`}
                            onClick={() => onFeedback(message.id, "helpful")}
                          >
                            有帮助
                          </button>
                          <button
                            type="button"
                            className={`rounded-[6px] border px-1.5 py-[2px] text-[10.5px] transition-all duration-150 ${
                              message.feedback === "inaccurate"
                                ? "border-[#c7dfc9] bg-[#ebf5ee] font-semibold text-emerald"
                                : "border-transparent bg-transparent text-muted-light hover:bg-[#eff2eb] hover:text-ink-soft"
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
              <span className="mt-[2px] grid h-[26px] w-[26px] flex-[0_0_26px] place-items-center rounded-[8px] bg-[#e5f3e9] text-emerald">
                <Icon name="sparkles" size={13} />
              </span>
              <div
                className="flex items-center gap-[5px] rounded-[5px_15px_15px_15px] bg-[#f4f6f1] px-4 py-3"
                aria-label="伴学助手正在输入"
              >
                <i className="h-[6px] w-[6px] animate-[typing_1.1s_infinite_ease-in-out] rounded-full bg-emerald" />
                <i className="h-[6px] w-[6px] animate-[typing_1.1s_infinite_ease-in-out_150ms] rounded-full bg-emerald" />
                <i className="h-[6px] w-[6px] animate-[typing_1.1s_infinite_ease-in-out_300ms] rounded-full bg-emerald" />
              </div>
            </motion.div>
          )}
        </div>

        <div className="flex gap-1.5 overflow-x-auto border-t border-[#edf0e9] px-3.5 pt-2.5 pb-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {prompts.map((prompt) => (
            <motion.button
              key={prompt}
              type="button"
              className="flex min-h-[28px] flex-none items-center gap-1 rounded-full border border-[#dce4d9] bg-[#f9fbf7] px-2.5 text-[11.5px] font-medium whitespace-nowrap text-ink-soft transition-colors duration-150 hover:border-[#bdd4c2] hover:bg-[#edf6ef] hover:text-forest disabled:opacity-50"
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
          <div className="flex min-h-[44px] items-center gap-1 rounded-[13px] border border-[#d6ded4] bg-white py-1 pr-1.5 pl-2 shadow-[0_3px_12px_rgba(22,34,27,0.04)] transition-[border-color,box-shadow] duration-150 focus-within:border-emerald focus-within:shadow-[0_0_0_3px_rgba(44,122,75,0.12)]">
            <button
              type="button"
              className="grid h-7 w-7 flex-none place-items-center rounded-[7px] border-0 bg-transparent text-muted-light transition-colors duration-150 hover:bg-[#f0f3ec] hover:text-ink"
              aria-label="引用资料"
              title="查看并引用知识库资料"
              onClick={() => onSend("我想把资料库里的最新内容加入当前答疑上下文")}
              disabled={isStreaming}
            >
              <Icon name="paperclip" size={16} />
            </button>
            <input
              className="min-w-0 flex-1 border-0 bg-transparent text-[13px] text-ink outline-none placeholder:text-muted-light"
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
          <p className="mt-1.5 mb-0 flex items-center justify-center gap-1 text-center text-[10.5px] text-muted-light">
            <Icon name="sparkles" size={11} /> AI 生成内容仅供参考 · 重要结论请核对原文
          </p>
        </form>
      </div>
    </aside>
  );
}
