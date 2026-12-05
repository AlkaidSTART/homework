import { NextResponse, connection } from "next/server";
import { FocusSessionPostSchema, formatZodError } from "@/lib/schemas";
import { formatNowTime, mutateDb, readDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  const focusEvents = db.auditEvents.filter((e) => e.action === "focus.completed").slice(0, 20);
  return NextResponse.json({
    todayFocusMinutes: db.profile.todayFocusMinutes,
    streakDays: db.profile.streakDays,
    weeklyRhythm: db.weeklyRhythm,
    recentFocusEvents: focusEvents,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = FocusSessionPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const { minutes, taskId, completedTask, note } = parsed.data;

    const { db, result } = await mutateDb((draft) => {
      draft.profile.todayFocusMinutes += minutes;

      // Boost today's (index 4 in seed / Friday-Saturday active bar) rhythm proportionally
      const rhythmBoost = Math.max(4, Math.min(25, Math.round(minutes / 2)));
      draft.weeklyRhythm[4] = Math.min(100, (draft.weeklyRhythm[4] ?? 0) + rhythmBoost);

      const matchedTask = taskId
        ? draft.todayTasks.find((t) => t.id === taskId)
        : undefined;

      if (taskId && !matchedTask) {
        return { error: "未找到对应的今日任务", status: 404 as const };
      }

      if (matchedTask && completedTask && !matchedTask.completed) {
        matchedTask.completed = true;
      }

      const taskTitle = matchedTask?.title ?? "自由专注学习";
      const matchedKpId = matchedTask?.knowledgePointId;
      const kp = matchedKpId
        ? draft.knowledgePoints.find((p) => p.id === matchedKpId)
        : undefined;

      if (kp) {
        kp.confidence = Math.min(98, kp.confidence + 2);
      }

      const detailNote = note?.trim()
        ? `${taskTitle} · ${minutes} 分钟（${note.trim()}）`
        : `${taskTitle} · 完成 ${minutes} 分钟番茄钟专注`;

      draft.evidence.unshift({
        id: `ev-focus-${Date.now()}`,
        knowledgePointId: kp?.id ?? draft.knowledgePoints[0]?.id ?? "kp-di",
        knowledgePointName: kp?.name ?? "学习专注",
        timeLabel: `今天 ${formatNowTime()}`,
        summary: `完成 ${minutes} 分钟专注`,
        detail: detailNote,
        outcome: "study",
      });

      draft.auditEvents.unshift({
        id: `aud-focus-${Date.now()}`,
        action: "focus.completed",
        detail: detailNote,
        ruleVersion: "focus-timer-v1.0",
        createdAt: new Date().toISOString(),
      });

      return { status: 201 as const, task: matchedTask };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        minutesAdded: minutes,
        profile: db.profile,
        weeklyRhythm: db.weeklyRhythm,
        todayTasks: db.todayTasks,
        evidence: db.evidence,
        auditEvents: db.auditEvents,
        report: computeReportData(db),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "记录专注时长失败" }, { status: 400 });
  }
}
