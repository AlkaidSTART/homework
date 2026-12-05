import { connection } from "next/server";
import { readDb } from "@/lib/store";

export async function GET() {
  await connection();
  const db = await readDb();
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
