import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { CreateMaterialsJsonSchema, formatZodError } from "@/lib/schemas";
import { executeStructuredSkill, materialAnalyzerSkill } from "@/lib/skills";
import { mutateDb, readDb } from "@/lib/store";
import {
  extractDocumentContent,
  formatFileSize,
  type RawDocumentInput,
} from "@/lib/study-plan-engine";
import type { StudyMaterial } from "@/lib/types";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();
  const format = (searchParams.get("format") ?? "").trim().toUpperCase();

  const db = await readDb();
  let materials = db.materials;

  if (format) {
    materials = materials.filter((m) => m.format.toUpperCase() === format);
  }

  if (q) {
    materials = materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.quote.toLowerCase().includes(q) ||
        m.concepts.some((c) => c.toLowerCase().includes(q)),
    );
  }

  return NextResponse.json({ materials, total: materials.length });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const documents: RawDocumentInput[] = [];
    let clientLlmStore: LLMStoreData | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const rawLlmStore = formData.get("llmStore");
      if (typeof rawLlmStore === "string" && rawLlmStore.trim()) {
        try {
          clientLlmStore = JSON.parse(rawLlmStore) as LLMStoreData;
        } catch {
          // Ignore invalid llmStore payload
        }
      }

      const files = formData.getAll("files");
      for (const entry of files.slice(0, 4)) {
        if (entry instanceof File && entry.name.trim()) {
          documents.push(await extractDocumentContent(entry));
        }
      }
    } else {
      const raw = await request.json();
      const parsed = CreateMaterialsJsonSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatZodError(parsed.error) },
          { status: 400 },
        );
      }
      clientLlmStore = parsed.data.llmStore as LLMStoreData | undefined;
      for (const f of parsed.data.files.slice(0, 4)) {
        const format = f.name.split(".").pop()?.toUpperCase() || "FILE";
        const content = f.content?.trim() ?? "";
        const sizeBytes = f.sizeBytes || Buffer.byteLength(content, "utf8") || 145000;
        documents.push({
          name: f.name,
          format,
          sizeBytes,
          sizeLabel: formatFileSize(sizeBytes),
          content,
        });
      }
    }

    if (!documents.length) {
      return NextResponse.json({ error: "请至少上传一份有效资料" }, { status: 400 });
    }

    // 使用沉淀在代码中的 material-analyzer Skill + Zod Schema 解析每份资料
    const analyzedList = await Promise.all(
      documents.map((doc) =>
        executeStructuredSkill(
          materialAnalyzerSkill,
          {
            name: doc.name,
            format: doc.format,
            sizeBytes: doc.sizeBytes,
            sizeLabel: doc.sizeLabel,
            content: doc.content,
          },
          { llmStore: clientLlmStore },
        ),
      ),
    );

    const { db, result } = await mutateDb((draft) => {
      const baseTs = Date.now();
      const created: StudyMaterial[] = documents.map((doc, index) => {
        const analysis = analyzedList[index].data;
        const pageCount = Math.max(
          4,
          Math.min(64, Math.round((doc.content.length || doc.sizeBytes / 4) / 500) + 4),
        );

        return {
          id: `mat-${baseTs}-${index}`,
          name: doc.name,
          format: doc.format,
          size: doc.sizeLabel,
          pages: doc.format === "MD" || doc.format === "TXT" ? `${pageCount} 段` : `${pageCount} 页`,
          uploadedAt: "刚刚",
          status: "ready",
          coverage: analysis.coverage,
          concepts: analysis.concepts,
          quote: analysis.quote,
          quotePage: analysis.quotePage,
          summary: analysis.summary,
          difficulty: analysis.difficulty,
        };
      });

      draft.materials = [...created, ...draft.materials];
      draft.notifications.unshift({
        id: `noti-${baseTs}`,
        title: `资料解析完成 · ${created[0].name}`,
        body: `已通过 ${materialAnalyzerSkill.id} Skill 抽取 ${created[0].concepts.length} 个知识点并建立原文引用索引。`,
        timeLabel: "刚刚",
        read: false,
        targetView: "library",
      });
      return created;
    });

    return NextResponse.json(
      {
        created: result,
        materials: db.materials,
        notifications: db.notifications,
        skill: {
          id: materialAnalyzerSkill.id,
          version: materialAnalyzerSkill.version,
        },
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "资料解析失败，请稍后重试" }, { status: 400 });
  }
}
