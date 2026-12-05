import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { DiagnosisPostSchema, formatZodError } from "@/lib/schemas";
import { diagnosisAdvisorSkill, executeStructuredSkill } from "@/lib/skills";
import {
  classifyMastery,
  computeOverallMastery,
  DIAGNOSIS_QUICK_CHECK,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    overallMastery: computeOverallMastery(db.knowledgePoints),
    knowledgePoints: db.knowledgePoints,
    evidence: db.evidence,
    quickCheck: DIAGNOSIS_QUICK_CHECK,
    diagnosisCheck: db.diagnosisCheck,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = DiagnosisPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    if (body.action === "analyze") {
      const db = await readDb();
      const execution = await executeStructuredSkill(
        diagnosisAdvisorSkill,
        { db },
        { llmStore: body.llmStore as LLMStoreData | undefined },
      );

      return NextResponse.json({
        analysis: execution.data,
        modelLabel: execution.modelLabel,
        skill: {
          id: execution.skillId,
          version: execution.skillVersion,
          schemaValidated: execution.schemaValidated,
        },
      });
    }

    const { db } = await mutateDb((draft) => {
      if (body.action === "reset") {
        draft.diagnosisCheck = { submitted: false, answer: null, correct: false };
        return;
      }

      const answer = body.answer;
      const isCorrect = answer === DIAGNOSIS_QUICK_CHECK.correct;
      draft.diagnosisCheck = {
        submitted: true,
        answer,
        correct: isCorrect,
      };

      const kp = draft.knowledgePoints.find(
        (p) => p.id === DIAGNOSIS_QUICK_CHECK.knowledgePointId,
      );
      if (kp) {
        kp.score = Math.min(100, Math.max(20, kp.score + (isCorrect ? 6 : -2)));
        kp.confidence = Math.min(98, kp.confidence + (isCorrect ? 5 : 2));
        const next = classifyMastery(kp.score);
        kp.status = next.status;
        kp.tone = next.tone;
        kp.note = isCorrect
          ? "快速检查已通过，构造器注入判断趋于稳定"
          : "必需依赖场景仍有混淆，建议完成 Tutor 分步讲解";
      }

      draft.evidence.unshift({
        id: `ev-${Date.now()}`,
        knowledgePointId: DIAGNOSIS_QUICK_CHECK.knowledgePointId,
        knowledgePointName: kp?.name ?? "依赖注入方式",
        timeLabel: `今天 ${formatNowTime()}`,
        summary: isCorrect ? "诊断快速检查通过" : "诊断快速检查待巩固",
        detail: isCorrect
          ? "正确判断必需依赖应优先使用构造器注入，诊断置信度提升。"
          : `选择了「${DIAGNOSIS_QUICK_CHECK.options[answer] ?? "未知"}」，混淆了必需依赖注入原则。`,
        outcome: isCorrect ? "pass" : "fail",
      });
    });

    return NextResponse.json({
      overallMastery: computeOverallMastery(db.knowledgePoints),
      knowledgePoints: db.knowledgePoints,
      evidence: db.evidence,
      diagnosisCheck: db.diagnosisCheck,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "提交诊断检查失败" }, { status: 400 });
  }
}
