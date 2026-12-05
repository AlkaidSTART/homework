import { generateText } from "ai";
import { NextResponse, connection } from "next/server";
import { createLanguageModel } from "@/lib/llm-provider";
import { readLLMStore, resolveCandidateModels } from "@/lib/llm-store";
import type { LLMStoreData } from "@/lib/llm-types";
import { formatZodError, TutorPostSchema } from "@/lib/schemas";
import {
  classifyMastery,
  computeOverallMastery,
  formatNowTime,
  mutateDb,
  readDb,
} from "@/lib/store";
import { computeReportData } from "@/lib/workspace-seed";

interface TutorLesson {
  knowledgePointId: string;
  title: string;
  fileName: string;
  codeSample: string;
  steps: {
    id: number;
    num: string;
    tag: string;
    title: string;
    body: string;
    highlightLines: number[];
    askPrompt: string;
  }[];
  check: {
    prompt: string;
    options: { label: string; hint: string }[];
    correct: number;
    successTitle: string;
    failTitle: string;
    explanation: string;
  };
}

const TUTOR_LESSONS: Record<string, TutorLesson> = {
  "kp-di": {
    knowledgePointId: "kp-di",
    title: "把「构造器注入」真正讲明白",
    fileName: "CoffeeConfig.java",
    codeSample: `@Configuration\npublic class CoffeeConfig {\n\n  @Bean\n  public CoffeeBean coffeeBean() {\n    return new ArabicaCoffeeBean();\n  }\n\n  @Bean\n  public CoffeeMaker coffeeMaker(CoffeeBean bean) {\n    return new CoffeeMaker(bean);\n  }\n}`,
    steps: [
      {
        id: 0,
        num: "01",
        tag: "为什么需要",
        title: "让「缺失依赖」在启动期提前暴露",
        body: "字段注入可能让对象先创建成功，直到调用方法才抛出空指针。构造器注入会在应用启动时立即失败，问题更早、更清晰。",
        highlightLines: [0, 1],
        askPrompt: "为什么字段注入容易在运行期才暴露空指针，而构造器注入不会？",
      },
      {
        id: 1,
        num: "02",
        tag: "核心判断口诀",
        title: "先问：它是必需品还是可选项？",
        body: "必需依赖优先使用构造器注入（并搭配 final 字段）；可选依赖再考虑 Setter 注入。字段注入虽然短，但隐藏了真实依赖。",
        highlightLines: [3, 4, 5],
        askPrompt: "再举两个真实业务里的例子，区分必需依赖和可选依赖",
      },
      {
        id: 2,
        num: "03",
        tag: "代码装配过程",
        title: "在 CoffeeMaker 中观察容器装配",
        body: "把 CoffeeBean 写进 CoffeeMaker 的构造参数，Spring 检测到参数后会先准备 Bean 实例，再注入构造器完成对象创建。",
        highlightLines: [8, 9, 10],
        askPrompt: "Spring 容器是如何按依赖顺序先创建 CoffeeBean 再创建 CoffeeMaker 的？",
      },
    ],
    check: {
      prompt: "如果 CoffeeMaker 的奶泡机依赖是「可选」的，哪种方式更合适？",
      options: [
        { label: "字段注入", hint: "隐藏依赖" },
        { label: "构造器注入", hint: "必需依赖" },
        { label: "Setter 注入", hint: "按需装配" },
      ],
      correct: 2,
      successTitle: "正确！你已抓住「可选」这个判断点。",
      failTitle: "可选依赖不该强制在构造时提供，应选 Setter 注入。",
      explanation: "Setter 注入允许对象先完成创建，再按需设置可选依赖。",
    },
  },
  "kp-lifecycle": {
    knowledgePointId: "kp-lifecycle",
    title: "拆解 Bean 从实例化到销毁的完整顺序",
    fileName: "LifecycleBean.java",
    codeSample: `@Component\npublic class LifecycleBean implements InitializingBean {\n\n  public LifecycleBean() {\n    // 1. 构造器实例化\n  }\n\n  @PostConstruct\n  public void init() {\n    // 2. 依赖注入完成后初始化\n  }\n\n  @Override\n  public void afterPropertiesSet() {\n    // 3. InitializingBean 回调\n  }\n}`,
    steps: [
      {
        id: 0,
        num: "01",
        tag: "实例化与注入",
        title: "先调构造器，再注入属性依赖",
        body: "Spring 容器先通过反射调用构造器创建对象实例，此时字段尚未装配；随后才完成依赖属性注入。",
        highlightLines: [3, 4, 5],
        askPrompt: "为什么在构造器里访问 @Autowired 字段会拿到 null？",
      },
      {
        id: 1,
        num: "02",
        tag: "初始化回调",
        title: "@PostConstruct 早于 InitializingBean",
        body: "依赖装配完成后，BeanPostProcessor 前置处理会触发 @PostConstruct，紧接着再执行 afterPropertiesSet。",
        highlightLines: [7, 8, 9, 10],
        askPrompt: "实际业务中 @PostConstruct 与 afterPropertiesSet 该选哪一个？",
      },
      {
        id: 2,
        num: "03",
        tag: "代理增强时机",
        title: "AOP 代理发生在初始化之后",
        body: "BeanPostProcessor 的 postProcessAfterInitialization 阶段才会为目标 Bean 生成动态代理，放进单例池。",
        highlightLines: [12, 13, 14, 15],
        askPrompt: "BeanPostProcessor 在整个生命周期里起到了什么作用？",
      },
    ],
    check: {
      prompt: "Spring Bean 在完成依赖注入之后、正式提供服务之前，最先执行的常用初始化注解是？",
      options: [
        { label: "@PreDestroy", hint: "销毁阶段" },
        { label: "@PostConstruct", hint: "初始化回调" },
        { label: "构造方法", hint: "实例化阶段" },
      ],
      correct: 1,
      successTitle: "正确！@PostConstruct 在依赖注入完成后执行。",
      failTitle: "需要区分：构造方法发生在注入前，@PreDestroy 发生在容器关闭前。",
      explanation: "执行顺序为：构造方法 -> 依赖注入 -> @PostConstruct -> afterPropertiesSet。",
    },
  },
  "kp-config": {
    knowledgePointId: "kp-config",
    title: "理清多环境配置与类型安全绑定",
    fileName: "AppMailProperties.java",
    codeSample: `@ConfigurationProperties(prefix = "app.mail")\npublic record AppMailProperties(\n  String host,\n  int port,\n  boolean enabled\n) {}`,
    steps: [
      {
        id: 0,
        num: "01",
        tag: "类型安全绑定",
        title: "用 @ConfigurationProperties 替代零散 @Value",
        body: "当配置项成组出现时，使用 @ConfigurationProperties 绑定成强类型对象，可自动完成校验与 IDE 提示。",
        highlightLines: [0, 1],
        askPrompt: "@ConfigurationProperties 和 @Value 的主要区别和适用场景是什么？",
      },
      {
        id: 1,
        num: "02",
        tag: "多环境覆盖",
        title: "Profile 文件按优先级覆盖默认配置",
        body: "application.yml 放通用默认值，application-prod.yml 仅覆盖生产差异项，命令行参数优先级最高。",
        highlightLines: [2, 3, 4],
        askPrompt: "Spring Boot 多环境配置文件的加载与覆盖优先级是怎样的？",
      },
    ],
    check: {
      prompt: "需要将一组前缀为 app.mail 的多个配置项统一注入服务类时，更推荐哪种方式？",
      options: [
        { label: "@ConfigurationProperties", hint: "成组强类型绑定" },
        { label: "手写 System.getenv", hint: "缺少校验与转换" },
        { label: "硬编码常量", hint: "无法区分环境" },
      ],
      correct: 0,
      successTitle: "准确！成组配置优先使用 @ConfigurationProperties。",
      failTitle: "成组配置建议使用 @ConfigurationProperties 进行类型安全绑定。",
      explanation: "@ConfigurationProperties 支持前缀映射、嵌套结构与 JSR-303 校验。",
    },
  },
};

function getLessonByKnowledgePoint(knowledgePointId: string): TutorLesson {
  return TUTOR_LESSONS[knowledgePointId] ?? TUTOR_LESSONS["kp-di"];
}

export async function GET() {
  await connection();
  const db = await readDb();
  const lesson = getLessonByKnowledgePoint(db.tutor.knowledgePointId);
  return NextResponse.json({
    tutor: db.tutor,
    materials: db.materials.slice(0, 2),
    lesson,
    availableTopics: Object.values(TUTOR_LESSONS).map((l) => ({
      knowledgePointId: l.knowledgePointId,
      title: l.title,
    })),
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = TutorPostSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    if (body.action === "hint") {
      const db = await readDb();
      const kp = db.knowledgePoints.find(
        (p) => p.id === (body.knowledgePointId ?? db.tutor.knowledgePointId),
      );
      const llmStore = (body.llmStore as LLMStoreData | undefined) ?? (await readLLMStore());
      const candidates = resolveCandidateModels(llmStore);

      if (candidates.length > 0 && llmStore.settings.mode !== "agent-only") {
        try {
          const candidate = candidates[0];
          const model = createLanguageModel(candidate);
          const result = await generateText({
            model,
            system:
              "你是智学伴的启发式辅导教练。只给 2 句以内的思路引导提示，严禁直接说出选项字母或最终答案。",
            prompt: `当前知识点：${kp?.name ?? "Spring Boot 依赖注入"}\n题目：${body.questionPrompt}`,
            temperature: 0.4,
            maxOutputTokens: 220,
            abortSignal: AbortSignal.timeout(15000),
          });
          const hint = result.text.trim();
          if (hint) {
            return NextResponse.json({
              hint,
              modelLabel: `${candidate.name} · ${candidate.modelId}`,
            });
          }
        } catch {
          // Fallback to deterministic hint
        }
      }

      const fallbackHint = body.questionPrompt.includes("可选")
        ? "提示：先判断这个依赖在对象创建时是否「缺了就无法工作」。如果不是必需品，想想哪种注入允许对象先实例化再按需装配。"
        : body.questionPrompt.includes("生命周期") || body.questionPrompt.includes("构造器")
          ? "提示：按照 Spring 容器装配的先后顺序思考——先准备被依赖的 Bean，还是先调用外层类的构造器？"
          : `提示：聚焦「${kp?.name ?? "依赖注入方式"}」的核心判断标准——先区分必需依赖与可选依赖，再看问题是在启动期暴露还是运行期暴露。`;

      return NextResponse.json({
        hint: fallbackHint,
        modelLabel: "内置启发式教练",
      });
    }

    const { db } = await mutateDb((draft) => {
      if (body.action === "reset") {
        draft.tutor.understandingChecked = false;
        draft.tutor.understandingAnswer = null;
        draft.tutor.understandingCorrect = false;
        return;
      }

      if (body.action === "switch_topic") {
        const lesson = getLessonByKnowledgePoint(body.knowledgePointId);
        draft.tutor.knowledgePointId = lesson.knowledgePointId;
        draft.tutor.lessonTitle = lesson.title;
        draft.tutor.understandingChecked = false;
        draft.tutor.understandingAnswer = null;
        draft.tutor.understandingCorrect = false;
        draft.tutor.inReviewQueue = false;
        return;
      }

      if (body.action === "queue_review") {
        draft.tutor.inReviewQueue = true;
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "tutor.queued_review",
          detail: `将「${draft.tutor.lessonTitle}」加入明日间隔复习队列`,
          ruleVersion: "spaced-rep-v1.1",
          createdAt: new Date().toISOString(),
        });
        return;
      }

      if (body.action === "check") {
        const targetKpId = body.knowledgePointId ?? draft.tutor.knowledgePointId ?? "kp-di";
        const lesson = getLessonByKnowledgePoint(targetKpId);
        const answer = body.answer;
        const isCorrect = answer === lesson.check.correct;
        draft.tutor.understandingChecked = true;
        draft.tutor.understandingAnswer = answer;
        draft.tutor.understandingCorrect = isCorrect;

        const kp = draft.knowledgePoints.find((p) => p.id === targetKpId);
        if (kp) {
          kp.previousScore = kp.score;
          kp.score = Math.min(100, kp.score + (isCorrect ? 5 : 1));
          kp.confidence = Math.min(98, kp.confidence + 4);
          const next = classifyMastery(kp.score);
          kp.status = next.status;
          kp.tone = next.tone;
        }

        draft.evidence.unshift({
          id: `ev-${Date.now()}`,
          knowledgePointId: kp?.id ?? targetKpId,
          knowledgePointName: kp?.name ?? "依赖注入方式",
          timeLabel: `今天 ${formatNowTime()}`,
          summary: isCorrect ? "辅导理解检查通过" : "辅导理解检查已记录",
          detail: isCorrect
            ? `准确完成「${lesson.title}」随堂理解检查，已计入掌握证据。`
            : `在「${lesson.title}」随堂理解检查中存在偏差，系统已提供针对性解释。`,
          outcome: isCorrect ? "pass" : "study",
        });
      }
    });

    return NextResponse.json({
      tutor: db.tutor,
      lesson: getLessonByKnowledgePoint(db.tutor.knowledgePointId),
      overallMastery: computeOverallMastery(db.knowledgePoints),
      knowledgePoints: db.knowledgePoints,
      evidence: db.evidence,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
    });
  } catch {
    return NextResponse.json({ error: "辅导请求处理失败" }, { status: 400 });
  }
}
