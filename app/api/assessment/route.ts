import { NextResponse, connection } from "next/server";
import {
  ASSESSMENT_QUESTIONS,
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";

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
    const body = (await request.json()) as {
      answers: number[];
      elapsedSeconds: number;
    };

    const answers = Array.isArray(body.answers) ? body.answers : [];
    const elapsedSeconds = Math.max(1, Number(body.elapsedSeconds) || 60);

    let score = 0;
    const perQuestion = ASSESSMENT_QUESTIONS.map((q, index) => {
      const chosen = answers[index];
      const correct = chosen === q.correct;
      if (correct) score += 1;
      return { question: q, chosen, correct };
    });

    const masteryDelta = score === ASSESSMENT_QUESTIONS.length ? 8 : score >= 2 ? 5 : 2;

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

      // Update knowledge points based on answers
      for (const item of perQuestion) {
        const kp = draft.knowledgePoints.find((p) => p.id === item.question.knowledgePointId);
        if (kp) {
          kp.score = Math.min(100, Math.max(25, kp.score + (item.correct ? 4 : -1)));
          kp.confidence = Math.min(98, kp.confidence + 3);
          const next = classifyMastery(kp.score);
          kp.status = next.status;
          kp.tone = next.tone;
        }
      }

      // Mark today's assessment task complete if present
      const todayExam = draft.todayTasks.find((t) => t.type === "测评");
      if (todayExam && !todayExam.completed) {
        todayExam.completed = true;
      }

      // Append evidence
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

      // Update focus minutes
      draft.profile.todayFocusMinutes += Math.max(2, Math.round(elapsedSeconds / 60));

      // Update AI plan adjustment message dynamically
      draft.planAdjustment = {
        id: `adj-${Date.now()}`,
        title: score === ASSESSMENT_QUESTIONS.length ? "进阶到 Bean 生命周期实验" : "补一个迁移练习",
        status: "pending",
        reason:
          score === ASSESSMENT_QUESTIONS.length
            ? `刚完成自适应测评全对（${score}/${ASSESSMENT_QUESTIONS.length}），建议减少重复概念讲解，提前安排迁移实验。`
            : `自适应测评得分 ${score}/${ASSESSMENT_QUESTIONS.length}，建议针对错题知识点插入 20 分钟补救练习。`,
        ruleVersion: "planner-rule-v1.4",
        changes:
          score === ASSESSMENT_QUESTIONS.length
            ? [
                { kind: "added", title: "Bean 生命周期初始化实验", detail: "周六 · 25 分钟 · 进阶迁移" },
                { kind: "moved", title: "重复概念复盘", detail: "压缩 15 分钟 · 保留间隔复习" },
              ]
            : [
                { kind: "added", title: "构造器注入迁移练习", detail: "周六 · 20 分钟 · 未锁定槽位" },
                { kind: "moved", title: "Bean 生命周期预习", detail: "顺延至周日 · 保留原任务与依赖" },
              ],
        updatedAt: new Date().toISOString(),
      };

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
      overallMastery: computeOverallMastery(db.knowledgePoints),
      knowledgePoints: db.knowledgePoints,
      evidence: db.evidence,
      todayTasks: db.todayTasks,
      planAdjustment: db.planAdjustment,
      profile: db.profile,
      goal: db.goal,
    });
  } catch {
    return NextResponse.json({ error: "测评提交失败" }, { status: 400 });
  }
}
