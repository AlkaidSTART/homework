import { NextResponse } from "next/server";
import { testConfiguredLLM } from "@/lib/llm-provider";
import { mutateLLMStore, readLLMStore, toPublicLLMStore } from "@/lib/llm-store";
import type { LLMModelConfig, LLMProviderType } from "@/lib/llm-types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      id?: string;
      prompt?: string;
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

    const store = await readLLMStore();
    const existing = body.id ? store.models.find((m) => m.id === body.id) : undefined;

    if (body.id && !existing && !body.draft) {
      return NextResponse.json({ error: "未找到待测试的模型配置" }, { status: 404 });
    }

    const now = new Date().toISOString();
    const targetConfig: LLMModelConfig | null = body.draft
      ? {
          id: existing?.id ?? "draft",
          name: body.draft.name?.trim() || existing?.name || "临时测试模型",
          provider: body.draft.provider,
          modelId: body.draft.modelId.trim(),
          apiKey:
            body.draft.apiKey && body.draft.apiKey.trim().length > 0
              ? body.draft.apiKey.trim()
              : (existing?.apiKey ?? ""),
          baseURL: body.draft.baseURL?.trim() ?? existing?.baseURL ?? "",
          temperature: body.draft.temperature ?? existing?.temperature ?? 0.7,
          maxOutputTokens: body.draft.maxOutputTokens ?? existing?.maxOutputTokens ?? 256,
          enabled: true,
          createdAt: existing?.createdAt ?? now,
          updatedAt: now,
        }
      : existing ?? null;

    if (!targetConfig) {
      return NextResponse.json({ error: "缺少模型测试参数" }, { status: 400 });
    }

    const testResult = await testConfiguredLLM(
      targetConfig,
      body.prompt?.trim() || undefined,
    );

    if (existing) {
      const { data } = await mutateLLMStore((draft) => {
        const item = draft.models.find((m) => m.id === existing.id);
        if (!item) return;
        item.lastTestStatus = testResult.ok ? "ok" : "error";
        item.lastTestLatencyMs = testResult.latencyMs;
        item.lastTestMessage = testResult.ok
          ? (testResult.reply ?? "连接成功")
          : (testResult.error ?? "测试失败");
        item.lastTestedAt = new Date().toISOString();
      });

      return NextResponse.json({
        ...testResult,
        store: toPublicLLMStore(data),
      });
    }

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
