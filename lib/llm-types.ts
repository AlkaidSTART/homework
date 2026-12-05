export type LLMProviderType =
  | "gateway"
  | "openai-compatible"
  | "openai"
  | "anthropic"
  | "google";

export type LLMRoutingMode = "llm-first" | "agent-with-fallback" | "agent-only";

export interface LLMModelConfig {
  id: string;
  name: string;
  provider: LLMProviderType;
  modelId: string;
  apiKey: string;
  baseURL?: string;
  temperature: number;
  maxOutputTokens: number;
  systemPrompt?: string;
  enabled: boolean;
  lastTestStatus?: "idle" | "ok" | "error";
  lastTestMessage?: string;
  lastTestLatencyMs?: number;
  lastTestedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type LLMModelConfigPublic = Omit<LLMModelConfig, "apiKey"> & {
  hasApiKey: boolean;
  apiKeyPreview: string;
};

export interface LLMRoutingSettings {
  mode: LLMRoutingMode;
  activeModelId: string | null;
  fallbackModelId: string | null;
}

export interface LLMStoreData {
  settings: LLMRoutingSettings;
  models: LLMModelConfig[];
}

export interface LLMStorePublicPayload {
  settings: LLMRoutingSettings;
  models: LLMModelConfigPublic[];
}

export interface LLMProviderPreset {
  id: string;
  label: string;
  badge: string;
  provider: LLMProviderType;
  modelId: string;
  baseURL?: string;
  description: string;
  envHint: string;
}

export const LLM_PROVIDER_META: Record<
  LLMProviderType,
  {
    label: string;
    sdkPackage: string;
    requiresBaseURL: boolean;
    defaultBaseURL?: string;
    modelPlaceholder: string;
    envVar: string;
  }
> = {
  gateway: {
    label: "Vercel AI Gateway",
    sdkPackage: "ai (gateway)",
    requiresBaseURL: false,
    defaultBaseURL: "https://ai-gateway.vercel.sh/v4/ai",
    modelPlaceholder: "openai/gpt-4.1-mini 或 anthropic/claude-sonnet-4",
    envVar: "AI_GATEWAY_API_KEY",
  },
  "openai-compatible": {
    label: "OpenAI 兼容接口",
    sdkPackage: "@ai-sdk/openai-compatible",
    requiresBaseURL: true,
    defaultBaseURL: "https://api.deepseek.com/v1",
    modelPlaceholder: "deepseek-chat / qwen-plus / llama3.2",
    envVar: "自定义 API Key（本地模型可留空）",
  },
  openai: {
    label: "OpenAI",
    sdkPackage: "@ai-sdk/openai",
    requiresBaseURL: false,
    defaultBaseURL: "https://api.openai.com/v1",
    modelPlaceholder: "gpt-4.1-mini / gpt-5-mini",
    envVar: "OPENAI_API_KEY",
  },
  anthropic: {
    label: "Anthropic Claude",
    sdkPackage: "@ai-sdk/anthropic",
    requiresBaseURL: false,
    defaultBaseURL: "https://api.anthropic.com/v1",
    modelPlaceholder: "claude-sonnet-4-20250514",
    envVar: "ANTHROPIC_API_KEY",
  },
  google: {
    label: "Google Gemini",
    sdkPackage: "@ai-sdk/google",
    requiresBaseURL: false,
    defaultBaseURL: "https://generativelanguage.googleapis.com/v1beta",
    modelPlaceholder: "gemini-2.5-flash",
    envVar: "GOOGLE_GENERATIVE_AI_API_KEY",
  },
};

export const LLM_PRESETS: LLMProviderPreset[] = [
  {
    id: "preset-gateway",
    label: "Vercel AI Gateway",
    badge: "统一路由",
    provider: "gateway",
    modelId: "openai/gpt-4.1-mini",
    description: "通过单一 Gateway 密钥统一调度多厂商模型，支持自动故障转移。",
    envHint: "AI_GATEWAY_API_KEY",
  },
  {
    id: "preset-deepseek",
    label: "DeepSeek",
    badge: "高性价比",
    provider: "openai-compatible",
    modelId: "deepseek-chat",
    baseURL: "https://api.deepseek.com/v1",
    description: "DeepSeek 官方 OpenAI 兼容端点，中文讲解与代码推理表现稳定。",
    envHint: "DeepSeek API Key",
  },
  {
    id: "preset-qwen",
    label: "通义千问 DashScope",
    badge: "中文优化",
    provider: "openai-compatible",
    modelId: "qwen-plus",
    baseURL: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    description: "阿里云百炼 OpenAI 兼容模式，适合国内直连场景。",
    envHint: "DASHSCOPE_API_KEY",
  },
  {
    id: "preset-openai",
    label: "OpenAI",
    badge: "通用",
    provider: "openai",
    modelId: "gpt-4.1-mini",
    description: "官方 OpenAI Provider，支持自定义代理 Base URL。",
    envHint: "OPENAI_API_KEY",
  },
  {
    id: "preset-anthropic",
    label: "Anthropic Claude",
    badge: "代码辅导",
    provider: "anthropic",
    modelId: "claude-sonnet-4-20250514",
    description: "擅长长上下文分析、代码逐行讲解与结构化反馈。",
    envHint: "ANTHROPIC_API_KEY",
  },
  {
    id: "preset-google",
    label: "Google Gemini",
    badge: "快速响应",
    provider: "google",
    modelId: "gemini-2.5-flash",
    description: "低延迟多模态模型，适合高频学习问答与知识梳理。",
    envHint: "GOOGLE_GENERATIVE_AI_API_KEY",
  },
  {
    id: "preset-ollama",
    label: "Ollama 本地模型",
    badge: "离线可用",
    provider: "openai-compatible",
    modelId: "qwen2.5:7b",
    baseURL: "http://127.0.0.1:11434/v1",
    description: "完全本地运行，无需外部网络与 API Key。",
    envHint: "本地无需密钥（可留空）",
  },
];
