"use client";

import { type FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { SPRING_SNAPPY } from "./motion-primitives";
import { Icon } from "./ui-icon";

interface ChallengeState {
  a: number;
  b: number;
  question: string;
  challengeToken: string;
  expiresAt: number;
}

export function HumanAuthDialog({
  open,
  pendingPrompt,
  onVerified,
  onClose,
}: {
  open: boolean;
  pendingPrompt?: string | null;
  onVerified: (humanToken: string, expiresAt: number) => void;
  onClose: () => void;
}) {
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);
  const [answer, setAnswer] = useState("");
  const [loadingChallenge, setLoadingChallenge] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const requestNewChallenge = useCallback(() => {
    setLoadingChallenge(true);
    setError(null);
    setAnswer("");
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!open) return;
    let active = true;

    const loadChallenge = async () => {
      try {
        const res = await fetch("/api/chat/challenge", { cache: "no-store" });
        if (!res.ok) {
          throw new Error("获取验证题目失败");
        }
        const data = (await res.json()) as ChallengeState;
        if (active) {
          setChallenge(data);
          setError(null);
          setAnswer("");
          setLoadingChallenge(false);
        }
      } catch {
        if (active) {
          setError("获取加法验证题失败，请点击换一题重试");
          setLoadingChallenge(false);
        }
      }
    };

    void loadChallenge();
    return () => {
      active = false;
    };
  }, [open, refreshTick]);

  useEffect(() => {
    if (open && challenge && !loadingChallenge) {
      inputRef.current?.focus();
    }
  }, [open, challenge, loadingChallenge]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!challenge || verifying) return;

    const trimmed = answer.trim();
    if (!trimmed) {
      setError("请输入计算结果");
      inputRef.current?.focus();
      return;
    }

    setVerifying(true);
    setError(null);

    try {
      const res = await fetch("/api/chat/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          challengeToken: challenge.challengeToken,
          answer: trimmed,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        humanToken?: string;
        expiresAt?: number;
        error?: string;
        expired?: boolean;
      };

      if (!res.ok || !data.ok || !data.humanToken || !data.expiresAt) {
        setError(data.error ?? "验证未通过，请重新计算");
        if (data.expired) {
          requestNewChallenge();
        } else {
          setAnswer("");
          inputRef.current?.focus();
        }
        return;
      }

      onVerified(data.humanToken, data.expiresAt);
    } catch {
      setError("网络异常，请稍后重试");
    } finally {
      setVerifying(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[70] grid place-items-center bg-[var(--backdrop)] p-4 sm:p-6 backdrop-blur-[8px]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="human-auth-title"
            className="w-full max-w-[420px] overflow-hidden rounded-[22px] border border-line-strong bg-paper text-ink shadow-md"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_SNAPPY}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line px-5 pt-5 pb-4">
              <div className="flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-mint text-emerald">
                  <Icon name="lock" size={17} />
                </span>
                <div>
                  <h2
                    id="human-auth-title"
                    className="m-0 text-[15.5px] font-bold text-ink"
                  >
                    人机验证 · 防 AI 盗刷
                  </h2>
                  <p className="mt-1 mb-0 text-[12.5px] leading-[1.5] text-muted">
                    调用伴学智能体前，请先完成下方简单加法题以确认你是人类。
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="tiny-icon-button"
                onClick={onClose}
                aria-label="关闭人机验证"
              >
                <Icon name="x" size={15} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="px-5 py-4">
              {pendingPrompt && (
                <div className="mb-3.5 flex items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-[12px] text-muted">
                  <Icon name="sparkles" size={13} className="flex-none text-emerald" />
                  <span className="truncate">
                    验证后将自动发送：「{pendingPrompt}」
                  </span>
                </div>
              )}

              <div className="mb-3.5 flex items-center justify-between gap-3 rounded-[14px] border border-[var(--line-tint)] bg-surface-tint px-4 py-3.5">
                <div className="min-w-0">
                  <span className="block text-[11px] font-semibold tracking-[0.04em] text-muted">
                    请计算以下加法结果
                  </span>
                  <div className="mt-1 font-mono text-[24px] font-bold tracking-[0.04em] text-ink">
                    {loadingChallenge || !challenge ? "加载题目中…" : challenge.question}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={requestNewChallenge}
                  disabled={loadingChallenge || verifying}
                  className="inline-flex h-9 flex-none items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[12px] font-medium text-ink-soft transition-colors duration-150 hover:bg-surface-hover hover:text-ink disabled:opacity-50"
                  title="换一道加法题"
                >
                  <Icon name="refresh" size={13} />
                  <span>换一题</span>
                </button>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[12px] font-semibold text-ink-soft">
                  输入答案
                </span>
                <input
                  ref={inputRef}
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9-]*"
                  autoComplete="off"
                  value={answer}
                  onChange={(event) => {
                    setAnswer(event.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="请输入计算结果（数字）"
                  disabled={loadingChallenge || verifying}
                  className="w-full rounded-[12px] border border-line-strong bg-paper px-3.5 py-2.5 font-mono text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:font-sans placeholder:text-[13px] placeholder:text-muted-light focus:border-emerald focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--emerald)_16%,transparent)]"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="mt-2.5 mb-0 flex items-center gap-1.5 text-[12px] font-medium text-red"
                >
                  <Icon name="alert" size={13} />
                  <span>{error}</span>
                </p>
              )}

              <div className="mt-4 flex items-center justify-end gap-2">
                <button
                  type="button"
                  className="button secondary compact"
                  onClick={onClose}
                  disabled={verifying}
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="button primary compact"
                  disabled={loadingChallenge || verifying || !challenge || !answer.trim()}
                >
                  {verifying ? "验证中…" : "验证并继续"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
