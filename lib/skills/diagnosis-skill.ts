import {
  DiagnosisReportOutputSchema,
  type DiagnosisReportOutput,
} from "@/lib/schemas/learning";
import type { WorkspaceDatabase } from "@/lib/types";
import type { StructuredSkill } from "./core";

export interface DiagnosisSkillInput {
  db: WorkspaceDatabase;
}

function buildFallbackDiagnosisOutput(
  input: DiagnosisSkillInput,
): DiagnosisReportOutput {
  const weakPoints = input.db.knowledgePoints.filter((kp) => kp.tone === "weak");
  const strongPoints = input.db.knowledgePoints.filter((kp) => kp.tone === "strong");
  const primaryWeak = weakPoints[0] ?? input.db.knowledgePoints[1] ?? input.db.knowledgePoints[0];
  const primaryStrong = strongPoints[0] ?? input.db.knowledgePoints[0];
  const failCount = input.db.evidence.filter((e) => e.outcome === "fail").length;

  return {
    headline: `当前最需优先攻克「${primaryWeak?.name ?? "依赖注入方式"}」（${primaryWeak?.score ?? 54}分），同时保持「${primaryStrong?.name ?? "IoC 容器"}」优势。`,
    weakPointRootCause: `结合近期 ${failCount} 条薄弱证据分析，「${primaryWeak?.name ?? "依赖注入方式"}」的主要卡点在于：${primaryWeak?.note ?? "概念与实际工程装配场景尚未完全打通，在必需依赖与可选依赖判断上存在犹豫"}。`,
    strengthHighlight: `「${primaryStrong?.name ?? "IoC 容器"}」已达到 ${primaryStrong?.score ?? 78} 分（置信度 ${primaryStrong?.confidence ?? 88}%），可作为迁移学习新知识点的稳固锚点。`,
    recommendedActions: [
      {
        title: `完成「${primaryWeak?.name ?? "依赖注入方式"}」反例对比与分步讲解`,
        targetKnowledgePoint: primaryWeak?.name ?? "依赖注入方式",
        durationMinutes: 15,
        reason: "先用最小对比案例消除核心概念混淆，建立清晰判断规则。",
      },
      {
        title: "进行 3 道变式场景自适应小测并复盘错因",
        targetKnowledgePoint: primaryWeak?.name ?? "依赖注入方式",
        durationMinutes: 15,
        reason: "通过主动检索与即时反馈将新规则固化并写入掌握度证据链。",
      },
      {
        title: "预热下一薄弱/未评估知识点核心框架",
        targetKnowledgePoint:
          input.db.knowledgePoints.find((kp) => kp.tone === "growing" || kp.tone === "new")
            ?.name ?? "Bean 生命周期",
        durationMinutes: 20,
        reason: "在攻克当前卡点后顺滑过渡，保持整体学习节奏不断档。",
      },
    ],
  };
}

/**
 * 沉淀在代码中的学习诊断与补救规划 Skill。
 * 通过 Zod DiagnosisReportOutputSchema 严格约束结构化输出。
 */
export const diagnosisAdvisorSkill: StructuredSkill<
  DiagnosisSkillInput,
  DiagnosisReportOutput
> = {
  id: "diagnosis-advisor",
  name: "学习证据诊断顾问",
  version: "1.0.0",
  kind: "structured",
  description: "基于知识点掌握度与证据链，输出结构化的诊断结论、错因分析与补救动作建议。",
  instructions: [
    "你是「智学伴」的证据驱动学习诊断顾问。",
    "诊断原则（严格遵守产品证据优先原则）：",
    "1. 只依据输入的知识点分数、置信度和证据链做判断，不得臆造未出现的数据。",
    "2. 明确区分「已掌握强项」与「当前最优先薄弱点」，精准归因错因。",
    "3. 给出 2-4 条单次 10-45 分钟内可执行的具体补救动作，并说明每条动作的证据依据。",
    "4. 语气客观、鼓励、可执行。",
  ].join("\n"),
  outputSchema: DiagnosisReportOutputSchema,
  defaultTemperature: 0.35,
  defaultMaxOutputTokens: 1536,
  timeoutMs: 25000,
  buildPrompt(input) {
    const kps = input.db.knowledgePoints
      .map(
        (kp) =>
          `- ${kp.name}：当前 ${kp.score} 分（上次 ${kp.previousScore} 分），置信度 ${kp.confidence}%，状态 ${kp.status}，备注：${kp.note}`,
      )
      .join("\n");

    const evidences = input.db.evidence
      .slice(0, 8)
      .map(
        (e) =>
          `- [${e.timeLabel}] ${e.knowledgePointName} (${e.outcome})：${e.summary} — ${e.detail}`,
      )
      .join("\n");

    return [
      `学习者：${input.db.profile.name}（${input.db.profile.levelLabel}），已连续学习 ${input.db.profile.streakDays} 天。`,
      "",
      "知识点掌握状态：",
      kps,
      "",
      "近期学习证据链：",
      evidences,
    ].join("\n");
  },
  fallback: buildFallbackDiagnosisOutput,
};
