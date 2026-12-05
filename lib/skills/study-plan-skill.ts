import { StudyPlanOutputSchema, type StudyPlanOutput } from "@/lib/schemas/study-plan";
import type { StudyPlanLevel, WorkspaceDatabase } from "@/lib/types";
import type { StructuredSkill } from "./core";

export interface RawDocumentForSkill {
  name: string;
  format: string;
  sizeBytes: number;
  sizeLabel: string;
  content: string;
  materialId?: string;
}

export interface StudyPlanSkillInput {
  documents: RawDocumentForSkill[];
  goal?: string;
  targetDays: number;
  dailyMinutes: number;
  level: StudyPlanLevel;
  db: WorkspaceDatabase;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

export function extractHeadingsAndTopics(doc: RawDocumentForSkill): {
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
    const numbered = line.match(
      /^(?:第[一二三四五六七八九十\d]+[章节部分]|[\d一二三四五六七八九十]+[、.．])\s*(.+)$/,
    );
    if (numbered) {
      const cleaned = numbered[1].replace(/[*`]/g, "").trim();
      if (cleaned.length >= 2 && cleaned.length <= 36) {
        headings.push(cleaned);
      }
    }
  }

  const uniqueHeadings = Array.from(new Set(headings)).slice(0, 6);

  if (uniqueHeadings.length >= 2) {
    const snippet = lines
      .filter((l) => !l.startsWith("#") && l.length > 14)
      .slice(0, 2)
      .join(" ")
      .slice(0, 110);
    const summary = snippet
      ? `文档围绕「${uniqueHeadings.slice(0, 3).join("、")}」展开：${snippet}${snippet.length >= 110 ? "…" : ""}`
      : `文档包含 ${uniqueHeadings.length} 个核心章节，重点覆盖 ${uniqueHeadings.slice(0, 4).join("、")} 等知识模块。`;
    const difficulty =
      doc.content.length > 3200 || uniqueHeadings.length >= 5
        ? "综合"
        : doc.content.length > 1200
          ? "进阶"
          : "基础";
    return { headings: uniqueHeadings, summary, difficulty };
  }

  const baseName = doc.name.replace(/\.[^.]+$/, "");
  const lower = doc.name.toLowerCase();
  if (
    lower.includes("spring") ||
    lower.includes("java") ||
    lower.includes("ioc") ||
    lower.includes("di")
  ) {
    return {
      headings: ["IoC 容器原理", "依赖注入实践", "Bean 生命周期", "分层装配与单测"],
      summary: `围绕《${baseName}》梳理 Spring 容器核心机制、依赖注入最佳实践与工程化测试方法。`,
      difficulty: "进阶",
    };
  }
  if (
    lower.includes("react") ||
    lower.includes("next") ||
    lower.includes("ts") ||
    lower.includes("前端")
  ) {
    return {
      headings: ["组件与状态设计", "数据流与副作用", "路由与渲染架构", "性能与工程实践"],
      summary: `围绕《${baseName}》提炼前端架构核心概念、状态管理边界与实战落地路径。`,
      difficulty: "进阶",
    };
  }
  if (
    lower.includes("算法") ||
    lower.includes("数据结构") ||
    lower.includes("leetcode") ||
    lower.includes("algo")
  ) {
    return {
      headings: ["复杂度分析", "高频数据结构", "核心解题模板", "变式迁移与复盘"],
      summary: `围绕《${baseName}》拆解核心算法思想、模板归纳与典型边界题型训练。`,
      difficulty: "综合",
    };
  }
  if (
    lower.includes("ai") ||
    lower.includes("llm") ||
    lower.includes("rag") ||
    lower.includes("agent")
  ) {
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

function buildFallbackStudyPlanOutput(input: StudyPlanSkillInput): StudyPlanOutput {
  const analyzedDocs = input.documents.map((doc) => {
    const analyzed = extractHeadingsAndTopics(doc);
    return {
      name: doc.name,
      summary: analyzed.summary,
      keyTopics: analyzed.headings.slice(0, 6),
      difficulty: analyzed.difficulty,
    };
  });

  const allTopics = Array.from(new Set(analyzedDocs.flatMap((d) => d.keyTopics)));
  const primaryDocName = analyzedDocs[0]?.name ?? "上传文档";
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

  const stages = stageTemplates.map((tpl, stageIdx) => {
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
    const docRef = analyzedDocs[stageIdx % analyzedDocs.length];

    const tasks = tpl.taskTypes.map((type, taskIdx) => {
      const topic = activeTopics[taskIdx % activeTopics.length] ?? shortTitle;
      const baseMins = clamp(
        Math.round(input.dailyMinutes * (type === "实战" ? 0.65 : 0.45)),
        15,
        60,
      );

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
        title,
        type,
        durationMinutes: baseMins,
        deliverable,
        sourceDocName: docRef?.name ?? primaryDocName,
      };
    });

    return {
      phaseLabel,
      title: tpl.title,
      goal: tpl.goal,
      topics: activeTopics.slice(0, 5),
      tasks,
    };
  });

  const resolvedGoal =
    input.goal?.trim() ||
    `在 ${input.targetDays} 天内系统掌握《${shortTitle}》${analyzedDocs.length > 1 ? `等 ${analyzedDocs.length} 份文档` : ""}的核心知识并完成实战迁移`;

  const levelStrategyMap: Record<StudyPlanLevel, string> = {
    零基础入门:
      "采用「概念直觉优先 + 小步快跑」节奏，先建立术语框架再逐步引入实战验证，降低初期认知负荷。",
    巩固进阶:
      "减少重复泛读，将 60% 以上时间聚焦于核心原理对比、动手实战与迁移测评，快速打通薄弱环节。",
    冲刺实战:
      "以高密度产出和场景压测为导向，直接围绕关键主题做案例拆解与综合复盘，强化临场迁移能力。",
  };

  const title =
    analyzedDocs.length > 1
      ? `《${shortTitle.slice(0, 14)}》等 ${analyzedDocs.length} 份文档 · ${input.targetDays} 天计划`
      : `《${shortTitle.slice(0, 18)}》${input.targetDays} 天学习计划`;

  return {
    title,
    goal: resolvedGoal.slice(0, 200),
    strategy: `已解析 ${analyzedDocs.length} 份学习文档并抽取 ${allTopics.length} 个核心主题。结合「${input.level}」定位与每日 ${input.dailyMinutes} 分钟节奏，${levelStrategyMap[input.level]}`,
    tips: [
      `每天固定 ${input.dailyMinutes} 分钟专注块，优先完成当前阶段的「实战」与「测评」任务`,
      "遇到文档中晦涩的段落，可点击「让伴学助手细化」结合原文进行启发式拆解",
      "每个阶段结束后点击「导入今日学习」，把计划直接落地到每日执行清单中",
    ],
    documents: analyzedDocs,
    stages,
  };
}

/**
 * 沉淀在代码中的学习计划编排 Skill。
 * 通过 Zod StudyPlanOutputSchema 严格约束结构化输出。
 */
export const studyPlanArchitectSkill: StructuredSkill<StudyPlanSkillInput, StudyPlanOutput> = {
  id: "study-plan-architect",
  name: "AI 学习计划编排专家",
  version: "1.0.0",
  kind: "structured",
  description: "深度解析学习文档，结合学习者水平与时间预算，输出严格符合 Schema 的分阶段学习计划。",
  instructions: [
    "你是「智学伴」的首席学习规划师与课程设计专家。",
    "职责与方法论：",
    "1. 先对每份输入文档提炼精准摘要（60-120字）、2-6个核心知识点以及难度评级。",
    "2. 严格遵循「建立框架 -> 原理深挖 -> 动手实战 -> 测评复盘」的认知阶梯编排阶段，避免把泛读任务堆砌在前半段。",
    "3. 任务时长必须匹配用户每日可用时间，单项任务控制在 15-60 分钟，且必须给出可验收的具体产出物（deliverable）。",
    "4. 根据学习者当前定位动态调整比例：零基础入门重直觉与概念拆解；巩固进阶重对比与实战迁移；冲刺实战重高频难点与限时复盘。",
    "5. 所有文档名（name / sourceDocName）必须与输入文档名称保持一致，使用简洁鼓励的中文表达。",
  ].join("\n"),
  outputSchema: StudyPlanOutputSchema,
  defaultTemperature: 0.45,
  defaultMaxOutputTokens: 3072,
  timeoutMs: 45000,
  buildPrompt(input) {
    const weakPoints = input.db.knowledgePoints
      .filter((kp) => kp.tone === "weak")
      .map((kp) => `${kp.name}(${kp.score}分)`)
      .join("、");

    const docsPrompt = input.documents
      .map((doc, idx) => {
        const excerpt = doc.content
          ? doc.content.slice(0, 3600)
          : "（该文件未能提取纯文本，请结合文件名与专业领域知识进行合理知识点拆解与规划）";
        return `【文档 ${idx + 1}】\n文件名：${doc.name}\n格式：${doc.format} | 大小：${doc.sizeLabel}\n正文摘录：\n${excerpt}`;
      })
      .join("\n\n---\n\n");

    return [
      `学习者：${input.db.profile.name}（${input.db.profile.levelLabel}）`,
      weakPoints ? `当前薄弱知识点：${weakPoints}` : "",
      `当前基础定位：${input.level}`,
      `目标学习周期：${input.targetDays} 天`,
      `每日可投入时长：${input.dailyMinutes} 分钟`,
      input.goal?.trim()
        ? `用户自定义学习目标：${input.goal.trim()}`
        : "用户未填写自定义目标，请结合文档内容提炼清晰可衡量的学习目标。",
      `请规划 ${input.targetDays <= 7 ? "3" : "4"} 个清晰阶段，每个阶段包含 2-4 个具体任务。`,
      "",
      "待解析的学习文档如下：",
      docsPrompt,
    ]
      .filter(Boolean)
      .join("\n");
  },
  fallback: buildFallbackStudyPlanOutput,
};
