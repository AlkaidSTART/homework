import { NextResponse, connection } from "next/server";
import { formatZodError, TutorPostSchema } from "@/lib/schemas";
import {
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    tutor: db.tutor,
    materials: db.materials.slice(0, 2),
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = TutorPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    const { db } = await mutateDb((draft) => {
      if (body.action === "reset") {
        draft.tutor.understandingChecked = false;
        draft.tutor.understandingAnswer = null;
        draft.tutor.understandingCorrect = false;
        return;
      }

      if (body.action === "queue_review") {
        draft.tutor.inReviewQueue = true;
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "tutor.queued_review",
          detail: "将「构造器注入与可选依赖」加入明日间隔复习队列",
          ruleVersion: "spaced-rep-v1.1",
          createdAt: new Date().toISOString(),
        });
        return;
      }

      if (body.action === "check") {
        const answer = body.answer;
        const isCorrect = answer === 2; // Setter 注入
        draft.tutor.understandingChecked = true;
        draft.tutor.understandingAnswer = answer;
        draft.tutor.understandingCorrect = isCorrect;

        const kp = draft.knowledgePoints.find((p) => p.id === "kp-di");
        if (kp) {
          kp.score = Math.min(100, kp.score + (isCorrect ? 5 : 1));
          kp.confidence = Math.min(98, kp.confidence + 4);
          const next = classifyMastery(kp.score);
          kp.status = next.status;
          kp.tone = next.tone;
        }

        draft.evidence.unshift({
          id: `ev-${Date.now()}`,
          knowledgePointId: "kp-di",
          knowledgePointName: "依赖注入方式",
          timeLabel: `今天 ${formatNowTime()}`,
          summary: isCorrect ? "辅导理解检查通过" : "辅导理解检查已记录",
          detail: isCorrect
            ? "准确区分可选依赖应使用 Setter 注入，已计入掌握证据。"
            : "在可选依赖场景中犹豫，系统已提供针对性解释。",
          outcome: isCorrect ? "pass" : "study",
        });
      }
    });

    return NextResponse.json({
      tutor: db.tutor,
      overallMastery: computeOverallMastery(db.knowledgePoints),
      knowledgePoints: db.knowledgePoints,
      evidence: db.evidence,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "提交理解检查失败" }, { status: 400 });
  }
}
