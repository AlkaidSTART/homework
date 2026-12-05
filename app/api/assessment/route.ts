import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { AssessmentPostSchema, formatZodError } from "@/lib/schemas";
import { assessmentGeneratorSkill, executeStructuredSkill } from "@/lib/skills";
import {
  ASSESSMENT_QUESTIONS,
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import type { AssessmentQuestion } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    questions: ASSESSMENT_QUESTIONS,
    history: db.assessmentHistory,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = AssessmentPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    // 动作 1：通过 assessment-generator Skill + Zod Schema 生成自适应测评题目
    if (body.action === "generate") {
      const db = await readDb();
      const execution = await executeStructuredSkill(
        assessmentGeneratorSkill,
        {
          db,
          count: body.count,
          focusKnowledgePointId: body.focusKnowledgePointId,
        },
        { llmStore: body.llmStore as LLMStoreData | undefined },
      );

      const baseTs = Date.now();
      const questions: AssessmentQuestion[] = execution.data.questions.map((q, idx) => ({
        id: `q-gen-${baseTs}-${idx}`,
        type: q.type,
        difficulty: q.difficulty,
        knowledgePointId: q.knowledgePointId,
        prompt: q.prompt,
        options: q.options,
        correct: Math.min(q.correct, q.options.length - 1),
        explanation: q.explanation,
      }));

      return NextResponse.json(
        {
          focusSummary: execution.data.focusSummary,
          questions,
          modelLabel: execution.modelLabel,
          skill: {
            id: execution.skillId,
            version: execution.skillVersion,
            schemaValidated: execution.schemaValidated,
          },
        },
        { status: 201 },
      );
    }

    // 动作 2：提交测评作答并回写掌握度与证据链
    const answers = body.answers;
    const elapsedSeconds = Math.max(1, Math.round(body.elapsedSeconds));

    let score = 0;
    const perQuestion = ASSESSMENT_QUESTIONS.map((q, index) => {
      const chosen = answers[index];
      const correct = chosen === q.correct;
      if (correct) score += 1;
      return { question: q, chosen, correct };
    });

    const masteryDelta =
      score === ASSESSMENT_QUESTIONS.length ? 8 : score >= 2 ? 5 : 2;

    const { db, result } = await mutateDb((draft) => {
      const record = {
        id: `asm-${Date.now()}`,
        completedAt: `今天 ${formatNowTime()}`,
        score,
        total: ASSESSMENT_QUESTIONS.length,
        elapsedSeconds,
        masteryDelta,
      };
      draft.assessmentHistory.unshift(record);

      for (const item of perQuestion) {
        const kp = draft.knowledgePoints.find(
          (p) => p.id === item.question.knowledgePointId,
        );
        if (kp) {
          kp.score = Math.min(100, Math.max(25, kp.score + (item.correct ? 4 : -1)));
          kp.confidence = Math.min(98, kp.confidence + 3);
          const next = classifyMastery(kp.score);
          kp.status = next.status;
          kp.tone = next.tone;
        }
      }

      const todayExam = draft.todayTasks.find((t) => t.type === "测评");
      if (todayExam && !todayExam.completed) {
        todayExam.completed = true;
      }

      draft.evidence.unshift({
        id: `ev-${Date.now()}`,
        knowledgePointId: "kp-di",
        knowledgePointName: "依赖注入方式",
        timeLabel: `今天 ${formatNowTime()}`,
        summary: `自适应测评 ${score}/${ASSESSMENT_QUESTIONS.length} 正确`,
        detail:
          score === ASSESSMENT_QUESTIONS.length
            ? "概念判断、场景选择与代码阅读全部通过，掌握度显著提升。"
            : "已识别薄弱场景并关联错因，系统已生成下一步复习建议。",
        outcome: score >= 2 ? "pass" : "fail",
      });

      draft.profile.todayFocusMinutes += Math.max(2, Math.round(elapsedSeconds / 60));

      draft.auditEvents.unshift({
        id: `aud-${Date.now()}`,
        action: "assessment.completed",
        detail: `提交自适应测评（${score}/${ASSESSMENT_QUESTIONS.length}），掌握度 +${masteryDelta}`,
        ruleVersion: "mastery-model-v1.2",
        createdAt: new Date().toISOString(),
      });

      return record;
    });

    return NextResponse.json({
      record: result,
      masteryDelta,
      assessmentHistory: db.assessmentHistory,
      overallMastery: computeOverallMastery(db.knowledgePoints),
      knowledgePoints: db.knowledgePoints,
      evidence: db.evidence,
      todayTasks: db.todayTasks,
      profile: db.profile,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "测评请求处理失败" }, { status: 400 });
  }
}
