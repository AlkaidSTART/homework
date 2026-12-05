import { NextResponse, connection } from "next/server";
import { EvidenceCreateSchema, formatZodError } from "@/lib/schemas";
import {
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import type { EvidenceRecord } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const knowledgePointId = searchParams.get("knowledgePointId");
  const outcome = searchParams.get("outcome");
  const limitParam = Number(searchParams.get("limit") ?? "0");

  const db = await readDb();
  let items = db.evidence;

  if (knowledgePointId) {
    items = items.filter((e) => e.knowledgePointId === knowledgePointId);
  }
  if (outcome === "pass" || outcome === "fail" || outcome === "study") {
    items = items.filter((e) => e.outcome === outcome);
  }
  const total = items.length;
  if (Number.isFinite(limitParam) && limitParam > 0) {
    items = items.slice(0, Math.min(100, Math.round(limitParam)));
  }

  return NextResponse.json({
    evidence: items,
    total,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = EvidenceCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const { knowledgePointId, summary, detail, outcome, scoreDelta } = parsed.data;

    const { db, result } = await mutateDb((draft) => {
      const kp = draft.knowledgePoints.find((p) => p.id === knowledgePointId);
      if (!kp) {
        return { error: "未找到关联知识点", status: 404 as const };
      }

      const record: EvidenceRecord = {
        id: `ev-${Date.now()}`,
        knowledgePointId: kp.id,
        knowledgePointName: kp.name,
        timeLabel: `今天 ${formatNowTime()}`,
        summary,
        detail,
        outcome,
      };
      draft.evidence.unshift(record);

      if (scoreDelta !== 0) {
        kp.previousScore = kp.score;
        kp.score = Math.min(100, Math.max(0, kp.score + scoreDelta));
        const next = classifyMastery(kp.score);
        kp.status = next.status;
        kp.tone = next.tone;
      }
      kp.confidence = Math.min(98, kp.confidence + (outcome === "pass" ? 4 : 2));

      draft.auditEvents.unshift({
        id: `aud-ev-${Date.now()}`,
        action: "evidence.recorded",
        detail: `记录「${kp.name}」学习证据：${summary}`,
        ruleVersion: "evidence-v1.0",
        createdAt: new Date().toISOString(),
      });

      return { record, status: 201 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(
      {
        record: result.record,
        evidence: db.evidence,
        knowledgePoints: db.knowledgePoints,
        overallMastery: computeOverallMastery(db.knowledgePoints),
        report: computeReportData(db),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "写入学习证据失败" }, { status: 400 });
  }
}
