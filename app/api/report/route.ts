import { NextResponse, connection } from "next/server";
import { readDb } from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json(computeReportData(db));
}
