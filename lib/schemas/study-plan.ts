import { z } from "zod";

export const StudyPlanLevelSchema = z.enum(["零基础入门", "巩固进阶", "冲刺实战"]);
export const StudyPlanTaskTypeSchema = z.enum(["概念", "实战", "测评", "复盘"]);
export const StudyPlanDifficultySchema = z.enum(["基础", "进阶", "综合"]);

/**
 * 严格的 AI 结构化输出 Schema：文档解析结果
 */
export const StudyPlanDocumentOutputSchema = z.object({
  name: z.string().min(1).describe("与输入完全一致的文档文件名"),
  summary: z.string().min(10).max(240).describe("60-120 字精准文档内容摘要"),
  keyTopics: z
    .array(z.string().min(1).max(48))
    .min(2)
    .max(6)
    .describe("从文档中提炼出的 2-6 个核心知识点"),
  difficulty: StudyPlanDifficultySchema.describe("文档整体学习难度评级"),
});

/**
 * 严格的 AI 结构化输出 Schema：单个可执行学习任务
 */
export const StudyPlanTaskOutputSchema = z.object({
  title: z.string().min(2).max(80).describe("具体可执行的学习任务标题"),
  type: StudyPlanTaskTypeSchema.describe("任务类型：概念、实战、测评或复盘"),
  durationMinutes: z
    .number()
    .int()
    .min(10)
    .max(120)
    .describe("建议专注时长（分钟，10-120 之间）"),
  deliverable: z.string().min(2).max(120).describe("完成该任务后的具体产出物或验收标准"),
  sourceDocName: z.string().min(1).describe("该任务主要关联的输入文档文件名"),
});

/**
 * 严格的 AI 结构化输出 Schema：学习阶段
 */
export const StudyPlanStageOutputSchema = z.object({
  phaseLabel: z.string().min(2).max(40).describe("阶段时间标签，例如：第 1 阶段 · 第 1-2 天"),
  title: z.string().min(2).max(48).describe("阶段名称"),
  goal: z.string().min(4).max(160).describe("本阶段明确的达成标准"),
  topics: z
    .array(z.string().min(1).max(48))
    .min(1)
    .max(6)
    .describe("本阶段覆盖的核心知识点"),
  tasks: z
    .array(StudyPlanTaskOutputSchema)
    .min(1)
    .max(6)
    .describe("本阶段拆解出的 1-6 个可执行学习任务"),
});

/**
 * 严格的 AI 结构化输出 Schema：完整学习计划
 * 用于 AI SDK `Output.object({ schema: StudyPlanOutputSchema })` 强约束生成。
 */
export const StudyPlanOutputSchema = z.object({
  title: z.string().min(2).max(48).describe("学习计划标题，简洁有力，建议 24 字以内"),
  goal: z.string().min(4).max(200).describe("一句话明确学习达成目标"),
  strategy: z.string().min(10).max(400).describe("2-3 句话说明整体规划思路与时间分配策略"),
  tips: z
    .array(z.string().min(4).max(160))
    .min(2)
    .max(5)
    .describe("2-5 条具体可落地的学习执行建议"),
  documents: z
    .array(StudyPlanDocumentOutputSchema)
    .min(1)
    .max(6)
    .describe("每份输入文档的结构化解析摘要与知识点列表"),
  stages: z
    .array(StudyPlanStageOutputSchema)
    .min(2)
    .max(6)
    .describe("按循序渐进原则编排的 2-6 个学习阶段"),
});

export type StudyPlanOutput = z.infer<typeof StudyPlanOutputSchema>;

/**
 * 严格的 AI 结构化输出 Schema：学习计划动态重规划
 */
export const StudyReplanTaskSchema = z.object({
  title: z.string().min(2).max(80).describe("新增或调整的补救学习任务标题"),
  type: StudyPlanTaskTypeSchema.describe("任务类型"),
  durationMinutes: z.number().int().min(10).max(90).describe("建议专注时长（分钟）"),
  deliverable: z.string().min(2).max(120).describe("完成后的验收标准"),
  reason: z.string().min(4).max(160).describe("插入该补救任务的诊断依据"),
});

export const StudyReplanOutputSchema = z.object({
  adjustmentSummary: z.string().min(6).max(200).describe("本次动态重规划的核心调整策略说明"),
  remedialTasks: z
    .array(StudyReplanTaskSchema)
    .min(1)
    .max(3)
    .describe("1-3 个针对薄弱点的补救学习任务"),
});

export type StudyReplanOutput = z.infer<typeof StudyReplanOutputSchema>;

/**
 * API 请求校验 Schema：JSON 方式创建学习计划
 */
export const StudyPlanCreateJsonSchema = z.object({
  goal: z.string().max(300).optional().default(""),
  targetDays: z.coerce.number().int().min(1).max(90).optional().default(7),
  dailyMinutes: z.coerce.number().int().min(15).max(240).optional().default(45),
  level: StudyPlanLevelSchema.optional().default("巩固进阶"),
  materialIds: z.array(z.string().min(1)).optional().default([]),
  pastedText: z.string().max(20000).optional(),
  pastedTitle: z.string().max(120).optional(),
  llmStore: z.unknown().optional(),
});

/**
 * API 请求校验 Schema：PATCH /api/study-plan/[id]
 */
export const StudyPlanPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("toggleTask"),
    stageId: z.string().min(1, "缺少 stageId"),
    taskId: z.string().min(1, "缺少 taskId"),
    completed: z.boolean().optional(),
  }),
  z.object({
    action: z.literal("syncToToday"),
    stageId: z.string().min(1, "缺少 stageId"),
  }),
  z.object({
    action: z.literal("updateMeta"),
    title: z.string().trim().min(2, "计划标题至少 2 个字").max(60).optional(),
    goal: z.string().trim().min(2, "学习目标至少 2 个字").max(240).optional(),
  }),
  z.object({
    action: z.literal("addTask"),
    stageId: z.string().min(1, "缺少 stageId"),
    title: z.string().trim().min(2, "任务标题至少 2 个字").max(80),
    type: StudyPlanTaskTypeSchema.optional().default("实战"),
    durationMinutes: z.coerce.number().int().min(10).max(120).optional().default(20),
    deliverable: z.string().trim().min(2).max(120).optional().default("完成对应微练习并记录笔记"),
    sourceDocName: z.string().trim().max(120).optional(),
  }),
  z.object({
    action: z.literal("updateTask"),
    stageId: z.string().min(1, "缺少 stageId"),
    taskId: z.string().min(1, "缺少 taskId"),
    title: z.string().trim().min(2).max(80).optional(),
    type: StudyPlanTaskTypeSchema.optional(),
    durationMinutes: z.coerce.number().int().min(10).max(120).optional(),
    deliverable: z.string().trim().min(2).max(120).optional(),
  }),
  z.object({
    action: z.literal("deleteTask"),
    stageId: z.string().min(1, "缺少 stageId"),
    taskId: z.string().min(1, "缺少 taskId"),
  }),
  z.object({
    action: z.literal("replan"),
    reason: z.string().trim().max(240).optional(),
    llmStore: z.unknown().optional(),
  }),
]);
