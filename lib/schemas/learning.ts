import { z } from "zod";

/**
 * 严格的 AI 结构化输出 Schema：学习资料智能解析
 */
export const MaterialAnalysisOutputSchema = z.object({
  summary: z.string().min(10).max(240).describe("资料核心内容摘要（60-120 字）"),
  concepts: z
    .array(z.string().min(1).max(40))
    .min(2)
    .max(6)
    .describe("从资料中抽取的 2-6 个核心知识点标签"),
  quote: z.string().min(10).max(280).describe("最具代表性的原文关键摘录或核心原则"),
  quotePage: z.string().min(1).max(32).describe("摘录对应的章节或页码标识，如 P. 14 或 第 2 节"),
  coverage: z
    .number()
    .int()
    .min(50)
    .max(100)
    .describe("该资料对当前学习主题的知识覆盖度评分（50-100）"),
  difficulty: z.enum(["基础", "进阶", "综合"]).describe("资料整体难度评级"),
});

export type MaterialAnalysisOutput = z.infer<typeof MaterialAnalysisOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：自适应测评题目生成
 */
export const AssessmentQuestionOutputSchema = z
  .object({
    type: z.enum(["单选题", "代码阅读", "判断题"]).describe("题型"),
    difficulty: z.enum(["基础", "进阶", "迁移"]).describe("题目难度"),
    knowledgePointId: z.string().min(1).describe("关联的知识点 ID，必须来自输入的知识点列表"),
    prompt: z.string().min(8).max(400).describe("清晰、无歧义的题干描述"),
    options: z
      .array(z.string().min(1).max(120))
      .min(2)
      .max(4)
      .describe("2-4 个选项（判断题为 2 项，单选与代码阅读为 4 项）"),
    correct: z.number().int().min(0).max(3).describe("正确答案在 options 中的 0-based 索引"),
    explanation: z.string().min(10).max(360).describe("面向学习者的清晰解析，说明为何选该项及常见误区"),
  })
  .refine((q) => q.correct < q.options.length, {
    message: "correct 索引必须严格小于 options 长度",
    path: ["correct"],
  });

export const AssessmentGenerationOutputSchema = z.object({
  focusSummary: z.string().min(6).max(200).describe("本次组卷的针对性说明"),
  questions: z
    .array(AssessmentQuestionOutputSchema)
    .min(2)
    .max(6)
    .describe("生成的 2-6 道自适应测评题目"),
});

export type AssessmentGenerationOutput = z.infer<typeof AssessmentGenerationOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：学习诊断分析报告
 */
export const DiagnosisActionItemSchema = z.object({
  title: z.string().min(2).max(60).describe("建议执行的补救或巩固动作标题"),
  targetKnowledgePoint: z.string().min(1).max(40).describe("针对的知识点名称"),
  durationMinutes: z.number().int().min(10).max(60).describe("预计耗时（分钟）"),
  reason: z.string().min(6).max(160).describe("推荐该动作的证据依据"),
});

export const DiagnosisReportOutputSchema = z.object({
  headline: z.string().min(6).max(120).describe("一句话总结当前学习诊断核心结论"),
  weakPointRootCause: z.string().min(10).max(300).describe("对当前最薄弱知识点的错因与症结分析"),
  strengthHighlight: z.string().min(6).max(200).describe("当前已稳固的强项与正向进展"),
  recommendedActions: z
    .array(DiagnosisActionItemSchema)
    .min(2)
    .max(4)
    .describe("2-4 条可立即执行的下一步学习动作"),
});

export type DiagnosisReportOutput = z.infer<typeof DiagnosisReportOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：周报深度解读
 */
export const ReportNextWeekFocusSchema = z.object({
  topic: z.string().min(2).max(48).describe("下周重点攻克主题"),
  goal: z.string().min(4).max(120).describe("可衡量的达成目标"),
  suggestedMinutes: z.number().int().min(15).max(180).describe("建议投入总时长（分钟）"),
});

export const ReportInsightsOutputSchema = z.object({
  periodSummary: z.string().min(8).max(200).describe("本周学习节奏与掌握度变化的深度总结"),
  masteryTrend: z.enum(["稳步上升", "结构性分化", "需要加固"]).describe("本周掌握度整体趋势判断"),
  keyWin: z.string().min(6).max(160).describe("本周最值得肯定的进步与证据"),
  riskAlert: z.string().min(6).max(180).describe("下周最需防范的遗忘或薄弱点风险"),
  nextWeekFocus: z
    .array(ReportNextWeekFocusSchema)
    .min(2)
    .max(3)
    .describe("2-3 项下周重点学习安排"),
});

export type ReportInsightsOutput = z.infer<typeof ReportInsightsOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：AI 分步辅导启发提示
 */
export const TutorHintOutputSchema = z.object({
  guidingQuestion: z.string().min(6).max(180).describe("苏格拉底式启发提问，不直接剧透答案"),
  keyRule: z.string().min(4).max(160).describe("解题或判断的核心规则/口诀"),
  avoidPitfall: z.string().min(4).max(160).describe("本题最常见的认知误区提醒"),
});

export type TutorHintOutput = z.infer<typeof TutorHintOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：伴学智能体结构化对话回复
 */
export const ChatStructuredReplySchema = z.object({
  reply: z.string().min(4).max(2000).describe("清晰、鼓励且有条理的中文伴学回复，支持分段与代码块"),
  keyTakeaway: z.string().min(4).max(120).optional().describe("提炼的一句话核心结论（可选）"),
  citation: z
    .string()
    .min(2)
    .max(120)
    .optional()
    .describe("若引用了学习资料，格式为：《资料名》· 页码或章节"),
  citationMaterialId: z
    .string()
    .min(1)
    .optional()
    .describe("匹配到的输入资料 ID，必须来自提供的资料列表；未引用则省略"),
  followUpPrompts: z
    .array(z.string().min(2).max(40))
    .min(1)
    .max(3)
    .describe("1-3 个建议学习者继续追问的简短问题"),
});

export type ChatStructuredReply = z.infer<typeof ChatStructuredReplySchema>;
