import { NextResponse, connection } from "next/server";
import { formatZodError, WorkspacePatchSchema } from "@/lib/schemas";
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
  return NextResponse.json({
    ...db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    questions: ASSESSMENT_QUESTIONS,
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
