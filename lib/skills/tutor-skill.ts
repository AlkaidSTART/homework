import { generateContextualReply } from "@/lib/agent-engine";
import {
  ChatStructuredReplySchema,
  TutorHintOutputSchema,
  type ChatStructuredReply,
  type TutorHintOutput,
} from "@/lib/schemas/learning";
import type { ViewId, WorkspaceDatabase } from "@/lib/types";
import type { PromptSkill, StructuredSkill } from "./core";

export interface StudyTutorSkillInput {
  db: WorkspaceDatabase;
  activeView: ViewId;
  customSystemPrompt?: string;
}

const VIEW_LABELS: Record<ViewId, string> = {
  today: "今日学习工作台",
  plan: "AI 学习计划规划",
  diagnosis: "学习诊断与掌握图谱",
  tutor: "AI 分步辅导",
  library: "个人资料库与原文引用",
  assessment: "自适应模拟测评",
  report: "学习进展报告",
  user: "用户中心与学习偏好",
};

const STYLE_MAP: Record<WorkspaceDatabase["profile"]["explanationStyle"], string> = {
  analogy: "优先使用生活类比建立直觉，再落到代码与规则",
  "code-first": "优先给出最小可运行代码对比，再总结原则",
  concise: "回答简明扼要，直接给判断规则和关键步骤",
};

/**
 * 沉淀在代码中的启发式伴学辅导 Skill。
 * 供流式对话 (/api/chat) 与分步辅导场景复用。
 */
export const studyTutorSkill: PromptSkill<StudyTutorSkillInput> = {
  id: "study-tutor",
  name: "智学伴启发式辅导专家",
  version: "1.0.0",
  kind: "prompt",
  description: "结合学习者画像、薄弱点证据与个人资料库，进行苏格拉底式启发教学与精准答疑。",
  instructions: [
    "你是「智学伴」个性化学习工作台的伴学助手，请使用清晰、鼓励且有条理的中文回答。",
    "教学原则：",
    "1. 教学优先：先给思路、核心判断规则或最小可运行对比，再引导学习者思考，不直接堆砌冗长套话。",
    "2. 证据优先：优先围绕学习者当前的薄弱知识点和近期错因展开启发式辅导。",
    "3. 资料溯源：当资料库中有相关原文摘录时，自然引用对应资料名与页码/章节。",
  ].join("\n"),
  buildSystemPrompt(input) {
    const { db, activeView, customSystemPrompt } = input;
    const weakPoints = db.knowledgePoints
      .filter((kp) => kp.tone === "weak")
      .map((kp) => `${kp.name}(${kp.score}分，${kp.note})`)
      .join("；");

    const materials = db.materials
      .slice(0, 4)
      .map((m) => `《${m.name}》(${m.quotePage}): ${m.quote}`)
      .join("\n");

    const activePlan = db.studyPlans?.[0];

    const sections = [
      this.instructions,
      `学习者：${db.profile.name}（${db.profile.levelLabel}）。`,
      `当前所在页面：${VIEW_LABELS[activeView]}。`,
      `讲解偏好：${STYLE_MAP[db.profile.explanationStyle]}。`,
      weakPoints ? `当前薄弱知识点：${weakPoints}。` : "",
      activePlan ? `当前进行中的学习计划：《${activePlan.title}》（目标：${activePlan.goal}）。` : "",
      materials ? `已索引的学习资料摘录：\n${materials}` : "",
    ].filter(Boolean);

    const extra = customSystemPrompt?.trim();
    if (extra) {
      sections.push(`补充指令：\n${extra}`);
    }

    return sections.join("\n");
  },
};

export interface TutorHintSkillInput {
  knowledgePointName: string;
  questionPrompt: string;
  codeSample?: string;
}

/**
 * AI 分步辅导启发提示 Skill。
 * 通过 Zod TutorHintOutputSchema 严格约束结构化输出，杜绝直接剧透答案。
 */
export const tutorHintSkill: StructuredSkill<
  TutorHintSkillInput,
  TutorHintOutput
> = {
  id: "tutor-hint",
  name: "启发式分步辅导教练",
  version: "1.0.0",
  kind: "structured",
  description: "针对分步辅导中的理解检查题生成不剧透的结构化引导提示、核心口诀与避坑提醒。",
  instructions: [
    "你是「智学伴」的启发式分步辅导教练。",
    "输出要求：",
    "1. 严禁直接说出选项字母或最终答案。",
    "2. 给出 1 个引导学习者自己推导出答案的苏格拉底式提问（guidingQuestion）。",
    "3. 给出 1 条核心判断规则/口诀（keyRule）和 1 条常见误区提醒（avoidPitfall）。",
  ].join("\n"),
  outputSchema: TutorHintOutputSchema,
  defaultTemperature: 0.4,
  defaultMaxOutputTokens: 768,
  timeoutMs: 20000,
  buildPrompt(input) {
    return [
      `当前知识点：${input.knowledgePointName}`,
      `理解检查题目：${input.questionPrompt}`,
      input.codeSample ? `\n参考代码：\n${input.codeSample}` : "",
    ]
      .filter(Boolean)
      .join("\n");
  },
  fallback(input) {
    const isOptional = input.questionPrompt.includes("可选");
    const isLifecycle =
      input.questionPrompt.includes("生命周期") ||
      input.questionPrompt.includes("构造器") ||
      input.questionPrompt.includes("初始化");

    if (isOptional) {
      return {
        guidingQuestion: "先判断这个依赖在对象创建时是否「缺了就无法工作」：如果不是必需品，哪种注入允许对象先完成实例化？",
        keyRule: "必需依赖用构造器注入（保证不可变与启动期校验），可选依赖用 Setter 注入（按需装配）。",
        avoidPitfall: "不要把可选依赖塞进构造器强制传参，也不要用字段注入隐藏依赖。",
      };
    }

    if (isLifecycle) {
      return {
        guidingQuestion: "按时间线想一想：对象必须先被构造并完成属性注入，之后才能执行哪个初始化回调？",
        keyRule: "Bean 生命周期核心顺序：构造方法 -> 依赖注入 -> @PostConstruct -> afterPropertiesSet。",
        avoidPitfall: "切勿把构造器实例化阶段与依赖注入完成后的初始化回调混淆。",
      };
    }

    return {
      guidingQuestion: `聚焦「${input.knowledgePointName}」的核心判断标准：它更强调启动期显式约束，还是运行期按需装配？`,
      keyRule: "先区分「必需 vs 可选」与「成组 vs 零散」，再决定 Spring 装配或配置绑定方式。",
      avoidPitfall: "避免只看代码行数少就选字段注入或硬编码，忽略可测试性与可维护性。",
    };
  },
};

export interface ChatReplySkillInput {
  db: WorkspaceDatabase;
  activeView: ViewId;
  userMessage: string;
  customSystemPrompt?: string;
}

/**
 * 伴学智能体结构化对话 Skill。
 * 通过 Zod ChatStructuredReplySchema 约束回复正文、资料引用与追问建议。
 */
export const chatReplySkill: StructuredSkill<
  ChatReplySkillInput,
  ChatStructuredReply
> = {
  id: "chat-tutor-reply",
  name: "伴学智能体结构化问答",
  version: "1.0.0",
  kind: "structured",
  description: "结合学习者画像与资料库输出结构化伴学回复，保留原文引用 ID 与后续追问建议。",
  instructions: [
    "你是「智学伴」工作台的伴学智能体，请严格按 Schema 输出结构化 JSON。",
    "规则：",
    "1. reply 中用清晰、有条理的中文回答，可包含最小代码示例。",
    "2. 若参考了提供的学习资料，必须在 citation 写出《资料名》· 页码/章节，并在 citationMaterialId 填入对应的资料 ID。",
    "3. keyTakeaway 提炼 1 句核心结论，followUpPrompts 给出 1-3 个自然衔接的追问。",
  ].join("\n"),
  outputSchema: ChatStructuredReplySchema,
  defaultTemperature: 0.55,
  defaultMaxOutputTokens: 1800,
  timeoutMs: 35000,
  buildPrompt(input) {
    const sys = studyTutorSkill.buildSystemPrompt({
      db: input.db,
      activeView: input.activeView,
      customSystemPrompt: input.customSystemPrompt,
    });
    const materialList = input.db.materials
      .slice(0, 6)
      .map((m) => `- id: ${m.id} | 名称: ${m.name} | 位置: ${m.quotePage} | 摘录: ${m.quote}`)
      .join("\n");
    const history = input.db.messages
      .slice(-6)
      .map((m) => `${m.role === "user" ? "学习者" : "助手"}: ${m.body}`)
      .join("\n");

    return [
      sys,
      "",
      "可用资料索引（引用时请严格匹配 id）：",
      materialList || "（暂无已索引资料）",
      history ? `\n最近对话上下文：\n${history}` : "",
      `\n学习者最新提问：${input.userMessage}`,
    ]
      .filter(Boolean)
      .join("\n");
  },
  fallback(input) {
    const generated = generateContextualReply(
      input.userMessage,
      input.db,
      input.activeView,
    );
    return {
      reply: generated.body,
      citation: generated.citation,
      citationMaterialId: generated.citationMaterialId,
      followUpPrompts: ["再举一个反例对比", "出一道 1 分钟自测题"],
    };
  },
};
