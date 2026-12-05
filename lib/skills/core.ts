import { generateText, Output } from "ai";
import type { z } from "zod";
import { createLanguageModel } from "@/lib/llm-provider";
import { readLLMStore, resolveCandidateModels } from "@/lib/llm-store";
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

/**
 * 执行强 Schema 约束的结构化 Skill。
 * 通过 AI SDK `generateText` + `Output.object({ schema })` 让模型严格按 Zod Schema 输出，
 * 并在返回与兜底两条路径上均执行 Zod 运行时校验，杜绝自由格式文本解析脆弱性。
 */
export async function executeStructuredSkill<TInput, TOutput>(
  skill: StructuredSkill<TInput, TOutput>,
  input: TInput,
  options: SkillExecutionOptions = {},
): Promise<SkillExecutionResult<TOutput>> {
  const llmStore = options.llmStore ?? (await readLLMStore());
  const candidates = resolveCandidateModels(llmStore);
  const shouldTryLLM =
    candidates.length > 0 && llmStore.settings.mode !== "agent-only";

  if (shouldTryLLM) {
    const prompt = skill.buildPrompt(input);

    for (const candidate of candidates) {
      try {
        const model = createLanguageModel(candidate);
        const result = await generateText({
          model,
          system: skill.instructions,
          prompt,
          output: Output.object({
            schema: skill.outputSchema,
            name: skill.id.replace(/[^a-zA-Z0-9_-]/g, "_"),
            description: skill.description,
          }),
          temperature: Math.min(
            candidate.temperature ?? skill.defaultTemperature ?? 0.5,
            0.7,
          ),
          maxOutputTokens: Math.max(
            candidate.maxOutputTokens || 2048,
            skill.defaultMaxOutputTokens ?? 2048,
          ),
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
        // 当前候选模型失败或不支持结构化输出时，自动尝试下一个候选模型或回退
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
