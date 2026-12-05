import { NextResponse, connection } from "next/server";
import { readDb } from "@/lib/store";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const type = searchParams.get("type") ?? "all";

  const db = await readDb();
  const includeAll = type === "all";

  const matchText = (value?: string) => !q || (value ?? "").toLowerCase().includes(q);

  const materials =
    includeAll || type === "materials"
      ? db.materials.filter(
          (m) =>
            matchText(m.name) ||
            matchText(m.quote) ||
            m.concepts.some((c) => matchText(c)),
        )
      : [];

  const knowledgePoints =
    includeAll || type === "knowledgePoints"
      ? db.knowledgePoints.filter(
          (kp) =>
            matchText(kp.name) ||
            matchText(kp.status) ||
            matchText(kp.note),
        )
      : [];

  const studyPlans =
    includeAll || type === "studyPlans"
      ? (db.studyPlans ?? []).filter(
          (plan) =>
            matchText(plan.title) ||
            matchText(plan.goal) ||
            plan.stages.some(
              (s) => matchText(s.title) || s.topics.some((t) => matchText(t)),
            ),
        )
      : [];

  const todayTasks =
    includeAll || type === "tasks"
      ? db.todayTasks.filter(
          (t) => matchText(t.title) || matchText(t.description) || matchText(t.type),
        )
      : [];

  const evidence =
    includeAll || type === "evidence"
      ? db.evidence.filter(
          (e) =>
            matchText(e.summary) ||
            matchText(e.detail) ||
            matchText(e.knowledgePointName),
        )
      : [];

  return NextResponse.json({
    query: searchParams.get("q") ?? "",
    materials,
    knowledgePoints,
    studyPlans,
    todayTasks,
    evidence,
    totalMatches:
      materials.length +
      knowledgePoints.length +
      studyPlans.length +
      todayTasks.length +
      evidence.length,
  });
}
