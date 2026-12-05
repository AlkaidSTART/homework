import { NextResponse, connection } from "next/server";
import { generateContextualReply } from "@/lib/agent-engine";
import { extractHumanTokenFromRequest, verifyHumanToken } from "@/lib/human-auth";
import {
  buildConversationMessages,
  buildStudySystemPrompt,
  streamConfiguredLLM,
} from "@/lib/llm-provider";
import { readLLMStore, resolveCandidateModels } from "@/lib/llm-store";
import type { LLMStoreData } from "@/lib/llm-types";
import {
  ChatFeedbackPatchSchema,
  ChatPostSchema,
  formatZodError,
} from "@/lib/schemas";
import { formatNowTime, mutateDb, readDb } from "@/lib/store";
import type { AgentMessage, ViewId, WorkspaceDatabase } from "@/lib/types";

async function persistMessages(
  userMsg: AgentMessage,
  assistantMsg: AgentMessage,
): Promise<AgentMessage[]> {
  const { db } = await mutateDb((draft) => {
    draft.messages.push(userMsg, assistantMsg);
    if (draft.messages.length > 40) {
      draft.messages = draft.messages.slice(-40);
    }
  });
  return db.messages;
}

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({ messages: db.messages });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = ChatPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    const humanToken = extractHumanTokenFromRequest(request, body.humanToken);
    if (!verifyHumanToken(humanToken)) {
      return NextResponse.json(
        {
          error: "请先完成简单加法验证，确认当前为人类操作后再调用智能体",
          code: "HUMAN_AUTH_REQUIRED",
        },
        { status: 403 },
      );
    }

    const text = body.message;
    const activeView: ViewId = body.view;
    const serverDb = await readDb();
    const currentDb: WorkspaceDatabase =
      (body.workspace as WorkspaceDatabase | undefined) ?? serverDb;
    const llmStore: LLMStoreData =
      (body.llmStore as LLMStoreData | undefined) ?? (await readLLMStore());
    const time = formatNowTime();

    const userMsg: AgentMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      body: text,
      createdAt: time,
    };

    const candidates = resolveCandidateModels(llmStore);
    const shouldTryLLM =
      candidates.length > 0 &&
      (llmStore.settings.mode === "llm-first" ||
        (body.preferLLM && llmStore.settings.mode !== "agent-only"));

    if (body.stream && shouldTryLLM) {
      const encoder = new TextEncoder();
      const assistantId = `msg-a-${Date.now() + 1}`;
      const messages = buildConversationMessages(currentDb, text);

      const stream = new ReadableStream({
        async start(controller) {
          const sendEvent = (event: string, payload: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
            );
          };

          let streamedText = "";
          let usedModelLabel: string | undefined;
          let succeeded = false;

          for (const candidate of candidates) {
            try {
              const system = buildStudySystemPrompt(
                currentDb,
                activeView,
                candidate.systemPrompt,
              );
              const modelLabel = `${candidate.name} · ${candidate.modelId}`;
              const result = streamConfiguredLLM(candidate, { system, messages });

              let metaSent = false;
              for await (const delta of result.textStream) {
                if (!metaSent) {
                  usedModelLabel = modelLabel;
                  sendEvent("meta", {
                    userMessage: userMsg,
                    assistantId,
                    modelLabel,
                    createdAt: time,
                  });
                  metaSent = true;
                }
                streamedText += delta;
                sendEvent("chunk", { delta });
              }

              if (streamedText.trim().length > 0) {
                succeeded = true;
                break;
              }
            } catch {
              if (streamedText.length > 0) {
                succeeded = true;
                break;
              }
            }
          }

          if (succeeded) {
            const assistantMsg: AgentMessage = {
              id: assistantId,
              role: "assistant",
              body: streamedText,
              modelLabel: usedModelLabel,
              feedback: null,
              createdAt: time,
            };

            await persistMessages(userMsg, assistantMsg);
            sendEvent("done", { assistantMessage: assistantMsg });
            controller.close();
            return;
          }

          const fallbackGenerated = generateContextualReply(text, currentDb, activeView);
          const fallbackMsg: AgentMessage = {
            id: assistantId,
            role: "assistant",
            body: `${fallbackGenerated.body}\n\n（提示：已配置的大模型当前调用失败，已自动回退至内置伴学智能体，可在「大模型配置」中检查连通性。）`,
            citation: fallbackGenerated.citation,
            citationMaterialId: fallbackGenerated.citationMaterialId,
            modelLabel: "内置智能体（兜底）",
            feedback: null,
            createdAt: time,
          };

          sendEvent("meta", {
            userMessage: userMsg,
            assistantId: fallbackMsg.id,
            citation: fallbackMsg.citation,
            citationMaterialId: fallbackMsg.citationMaterialId,
            modelLabel: fallbackMsg.modelLabel,
            createdAt: fallbackMsg.createdAt,
          });

          const chunkSize = 4;
          for (let i = 0; i < fallbackMsg.body.length; i += chunkSize) {
            sendEvent("chunk", { delta: fallbackMsg.body.slice(i, i + chunkSize) });
            await new Promise((resolve) => setTimeout(resolve, 16));
          }

          await persistMessages(userMsg, fallbackMsg);
          sendEvent("done", { assistantMessage: fallbackMsg });
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    let generated: {
      body: string;
      citation?: string;
      citationMaterialId?: string;
      modelLabel?: string;
    };

    try {
      generated = generateContextualReply(text, currentDb, activeView);
    } catch {
      if (llmStore.settings.mode === "agent-with-fallback" && candidates.length > 0) {
        const candidate = candidates[0];
        const system = buildStudySystemPrompt(
          currentDb,
          activeView,
          candidate.systemPrompt,
        );
        const result = streamConfiguredLLM(candidate, {
          system,
          messages: buildConversationMessages(currentDb, text),
        });
        const fallbackBody = await result.text;
        generated = {
          body: fallbackBody,
          modelLabel: `${candidate.name} · ${candidate.modelId}`,
        };
      } else {
        throw new Error("智能体响应失败");
      }
    }

    const assistantMsg: AgentMessage = {
      id: `msg-a-${Date.now() + 1}`,
      role: "assistant",
      body: generated.body,
      citation: generated.citation,
      citationMaterialId: generated.citationMaterialId,
      modelLabel: generated.modelLabel,
      feedback: null,
      createdAt: time,
    };

    if (body.stream) {
      const encoder = new TextEncoder();
      const fullText = assistantMsg.body;

      const stream = new ReadableStream({
        async start(controller) {
          const sendEvent = (event: string, payload: unknown) => {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`),
            );
          };

          sendEvent("meta", {
            userMessage: userMsg,
            assistantId: assistantMsg.id,
            citation: assistantMsg.citation,
            citationMaterialId: assistantMsg.citationMaterialId,
            modelLabel: assistantMsg.modelLabel,
            createdAt: assistantMsg.createdAt,
          });

          const chunkSize = 4;
          for (let i = 0; i < fullText.length; i += chunkSize) {
            const delta = fullText.slice(i, i + chunkSize);
            sendEvent("chunk", { delta });
            await new Promise((resolve) => setTimeout(resolve, 18));
          }

          await persistMessages(userMsg, assistantMsg);
          sendEvent("done", { assistantMessage: assistantMsg });
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream; charset=utf-8",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    const messages = await persistMessages(userMsg, assistantMsg);
    return NextResponse.json({
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      messages,
    });
  } catch {
    return NextResponse.json({ error: "发送消息失败" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const raw = await request.json();
    const parsed = ChatFeedbackPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const { db, result } = await mutateDb((draft) => {
      const msg = draft.messages.find((m) => m.id === parsed.data.messageId);
      if (!msg) return { notFound: true as const };
      msg.feedback = parsed.data.feedback;
      return { ok: true as const };
    });

    if ("notFound" in result) {
      return NextResponse.json({ error: "未找到对应消息" }, { status: 404 });
    }

    return NextResponse.json({ messages: db.messages });
  } catch {
    return NextResponse.json({ error: "提交反馈失败" }, { status: 400 });
  }
}

export async function DELETE() {
  const { db } = await mutateDb((draft) => {
    draft.messages = [
      {
        id: `msg-reset-${Date.now()}`,
        role: "assistant",
        body: "对话上下文已清空。我已经同步了你最新的学习进度与资料库，随时可以接着问。",
        createdAt: formatNowTime(),
      },
    ];
  });
  return NextResponse.json({ messages: db.messages });
}
