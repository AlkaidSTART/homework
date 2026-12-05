import { NextResponse, connection } from "next/server";
import { mutateDb, readDb } from "@/lib/store";
import type { PlanTask } from "@/lib/types";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    todayTasks: db.todayTasks,
    planTasks: db.planTasks,
    planAdjustment: db.planAdjustment,
    goal: db.goal,
  });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      day: number;
      title: string;
      tag?: PlanTask["tag"];
      durationMinutes?: number;
    };

    const title = body.title?.trim();
    if (!title) {
      return NextResponse.json({ error: "任务标题不能为空" }, { status: 400 });
    }
    const day = Math.min(7, Math.max(1, Number(body.day) || 5));
    const durationMinutes = Math.min(120, Math.max(10, Number(body.durationMinutes) || 20));
    const tag: PlanTask["tag"] = body.tag ?? "练习";

    const { db, result } = await mutateDb((draft) => {
      const newTask: PlanTask = {
        id: `p-${Date.now()}`,
        day,
        title,
        tag,
        durationMinutes,
        completed: false,
        locked: false,
      };
      draft.planTasks.push(newTask);
      draft.auditEvents.unshift({
        id: `aud-${Date.now()}`,
        action: "plan.task_created",
        detail: `手动新增周${day}任务「${title}」（${durationMinutes} 分钟）`,
        ruleVersion: "planner-rule-v1.4",
        createdAt: new Date().toISOString(),
      });
      return newTask;
    });

    return NextResponse.json(
      { task: result, planTasks: db.planTasks, goal: db.goal },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "无法创建任务" }, { status: 400 });
  }
}
