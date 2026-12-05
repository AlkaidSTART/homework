import { NextResponse, connection } from "next/server";
import {
  formatZodError,
  WorkspaceImportSchema,
  WorkspacePatchSchema,
} from "@/lib/schemas";
import {
  ASSESSMENT_QUESTIONS,
  computeOverallMastery,
  mutateDb,
  readDb,
  resetDb,
} from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  const questions =
    db.activeQuestions && db.activeQuestions.length > 0
      ? db.activeQuestions
      : ASSESSMENT_QUESTIONS;

  return NextResponse.json({
    ...db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    questions,
    report: computeReportData(db),
  });
}

export async function PATCH(request: Request) {
  try {
    const raw = await request.json();
    const parsed = WorkspacePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    if (body.action === "reset") {
      const fresh = await resetDb();
      return NextResponse.json({
        ...fresh,
        overallMastery: computeOverallMastery(fresh.knowledgePoints),
        questions: ASSESSMENT_QUESTIONS,
        report: computeReportData(fresh),
      });
    }

    const { db } = await mutateDb((draft) => {
      if (body.action === "markAllNotificationsRead") {
        draft.notifications = draft.notifications.map((n) => ({ ...n, read: true }));
      }
      if (body.action === "markNotificationRead" && body.notificationId) {
        draft.notifications = draft.notifications.map((n) =>
          n.id === body.notificationId ? { ...n, read: true } : n,
        );
      }
      if (body.profile) {
        draft.profile = { ...draft.profile, ...body.profile };
      }
    });

    return NextResponse.json({
      ...db,
      overallMastery: computeOverallMastery(db.knowledgePoints),
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "请求体格式无效" }, { status: 400 });
  }
}

export async function PUT(request: Request) {
  try {
    const raw = await request.json();
    const parsed = WorkspaceImportSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const { db } = await mutateDb((draft) => {
      if (body.profile) {
        draft.profile = { ...draft.profile, ...body.profile };
      }
      if (body.todayTasks) draft.todayTasks = body.todayTasks;
      if (body.knowledgePoints) draft.knowledgePoints = body.knowledgePoints;
      if (body.evidence) draft.evidence = body.evidence;
      if (body.materials) draft.materials = body.materials;
      if (body.studyPlans) draft.studyPlans = body.studyPlans;
      if (body.activeQuestions) draft.activeQuestions = body.activeQuestions;
      if (body.assessmentHistory) draft.assessmentHistory = body.assessmentHistory;
      if (body.messages) draft.messages = body.messages;
      if (body.notifications) draft.notifications = body.notifications;
      if (body.auditEvents) draft.auditEvents = body.auditEvents;
      if (body.tutor) draft.tutor = body.tutor;
      if (body.diagnosisCheck) draft.diagnosisCheck = body.diagnosisCheck;
      if (body.weeklyRhythm) draft.weeklyRhythm = body.weeklyRhythm;

      draft.auditEvents.unshift({
        id: `aud-import-${Date.now()}`,
        action: "workspace.synced",
        detail: "同步或导入工作台数据快照",
        ruleVersion: "workspace-sync-v1.0",
        createdAt: new Date().toISOString(),
      });
    });

    const questions =
      db.activeQuestions && db.activeQuestions.length > 0
        ? db.activeQuestions
        : ASSESSMENT_QUESTIONS;

    return NextResponse.json({
      ...db,
      overallMastery: computeOverallMastery(db.knowledgePoints),
      questions,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "导入或同步工作台失败" }, { status: 400 });
  }
}
