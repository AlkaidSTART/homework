"use client";

import { mutateLLMStoreDb, readLLMStoreDb } from "./indexeddb";
import {
  hasConfiguredLLMApi,
  isModelApiConfigured,
  toPublicLLMStore,
} from "./llm-helpers";
import {
  LLM_PROVIDER_META,
  type LLMModelConfig,
  type LLMProviderType,
  type LLMRoutingMode,
  type LLMRoutingSettings,
  type LLMStoreData,
  type LLMStorePublicPayload,
} from "./llm-types";

const VALID_PROVIDERS = new Set<LLMProviderType>([
  "gateway",
  "openai-compatible",
  "openai",
  "anthropic",
  "google",
]);

const VALID_MODES = new Set<LLMRoutingMode>(["llm", "agent"]);

export async function loadLLMStorePublic(): Promise<LLMStorePublicPayload> {
  const data = await readLLMStoreDb();
  return toPublicLLMStore(data);
}

export async function loadLLMStoreFull(): Promise<LLMStoreData> {
  return readLLMStoreDb();
}

export interface CreateLLMModelInput {
  name?: string;
  provider?: LLMProviderType;
  modelId?: string;
  apiKey?: string;
  baseURL?: string;
  temperature?: number;
  maxOutputTokens?: number;
  systemPrompt?: string;
  enabled?: boolean;
  setAsActive?: boolean;
}

export async function createLLMModelInIDB(
  body: CreateLLMModelInput,
): Promise<
  | { ok: true; createdId: string; store: LLMStorePublicPayload }
  | { ok: false; error: string }
> {
  const name = body.name?.trim();
  const provider = body.provider;
  const modelId = body.modelId?.trim();
  const baseURL = body.baseURL?.trim() ?? "";

  if (!name) return { ok: false, error: "请填写模型配置名称" };
  if (!provider || !VALID_PROVIDERS.has(provider)) {
    return { ok: false, error: "不支持的模型提供方类型" };
  }
  if (!modelId) return { ok: false, error: "请填写模型 ID" };
  if (LLM_PROVIDER_META[provider].requiresBaseURL && !baseURL) {
    return { ok: false, error: "OpenAI 兼容接口必须填写 Base URL" };
  }

  const temperature =
    typeof body.temperature === "number" && Number.isFinite(body.temperature)
      ? Math.min(2, Math.max(0, body.temperature))
      : 0.7;

  const maxOutputTokens =
    typeof body.maxOutputTokens === "number" && Number.isFinite(body.maxOutputTokens)
      ? Math.min(32768, Math.max(64, Math.round(body.maxOutputTokens)))
      : 2048;

  const now = new Date().toISOString();
  const created: LLMModelConfig = {
    id: `llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    provider,
    modelId,
    apiKey: body.apiKey?.trim() ?? "",
    baseURL,
    temperature,
    maxOutputTokens,
    systemPrompt: body.systemPrompt?.trim() ?? "",
    enabled: body.enabled ?? true,
    lastTestStatus: "idle",
    createdAt: now,
    updatedAt: now,
  };

  const { data } = await mutateLLMStoreDb((draft) => {
    draft.models.unshift(created);
    if (
      isModelApiConfigured(created) &&
      (body.setAsActive || !draft.settings.activeModelId)
    ) {
      draft.settings.activeModelId = created.id;
    }
  });

  return {
    ok: true,
    createdId: created.id,
    store: toPublicLLMStore(data),
  };
}

export interface UpdateLLMModelInput {
  name?: string;
  provider?: LLMProviderType;
  modelId?: string;
  apiKey?: string;
  clearApiKey?: boolean;
  baseURL?: string;
  temperature?: number;
  maxOutputTokens?: number;
  systemPrompt?: string;
  enabled?: boolean;
}

export async function updateLLMModelInIDB(
  id: string,
  body: UpdateLLMModelInput,
): Promise<
  | { ok: true; store: LLMStorePublicPayload }
  | { ok: false; error: string }
> {
  const { data, result } = await mutateLLMStoreDb((draft) => {
    const target = draft.models.find((m) => m.id === id);
    if (!target) {
      return { error: "未找到该模型配置" };
    }

    const nextProvider = body.provider ?? target.provider;
    if (!VALID_PROVIDERS.has(nextProvider)) {
      return { error: "不支持的模型提供方类型" };
    }

    const nextBaseURL =
      body.baseURL !== undefined ? body.baseURL.trim() : (target.baseURL ?? "");
    if (LLM_PROVIDER_META[nextProvider].requiresBaseURL && !nextBaseURL) {
      return { error: "OpenAI 兼容接口必须填写 Base URL" };
    }

    if (body.name !== undefined) {
      const trimmed = body.name.trim();
      if (!trimmed) return { error: "配置名称不能为空" };
      target.name = trimmed;
    }

    if (body.modelId !== undefined) {
      const trimmed = body.modelId.trim();
      if (!trimmed) return { error: "模型 ID 不能为空" };
      target.modelId = trimmed;
    }

    target.provider = nextProvider;
    target.baseURL = nextBaseURL;

    if (body.clearApiKey) {
      target.apiKey = "";
    } else if (typeof body.apiKey === "string" && body.apiKey.trim().length > 0) {
      target.apiKey = body.apiKey.trim();
    }

    if (typeof body.temperature === "number" && Number.isFinite(body.temperature)) {
      target.temperature = Math.min(2, Math.max(0, body.temperature));
    }

    if (
      typeof body.maxOutputTokens === "number" &&
      Number.isFinite(body.maxOutputTokens)
    ) {
      target.maxOutputTokens = Math.min(
        32768,
        Math.max(64, Math.round(body.maxOutputTokens)),
      );
    }

    if (body.systemPrompt !== undefined) {
      target.systemPrompt = body.systemPrompt.trim();
    }

    if (typeof body.enabled === "boolean") {
      target.enabled = body.enabled;
      if (!body.enabled) {
        if (draft.settings.activeModelId === target.id) {
          const replacement = draft.models.find(
            (m) => m.id !== target.id && isModelApiConfigured(m),
          );
          draft.settings.activeModelId = replacement?.id ?? null;
        }
        if (draft.settings.fallbackModelId === target.id) {
          draft.settings.fallbackModelId = null;
        }
      }
    }

    if (
      draft.settings.activeModelId === target.id &&
      !isModelApiConfigured(target)
    ) {
      const replacement = draft.models.find(
        (m) => m.id !== target.id && isModelApiConfigured(m),
      );
      draft.settings.activeModelId = replacement?.id ?? null;
    }

    target.updatedAt = new Date().toISOString();
    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { ok: false, error: result.error };
  }
  return { ok: true, store: toPublicLLMStore(data) };
}

export async function deleteLLMModelInIDB(
  id: string,
): Promise<
  | { ok: true; store: LLMStorePublicPayload }
  | { ok: false; error: string }
> {
  const { data, result } = await mutateLLMStoreDb((draft) => {
    const idx = draft.models.findIndex((m) => m.id === id);
    if (idx === -1) {
      return { error: "未找到该模型配置" };
    }
    draft.models.splice(idx, 1);

    if (draft.settings.activeModelId === id) {
      const replacement = draft.models.find((m) => isModelApiConfigured(m));
      draft.settings.activeModelId = replacement?.id ?? null;
    }
    if (draft.settings.fallbackModelId === id) {
      draft.settings.fallbackModelId = null;
    }
    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { ok: false, error: result.error };
  }
  return { ok: true, store: toPublicLLMStore(data) };
}

export async function updateLLMRoutingInIDB(
  patch: Partial<LLMRoutingSettings>,
): Promise<
  | { ok: true; store: LLMStorePublicPayload }
  | { ok: false; error: string }
> {
  const { data, result } = await mutateLLMStoreDb((draft) => {
    if (patch.mode !== undefined) {
      if (!VALID_MODES.has(patch.mode)) {
        return { error: "无效的运行模式" };
      }
      if (patch.mode === "llm" && !hasConfiguredLLMApi(draft)) {
        return {
          error: "请先配置并启用至少一个可用的大模型 API，再切换至大模型模式",
        };
      }
      draft.settings.mode = patch.mode;
    }

    if (patch.activeModelId !== undefined) {
      if (patch.activeModelId === null || patch.activeModelId === "") {
        draft.settings.activeModelId = null;
      } else {
        const target = draft.models.find((m) => m.id === patch.activeModelId);
        if (!target) {
          return { error: "未找到指定的主模型配置" };
        }
        target.enabled = true;
        draft.settings.activeModelId = target.id;
        if (draft.settings.fallbackModelId === target.id) {
          draft.settings.fallbackModelId = null;
        }
      }
    }

    if (patch.fallbackModelId !== undefined) {
      if (patch.fallbackModelId === null || patch.fallbackModelId === "") {
        draft.settings.fallbackModelId = null;
      } else {
        const target = draft.models.find((m) => m.id === patch.fallbackModelId);
        if (!target) {
          return { error: "未找到指定的备用模型配置" };
        }
        draft.settings.fallbackModelId = target.id;
      }
    }

    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { ok: false, error: result.error };
  }
  return { ok: true, store: toPublicLLMStore(data) };
}

export async function recordLLMTestResultInIDB(
  id: string,
  testResult: {
    ok: boolean;
    latencyMs: number;
    reply?: string;
    error?: string;
  },
): Promise<LLMStorePublicPayload> {
  const { data } = await mutateLLMStoreDb((draft) => {
    const item = draft.models.find((m) => m.id === id);
    if (!item) return;
    item.lastTestStatus = testResult.ok ? "ok" : "error";
    item.lastTestLatencyMs = testResult.latencyMs;
    item.lastTestMessage = testResult.ok
      ? (testResult.reply ?? "连接成功")
      : (testResult.error ?? "测试失败");
    item.lastTestedAt = new Date().toISOString();
  });
  return toPublicLLMStore(data);
}
