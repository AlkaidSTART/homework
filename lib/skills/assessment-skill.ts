import {
  AssessmentGenerationOutputSchema,
  type AssessmentGenerationOutput,
} from "@/lib/schemas/learning";
import type { WorkspaceDatabase } from "@/lib/types";
import { ASSESSMENT_QUESTIONS } from "@/lib/workspace-seed";
import type { StructuredSkill } from "./core";

export interface AssessmentSkillInput {
  db: WorkspaceDatabase;
  count: number;
  focusKnowledgePointId?: string;
}

function buildFallbackAssessmentOutput(
  input: AssessmentSkillInput,
): AssessmentGenerationOutput {
  const focusKp =
    input.db.knowledgePoints.find((kp) => kp.id === input.focusKnowledgePointId) ??
    input.db.knowledgePoints.find((kp) => kp.tone === "weak") ??
    input.db.knowledgePoints[0];

  const baseQuestions = ASSESSMENT_QUESTIONS.map((q) => ({
    type: q.type,
    difficulty: q.difficulty,
    knowledgePointId: q.knowledgePointId,
    prompt: q.prompt,
    options: q.options,
    correct: q.correct,
    explanation: q.explanation,
  }));

  const selected = baseQuestions.slice(0, Math.min(input.count, baseQuestions.length));
  return {
    focusSummary: `围绕当前重点「${focusKp?.name ?? "依赖注入方式"}」与关联知识点生成的 ${selected.length} 道自适应检验题，覆盖概念判断、场景选择与代码阅读。`,
    questions: selected,
  };
}

/**
 * 沉淀在代码中的自适应测评组卷 Skill。
 * 通过 Zod AssessmentGenerationOutputSchema 严格约束结构化输出。
 */
export const assessmentGeneratorSkill: StructuredSkill<
  AssessmentSkillInput,
  AssessmentGenerationOutput
> = {
  id: "assessment-generator",
  name: "自适应测评出题专家",
  version: "1.0.0",
  kind: "structured",
  description: "基于学习者掌握度图谱与资料库，按严格 Schema 生成针对薄弱点的自适应测评题。",
  instructions: [
    "你是「智学伴」的自适应测评命题专家。",
    "命题原则：",
    "1. 优先聚焦学习者当前的薄弱知识点（weak）与近期出错场景，不堆砌无意义的定义背诵题。",
    "2. 题目覆盖「单选题」「代码阅读」「判断题」，难度由「基础 -> 进阶 -> 迁移」渐进。",
    "3. knowledgePointId 必须严格使用输入中提供的知识点 ID。",
    "4. 每道题必须有清晰的干扰项与高质量解析（explanation），帮助学习者定位认知误区。",
    "5. correct 必须是 0-based 合法索引且严格小于 options.length。",
  ].join("\n"),
  outputSchema: AssessmentGenerationOutputSchema,
  defaultTemperature: 0.4,
  defaultMaxOutputTokens: 2048,
  timeoutMs: 30000,
  buildPrompt(input) {
    const kps = input.db.knowledgePoints
      .map((kp) => `- ${kp.id} | ${kp.name} | 掌握度 ${kp.score} | 状态 ${kp.status} | 备注：${kp.note}`)
      .join("\n");

    const recentFails = input.db.evidence
      .filter((e) => e.outcome === "fail")
      .slice(0, 4)
      .map((e) => `- [${e.knowledgePointName}] ${e.summary}：${e.detail}`)
      .join("\n");

    const focusKp = input.focusKnowledgePointId
      ? input.db.knowledgePoints.find((kp) => kp.id === input.focusKnowledgePointId)
      : undefined;

    return [
      `学习者：${input.db.profile.name}（${input.db.profile.levelLabel}）`,
      `需要生成的题目数量：${input.count} 道`,
      focusKp ? `指定重点知识点：${focusKp.id}（${focusKp.name}）` : "请优先针对当前薄弱知识点命题。",
      "",
      "当前知识点列表：",
      kps,
      recentFails ? `\n近期薄弱/错因证据：\n${recentFails}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  },
  fallback: buildFallbackAssessmentOutput,
};
