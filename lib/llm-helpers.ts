import type {
  LLMModelConfig,
  LLMModelConfigPublic,
  LLMRoutingMode,
  LLMStoreData,
  LLMStorePublicPayload,
} from "./llm-types";

export function isModelApiConfigured(
  model: Pick<LLMModelConfig, "provider" | "modelId" | "enabled" | "baseURL"> & {
    apiKey?: string;
    hasApiKey?: boolean;
  },
): boolean {
  if (!model.enabled || !model.modelId.trim()) return false;
  if (model.provider === "openai-compatible") {
    return Boolean(model.baseURL?.trim());
  }
  if (typeof model.hasApiKey === "boolean") {
    return model.hasApiKey;
  }
  return Boolean(model.apiKey?.trim());
}

export function hasConfiguredLLMApi(store: {
  models: Array<
    Pick<LLMModelConfig, "provider" | "modelId" | "enabled" | "baseURL"> & {
      apiKey?: string;
      hasApiKey?: boolean;
    }
  >;
}): boolean {
  return store.models.some(isModelApiConfigured);
}

export function normalizeRoutingMode(
  mode: string | undefined,
  hasApi: boolean,
): LLMRoutingMode {
  if (!hasApi) return "agent";
  if (mode === "llm" || mode === "llm-first") return "llm";
  return "agent";
}

export function resolveEffectiveRoutingMode(store: {
  settings: { mode?: string };
  models: Array<
    Pick<LLMModelConfig, "provider" | "modelId" | "enabled" | "baseURL"> & {
      apiKey?: string;
      hasApiKey?: boolean;
    }
  >;
}): LLMRoutingMode {
  return normalizeRoutingMode(store.settings.mode, hasConfiguredLLMApi(store));
}

export function normalizeLLMStoreData(data: LLMStoreData): LLMStoreData {
  const effectiveMode = resolveEffectiveRoutingMode(data);
  if (data.settings.mode === effectiveMode) {
    return data;
  }
  return {
    ...data,
    settings: {
      ...data.settings,
      mode: effectiveMode,
    },
  };
}

export function createSeedLLMStore(): LLMStoreData {
  return {
    settings: {
      mode: "agent",
      activeModelId: null,
      fallbackModelId: null,
    },
    models: [],
  };
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return "";
  if (trimmed.length <= 8) {
    return `${trimmed.slice(0, 2)}••••`;
  }
  return `${trimmed.slice(0, 5)}••••${trimmed.slice(-4)}`;
}

export function toPublicModelConfig(model: LLMModelConfig): LLMModelConfigPublic {
  const { apiKey, ...rest } = model;
  return {
    ...rest,
    hasApiKey: apiKey.trim().length > 0,
    apiKeyPreview: maskApiKey(apiKey),
  };
}

export function toPublicLLMStore(data: LLMStoreData): LLMStorePublicPayload {
  const normalized = normalizeLLMStoreData(data);
  return {
    settings: normalized.settings,
    models: normalized.models.map(toPublicModelConfig),
  };
}

export function resolveCandidateModels(store: LLMStoreData): LLMModelConfig[] {
  const byId = new Map(store.models.map((m) => [m.id, m]));
  const ordered: LLMModelConfig[] = [];

  if (store.settings.activeModelId) {
    const active = byId.get(store.settings.activeModelId);
    if (active && isModelApiConfigured(active)) ordered.push(active);
  }

  if (
    store.settings.fallbackModelId &&
    store.settings.fallbackModelId !== store.settings.activeModelId
  ) {
    const fallback = byId.get(store.settings.fallbackModelId);
    if (fallback && isModelApiConfigured(fallback)) ordered.push(fallback);
  }

  return ordered;
}
