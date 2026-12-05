import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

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
