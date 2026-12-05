import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      completed?: boolean;
    };

    const { db, result } = await mutateDb((draft) => {
      const task = draft.todayTasks.find((t) => t.id === id);
      if (!task) return { error: "未找到今日任务", status: 404 as const };
      if (typeof body.completed === "boolean") {
        const prev = task.completed;
        task.completed = body.completed;
        if (!prev && task.completed) {
          draft.profile.todayFocusMinutes += task.durationMinutes;
          draft.weeklyRhythm[4] = Math.min(98, draft.weeklyRhythm[4] + 10);
        } else if (prev && !task.completed) {
          draft.profile.todayFocusMinutes = Math.max(
            0,
            draft.profile.todayFocusMinutes - task.durationMinutes,
          );
        }
      }
      return { task, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      task: result.task,
      todayTasks: db.todayTasks,
      profile: db.profile,
      weeklyRhythm: db.weeklyRhythm,
    });
  } catch {
    return NextResponse.json({ error: "更新任务失败" }, { status: 400 });
  }
}
