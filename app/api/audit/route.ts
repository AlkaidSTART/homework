import { NextResponse, connection } from "next/server";
import { readDb } from "@/lib/store";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const actionPrefix = searchParams.get("action")?.trim().toLowerCase();
  const limitParam = Number(searchParams.get("limit") ?? "0");

  const db = await readDb();
  let items = db.auditEvents;

  if (actionPrefix) {
    items = items.filter((event) =>
      event.action.toLowerCase().includes(actionPrefix),
    );
  }

  const total = items.length;
  if (Number.isFinite(limitParam) && limitParam > 0) {
    items = items.slice(0, Math.min(100, Math.round(limitParam)));
  }

  return NextResponse.json({
    auditEvents: items,
    total,
  });
}
