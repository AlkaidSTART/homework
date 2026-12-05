import { NextResponse, connection } from "next/server";
import { formatZodError, LearnerProfilePatchSchema } from "@/lib/schemas";
import { computeOverallMastery, mutateDb, readDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  const completedToday = db.todayTasks.filter((t) => t.completed).length;
  const evaluatedPoints = db.knowledgePoints.filter((kp) => kp.score > 0).length;

  return NextResponse.json({
    profile: db.profile,
    summary: {
      overallMastery: computeOverallMastery(db.knowledgePoints),
      completedToday,
      totalToday: db.todayTasks.length,
      evaluatedPoints,
      totalKnowledgePoints: db.knowledgePoints.length,
      materialsCount: db.materials.length,
      assessmentCount: db.assessmentHistory.length,
      studyPlansCount: db.studyPlans?.length ?? 0,
    },
  });
}

export async function PATCH(request: Request) {
  try {
    const raw = await request.json();
    const parsed = LearnerProfilePatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const patch = parsed.data;
    const { db } = await mutateDb((draft) => {
      const nextAvatarChar =
        patch.avatarChar ??
        (patch.name ? patch.name.trim().slice(0, 1) : draft.profile.avatarChar);

      draft.profile = {
        ...draft.profile,
        ...patch,
        avatarChar: nextAvatarChar || draft.profile.avatarChar,
      };

      draft.auditEvents.unshift({
        id: `aud-profile-${Date.now()}`,
        action: "profile.updated",
        detail: `更新个人学习档案与偏好（讲解风格：${draft.profile.explanationStyle}，提醒：${draft.profile.remindersEnabled ? "开启" : "关闭"}）`,
        ruleVersion: "profile-v1.0",
        createdAt: new Date().toISOString(),
      });
    });

    return NextResponse.json({
      profile: db.profile,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "更新用户档案失败" }, { status: 400 });
  }
}
