import { NextResponse, connection } from "next/server";
import { computeOverallMastery, readDb } from "@/lib/store";

export async function GET() {
  await connection();
  const db = await readDb();

  const totalPlan = db.planTasks.length;
  const donePlan = db.planTasks.filter((t) => t.completed).length;
  const completionRate = totalPlan > 0 ? Math.round((donePlan / totalPlan) * 100) : 0;

  const overallMastery = computeOverallMastery(db.knowledgePoints);
  const previousEvaluated = db.knowledgePoints.filter((p) => p.previousScore > 0);
  const previousOverall = previousEvaluated.length
    ? Math.round(
        previousEvaluated.reduce((sum, p) => sum + p.previousScore, 0) / previousEvaluated.length,
      )
    : 56;
  const masteryDelta = overallMastery - previousOverall;

  const totalMinutes = 232 + db.profile.todayFocusMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const trendPoints = [
    { label: "11/30", value: Math.max(48, previousOverall - 1), note: "初始诊断" },
    { label: "12/1", value: previousOverall, note: "IoC 概念" },
    { label: "12/2", value: previousOverall - 1, note: "注入混淆" },
    { label: "12/3", value: previousOverall + 2, note: "讲义复盘" },
    { label: "12/4", value: previousOverall + 1, note: "错题暴露" },
    { label: "12/5", value: Math.round((previousOverall + overallMastery) / 2), note: "代码对比" },
    { label: "今天", value: overallMastery, note: `当前掌握度 ${overallMastery}`, active: true },
    { label: "目标", value: Math.min(92, overallMastery + 5), note: "本周目标" },
    { label: "预期", value: Math.min(96, overallMastery + 9), note: "下周预期" },
  ];

  return NextResponse.json({
    hours,
    minutes,
    completionRate,
    completedTasks: donePlan,
    totalTasks: totalPlan,
    overallMastery,
    masteryDelta,
    streakDays: db.profile.streakDays,
    trendPoints,
    knowledgeComparison: db.knowledgePoints.filter((p) => p.score > 0),
    auditCount: db.auditEvents.length,
  });
}
