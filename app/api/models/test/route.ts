import { NextResponse } from "next/server";
import { testConfiguredLLM } from "@/lib/llm-provider";
import type { LLMModelConfig, LLMProviderType } from "@/lib/llm-types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      prompt?: string;
      config?: LLMModelConfig;
      draft?: {
        name?: string;
        provider: LLMProviderType;
        modelId: string;
        apiKey?: string;
        baseURL?: string;
        temperature?: number;
        maxOutputTokens?: number;
      };
    };

    const now = new Date().toISOString();
    const targetConfig: LLMModelConfig | null = body.config
      ? {
          ...body.config,
          modelId: body.config.modelId.trim(),
          apiKey: body.config.apiKey?.trim() ?? "",
          baseURL: body.config.baseURL?.trim() ?? "",
        }
      : body.draft
        ? {
            id: "draft",
            name: body.draft.name?.trim() || "临时测试模型",
            provider: body.draft.provider,
            modelId: body.draft.modelId.trim(),
            apiKey: body.draft.apiKey?.trim() ?? "",
            baseURL: body.draft.baseURL?.trim() ?? "",
            temperature: body.draft.temperature ?? 0.7,
            maxOutputTokens: body.draft.maxOutputTokens ?? 256,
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
