import { NextResponse } from "next/server";
import { formatNowTime, mutateDb } from "@/lib/store";
import type { TodayTask } from "@/lib/types";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      action?: "toggleTask" | "syncToToday";
      stageId?: string;
      taskId?: string;
      completed?: boolean;
    };

    const { db, result } = await mutateDb((draft) => {
      const plans = draft.studyPlans ?? [];
      const plan = plans.find((p) => p.id === id);
      if (!plan) {
        return { notFound: true as const };
      }

      if (body.action === "toggleTask") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        const task = stage?.tasks.find((t) => t.id === body.taskId);
        if (!stage || !task) {
          return { taskNotFound: true as const };
        }
        task.completed =
          typeof body.completed === "boolean" ? body.completed : !task.completed;
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "syncToToday") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        if (!stage) {
          return { taskNotFound: true as const };
        }
        const defaultKpId = draft.knowledgePoints[0]?.id ?? "kp-di";
        const newTodayTasks: TodayTask[] = stage.tasks.map((t, index) => ({
          id: `t-plan-${Date.now()}-${index}`,
          title: t.title,
          type: t.type === "复盘" ? "概念" : t.type,
          durationMinutes: t.durationMinutes,
          description: `${stage.phaseLabel} · 产出：${t.deliverable}`,
          completed: t.completed,
          knowledgePointId: defaultKpId,
        }));
        draft.todayTasks = newTodayTasks;
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan, syncedCount: newTodayTasks.length };
      }

      return { invalidAction: true as const };
    });

    if ("notFound" in result) {
      return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
    }
    if ("taskNotFound" in result) {
      return NextResponse.json({ error: "未找到对应的阶段或任务" }, { status: 404 });
    }
    if ("invalidAction" in result) {
      return NextResponse.json({ error: "不支持的操作类型" }, { status: 400 });
    }

    return NextResponse.json({
      plan: result.plan,
      studyPlans: db.studyPlans,
      todayTasks: db.todayTasks,
      syncedCount: "syncedCount" in result ? result.syncedCount : undefined,
    });
  } catch {
    return NextResponse.json({ error: "更新学习计划失败" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { db, result } = await mutateDb((draft) => {
    const existing = draft.studyPlans ?? [];
    const before = existing.length;
    draft.studyPlans = existing.filter((p) => p.id !== id);
    return draft.studyPlans.length < before;
  });

  if (!result) {
    return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
  }

  return NextResponse.json({ studyPlans: db.studyPlans });
}
