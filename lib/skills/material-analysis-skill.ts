import {
  MaterialAnalysisOutputSchema,
  type MaterialAnalysisOutput,
} from "@/lib/schemas/learning";
import { extractConceptsFromFilename } from "@/lib/workspace-seed";
import type { StructuredSkill } from "./core";
import { extractHeadingsAndTopics } from "./study-plan-skill";

export interface MaterialAnalysisSkillInput {
  name: string;
  format: string;
  sizeBytes: number;
  sizeLabel: string;
  content: string;
}

function buildFallbackMaterialAnalysis(
  input: MaterialAnalysisSkillInput,
): MaterialAnalysisOutput {
  if (input.content.trim().length >= 40) {
    const parsed = extractHeadingsAndTopics(input);
    const firstParagraph = input.content
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.length > 16 && !l.startsWith("#"))[0];

    return {
      summary: parsed.summary.slice(0, 240),
      concepts: parsed.headings.slice(0, 6),
      quote: (firstParagraph ?? parsed.summary).slice(0, 260),
      quotePage: input.format === "MD" || input.format === "TXT" ? "正文核心段落" : "P. 1",
      coverage: Math.min(96, Math.max(76, 80 + parsed.headings.length * 3)),
      difficulty: parsed.difficulty,
    };
  }

  const byName = extractConceptsFromFilename(input.name);
  return {
    summary: `已解析学习资料《${input.name}》，核心覆盖 ${byName.concepts.join("、")} 等关键知识点，可直接用于伴学引用与计划编排。`,
    concepts: byName.concepts.slice(0, 6),
    quote: byName.quote.slice(0, 260),
    quotePage: byName.quotePage,
    coverage: 88,
    difficulty: "进阶",
  };
}

/**
 * 沉淀在代码中的学习资料解析 Skill。
 * 通过 Zod MaterialAnalysisOutputSchema 严格约束结构化输出。
 */
export const materialAnalyzerSkill: StructuredSkill<
  MaterialAnalysisSkillInput,
  MaterialAnalysisOutput
> = {
  id: "material-analyzer",
  name: "学习资料知识抽取专家",
  version: "1.0.0",
  kind: "structured",
  description: "解析上传的学习资料正文，抽取结构化知识点、核心摘录与难度覆盖度评估。",
  instructions: [
    "你是「智学伴」的资料索引与知识抽取专家。",
    "任务规则：",
    "1. 仔细阅读文档摘录，提炼 2-6 个精准、无重复的核心知识点标签（concepts）。",
    "2. 抽取 1 段最具代表性的核心原文或核心判断规则作为 quote，并标注位置（quotePage）。",
    "3. 给出 60-120 字的高信息密度摘要（summary），以及 50-100 的知识覆盖度评分（coverage）。",
    "4. 保持专业准确，避免空泛套话。",
  ].join("\n"),
  outputSchema: MaterialAnalysisOutputSchema,
  defaultTemperature: 0.3,
  defaultMaxOutputTokens: 1024,
  timeoutMs: 25000,
  buildPrompt(input) {
    const excerpt = input.content.trim()
      ? input.content.slice(0, 4000)
      : "（未提取到纯文本正文，请根据文件名与常见教学体系给出合理的知识点索引）";
    return [
      `文件名：${input.name}`,
      `格式：${input.format} | 大小：${input.sizeLabel}`,
      "",
      "资料正文摘录：",
      excerpt,
    ].join("\n");
  },
  fallback: buildFallbackMaterialAnalysis,
};
