"use client";

import Link from "next/link";
import { type FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  LLM_PRESETS,
  LLM_PROVIDER_META,
  type LLMModelConfig,
  type LLMModelConfigPublic,
  type LLMProviderPreset,
  type LLMProviderType,
  type LLMRoutingMode,
  type LLMRoutingSettings,
  type LLMStorePublicPayload,
} from "@/lib/llm-types";
import { hasConfiguredLLMApi } from "@/lib/llm-helpers";
import {
  createLLMModelInIDB,
  deleteLLMModelInIDB,
  loadLLMStoreFull,
  loadLLMStorePublic,
  recordLLMTestResultInIDB,
  updateLLMModelInIDB,
  updateLLMRoutingInIDB,
} from "@/lib/llm-service";
import { EASE_EDITORIAL, SPRING_SNAPPY } from "./motion-primitives";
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
    id: "llm",
    label: "大模型模式",
    description: "可使用平台大模型能力与内置智能体协同，模型异常时自动回退智能体",
    icon: "sparkles",
  },
  {
    id: "agent",
    label: "智能体模式",
    description: "仅使用内置智能体处理问答、诊断与计划，不调用外部大模型 API",
    icon: "lock",
  },
];

const PROVIDER_SHORT_LABEL: Record<LLMProviderType, string> = {
  gateway: "AI Gateway",
  "openai-compatible": "OpenAI 兼容",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Gemini",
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
        mode: "agent",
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
        const data = await loadLLMStorePublic();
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
  const hasConfiguredApi = useMemo(
    () => hasConfiguredLLMApi({ models }),
    [models],
  );
  const effectiveMode: LLMRoutingMode = hasConfiguredApi ? settings.mode : "agent";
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
      const res = await updateLLMRoutingInIDB(patch);
      if (!res.ok) {
        showToast(res.error);
        return;
      }
      applyStorePayload(res.store);
      showToast("运行模式已更新");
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
      const res = isEdit
        ? await updateLLMModelInIDB(form.id!, {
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
          })
        : await createLLMModelInIDB({
            name: form.name,
            provider: form.provider,
            modelId: form.modelId,
            apiKey: form.apiKey,
            baseURL: form.baseURL,
            temperature: form.temperature,
            maxOutputTokens: form.maxOutputTokens,
            systemPrompt: form.systemPrompt,
            enabled: form.enabled,
            setAsActive: form.setAsActive,
          });

      if (!res.ok) {
        showToast(res.error);
        return;
      }
      const nextId: string | null = isEdit
        ? form.id
        : "createdId" in res && typeof res.createdId === "string"
          ? res.createdId
          : (res.store.models[0]?.id ?? null);
      applyStorePayload(res.store, nextId);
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
      const fullStore = await loadLLMStoreFull();
      const existing = form.id
        ? fullStore.models.find((m) => m.id === form.id)
        : undefined;
      const now = new Date().toISOString();
      const config: LLMModelConfig = {
        id: existing?.id ?? "draft",
        name: form.name.trim() || existing?.name || "临时测试模型",
        provider: form.provider,
        modelId: form.modelId.trim(),
        apiKey: form.clearApiKey
          ? ""
          : form.apiKey.trim().length > 0
            ? form.apiKey.trim()
            : (existing?.apiKey ?? ""),
        baseURL: form.baseURL.trim(),
        temperature: form.temperature,
        maxOutputTokens: form.maxOutputTokens,
        systemPrompt: form.systemPrompt.trim(),
        enabled: true,
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };

      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
      };
      if (existing) {
        const updatedStore = await recordLLMTestResultInIDB(existing.id, data);
        applyStorePayload(updatedStore);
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
      const fullStore = await loadLLMStoreFull();
      const target = fullStore.models.find((m) => m.id === id);
      if (!target) {
        showToast("未找到待测试的模型配置");
        return;
      }

      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config: target }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
      };
      const updatedStore = await recordLLMTestResultInIDB(id, data);
      applyStorePayload(updatedStore);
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
    const res = await updateLLMModelInIDB(model.id, { enabled: !model.enabled });
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    applyStorePayload(res.store);
    showToast(!model.enabled ? `已启用「${model.name}」` : `已停用「${model.name}」`);
  };

  const handleDeleteModel = async (model: LLMModelConfigPublic) => {
    const res = await deleteLLMModelInIDB(model.id);
    if (!res.ok) {
      showToast(res.error);
      return;
    }
    setConfirmDeleteId(null);
    if (editingModelId === model.id) {
      setDrawerOpen(false);
    }
    applyStorePayload(res.store);
    showToast(`已删除「${model.name}」`);
  };

  const handlePlaygroundRun = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!playgroundModelId || !playgroundPrompt.trim() || playgroundRunning) return;
    setPlaygroundRunning(true);
    setPlaygroundOutput(null);
    try {
      const fullStore = await loadLLMStoreFull();
      const target = fullStore.models.find((m) => m.id === playgroundModelId);
      if (!target) {
        setPlaygroundOutput({
          ok: false,
          latencyMs: 0,
          text: "未找到指定的模型配置",
        });
        return;
      }

      const res = await fetch("/api/models/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          config: target,
          prompt: playgroundPrompt.trim(),
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        latencyMs: number;
        reply?: string;
        error?: string;
      };
      const updatedStore = await recordLLMTestResultInIDB(playgroundModelId, data);
      applyStorePayload(updatedStore);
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
    <div className="relative flex h-dvh w-full flex-col overflow-y-auto bg-canvas text-ink lg:overflow-hidden">
      {/* Unified Clean Top Bar */}
      <header className="surface-glass sticky top-0 z-30 flex-none border-b border-line">
        <div className="mx-auto flex h-14 w-full max-w-[1280px] items-center justify-between gap-4 px-5 sm:px-7">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/"
              className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-line bg-paper px-3 text-[13px] font-semibold text-ink-soft shadow-xs transition-colors hover:border-line-strong hover:text-ink"
            >
              <Icon name="arrowLeft" size={14} />
              <span>工作台</span>
            </Link>
            <span className="hidden h-4 w-px bg-line sm:inline-block" />
            <div className="flex min-w-0 items-center gap-2.5">
              <h1 className="m-0 truncate text-[15px] font-bold tracking-[-0.01em] text-ink">
                大模型配置
              </h1>
              <span className="hidden items-center gap-1.5 rounded-full border border-[var(--success-border)] bg-[var(--success-bg)] px-2.5 py-0.5 text-[11.5px] font-semibold text-success sm:inline-flex">
                <span className="h-1.5 w-1.5 rounded-full bg-success" />
                {enabledModels.length}/{models.length} 已启用
              </span>
            </div>
          </div>

          {/* Center Tabs on Desktop */}
          <nav
            aria-label="大模型配置视图"
            className="hidden items-center gap-1 rounded-[11px] border border-line bg-surface-subtle p-1 md:inline-flex"
          >
            {(
              [
                { id: "models", label: "已配置模型", count: models.length, icon: "cpu" },
                {
                  id: "presets",
                  label: "厂商预设",
                  count: LLM_PRESETS.length,
                  icon: "sparkles",
                },
                { id: "playground", label: "实时调试", count: null, icon: "code" },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[8px] px-3 text-[12.5px] font-semibold transition-all ${
                    active ? "bg-paper text-ink shadow-xs" : "text-muted hover:text-ink"
                  }`}
                >
                  <Icon
                    name={tab.icon}
                    size={13}
                    className={active ? "text-accent" : undefined}
                  />
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span
                      className={`rounded-full px-1.5 py-[1px] font-mono text-[10.5px] tabular-nums ${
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
          </nav>

          <div className="flex items-center gap-2.5">
            <ThemeToggle />
            <button
              type="button"
              className="button primary compact"
              onClick={() => openCreateDrawer()}
            >
              <Icon name="plus" size={14} />
              <span>新增模型</span>
            </button>
          </div>
        </div>
      </header>

      {/* Single-Viewport Balanced Two-Column Workspace */}
      <div className="mx-auto grid w-full max-w-[1280px] flex-1 grid-cols-1 gap-6 px-5 py-5 sm:px-7 lg:min-h-0 lg:grid-cols-[336px_minmax(0,1fr)]">
        {/* Mobile Tab Switcher */}
        <div className="flex items-center gap-1 rounded-[11px] border border-line bg-surface-subtle p-1 md:hidden">
          {(
            [
              { id: "models", label: "已配置", count: models.length },
              { id: "presets", label: "预设", count: LLM_PRESETS.length },
              { id: "playground", label: "调试", count: null },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 rounded-[8px] py-1.5 text-[12.5px] font-semibold transition-all ${
                  active ? "bg-paper text-ink shadow-xs" : "text-muted"
                }`}
              >
                {tab.label}
                {tab.count !== null ? ` (${tab.count})` : ""}
              </button>
            );
          })}
        </div>

        {/* Left Column: Mode Spotlight Card */}
        <aside className="flex flex-col lg:min-h-0">
          <section className="hero-obsidian flex flex-col rounded-[20px] p-5 lg:max-h-full lg:overflow-y-auto">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="section-kicker">Mode</span>
                <h2 className="mt-0.5 mb-0 text-[16px] font-bold tracking-[-0.01em] text-ink">
                  模式
                </h2>
              </div>
              {savingRouting && (
                <span className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent">
                  <Icon name="refresh" size={12} className="animate-spin" />
                  同步中
                </span>
              )}
            </div>

            {/* 2 Mode Options */}
            <div
              className="mt-4 space-y-2.5"
              role="radiogroup"
              aria-label="运行模式"
            >
              {ROUTING_MODE_OPTIONS.map((option) => {
                const selected = effectiveMode === option.id;
                const llmUnavailable = option.id === "llm" && !hasConfiguredApi;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    aria-disabled={llmUnavailable || undefined}
                    disabled={savingRouting || llmUnavailable}
                    onClick={() => void updateRouting({ mode: option.id })}
                    className={`group flex w-full items-start gap-3 rounded-[13px] border px-3.5 py-3 text-left transition-all ${
                      llmUnavailable
                        ? "cursor-not-allowed border-line bg-surface-subtle/40 opacity-60"
                        : selected
                          ? "border-[var(--line-tint)] bg-surface-tint shadow-xs"
                          : "border-line bg-surface-subtle/60 hover:border-line-strong hover:bg-paper"
                    }`}
                  >
                    <span
                      className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-[8px] transition-colors ${
                        selected
                          ? "bg-accent text-white"
                          : "border border-line bg-paper text-muted group-hover:text-ink"
                      }`}
                    >
                      <Icon name={option.icon} size={14} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 text-[13.5px] font-bold text-ink">
                          {option.label}
                          {llmUnavailable && (
                            <span className="rounded-full border border-line bg-paper px-1.5 py-[1px] text-[10.5px] font-medium text-muted">
                              需先配置 API
                            </span>
                          )}
                        </span>
                        <span
                          className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-colors ${
                            selected
                              ? "border-accent bg-accent text-white"
                              : "border-line-strong bg-paper text-transparent"
                          }`}
                        >
                          <Icon name="check" size={10} />
                        </span>
                      </div>
                      <p className="mt-0.5 mb-0 text-[12px] leading-[1.45] text-muted">
                        {option.description}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Active / Fallback Routing Selectors */}
            <div className="mt-5 border-t border-line pt-4">
              {effectiveMode === "agent" ? (
                <div className="rounded-[12px] border border-line bg-surface-subtle px-3.5 py-3 text-[12.5px] leading-[1.55] text-muted">
                  {hasConfiguredApi
                    ? "当前处于智能体模式，仅使用内置智能体处理所有伴学问答、诊断与计划，不消耗外部模型额度。"
                    : "尚未配置可用的大模型 API，当前默认且仅能使用智能体模式。请先在右侧新增并启用模型配置。"}
                </div>
              ) : (
                <div className="space-y-3.5">
                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      主调用模型
                    </span>
                    <select
                      aria-label="主调用模型"
                      className="field-input !min-h-[36px] !text-[13px]"
                      value={settings.activeModelId ?? ""}
                      onChange={(e) =>
                        void updateRouting({ activeModelId: e.target.value || null })
                      }
                    >
                      <option value="">未指定主模型</option>
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} · {m.modelId}
                          {!m.enabled ? "（停用）" : ""}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      备用回退模型
                    </span>
                    <select
                      aria-label="备用回退模型"
                      className="field-input !min-h-[36px] !text-[13px]"
                      value={settings.fallbackModelId ?? ""}
                      onChange={(e) =>
                        void updateRouting({ fallbackModelId: e.target.value || null })
                      }
                    >
                      <option value="">无备用（直退内置智能体）</option>
                      {models
                        .filter((m) => m.id !== settings.activeModelId)
                        .map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.name} · {m.modelId}
                            {!m.enabled ? "（停用）" : ""}
                          </option>
                        ))}
                    </select>
                  </label>

                  {activeModel && (
                    <button
                      type="button"
                      className="button secondary compact w-full"
                      disabled={testingId === activeModel.id}
                      onClick={() => void handleTestModel(activeModel.id)}
                    >
                      <Icon
                        name="refresh"
                        size={13}
                        className={testingId === activeModel.id ? "animate-spin" : undefined}
                      />
                      <span>
                        {testingId === activeModel.id ? "正在测试连通…" : "测试主模型连通"}
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <p className="mt-4 mb-0 border-t border-line pt-3 text-[11.5px] leading-[1.5] text-muted-light">
              由 Vercel AI SDK 统一调度 · 配置保存在浏览器本地 IndexedDB。
            </p>
          </section>
        </aside>

        {/* Right Column: Active Tab Workspace (Fits in Viewport) */}
        <main className="flex min-w-0 flex-col lg:min-h-0">
          {/* Tab 1: Configured Models */}
          {activeTab === "models" && (
            <div className="flex flex-1 flex-col lg:min-h-0">
              <div className="mb-4 flex flex-none flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="m-0 text-[17px] font-bold tracking-[-0.01em] text-ink">
                    已配置模型
                  </h2>
                  <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                    点击卡片即可编辑参数、测试连通或快速切换主模型。
                  </p>
                </div>

                {models.length > 0 && (
                  <div className="relative w-full sm:w-[250px]">
                    <Icon
                      name="search"
                      size={14}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-light"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="筛选名称、ID 或厂商…"
                      className="field-input !min-h-[36px] !pl-9 !text-[13px]"
                    />
                  </div>
                )}
              </div>

              <div className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
                {loading ? (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <div className="skeleton-shimmer h-[178px] rounded-[18px]" />
                    <div className="skeleton-shimmer h-[178px] rounded-[18px]" />
                  </div>
                ) : filteredModels.length === 0 ? (
                  <div className="flex h-full min-h-[280px] flex-col items-center justify-center rounded-[20px] border border-dashed border-line-strong bg-surface-subtle/50 px-6 py-10 text-center">
                    <span className="grid h-12 w-12 place-items-center rounded-[14px] border border-[var(--line-tint)] bg-surface-tint text-accent">
                      <Icon name="cpu" size={22} />
                    </span>
                    <h3 className="mt-4 mb-1 text-[16px] font-bold text-ink">
                      {models.length === 0 ? "还没有配置任何大模型" : "没有找到匹配的模型"}
                    </h3>
                    <p className="m-0 max-w-[380px] text-[13px] text-muted">
                      {models.length === 0
                        ? "你可以手动新建配置，或直接从常用厂商预设一键创建。"
                        : "试试更换关键词，或清空搜索框查看全部模型。"}
                    </p>
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                      {models.length === 0 ? (
                        <>
                          <button
                            type="button"
                            className="button primary compact"
                            onClick={() => openCreateDrawer()}
                          >
                            <Icon name="plus" size={14} />
                            <span>新建模型配置</span>
                          </button>
                          <button
                            type="button"
                            className="button secondary compact"
                            onClick={() => setActiveTab("presets")}
                          >
                            <Icon name="sparkles" size={14} />
                            <span>查看厂商预设</span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          className="button secondary compact"
                          onClick={() => setSearchQuery("")}
                        >
                          清空搜索条件
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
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
                                label: "测试失败",
                                textClass: "text-red",
                              }
                            : {
                                dot: "bg-[#ffd000]",
                                label: "未测试",
                                textClass: "text-muted",
                              };

                      return (
                        <article
                          key={model.id}
                          className={`flex flex-col justify-between rounded-[18px] border bg-paper p-4.5 shadow-xs transition-all hover:shadow-sm ${
                            isActive
                              ? "border-[var(--line-tint)] ring-1 ring-accent/15"
                              : "border-line hover:border-line-strong"
                          } ${!model.enabled ? "opacity-75" : ""}`}
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2.5">
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <h3 className="m-0 truncate text-[15px] font-bold text-ink">
                                    {model.name}
                                  </h3>
                                  {isActive && (
                                    <span className="rounded-full bg-forest px-2 py-[1px] text-[10.5px] font-bold text-lime">
                                      主模型
                                    </span>
                                  )}
                                  {isFallback && (
                                    <span className="rounded-full border border-[var(--amber-border)] bg-[var(--amber-bg)] px-2 py-[1px] text-[10.5px] font-semibold text-amber">
                                      备用
                                    </span>
                                  )}
                                </div>
                                <p className="mt-1 mb-0 truncate font-mono text-[12px] text-ink-soft">
                                  {model.modelId}
                                </p>
                              </div>

                              <span className="shrink-0 rounded-[7px] border border-line bg-surface-subtle px-2 py-0.5 text-[11px] font-semibold text-muted">
                                {PROVIDER_SHORT_LABEL[model.provider]}
                              </span>
                            </div>

                            <div className="mt-3.5 flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-[12px] text-muted">
                              <span
                                className={`inline-flex items-center gap-1.5 font-medium ${statusConfig.textClass}`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${statusConfig.dot}`}
                                />
                                {statusConfig.label}
                              </span>

                              <span className="inline-flex items-center gap-1">
                                <Icon
                                  name="key"
                                  size={12}
                                  className={
                                    model.hasApiKey ? "text-accent" : "text-muted-light"
                                  }
                                />
                                <span>
                                  {model.hasApiKey ? model.apiKeyPreview : "环境变量"}
                                </span>
                              </span>

                              <span className="font-mono text-[11.5px] text-muted-light">
                                T={model.temperature.toFixed(1)} · {model.maxOutputTokens}
                              </span>
                            </div>

                            {model.lastTestStatus === "error" && model.lastTestMessage && (
                              <div className="mt-3 flex items-center gap-1.5 rounded-[9px] border border-[var(--red-border)] bg-[var(--red-bg)] px-2.5 py-1.5 text-[11.5px] text-red">
                                <Icon name="alert" size={13} className="shrink-0" />
                                <span className="truncate">{model.lastTestMessage}</span>
                              </div>
                            )}
                          </div>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                className="button secondary !min-h-[30px] !rounded-[8px] !px-2.5 !text-[12px]"
                                onClick={() => openEditDrawer(model)}
                              >
                                <Icon name="pencil" size={12} />
                                <span>编辑</span>
                              </button>
                              <button
                                type="button"
                                className="button ghost !min-h-[30px] !rounded-[8px] !px-2.5 !text-[12px]"
                                disabled={isTesting}
                                onClick={() => void handleTestModel(model.id)}
                              >
                                <Icon
                                  name="refresh"
                                  size={12}
                                  className={isTesting ? "animate-spin" : undefined}
                                />
                                <span>{isTesting ? "测试中" : "测连通"}</span>
                              </button>
                              <button
                                type="button"
                                className="button ghost !min-h-[30px] !rounded-[8px] !px-2 !text-[12px]"
                                onClick={() => openPlaygroundFor(model.id)}
                              >
                                调试
                              </button>
                            </div>

                            <div className="flex items-center gap-1">
                              {!isActive && (
                                <button
                                  type="button"
                                  className="button ghost !min-h-[30px] !rounded-[8px] !px-2 !text-[12px] !text-accent hover:!bg-surface-tint"
                                  onClick={() =>
                                    void updateRouting({ activeModelId: model.id })
                                  }
                                >
                                  设为主模型
                                </button>
                              )}
                              <button
                                type="button"
                                className="button ghost !min-h-[30px] !rounded-[8px] !px-2 !text-[12px]"
                                onClick={() => void handleToggleEnabled(model)}
                              >
                                {model.enabled ? "停用" : "启用"}
                              </button>

                              {confirmDeleteId === model.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    className="button ghost !min-h-[28px] !rounded-[7px] !px-2 !text-[11.5px]"
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    取消
                                  </button>
                                  <button
                                    type="button"
                                    className="button danger !min-h-[28px] !rounded-[7px] !px-2 !text-[11.5px]"
                                    onClick={() => void handleDeleteModel(model)}
                                  >
                                    确认
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  className="delete-task-btn !h-[30px] !w-[30px]"
                                  title="删除模型配置"
                                  aria-label={`删除 ${model.name}`}
                                  onClick={() => setConfirmDeleteId(model.id)}
                                >
                                  <Icon name="trash" size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}

                    {!searchQuery && (
                      <button
                        type="button"
                        onClick={() => openCreateDrawer()}
                        className="flex min-h-[160px] flex-col items-center justify-center gap-1.5 rounded-[18px] border border-dashed border-line-strong bg-surface-subtle/40 p-5 text-center transition-all hover:border-accent hover:bg-surface-tint/50"
                      >
                        <span className="grid h-9 w-9 place-items-center rounded-[11px] border border-line bg-paper text-accent shadow-xs">
                          <Icon name="plus" size={17} />
                        </span>
                        <span className="text-[13.5px] font-bold text-ink">
                          新增自定义模型
                        </span>
                        <span className="text-[12px] text-muted">
                          支持 OpenAI、DeepSeek、Claude、Gemini 或 Ollama
                        </span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Quick Presets Gallery */}
          {activeTab === "presets" && (
            <div className="flex flex-1 flex-col lg:min-h-0">
              <div className="mb-4 flex-none">
                <h2 className="m-0 text-[17px] font-bold tracking-[-0.01em] text-ink">
                  厂商快速预设
                </h2>
                <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                  选择常用厂商模板自动填充端点与默认模型，只需补全 API Key 即可使用。
                </p>
              </div>

              <div className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
                <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
                  {LLM_PRESETS.map((preset) => (
                    <article
                      key={preset.id}
                      className="flex flex-col justify-between rounded-[16px] border border-line bg-paper p-4 shadow-xs transition-all hover:border-[var(--line-tint)] hover:shadow-sm"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="m-0 text-[14.5px] font-bold text-ink">
                            {preset.label}
                          </h3>
                          <span className="shrink-0 rounded-full border border-[var(--line-tint)] bg-surface-tint px-2 py-0.5 text-[10.5px] font-semibold text-accent">
                            {preset.badge}
                          </span>
                        </div>
                        <p className="mt-1.5 mb-0 truncate font-mono text-[11.5px] text-ink-soft">
                          {preset.modelId}
                        </p>
                        <p className="mt-2 mb-0 line-clamp-2 text-[12.5px] leading-[1.5] text-muted">
                          {preset.description}
                        </p>
                      </div>

                      <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-line pt-3">
                        <span className="truncate font-mono text-[11px] text-muted-light">
                          {preset.envHint}
                        </span>
                        <button
                          type="button"
                          className="button secondary !min-h-[30px] shrink-0 !rounded-[8px] !px-2.5 !text-[12px]"
                          onClick={() => openCreateDrawer(preset)}
                        >
                          <Icon name="plus" size={12} />
                          <span>使用</span>
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Live Verification Playground (Fills Viewport Cleanly) */}
          {activeTab === "playground" && (
            <div className="flex flex-1 flex-col rounded-[20px] border border-line bg-paper p-5 shadow-xs lg:min-h-0">
              <div className="flex flex-none flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
                <div>
                  <h2 className="m-0 text-[16px] font-bold text-ink">实时调用验证</h2>
                  <p className="mt-0.5 mb-0 text-[12.5px] text-muted">
                    直接通过 Vercel AI SDK 验证已保存模型的实际回复与响应延迟。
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
                      size={13}
                    />
                    {playgroundOutput.ok ? "响应成功" : "调用失败"} ·{" "}
                    {playgroundOutput.latencyMs}ms
                  </span>
                )}
              </div>

              <form
                onSubmit={handlePlaygroundRun}
                className="mt-4 flex flex-none flex-col gap-3.5"
              >
                <div className="flex flex-wrap items-end gap-3">
                  <label className="flex min-w-[240px] flex-1 flex-col gap-1.5 sm:max-w-[360px]">
                    <span className="text-[12px] font-semibold text-ink-soft">
                      选择测试模型
                    </span>
                    <select
                      aria-label="选择测试模型"
                      className="field-input !min-h-[36px] !text-[13px]"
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

                  <div className="ml-auto flex items-center gap-2">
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
                      className="button primary compact"
                      disabled={
                        !playgroundModelId || !playgroundPrompt.trim() || playgroundRunning
                      }
                    >
                      <Icon
                        name={playgroundRunning ? "refresh" : "send"}
                        size={13}
                        className={playgroundRunning ? "animate-spin" : undefined}
                      />
                      <span>{playgroundRunning ? "正在调用…" : "发送测试"}</span>
                    </button>
                  </div>
                </div>

                <label className="flex flex-col gap-1.5">
                  <span className="text-[12px] font-semibold text-ink-soft">
                    测试提示词
                  </span>
                  <textarea
                    rows={3}
                    className="field-input resize-none !py-2.5 text-[13.5px] leading-[1.55]"
                    value={playgroundPrompt}
                    onChange={(e) => setPlaygroundPrompt(e.target.value)}
                    placeholder="输入一段问题或指令，测试模型的实际返回效果…"
                  />
                </label>
              </form>

              <div className="mt-4 flex min-h-[160px] flex-1 flex-col lg:min-h-0">
                <span className="mb-1.5 text-[12px] font-semibold text-ink-soft">
                  模型输出
                </span>
                {playgroundOutput ? (
                  <div
                    className={`flex-1 overflow-y-auto rounded-[14px] border p-4 text-[13.5px] leading-[1.7] whitespace-pre-wrap ${
                      playgroundOutput.ok
                        ? "border-[var(--line-tint)] bg-surface-tint/60 text-ink"
                        : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                    }`}
                  >
                    {playgroundOutput.text}
                  </div>
                ) : (
                  <div className="flex flex-1 flex-col items-center justify-center rounded-[14px] border border-dashed border-line bg-surface-subtle/50 p-6 text-center text-[13px] text-muted">
                    点击「发送测试」后，模型的实际返回内容与耗时将展示在这里。
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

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
              aria-label={
                isCreating ? "新建模型配置" : `编辑 ${editingModel?.name ?? "模型配置"}`
              }
              className="flex h-full w-full max-w-[540px] flex-col border-l border-line-strong bg-paper text-ink shadow-md"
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
                    <h2 className="m-0 truncate text-[16.5px] font-bold text-ink">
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
                  <p className="mt-1 mb-0 text-[12px] text-muted">
                    模型配置与密钥保存在浏览器本地 IndexedDB（`zhixueban_db`），仅在发起调用时经服务端代理转发。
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
                className="flex-1 space-y-5 overflow-y-auto px-6 py-5"
              >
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
                <fieldset className="m-0 space-y-3.5 border-0 p-0">
                  <legend className="section-kicker mb-1">基础信息</legend>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                <fieldset className="m-0 space-y-3.5 border-0 border-t border-line pt-4 p-0">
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
                <fieldset className="m-0 space-y-3.5 border-0 border-t border-line pt-4 p-0">
                  <legend className="section-kicker mb-1">生成参数与提示词</legend>

                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
                      className="field-input resize-y !py-2.5 leading-[1.55]"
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
            className="toast-pill fixed bottom-5 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium"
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
