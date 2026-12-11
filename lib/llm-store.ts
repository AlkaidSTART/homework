import { promises as fs } from "node:fs";
import path from "node:path";
import {
  createSeedLLMStore,
  normalizeLLMStoreData,
  resolveEffectiveRoutingMode,
} from "./llm-helpers";
import type { LLMStoreData } from "./llm-types";

export {
  createSeedLLMStore,
  hasConfiguredLLMApi,
  isModelApiConfigured,
  maskApiKey,
  normalizeLLMStoreData,
  normalizeRoutingMode,
  resolveCandidateModels,
  resolveEffectiveRoutingMode,
  toPublicLLMStore,
  toPublicModelConfig,
} from "./llm-helpers";

const DATA_DIR = path.join(process.cwd(), ".data");
const LLM_CONFIG_FILE = path.join(DATA_DIR, "llm-configs.json");

// Legacy server-side JSON fallback (primary storage is now browser IndexedDB via lib/indexeddb.ts).
let memoryCache: LLMStoreData | null = null;
let writeQueue: Promise<void> = Promise.resolve();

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
    const normalized = normalizeLLMStoreData(parsed);
    memoryCache = normalized;
    return structuredClone(normalized);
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
  data.settings.mode = resolveEffectiveRoutingMode(data);
  await persistLLMStore(data);
  return { data, result };
}
