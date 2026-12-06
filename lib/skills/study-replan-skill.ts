import {
  StudyReplanOutputSchema,
  type StudyReplanOutput,
} from "@/lib/schemas/study-plan";
import type { StudyPlan, WorkspaceDatabase } from "@/lib/types";
import type { StructuredSkill } from "./core";

export interface StudyReplanSkillInput {
  plan: StudyPlan;
  db: WorkspaceDatabase;
  reason?: string;
}

function buildFallbackStudyReplan(
  input: StudyReplanSkillInput,
): StudyReplanOutput {
  const weakPoints = input.db.knowledgePoints.filter((kp) => kp.tone === "weak");
  const primaryWeak = weakPoints[0] ?? input.db.knowledgePoints[0];
  const kpName = primaryWeak?.name ?? "核心薄弱知识点";

  return {
    adjustmentSummary:
      input.reason?.trim() ||
      `根据当前掌握度证据，优先在下一未完成阶段前置「${kpName}」反例对比与微测补救任务。`,
    remedialTasks: [
      {
        title: `补救微练：${kpName} 核心误区对比`,
        type: "实战",
        durationMinutes: 20,
        deliverable: `完成「${kpName}」2 道反例对比并刷新掌握证据`,
        reason: primaryWeak
          ? `${kpName} 当前掌握度 ${primaryWeak.score} 分（${primaryWeak.note}），需优先加固。`
          : "巩固当前阶段薄弱环节，确保后续进阶不卡顿。",
      },
    ],
  };
}

/**
 * 学习计划动态重规划 Skill。
 * 通过 Zod StudyReplanOutputSchema 严格约束补救任务输出。
 */
export const studyReplanSkill: StructuredSkill<
  StudyReplanSkillInput,
  StudyReplanOutput
> = {
  id: "study-replan",
  name: "学习计划动态重规划专家",
  version: "1.0.0",
  kind: "structured",
  description: "结合最新薄弱知识点与学习进度，生成结构化的学习计划动态调整方案与补救微任务。",
  instructions: [
    "你是「智学伴」的学习计划动态重规划教练。",
    "任务要求：",
    "1. 根据学习者当前最薄弱的知识点与未完成阶段，给出 1-3 个可立即插入的补救微任务（10-45 分钟）。",
    "2. 每个补救任务必须包含明确的产出物/验收标准（deliverable）与诊断依据（reason）。",
    "3. 不要重复添加计划中已存在的同类任务。",
  ].join("\n"),
  outputSchema: StudyReplanOutputSchema,
  defaultTemperature: 0.35,
  defaultMaxOutputTokens: 1200,
  timeoutMs: 25000,
  buildPrompt(input) {
    const weakKps = input.db.knowledgePoints
      .filter((kp) => kp.tone === "weak" || kp.tone === "growing")
      .map((kp) => `- ${kp.name}：${kp.score}分（${kp.status}）— ${kp.note}`)
      .join("\n");
    const pendingTasks = input.plan.stages
      .flatMap((s) => s.tasks.filter((t) => !t.completed).map((t) => `[${s.title}] ${t.title}`))
      .slice(0, 8)
      .join("\n");

    return [
      `当前学习计划：《${input.plan.title}》（目标：${input.plan.goal}）`,
      input.reason?.trim() ? `重规划触发原因：${input.reason.trim()}` : "请依据最新薄弱知识点动态插入补救任务。",
      "",
      "薄弱与发展中知识点：",
      weakKps || "暂无明显薄弱项，可安排综合迁移巩固。",
      "",
      "当前待完成任务：",
      pendingTasks || "当前任务已全部完成。",
    ].join("\n");
  },
  fallback: buildFallbackStudyReplan,
};
