import {
  ReportInsightsOutputSchema,
  type ReportInsightsOutput,
} from "@/lib/schemas/learning";
import type { WorkspaceDatabase } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";
import type { StructuredSkill } from "./core";

export interface ReportInsightsSkillInput {
  db: WorkspaceDatabase;
}

function buildFallbackReportInsights(
  input: ReportInsightsSkillInput,
): ReportInsightsOutput {
  const report = computeReportData(input.db);
  const totalMinutes = report.hours * 60 + report.minutes;
  const deltaLabel =
    report.masteryDelta >= 0 ? `+${report.masteryDelta}分` : `${report.masteryDelta}分`;
  const sorted = [...input.db.knowledgePoints].sort((a, b) => a.score - b.score);
  const weakest = sorted[0];
  const strongest = sorted[sorted.length - 1];
  const growing = input.db.knowledgePoints.find((kp) => kp.tone === "growing") ?? sorted[1] ?? weakest;

  return {
    periodSummary: `本周累计专注 ${totalMinutes} 分钟，完成 ${report.completedTasks} 项学习任务，整体掌握度维持在 ${report.overallMastery}%（${deltaLabel}）。`,
    masteryTrend:
      report.overallMastery >= 75
        ? "稳步上升"
        : weakest && weakest.score < 60
          ? "结构性分化"
          : "需要加固",
    keyWin: `「${strongest?.name ?? "IoC 容器"}」已达 ${strongest?.score ?? 78} 分，高频练习与主动回忆使核心概念保持稳固。`,
    riskAlert: `「${weakest?.name ?? "依赖注入方式"}」当前仅 ${weakest?.score ?? 54} 分，若不及时通过反例与变式题巩固，容易在综合场景下回落。`,
    nextWeekFocus: [
      {
        topic: weakest?.name ?? "依赖注入方式",
        goal: "完成 2 轮错因对比并连续通过 3 道变式场景题",
        suggestedMinutes: 45,
      },
      {
        topic: growing?.name ?? "Bean 生命周期",
        goal: "梳理核心时序并提升至 75 分以上稳固区间",
        suggestedMinutes: 35,
      },
    ],
  };
}

/**
 * 周报深度解读与下周规划 Skill。
 * 通过 Zod ReportInsightsOutputSchema 严格约束结构化输出。
 */
export const reportInsightsSkill: StructuredSkill<
  ReportInsightsSkillInput,
  ReportInsightsOutput
> = {
  id: "report-insights",
  name: "学习周报深度解读专家",
  version: "1.0.0",
  kind: "structured",
  description: "基于本周专注时长、测评记录与掌握度变化，生成结构化的周报解读与下周重点规划。",
  instructions: [
    "你是「智学伴」的学习周报与成长复盘专家。",
    "输出要求：",
    "1. 严格依据输入的统计指标、知识点分数与学习证据做总结，不得编造数据。",
    "2. 客观判断本周掌握度趋势（稳步上升 / 结构性分化 / 需要加固）。",
    "3. 提炼 1 条最显著进展（keyWin）、1 条风险预警（riskAlert）和 2-3 项下周重点安排（nextWeekFocus）。",
  ].join("\n"),
  outputSchema: ReportInsightsOutputSchema,
  defaultTemperature: 0.35,
  defaultMaxOutputTokens: 1536,
  timeoutMs: 25000,
  buildPrompt(input) {
    const report = computeReportData(input.db);
    const totalMinutes = report.hours * 60 + report.minutes;
    const deltaLabel =
      report.masteryDelta >= 0 ? `+${report.masteryDelta}分` : `${report.masteryDelta}分`;
    const kps = input.db.knowledgePoints
      .map((kp) => `- ${kp.name}：${kp.score}分（上次 ${kp.previousScore}分），状态 ${kp.status}，置信度 ${kp.confidence}%`)
      .join("\n");
    const history = input.db.assessmentHistory
      .slice(0, 4)
      .map((a) => `- ${a.completedAt}：${a.score}/${a.total}（掌握度 +${a.masteryDelta}%）`)
      .join("\n");

    return [
      `学习者：${input.db.profile.name}（${input.db.profile.levelLabel}），连续学习 ${input.db.profile.streakDays} 天`,
      `本周统计：专注 ${totalMinutes} 分钟，完成任务 ${report.completedTasks} 项，综合掌握度 ${report.overallMastery}%（${deltaLabel}）`,
      "",
      "各知识点当前状态：",
      kps,
      history ? `\n近期测评记录：\n${history}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  },
  fallback: buildFallbackReportInsights,
};
