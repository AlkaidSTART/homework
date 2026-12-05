import type { LLMStoreData } from "./llm-types";
import {
  executeStructuredSkill,
  studyPlanArchitectSkill,
  type RawDocumentForSkill,
} from "./skills";
import { formatNowTime } from "./store";
import type {
  StudyPlan,
  StudyPlanDocument,
  StudyPlanLevel,
  StudyPlanStage,
  StudyPlanTask,
  WorkspaceDatabase,
} from "./types";

export type RawDocumentInput = RawDocumentForSkill;

export interface StudyPlanGenerationInput {
  documents: RawDocumentInput[];
  goal?: string;
  targetDays: number;
  dailyMinutes: number;
  level: StudyPlanLevel;
  db: WorkspaceDatabase;
  llmStore?: LLMStoreData;
}

const TEXT_EXTENSIONS = new Set([
  "MD",
  "MARKDOWN",
  "TXT",
  "CSV",
  "JSON",
  "HTML",
  "HTM",
  "XML",
  "TS",
  "TSX",
  "JS",
  "JSX",
  "PY",
  "JAVA",
  "GO",
  "RS",
  "C",
  "CPP",
  "H",
  "SQL",
  "YAML",
  "YML",
  "LOG",
]);

export function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function extractDocumentContent(file: File): Promise<RawDocumentInput> {
  const name = file.name.trim() || "未命名文档.txt";
  const format = name.split(".").pop()?.toUpperCase() || "FILE";
  const sizeBytes = file.size || 0;
  const sizeLabel = formatFileSize(sizeBytes);

  let content = "";
  try {
    if (TEXT_EXTENSIONS.has(format) || file.type.startsWith("text/")) {
      const rawText = await file.text();
      content = rawText
        .replace(/\r\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
        .slice(0, 6000);
    } else {
      // Best-effort lightweight readable text extraction for PDF / DOCX without native binaries
      const buf = Buffer.from(await file.arrayBuffer());
      const decoded = buf.toString("utf8");
      const readableMatches = decoded.match(
        /[\u4e00-\u9fa5A-Za-z0-9][\u4e00-\u9fa5A-Za-z0-9\s,.;:()\-_/]{6,}/g,
      );
      if (readableMatches && readableMatches.length > 0) {
        const filtered = readableMatches
          .map((s) => s.trim())
          .filter(
            (s) =>
              !/^(obj|endobj|stream|endstream|xref|trailer|startxref)/i.test(s),
          )
          .slice(0, 120);
        const joined = filtered.join("\n").slice(0, 4000);
        if (joined.length >= 60) {
          content = joined;
        }
      }
    }
  } catch {
    content = "";
  }

  return {
    name,
    format,
    sizeBytes,
    sizeLabel,
    content,
  };
}

/**
 * 通过沉淀在代码中的 `study-plan-architect` Skill 与严格 Zod Schema (`StudyPlanOutputSchema`)
 * 生成学习计划，并将其转换为带持久化 ID 与时间戳的领域模型 `StudyPlan`。
 */
export async function generateStudyPlan(
  input: StudyPlanGenerationInput,
): Promise<StudyPlan> {
  const execution = await executeStructuredSkill(
    studyPlanArchitectSkill,
    {
      documents: input.documents,
      goal: input.goal,
      targetDays: input.targetDays,
      dailyMinutes: input.dailyMinutes,
      level: input.level,
      db: input.db,
    },
    { llmStore: input.llmStore },
  );

  const structured = execution.data;
  const now = formatNowTime();
  const baseTs = Date.now();

  const sourceDocuments: StudyPlanDocument[] = input.documents.map((doc, idx) => {
    const matched =
      structured.documents.find((d) => d.name === doc.name) ??
      structured.documents[idx] ??
      structured.documents[0];
    return {
      id: `spdoc-${baseTs}-${idx}`,
      name: doc.name,
      format: doc.format,
      size: doc.sizeLabel,
      charCount: doc.content.length || Math.max(600, Math.round(doc.sizeBytes / 4)),
      summary: matched.summary,
      keyTopics: matched.keyTopics,
      difficulty: matched.difficulty,
      uploadedAt: now,
      materialId: doc.materialId,
    };
  });

  const stages: StudyPlanStage[] = structured.stages.map((stage, sIdx) => {
    const tasks: StudyPlanTask[] = stage.tasks.map((t, tIdx) => ({
      id: `spt-${baseTs}-${sIdx}-${tIdx}`,
      title: t.title,
      type: t.type,
      durationMinutes: t.durationMinutes,
      deliverable: t.deliverable,
      completed: false,
      sourceDocName: t.sourceDocName || sourceDocuments[0]?.name,
    }));

    return {
      id: `stage-${baseTs}-${sIdx}`,
      phaseLabel: stage.phaseLabel,
      title: stage.title,
      goal: stage.goal,
      estimatedMinutes: tasks.reduce((sum, t) => sum + t.durationMinutes, 0),
      topics: stage.topics,
      tasks,
    };
  });

  return {
    id: `plan-${baseTs}`,
    title: structured.title,
    goal: structured.goal,
    targetDays: input.targetDays,
    dailyMinutes: input.dailyMinutes,
    level: input.level,
    strategy: structured.strategy,
    tips: structured.tips,
    sourceDocuments,
    stages,
    modelLabel: execution.modelLabel,
    createdAt: now,
    updatedAt: now,
  };
}
