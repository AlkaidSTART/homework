import { createAnthropic } from "@ai-sdk/anthropic";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import { createGateway, generateText, streamText, type LanguageModel, type ModelMessage } from "ai";
import type { LLMModelConfig } from "./llm-types";
import type { ViewId, WorkspaceDatabase } from "./types";

const VIEW_LABELS: Record<ViewId, string> = {
  today: "今日学习工作台",
  plan: "一周学习计划",
  diagnosis: "学习诊断与掌握图谱",
  tutor: "AI 分步辅导",
  library: "个人资料库与原文引用",
  assessment: "自适应模拟测评",
  report: "学习进展报告",
  user: "用户中心与学习偏好",
};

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
  const weakPoints = db.knowledgePoints
    .filter((kp) => kp.tone === "weak")
    .map((kp) => `${kp.name}(${kp.score}分，${kp.note})`)
    .join("；");

  const materials = db.materials
    .slice(0, 4)
    .map((m) => `《${m.name}》(${m.quotePage}): ${m.quote}`)
    .join("\n");

  const styleMap: Record<WorkspaceDatabase["profile"]["explanationStyle"], string> = {
    analogy: "优先使用生活类比建立直觉，再落到代码与规则",
    "code-first": "优先给出最小可运行代码对比，再总结原则",
    concise: "回答简明扼要，直接给判断规则和关键步骤",
  };

  const basePrompt = [
    "你是「智学伴」个性化学习工作台的伴学助手，请使用清晰、鼓励且有条理的中文回答。",
    `学习者：${db.profile.name}（${db.profile.levelLabel}），每周目标 ${db.profile.weeklyHoursTarget} 小时。`,
    `当前学习目标：${db.goal.topic} - ${db.goal.title}（${db.goal.description}）。`,
    `当前所在页面：${VIEW_LABELS[activeView]}。`,
    `讲解偏好：${styleMap[db.profile.explanationStyle]}。`,
    weakPoints ? `当前薄弱知识点：${weakPoints}。` : "",
    materials ? `已索引的学习资料摘录：\n${materials}` : "",
    "回答原则：优先结合学习者薄弱点与已有资料进行启发式辅导，不要直接堆砌冗长套话；如需举例，保持精炼。",
  ]
    .filter(Boolean)
    .join("\n");

  const extra = customSystemPrompt?.trim();
  return extra ? `${basePrompt}\n\n补充指令：\n${extra}` : basePrompt;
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
