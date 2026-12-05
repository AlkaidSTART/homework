import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGateway, generateText, streamText, type LanguageModel, type ModelMessage } from "ai";
import type { LLMModelConfig } from "./llm-types";
import { studyTutorSkill } from "./skills/tutor-skill";
import type { ViewId, WorkspaceDatabase } from "./types";

export function createLanguageModel(config: LLMModelConfig): LanguageModel {
  const apiKey = config.apiKey.trim() || undefined;
  const baseURL = config.baseURL?.trim() || undefined;
  const modelId = config.modelId.trim();

  if (!modelId) {
    throw new Error("模型 ID 不能为空");
  }

  switch (config.provider) {
    case "gateway": {
      const provider = createGateway({
        apiKey,
        baseURL,
      });
      return provider(modelId);
    }
    case "openai": {
      const provider = createOpenAI({
        apiKey,
        baseURL,
      });
      return provider(modelId);
    }
    case "anthropic": {
      const provider = createAnthropic({
        apiKey,
        baseURL,
      });
      return provider(modelId);
    }
    case "google": {
      const provider = createGoogleGenerativeAI({
        apiKey,
        baseURL,
      });
      return provider(modelId);
    }
    case "openai-compatible": {
      if (!baseURL) {
        throw new Error("OpenAI 兼容接口必须填写 Base URL");
      }
      const provider = createOpenAICompatible({
        name: config.name.trim() || "openai-compatible",
        baseURL,
        apiKey: apiKey ?? "no-key-required",
      });
      return provider(modelId);
    }
  }
}

export function buildStudySystemPrompt(
  db: WorkspaceDatabase,
  activeView: ViewId,
  customSystemPrompt?: string,
): string {
  return studyTutorSkill.buildSystemPrompt({
    db,
    activeView,
    customSystemPrompt,
  });
}

export function buildConversationMessages(
  db: WorkspaceDatabase,
  latestUserText: string,
): ModelMessage[] {
  const recent = db.messages.slice(-10).map<ModelMessage>((m) => ({
    role: m.role,
    content: m.body,
  }));
  recent.push({ role: "user", content: latestUserText });
  return recent;
}

export function streamConfiguredLLM(
  config: LLMModelConfig,
  options: {
    system: string;
    messages: ModelMessage[];
  },
) {
  const model = createLanguageModel(config);
  return streamText({
    model,
    system: options.system,
    messages: options.messages,
    temperature: config.temperature,
    maxOutputTokens: config.maxOutputTokens,
  });
}

export async function testConfiguredLLM(
  config: LLMModelConfig,
  prompt = "请仅回复一句话：模型连接成功，可以开始伴学辅导。",
): Promise<{
  ok: boolean;
  latencyMs: number;
  reply?: string;
  error?: string;
}> {
  const startedAt = Date.now();
  try {
    const model = createLanguageModel(config);
    const result = await generateText({
      model,
      prompt,
      temperature: config.temperature,
      maxOutputTokens: Math.min(config.maxOutputTokens || 256, 256),
      abortSignal: AbortSignal.timeout(20000),
    });
    const latencyMs = Date.now() - startedAt;
    return {
      ok: true,
      latencyMs,
      reply: result.text.trim() || "连接成功（返回空文本）",
    };
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const message =
      err instanceof Error ? err.message : "模型调用失败，请检查密钥、端点与模型 ID";
    return {
      ok: false,
      latencyMs,
      error: message,
    };
  }
}
