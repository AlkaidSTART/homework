import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  LLMModelConfig,
  LLMModelConfigPublic,
  LLMStoreData,
  LLMStorePublicPayload,
} from "./llm-types";

const DATA_DIR = path.join(process.cwd(), ".data");
const LLM_CONFIG_FILE = path.join(DATA_DIR, "llm-configs.json");

function createSeedLLMStore(): LLMStoreData {
  const now = new Date().toISOString();
  return {
    settings: {
      mode: "agent-with-fallback",
      activeModelId: null,
      fallbackModelId: null,
    },
    models: [
      {
        id: "llm-gateway-default",
        name: "Vercel AI Gateway（默认示例）",
        provider: "gateway",
        modelId: "openai/gpt-4.1-mini",
        apiKey: "",
        baseURL: "",
        temperature: 0.7,
        maxOutputTokens: 2048,
        systemPrompt: "",
        enabled: false,
        lastTestStatus: "idle",
        createdAt: now,
        updatedAt: now,
      },
    ],
  };
}

let memoryCache: LLMStoreData | null = null;
let writeQueue: Promise<void> = Promise.resolve();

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

export async function readLLMStore(): Promise<LLMStoreData> {
  if (memoryCache) {
    return structuredClone(memoryCache);
  }
  try {
    const raw = await fs.readFile(LLM_CONFIG_FILE, "utf8");
    const parsed = JSON.parse(raw) as LLMStoreData;
    if (!parsed || !parsed.settings || !Array.isArray(parsed.models)) {
      throw new Error("Invalid LLM config format");
    }
    memoryCache = parsed;
    return structuredClone(parsed);
  } catch {
    const seed = createSeedLLMStore();
    memoryCache = seed;
    await persistLLMStore(seed);
    return structuredClone(seed);
  }
}

async function persistLLMStore(data: LLMStoreData): Promise<void> {
  memoryCache = structuredClone(data);
  writeQueue = writeQueue.then(async () => {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${LLM_CONFIG_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(data, null, 2), "utf8");
      await fs.rename(tmp, LLM_CONFIG_FILE);
    } catch {
      // Fallback gracefully to in-memory if filesystem is read-only
    }
  });
  await writeQueue;
}

export async function mutateLLMStore<T>(
  mutator: (draft: LLMStoreData) => T | Promise<T>,
): Promise<{ data: LLMStoreData; result: T }> {
  const data = await readLLMStore();
  const result = await mutator(data);
  await persistLLMStore(data);
  return { data, result };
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
