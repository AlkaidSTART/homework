import { NextResponse, connection } from "next/server";
import { computeOverallMastery, mutateDb, readDb, resetDb } from "@/lib/store";
import type { LearnerProfile, LearningGoal } from "@/lib/types";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    ...db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
  });
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      action?: "reset" | "markAllNotificationsRead" | "markNotificationRead";
      notificationId?: string;
      profile?: Partial<LearnerProfile>;
      goal?: Partial<LearningGoal>;
    };

    if (body.action === "reset") {
      const fresh = await resetDb();
      return NextResponse.json({
        ...fresh,
        overallMastery: computeOverallMastery(fresh.knowledgePoints),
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
      if (body.goal) {
        draft.goal = { ...draft.goal, ...body.goal };
      }
    });

    return NextResponse.json({
      ...db,
      overallMastery: computeOverallMastery(db.knowledgePoints),
    });
  } catch {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }
}
