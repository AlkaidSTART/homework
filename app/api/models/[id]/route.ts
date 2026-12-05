import { NextResponse } from "next/server";
import { mutateLLMStore, toPublicLLMStore } from "@/lib/llm-store";
import { LLM_PROVIDER_META, type LLMProviderType } from "@/lib/llm-types";

const VALID_PROVIDERS = new Set<LLMProviderType>([
  "gateway",
  "openai-compatible",
  "openai",
  "anthropic",
  "google",
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as {
      name?: string;
      provider?: LLMProviderType;
      modelId?: string;
      apiKey?: string;
      clearApiKey?: boolean;
      baseURL?: string;
      temperature?: number;
      maxOutputTokens?: number;
      systemPrompt?: string;
      enabled?: boolean;
    };

    const { data, result } = await mutateLLMStore((draft) => {
      const target = draft.models.find((m) => m.id === id);
      if (!target) {
        return { error: "未找到该模型配置", status: 404 as const };
      }

      const nextProvider = body.provider ?? target.provider;
      if (!VALID_PROVIDERS.has(nextProvider)) {
        return { error: "不支持的模型提供方类型", status: 400 as const };
      }

      const nextBaseURL =
        body.baseURL !== undefined ? body.baseURL.trim() : (target.baseURL ?? "");
      if (LLM_PROVIDER_META[nextProvider].requiresBaseURL && !nextBaseURL) {
        return { error: "OpenAI 兼容接口必须填写 Base URL", status: 400 as const };
      }

      if (body.name !== undefined) {
        const trimmed = body.name.trim();
        if (!trimmed) return { error: "配置名称不能为空", status: 400 as const };
        target.name = trimmed;
      }

      if (body.modelId !== undefined) {
        const trimmed = body.modelId.trim();
        if (!trimmed) return { error: "模型 ID 不能为空", status: 400 as const };
        target.modelId = trimmed;
      }

      target.provider = nextProvider;
      target.baseURL = nextBaseURL;

      if (body.clearApiKey) {
        target.apiKey = "";
      } else if (typeof body.apiKey === "string" && body.apiKey.trim().length > 0) {
        target.apiKey = body.apiKey.trim();
      }

      if (typeof body.temperature === "number" && Number.isFinite(body.temperature)) {
        target.temperature = Math.min(2, Math.max(0, body.temperature));
      }

      if (
        typeof body.maxOutputTokens === "number" &&
        Number.isFinite(body.maxOutputTokens)
      ) {
        target.maxOutputTokens = Math.min(
          32768,
          Math.max(64, Math.round(body.maxOutputTokens)),
        );
      }

      if (body.systemPrompt !== undefined) {
        target.systemPrompt = body.systemPrompt.trim();
      }

      if (typeof body.enabled === "boolean") {
        target.enabled = body.enabled;
        if (!body.enabled) {
          if (draft.settings.activeModelId === target.id) {
            const replacement = draft.models.find((m) => m.id !== target.id && m.enabled);
            draft.settings.activeModelId = replacement?.id ?? null;
          }
          if (draft.settings.fallbackModelId === target.id) {
            draft.settings.fallbackModelId = null;
          }
        }
      }

      target.updatedAt = new Date().toISOString();
      return { ok: true as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(toPublicLLMStore(data));
  } catch {
    return NextResponse.json({ error: "更新模型配置失败" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { data, result } = await mutateLLMStore((draft) => {
    const idx = draft.models.findIndex((m) => m.id === id);
    if (idx === -1) {
      return { error: "未找到该模型配置", status: 404 as const };
    }
    draft.models.splice(idx, 1);

    if (draft.settings.activeModelId === id) {
      const replacement = draft.models.find((m) => m.enabled);
      draft.settings.activeModelId = replacement?.id ?? null;
    }
    if (draft.settings.fallbackModelId === id) {
      draft.settings.fallbackModelId = null;
    }
    return { ok: true as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json(toPublicLLMStore(data));
}
