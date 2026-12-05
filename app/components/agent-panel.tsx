"use client";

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
};

const VIEW_CONTEXT_TITLE: Record<ViewId, { title: string; step: string }> = {
  today: { title: "Spring Boot · 依赖注入", step: "03 / 06" },
  plan: { title: "第 49 周 · 动态计划", step: "PLAN" },
  diagnosis: { title: "掌握图谱 · 证据链", step: "MAP" },
  tutor: { title: "构造器注入 · 分步辅导", step: "LESSON" },
  library: { title: "知识库 · 原文引用索引", step: "RAG" },
  assessment: { title: "自适应测评 · 实时诊断", step: "CHECK" },
  report: { title: "第 49 周 · 进展复盘", step: "WEEK 49" },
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
      className={`agent-column ${open ? "is-open" : "is-collapsed"}`}
      aria-label="伴学助手"
      aria-hidden={!open}
      inert={!open}
    >
      <div className="agent-shell">
        <header className="agent-head">
          <div className="agent-identity">
            <motion.span
              className="agent-logo"
              whileHover={{ rotate: 8, scale: 1.04 }}
              transition={SPRING_SNAPPY}
            >
              <Icon name="sparkles" size={20} />
            </motion.span>
            <div>
              <div className="agent-name-line">
                <strong>伴学助手</strong>
                <span className="online-dot">{isStreaming ? "思考中" : "在线"}</span>
              </div>
              <p>随时结合学情与资料为你解答</p>
            </div>
          </div>
          <div className="agent-head-actions" style={{ position: "relative" }}>
            <button
              type="button"
              aria-label="更多操作"
              title="更多操作"
              onClick={() => setMenuOpen((openMenu) => !openMenu)}
            >
              <Icon name="more" size={19} />
            </button>
            <button
              type="button"
              aria-label="收起伴学助手"
              title="收起伴学助手 (⌘J)"
              onClick={() => {
                setMenuOpen(false);
                onCollapse();
              }}
            >
              <Icon name="panelRightClose" size={18} />
            </button>
            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.94, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.94, y: -4 }}
                  transition={{ duration: 0.16 }}
                  style={{
                    position: "absolute",
                    top: 38,
                    right: 0,
                    zIndex: 30,
                    minWidth: 144,
                    padding: 6,
                    borderRadius: 12,
                    border: "1px solid var(--line-strong)",
                    background: "#fcfdf9",
                    boxShadow: "0 14px 32px rgba(15, 26, 19, 0.16)",
                  }}
                >
                  <button
                    type="button"
                    className="command-item"
                    style={{ fontSize: 12.5, padding: "8px 10px" }}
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

        <div className="agent-context">
          <span className="context-icon">
            <Icon name="code" size={16} />
          </span>
          <div>
            <small>当前学习上下文</small>
            <strong>{contextInfo.title}</strong>
          </div>
          <span className="context-page">{contextInfo.step}</span>
        </div>

        <div className="agent-thread" ref={scrollRef}>
          <div className="thread-date">
            <span>今天 · 实时学情同步</span>
          </div>
          <AnimatePresence initial={false}>
            {messages.map((message) => (
              <motion.div
                key={message.id}
                className={`agent-message ${message.role}`}
                initial={{ opacity: 0, y: 10, scale: 0.98 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
              >
                {message.role === "assistant" && (
                  <span className="agent-mini-avatar">
                    <Icon name="sparkles" size={14} />
                  </span>
                )}
                <div className="message-stack">
                  <div className="message-bubble">
                    {message.body.split("\n").map((line, index) =>
                      line ? (
                        <p key={`${message.id}-${index}`}>{line}</p>
                      ) : (
                        <br key={`${message.id}-br-${index}`} />
                      ),
                    )}
                  </div>
                  {message.role === "assistant" && message.body.length > 0 && (
                    <div className="message-meta-row">
                      {message.citation && (
                        <motion.button
                          whileHover={{ y: -1 }}
                          whileTap={{ scale: 0.98 }}
                          className="citation-chip"
                          type="button"
                          onClick={() => onOpenCitation(message.citationMaterialId)}
                        >
                          <Icon name="bookOpen" size={13} />
                          <span>{message.citation}</span>
                          <Icon name="external" size={11} />
                        </motion.button>
                      )}
                      <div className="feedback-pills">
                        <button
                          type="button"
                          className={message.feedback === "helpful" ? "active" : ""}
                          onClick={() => onFeedback(message.id, "helpful")}
                        >
                          有帮助
                        </button>
                        <button
                          type="button"
                          className={message.feedback === "inaccurate" ? "active" : ""}
                          onClick={() => onFeedback(message.id, "inaccurate")}
                        >
                          不准确
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>

          {isStreaming && messages[messages.length - 1]?.role !== "assistant" && (
            <motion.div
              className="agent-message assistant"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <span className="agent-mini-avatar">
                <Icon name="sparkles" size={14} />
              </span>
              <div className="typing-bubble" aria-label="伴学助手正在输入">
                <i />
                <i />
                <i />
              </div>
            </motion.div>
          )}
        </div>

        <div className="agent-quick-prompts">
          {prompts.map((prompt) => (
            <motion.button
              key={prompt}
              type="button"
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onSend(prompt)}
              disabled={isStreaming}
            >
              {prompt}
              <Icon name="arrowUpRight" size={12} />
            </motion.button>
          ))}
        </div>

        <form className="agent-composer" onSubmit={submit}>
          <div className="composer-box">
            <button
              type="button"
              className="composer-tool"
              aria-label="引用资料"
              title="查看并引用知识库资料"
              onClick={() => onSend("我想把资料库里的最新内容加入当前答疑上下文")}
              disabled={isStreaming}
            >
              <Icon name="paperclip" size={17} />
            </button>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="接着问，或让我调整计划…"
              aria-label="向伴学助手提问"
            />
            <motion.button
              whileTap={{ scale: 0.92 }}
              className="send-button"
              type="submit"
              disabled={!input.trim() || isStreaming}
              aria-label="发送消息"
            >
              <Icon name="send" size={16} />
            </motion.button>
          </div>
          <p className="agent-disclaimer">
            <Icon name="sparkles" size={11} /> AI 生成内容仅供参考 · 重要结论请核对原文引用
          </p>
        </form>
      </div>
    </aside>
  );
}
