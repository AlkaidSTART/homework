import { NextResponse, connection } from "next/server";
import { readDb } from "@/lib/store";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const db = await readDb();
  const record = db.assessmentHistory.find((item) => item.id === id);

  if (!record) {
    return NextResponse.json({ error: "未找到对应的测评记录" }, { status: 404 });
  }

  return NextResponse.json({ record });
}
