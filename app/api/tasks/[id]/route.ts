import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      scope?: "today" | "plan";
      completed?: boolean;
      locked?: boolean;
    };

    const { db, result } = await mutateDb((draft) => {
      if (body.scope === "today") {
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
      }

      const planTask = draft.planTasks.find((t) => t.id === id);
      if (!planTask) return { error: "未找到计划任务", status: 404 as const };

      if (typeof body.locked === "boolean") {
        planTask.locked = body.locked;
      }

      if (typeof body.completed === "boolean") {
        if (planTask.locked) {
          return { error: "该任务已锁定，请先解锁再修改状态", status: 409 as const };
        }
        planTask.completed = body.completed;
      }

      return { task: planTask, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      task: result.task,
      todayTasks: db.todayTasks,
      planTasks: db.planTasks,
      profile: db.profile,
      goal: db.goal,
      weeklyRhythm: db.weeklyRhythm,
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
    const idx = draft.planTasks.findIndex((t) => t.id === id);
    if (idx === -1) return { error: "未找到任务", status: 404 as const };
    if (draft.planTasks[idx].locked) {
      return { error: "已锁定任务不可删除，请先解锁", status: 409 as const };
    }
    const [removed] = draft.planTasks.splice(idx, 1);
    draft.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      action: "plan.task_deleted",
      detail: `删除任务「${removed.title}」`,
      ruleVersion: "planner-rule-v1.4",
      createdAt: new Date().toISOString(),
    });
    return { removed, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ planTasks: db.planTasks, goal: db.goal });
}
