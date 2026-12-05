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
import type {
  AssessmentQuestion,
  AssessmentQuestionResult,
  AssessmentRecord,
} from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  const questions =
    db.activeQuestions && db.activeQuestions.length > 0
      ? db.activeQuestions
      : ASSESSMENT_QUESTIONS;

  return NextResponse.json({
    questions,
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

    if (body.action === "reset_questions") {
      await mutateDb((draft) => {
        draft.activeQuestions = undefined;
      });
      return NextResponse.json({
        questions: ASSESSMENT_QUESTIONS,
      });
    }

    // 动作 1：通过 assessment-generator Skill + Zod Schema 生成自适应测评题目并持久化为当前题组
    if (body.action === "generate") {
      const currentDb = await readDb();
      const execution = await executeStructuredSkill(
        assessmentGeneratorSkill,
        {
          db: currentDb,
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

      await mutateDb((draft) => {
        draft.activeQuestions = questions;
        draft.auditEvents.unshift({
          id: `aud-asm-gen-${baseTs}`,
          action: "assessment.generated",
          detail: `生成 ${questions.length} 道自适应测评题（${execution.modelLabel}）`,
          ruleVersion: `skill-${execution.skillVersion}`,
          createdAt: new Date().toISOString(),
        });
      });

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

    // 动作 2：提交测评作答并回写掌握度与证据链（支持动态生成的题组或当前题组）
    const answers = body.answers;
    const elapsedSeconds = Math.max(1, Math.round(body.elapsedSeconds));

    const { db, result } = await mutateDb((draft) => {
      const activeQuestions =
        body.questions && body.questions.length > 0
          ? body.questions
          : draft.activeQuestions && draft.activeQuestions.length > 0
            ? draft.activeQuestions
            : ASSESSMENT_QUESTIONS;

      let score = 0;
      const details: AssessmentQuestionResult[] = activeQuestions.map((q, index) => {
        const chosen = typeof answers[index] === "number" ? answers[index] : -1;
        const isCorrect = chosen === q.correct;
        if (isCorrect) score += 1;
        return {
          questionId: q.id,
          knowledgePointId: q.knowledgePointId,
          prompt: q.prompt,
          chosen,
          correct: q.correct,
          isCorrect,
          explanation: q.explanation,
        };
      });

      const total = Math.max(1, activeQuestions.length);
      const ratio = score / total;
      const masteryDelta = ratio >= 0.9 ? 8 : ratio >= 0.6 ? 5 : 2;

      const record: AssessmentRecord = {
        id: `asm-${Date.now()}`,
        completedAt: `今天 ${formatNowTime()}`,
        score,
        total: activeQuestions.length,
        elapsedSeconds,
        masteryDelta,
        details,
      };
      draft.assessmentHistory.unshift(record);

      for (const item of details) {
        const kp = draft.knowledgePoints.find(
          (p) => p.id === item.knowledgePointId,
        );
        if (kp) {
          kp.previousScore = kp.score;
          kp.score = Math.min(100, Math.max(25, kp.score + (item.isCorrect ? 4 : -1)));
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

      const primaryKpId = details[0]?.knowledgePointId ?? "kp-di";
      const primaryKp = draft.knowledgePoints.find((p) => p.id === primaryKpId);

      draft.evidence.unshift({
        id: `ev-${Date.now()}`,
        knowledgePointId: primaryKp?.id ?? "kp-di",
        knowledgePointName: primaryKp?.name ?? "依赖注入方式",
        timeLabel: `今天 ${formatNowTime()}`,
        summary: `自适应测评 ${score}/${activeQuestions.length} 正确`,
        detail:
          score === activeQuestions.length
            ? "概念判断、场景选择与代码阅读全部通过，掌握度显著提升。"
            : "已识别薄弱场景并关联错因，系统已生成下一步复习建议。",
        outcome: ratio >= 0.6 ? "pass" : "fail",
      });

      draft.profile.todayFocusMinutes += Math.max(2, Math.round(elapsedSeconds / 60));

      draft.auditEvents.unshift({
        id: `aud-${Date.now()}`,
        action: "assessment.completed",
        detail: `提交自适应测评（${score}/${activeQuestions.length}），掌握度 +${masteryDelta}`,
        ruleVersion: "mastery-model-v1.2",
        createdAt: new Date().toISOString(),
      });

      return { record, details, masteryDelta };
    });

    return NextResponse.json({
      record: result.record,
      results: result.details,
      masteryDelta: result.masteryDelta,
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
