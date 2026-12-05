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
import {
  EASE_EDITORIAL,
  PageHeader,
  SPRING_SNAPPY,
  staggerContainer,
  staggerItem,
} from "./motion-primitives";
import { ThemeToggle } from "./theme-toggle";
import { Icon, type IconName } from "./ui-icon";

type WorkspaceTab = "models" | "presets" | "playground";

const ROUTING_MODE_OPTIONS: {
  id: LLMRoutingMode;
  label: string;
  description: string;
  icon: IconName;
}[] = [
  {
    id: "llm-first",
    label: "大模型优先",
    description: "优先调用主模型，异常时自动回退备用模型或内置智能体。",
    icon: "zap",
  },
  {
    id: "agent-with-fallback",
    label: "智能体优先",
    description: "日常由内置伴学智能体响应，必要时再切换外部大模型。",
    icon: "sparkles",
  },
  {
    id: "agent-only",
    label: "仅内置智能体",
    description: "纯离线运行，不发起任何外部大模型网络请求。",
    icon: "lock",
  },
];

const PROVIDER_SHORT_LABEL: Record<LLMProviderType, string> = {
  gateway: "AI Gateway",
  "openai-compatible": "OpenAI 兼容",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
};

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

function isFormDirty(form: ModelFormState, model: LLMModelConfigPublic | null): boolean {
  if (!model) return true;
  return (
    form.name !== model.name ||
    form.provider !== model.provider ||
    form.modelId !== model.modelId ||
    form.apiKey.trim().length > 0 ||
    form.clearApiKey ||
    (form.baseURL ?? "") !== (model.baseURL ?? "") ||
    form.temperature !== model.temperature ||
    form.maxOutputTokens !== model.maxOutputTokens ||
    (form.systemPrompt ?? "") !== (model.systemPrompt ?? "") ||
    form.enabled !== model.enabled
  );
}

export function ModelsConfigPage({
  initialData,
}: {
  initialData?: LLMStorePublicPayload;
}) {
  const [settings, setSettings] = useState<LLMRoutingSettings>(
    () =>
      initialData?.settings ?? {
        mode: "agent-with-fallback",
        activeModelId: null,
        fallbackModelId: null,
      },
  );
  const [models, setModels] = useState<LLMModelConfigPublic[]>(
    () => initialData?.models ?? [],
  );
  const [loading, setLoading] = useState(!initialData);
  const [savingRouting, setSavingRouting] = useState(false);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [toast, setToast] = useState("");

  // Active tab & search
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("models");
  const [searchQuery, setSearchQuery] = useState("");

  // Slide-over editor drawer state
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingModelId, setEditingModelId] = useState<string | null>(null);
  const [activePresetLabel, setActivePresetLabel] = useState<string | null>(null);
  const [form, setForm] = useState<ModelFormState>(() => createEmptyForm());
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftTesting, setDraftTesting] = useState(false);
  const [draftTestResult, setDraftTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    message: string;
  } | null>(null);

  // Live playground state
  const [playgroundModelId, setPlaygroundModelId] = useState(
    () => initialData?.settings.activeModelId ?? initialData?.models[0]?.id ?? "",
  );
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
    const timer = setTimeout(() => setToast(""), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  // Close drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDrawerOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [drawerOpen]);

  const applyStorePayload = useCallback(
    (payload: LLMStorePublicPayload, preferredPlaygroundId?: string | null) => {
      setSettings(payload.settings);
      setModels(payload.models);
      setPlaygroundModelId((prev) => {
        if (
          preferredPlaygroundId &&
          payload.models.some((m) => m.id === preferredPlaygroundId)
        ) {
          return preferredPlaygroundId;
        }
        if (prev && payload.models.some((m) => m.id === prev)) return prev;
        return payload.settings.activeModelId ?? payload.models[0]?.id ?? "";
      });
    },
    [],
  );

  useEffect(() => {
    if (initialData) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/models", { cache: "no-store" });
        if (!res.ok) throw new Error("无法加载大模型配置");
        const data = (await res.json()) as LLMStorePublicPayload;
        if (!cancelled) {
          applyStorePayload(data);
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
  }, [applyStorePayload, initialData, showToast]);

  const enabledModels = useMemo(() => models.filter((m) => m.enabled), [models]);
  const activeModel = useMemo(
    () => models.find((m) => m.id === settings.activeModelId) ?? null,
    [models, settings.activeModelId],
  );
  const editingModel = useMemo(
    () => (editingModelId ? models.find((m) => m.id === editingModelId) ?? null : null),
    [editingModelId, models],
  );

  const filteredModels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return models;
    return models.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.modelId.toLowerCase().includes(q) ||
        LLM_PROVIDER_META[m.provider].label.toLowerCase().includes(q) ||
        (m.baseURL ?? "").toLowerCase().includes(q),
    );
  }, [models, searchQuery]);

  const isCreating = editingModelId === null;
  const dirty = useMemo(
    () => (isCreating ? true : isFormDirty(form, editingModel)),
    [editingModel, form, isCreating],
  );

  const openCreateDrawer = (preset?: LLMProviderPreset) => {
    setEditingModelId(null);
    setActivePresetLabel(preset?.label ?? null);
    setForm(createEmptyForm(preset));
    setShowKey(false);
    setDraftTestResult(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (model: LLMModelConfigPublic) => {
    setEditingModelId(model.id);
    setActivePresetLabel(null);
    setForm(modelToForm(model));
    setShowKey(false);
    setDraftTestResult(null);
    setDrawerOpen(true);
  };

  const openPlaygroundFor = (modelId: string) => {
    setPlaygroundModelId(modelId);
    setActiveTab("playground");
  };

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
      applyStorePayload(data);
      showToast("调用策略已更新");
    } finally {
      setSavingRouting(false);
    }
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
      const data = (await res.json()) as LLMStorePublicPayload & {
        createdId?: string;
        error?: string;
      };
      if (!res.ok) {
        showToast(data.error ?? "保存模型配置失败");
        return;
      }
      const nextId = isEdit ? form.id : (data.createdId ?? data.models[0]?.id ?? null);
      applyStorePayload(data, nextId);
      setDraftTestResult(null);
      setDrawerOpen(false);
      setActiveTab("models");
      showToast(isEdit ? "配置已保存" : "已创建模型配置");
    } finally {
      setSubmitting(false);
    }
  };

  const handleTestDraft = async () => {
    if (draftTesting || !form.modelId.trim()) return;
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
        applyStorePayload(data.store);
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
        applyStorePayload(data.store);
      }
      showToast(
        data.ok
          ? `连通正常（${data.latencyMs}ms）`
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
    applyStorePayload(data);
    showToast(!model.enabled ? `已启用「${model.name}」` : `已停用「${model.name}」`);
  };

  const handleDeleteModel = async (model: LLMModelConfigPublic) => {
    const res = await fetch(`/api/models/${model.id}`, { method: "DELETE" });
    const data = (await res.json()) as LLMStorePublicPayload & { error?: string };
    if (!res.ok) {
      showToast(data.error ?? "删除失败");
      return;
    }
    setConfirmDeleteId(null);
    if (editingModelId === model.id) {
      setDrawerOpen(false);
    }
    applyStorePayload(data);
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
      if (data.store) {
        applyStorePayload(data.store);
      }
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
    <div className="relative h-dvh w-full overflow-y-auto bg-canvas text-ink">
      {/* Clean Sticky Top Navigation */}
      <header className="surface-glass sticky top-0 z-30 border-b border-line">
        <div className="mx-auto flex h-14 max-w-[1080px] items-center justify-between gap-4 px-5 sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[13px] font-semibold text-ink-soft shadow-xs transition-colors hover:border-line-strong hover:text-ink"
            >
              <Icon name="arrowLeft" size={14} />
              <span>返回工作台</span>
            </Link>
            <span className="hidden h-4 w-px bg-line sm:inline-block" />
            <span className="hidden truncate text-[13px] font-medium text-muted sm:inline">
              智学伴 · 大模型配置中心
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              className="button primary compact"
              onClick={() => openCreateDrawer()}
            >
              <Icon name="plus" size={15} />
              <span>新增模型</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Centered Airy Content */}
      <motion.main
        className="page-content space-y-7"
        variants={staggerContainer}
        initial="hidden"
        animate="show"
      >
        <PageHeader
          eyebrow="系统配置 · Vercel AI SDK"
          title="大模型与路由策略"
          description="集中管理多厂商模型接入、主备回退链路与实时调用验证。所有 API Key 仅存储在服务端本地。"
          actions={
            <button
              type="button"
              className="button secondary compact"
              onClick={() => setActiveTab("playground")}
            >
              <Icon name="code" size={15} />
              <span>实时调试</span>
            </button>
          }
        />

        {/* Section 1: Routing Strategy Spotlight Card */}
        <motion.section
          className="hero-obsidian rounded-[var(--radius-xl)] p-6 sm:p-7"
          variants={staggerItem}
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="section-kicker">Routing Policy</span>
              <h2 className="mt-1 mb-0 text-[18px] font-bold tracking-[-0.02em] text-ink">
                调用策略与回退链路
              </h2>
              <p className="mt-1 mb-0 text-[13px] text-muted">
                决定伴学助手在回答问题、生成测评与复盘总结时的模型调度顺序。
              </p>
            </div>

            <div className="flex items-center gap-2">
              {savingRouting ? (
                <span className="status-chip">
                  <Icon name="refresh" size={13} className="animate-spin text-accent" />
                  <span>正在同步策略…</span>
                </span>
              ) : (
                <span className="status-chip complete">
                  <span className="h-2 w-2 rounded-full bg-success" />
                  <span>
                    {enabledModels.length} / {models.length} 个模型已启用
                  </span>
                </span>
              )}
            </div>
          </div>

          {/* 3 Spacious Mode Selection Cards */}
          <div
            className="mt-5 grid grid-cols-1 gap-3.5 sm:grid-cols-3"
            role="radiogroup"
            aria-label="调用策略"
          >
            {ROUTING_MODE_OPTIONS.map((option) => {
              const selected = settings.mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={savingRouting}
                  onClick={() => void updateRouting({ mode: option.id })}
                  className={`group flex flex-col items-start rounded-[14px] border p-4 text-left transition-all ${
                    selected
                      ? "border-[var(--line-tint)] bg-surface-tint shadow-xs"
                      : "border-line bg-surface-subtle/70 hover:border-line-strong hover:bg-paper"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-[14px] font-bold text-ink">
                      <span
                        className={`grid h-7 w-7 place-items-center rounded-[8px] transition-colors ${
                          selected
                            ? "bg-accent text-white"
                            : "border border-line bg-paper text-muted group-hover:text-ink"
                        }`}
                      >
                        <Icon name={option.icon} size={14} />
                      </span>
                      {option.label}
                    </span>
                    <span
                      className={`grid h-5 w-5 place-items-center rounded-full border transition-colors ${
                        selected
                          ? "border-accent bg-accent text-white"
                          : "border-line-strong bg-paper text-transparent"
                      }`}
                    >
                      <Icon name="check" size={12} />
                    </span>
                  </div>
                  <p className="mt-2.5 mb-0 text-[12.5px] leading-[1.55] text-muted">
                    {option.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Routing Pipeline Controls */}
          <div className="mt-6 border-t border-line pt-5">
            {settings.mode === "agent-only" ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-surface-subtle px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-forest text-lime">
                    <Icon name="lock" size={16} />
                  </span>
                  <div>
                    <div className="text-[14px] font-semibold text-ink">
                      当前处于纯内置智能体模式
                    </div>
                    <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                      所有伴学对话与测评均由本地内置智能体处理，不会消耗外部 API 额度。
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-[1fr_auto_1fr_auto] md:items-end">
                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-ink-soft">
                    {settings.mode === "agent-with-fallback"
                      ? "优先切换的大模型（主模型）"
                      : "主调用模型"}
                  </span>
                  <select
                    aria-label="主调用模型"
                    className="field-input"
                    value={settings.activeModelId ?? ""}
                    onChange={(e) =>
                      void updateRouting({ activeModelId: e.target.value || null })
                    }
                  >
                    <option value="">未指定主模型</option>
                    {models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {m.modelId}
                        {!m.enabled ? "（已停用）" : ""}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="hidden h-[38px] items-center justify-center text-muted-light md:flex">
                  <Icon name="arrowRight" size={16} />
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-ink-soft">
                    备用回退模型
                  </span>
                  <select
                    aria-label="备用回退模型"
                    className="field-input"
                    value={settings.fallbackModelId ?? ""}
                    onChange={(e) =>
                      void updateRouting({ fallbackModelId: e.target.value || null })
                    }
                  >
                    <option value="">无备用（异常时直退内置智能体）</option>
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

                <div className="flex items-center gap-2">
                  {activeModel ? (
                    <button
                      type="button"
                      className="button secondary w-full md:w-auto"
                      disabled={testingId === activeModel.id}
                      onClick={() => void handleTestModel(activeModel.id)}
                    >
                      <Icon
                        name="refresh"
                        size={14}
                        className={testingId === activeModel.id ? "animate-spin" : undefined}
                      />
                      <span>
                        {testingId === activeModel.id ? "测试中…" : "测主模型连通"}
                      </span>
                    </button>
                  ) : (
                    <span className="inline-flex h-[38px] items-center rounded-[10px] border border-line bg-surface-subtle px-3 text-[12.5px] text-muted">
                      内置智能体兜底
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </motion.section>

        {/* Section 2: Breathable Navigation Tabs */}
        <motion.section className="space-y-5" variants={staggerItem}>
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line pb-3">
            <div className="inline-flex items-center gap-1.5 rounded-[12px] border border-line bg-surface-subtle p-1">
              {(
                [
                  { id: "models", label: "已配置模型", count: models.length, icon: "cpu" },
                  {
                    id: "presets",
                    label: "厂商快速预设",
                    count: LLM_PRESETS.length,
                    icon: "sparkles",
                  },
                  { id: "playground", label: "实时调用验证", count: null, icon: "code" },
                ] as const
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-9 items-center gap-2 rounded-[9px] px-3.5 text-[13px] font-semibold transition-all ${
                      active
                        ? "bg-paper text-ink shadow-xs"
                        : "text-muted hover:text-ink"
                    }`}
                  >
                    <Icon
                      name={tab.icon}
                      size={14}
                      className={active ? "text-accent" : undefined}
                    />
                    <span>{tab.label}</span>
                    {tab.count !== null && (
                      <span
                        className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] tabular-nums ${
                          active
                            ? "bg-surface-tint text-accent"
                            : "bg-surface-hover text-muted"
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {activeTab === "models" && models.length > 0 && (
              <div className="relative w-full sm:w-[280px]">
                <Icon
                  name="search"
                  size={15}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-light"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="搜索名称、模型 ID 或厂商…"
                  className="field-input !pl-9"
                />
              </div>
            )}
          </div>

          {/* Tab Panel 1: Configured Models Grid */}
          {activeTab === "models" && (
            <div>
              {loading ? (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="skeleton-shimmer h-[210px] rounded-[18px]" />
                  <div className="skeleton-shimmer h-[210px] rounded-[18px]" />
                </div>
              ) : filteredModels.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-[20px] border border-dashed border-line-strong bg-surface-subtle/50 px-6 py-14 text-center">
                  <span className="grid h-12 w-12 place-items-center rounded-[14px] border border-[var(--line-tint)] bg-surface-tint text-accent">
                    <Icon name="cpu" size={22} />
                  </span>
                  <h3 className="mt-4 mb-1 text-[16px] font-bold text-ink">
                    {models.length === 0 ? "还没有配置任何大模型" : "没有找到匹配的模型"}
                  </h3>
                  <p className="m-0 max-w-[420px] text-[13.5px] text-muted">
                    {models.length === 0
                      ? "你可以手动新建配置，或直接从常用厂商预设一键开始。"
                      : "试试更换关键词，或清空搜索框查看全部模型。"}
                  </p>
                  <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                    {models.length === 0 ? (
                      <>
                        <button
                          type="button"
                          className="button primary"
                          onClick={() => openCreateDrawer()}
                        >
                          <Icon name="plus" size={15} />
                          <span>新建模型配置</span>
                        </button>
                        <button
                          type="button"
                          className="button secondary"
                          onClick={() => setActiveTab("presets")}
                        >
                          <Icon name="sparkles" size={15} />
                          <span>浏览厂商预设</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="button secondary"
                        onClick={() => setSearchQuery("")}
                      >
                        清空搜索条件
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {filteredModels.map((model) => {
                    const isActive = settings.activeModelId === model.id;
                    const isFallback = settings.fallbackModelId === model.id;
                    const isTesting = testingId === model.id;

                    const statusConfig = !model.enabled
                      ? {
                          dot: "bg-muted-light/60",
                          label: "已停用",
                          textClass: "text-muted",
                        }
                      : model.lastTestStatus === "ok"
                        ? {
                            dot: "bg-success",
                            label: model.lastTestLatencyMs
                              ? `连通正常 · ${model.lastTestLatencyMs}ms`
                              : "连通正常",
                            textClass: "text-success",
                          }
                        : model.lastTestStatus === "error"
                          ? {
                              dot: "bg-red",
                              label: "最近测试失败",
                              textClass: "text-red",
                            }
                          : {
                              dot: "bg-[#ffd000]",
                              label: "尚未测试",
                              textClass: "text-muted",
                            };

                    return (
                      <article
                        key={model.id}
                        className={`flex flex-col justify-between rounded-[18px] border bg-paper p-5 shadow-xs transition-all hover:shadow-sm ${
                          isActive
                            ? "border-[var(--line-tint)] ring-1 ring-accent/15"
                            : "border-line hover:border-line-strong"
                        } ${!model.enabled ? "opacity-75" : ""}`}
                      >
                        <div>
                          {/* Card Top Row */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h3 className="m-0 truncate text-[16px] font-bold text-ink">
                                  {model.name}
                                </h3>
                                {isActive && (
                                  <span className="rounded-full bg-forest px-2.5 py-0.5 text-[11px] font-bold text-lime">
                                    主模型
                                  </span>
                                )}
                                {isFallback && (
                                  <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-bg)] px-2.5 py-0.5 text-[11px] font-semibold text-amber">
                                    备用
                                  </span>
                                )}
                                {!model.enabled && (
                                  <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 text-[11px] font-medium text-muted">
                                    已停用
                                  </span>
                                )}
                              </div>

                              <p className="mt-1.5 mb-0 truncate font-mono text-[12.5px] text-ink-soft">
                                {model.modelId}
                              </p>
                            </div>

                            <span className="shrink-0 rounded-[8px] border border-line bg-surface-subtle px-2.5 py-1 text-[11.5px] font-semibold text-muted">
                              {PROVIDER_SHORT_LABEL[model.provider]}
                            </span>
                          </div>

                          {/* Card Metadata Pills */}
                          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-[12.5px] text-muted">
                            <span className={`inline-flex items-center gap-1.5 font-medium ${statusConfig.textClass}`}>
                              <span className={`h-2 w-2 rounded-full ${statusConfig.dot}`} />
                              {statusConfig.label}
                            </span>

                            <span className="inline-flex items-center gap-1.5">
                              <Icon
                                name="key"
                                size={13}
                                className={
                                  model.hasApiKey ? "text-accent" : "text-muted-light"
                                }
                              />
                              <span>
                                {model.hasApiKey
                                  ? `已存 ${model.apiKeyPreview}`
                                  : "使用环境变量 / 无需密钥"}
                              </span>
                            </span>

                            <span className="font-mono text-[12px] text-muted-light">
                              T={model.temperature.toFixed(1)} · {model.maxOutputTokens} tok
                            </span>
                          </div>

                          {/* Error Message Banner if last test failed */}
                          {model.lastTestStatus === "error" && model.lastTestMessage && (
                            <div className="mt-3.5 flex items-start gap-2 rounded-[10px] border border-[var(--red-border)] bg-[var(--red-bg)] px-3 py-2 text-[12px] leading-[1.5] text-red">
                              <Icon name="alert" size={14} className="mt-0.5 shrink-0" />
                              <span className="line-clamp-2">{model.lastTestMessage}</span>
                            </div>
                          )}
                        </div>

                        {/* Card Footer Actions */}
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              className="button secondary compact"
                              onClick={() => openEditDrawer(model)}
                            >
                              <Icon name="pencil" size={13} />
                              <span>编辑</span>
                            </button>
                            <button
                              type="button"
                              className="button ghost compact"
                              disabled={isTesting}
                              onClick={() => void handleTestModel(model.id)}
                            >
                              <Icon
                                name="refresh"
                                size={13}
                                className={isTesting ? "animate-spin" : undefined}
                              />
                              <span>{isTesting ? "测试中" : "测连通"}</span>
                            </button>
                            <button
                              type="button"
                              className="button ghost compact"
                              onClick={() => openPlaygroundFor(model.id)}
                            >
                              <Icon name="code" size={13} />
                              <span>调试</span>
                            </button>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {!isActive && (
                              <button
                                type="button"
                                className="button ghost compact !text-accent hover:!bg-surface-tint"
                                onClick={() =>
                                  void updateRouting({ activeModelId: model.id })
                                }
                              >
                                设为主模型
                              </button>
                            )}
                            <button
                              type="button"
                              className="button ghost compact"
                              onClick={() => void handleToggleEnabled(model)}
                            >
                              {model.enabled ? "停用" : "启用"}
                            </button>

                            {confirmDeleteId === model.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  className="button ghost compact !px-2"
                                  onClick={() => setConfirmDeleteId(null)}
                                >
                                  取消
                                </button>
                                <button
                                  type="button"
                                  className="button danger compact !px-2.5"
                                  onClick={() => void handleDeleteModel(model)}
                                >
                                  确认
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
                      </article>
                    );
                  })}

                  {/* Inviting Add New Card */}
                  {!searchQuery && (
                    <button
                      type="button"
                      onClick={() => openCreateDrawer()}
                      className="flex min-h-[180px] flex-col items-center justify-center gap-2 rounded-[18px] border border-dashed border-line-strong bg-surface-subtle/40 p-6 text-center transition-all hover:border-accent hover:bg-surface-tint/50"
                    >
                      <span className="grid h-10 w-10 place-items-center rounded-[12px] border border-line bg-paper text-accent shadow-xs">
                        <Icon name="plus" size={18} />
                      </span>
                      <span className="text-[14px] font-bold text-ink">
                        新增自定义模型
                      </span>
                      <span className="text-[12.5px] text-muted">
                        接入 OpenAI、DeepSeek、Claude、Gemini 或本地 Ollama
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Tab Panel 2: Quick Presets Gallery */}
          {activeTab === "presets" && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {LLM_PRESETS.map((preset) => (
                <article
                  key={preset.id}
                  className="flex flex-col justify-between rounded-[18px] border border-line bg-paper p-5 shadow-xs transition-all hover:border-[var(--line-tint)] hover:shadow-sm"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="m-0 text-[15.5px] font-bold text-ink">
                        {preset.label}
                      </h3>
                      <span className="shrink-0 rounded-full border border-[var(--line-tint)] bg-surface-tint px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                        {preset.badge}
                      </span>
                    </div>

                    <p className="mt-2 mb-0 font-mono text-[12px] text-ink-soft">
                      {preset.modelId}
                    </p>

                    <p className="mt-2.5 mb-0 text-[13px] leading-[1.6] text-muted">
                      {preset.description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-line pt-3.5">
                    <span className="truncate font-mono text-[11.5px] text-muted-light">
                      {preset.envHint}
                    </span>
                    <button
                      type="button"
                      className="button secondary compact shrink-0"
                      onClick={() => openCreateDrawer(preset)}
                    >
                      <Icon name="plus" size={13} />
                      <span>使用预设</span>
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}

          {/* Tab Panel 3: Dedicated Live Verification Playground */}
          {activeTab === "playground" && (
            <div className="rounded-[20px] border border-line bg-paper p-6 shadow-xs sm:p-7">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-4">
                <div>
                  <h3 className="m-0 text-[16px] font-bold text-ink">实时调用验证</h3>
                  <p className="mt-1 mb-0 text-[13px] text-muted">
                    直接通过 Vercel AI SDK 向已保存的模型发送一次测试请求，验证密钥、端点与响应延迟。
                  </p>
                </div>
                {playgroundOutput && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[12px] font-semibold ${
                      playgroundOutput.ok
                        ? "border-[var(--success-border)] bg-[var(--success-bg)] text-success"
                        : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                    }`}
                  >
                    <Icon
                      name={playgroundOutput.ok ? "checkCircle" : "alert"}
                      size={14}
                    />
                    {playgroundOutput.ok ? "响应成功" : "调用失败"} ·{" "}
                    {playgroundOutput.latencyMs}ms
                  </span>
                )}
              </div>

              <form onSubmit={handlePlaygroundRun} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,320px)_1fr]">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-ink-soft">
                      选择测试模型
                    </span>
                    <select
                      aria-label="选择测试模型"
                      className="field-input"
                      value={playgroundModelId}
                      onChange={(e) => setPlaygroundModelId(e.target.value)}
                      disabled={models.length === 0}
                    >
                      {models.length === 0 ? (
                        <option value="">请先新增模型配置</option>
                      ) : (
                        models.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} ({m.modelId})
                          </option>
                        ))
                      )}
                    </select>
                  </label>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12.5px] font-semibold text-ink-soft">
                    测试提示词
                  </span>
                  <textarea
                    rows={3}
                    className="field-input resize-y !py-2.5 leading-[1.6]"
                    value={playgroundPrompt}
                    onChange={(e) => setPlaygroundPrompt(e.target.value)}
                    placeholder="输入一段问题或指令，测试模型的实际返回效果…"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className="text-[12px] text-muted">
                    提示：此处测试使用已保存的模型配置。
                  </span>
                  <div className="flex items-center gap-2">
                    {playgroundOutput && (
                      <button
                        type="button"
                        className="button ghost compact"
                        onClick={() => setPlaygroundOutput(null)}
                      >
                        清空结果
                      </button>
                    )}
                    <button
                      type="submit"
                      className="button primary"
                      disabled={
                        !playgroundModelId || !playgroundPrompt.trim() || playgroundRunning
                      }
                    >
                      <Icon
                        name={playgroundRunning ? "refresh" : "send"}
                        size={14}
                        className={playgroundRunning ? "animate-spin" : undefined}
                      />
                      <span>{playgroundRunning ? "正在调用…" : "发送测试请求"}</span>
                    </button>
                  </div>
                </div>
              </form>

              {playgroundOutput && (
                <div
                  className={`mt-6 rounded-[14px] border p-4 text-[13.5px] leading-[1.7] whitespace-pre-wrap ${
                    playgroundOutput.ok
                      ? "border-[var(--line-tint)] bg-surface-tint/60 text-ink"
                      : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                  }`}
                >
                  {playgroundOutput.text}
                </div>
              )}
            </div>
          )}
        </motion.section>
      </motion.main>

      {/* Spacious Slide-Over Editor Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <motion.div
            className="fixed inset-0 z-[60] flex justify-end bg-[var(--backdrop)] backdrop-blur-[6px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => setDrawerOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={isCreating ? "新建模型配置" : `编辑 ${editingModel?.name ?? "模型配置"}`}
              className="flex h-full w-full max-w-[560px] flex-col border-l border-line-strong bg-paper text-ink shadow-md"
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Drawer Header */}
              <div className="flex flex-none items-center justify-between gap-3 border-b border-line px-6 py-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="m-0 truncate text-[17px] font-bold text-ink">
                      {isCreating ? "新建模型配置" : "编辑模型配置"}
                    </h2>
                    {activePresetLabel ? (
                      <span className="rounded-full border border-[var(--line-tint)] bg-surface-tint px-2.5 py-0.5 text-[11px] font-semibold text-accent">
                        预设 · {activePresetLabel}
                      </span>
                    ) : (
                      <span className="rounded-full border border-line bg-surface-subtle px-2.5 py-0.5 font-mono text-[11px] text-muted">
                        {providerMeta.sdkPackage}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 mb-0 text-[12.5px] text-muted">
                    密钥仅保存在服务端本地 `.data/llm-configs.json`，不会下发至浏览器。
                  </p>
                </div>

                <button
                  type="button"
                  className="tiny-icon-button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="关闭配置面板"
                >
                  <Icon name="x" size={16} />
                </button>
              </div>

              {/* Drawer Form Body */}
              <form
                id="model-editor-form"
                onSubmit={handleSaveModel}
                className="flex-1 space-y-6 overflow-y-auto px-6 py-6"
              >
                {/* Draft Test Result Banner */}
                {draftTestResult && (
                  <div
                    className={`flex items-start justify-between gap-3 rounded-[12px] border px-4 py-3 text-[13px] ${
                      draftTestResult.ok
                        ? "border-[var(--success-border)] bg-[var(--success-bg)] text-success"
                        : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                    }`}
                  >
                    <div className="flex min-w-0 items-start gap-2">
                      <Icon
                        name={draftTestResult.ok ? "checkCircle" : "alert"}
                        size={16}
                        className="mt-0.5 shrink-0"
                      />
                      <div className="min-w-0">
                        <strong className="font-semibold">
                          {draftTestResult.ok ? "草稿连通通过" : "草稿测试失败"}
                        </strong>
                        {draftTestResult.message && (
                          <p className="mt-0.5 mb-0 break-words opacity-90">
                            {draftTestResult.message}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[12px] font-semibold tabular-nums">
                      {draftTestResult.latencyMs}ms
                    </span>
                  </div>
                )}

                {/* Group 1: Basic Info */}
                <fieldset className="m-0 space-y-4 border-0 p-0">
                  <legend className="section-kicker mb-1">基础信息</legend>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12.5px] font-semibold text-ink-soft">
                        提供方（Provider）
                      </span>
                      <select
                        className="field-input"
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
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12.5px] font-semibold text-ink-soft">
                        配置名称
                      </span>
                      <input
                        required
                        className="field-input"
                        value={form.name}
                        onChange={(e) =>
                          setForm((prev) => ({ ...prev, name: e.target.value }))
                        }
                        placeholder="如 DeepSeek 辅导模型"
                      />
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-ink-soft">
                      模型 ID（Model ID）
                    </span>
                    <input
                      required
                      className="field-input font-mono"
                      value={form.modelId}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, modelId: e.target.value }))
                      }
                      placeholder={providerMeta.modelPlaceholder}
                    />
                  </label>
                </fieldset>

                {/* Group 2: Endpoint & Auth */}
                <fieldset className="m-0 space-y-4 border-0 border-t border-line pt-5 p-0">
                  <legend className="section-kicker mb-1">接口与认证</legend>

                  <label className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-ink-soft">
                        API Key
                      </span>
                      <div className="flex items-center gap-2 text-[12px]">
                        {editingModel?.hasApiKey && !form.clearApiKey && (
                          <span className="font-mono text-accent">
                            已存 {editingModel.apiKeyPreview}
                          </span>
                        )}
                        {form.hasExistingKey && !form.clearApiKey && (
                          <button
                            type="button"
                            className="border-0 bg-transparent p-0 font-medium text-red hover:underline"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                clearApiKey: true,
                                apiKey: "",
                              }))
                            }
                          >
                            清除密钥
                          </button>
                        )}
                        {form.clearApiKey && (
                          <span className="font-medium text-amber">保存后清除密钥</span>
                        )}
                      </div>
                    </div>
                    <div className="relative flex items-center">
                      <input
                        type={showKey ? "text" : "password"}
                        className="field-input !pr-10 font-mono"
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
                            ? "留空保持原密钥不变"
                            : `留空则读取 ${providerMeta.envVar}`
                        }
                        autoComplete="off"
                      />
                      <button
                        type="button"
                        className="absolute right-2 grid h-7 w-7 place-items-center rounded-[7px] border-0 bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                        onClick={() => setShowKey((s) => !s)}
                        aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                      >
                        <Icon name={showKey ? "eyeOff" : "eye"} size={15} />
                      </button>
                    </div>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12.5px] font-semibold text-ink-soft">
                      Base URL
                      <span className="ml-1.5 font-normal text-muted">
                        {providerMeta.requiresBaseURL ? "（必填）" : "（可选自定义代理）"}
                      </span>
                    </span>
                    <input
                      required={providerMeta.requiresBaseURL}
                      className="field-input font-mono"
                      value={form.baseURL}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, baseURL: e.target.value }))
                      }
                      placeholder={
                        providerMeta.defaultBaseURL ?? "https://api.example.com/v1"
                      }
                    />
                  </label>
                </fieldset>

                {/* Group 3: Generation Parameters */}
                <fieldset className="m-0 space-y-4 border-0 border-t border-line pt-5 p-0">
                  <legend className="section-kicker mb-1">生成参数与提示词</legend>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-[12.5px] font-semibold text-ink-soft">
                        <span>Temperature</span>
                        <span className="rounded-[6px] bg-surface-tint px-2 py-0.5 font-mono text-[12px] text-accent tabular-nums">
                          {form.temperature.toFixed(1)}
                        </span>
                      </div>
                      <div className="flex h-[38px] items-center rounded-[10px] border border-line bg-surface-subtle px-3">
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
                          className="w-full accent-accent"
                        />
                      </div>
                    </label>

                    <label className="flex flex-col gap-1.5">
                      <span className="text-[12.5px] font-semibold text-ink-soft">
                        最大输出 Tokens
                      </span>
                      <input
                        type="number"
                        min={64}
                        max={32768}
                        step={64}
                        className="field-input font-mono tabular-nums"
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
                    <span className="text-[12.5px] font-semibold text-ink-soft">
                      补充系统提示词（可选）
                    </span>
                    <textarea
                      rows={3}
                      className="field-input resize-y !py-2.5 leading-[1.6]"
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
                        className="h-4 w-4 rounded accent-accent"
                      />
                      <span>启用该模型</span>
                    </label>

                    {isCreating && (
                      <label className="inline-flex cursor-pointer items-center gap-2 text-[13px] text-ink-soft">
                        <input
                          type="checkbox"
                          checked={form.setAsActive}
                          onChange={(e) =>
                            setForm((prev) => ({
                              ...prev,
                              setAsActive: e.target.checked,
                            }))
                          }
                          className="h-4 w-4 rounded accent-accent"
                        />
                        <span>保存后设为主模型</span>
                      </label>
                    )}
                  </div>
                </fieldset>
              </form>

              {/* Drawer Sticky Footer */}
              <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-t border-line bg-surface-subtle/60 px-6 py-4">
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
                    onClick={() => setDrawerOpen(false)}
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    form="model-editor-form"
                    className="button primary compact"
                    disabled={submitting || (!isCreating && !dirty)}
                  >
                    {submitting
                      ? "保存中…"
                      : isCreating
                        ? "创建并保存"
                        : "保存更改"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast-pill fixed bottom-6 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2.5 text-[13px] font-medium"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.96 }}
            transition={SPRING_SNAPPY}
          >
            <Icon name="checkCircle" size={15} />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
