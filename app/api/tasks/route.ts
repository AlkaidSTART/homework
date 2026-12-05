import { NextResponse, connection } from "next/server";
import { readDb } from "@/lib/store";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({
    todayTasks: db.todayTasks,
  });
}
