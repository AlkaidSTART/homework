import { NextResponse, connection } from "next/server";
import {
  isModelApiConfigured,
  mutateLLMStore,
  readLLMStore,
  toPublicModelConfig,
  toPublicLLMStore,
} from "@/lib/llm-store";
import { LLM_PROVIDER_META } from "@/lib/llm-types";
import { formatZodError, LLMModelUpdateSchema } from "@/lib/schemas";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const store = await readLLMStore();
  const model = store.models.find((m) => m.id === id);
  if (!model) {
    return NextResponse.json({ error: "未找到该模型配置" }, { status: 404 });
  }
  return NextResponse.json({
    model: toPublicModelConfig(model),
    isActive: store.settings.activeModelId === model.id,
    isFallback: store.settings.fallbackModelId === model.id,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = LLMModelUpdateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    const { data, result } = await mutateLLMStore((draft) => {
      const target = draft.models.find((m) => m.id === id);
      if (!target) {
        return { error: "未找到该模型配置", status: 404 as const };
      }

      const nextProvider = body.provider ?? target.provider;
      const nextBaseURL =
        body.baseURL !== undefined ? body.baseURL.trim() : (target.baseURL ?? "");
      if (LLM_PROVIDER_META[nextProvider].requiresBaseURL && !nextBaseURL) {
        return { error: "OpenAI 兼容接口必须填写 Base URL", status: 400 as const };
      }

      if (body.name !== undefined) target.name = body.name;
      if (body.modelId !== undefined) target.modelId = body.modelId;

      target.provider = nextProvider;
      target.baseURL = nextBaseURL;

      if (body.clearApiKey) {
        target.apiKey = "";
      } else if (typeof body.apiKey === "string" && body.apiKey.trim().length > 0) {
        target.apiKey = body.apiKey.trim();
      }

      if (body.temperature !== undefined) {
        target.temperature = body.temperature;
      }

      if (body.maxOutputTokens !== undefined) {
        target.maxOutputTokens = body.maxOutputTokens;
      }

      if (body.systemPrompt !== undefined) {
        target.systemPrompt = body.systemPrompt.trim();
      }

      if (typeof body.enabled === "boolean") {
        target.enabled = body.enabled;
        if (!body.enabled) {
          if (draft.settings.activeModelId === target.id) {
            const replacement = draft.models.find(
              (m) => m.id !== target.id && isModelApiConfigured(m),
            );
            draft.settings.activeModelId = replacement?.id ?? null;
          }
          if (draft.settings.fallbackModelId === target.id) {
            draft.settings.fallbackModelId = null;
          }
        }
      }

      if (
        draft.settings.activeModelId === target.id &&
        !isModelApiConfigured(target)
      ) {
        const replacement = draft.models.find(
          (m) => m.id !== target.id && isModelApiConfigured(m),
        );
        draft.settings.activeModelId = replacement?.id ?? null;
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
      const replacement = draft.models.find((m) => isModelApiConfigured(m));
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
