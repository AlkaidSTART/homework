import { NextResponse, connection } from "next/server";
import { generateContextualReply } from "@/lib/agent-engine";
import {
  buildConversationMessages,
  buildStudySystemPrompt,
  streamConfiguredLLM,
} from "@/lib/llm-provider";
import { readLLMStore, resolveCandidateModels } from "@/lib/llm-store";
import { formatNowTime, mutateDb, readDb } from "@/lib/store";
import type { AgentMessage, ViewId } from "@/lib/types";

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({ messages: db.messages });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      message?: string;
      view?: ViewId;
      stream?: boolean;
      preferLLM?: boolean;
    };

    const text = body.message?.trim();
    if (!text) {
      return NextResponse.json({ error: "消息内容不能为空" }, { status: 400 });
    }

    const activeView: ViewId = body.view ?? "today";
    const [currentDb, llmStore] = await Promise.all([readDb(), readLLMStore()]);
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
              // Try next candidate model or fall back to built-in agent engine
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

            await mutateDb((draft) => {
              draft.messages.push(userMsg, assistantMsg);
              if (draft.messages.length > 40) {
                draft.messages = draft.messages.slice(-40);
              }
            });

            sendEvent("done", { assistantMessage: assistantMsg });
            controller.close();
            return;
          }

          // Graceful fallback to built-in study agent if all configured LLMs fail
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

          await mutateDb((draft) => {
            draft.messages.push(userMsg, fallbackMsg);
            if (draft.messages.length > 40) {
              draft.messages = draft.messages.slice(-40);
            }
          });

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

    // Default: built-in study agent engine (with optional LLM fallback if agent throws)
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

    await mutateDb((draft) => {
      draft.messages.push(userMsg, assistantMsg);
      if (draft.messages.length > 40) {
        draft.messages = draft.messages.slice(-40);
      }
    });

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

    return NextResponse.json({ userMessage: userMsg, assistantMessage: assistantMsg });
  } catch {
    return NextResponse.json({ error: "发送消息失败" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const body = (await request.json()) as {
      messageId: string;
      feedback: "helpful" | "inaccurate" | null;
    };

    const { db } = await mutateDb((draft) => {
      const msg = draft.messages.find((m) => m.id === body.messageId);
      if (msg) {
        msg.feedback = body.feedback;
      }
    });

    return NextResponse.json({ messages: db.messages });
  } catch {
    return NextResponse.json({ error: "反馈记录失败" }, { status: 400 });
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
