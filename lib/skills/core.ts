import { generateText, Output } from "ai";
import type { z } from "zod";
import { createLanguageModel } from "@/lib/llm-provider";
import {
  readLLMStore,
  resolveCandidateModels,
  resolveEffectiveRoutingMode,
} from "@/lib/llm-store";
import type { LLMStoreData } from "@/lib/llm-types";

export interface StructuredSkill<TInput, TOutput> {
  id: string;
  name: string;
  version: string;
  kind: "structured";
  description: string;
  instructions: string;
  outputSchema: z.ZodType<TOutput>;
  buildPrompt: (input: TInput) => string;
  fallback: (input: TInput) => TOutput;
  defaultTemperature?: number;
  defaultMaxOutputTokens?: number;
  timeoutMs?: number;
}

export interface PromptSkill<TInput> {
  id: string;
  name: string;
  version: string;
  kind: "prompt";
  description: string;
  instructions: string;
  buildSystemPrompt: (input: TInput) => string;
}

export interface SkillExecutionResult<TOutput> {
  data: TOutput;
  skillId: string;
  skillVersion: string;
  source: "llm" | "fallback";
  modelLabel: string;
  schemaValidated: true;
}

export interface SkillExecutionOptions {
  llmStore?: LLMStoreData;
  fallbackLabel?: string;
}

function extractJsonCandidate(text: string): unknown | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

/**
 * 执行强 Schema 约束的结构化 Skill。
 * 1. 优先通过 AI SDK `generateText` + `Output.object({ schema })` 让模型严格按 Zod Schema 输出；
 * 2. 若模型接口不支持原生 json_schema（如部分 OpenAI 兼容端点），自动降级为 JSON 提取 + `safeParse` 校验；
 * 3. 在返回与兜底两条路径上均执行 Zod 运行时校验，杜绝自由格式文本解析脆弱性。
 */
export async function executeStructuredSkill<TInput, TOutput>(
  skill: StructuredSkill<TInput, TOutput>,
  input: TInput,
  options: SkillExecutionOptions = {},
): Promise<SkillExecutionResult<TOutput>> {
  const llmStore = options.llmStore ?? (await readLLMStore());
  const effectiveMode = resolveEffectiveRoutingMode(llmStore);
  const candidates = resolveCandidateModels(llmStore);
  const shouldTryLLM = effectiveMode === "llm" && candidates.length > 0;

  if (shouldTryLLM) {
    const prompt = skill.buildPrompt(input);
    const temperature = (candidateTemp?: number) =>
      Math.min(candidateTemp ?? skill.defaultTemperature ?? 0.5, 0.7);
    const maxOutputTokens = (candidateMax?: number) =>
      Math.max(candidateMax || 2048, skill.defaultMaxOutputTokens ?? 2048);

    for (const candidate of candidates) {
      const model = createLanguageModel(candidate);

      try {
        const result = await generateText({
          model,
          system: skill.instructions,
          prompt,
          output: Output.object({
            schema: skill.outputSchema,
            name: skill.id.replace(/[^a-zA-Z0-9_-]/g, "_"),
            description: skill.description,
          }),
          temperature: temperature(candidate.temperature),
          maxOutputTokens: maxOutputTokens(candidate.maxOutputTokens),
          abortSignal: AbortSignal.timeout(skill.timeoutMs ?? 45000),
        });

        const parsed = skill.outputSchema.safeParse(result.output);
        if (parsed.success) {
          return {
            data: parsed.data,
            skillId: skill.id,
            skillVersion: skill.version,
            source: "llm",
            modelLabel: `${candidate.name} · ${candidate.modelId}`,
            schemaValidated: true,
          };
        }
      } catch {
        // 原生结构化输出失败时，尝试 JSON 文本提取 + Zod 严格校验
      }

      try {
        const jsonResult = await generateText({
          model,
          system: `${skill.instructions}\n\n【重要输出约束】请仅输出一个合法的 JSON 对象，不要包含任何 Markdown 说明文字或多余前后缀。`,
          prompt,
          temperature: temperature(candidate.temperature),
          maxOutputTokens: maxOutputTokens(candidate.maxOutputTokens),
          abortSignal: AbortSignal.timeout(skill.timeoutMs ?? 45000),
        });
        const extracted = extractJsonCandidate(jsonResult.text);
        const parsed = skill.outputSchema.safeParse(extracted);
        if (parsed.success) {
          return {
            data: parsed.data,
            skillId: skill.id,
            skillVersion: skill.version,
            source: "llm",
            modelLabel: `${candidate.name} · ${candidate.modelId}`,
            schemaValidated: true,
          };
        }
      } catch {
        // 当前候选模型失败，自动尝试下一个候选模型或回退
      }
    }
  }

  const fallbackRaw = skill.fallback(input);
  const validatedFallback = skill.outputSchema.parse(fallbackRaw);

  return {
    data: validatedFallback,
    skillId: skill.id,
    skillVersion: skill.version,
    source: "fallback",
    modelLabel:
      options.fallbackLabel ??
      (shouldTryLLM
        ? `内置 Skill 引擎（${skill.id} · 兜底）`
        : `内置 Skill 引擎（${skill.id}）`),
    schemaValidated: true,
  };
}
