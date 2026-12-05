import type { ViewId, WorkspaceDatabase } from "@/lib/types";
import type { PromptSkill } from "./core";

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
