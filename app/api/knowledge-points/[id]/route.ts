import { NextResponse, connection } from "next/server";
import { formatZodError, KnowledgePointPatchSchema } from "@/lib/schemas";
import {
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const db = await readDb();
  const kp = db.knowledgePoints.find((item) => item.id === id);
  if (!kp) {
    return NextResponse.json({ error: "未找到对应的知识点" }, { status: 404 });
  }

  return NextResponse.json({
    knowledgePoint: kp,
    evidence: db.evidence.filter((e) => e.knowledgePointId === id),
    relatedTasks: db.todayTasks.filter((t) => t.knowledgePointId === id),
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = KnowledgePointPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const { db, result } = await mutateDb((draft) => {
      const kp = draft.knowledgePoints.find((item) => item.id === id);
      if (!kp) {
        return { error: "未找到对应的知识点", status: 404 as const };
      }

      if (body.score !== undefined) {
        kp.previousScore = kp.score;
        kp.score = body.score;
        const classified = classifyMastery(kp.score);
        kp.status = classified.status;
        kp.tone = classified.tone;
      }

      if (body.confidence !== undefined) {
        kp.confidence = body.confidence;
      }

      if (body.note !== undefined) {
        kp.note = body.note;
      }

      if (body.action === "dispute") {
        const reason = body.reason ?? "学习者对当前掌握度诊断提出复核异议";
        kp.confidence = Math.max(25, kp.confidence - 12);
        if (!body.note) {
          kp.note = `待复核（学习者异议）：${reason}`;
        }
        draft.evidence.unshift({
          id: `ev-dispute-${Date.now()}`,
          knowledgePointId: kp.id,
          knowledgePointName: kp.name,
          timeLabel: `今天 ${formatNowTime()}`,
          summary: "学习者对诊断结论提出异议",
          detail: reason,
          outcome: "study",
        });
        draft.auditEvents.unshift({
          id: `aud-dispute-${Date.now()}`,
          action: "diagnosis.disputed",
          detail: `对「${kp.name}」诊断结论提出异议：${reason}`,
          ruleVersion: "mastery-dispute-v1.0",
          createdAt: new Date().toISOString(),
        });
      } else {
        draft.auditEvents.unshift({
          id: `aud-kp-cal-${Date.now()}`,
          action: "knowledge_point.calibrated",
          detail: `手动校准「${kp.name}」掌握度为 ${kp.score} 分（${kp.status}）`,
          ruleVersion: "mastery-model-v1.2",
          createdAt: new Date().toISOString(),
        });
      }

      return { knowledgePoint: kp, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      knowledgePoint: result.knowledgePoint,
      knowledgePoints: db.knowledgePoints,
      overallMastery: computeOverallMastery(db.knowledgePoints),
      evidence: db.evidence,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "更新知识点状态失败" }, { status: 400 });
  }
}
