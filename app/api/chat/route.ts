import { NextResponse, connection } from "next/server";
import { generateContextualReply } from "@/lib/agent-engine";
import { extractHumanTokenFromRequest, verifyHumanToken } from "@/lib/human-auth";
import { readLLMStore, resolveCandidateModels } from "@/lib/llm-store";
import type { LLMStoreData } from "@/lib/llm-types";
import {
  ChatFeedbackPatchSchema,
  ChatPostSchema,
  formatZodError,
} from "@/lib/schemas";
import { chatReplySkill, executeStructuredSkill } from "@/lib/skills";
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

    let generated: {
      body: string;
      keyTakeaway?: string;
      followUpPrompts?: string[];
      citation?: string;
      citationMaterialId?: string;
      modelLabel?: string;
    };

    if (shouldTryLLM) {
      const execution = await executeStructuredSkill(
        chatReplySkill,
        {
          db: currentDb,
          activeView,
          userMessage: text,
          customSystemPrompt: candidates[0]?.systemPrompt,
        },
        { llmStore },
      );

      const matchedMat = execution.data.citationMaterialId
        ? currentDb.materials.find((m) => m.id === execution.data.citationMaterialId)
        : undefined;

      generated = {
        body: execution.data.reply,
        keyTakeaway: execution.data.keyTakeaway,
        followUpPrompts: execution.data.followUpPrompts,
        citation: execution.data.citation,
        citationMaterialId: matchedMat?.id,
        modelLabel: execution.modelLabel,
      };
    } else {
      const ruleReply = generateContextualReply(text, currentDb, activeView);
      generated = {
        body: ruleReply.body,
        citation: ruleReply.citation,
        citationMaterialId: ruleReply.citationMaterialId,
        modelLabel: ruleReply.modelLabel,
        followUpPrompts: ["再举一个例子", "出一道 1 分钟自测题"],
      };
    }

    const assistantMsg: AgentMessage = {
      id: `msg-a-${Date.now() + 1}`,
      role: "assistant",
      body: generated.body,
      keyTakeaway: generated.keyTakeaway,
      followUpPrompts: generated.followUpPrompts,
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
            keyTakeaway: assistantMsg.keyTakeaway,
            followUpPrompts: assistantMsg.followUpPrompts,
            citation: assistantMsg.citation,
            citationMaterialId: assistantMsg.citationMaterialId,
            modelLabel: assistantMsg.modelLabel,
            createdAt: assistantMsg.createdAt,
          });

          const chunkSize = 8;
          for (let i = 0; i < fullText.length; i += chunkSize) {
            const delta = fullText.slice(i, i + chunkSize);
            sendEvent("chunk", { delta });
            await new Promise((resolve) => setTimeout(resolve, 14));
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
