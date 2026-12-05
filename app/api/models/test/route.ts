import { NextResponse } from "next/server";
import { testConfiguredLLM } from "@/lib/llm-provider";
import type { LLMModelConfig } from "@/lib/llm-types";
import { formatZodError, LLMModelTestSchema } from "@/lib/schemas";

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = LLMModelTestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const now = new Date().toISOString();
    const targetConfig: LLMModelConfig | null = body.config
      ? {
          id: body.config.id ?? "test",
          name: body.config.name?.trim() || "测试模型",
          provider: body.config.provider,
          modelId: body.config.modelId.trim(),
          apiKey: body.config.apiKey.trim(),
          baseURL: body.config.baseURL.trim(),
          temperature: body.config.temperature,
          maxOutputTokens: body.config.maxOutputTokens,
          systemPrompt: body.config.systemPrompt,
          enabled: body.config.enabled,
          createdAt: body.config.createdAt ?? now,
          updatedAt: body.config.updatedAt ?? now,
        }
      : body.draft
        ? {
            id: "draft",
            name: body.draft.name?.trim() || "临时测试模型",
            provider: body.draft.provider,
            modelId: body.draft.modelId.trim(),
            apiKey: body.draft.apiKey.trim(),
            baseURL: body.draft.baseURL.trim(),
            temperature: body.draft.temperature,
            maxOutputTokens: body.draft.maxOutputTokens,
            enabled: true,
            createdAt: now,
            updatedAt: now,
          }
        : null;

    if (!targetConfig || !targetConfig.modelId) {
      return NextResponse.json({ error: "缺少模型测试参数" }, { status: 400 });
    }

    const testResult = await testConfiguredLLM(
      targetConfig,
      body.prompt?.trim() || undefined,
    );

    return NextResponse.json(testResult);
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        latencyMs: 0,
        error: err instanceof Error ? err.message : "测试请求异常",
      },
      { status: 400 },
    );
  }
}
