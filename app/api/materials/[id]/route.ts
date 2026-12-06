import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { formatZodError, UpdateMaterialSchema } from "@/lib/schemas";
import { executeStructuredSkill, materialAnalyzerSkill } from "@/lib/skills";
import { mutateDb, readDb } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const db = await readDb();
  const material = db.materials.find((m) => m.id === id);
  if (!material) {
    return NextResponse.json({ error: "未找到该资料" }, { status: 404 });
  }
  return NextResponse.json({ material });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = UpdateMaterialSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    if (body.action === "reanalyze") {
      const currentDb = await readDb();
      const target = currentDb.materials.find((m) => m.id === id);
      if (!target) {
        return NextResponse.json({ error: "未找到该资料" }, { status: 404 });
      }

      const content =
        body.content?.trim() ||
        [
          `资料名称：${target.name}`,
          `已有知识点：${target.concepts.join("、")}`,
          `当前摘录（${target.quotePage}）：${target.quote}`,
        ].join("\n");

      const execution = await executeStructuredSkill(
        materialAnalyzerSkill,
        {
          name: target.name,
          format: target.format,
          sizeBytes: 120000,
          sizeLabel: target.size,
          content,
        },
        { llmStore: body.llmStore as LLMStoreData | undefined },
      );

      const { db, result } = await mutateDb((draft) => {
        const item = draft.materials.find((m) => m.id === id);
        if (!item) return { error: "未找到该资料", status: 404 as const };
        item.coverage = execution.data.coverage;
        item.concepts = execution.data.concepts;
        item.quote = execution.data.quote;
        item.quotePage = execution.data.quotePage;
        item.summary = execution.data.summary;
        item.difficulty = execution.data.difficulty;
        item.status = "ready";
        draft.auditEvents.unshift({
          id: `aud-mat-reanalyze-${Date.now()}`,
          action: "material.reanalyzed",
          detail: `通过 ${execution.skillId} 重新索引资料「${item.name}」（${execution.modelLabel}）`,
          ruleVersion: `skill-${execution.skillVersion}`,
          createdAt: new Date().toISOString(),
        });
        return { material: item, status: 200 as const };
      });

      if ("error" in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }

      return NextResponse.json({
        material: result.material,
        materials: db.materials,
        modelLabel: execution.modelLabel,
      });
    }

    const { db, result } = await mutateDb((draft) => {
      const target = draft.materials.find((m) => m.id === id);
      if (!target) return { error: "未找到该资料", status: 404 as const };
      if (body.name !== undefined) target.name = body.name;
      if (body.concepts !== undefined) target.concepts = body.concepts;
      if (body.quote !== undefined) target.quote = body.quote;
      if (body.quotePage !== undefined) target.quotePage = body.quotePage;
      return { material: target, status: 200 as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      material: result.material,
      materials: db.materials,
    });
  } catch {
    return NextResponse.json({ error: "更新资料失败" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { db, result } = await mutateDb((draft) => {
    const idx = draft.materials.findIndex((m) => m.id === id);
    if (idx === -1) return { error: "未找到该资料", status: 404 as const };
    const [removed] = draft.materials.splice(idx, 1);
    draft.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      action: "material.deleted",
      detail: `删除资料「${removed.name}」并移除对应引用索引`,
      ruleVersion: "rag-index-v1.0",
      createdAt: new Date().toISOString(),
    });
    return { removed, status: 200 as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({ materials: db.materials });
}
