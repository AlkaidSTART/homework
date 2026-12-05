import { connection } from "next/server";
import { computeOverallMastery, readDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const format = (searchParams.get("format") ?? "json").toLowerCase();

  const db = await readDb();

  if (format === "markdown" || format === "md") {
    const overallMastery = computeOverallMastery(db.knowledgePoints);
    const report = computeReportData(db);
    const lines = [
      `# 智学伴学习报告 · ${db.profile.name}`,
      "",
      `- 导出时间：${new Date().toISOString()}`,
      `- 学习标签：${db.profile.levelLabel}`,
      `- 综合掌握度：${overallMastery} / 100（本周 ${report.masteryDelta >= 0 ? "+" : ""}${report.masteryDelta}）`,
      `- 连续学习：${db.profile.streakDays} 天 · 今日专注：${db.profile.todayFocusMinutes} 分钟`,
      "",
      "## 知识点掌握度",
      "",
      ...db.knowledgePoints.map(
        (kp) =>
          `- **${kp.name}**（${kp.status}）：${kp.score} 分，置信度 ${kp.confidence}% — ${kp.note}`,
      ),
      "",
      "## 今日学习路径",
      "",
      ...db.todayTasks.map(
        (t) =>
          `- [${t.completed ? "x" : " "}] ${t.title}（${t.type} · ${t.durationMinutes} 分钟）`,
      ),
      "",
      "## 近期证据链",
      "",
      ...db.evidence.slice(0, 10).map(
        (e) => `- [${e.timeLabel}] **${e.knowledgePointName}** · ${e.summary}：${e.detail}`,
      ),
    ];

    return new Response(lines.join("\n"), {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": 'attachment; filename="zhixueban-learning-report.md"',
      },
    });
  }

  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      product: "智学伴 · 个性化学习智能体",
      ...db,
    },
    null,
    2,
  );

  return new Response(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="zhixueban-learning-data.json"',
    },
  });
}
