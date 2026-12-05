import { NextResponse, connection } from "next/server";
import { formatZodError, KnowledgePointCreateSchema } from "@/lib/schemas";
import {
  classifyMastery,
  computeOverallMastery,
  mutateDb,
  readDb,
} from "@/lib/store";
import type { KnowledgePoint, MasteryTone } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

const VALID_TONES = new Set<MasteryTone>(["strong", "weak", "growing", "new"]);

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const tone = searchParams.get("tone");

  const db = await readDb();
  const knowledgePoints =
    tone && VALID_TONES.has(tone as MasteryTone)
      ? db.knowledgePoints.filter((kp) => kp.tone === tone)
      : db.knowledgePoints;

  return NextResponse.json({
    overallMastery: computeOverallMastery(db.knowledgePoints),
    knowledgePoints,
    total: db.knowledgePoints.length,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = KnowledgePointCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const { name, score, confidence, note } = parsed.data;
    const classified = classifyMastery(score);

    const { db, result } = await mutateDb((draft) => {
      const duplicated = draft.knowledgePoints.find(
        (kp) => kp.name.toLowerCase() === name.toLowerCase(),
      );
      if (duplicated) {
        return { error: "已存在同名知识点", status: 409 as const };
      }

      const created: KnowledgePoint = {
        id: `kp-${Date.now()}`,
        name,
        score,
        previousScore: score,
        confidence,
        status: classified.status,
        tone: classified.tone,
        note,
      };
      draft.knowledgePoints.push(created);
      draft.auditEvents.unshift({
        id: `aud-kp-${Date.now()}`,
        action: "knowledge_point.created",
        detail: `新增追踪知识点「${created.name}」（初始状态：${created.status}）`,
        ruleVersion: "mastery-model-v1.2",
        createdAt: new Date().toISOString(),
      });
      return { created, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        knowledgePoint: result.created,
        knowledgePoints: db.knowledgePoints,
        overallMastery: computeOverallMastery(db.knowledgePoints),
        report: computeReportData(db),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "新增知识点失败" }, { status: 400 });
  }
}
