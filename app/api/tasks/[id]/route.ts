import { NextResponse } from "next/server";
import { formatZodError, UpdateTodayTaskSchema } from "@/lib/schemas";
import { mutateDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = UpdateTodayTaskSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const { db, result } = await mutateDb((draft) => {
      const task = draft.todayTasks.find((t) => t.id === id);
      if (!task) return { error: "未找到今日任务", status: 404 as const };

      if (body.title !== undefined) task.title = body.title;
      if (body.durationMinutes !== undefined) task.durationMinutes = body.durationMinutes;
      if (body.description !== undefined) task.description = body.description;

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
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "更新任务失败" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { db, result } = await mutateDb((draft) => {
    const idx = draft.todayTasks.findIndex((t) => t.id === id);
    if (idx === -1) return { error: "未找到今日任务", status: 404 as const };
    draft.todayTasks.splice(idx, 1);
    return { ok: true as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    todayTasks: db.todayTasks,
    report: computeReportData(db),
  });
}
