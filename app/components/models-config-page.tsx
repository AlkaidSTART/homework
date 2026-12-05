"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  LLM_PRESETS,
  LLM_PROVIDER_META,
  type LLMModelConfigPublic,
  type LLMProviderPreset,
  type LLMProviderType,
  type LLMRoutingMode,
  type LLMRoutingSettings,
  type LLMStorePublicPayload,
} from "@/lib/llm-types";
import { SPRING_SNAPPY, staggerContainer, staggerItem } from "./motion-primitives";
import { Icon } from "./ui-icon";

const ROUTING_MODE_OPTIONS: {
  id: LLMRoutingMode;
  title: string;
  badge: string;
  description: string;
}[] = [
  {
    id: "llm-first",
    title: "大模型优先（智能体兜底）",
    badge: "Vercel AI SDK",
    description: "优先调用已激活的自定义大模型；若接口超时或异常，自动回退至备用模型或内置智能体。",
  },
  {
    id: "agent-with-fallback",
    title: "智能体优先（大模型备用）",
    badge: "默认",
    description: "日常由内置伴学智能体驱动；当智能体不可用或手动指定时，平滑切换至下方已配置大模型。",
  },
  {
    id: "agent-only",
    title: "仅使用内置智能体",
    badge: "离线模式",
    description: "不发起任何外部大模型请求，完全使用本地学习引擎生成讲解与建议。",
  },
];

const FIELD_INPUT_CLASS = "field-input";

interface ModelFormState {
  id: string | null;
  name: string;
  provider: LLMProviderType;
  modelId: string;
  apiKey: string;
  hasExistingKey: boolean;
  clearApiKey: boolean;
  baseURL: string;
  temperature: number;
  maxOutputTokens: number;
  systemPrompt: string;
  enabled: boolean;
  setAsActive: boolean;
}

function createEmptyForm(preset?: LLMProviderPreset): ModelFormState {
  if (preset) {
    return {
      id: null,
      name: preset.label,
      provider: preset.provider,
      modelId: preset.modelId,
      apiKey: "",
      hasExistingKey: false,
      clearApiKey: false,
      baseURL: preset.baseURL ?? "",
      temperature: 0.7,
      maxOutputTokens: 2048,
      systemPrompt: "",
      enabled: true,
      setAsActive: true,
    };
  }
  return {
    id: null,
    name: "",
    provider: "openai-compatible",
    modelId: "",
    apiKey: "",
    hasExistingKey: false,
    clearApiKey: false,
    baseURL: "https://api.deepseek.com/v1",
    temperature: 0.7,
    maxOutputTokens: 2048,
    systemPrompt: "",
    enabled: true,
    setAsActive: true,
  };
}

function modelToForm(model: LLMModelConfigPublic): ModelFormState {
  return {
    id: model.id,
    name: model.name,
    provider: model.provider,
    modelId: model.modelId,
    apiKey: "",
    hasExistingKey: model.hasApiKey,
    clearApiKey: false,
    baseURL: model.baseURL ?? "",
    temperature: model.temperature,
    maxOutputTokens: model.maxOutputTokens,
    systemPrompt: model.systemPrompt ?? "",
    enabled: model.enabled,
    setAsActive: false,
  };
}

export function ModelsConfigPage() {
  const [settings, setSettings] = useState<LLMRoutingSettings>({
    mode: "agent-with-fallback",
    activeModelId: null,
    fallbackModelId: null,
  });
  const [models, setModels] = useState<LLMModelConfigPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingRouting, setSavingRouting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<ModelFormState>(() => createEmptyForm());
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftTesting, setDraftTesting] = useState(false);
  const [draftTestResult, setDraftTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    message: string;
  } | null>(null);

  // Quick playground state
  const [playgroundModelId, setPlaygroundModelId] = useState("");
  const [playgroundPrompt, setPlaygroundPrompt] = useState(
    "用一句话解释为什么 Spring 推荐构造器注入而不是字段注入。",
  );
  const [playgroundRunning, setPlaygroundRunning] = useState(false);
  const [playgroundOutput, setPlaygroundOutput] = useState<{
    ok: boolean;
    latencyMs: number;
    text: string;
  } | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (!modalOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen]);

  const applyPayload = useCallback((payload: LLMStorePublicPayload) => {
    setSettings(payload.settings);
    setModels(payload.models);
    setPlaygroundModelId((prev) => {
      if (prev && payload.models.some((m) => m.id === prev)) return prev;
      return payload.settings.activeModelId ?? payload.models[0]?.id ?? "";
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/models", { cache: "no-store" });
        if (!res.ok) throw new Error("无法加载大模型配置");
        const data = (await res.json()) as LLMStorePublicPayload;
        if (!cancelled) {
          applyPayload(data);
        }
      } catch (err) {
        if (!cancelled) {
          showToast(err instanceof Error ? err.message : "加载失败");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [applyPayload, showToast]);

  const enabledModels = useMemo(() => models.filter((m) => m.enabled), [models]);
  const activeModel = useMemo(
    () => models.find((m) => m.id === settings.activeModelId) ?? null,
    [models, settings.activeModelId],
  );

  const updateRouting = async (patch: Partial<LLMRoutingSettings>) => {
    setSavingRouting(true);
    try {
      const res = await fetch("/api/models", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = (await res.json()) as LLMStorePublicPayload & { error?: string };
      if (!res.ok) {
        showToast(data.error ?? "更新策略失败");
        return;
      }
      applyPayload(data);
      showToast("调用策略已更新");
    } finally {
      setSavingRouting(false);
    }
  };

  const openCreateModal = (preset?: LLMProviderPreset) => {
    setForm(createEmptyForm(preset));
    setShowKey(false);
    setDraftTestResult(null);
    setModalOpen(true);
  };

  const openEditModal = (model: LLMModelConfigPublic) => {
    setForm(modelToForm(model));
    setShowKey(false);
    setDraftTestResult(null);
    setModalOpen(true);
  };

  const handleSaveModel = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setSubmitting(true);
    try {
      const isEdit = Boolean(form.id);
      const url = isEdit ? `/api/models/${form.id}` : "/api/models";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          provider: form.provider,
          modelId: form.modelId,
          apiKey: form.apiKey,
          clearApiKey: form.clearApiKey,
          baseURL: form.baseURL,
          temperature: form.temperature,
          maxOutputTokens: form.maxOutputTokens,
          systemPrompt: form.systemPrompt,
          enabled: form.enabled,
          setAsActive: form.setAsActive,
        }),
      });
      const data = (await res.json()) as LLMStorePublicPayload & { error?: string };
      if (!res.ok) {
        showToast(data.error ?? "保存模型配置失败");
        return;
      }
      applyPayload(data);
      setModalOpen(false);
      showToast(isEdit ? "模型配置已更新" : "已新增大模型配置");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestDraft = async () => {
    if (draftTesting) return;
    setDraftTesting(true);
    setDraftTestResult(null);
    try {
      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: form.id ?? undefined,
          draft: {
            name: form.name,
            provider: form.provider,
            modelId: form.modelId,
            apiKey: form.clearApiKey ? "" : form.apiKey,
            baseURL: form.baseURL,
            temperature: form.temperature,
            maxOutputTokens: form.maxOutputTokens,
          },
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
        store?: LLMStorePublicPayload;
      };
      if (data.store) {
        applyPayload(data.store);
      }
      setDraftTestResult({
        ok: data.ok,
        latencyMs: data.latencyMs,
        message: data.ok ? (data.reply ?? "连接成功") : (data.error ?? "测试失败"),
      });
    } catch {
      setDraftTestResult({
        ok: false,
        latencyMs: 0,
        message: "无法发送测试请求",
      });
    } finally {
      setDraftTesting(false);
    }
  };

  const handleTestModel = async (id: string) => {
    setTestingId(id);
    try {
      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
        store?: LLMStorePublicPayload;
      };
      if (data.store) {
        applyPayload(data.store);
      }
      showToast(
        data.ok
          ? `连通测试成功（${data.latencyMs}ms）`
          : `测试失败：${data.error ?? "请检查配置"}`,
      );
    } finally {
      setTestingId(null);
    }
  };

  const handleToggleEnabled = async (model: LLMModelConfigPublic) => {
    const res = await fetch(`/api/models/${model.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !model.enabled }),
    });
    const data = (await res.json()) as LLMStorePublicPayload & { error?: string };
    if (!res.ok) {
      showToast(data.error ?? "更新状态失败");
      return;
    }
    applyPayload(data);
    showToast(!model.enabled ? `已启用「${model.name}」` : `已停用「${model.name}」`);
  };

  const handleDeleteModel = async (model: LLMModelConfigPublic) => {
    const res = await fetch(`/api/models/${model.id}`, { method: "DELETE" });
    const data = (await res.json()) as LLMStorePublicPayload & { error?: string };
    if (!res.ok) {
      showToast(data.error ?? "删除失败");
      return;
    }
    applyPayload(data);
    showToast(`已删除「${model.name}」`);
  };

  const handlePlaygroundRun = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!playgroundModelId || !playgroundPrompt.trim() || playgroundRunning) return;
    setPlaygroundRunning(true);
    setPlaygroundOutput(null);
    try {
      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: playgroundModelId,
          prompt: playgroundPrompt.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
        store?: LLMStorePublicPayload;
      };
      if (data.store) applyPayload(data.store);
      setPlaygroundOutput({
        ok: data.ok,
        latencyMs: data.latencyMs,
        text: data.ok ? (data.reply ?? "") : (data.error ?? "调用失败"),
      });
    } finally {
      setPlaygroundRunning(false);
    }
  };

  const providerMeta = LLM_PROVIDER_META[form.provider];

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-canvas text-ink">
      <header className="surface-glass relative z-20 flex h-14 flex-[0_0_56px] items-center justify-between border-b border-line px-4 sm:px-7">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="inline-flex h-[34px] items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[12.5px] font-semibold text-ink-soft shadow-xs transition-colors duration-150 hover:border-line-strong hover:text-ink"
          >
            <Icon name="arrowLeft" size={14} />
            <span>返回学习工作台</span>
          </Link>
          <span className="hidden h-4 w-px bg-line sm:inline-block" />
          <div className="hidden items-center gap-2 text-[13px] text-muted sm:flex">
            <span>系统配置</span>
            <span className="opacity-55">
              <Icon name="chevronRight" size={13} />
            </span>
            <strong className="font-semibold text-ink">大模型配置</strong>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="status-chip complete hidden sm:inline-flex">
            <Icon name="zap" size={13} />
            <span>Vercel AI SDK</span>
          </span>
          <button
            type="button"
            className="button primary compact"
            onClick={() => openCreateModal()}
          >
            <Icon name="plus" size={15} />
            <span>新增模型</span>
          </button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth">
        <div className="page-content flex flex-col gap-6">
          {/* Hero Banner */}
          <section className="relative overflow-hidden rounded-[22px] bg-[linear-gradient(135deg,#183022_0%,#22422f_58%,#2a5139_100%)] p-7 text-[#f4f8f0] shadow-forest">
            <div
              className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(199,238,122,0.22),transparent_70%)]"
              aria-hidden="true"
            />
            <div className="relative z-[1] flex flex-wrap items-start justify-between gap-6">
              <div className="max-w-[640px]">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-[11.5px] font-semibold text-lime">
                  <Icon name="cpu" size={13} />
                  <span>自定义大模型与容灾路由 · Powered by Vercel AI SDK</span>
                </div>
                <h1 className="m-0 text-[26px] leading-[1.25] font-bold tracking-[-0.02em]">
                  大模型配置中心
                </h1>
                <p className="mt-2.5 mb-0 text-[13.5px] leading-[1.65] text-white/80">
                  统一管理 Vercel AI Gateway、OpenAI、Anthropic Claude、Google Gemini
                  以及任意 OpenAI 兼容端点（DeepSeek、通义千问、Ollama 等）。当内置智能体不可用或需要直连大模型时，系统可自动通过
                  Vercel AI SDK 发起流式调用与主备回退。
                </p>
              </div>

              <div className="flex min-w-[230px] flex-col gap-2 rounded-[16px] border border-white/12 bg-white/8 p-4 backdrop-blur-[8px]">
                <span className="text-[11px] font-semibold tracking-[0.06em] text-white/65 uppercase">
                  当前激活状态
                </span>
                <div className="flex items-baseline gap-2">
                  <strong className="font-serif text-[28px] leading-none font-normal text-lime tabular-nums">
                    {enabledModels.length}
                  </strong>
                  <span className="text-[12.5px] text-white/75">
                    / {models.length} 个模型已启用
                  </span>
                </div>
                <p className="m-0 truncate text-[12px] text-white/80">
                  主模型：
                  {activeModel ? `${activeModel.name} (${activeModel.modelId})` : "未指定"}
                </p>
              </div>
            </div>
          </section>

          {/* Routing Strategy Card */}
          <section className="card p-6">
            <div className="card-heading mb-4">
              <div>
                <span className="section-kicker">Routing Policy</span>
                <h3>智能体与大模型调用策略</h3>
              </div>
              {savingRouting && (
                <span className="text-[12px] font-medium text-emerald">正在保存…</span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {ROUTING_MODE_OPTIONS.map((option) => {
                const selected = settings.mode === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => void updateRouting({ mode: option.id })}
                    className={`flex flex-col items-start rounded-[14px] border p-4 text-left transition-all duration-150 ${
                      selected
                        ? "border-emerald bg-surface-tint shadow-xs"
                        : "border-line bg-surface-subtle hover:border-line-strong hover:bg-paper"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-2">
                      <span className="text-[13.5px] font-bold text-ink">{option.title}</span>
                      <span
                        className={`rounded-[6px] px-2 py-[2px] text-[11px] font-semibold ${
                          selected
                            ? "bg-forest text-lime"
                            : "bg-surface-hover text-muted"
                        }`}
                      >
                        {option.badge}
                      </span>
                    </div>
                    <p className="mt-2 mb-0 text-[12.5px] leading-[1.6] text-muted">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-4 border-t border-[var(--line)] pt-5 md:grid-cols-2">
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-ink-soft">
                  主调用模型（Active Model）
                </span>
                <select
                  className={FIELD_INPUT_CLASS}
                  value={settings.activeModelId ?? ""}
                  onChange={(e) =>
                    void updateRouting({ activeModelId: e.target.value || null })
                  }
                >
                  <option value="">不指定（仅使用内置智能体）</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} · {m.modelId}
                      {!m.enabled ? "（已停用，选择将自动启用）" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-semibold text-ink-soft">
                  备用回退模型（Fallback Model，可选）
                </span>
                <select
                  className={FIELD_INPUT_CLASS}
                  value={settings.fallbackModelId ?? ""}
                  onChange={(e) =>
                    void updateRouting({ fallbackModelId: e.target.value || null })
                  }
                >
                  <option value="">无备用模型（直接回退内置智能体）</option>
                  {models
                    .filter((m) => m.id !== settings.activeModelId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.modelId}
                        {!m.enabled ? "（已停用）" : ""}
                      </option>
                    ))}
                </select>
              </label>
            </div>
          </section>

          {/* Configured Models List */}
          <section className="card p-6">
            <div className="card-heading mb-4">
              <div>
                <span className="section-kicker">Configured Providers</span>
                <h3>已配置的大模型列表</h3>
              </div>
              <button
                type="button"
                className="button secondary compact"
                onClick={() => openCreateModal()}
              >
                <Icon name="plus" size={14} />
                <span>自定义模型</span>
              </button>
            </div>

            {loading ? (
              <div className="flex flex-col gap-3">
                <div className="skeleton-shimmer h-[92px]" />
                <div className="skeleton-shimmer h-[92px]" />
              </div>
            ) : models.length === 0 ? (
              <div className="rounded-[14px] border border-dashed border-[var(--line-strong)] bg-[#fbfcf9] p-8 text-center">
                <p className="m-0 text-[14px] font-semibold text-ink">
                  还没有配置任何自定义大模型
                </p>
                <p className="mt-1.5 mb-4 text-[12.5px] text-muted">
                  点击下方快速预设或“新增模型”，填入 API Key 与模型 ID 即可接入 Vercel AI SDK。
                </p>
                <button
                  type="button"
                  className="button primary compact"
                  onClick={() => openCreateModal()}
                >
                  <Icon name="plus" size={14} /> 立即添加第一个模型
                </button>
              </div>
            ) : (
              <motion.div
                className="flex flex-col gap-3"
                variants={staggerContainer}
                initial="hidden"
                animate="show"
              >
                {models.map((model) => {
                  const isActive = settings.activeModelId === model.id;
                  const isFallback = settings.fallbackModelId === model.id;
                  const meta = LLM_PROVIDER_META[model.provider];
                  const isTesting = testingId === model.id;

                  return (
                    <motion.div
                      key={model.id}
                      variants={staggerItem}
                      className={`rounded-[15px] border p-4 transition-colors ${
                        isActive
                          ? "border-[var(--line-tint)] bg-surface-tint"
                          : "border-line bg-surface-subtle hover:border-line-strong"
                      }`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="text-[14.5px] font-bold text-ink">
                              {model.name}
                            </strong>
                            <span className="rounded-[6px] border border-line bg-paper px-2 py-[2px] text-[11px] font-semibold text-ink-soft">
                              {meta.label}
                            </span>
                            {isActive && (
                              <span className="rounded-[6px] bg-forest px-2 py-[2px] text-[11px] font-bold text-lime">
                                当前主模型
                              </span>
                            )}
                            {isFallback && (
                              <span className="rounded-[6px] bg-[var(--amber-bg)] px-2 py-[2px] text-[11px] font-bold text-amber">
                                备用模型
                              </span>
                            )}
                            {!model.enabled && (
                              <span className="rounded-[6px] bg-surface-hover px-2 py-[2px] text-[11px] font-semibold text-muted">
                                已停用
                              </span>
                            )}
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
                            <span className="inline-flex items-center gap-1 font-mono text-[12px] text-ink-soft">
                              <Icon name="cpu" size={13} />
                              {model.modelId}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Icon name="key" size={13} />
                              {model.hasApiKey
                                ? `密钥 ${model.apiKeyPreview}`
                                : `环境变量 / 无密钥 (${meta.envVar})`}
                            </span>
                            <span className="inline-flex items-center gap-1 font-mono text-[11.5px]">
                              T={model.temperature} · Max={model.maxOutputTokens}
                            </span>
                          </div>

                          {model.baseURL && (
                            <p className="mt-1 mb-0 truncate font-mono text-[11.5px] text-muted">
                              Endpoint: {model.baseURL}
                            </p>
                          )}

                          {model.lastTestStatus && model.lastTestStatus !== "idle" && (
                            <div
                              className={`mt-2.5 inline-flex max-w-full items-center gap-1.5 rounded-[8px] px-2.5 py-1 text-[12px] ${
                                model.lastTestStatus === "ok"
                                  ? "border border-[var(--line-tint)] bg-surface-tint text-emerald"
                                  : "border border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                              }`}
                            >
                              <Icon
                                name={model.lastTestStatus === "ok" ? "checkCircle" : "alert"}
                                size={13}
                              />
                              <span className="truncate">
                                {model.lastTestStatus === "ok"
                                  ? `连通正常 · ${model.lastTestLatencyMs ?? 0}ms · ${model.lastTestMessage ?? ""}`
                                  : `测试失败 · ${model.lastTestMessage ?? ""}`}
                              </span>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          {!isActive && (
                            <button
                              type="button"
                              className="button secondary compact"
                              onClick={() => void updateRouting({ activeModelId: model.id })}
                            >
                              设为主模型
                            </button>
                          )}
                          <button
                            type="button"
                            className="button secondary compact"
                            disabled={isTesting}
                            onClick={() => void handleTestModel(model.id)}
                          >
                            <Icon
                              name="refresh"
                              size={13}
                              className={isTesting ? "animate-spin" : undefined}
                            />
                            <span>{isTesting ? "测试中…" : "测试连通"}</span>
                          </button>
                          <button
                            type="button"
                            className="button ghost compact"
                            onClick={() => void handleToggleEnabled(model)}
                          >
                            {model.enabled ? "停用" : "启用"}
                          </button>
                          <button
                            type="button"
                            className="tiny-icon-button"
                            title="编辑模型配置"
                            aria-label={`编辑 ${model.name}`}
                            onClick={() => openEditModal(model)}
                          >
                            <Icon name="pencil" size={14} />
                          </button>
                          {confirmDeleteId === model.id ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                className="button secondary compact !min-h-[30px] !px-2 !text-[11.5px]"
                                onClick={() => setConfirmDeleteId(null)}
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                className="button danger compact !min-h-[30px] !px-2.5 !text-[11.5px]"
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void handleDeleteModel(model);
                                }}
                              >
                                确认删除
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              className="delete-task-btn"
                              title="删除模型配置"
                              aria-label={`删除 ${model.name}`}
                              onClick={() => setConfirmDeleteId(model.id)}
                            >
                              <Icon name="trash" size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </motion.div>
            )}
          </section>

          {/* Quick Presets */}
          <section className="card p-6">
            <div className="card-heading mb-4">
              <div>
                <span className="section-kicker">Quick Presets</span>
                <h3>一键添加常用大模型预设</h3>
              </div>
              <span className="text-[12px] text-muted">
                点击预设自动填充 Provider 与推荐端点
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {LLM_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => openCreateModal(preset)}
                  className="group flex flex-col items-start rounded-[14px] border border-line bg-surface-subtle p-4 text-left transition-all duration-150 hover:border-[var(--line-tint)] hover:bg-surface-tint"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <strong className="text-[13.5px] font-bold text-ink">
                      {preset.label}
                    </strong>
                    <span className="rounded-[6px] bg-mint px-2 py-[2px] text-[11px] font-semibold text-emerald">
                      {preset.badge}
                    </span>
                  </div>
                  <p className="mt-1.5 mb-2.5 text-[12px] leading-[1.55] text-muted">
                    {preset.description}
                  </p>
                  <div className="mt-auto flex w-full items-center justify-between text-[11.5px] text-muted">
                    <span className="truncate font-mono">{preset.modelId}</span>
                    <span className="inline-flex items-center gap-0.5 font-semibold text-emerald">
                      配置 <Icon name="arrowUpRight" size={12} />
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* Quick Playground */}
          <section className="card p-6">
            <div className="card-heading mb-4">
              <div>
                <span className="section-kicker">Live Verification</span>
                <h3>快速调用验证（Vercel AI SDK）</h3>
              </div>
            </div>

            <form className="flex flex-col gap-3" onSubmit={handlePlaygroundRun}>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-[260px_1fr_auto]">
                <select
                  className={FIELD_INPUT_CLASS}
                  value={playgroundModelId}
                  onChange={(e) => setPlaygroundModelId(e.target.value)}
                  disabled={models.length === 0}
                >
                  {models.length === 0 ? (
                    <option value="">请先添加模型</option>
                  ) : (
                    models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.modelId})
                      </option>
                    ))
                  )}
                </select>
                <input
                  className={FIELD_INPUT_CLASS}
                  value={playgroundPrompt}
                  onChange={(e) => setPlaygroundPrompt(e.target.value)}
                  placeholder="输入测试提示词，验证大模型实际响应…"
                />
                <button
                  type="submit"
                  className="button primary compact"
                  disabled={!playgroundModelId || !playgroundPrompt.trim() || playgroundRunning}
                >
                  <Icon name="send" size={14} />
                  <span>{playgroundRunning ? "调用中…" : "发送测试"}</span>
                </button>
              </div>
            </form>

            {playgroundOutput && (
              <div
                className={`mt-4 rounded-[12px] border p-4 text-[13px] leading-[1.65] whitespace-pre-wrap ${
                  playgroundOutput.ok
                    ? "border-[var(--line-tint)] bg-surface-tint text-ink"
                    : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                }`}
              >
                <div className="mb-1.5 flex items-center justify-between text-[11.5px] font-semibold">
                  <span>{playgroundOutput.ok ? "模型返回结果" : "调用异常"}</span>
                  <span className="font-mono opacity-80">{playgroundOutput.latencyMs}ms</span>
                </div>
                <p className="m-0">{playgroundOutput.text}</p>
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Create / Edit Model Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            className="fixed inset-0 z-[60] grid place-items-center bg-[rgba(15,26,19,0.42)] p-6 backdrop-blur-[8px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setModalOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-labelledby="model-modal-title"
              className="flex max-h-[90dvh] w-full max-w-[560px] flex-col overflow-hidden rounded-[22px] border border-line-strong bg-paper shadow-md"
              initial={{ opacity: 0, scale: 0.96, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: -6 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-line px-6 py-4">
                <div>
                  <span className="section-kicker">Vercel AI SDK Provider</span>
                  <h2 id="model-modal-title" className="m-0 mt-0.5 text-[17px] font-bold text-ink">
                    {form.id ? "编辑大模型配置" : "新增大模型配置"}
                  </h2>
                </div>
                <button
                  type="button"
                  className="tiny-icon-button"
                  onClick={() => setModalOpen(false)}
                  aria-label="关闭弹窗"
                >
                  <Icon name="x" size={15} />
                </button>
              </div>

              <form
                className="flex min-h-0 flex-1 flex-col overflow-hidden"
                onSubmit={handleSaveModel}
              >
                <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-semibold text-ink-soft">
                        提供方（Provider）
                      </span>
                      <select
                        className={FIELD_INPUT_CLASS}
                        value={form.provider}
                        onChange={(e) => {
                          const nextProvider = e.target.value as LLMProviderType;
                          const nextMeta = LLM_PROVIDER_META[nextProvider];
                          setForm((prev) => ({
                            ...prev,
                            provider: nextProvider,
                            baseURL:
                              nextProvider === "openai-compatible" && !prev.baseURL
                                ? (nextMeta.defaultBaseURL ?? "")
                                : prev.baseURL,
                          }));
                        }}
                      >
                        {(Object.keys(LLM_PROVIDER_META) as LLMProviderType[]).map((key) => (
                          <option key={key} value={key}>
                            {LLM_PROVIDER_META[key].label}
                          </option>
                        ))}
                      </select>
                      <span className="font-mono text-[11px] text-muted-light">
                        SDK: {providerMeta.sdkPackage}
                      </span>
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-semibold text-ink-soft">
                        配置名称
                      </span>
                      <input
                        required
                        className={FIELD_INPUT_CLASS}
                        value={form.name}
                        onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                        placeholder="如 DeepSeek 辅导模型"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      模型 ID（Model ID）
                    </span>
                    <input
                      required
                      className={`${FIELD_INPUT_CLASS} font-mono`}
                      value={form.modelId}
                      onChange={(e) => setForm((prev) => ({ ...prev, modelId: e.target.value }))}
                      placeholder={providerMeta.modelPlaceholder}
                    />
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-ink-soft">
                        API Key
                      </span>
                      {form.hasExistingKey && !form.clearApiKey && (
                        <button
                          type="button"
                          className="border-0 bg-transparent p-0 text-[11px] font-medium text-red hover:underline"
                          onClick={() =>
                            setForm((prev) => ({ ...prev, clearApiKey: true, apiKey: "" }))
                          }
                        >
                          清除已保存密钥
                        </button>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <input
                        type={showKey ? "text" : "password"}
                        className={`${FIELD_INPUT_CLASS} pr-10 font-mono`}
                        value={form.apiKey}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            apiKey: e.target.value,
                            clearApiKey: false,
                          }))
                        }
                        placeholder={
                          form.hasExistingKey && !form.clearApiKey
                            ? "已安全保存（留空则保持原密钥不变）"
                            : `留空将尝试读取 ${providerMeta.envVar}`
                        }
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        className="absolute right-2 grid h-7 w-7 place-items-center rounded-[7px] border-0 bg-transparent text-muted hover:bg-[#f0f3ec] hover:text-ink"
                        onClick={() => setShowKey((s) => !s)}
                        aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                      >
                        <Icon name={showKey ? "eyeOff" : "eye"} size={15} />
                      </button>
                    </div>
                    <span className="text-[11px] text-muted-light">
                      密钥仅保存在服务端本地 `.data/llm-configs.json`，不会明文回传前端。
                    </span>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      Base URL {providerMeta.requiresBaseURL ? "（必填）" : "（可选，代理转发时填写）"}
                    </span>
                    <input
                      required={providerMeta.requiresBaseURL}
                      className={`${FIELD_INPUT_CLASS} font-mono`}
                      value={form.baseURL}
                      onChange={(e) => setForm((prev) => ({ ...prev, baseURL: e.target.value }))}
                      placeholder={providerMeta.defaultBaseURL ?? "https://api.example.com/v1"}
                    />
                  </label>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[12px] font-semibold text-ink-soft">
                        <span>Temperature</span>
                        <span className="font-mono text-emerald">{form.temperature.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={2}
                        step={0.1}
                        value={form.temperature}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            temperature: Number(e.target.value),
                          }))
                        }
                        className="accent-emerald"
                      />
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12px] font-semibold text-ink-soft">
                        最大输出 Tokens（maxOutputTokens）
                      </span>
                      <input
                        type="number"
                        min={64}
                        max={32768}
                        step={64}
                        className={`${FIELD_INPUT_CLASS} font-mono`}
                        value={form.maxOutputTokens}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            maxOutputTokens: Number(e.target.value) || 2048,
                          }))
                        }
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      补充系统提示词（可选）
                    </span>
                    <textarea
                      rows={2}
                      className={FIELD_INPUT_CLASS}
                      value={form.systemPrompt}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, systemPrompt: e.target.value }))
                      }
                      placeholder="例如：优先用中文分点回答，代码示例使用 Java 17 语法。"
                    />
                  </label>

                  <div className="flex flex-wrap items-center gap-5 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={form.enabled}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, enabled: e.target.checked }))
                        }
                        className="h-4 w-4 accent-emerald"
                      />
                      <span>启用该模型</span>
                    </label>

                    {!form.id && (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
                        <input
                          type="checkbox"
                          checked={form.setAsActive}
                          onChange={(e) =>
                            setForm((prev) => ({ ...prev, setAsActive: e.target.checked }))
                          }
                          className="h-4 w-4 accent-emerald"
                        />
                        <span>保存后设为当前主模型</span>
                      </label>
                    )}
                  </div>

                  {draftTestResult && (
                    <div
                      className={`rounded-[10px] border px-3.5 py-2.5 text-[12px] leading-[1.55] ${
                        draftTestResult.ok
                          ? "border-[#c6e5cf] bg-[#eef8f1] text-[#235d3a]"
                          : "border-[#f1d1cc] bg-[#fdf3f1] text-[#9b372c]"
                      }`}
                    >
                      <strong>
                        {draftTestResult.ok
                          ? `测试通过（${draftTestResult.latencyMs}ms）`
                          : "连接失败"}
                      </strong>
                      <p className="mt-0.5 mb-0 break-all">{draftTestResult.message}</p>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-line bg-surface-subtle px-6 py-3.5">
                  <button
                    type="button"
                    className="button secondary compact"
                    disabled={draftTesting || !form.modelId.trim()}
                    onClick={() => void handleTestDraft()}
                  >
                    <Icon
                      name="refresh"
                      size={13}
                      className={draftTesting ? "animate-spin" : undefined}
                    />
                    <span>{draftTesting ? "测试中…" : "保存前测试"}</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="button ghost compact"
                      onClick={() => setModalOpen(false)}
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      className="button primary compact"
                      disabled={submitting}
                    >
                      {submitting ? "保存中…" : "保存配置"}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="fixed bottom-6 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[rgba(199,238,122,0.28)] bg-[rgba(24,48,34,0.95)] px-[18px] py-[10px] text-[13px] font-medium text-[#f4f8f0] shadow-[0_16px_36px_rgba(15,26,19,0.28)] backdrop-blur-[12px] [&_svg]:text-lime"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING_SNAPPY}
          >
            <Icon name="checkCircle" size={17} />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
