import { NextResponse, connection } from "next/server";
import { CreateTodayTaskSchema, formatZodError } from "@/lib/schemas";
import { mutateDb, readDb } from "@/lib/store";
import type { TodayTask } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    todayTasks: db.todayTasks,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = CreateTodayTaskSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const created: TodayTask = {
      id: `t-custom-${Date.now()}`,
      title: parsed.data.title,
      type: parsed.data.type,
      durationMinutes: parsed.data.durationMinutes,
      description: parsed.data.description,
      completed: false,
      knowledgePointId: parsed.data.knowledgePointId,
    };

    const { db } = await mutateDb((draft) => {
      draft.todayTasks.push(created);
    });

    return NextResponse.json(
      {
        task: created,
        todayTasks: db.todayTasks,
        report: computeReportData(db),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "创建今日任务失败" }, { status: 400 });
  }
}
