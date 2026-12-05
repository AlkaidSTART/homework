import { z } from "zod";

export const ViewIdSchema = z.enum([
  "today",
  "plan",
  "diagnosis",
  "tutor",
  "library",
  "assessment",
  "report",
  "user",
]);

export const ExplanationStyleSchema = z.enum(["analogy", "code-first", "concise"]);

export const LearnerProfilePatchSchema = z.object({
  name: z.string().trim().min(1, "姓名不能为空").max(32).optional(),
  avatarChar: z.string().trim().min(1).max(2).optional(),
  levelLabel: z.string().trim().min(1).max(32).optional(),
  streakDays: z.number().int().min(0).max(9999).optional(),
  todayFocusMinutes: z.number().int().min(0).max(1440).optional(),
  explanationStyle: ExplanationStyleSchema.optional(),
  remindersEnabled: z.boolean().optional(),
});

export const WorkspacePatchSchema = z.object({
  action: z
    .enum(["reset", "markAllNotificationsRead", "markNotificationRead"])
    .optional(),
  notificationId: z.string().min(1).optional(),
  profile: LearnerProfilePatchSchema.optional(),
});

export const CreateTodayTaskSchema = z.object({
  title: z.string().trim().min(2, "任务标题至少 2 个字").max(100),
  type: z.enum(["概念", "实战", "测评"]).default("概念"),
  durationMinutes: z.coerce.number().int().min(5).max(180).default(20),
  description: z.string().trim().max(240).default("自定义学习任务"),
  knowledgePointId: z.string().min(1).default("kp-di"),
});

export const UpdateTodayTaskSchema = z.object({
  completed: z.boolean().optional(),
  title: z.string().trim().min(2).max(100).optional(),
  durationMinutes: z.coerce.number().int().min(5).max(180).optional(),
  description: z.string().trim().max(240).optional(),
});

export const CreateMaterialsJsonSchema = z.object({
  files: z
    .array(
      z.object({
        name: z.string().trim().min(1, "文件名不能为空").max(160),
        sizeBytes: z.coerce.number().int().min(0).optional().default(145000),
        content: z.string().max(12000).optional(),
      }),
    )
    .min(1, "请至少上传一份有效资料")
    .max(6),
  llmStore: z.unknown().optional(),
});

export const UpdateMaterialSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  concepts: z.array(z.string().trim().min(1).max(40)).min(1).max(8).optional(),
  quote: z.string().trim().min(1).max(400).optional(),
  quotePage: z.string().trim().min(1).max(40).optional(),
});

export const DiagnosisPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("submit"),
    answer: z.coerce.number().int().min(0).max(10),
  }),
  z.object({
    action: z.literal("reset"),
  }),
  z.object({
    action: z.literal("analyze"),
    llmStore: z.unknown().optional(),
  }),
]);

export const TutorPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("check"),
    answer: z.coerce.number().int().min(0).max(10),
  }),
  z.object({
    action: z.literal("queue_review"),
  }),
  z.object({
    action: z.literal("reset"),
  }),
]);

export const AssessmentSubmitSchema = z.object({
  action: z.literal("submit").optional().default("submit"),
  answers: z.array(z.number().int().min(-1).max(10)),
  elapsedSeconds: z.coerce.number().min(1).max(7200).default(60),
});

export const AssessmentGenerateSchema = z.object({
  action: z.literal("generate"),
  count: z.coerce.number().int().min(2).max(6).optional().default(3),
  focusKnowledgePointId: z.string().min(1).optional(),
  llmStore: z.unknown().optional(),
});

export const AssessmentPostSchema = z.union([
  AssessmentGenerateSchema,
  AssessmentSubmitSchema,
]);

export const ChatPostSchema = z.object({
  message: z.string().trim().min(1, "消息内容不能为空").max(4000),
  view: ViewIdSchema.optional().default("today"),
  stream: z.boolean().optional().default(false),
  preferLLM: z.boolean().optional().default(false),
  workspace: z.unknown().optional(),
  llmStore: z.unknown().optional(),
});

export const ChatFeedbackPatchSchema = z.object({
  messageId: z.string().min(1, "缺少 messageId"),
  feedback: z.enum(["helpful", "inaccurate"]).nullable(),
});

export const LLMProviderTypeSchema = z.enum([
  "gateway",
  "openai-compatible",
  "openai",
  "anthropic",
  "google",
]);

export const LLMRoutingModeSchema = z.enum([
  "llm-first",
  "agent-with-fallback",
  "agent-only",
]);

export const LLMModelCreateSchema = z.object({
  name: z.string().trim().min(1, "请填写模型配置名称").max(80),
  provider: LLMProviderTypeSchema,
  modelId: z.string().trim().min(1, "请填写模型 ID").max(160),
  apiKey: z.string().optional().default(""),
  baseURL: z.string().optional().default(""),
  temperature: z.coerce.number().min(0).max(2).optional().default(0.7),
  maxOutputTokens: z.coerce.number().int().min(64).max(32768).optional().default(2048),
  systemPrompt: z.string().max(4000).optional().default(""),
  enabled: z.boolean().optional().default(true),
  setAsActive: z.boolean().optional().default(false),
});

export const LLMModelUpdateSchema = z.object({
  name: z.string().trim().min(1, "配置名称不能为空").max(80).optional(),
  provider: LLMProviderTypeSchema.optional(),
  modelId: z.string().trim().min(1, "模型 ID 不能为空").max(160).optional(),
  apiKey: z.string().optional(),
  clearApiKey: z.boolean().optional(),
  baseURL: z.string().optional(),
  temperature: z.coerce.number().min(0).max(2).optional(),
  maxOutputTokens: z.coerce.number().int().min(64).max(32768).optional(),
  systemPrompt: z.string().max(4000).optional(),
  enabled: z.boolean().optional(),
});

export const LLMRoutingPatchSchema = z.object({
  mode: LLMRoutingModeSchema.optional(),
  activeModelId: z.string().nullable().optional(),
  fallbackModelId: z.string().nullable().optional(),
});

export const LLMModelTestSchema = z.object({
  prompt: z.string().max(1000).optional(),
  config: z
    .object({
      id: z.string().optional(),
      name: z.string().optional(),
      provider: LLMProviderTypeSchema,
      modelId: z.string().trim().min(1, "模型 ID 不能为空"),
      apiKey: z.string().optional().default(""),
      baseURL: z.string().optional().default(""),
      temperature: z.coerce.number().min(0).max(2).optional().default(0.7),
      maxOutputTokens: z.coerce.number().int().min(64).max(32768).optional().default(256),
      systemPrompt: z.string().optional(),
      enabled: z.boolean().optional().default(true),
      createdAt: z.string().optional(),
      updatedAt: z.string().optional(),
    })
    .optional(),
  draft: z
    .object({
      name: z.string().optional(),
      provider: LLMProviderTypeSchema,
      modelId: z.string().trim().min(1, "模型 ID 不能为空"),
      apiKey: z.string().optional().default(""),
      baseURL: z.string().optional().default(""),
      temperature: z.coerce.number().min(0).max(2).optional().default(0.7),
      maxOutputTokens: z.coerce.number().int().min(64).max(32768).optional().default(256),
    })
    .optional(),
});

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) return "请求参数校验失败";
  const pathStr = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${pathStr}${first.message}`;
}
