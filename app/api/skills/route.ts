import { NextResponse, connection } from "next/server";
import { listRegisteredSkills } from "@/lib/skills";

export async function GET() {
  await connection();
  return NextResponse.json({
    skills: listRegisteredSkills(),
  });
}
