import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { diagnosisAdvisorSkill, executeStructuredSkill } from "@/lib/skills";
import { readDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json(computeReportData(db));
}

export async function POST(request: Request) {
  try {
    let clientLlmStore: LLMStoreData | undefined;
    const text = await request.text();
    if (text.trim()) {
      const parsed = JSON.parse(text) as { llmStore?: LLMStoreData };
      clientLlmStore = parsed.llmStore;
    }

    const db = await readDb();
    const report = computeReportData(db);
    const execution = await executeStructuredSkill(
      diagnosisAdvisorSkill,
      { db },
      { llmStore: clientLlmStore },
    );

    return NextResponse.json({
      report,
      insights: execution.data,
      modelLabel: execution.modelLabel,
      skill: {
        id: execution.skillId,
        version: execution.skillVersion,
        schemaValidated: execution.schemaValidated,
      },
    });
  } catch {
    return NextResponse.json({ error: "生成周报深度解读失败" }, { status: 400 });
  }
}
