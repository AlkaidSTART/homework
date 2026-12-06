import type {
  LLMModelConfig,
  LLMModelConfigPublic,
  LLMStoreData,
  LLMStorePublicPayload,
} from "./llm-types";

export function createSeedLLMStore(): LLMStoreData {
  return {
    settings: {
      mode: "agent-with-fallback",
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
  return {
    settings: data.settings,
    models: data.models.map(toPublicModelConfig),
  };
}

export function resolveCandidateModels(store: LLMStoreData): LLMModelConfig[] {
  const byId = new Map(store.models.map((m) => [m.id, m]));
  const ordered: LLMModelConfig[] = [];

  if (store.settings.activeModelId) {
    const active = byId.get(store.settings.activeModelId);
    if (active?.enabled) ordered.push(active);
  }

  if (
    store.settings.fallbackModelId &&
    store.settings.fallbackModelId !== store.settings.activeModelId
  ) {
    const fallback = byId.get(store.settings.fallbackModelId);
    if (fallback?.enabled) ordered.push(fallback);
  }

  return ordered;
}
