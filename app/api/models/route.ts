import { NextResponse, connection } from "next/server";
import { mutateLLMStore, readLLMStore, toPublicLLMStore } from "@/lib/llm-store";
import {
  LLM_PROVIDER_META,
  type LLMModelConfig,
  type LLMProviderType,
  type LLMRoutingMode,
} from "@/lib/llm-types";

const VALID_PROVIDERS = new Set<LLMProviderType>([
  "gateway",
  "openai-compatible",
  "openai",
  "anthropic",
  "google",
]);

const VALID_MODES = new Set<LLMRoutingMode>([
  "llm-first",
  "agent-with-fallback",
  "agent-only",
]);

export async function GET() {
  await connection();
  const data = await readLLMStore();
  return NextResponse.json(toPublicLLMStore(data));
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      name?: string;
      provider?: LLMProviderType;
      modelId?: string;
      apiKey?: string;
      baseURL?: string;
      temperature?: number;
      maxOutputTokens?: number;
      systemPrompt?: string;
      enabled?: boolean;
      setAsActive?: boolean;
    };

    const name = body.name?.trim();
    const provider = body.provider;
    const modelId = body.modelId?.trim();
    const baseURL = body.baseURL?.trim() ?? "";

    if (!name) {
      return NextResponse.json({ error: "请填写模型配置名称" }, { status: 400 });
    }
    if (!provider || !VALID_PROVIDERS.has(provider)) {
      return NextResponse.json({ error: "不支持的模型提供方类型" }, { status: 400 });
    }
    if (!modelId) {
      return NextResponse.json({ error: "请填写模型 ID" }, { status: 400 });
    }
    if (LLM_PROVIDER_META[provider].requiresBaseURL && !baseURL) {
      return NextResponse.json(
        { error: "OpenAI 兼容接口必须填写 Base URL" },
        { status: 400 },
      );
    }

    const temperature =
      typeof body.temperature === "number" && Number.isFinite(body.temperature)
        ? Math.min(2, Math.max(0, body.temperature))
        : 0.7;

    const maxOutputTokens =
      typeof body.maxOutputTokens === "number" && Number.isFinite(body.maxOutputTokens)
        ? Math.min(32768, Math.max(64, Math.round(body.maxOutputTokens)))
        : 2048;

    const now = new Date().toISOString();
    const created: LLMModelConfig = {
      id: `llm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      provider,
      modelId,
      apiKey: body.apiKey?.trim() ?? "",
      baseURL,
      temperature,
      maxOutputTokens,
      systemPrompt: body.systemPrompt?.trim() ?? "",
      enabled: body.enabled ?? true,
      lastTestStatus: "idle",
      createdAt: now,
      updatedAt: now,
    };

    const { data } = await mutateLLMStore((draft) => {
      draft.models.unshift(created);
      if (created.enabled && (body.setAsActive || !draft.settings.activeModelId)) {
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
    const body = (await request.json()) as {
      mode?: LLMRoutingMode;
      activeModelId?: string | null;
      fallbackModelId?: string | null;
    };

    const { data, result } = await mutateLLMStore((draft) => {
      if (body.mode !== undefined) {
        if (!VALID_MODES.has(body.mode)) {
          return { error: "无效的调度策略", status: 400 as const };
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
