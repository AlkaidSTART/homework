import { NextResponse, connection } from "next/server";
import { generateContextualReply } from "@/lib/agent-engine";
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
    };

    const text = body.message?.trim();
    if (!text) {
      return NextResponse.json({ error: "消息内容不能为空" }, { status: 400 });
    }

    const activeView: ViewId = body.view ?? "today";
    const currentDb = await readDb();
    const generated = generateContextualReply(text, currentDb, activeView);
    const time = formatNowTime();

    const userMsg: AgentMessage = {
      id: `msg-u-${Date.now()}`,
      role: "user",
      body: text,
      createdAt: time,
    };

    const assistantMsg: AgentMessage = {
      id: `msg-a-${Date.now() + 1}`,
      role: "assistant",
      body: generated.body,
      citation: generated.citation,
      citationMaterialId: generated.citationMaterialId,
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
            createdAt: assistantMsg.createdAt,
          });

          // Stream in natural character chunks for smooth real-time typography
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
