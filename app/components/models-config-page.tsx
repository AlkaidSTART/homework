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
import { SPRING_SNAPPY } from "./motion-primitives";
import { ThemeToggle } from "./theme-toggle";
import { Icon } from "./ui-icon";

const ROUTING_MODE_OPTIONS: {
  id: LLMRoutingMode;
  shortLabel: string;
  description: string;
}[] = [
  {
    id: "llm-first",
    shortLabel: "大模型优先",
    description: "优先调用主模型；异常时自动回退备用模型或内置智能体",
  },
  {
    id: "agent-with-fallback",
    shortLabel: "智能体优先",
    description: "日常由内置智能体驱动；不可用或指定时切换大模型",
  },
  {
    id: "agent-only",
    shortLabel: "仅智能体",
    description: "离线模式，不发起任何外部大模型请求",
  },
];

const PROVIDER_SHORT_LABEL: Record<LLMProviderType, string> = {
  gateway: "Gateway",
  "openai-compatible": "OpenAI 兼容",
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Gemini",
};

const DENSE_INPUT_CLASS =
  "w-full h-8 rounded-[8px] border border-line-strong bg-paper px-2.5 text-[12.5px] text-ink placeholder:text-muted-light transition-colors focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/15";

const DENSE_SELECT_CLASS =
  "h-7 rounded-[7px] border border-line-strong bg-paper px-2 text-[12px] font-medium text-ink transition-colors focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/15";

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

  // Left-rail search & presets fold
  const [searchQuery, setSearchQuery] = useState("");
  const [presetsExpanded, setPresetsExpanded] = useState(true);

  // Selection & inline editor state
  const initialSelected = useMemo(() => {
    if (!initialData || initialData.models.length === 0) return null;
    return (
      initialData.models.find((m) => m.id === initialData.settings.activeModelId) ??
      initialData.models[0] ??
      null
    );
  }, [initialData]);

  const [selectedId, setSelectedId] = useState<string | null>(
    () => initialSelected?.id ?? null,
  );
  const [isCreating, setIsCreating] = useState<boolean>(
    () => (initialData ? initialData.models.length === 0 : false),
  );
  const [activePresetLabel, setActivePresetLabel] = useState<string | null>(null);
  const [form, setForm] = useState<ModelFormState>(() =>
    initialSelected ? modelToForm(initialSelected) : createEmptyForm(),
  );
  const [showKey, setShowKey] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [draftTesting, setDraftTesting] = useState(false);
  const [draftTestResult, setDraftTestResult] = useState<{
    ok: boolean;
    latencyMs: number;
    message: string;
  } | null>(null);

  // Docked live verification console
  const [playgroundModelId, setPlaygroundModelId] = useState(
    () => initialSelected?.id ?? "",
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

  const syncSelection = useCallback(
    (payload: LLMStorePublicPayload, preferredId?: string | null) => {
      setSettings(payload.settings);
      setModels(payload.models);

      if (payload.models.length === 0) {
        setSelectedId(null);
        setIsCreating(true);
        setForm(createEmptyForm());
        setPlaygroundModelId("");
        return;
      }

      const targetId =
        preferredId && payload.models.some((m) => m.id === preferredId)
          ? preferredId
          : selectedId && payload.models.some((m) => m.id === selectedId)
            ? selectedId
            : (payload.settings.activeModelId ?? payload.models[0].id);

      const targetModel =
        payload.models.find((m) => m.id === targetId) ?? payload.models[0];

      if (preferredId !== undefined || !isCreating) {
        setSelectedId(targetModel.id);
        setIsCreating(false);
        setActivePresetLabel(null);
        setForm(modelToForm(targetModel));
      }

      setPlaygroundModelId((prev) => {
        if (preferredId && payload.models.some((m) => m.id === preferredId)) {
          return preferredId;
        }
        if (prev && payload.models.some((m) => m.id === prev)) return prev;
        return payload.settings.activeModelId ?? payload.models[0]?.id ?? "";
      });
    },
    [isCreating, selectedId],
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
          setSettings(data.settings);
          setModels(data.models);
          if (data.models.length > 0) {
            const first =
              data.models.find((m) => m.id === data.settings.activeModelId) ??
              data.models[0];
            setSelectedId(first.id);
            setIsCreating(false);
            setForm(modelToForm(first));
            setPlaygroundModelId(first.id);
          } else {
            setIsCreating(true);
            setForm(createEmptyForm());
          }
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
  }, [initialData, showToast]);

  const enabledModels = useMemo(() => models.filter((m) => m.enabled), [models]);
  const activeModel = useMemo(
    () => models.find((m) => m.id === settings.activeModelId) ?? null,
    [models, settings.activeModelId],
  );
  const selectedModel = useMemo(
    () => (!isCreating && selectedId ? models.find((m) => m.id === selectedId) ?? null : null),
    [isCreating, models, selectedId],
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

  const dirty = useMemo(
    () => (isCreating ? true : isFormDirty(form, selectedModel)),
    [form, isCreating, selectedModel],
  );

  const selectModel = (model: LLMModelConfigPublic) => {
    setIsCreating(false);
    setActivePresetLabel(null);
    setSelectedId(model.id);
    setForm(modelToForm(model));
    setShowKey(false);
    setDraftTestResult(null);
    setConfirmDeleteId(null);
    setPlaygroundModelId(model.id);
  };

  const startCreate = (preset?: LLMProviderPreset) => {
    setIsCreating(true);
    setActivePresetLabel(preset?.label ?? null);
    setForm(createEmptyForm(preset));
    setShowKey(false);
    setDraftTestResult(null);
    setConfirmDeleteId(null);
  };

  const cancelCreate = () => {
    if (models.length === 0) return;
    const target =
      models.find((m) => m.id === selectedId) ?? activeModel ?? models[0];
    selectModel(target);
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
      setSettings(data.settings);
      setModels(data.models);
      if (selectedModel) {
        const refreshed = data.models.find((m) => m.id === selectedModel.id);
        if (refreshed && !dirty) {
          setForm(modelToForm(refreshed));
        }
      }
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
      syncSelection(data, nextId);
      setDraftTestResult(null);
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
        setSettings(data.store.settings);
        setModels(data.store.models);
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
        setSettings(data.store.settings);
        setModels(data.store.models);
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
    setSettings(data.settings);
    setModels(data.models);
    if (selectedModel?.id === model.id) {
      setForm((prev) => ({ ...prev, enabled: !model.enabled }));
    }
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
    syncSelection(data, null);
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
        setSettings(data.store.settings);
        setModels(data.store.models);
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
  const isSelectedActive = Boolean(selectedModel && settings.activeModelId === selectedModel.id);
  const isSelectedFallback = Boolean(
    selectedModel && settings.fallbackModelId === selectedModel.id,
  );
  const isSelectedTesting = Boolean(selectedModel && testingId === selectedModel.id);

  const activeTelemetry = draftTestResult
    ? {
        ok: draftTestResult.ok,
        latencyMs: draftTestResult.latencyMs,
        message: draftTestResult.message,
        label: draftTestResult.ok ? "草稿连通通过" : "草稿测试失败",
      }
    : selectedModel &&
        selectedModel.lastTestStatus &&
        selectedModel.lastTestStatus !== "idle"
      ? {
          ok: selectedModel.lastTestStatus === "ok",
          latencyMs: selectedModel.lastTestLatencyMs ?? 0,
          message: selectedModel.lastTestMessage ?? "",
          label: selectedModel.lastTestStatus === "ok" ? "最近连通正常" : "最近测试失败",
        }
      : null;

  return (
    <div className="relative flex h-dvh w-full flex-col overflow-hidden bg-canvas text-ink">
      {/* Row 1: Compact Top Bar */}
      <header className="surface-glass relative z-20 flex h-12 flex-none items-center justify-between gap-3 border-b border-line px-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <Link
            href="/"
            className="inline-flex h-7 items-center gap-1.5 rounded-[8px] border border-line bg-paper px-2.5 text-[12px] font-semibold text-ink-soft shadow-xs transition-colors hover:border-line-strong hover:text-ink"
          >
            <Icon name="arrowLeft" size={13} />
            <span>工作台</span>
          </Link>
          <span className="hidden h-3.5 w-px bg-line sm:inline-block" />
          <div className="flex min-w-0 items-center gap-1.5 text-[12.5px]">
            <span className="hidden text-muted sm:inline">系统配置</span>
            <span className="hidden text-muted/50 sm:inline">/</span>
            <strong className="truncate font-bold text-ink">大模型配置</strong>
          </div>
          <span className="hidden items-center gap-1.5 rounded-full border border-[var(--line-tint)] bg-surface-tint px-2 py-0.5 text-[11px] font-semibold text-emerald md:inline-flex">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald" />
            <span>
              {enabledModels.length}/{models.length} 已启用
            </span>
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Inline Segmented Routing Mode */}
          <div
            className="hidden items-center rounded-[9px] border border-line bg-surface-subtle p-0.5 md:inline-flex"
            role="group"
            aria-label="调用策略"
          >
            {ROUTING_MODE_OPTIONS.map((option) => {
              const selected = settings.mode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  title={option.description}
                  aria-pressed={selected}
                  disabled={savingRouting}
                  onClick={() => void updateRouting({ mode: option.id })}
                  className={`h-6 rounded-[7px] px-2.5 text-[11.5px] font-semibold transition-all ${
                    selected
                      ? "bg-accent text-white shadow-xs"
                      : "text-muted hover:text-ink"
                  }`}
                >
                  {option.shortLabel}
                </button>
              );
            })}
          </div>

          <ThemeToggle />

          <button
            type="button"
            className="button primary !min-h-[30px] !rounded-[8px] !px-2.5 !text-[12px]"
            onClick={() => startCreate()}
          >
            <Icon name="plus" size={14} />
            <span>新增模型</span>
          </button>
        </div>
      </header>

      {/* Row 2: Compact Routing Pipeline Strip */}
      <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-b border-line bg-surface-subtle px-3.5 py-2 text-[12px] sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Mobile mode selector */}
          <select
            aria-label="调用策略"
            className={`${DENSE_SELECT_CLASS} md:hidden`}
            value={settings.mode}
            onChange={(e) =>
              void updateRouting({ mode: e.target.value as LLMRoutingMode })
            }
          >
            {ROUTING_MODE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.shortLabel}
              </option>
            ))}
          </select>

          <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-[0.04em] text-muted uppercase">
            <Icon name="zap" size={12} className="text-emerald" />
            <span>路由链路</span>
          </span>

          {settings.mode === "agent-only" ? (
            <div className="flex items-center gap-2">
              <span className="rounded-[6px] bg-forest px-2 py-0.5 text-[11.5px] font-semibold text-lime">
                内置伴学智能体
              </span>
              <span className="text-[11.5px] text-muted">
                离线模式 · 不发起外部大模型请求
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {settings.mode === "agent-with-fallback" && (
                <>
                  <span className="rounded-[6px] border border-[var(--line-tint)] bg-surface-tint px-2 py-0.5 text-[11.5px] font-semibold text-emerald">
                    内置智能体
                  </span>
                  <Icon name="arrowRight" size={12} className="text-muted-light" />
                </>
              )}

              <label className="inline-flex items-center gap-1">
                <span className="text-[11px] font-semibold text-muted">主</span>
                <select
                  aria-label="主调用模型"
                  className={`${DENSE_SELECT_CLASS} max-w-[190px] sm:max-w-[220px]`}
                  value={settings.activeModelId ?? ""}
                  onChange={(e) =>
                    void updateRouting({ activeModelId: e.target.value || null })
                  }
                >
                  <option value="">未指定主模型</option>
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.modelId})
                      {!m.enabled ? " · 停用" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <Icon name="arrowRight" size={12} className="text-muted-light" />

              <label className="inline-flex items-center gap-1">
                <span className="text-[11px] font-semibold text-muted">备</span>
                <select
                  aria-label="备用回退模型"
                  className={`${DENSE_SELECT_CLASS} max-w-[180px] sm:max-w-[210px]`}
                  value={settings.fallbackModelId ?? ""}
                  onChange={(e) =>
                    void updateRouting({ fallbackModelId: e.target.value || null })
                  }
                >
                  <option value="">无备用（直退智能体）</option>
                  {models
                    .filter((m) => m.id !== settings.activeModelId)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.modelId})
                        {!m.enabled ? " · 停用" : ""}
                      </option>
                    ))}
                </select>
              </label>

              {settings.mode === "llm-first" && (
                <>
                  <Icon name="arrowRight" size={12} className="text-muted-light" />
                  <span className="rounded-[6px] border border-line bg-paper px-2 py-0.5 text-[11px] font-medium text-muted">
                    智能体兜底
                  </span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="hidden items-center gap-2.5 text-[11.5px] text-muted lg:flex">
          {savingRouting ? (
            <span className="font-medium text-emerald">正在同步策略…</span>
          ) : activeModel ? (
            <>
              <span className="font-mono text-[11px] text-ink-soft">
                {PROVIDER_SHORT_LABEL[activeModel.provider]} · T={activeModel.temperature} ·{" "}
                {activeModel.maxOutputTokens} tok
              </span>
              <button
                type="button"
                disabled={testingId === activeModel.id}
                onClick={() => void handleTestModel(activeModel.id)}
                className="inline-flex h-6 items-center gap-1 rounded-[6px] border border-line bg-paper px-2 text-[11px] font-semibold text-ink-soft transition-colors hover:border-line-strong hover:text-ink disabled:opacity-50"
              >
                <Icon
                  name="refresh"
                  size={11}
                  className={testingId === activeModel.id ? "animate-spin" : undefined}
                />
                <span>{testingId === activeModel.id ? "测试中" : "测主模型"}</span>
              </button>
            </>
          ) : (
            <span>Vercel AI SDK 多厂商路由</span>
          )}
        </div>
      </div>

      {/* Row 3: Split-Pane Workbench */}
      <div className="grid min-h-0 flex-1 grid-cols-1 overflow-y-auto lg:grid-cols-[310px_1fr] lg:overflow-hidden xl:grid-cols-[340px_1fr]">
        {/* Left Rail: Dense Model Inventory + Quick Presets */}
        <aside className="flex flex-col border-b border-line bg-sidebar/60 lg:min-h-0 lg:border-r lg:border-b-0">
          {/* Search & Count */}
          <div className="flex flex-none items-center gap-2 border-b border-line px-3 py-2">
            <div className="relative flex-1">
              <Icon
                name="search"
                size={13}
                className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-light"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="筛选名称、模型 ID、提供方…"
                className="h-7 w-full rounded-[7px] border border-line bg-paper pr-2 pl-7 text-[12px] text-ink placeholder:text-muted-light focus:border-emerald focus:outline-none"
              />
            </div>
            <span className="shrink-0 font-mono text-[11px] font-semibold text-muted tabular-nums">
              {filteredModels.length}/{models.length}
            </span>
          </div>

          {/* Model Rows */}
          <div className="max-h-[260px] flex-1 divide-y divide-line overflow-y-auto lg:min-h-0 lg:max-h-none">
            {isCreating && (
              <div className="flex items-center justify-between gap-2 bg-surface-tint px-3 py-2.5 shadow-[inset_2.5px_0_0_var(--emerald)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full bg-emerald" />
                    <span className="truncate text-[12.5px] font-bold text-ink">
                      {form.name.trim() || "新建模型配置"}
                    </span>
                  </div>
                  <p className="mt-0.5 mb-0 truncate font-mono text-[11px] text-emerald">
                    {form.modelId.trim() || "待填写模型 ID"}
                  </p>
                </div>
                <span className="shrink-0 rounded-[5px] bg-forest px-1.5 py-0.5 text-[10px] font-bold text-lime">
                  新建
                </span>
              </div>
            )}

            {loading ? (
              <div className="flex flex-col gap-2 p-3">
                <div className="skeleton-shimmer h-12 rounded-[8px]" />
                <div className="skeleton-shimmer h-12 rounded-[8px]" />
              </div>
            ) : filteredModels.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="m-0 text-[12.5px] font-semibold text-ink">
                  {models.length === 0 ? "暂无已配置模型" : "没有匹配的模型"}
                </p>
                <p className="mt-1 mb-0 text-[11.5px] text-muted">
                  {models.length === 0
                    ? "从下方选择预设或直接在右侧新建配置"
                    : "尝试清空筛选关键词"}
                </p>
              </div>
            ) : (
              filteredModels.map((model) => {
                const isSelected = !isCreating && selectedId === model.id;
                const isActive = settings.activeModelId === model.id;
                const isFallback = settings.fallbackModelId === model.id;

                const statusDotClass = !model.enabled
                  ? "bg-muted-light/50"
                  : model.lastTestStatus === "ok"
                    ? "bg-emerald"
                    : model.lastTestStatus === "error"
                      ? "bg-red"
                      : "bg-amber";

                return (
                  <button
                    key={model.id}
                    type="button"
                    onClick={() => selectModel(model)}
                    className={`flex w-full flex-col gap-1 px-3 py-2.5 text-left transition-colors ${
                      isSelected
                        ? "bg-paper shadow-[inset_2.5px_0_0_var(--emerald)]"
                        : "hover:bg-surface-hover/70"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1.5">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span
                          className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`}
                          title={
                            !model.enabled
                              ? "已停用"
                              : model.lastTestStatus === "ok"
                                ? "最近测试通过"
                                : model.lastTestStatus === "error"
                                  ? "最近测试失败"
                                  : "未测试"
                          }
                        />
                        <span
                          className={`truncate text-[12.5px] font-semibold ${
                            model.enabled ? "text-ink" : "text-muted"
                          }`}
                        >
                          {model.name}
                        </span>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {isActive && (
                          <span className="rounded-[4px] bg-forest px-1.5 py-[1px] text-[10px] font-bold text-lime">
                            主
                          </span>
                        )}
                        {isFallback && (
                          <span className="rounded-[4px] bg-[var(--amber-bg)] px-1.5 py-[1px] text-[10px] font-bold text-amber">
                            备
                          </span>
                        )}
                        {!model.enabled && (
                          <span className="rounded-[4px] bg-surface-hover px-1.5 py-[1px] text-[10px] font-medium text-muted">
                            停用
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex w-full items-center justify-between gap-2 text-[11px] text-muted">
                      <span className="truncate font-mono text-ink-soft/85">
                        {model.modelId}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1.5">
                        <span>{PROVIDER_SHORT_LABEL[model.provider]}</span>
                        <Icon
                          name="key"
                          size={11}
                          className={model.hasApiKey ? "text-emerald" : "text-muted-light/60"}
                        />
                        {model.lastTestStatus === "ok" && model.lastTestLatencyMs ? (
                          <span className="font-mono text-[10.5px] text-emerald tabular-nums">
                            {model.lastTestLatencyMs}ms
                          </span>
                        ) : null}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Compact Quick Presets Dock */}
          <div className="flex-none border-t border-line bg-paper/75 px-3 py-2.5">
            <button
              type="button"
              onClick={() => setPresetsExpanded((v) => !v)}
              className="flex w-full items-center justify-between text-[11px] font-semibold tracking-[0.04em] text-muted uppercase hover:text-ink"
            >
              <span className="inline-flex items-center gap-1.5">
                <Icon name="sparkles" size={12} className="text-emerald" />
                <span>快速预设 ({LLM_PRESETS.length})</span>
              </span>
              <Icon
                name={presetsExpanded ? "chevronDown" : "chevronRight"}
                size={13}
              />
            </button>

            {presetsExpanded && (
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                {LLM_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() => startCreate(preset)}
                    className="group flex flex-col rounded-[8px] border border-line bg-surface-subtle px-2 py-1.5 text-left transition-colors hover:border-[var(--line-tint)] hover:bg-surface-tint"
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="truncate text-[11.5px] font-semibold text-ink">
                        {preset.label}
                      </span>
                      <Icon
                        name="plus"
                        size={11}
                        className="shrink-0 text-muted-light group-hover:text-emerald"
                      />
                    </div>
                    <span className="mt-0.5 truncate font-mono text-[10px] text-muted">
                      {preset.modelId}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </aside>

        {/* Right Pane: Inline Inspector / Editor + Docked Verification Console */}
        <main className="flex min-w-0 flex-col bg-paper lg:min-h-0">
          {/* Inspector Header */}
          <div className="flex flex-none flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5 sm:px-5">
            <div className="flex min-w-0 items-center gap-2">
              {isCreating ? (
                <>
                  <span className="rounded-[6px] bg-forest px-2 py-0.5 text-[11px] font-bold text-lime">
                    新建模型
                  </span>
                  <h1 className="m-0 truncate text-[14.5px] font-bold text-ink">
                    {form.name.trim() || "自定义大模型配置"}
                  </h1>
                  {activePresetLabel && (
                    <span className="hidden rounded-[5px] border border-[var(--line-tint)] bg-surface-tint px-1.5 py-0.5 text-[11px] font-medium text-emerald sm:inline">
                      预设 · {activePresetLabel}
                    </span>
                  )}
                </>
              ) : selectedModel ? (
                <>
                  <h1 className="m-0 truncate text-[14.5px] font-bold text-ink">
                    {selectedModel.name}
                  </h1>
                  <span className="hidden rounded-[5px] border border-line bg-surface-subtle px-1.5 py-0.5 font-mono text-[11px] text-muted sm:inline">
                    {providerMeta.sdkPackage}
                  </span>
                  {isSelectedActive && (
                    <span className="rounded-[5px] bg-forest px-1.5 py-0.5 text-[10.5px] font-bold text-lime">
                      当前主模型
                    </span>
                  )}
                  {isSelectedFallback && (
                    <span className="rounded-[5px] bg-[var(--amber-bg)] px-1.5 py-0.5 text-[10.5px] font-bold text-amber">
                      备用模型
                    </span>
                  )}
                  {dirty && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber">
                      <span className="h-1.5 w-1.5 rounded-full bg-amber" />
                      未保存
                    </span>
                  )}
                </>
              ) : (
                <h1 className="m-0 text-[14.5px] font-bold text-ink">模型配置</h1>
              )}
            </div>

            {/* Action Cluster */}
            <div className="flex flex-wrap items-center gap-1.5">
              {isCreating ? (
                models.length > 0 && (
                  <button
                    type="button"
                    className="button ghost !min-h-[28px] !px-2.5 !text-[12px]"
                    onClick={cancelCreate}
                  >
                    取消新建
                  </button>
                )
              ) : selectedModel ? (
                <>
                  {!isSelectedActive && (
                    <button
                      type="button"
                      className="button secondary !min-h-[28px] !rounded-[7px] !px-2.5 !text-[11.5px]"
                      onClick={() =>
                        void updateRouting({ activeModelId: selectedModel.id })
                      }
                    >
                      设为主模型
                    </button>
                  )}
                  {!isSelectedActive && !isSelectedFallback && (
                    <button
                      type="button"
                      className="button ghost !min-h-[28px] !rounded-[7px] !px-2 !text-[11.5px]"
                      onClick={() =>
                        void updateRouting({ fallbackModelId: selectedModel.id })
                      }
                    >
                      设为备用
                    </button>
                  )}
                  <button
                    type="button"
                    className="button ghost !min-h-[28px] !rounded-[7px] !px-2 !text-[11.5px]"
                    onClick={() => void handleToggleEnabled(selectedModel)}
                  >
                    {selectedModel.enabled ? "停用" : "启用"}
                  </button>
                  <button
                    type="button"
                    className="button secondary !min-h-[28px] !rounded-[7px] !px-2.5 !text-[11.5px]"
                    disabled={isSelectedTesting}
                    onClick={() => void handleTestModel(selectedModel.id)}
                  >
                    <Icon
                      name="refresh"
                      size={12}
                      className={isSelectedTesting ? "animate-spin" : undefined}
                    />
                    <span>{isSelectedTesting ? "测试中" : "测连通"}</span>
                  </button>

                  {confirmDeleteId === selectedModel.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        className="button secondary !min-h-[28px] !rounded-[7px] !px-2 !text-[11.5px]"
                        onClick={() => setConfirmDeleteId(null)}
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        className="button danger !min-h-[28px] !rounded-[7px] !px-2.5 !text-[11.5px]"
                        onClick={() => void handleDeleteModel(selectedModel)}
                      >
                        确认删除
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="tiny-icon-button !h-7 !w-7 !rounded-[7px] hover:!border-[var(--red-border)] hover:!bg-[var(--red-bg)] hover:!text-red"
                      title="删除模型配置"
                      aria-label={`删除 ${selectedModel.name}`}
                      onClick={() => setConfirmDeleteId(selectedModel.id)}
                    >
                      <Icon name="trash" size={13} />
                    </button>
                  )}
                </>
              ) : null}
            </div>
          </div>

          {/* Inline Telemetry Strip (when test info exists) */}
          {activeTelemetry && (
            <div
              className={`flex flex-none items-center justify-between gap-3 border-b px-4 py-1.5 text-[11.5px] sm:px-5 ${
                activeTelemetry.ok
                  ? "border-[var(--line-tint)] bg-surface-tint text-emerald"
                  : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
              }`}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                <Icon
                  name={activeTelemetry.ok ? "checkCircle" : "alert"}
                  size={13}
                  className="shrink-0"
                />
                <strong className="shrink-0 font-semibold">{activeTelemetry.label}</strong>
                {activeTelemetry.message && (
                  <span className="truncate opacity-90">· {activeTelemetry.message}</span>
                )}
              </div>
              <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums">
                {activeTelemetry.latencyMs}ms
              </span>
            </div>
          )}

          {/* Dense Configuration Form */}
          <form
            className="flex flex-1 flex-col lg:min-h-0"
            onSubmit={handleSaveModel}
          >
            <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
              <div className="grid grid-cols-1 gap-x-4 gap-y-3 md:grid-cols-2">
                {/* Provider */}
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold text-ink-soft">
                      提供方（Provider）
                    </span>
                    <span className="font-mono text-[10.5px] text-muted-light">
                      {providerMeta.sdkPackage}
                    </span>
                  </div>
                  <select
                    className={DENSE_INPUT_CLASS}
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

                {/* Name */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] font-semibold text-ink-soft">
                    配置名称
                  </span>
                  <input
                    required
                    className={DENSE_INPUT_CLASS}
                    value={form.name}
                    onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                    placeholder="如 DeepSeek 辅导模型"
                  />
                </label>

                {/* Model ID */}
                <label className="flex flex-col gap-1">
                  <span className="text-[11.5px] font-semibold text-ink-soft">
                    模型 ID（Model ID）
                  </span>
                  <input
                    required
                    className={`${DENSE_INPUT_CLASS} font-mono`}
                    value={form.modelId}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, modelId: e.target.value }))
                    }
                    placeholder={providerMeta.modelPlaceholder}
                  />
                </label>

                {/* API Key */}
                <label className="flex flex-col gap-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11.5px] font-semibold text-ink-soft">
                      API Key
                    </span>
                    <div className="flex items-center gap-2 text-[10.5px]">
                      {selectedModel?.hasApiKey && !form.clearApiKey && (
                        <span className="font-mono text-emerald">
                          已存 {selectedModel.apiKeyPreview}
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
                          清除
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
                      className={`${DENSE_INPUT_CLASS} pr-8 font-mono`}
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
                          : `留空读取 ${providerMeta.envVar}`
                      }
                      autoComplete="off"
                    />
                    <button
                      type="button"
                      className="absolute right-1.5 grid h-6 w-6 place-items-center rounded-[6px] border-0 bg-transparent text-muted hover:bg-surface-hover hover:text-ink"
                      onClick={() => setShowKey((s) => !s)}
                      aria-label={showKey ? "隐藏密钥" : "显示密钥"}
                    >
                      <Icon name={showKey ? "eyeOff" : "eye"} size={13} />
                    </button>
                  </div>
                </label>

                {/* Base URL + Sampling Parameters in a compact 12-col row */}
                <div className="grid grid-cols-1 gap-3 md:col-span-2 md:grid-cols-12">
                  <label className="flex flex-col gap-1 md:col-span-6">
                    <span className="text-[11.5px] font-semibold text-ink-soft">
                      Base URL
                      <span className="ml-1 font-normal text-muted-light">
                        {providerMeta.requiresBaseURL ? "（必填）" : "（可选代理）"}
                      </span>
                    </span>
                    <input
                      required={providerMeta.requiresBaseURL}
                      className={`${DENSE_INPUT_CLASS} font-mono`}
                      value={form.baseURL}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, baseURL: e.target.value }))
                      }
                      placeholder={
                        providerMeta.defaultBaseURL ?? "https://api.example.com/v1"
                      }
                    />
                  </label>

                  <label className="flex flex-col gap-1 md:col-span-3">
                    <div className="flex items-center justify-between text-[11.5px] font-semibold text-ink-soft">
                      <span>Temperature</span>
                      <span className="font-mono text-emerald tabular-nums">
                        {form.temperature.toFixed(1)}
                      </span>
                    </div>
                    <div className="flex h-8 items-center rounded-[8px] border border-line bg-surface-subtle px-2.5">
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
                        className="w-full accent-emerald"
                      />
                    </div>
                  </label>

                  <label className="flex flex-col gap-1 md:col-span-3">
                    <span className="text-[11.5px] font-semibold text-ink-soft">
                      Max Tokens
                    </span>
                    <input
                      type="number"
                      min={64}
                      max={32768}
                      step={64}
                      className={`${DENSE_INPUT_CLASS} font-mono tabular-nums`}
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

                {/* System Prompt */}
                <label className="flex flex-col gap-1 md:col-span-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-semibold text-ink-soft">
                      补充系统提示词（可选）
                    </span>
                    <span className="text-[10.5px] text-muted-light">
                      密钥仅保存在服务端本地 `.data/llm-configs.json`
                    </span>
                  </div>
                  <textarea
                    rows={2}
                    className="w-full resize-y rounded-[8px] border border-line-strong bg-paper px-2.5 py-1.5 text-[12.5px] leading-[1.5] text-ink placeholder:text-muted-light transition-colors focus:border-emerald focus:outline-none focus:ring-2 focus:ring-emerald/15"
                    value={form.systemPrompt}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, systemPrompt: e.target.value }))
                    }
                    placeholder="例如：优先用中文分点回答，代码示例使用 Java 17 语法。"
                  />
                </label>
              </div>

              {/* Compact Form Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <div className="flex flex-wrap items-center gap-4">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-soft">
                    <input
                      type="checkbox"
                      checked={form.enabled}
                      onChange={(e) =>
                        setForm((prev) => ({ ...prev, enabled: e.target.checked }))
                      }
                      className="h-3.5 w-3.5 accent-emerald"
                    />
                    <span>启用该模型</span>
                  </label>

                  {isCreating && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] text-ink-soft">
                      <input
                        type="checkbox"
                        checked={form.setAsActive}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            setAsActive: e.target.checked,
                          }))
                        }
                        className="h-3.5 w-3.5 accent-emerald"
                      />
                      <span>保存后设为主模型</span>
                    </label>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    className="button secondary !min-h-[30px] !rounded-[8px] !px-3 !text-[12px]"
                    disabled={draftTesting || !form.modelId.trim()}
                    onClick={() => void handleTestDraft()}
                  >
                    <Icon
                      name="refresh"
                      size={12}
                      className={draftTesting ? "animate-spin" : undefined}
                    />
                    <span>{draftTesting ? "测试中…" : "保存前测试"}</span>
                  </button>

                  {!isCreating && dirty && selectedModel && (
                    <button
                      type="button"
                      className="button ghost !min-h-[30px] !rounded-[8px] !px-2.5 !text-[12px]"
                      onClick={() => {
                        setForm(modelToForm(selectedModel));
                        setDraftTestResult(null);
                      }}
                    >
                      还原
                    </button>
                  )}

                  <button
                    type="submit"
                    className="button primary !min-h-[30px] !rounded-[8px] !px-3.5 !text-[12px]"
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
            </div>
          </form>

          {/* Docked Live Verification Console */}
          <section className="flex-none border-t border-line bg-surface-subtle px-4 py-3 sm:px-5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1 text-[11.5px] font-bold text-ink">
                  <Icon name="code" size={13} className="text-emerald" />
                  <span>快速调用验证</span>
                </span>
                <select
                  aria-label="选择验证模型"
                  className={`${DENSE_SELECT_CLASS} max-w-[220px]`}
                  value={playgroundModelId}
                  onChange={(e) => setPlaygroundModelId(e.target.value)}
                  disabled={models.length === 0}
                >
                  {models.length === 0 ? (
                    <option value="">请先创建模型</option>
                  ) : (
                    models.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} ({m.modelId})
                      </option>
                    ))
                  )}
                </select>
              </div>

              {playgroundOutput && (
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 font-mono font-semibold ${
                      playgroundOutput.ok
                        ? "bg-surface-tint text-emerald"
                        : "bg-[var(--red-bg)] text-red"
                    }`}
                  >
                    {playgroundOutput.ok ? "OK" : "ERR"} · {playgroundOutput.latencyMs}ms
                  </span>
                  <button
                    type="button"
                    className="border-0 bg-transparent p-0 text-muted hover:text-ink"
                    onClick={() => setPlaygroundOutput(null)}
                  >
                    清空
                  </button>
                </div>
              )}
            </div>

            <form className="flex items-center gap-2" onSubmit={handlePlaygroundRun}>
              <input
                className={`${DENSE_INPUT_CLASS} flex-1`}
                value={playgroundPrompt}
                onChange={(e) => setPlaygroundPrompt(e.target.value)}
                placeholder="输入测试提示词，直接通过 Vercel AI SDK 验证模型响应…"
              />
              <button
                type="submit"
                className="button primary !min-h-[32px] shrink-0 !rounded-[8px] !px-3 !text-[12px]"
                disabled={!playgroundModelId || !playgroundPrompt.trim() || playgroundRunning}
              >
                <Icon name="send" size={12} />
                <span>{playgroundRunning ? "调用中…" : "发送测试"}</span>
              </button>
            </form>

            {playgroundOutput && (
              <div
                className={`mt-2 max-h-[112px] overflow-y-auto rounded-[8px] border px-3 py-2 text-[12px] leading-[1.55] whitespace-pre-wrap ${
                  playgroundOutput.ok
                    ? "border-[var(--line-tint)] bg-paper text-ink"
                    : "border-[var(--red-border)] bg-[var(--red-bg)] text-red"
                }`}
              >
                {playgroundOutput.text}
              </div>
            )}
          </section>
        </main>
      </div>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast-pill fixed bottom-5 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-4 py-2 text-[12.5px] font-medium"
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
