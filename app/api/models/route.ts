import { NextResponse, connection } from "next/server";
import {
  hasConfiguredLLMApi,
  isModelApiConfigured,
  mutateLLMStore,
  readLLMStore,
  toPublicLLMStore,
} from "@/lib/llm-store";
import { LLM_PROVIDER_META, type LLMModelConfig } from "@/lib/llm-types";
import {
  formatZodError,
  LLMModelCreateSchema,
  LLMRoutingPatchSchema,
} from "@/lib/schemas";

export async function GET() {
  await connection();
  const data = await readLLMStore();
  return NextResponse.json(toPublicLLMStore(data));
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = LLMModelCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const baseURL = body.baseURL.trim();

    if (LLM_PROVIDER_META[body.provider].requiresBaseURL && !baseURL) {
      return NextResponse.json(
        { error: "OpenAI 兼容接口必须填写 Base URL" },
        { status: 400 },
      );
    }

    const now = new Date().toISOString();
    const created: LLMModelConfig = {
      id: `llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: body.name,
      provider: body.provider,
      modelId: body.modelId,
      apiKey: body.apiKey.trim(),
      baseURL,
      temperature: body.temperature,
      maxOutputTokens: body.maxOutputTokens,
      systemPrompt: body.systemPrompt.trim(),
      enabled: body.enabled,
      lastTestStatus: "idle",
      createdAt: now,
      updatedAt: now,
    };

    const { data } = await mutateLLMStore((draft) => {
      draft.models.unshift(created);
      if (
        isModelApiConfigured(created) &&
        (body.setAsActive || !draft.settings.activeModelId)
      ) {
        draft.settings.activeModelId = created.id;
      }
    });

    return NextResponse.json(
      {
        createdId: created.id,
        ...toPublicLLMStore(data),
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "创建模型配置失败" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const raw = await request.json();
    const parsed = LLMRoutingPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    const { data, result } = await mutateLLMStore((draft) => {
      if (body.mode !== undefined) {
        if (body.mode === "llm" && !hasConfiguredLLMApi(draft)) {
          return {
            error: "请先配置并启用至少一个可用的大模型 API，再切换至大模型模式",
            status: 400 as const,
          };
        }
        draft.settings.mode = body.mode;
      }

      if (body.activeModelId !== undefined) {
        if (body.activeModelId === null || body.activeModelId === "") {
          draft.settings.activeModelId = null;
        } else {
          const target = draft.models.find((m) => m.id === body.activeModelId);
          if (!target) {
            return { error: "未找到指定的主模型配置", status: 404 as const };
          }
          target.enabled = true;
          draft.settings.activeModelId = target.id;
          if (draft.settings.fallbackModelId === target.id) {
            draft.settings.fallbackModelId = null;
          }
        }
      }

      if (body.fallbackModelId !== undefined) {
        if (body.fallbackModelId === null || body.fallbackModelId === "") {
          draft.settings.fallbackModelId = null;
        } else {
          const target = draft.models.find((m) => m.id === body.fallbackModelId);
          if (!target) {
            return { error: "未找到指定的备用模型配置", status: 404 as const };
          }
          draft.settings.fallbackModelId = target.id;
        }
      }

      return { ok: true as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json(toPublicLLMStore(data));
  } catch {
    return NextResponse.json({ error: "更新路由策略失败" }, { status: 400 });
  }
}
