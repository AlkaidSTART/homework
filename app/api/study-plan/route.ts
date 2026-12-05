import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import {
  formatZodError,
  StudyPlanCreateJsonSchema,
  StudyPlanLevelSchema,
} from "@/lib/schemas";
import { studyPlanArchitectSkill } from "@/lib/skills";
import { mutateDb, readDb } from "@/lib/store";
import {
  extractDocumentContent,
  generateStudyPlan,
  type RawDocumentInput,
} from "@/lib/study-plan-engine";
import type { StudyMaterial, StudyPlanLevel } from "@/lib/types";

function normalizePositiveInt(
  raw: unknown,
  fallback: number,
  min: number,
  max: number,
): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, Math.round(num)));
}

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({ studyPlans: db.studyPlans ?? [] });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const currentDb = await readDb();

    const documents: RawDocumentInput[] = [];
    let goal = "";
    let targetDays = 7;
    let dailyMinutes = 45;
    let level: StudyPlanLevel = "巩固进阶";
    let selectedMaterialIds: string[] = [];
    let clientLlmStore: LLMStoreData | undefined;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      goal = String(formData.get("goal") ?? "").trim().slice(0, 300);
      targetDays = normalizePositiveInt(formData.get("targetDays"), 7, 1, 90);
      dailyMinutes = normalizePositiveInt(formData.get("dailyMinutes"), 45, 15, 240);

      const levelParsed = StudyPlanLevelSchema.safeParse(
        String(formData.get("level") ?? ""),
      );
      level = levelParsed.success ? levelParsed.data : "巩固进阶";

      const rawLlmStore = formData.get("llmStore");
      if (typeof rawLlmStore === "string" && rawLlmStore.trim()) {
        try {
          clientLlmStore = JSON.parse(rawLlmStore) as LLMStoreData;
        } catch {
          // Ignore invalid client LLM store payload
        }
      }

      const rawIds = formData.get("materialIds");
      if (typeof rawIds === "string" && rawIds.trim()) {
        try {
          const parsed = JSON.parse(rawIds);
          if (Array.isArray(parsed)) {
            selectedMaterialIds = parsed.map((id) => String(id));
          }
        } catch {
          selectedMaterialIds = rawIds
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
        }
      }

      const uploadedFiles = formData.getAll("files");
      for (const entry of uploadedFiles.slice(0, 6)) {
        if (entry instanceof File && entry.name.trim()) {
          const extracted = await extractDocumentContent(entry);
          documents.push(extracted);
        }
      }
    } else {
      const raw = await request.json();
      const parsed = StudyPlanCreateJsonSchema.safeParse(raw);
      if (!parsed.success) {
        return NextResponse.json(
          { error: formatZodError(parsed.error) },
          { status: 400 },
        );
      }

      const body = parsed.data;
      goal = body.goal.trim();
      targetDays = body.targetDays;
      dailyMinutes = body.dailyMinutes;
      level = body.level;
      selectedMaterialIds = body.materialIds;
      clientLlmStore = body.llmStore as LLMStoreData | undefined;

      if (body.pastedText?.trim()) {
        const text = body.pastedText.trim().slice(0, 6000);
        documents.push({
          name: body.pastedTitle?.trim() || "自定义学习大纲.md",
          format: "MD",
          sizeBytes: Buffer.byteLength(text, "utf8"),
          sizeLabel: `${Math.max(1, Math.round(Buffer.byteLength(text, "utf8") / 1024))} KB`,
          content: text,
        });
      }
    }

    // Include any selected existing materials from the user's library
    for (const matId of selectedMaterialIds) {
      const mat = currentDb.materials.find((m) => m.id === matId);
      if (mat && !documents.some((d) => d.name === mat.name)) {
        documents.push({
          name: mat.name,
          format: mat.format,
          sizeBytes: 120000,
          sizeLabel: mat.size,
          content: [
            `# ${mat.name}`,
            `核心知识点：${mat.concepts.join("、")}`,
            `原文关键摘录（${mat.quotePage}）：${mat.quote}`,
          ].join("\n"),
          materialId: mat.id,
        });
      }
    }

    if (documents.length === 0) {
      return NextResponse.json(
        { error: "请至少上传 1 份学习文档、粘贴学习内容或选择 1 份资料库文档" },
        { status: 400 },
      );
    }

    const plan = await generateStudyPlan({
      documents,
      goal,
      targetDays,
      dailyMinutes,
      level,
      db: currentDb,
      llmStore: clientLlmStore,
    });

    const { db } = await mutateDb((draft) => {
      const newMaterials: StudyMaterial[] = [];
      plan.sourceDocuments.forEach((doc, index) => {
        if (!doc.materialId && !draft.materials.some((m) => m.name === doc.name)) {
          const matId = `mat-plan-${Date.now()}-${index}`;
          doc.materialId = matId;
          newMaterials.push({
            id: matId,
            name: doc.name,
            format: doc.format,
            size: doc.size,
            pages:
              doc.format === "MD" || doc.format === "TXT"
                ? `${Math.max(3, Math.round(doc.charCount / 400))} 段`
                : `${Math.max(6, Math.round(doc.charCount / 600))} 页`,
            uploadedAt: "刚刚",
            status: "ready",
            coverage: 90,
            concepts: doc.keyTopics.slice(0, 5),
            quote: doc.summary,
            quotePage: "AI 解析摘要",
          });
        }
      });

      if (newMaterials.length > 0) {
        draft.materials = [...newMaterials, ...draft.materials];
      }

      draft.studyPlans = [plan, ...(draft.studyPlans ?? [])].slice(0, 12);

      draft.notifications.unshift({
        id: `noti-plan-${Date.now()}`,
        title: `学习计划已生成 · ${plan.title}`,
        body: `已解析 ${plan.sourceDocuments.length} 份文档，规划 ${plan.stages.length} 个阶段共 ${plan.stages.reduce((s, st) => s + st.tasks.length, 0)} 项任务。`,
        timeLabel: "刚刚",
        read: false,
        targetView: "plan",
      });

      draft.auditEvents.unshift({
        id: `aud-plan-${Date.now()}`,
        action: "study_plan.generated",
        detail: `通过 ${studyPlanArchitectSkill.id} (Zod Schema 强约束) 生成计划「${plan.title}」`,
        ruleVersion: `skill-${studyPlanArchitectSkill.version}`,
        createdAt: new Date().toISOString(),
      });
    });

    return NextResponse.json(
      {
        plan,
        studyPlans: db.studyPlans,
        materials: db.materials,
        notifications: db.notifications,
        skill: {
          id: studyPlanArchitectSkill.id,
          version: studyPlanArchitectSkill.version,
          schemaValidated: true,
        },
      },
      { status: 201 },
    );
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "生成学习计划失败，请稍后重试";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
