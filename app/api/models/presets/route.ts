import { NextResponse, connection } from "next/server";
import { LLM_PRESETS, LLM_PROVIDER_META } from "@/lib/llm-types";

export async function GET() {
  await connection();
  return NextResponse.json({
    presets: LLM_PRESETS,
    providers: LLM_PROVIDER_META,
  });
}
