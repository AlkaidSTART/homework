import { generateText } from "ai";
import { createLanguageModel } from "./llm-provider";
import { readLLMStore, resolveCandidateModels } from "./llm-store";
import type { LLMStoreData } from "./llm-types";
import { formatNowTime } from "./store";
import type {
  StudyPlan,
  StudyPlanDocument,
  StudyPlanLevel,
  StudyPlanStage,
  StudyPlanTask,
  WorkspaceDatabase,
} from "./types";

export interface RawDocumentInput {
  name: string;
  format: string;
  sizeBytes: number;
  sizeLabel: string;
  content: string;
  materialId?: string;
}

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
      const readableMatches = decoded.match(/[\u4e00-\u9fa5A-Za-z0-9][\u4e00-\u9fa5A-Za-z0-9\s,.;:()\-_/]{6,}/g);
      if (readableMatches && readableMatches.length > 0) {
        const filtered = readableMatches
          .map((s) => s.trim())
          .filter((s) => !/^(obj|endobj|stream|endstream|xref|trailer|startxref)/i.test(s))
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

function extractHeadingsAndTopics(doc: RawDocumentInput): {
  headings: string[];
  summary: string;
  difficulty: "基础" | "进阶" | "综合";
} {
  const lines = doc.content
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  const headings: string[] = [];
  for (const line of lines) {
    const mdHeading = line.match(/^#{1,4}\s+(.+)$/);
    if (mdHeading) {
      const cleaned = mdHeading[1].replace(/[*`#]/g, "").trim();
      if (cleaned.length >= 2 && cleaned.length <= 40) {
        headings.push(cleaned);
      }
      continue;
    }
    const numbered = line.match(/^(?:第[一二三四五六七八九十\d]+[章节部分]|[\d一二三四五六七八九十]+[、.．])\s*(.+)$/);
    if (numbered) {
      const cleaned = numbered[1].replace(/[*`]/g, "").trim();
      if (cleaned.length >= 2 && cleaned.length <= 36) {
        headings.push(cleaned);
      }
    }
  }

  const uniqueHeadings = Array.from(new Set(headings)).slice(0, 6);

  if (uniqueHeadings.length > 0) {
    const snippet = lines
      .filter((l) => !l.startsWith("#") && l.length > 14)
      .slice(0, 2)
      .join(" ")
      .slice(0, 120);
    const summary = snippet
      ? `文档围绕「${uniqueHeadings.slice(0, 3).join("、")}」展开：${snippet}${snippet.length >= 120 ? "…" : ""}`
      : `文档包含 ${uniqueHeadings.length} 个核心章节，重点覆盖 ${uniqueHeadings.slice(0, 4).join("、")} 等知识模块。`;
    const difficulty =
      doc.content.length > 3200 || uniqueHeadings.length >= 5
        ? "综合"
        : doc.content.length > 1200
          ? "进阶"
          : "基础";
    return { headings: uniqueHeadings, summary, difficulty };
  }

  // Fallback by filename keywords
  const baseName = doc.name.replace(/\.[^.]+$/, "");
  const lower = doc.name.toLowerCase();
  if (lower.includes("spring") || lower.includes("java") || lower.includes("ioc") || lower.includes("di")) {
    return {
      headings: ["IoC 容器原理", "依赖注入实践", "Bean 生命周期", "分层装配与单测"],
      summary: `围绕《${baseName}》梳理 Spring 容器核心机制、依赖注入最佳实践与工程化测试方法。`,
      difficulty: "进阶",
    };
  }
  if (lower.includes("react") || lower.includes("next") || lower.includes("ts") || lower.includes("前端")) {
    return {
      headings: ["组件与状态设计", "数据流与副作用", "路由与渲染架构", "性能与工程实践"],
      summary: `围绕《${baseName}》提炼前端架构核心概念、状态管理边界与实战落地路径。`,
      difficulty: "进阶",
    };
  }
  if (lower.includes("算法") || lower.includes("数据结构") || lower.includes("leetcode") || lower.includes("algo")) {
    return {
      headings: ["复杂度分析", "高频数据结构", "核心解题模板", "变式迁移与复盘"],
      summary: `围绕《${baseName}》拆解核心算法思想、模板归纳与典型边界题型训练。`,
      difficulty: "综合",
    };
  }
  if (lower.includes("ai") || lower.includes("llm") || lower.includes("rag") || lower.includes("agent")) {
    return {
      headings: ["核心原理与架构", "提示词与上下文工程", "工具调用与检索增强", "评测与稳定性优化"],
      summary: `围绕《${baseName}》构建从基础概念到系统编排与效果评估的完整学习路径。`,
      difficulty: "综合",
    };
  }

  return {
    headings: [`${baseName} 核心概念`, "关键原理与结构", "典型案例实践", "综合测评与复盘"],
    summary: `已解析《${baseName}》（${doc.format}，${doc.sizeLabel}），抽取核心知识主线并按循序渐进节奏拆分为可执行学习任务。`,
    difficulty: "基础",
  };
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function buildFallbackStudyPlan(
  input: StudyPlanGenerationInput,
  modelLabel: string,
): StudyPlan {
  const now = formatNowTime();
  const parsedDocs: StudyPlanDocument[] = input.documents.map((doc, idx) => {
    const analyzed = extractHeadingsAndTopics(doc);
    return {
      id: `spdoc-${Date.now()}-${idx}`,
      name: doc.name,
      format: doc.format,
      size: doc.sizeLabel,
      charCount: doc.content.length || Math.max(600, Math.round(doc.sizeBytes / 4)),
      summary: analyzed.summary,
      keyTopics: analyzed.headings,
      difficulty: analyzed.difficulty,
      uploadedAt: now,
      materialId: doc.materialId,
    };
  });

  const allTopics = Array.from(new Set(parsedDocs.flatMap((d) => d.keyTopics)));
  const primaryDocName = parsedDocs[0]?.name ?? "上传文档";
  const shortTitle = primaryDocName.replace(/\.[^.]+$/, "");
  const stageCount = input.targetDays <= 7 ? 3 : 4;
  const daysPerStage = Math.max(1, Math.floor(input.targetDays / stageCount));

  const stageTemplates = [
    {
      title: "文档通读与知识框架建立",
      goal: "快速建立全局概念地图，明确核心术语与前置依赖关系",
      taskTypes: ["概念", "概念", "测评"] as const,
    },
    {
      title: "核心原理深挖与重点突破",
      goal: "攻克文档中的高频难点，用对比和反例验证理解深度",
      taskTypes: ["概念", "实战", "测评"] as const,
    },
    {
      title: "动手实战与场景迁移演练",
      goal: "脱离原文独立完成实战练习，将知识转化为可运行产出",
      taskTypes: ["实战", "实战", "复盘"] as const,
    },
    {
      title: "查漏补缺与综合复盘验收",
      goal: "围绕薄弱环节进行限时验收，沉淀可复用的个人知识笔记",
      taskTypes: ["测评", "复盘"] as const,
    },
  ].slice(0, stageCount);

  const stages: StudyPlanStage[] = stageTemplates.map((tpl, stageIdx) => {
    const startDay = stageIdx * daysPerStage + 1;
    const endDay =
      stageIdx === stageCount - 1
        ? input.targetDays
        : Math.min(input.targetDays, (stageIdx + 1) * daysPerStage);
    const phaseLabel =
      startDay === endDay
        ? `第 ${stageIdx + 1} 阶段 · 第 ${startDay} 天`
        : `第 ${stageIdx + 1} 阶段 · 第 ${startDay}-${endDay} 天`;

    const chunkSize = Math.max(1, Math.ceil(allTopics.length / stageCount));
    const stageTopics = allTopics.slice(stageIdx * chunkSize, (stageIdx + 1) * chunkSize);
    const activeTopics = stageTopics.length > 0 ? stageTopics : allTopics.slice(0, 3);
    const docRef = parsedDocs[stageIdx % parsedDocs.length];

    const tasks: StudyPlanTask[] = tpl.taskTypes.map((type, taskIdx) => {
      const topic = activeTopics[taskIdx % activeTopics.length] ?? shortTitle;
      const baseMins = clamp(Math.round(input.dailyMinutes * (type === "实战" ? 0.65 : 0.45)), 15, 60);

      let title = "";
      let deliverable = "";
      if (type === "概念") {
        title = `精读「${topic}」核心段落并提炼判断规则`;
        deliverable = `1 份关于「${topic}」的要点结构笔记`;
      } else if (type === "实战") {
        title = `围绕「${topic}」完成最小可验证实战练习`;
        deliverable = `可复现的「${topic}」实战示例或方案`;
      } else if (type === "测评") {
        title = `针对「${topic}」完成 3-5 道变式场景自测`;
        deliverable = "自测正确率 ≥ 85% 并记录易错点";
      } else {
        title = `复盘本阶段「${activeTopics.slice(0, 2).join(" / ")}」盲区与错因`;
        deliverable = "阶段复盘清单与下一阶段调整项";
      }

      return {
        id: `spt-${Date.now()}-${stageIdx}-${taskIdx}`,
        title,
        type,
        durationMinutes: baseMins,
        deliverable,
        completed: false,
        sourceDocName: docRef?.name,
      };
    });

    const estimatedMinutes = tasks.reduce((sum, t) => sum + t.durationMinutes, 0);

    return {
      id: `stage-${Date.now()}-${stageIdx}`,
      phaseLabel,
      title: tpl.title,
      goal: tpl.goal,
      estimatedMinutes,
      topics: activeTopics,
      tasks,
    };
  });

  const resolvedGoal =
    input.goal?.trim() ||
    `在 ${input.targetDays} 天内系统掌握《${shortTitle}》${parsedDocs.length > 1 ? `等 ${parsedDocs.length} 份文档` : ""}的核心知识并完成实战迁移`;

  const levelStrategyMap: Record<StudyPlanLevel, string> = {
    零基础入门: "采用「概念直觉优先 + 小步快跑」节奏，先建立术语框架再逐步引入实战验证，降低初期认知负荷。",
    巩固进阶: "减少重复泛读，将 60% 以上时间聚焦于核心原理对比、动手实战与迁移测评，快速打通薄弱环节。",
    冲刺实战: "以高密度产出和场景压测为导向，直接围绕关键主题做案例拆解与综合复盘，强化临场迁移能力。",
  };

  return {
    id: `plan-${Date.now()}`,
    title:
      parsedDocs.length > 1
        ? `《${shortTitle}》等 ${parsedDocs.length} 份文档 · ${input.targetDays} 天学习计划`
        : `《${shortTitle}》${input.targetDays} 天个性化学习计划`,
    goal: resolvedGoal,
    targetDays: input.targetDays,
    dailyMinutes: input.dailyMinutes,
    level: input.level,
    strategy: `AI 已解析 ${parsedDocs.length} 份学习文档并抽取 ${allTopics.length} 个核心主题。结合你「${input.level}」的当前定位与每日 ${input.dailyMinutes} 分钟节奏，${levelStrategyMap[input.level]}`,
    tips: [
      `每天固定 ${input.dailyMinutes} 分钟专注块，优先完成当前阶段的「实战」与「测评」任务`,
      "遇到文档中晦涩的段落，可点击「让伴学助手细化」结合原文进行启发式拆解",
      "每个阶段结束后点击「导入今日学习」，把计划直接落地到每日执行清单中",
    ],
    sourceDocuments: parsedDocs,
    stages,
    modelLabel,
    createdAt: now,
    updatedAt: now,
  };
}

interface LLMStudyPlanPayload {
  title?: string;
  goal?: string;
  strategy?: string;
  tips?: string[];
  documents?: Array<{
    name?: string;
    summary?: string;
    keyTopics?: string[];
    difficulty?: "基础" | "进阶" | "综合";
  }>;
  stages?: Array<{
    phaseLabel?: string;
    title?: string;
    goal?: string;
    topics?: string[];
    tasks?: Array<{
      title?: string;
      type?: "概念" | "实战" | "测评" | "复盘";
      durationMinutes?: number;
      deliverable?: string;
      sourceDocName?: string;
    }>;
  }>;
}

function parseJsonFromLLM(raw: string): LLMStudyPlanPayload | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  try {
    return JSON.parse(candidate.slice(firstBrace, lastBrace + 1)) as LLMStudyPlanPayload;
  } catch {
    return null;
  }
}

function normalizeTaskType(raw?: string): StudyPlanTask["type"] {
  if (raw === "概念" || raw === "实战" || raw === "测评" || raw === "复盘") {
    return raw;
  }
  return "概念";
}

function normalizeDifficulty(raw?: string): StudyPlanDocument["difficulty"] {
  if (raw === "基础" || raw === "进阶" || raw === "综合") {
    return raw;
  }
  return "进阶";
}

export async function generateStudyPlan(input: StudyPlanGenerationInput): Promise<StudyPlan> {
  const llmStore = input.llmStore ?? (await readLLMStore());
  const candidates = resolveCandidateModels(llmStore);
  const shouldTryLLM = candidates.length > 0 && llmStore.settings.mode !== "agent-only";

  if (!shouldTryLLM) {
    return buildFallbackStudyPlan(input, "内置规划引擎");
  }

  const docsPrompt = input.documents
    .map((doc, idx) => {
      const excerpt = doc.content
        ? doc.content.slice(0, 3600)
        : "（该文件为二进制格式或未能提取纯文本，请结合文件名与主题进行合理知识点拆分与规划）";
      return `【文档 ${idx + 1}】\n文件名：${doc.name}\n格式：${doc.format} | 大小：${doc.sizeLabel}\n正文摘录：\n${excerpt}`;
    })
    .join("\n\n---\n\n");

  const systemPrompt = [
    "你是「智学伴」的首席学习规划师与文档解析专家。",
    "你的任务是：先深度解析用户上传的学习文档内容，提取每份文档的摘要、核心知识点与难度；然后结合用户的目标周期、每日可用时长和当前基础，制定一份科学、可执行、分阶段的学习计划。",
    "请严格只输出合法的 JSON 对象，不要包含任何额外的解释文本。",
    `JSON 结构要求如下：
{
  "title": "学习计划标题（简洁有力，24字以内）",
  "goal": "一句话明确学习达成目标",
  "strategy": "2-3 句话说明整体规划思路与时间分配策略",
  "tips": ["学习建议1", "学习建议2", "学习建议3"],
  "documents": [
    {
      "name": "与输入完全一致的文件名",
      "summary": "60-100字精准文档内容摘要",
      "keyTopics": ["知识点1", "知识点2", "知识点3", "知识点4"],
      "difficulty": "基础" | "进阶" | "综合"
    }
  ],
  "stages": [
    {
      "phaseLabel": "第 1 阶段 · 第 1-2 天",
      "title": "阶段名称",
      "goal": "本阶段达成标准",
      "topics": ["涉及知识点1", "涉及知识点2"],
      "tasks": [
        {
          "title": "具体可执行的学习任务标题",
          "type": "概念" | "实战" | "测评" | "复盘",
          "durationMinutes": 25,
          "deliverable": "完成该任务的具体产出物或验收标准",
          "sourceDocName": "关联文档文件名"
        }
      ]
    }
  ]
}`,
  ].join("\n");

  const userPrompt = [
    `学习者：${input.db.profile.name}（${input.db.profile.levelLabel}）`,
    `当前基础定位：${input.level}`,
    `目标学习周期：${input.targetDays} 天`,
    `每日可投入时长：${input.dailyMinutes} 分钟`,
    input.goal?.trim() ? `用户自定义学习目标：${input.goal.trim()}` : "用户未填写自定义目标，请根据文档内容自动提炼核心学习目标。",
    `请划分 ${input.targetDays <= 7 ? "3" : "4"} 个清晰阶段，每个阶段包含 2-4 个具体任务。`,
    "",
    "以下是待解析的学习文档：",
    docsPrompt,
  ].join("\n");

  for (const candidate of candidates) {
    try {
      const model = createLanguageModel(candidate);
      const result = await generateText({
        model,
        system: systemPrompt,
        prompt: userPrompt,
        temperature: Math.min(candidate.temperature ?? 0.5, 0.7),
        maxOutputTokens: Math.max(candidate.maxOutputTokens || 2048, 2048),
        abortSignal: AbortSignal.timeout(45000),
      });

      const parsed = parseJsonFromLLM(result.text);
      if (!parsed || !Array.isArray(parsed.stages) || parsed.stages.length === 0) {
        continue;
      }

      const now = formatNowTime();
      const sourceDocuments: StudyPlanDocument[] = input.documents.map((doc, idx) => {
        const matched =
          parsed.documents?.find((d) => d.name === doc.name) ?? parsed.documents?.[idx];
        const fallbackDoc = extractHeadingsAndTopics(doc);
        const matchedTopics = matched?.keyTopics;
        const keyTopics =
          Array.isArray(matchedTopics) && matchedTopics.length > 0
            ? matchedTopics.map((t) => String(t).trim()).filter(Boolean).slice(0, 6)
            : fallbackDoc.headings;
        return {
          id: `spdoc-${Date.now()}-${idx}`,
          name: doc.name,
          format: doc.format,
          size: doc.sizeLabel,
          charCount: doc.content.length || Math.max(600, Math.round(doc.sizeBytes / 4)),
          summary: matched?.summary?.trim() || fallbackDoc.summary,
          keyTopics,
          difficulty: normalizeDifficulty(matched?.difficulty ?? fallbackDoc.difficulty),
          uploadedAt: now,
          materialId: doc.materialId,
        };
      });

      const stages: StudyPlanStage[] = parsed.stages
        .slice(0, 6)
        .map((stage, sIdx) => {
          const rawTasks = Array.isArray(stage.tasks) ? stage.tasks : [];
          const tasks: StudyPlanTask[] = rawTasks
            .filter((t) => t.title?.trim())
            .slice(0, 6)
            .map((t, tIdx) => ({
              id: `spt-${Date.now()}-${sIdx}-${tIdx}`,
              title: t.title!.trim(),
              type: normalizeTaskType(t.type),
              durationMinutes: clamp(Math.round(Number(t.durationMinutes) || 25), 10, 120),
              deliverable: t.deliverable?.trim() || "完成本项任务并输出学习笔记",
              completed: false,
              sourceDocName: t.sourceDocName?.trim() || sourceDocuments[0]?.name,
            }));

          const safeTasks: StudyPlanTask[] =
            tasks.length > 0
              ? tasks
              : [
                  {
                    id: `spt-${Date.now()}-${sIdx}-0`,
                    title: `梳理「${stage.title?.trim() || `第 ${sIdx + 1} 阶段`}」核心要点`,
                    type: "概念",
                    durationMinutes: clamp(input.dailyMinutes, 20, 60),
                    deliverable: "阶段知识总结卡片",
                    completed: false,
                    sourceDocName: sourceDocuments[0]?.name,
                  },
                ];

          return {
            id: `stage-${Date.now()}-${sIdx}`,
            phaseLabel: stage.phaseLabel?.trim() || `第 ${sIdx + 1} 阶段`,
            title: stage.title?.trim() || `阶段 ${sIdx + 1}`,
            goal: stage.goal?.trim() || "完成本阶段核心知识点掌握与实践验证",
            estimatedMinutes: safeTasks.reduce((sum, t) => sum + t.durationMinutes, 0),
            topics:
              Array.isArray(stage.topics) && stage.topics.length > 0
                ? stage.topics.map((t) => String(t).trim()).filter(Boolean).slice(0, 5)
                : sourceDocuments[0]?.keyTopics.slice(0, 3) ?? [],
            tasks: safeTasks,
          };
        });

      const modelLabel = `${candidate.name} · ${candidate.modelId}`;
      return {
        id: `plan-${Date.now()}`,
        title: parsed.title?.trim() || `${input.documents[0].name.replace(/\.[^.]+$/, "")} 学习计划`,
        goal:
          parsed.goal?.trim() ||
          input.goal?.trim() ||
          `在 ${input.targetDays} 天内掌握上传文档的核心内容并完成实战验证`,
        targetDays: input.targetDays,
        dailyMinutes: input.dailyMinutes,
        level: input.level,
        strategy:
          parsed.strategy?.trim() ||
          `围绕已解析的 ${sourceDocuments.length} 份文档，按 ${input.targetDays} 天、每日 ${input.dailyMinutes} 分钟节奏分阶段推进。`,
        tips:
          Array.isArray(parsed.tips) && parsed.tips.length > 0
            ? parsed.tips.map((t) => String(t).trim()).filter(Boolean).slice(0, 4)
            : ["先完成概念建模再动手实战，每阶段结束做一次复盘检验。"],
        sourceDocuments,
        stages,
        modelLabel,
        createdAt: now,
        updatedAt: now,
      };
    } catch {
      // Try next configured model or fall back gracefully
    }
  }

  return buildFallbackStudyPlan(input, "内置规划引擎（兜底）");
}
