import { NextResponse, connection } from "next/server";
import { formatZodError, UpdateMaterialSchema } from "@/lib/schemas";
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

    const { db, result } = await mutateDb((draft) => {
      const target = draft.materials.find((m) => m.id === id);
      if (!target) return { error: "未找到该资料", status: 404 as const };
      if (parsed.data.name !== undefined) target.name = parsed.data.name;
      if (parsed.data.concepts !== undefined) target.concepts = parsed.data.concepts;
      if (parsed.data.quote !== undefined) target.quote = parsed.data.quote;
      if (parsed.data.quotePage !== undefined) target.quotePage = parsed.data.quotePage;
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
