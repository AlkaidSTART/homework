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
      setLoadingChallenge(true);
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
          setError("题目加载失败，请点击换一题重试");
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
        setError(data.error ?? "结果不正确，请重试");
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
            className="w-full max-w-[392px] overflow-hidden rounded-[22px] border border-line-strong bg-paper text-ink shadow-md"
            initial={{ opacity: 0, scale: 0.96, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={SPRING_SNAPPY}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3 border-b border-line px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="grid h-9 w-9 flex-none place-items-center rounded-[11px] bg-mint text-emerald">
                  <Icon name="lock" size={16} />
                </span>
                <div>
                  <h2 id="human-auth-title" className="m-0 text-[15px] font-bold text-ink">
                    人机验证
                  </h2>
                  <p className="m-0 mt-0.5 text-[12px] text-muted">
                    完成验证后即可展开伴学助手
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

            <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
              {pendingPrompt && (
                <div className="flex items-center gap-2 rounded-[10px] border border-line bg-surface-subtle px-3 py-2 text-[12px] text-muted">
                  <Icon name="sparkles" size={13} className="flex-none text-emerald" />
                  <span className="truncate">验证后发送：「{pendingPrompt}」</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-3 rounded-[14px] border border-[var(--line-tint)] bg-surface-tint px-4 py-3.5">
                <span className="font-mono text-[24px] font-bold tracking-[0.04em] text-ink">
                  {loadingChallenge || !challenge ? "出题中…" : challenge.question}
                </span>
                <button
                  type="button"
                  onClick={requestNewChallenge}
                  disabled={loadingChallenge || verifying}
                  className="inline-flex h-8 flex-none items-center gap-1.5 rounded-[9px] border border-line bg-paper px-2.5 text-[12px] font-medium text-ink-soft transition-colors duration-150 hover:bg-surface-hover hover:text-ink disabled:opacity-50"
                  title="换一道题目"
                >
                  <Icon name="refresh" size={12} />
                  <span>换一题</span>
                </button>
              </div>

              <div className="flex items-center gap-2.5">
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
                  placeholder="输入计算结果"
                  aria-label="输入加法验证结果"
                  disabled={loadingChallenge || verifying}
                  className="h-10 min-w-0 flex-1 rounded-[11px] border border-line-strong bg-paper px-3.5 font-mono text-[15px] text-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:font-sans placeholder:text-[13px] placeholder:text-muted-light focus:border-emerald focus:shadow-[0_0_0_3px_color-mix(in_srgb,var(--emerald)_16%,transparent)]"
                />
                <button
                  type="submit"
                  className="button primary h-10 flex-none px-4"
                  disabled={loadingChallenge || verifying || !challenge || !answer.trim()}
                >
                  {verifying ? "验证中…" : "验证并展开"}
                </button>
              </div>

              {error && (
                <p
                  role="alert"
                  className="m-0 flex items-center gap-1.5 text-[12px] font-medium text-red"
                >
                  <Icon name="alert" size={13} className="flex-none" />
                  <span>{error}</span>
                </p>
              )}
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
