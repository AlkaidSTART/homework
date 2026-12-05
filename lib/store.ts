import { promises as fs } from "node:fs";
import path from "node:path";
import type {
  AssessmentQuestion,
  KnowledgePoint,
  MasteryStatus,
  MasteryTone,
  WorkspaceDatabase,
} from "./types";

const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "zhixueban-db.json");

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [
  {
    id: "q-di-1",
    type: "单选题",
    difficulty: "基础",
    knowledgePointId: "kp-di",
    prompt: "在 Spring Boot 中，如果一个 Bean 的所有依赖都是必需的，最推荐的注入方式是？",
    options: ["字段注入", "构造器注入", "Setter 注入", "接口注入"],
    correct: 1,
    explanation:
      "构造器注入会让必需依赖在对象创建时就明确出现，缺失时应用会尽早失败，也更方便单元测试与不可变字段（final）声明。",
  },
  {
    id: "q-di-2",
    type: "单选题",
    difficulty: "进阶",
    knowledgePointId: "kp-di",
    prompt: "某个 Bean 的缓存组件不是必需依赖，即使缓存不可用也应该允许应用启动。哪种方式更合适？",
    options: ["构造器注入", "字段注入", "Setter 注入", "静态注入"],
    correct: 2,
    explanation:
      "可选依赖更适合 Setter 注入（或 ObjectProvider），它允许对象先完成实例化，再按需装配依赖。",
  },
  {
    id: "q-di-3",
    type: "代码阅读",
    difficulty: "迁移",
    knowledgePointId: "kp-lifecycle",
    prompt: "CoffeeMaker 的构造器只接收一个 CoffeeBean 参数。Spring 创建该 Bean 时最可能发生什么？",
    options: [
      "先创建 CoffeeMaker，之后再注入",
      "先准备 CoffeeBean，再调用构造器",
      "抛出空指针异常",
      "跳过构造器直接实例化",
    ],
    correct: 1,
    explanation:
      "Spring 容器会先解析构造器参数依赖，从容器中准备好 CoffeeBean 实例，随后调用构造器完成 CoffeeMaker 的创建。",
  },
];

export const DIAGNOSIS_QUICK_CHECK = {
  id: "diag-q-1",
  knowledgePointId: "kp-di",
  prompt: "如果一个类必须依赖另一个 Bean 才能正常工作，下面哪种注入方式更合适？",
  options: ["字段注入", "构造器注入", "Setter 注入", "方法注入"],
  correct: 1,
  explanation: "构造器会强制在对象创建时提供必需依赖，避免运行期才暴露空指针，也让单元测试无需反射即可完成。",
};

export function createSeedDatabase(): WorkspaceDatabase {
  const now = new Date().toISOString();
  return {
    profile: {
      name: "林一凡",
      avatarChar: "林",
      levelLabel: "Java 进阶中",
      streakDays: 12,
      todayFocusMinutes: 26,
      weeklyHoursTarget: 5,
      explanationStyle: "analogy",
      remindersEnabled: true,
    },
    goal: {
      topic: "Java & Spring Boot",
      title: "完成依赖注入与 Bean 生命周期",
      description: "每周投入 5 小时，两周内看懂公司项目的 Controller 与 Service 装配链路。",
      deadlineLabel: "12月18日",
      weeklyProgress: 68,
      remainingTasks: 2,
    },
    todayTasks: [
      {
        id: "t1",
        title: "理解 IoC 与 DI 的核心区别",
        type: "概念",
        durationMinutes: 12,
        description: "用咖啡店类比建立第一层直觉",
        completed: true,
        knowledgePointId: "kp-ioc",
      },
      {
        id: "t2",
        title: "动手实现三种依赖注入方式",
        type: "实战",
        durationMinutes: 18,
        description: "在同一个 Spring Boot 项目中对比构造器、Setter 与字段注入",
        completed: false,
        knowledgePointId: "kp-di",
      },
      {
        id: "t3",
        title: "完成 3 道针对性迁移测评",
        type: "测评",
        durationMinutes: 12,
        description: "根据错因即时更新掌握度并重排明日计划",
        completed: false,
        knowledgePointId: "kp-di",
      },
    ],
    planTasks: [
      { id: "p1", day: 2, title: "Java 注解与反射回顾", tag: "复习", durationMinutes: 20, completed: true, locked: false, knowledgePointId: "kp-ioc" },
      { id: "p2", day: 2, title: "阅读 Spring IoC 容器基础", tag: "资料", durationMinutes: 25, completed: true, locked: false, knowledgePointId: "kp-ioc" },
      { id: "p3", day: 4, title: "Bean 的定义与作用域", tag: "概念", durationMinutes: 20, completed: true, locked: false, knowledgePointId: "kp-lifecycle" },
      { id: "p4", day: 5, title: "依赖注入：从 IoC 到三种注入方式", tag: "核心", durationMinutes: 25, completed: true, locked: false, knowledgePointId: "kp-di" },
      { id: "p5", day: 5, title: "阅读《Spring 实战》3.1–3.2", tag: "资料", durationMinutes: 15, completed: false, locked: true, knowledgePointId: "kp-di" },
      { id: "p6", day: 5, title: "3 道依赖注入自适应测题", tag: "练习", durationMinutes: 15, completed: false, locked: false, knowledgePointId: "kp-di" },
      { id: "p7", day: 6, title: "Bean 生命周期与作用域", tag: "预习", durationMinutes: 30, completed: false, locked: false, knowledgePointId: "kp-lifecycle" },
      { id: "p8", day: 6, title: "构造器注入迁移练习", tag: "练习", durationMinutes: 20, completed: false, locked: false, knowledgePointId: "kp-di" },
      { id: "p9", day: 7, title: "周复盘：绘制 Spring 装配知识地图", tag: "复盘", durationMinutes: 20, completed: false, locked: false, knowledgePointId: "kp-config" },
    ],
    planAdjustment: {
      id: "adj-1",
      title: "补一个迁移练习",
      status: "pending",
      reason: "依赖方式选择题连续 2 次未达标，触发先修与迁移补救规则。",
      ruleVersion: "planner-rule-v1.4",
      changes: [
        { kind: "added", title: "构造器注入迁移练习", detail: "周六 · 20 分钟 · 未锁定槽位" },
        { kind: "moved", title: "Bean 生命周期预习", detail: "顺延至周日 · 保留原任务与依赖" },
      ],
      updatedAt: now,
    },
    knowledgePoints: [
      { id: "kp-ioc", name: "IoC 容器", score: 78, previousScore: 66, confidence: 88, status: "已掌握", tone: "strong", note: "3 次不同题型均通过，概念稳定" },
      { id: "kp-di", name: "依赖注入方式", score: 54, previousScore: 48, confidence: 82, status: "薄弱", tone: "weak", note: "注入方式判断题错误 2 次，需区分必需/可选" },
      { id: "kp-lifecycle", name: "Bean 生命周期", score: 42, previousScore: 38, confidence: 64, status: "薄弱", tone: "weak", note: "尚未完成实际代码初始化顺序验证" },
      { id: "kp-config", name: "配置管理", score: 68, previousScore: 62, confidence: 76, status: "发展中", tone: "growing", note: "基础题正确，多环境配置迁移不稳定" },
      { id: "kp-aop", name: "AOP 基础", score: 0, previousScore: 0, confidence: 20, status: "未评估", tone: "new", note: "完成依赖注入与生命周期后解锁" },
    ],
    evidence: [
      {
        id: "ev-1",
        knowledgePointId: "kp-di",
        knowledgePointName: "依赖注入方式",
        timeLabel: "今天 09:18",
        summary: "迁移题未通过",
        detail: "「可选依赖应优先使用构造器注入」——你选择了“正确”，停留犹豫 18s。",
        outcome: "fail",
      },
      {
        id: "ev-2",
        knowledgePointId: "kp-di",
        knowledgePointName: "依赖注入方式",
        timeLabel: "昨天 20:42",
        summary: "概念题未通过",
        detail: "混淆了 @Autowired 字段注入与构造器注入在单元测试中的可测性差异。",
        outcome: "fail",
      },
      {
        id: "ev-3",
        knowledgePointId: "kp-ioc",
        knowledgePointName: "IoC 容器",
        timeLabel: "前天 19:10",
        summary: "讲解任务完成",
        detail: "完成 IoC 容器控制反转类比讲解，并通过 2 道理解检查。",
        outcome: "study",
      },
    ],
    materials: [
      {
        id: "mat-1",
        name: "Spring 实战 · 第 3 章.pdf",
        format: "PDF",
        size: "4.2 MB",
        pages: "48 页",
        uploadedAt: "今天 08:56",
        status: "ready",
        coverage: 92,
        concepts: ["IoC 容器", "依赖注入", "构造器注入", "Bean 生命周期"],
        quote: "Constructor-based dependency injection is recommended for mandatory dependencies as it enforces strong dependencies and enables immutability.",
        quotePage: "P. 42",
      },
      {
        id: "mat-2",
        name: "课堂讲义 03 - IoC 与 DI.docx",
        format: "DOCX",
        size: "1.1 MB",
        pages: "12 页",
        uploadedAt: "昨天 19:16",
        status: "ready",
        coverage: 88,
        concepts: ["控制反转", "依赖查找", "依赖注入方式"],
        quote: "当一个组件离开某个依赖就无法正常工作时，应将该依赖显式写入构造方法签名中。",
        quotePage: "P. 07",
      },
      {
        id: "mat-3",
        name: "Spring 官方文档摘录.md",
        format: "MD",
        size: "86 KB",
        pages: "9 段",
        uploadedAt: "12月2日",
        status: "ready",
        coverage: 85,
        concepts: ["ApplicationContext", "BeanFactory", "BeanPostProcessor"],
        quote: "The Spring team generally advocates constructor injection, as it lets you implement application components as immutable objects.",
        quotePage: "§ 1.4.1",
      },
    ],
    assessmentHistory: [
      {
        id: "asm-0",
        completedAt: "昨天 20:42",
        score: 2,
        total: 3,
        elapsedSeconds: 265,
        masteryDelta: 4,
      },
    ],
    messages: [
      {
        id: "msg-1",
        role: "assistant",
        body: "早上好，林同学。我看过你昨天的练习：注入方式的选择题错了 2 道。今天先不背概念，我们用一段真实代码把依赖注入弄明白，好吗？",
        createdAt: "09:40",
      },
      {
        id: "msg-2",
        role: "user",
        body: "好，为什么更推荐构造器注入？",
        createdAt: "09:41",
      },
      {
        id: "msg-3",
        role: "assistant",
        body: "因为构造器注入把「必需依赖」变成了对象创建的前提：依赖缺失时，应用会立即失败，而不是等到调用方法时才出现空指针。\n\n它还让依赖关系清晰可见，并支持将字段声明为 final，单元测试时直接 new 对象传入 Mock 即可，无需启动 Spring 容器。",
        citation: "《Spring 实战》第 3 章 · P.42",
        citationMaterialId: "mat-1",
        feedback: null,
        createdAt: "09:42",
      },
    ],
    notifications: [
      {
        id: "noti-1",
        title: "今日计划已生成补救建议",
        body: "基于昨天 2 道注入方式错题，AI 建议明天插入 20 分钟构造器注入迁移练习。",
        timeLabel: "18 分钟前",
        read: false,
        targetView: "plan",
      },
      {
        id: "noti-2",
        title: "资料解析完成 · 4 个知识点已映射",
        body: "《Spring 实战 · 第 3 章.pdf》已完成索引，可在答疑中直接引用原文。",
        timeLabel: "1 小时前",
        read: false,
        targetView: "library",
      },
    ],
    auditEvents: [
      {
        id: "aud-1",
        action: "plan.suggestion_created",
        detail: "连续 2 次注入方式未达标，生成补救建议 adj-1",
        ruleVersion: "planner-rule-v1.4",
        createdAt: now,
      },
    ],
    tutor: {
      lessonTitle: "把「构造器注入」真正讲明白",
      knowledgePointId: "kp-di",
      understandingChecked: false,
      understandingAnswer: null,
      understandingCorrect: false,
      inReviewQueue: false,
    },
    diagnosisCheck: {
      submitted: false,
      answer: null,
      correct: false,
    },
    weeklyRhythm: [42, 68, 36, 82, 58, 24, 16],
  };
}

// Keep an in-memory cache + file persistence so writes survive reloads cleanly.
let memoryFallback: WorkspaceDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function classifyMastery(score: number): { status: MasteryStatus; tone: MasteryTone } {
  if (score <= 0) return { status: "未评估", tone: "new" };
  if (score >= 75) return { status: "已掌握", tone: "strong" };
  if (score >= 60) return { status: "发展中", tone: "growing" };
  return { status: "薄弱", tone: "weak" };
}

export function recalcGoalProgress(db: WorkspaceDatabase): void {
  const total = db.planTasks.length;
  const done = db.planTasks.filter((t) => t.completed).length;
  const todayRemaining = db.todayTasks.filter((t) => !t.completed).length;
  db.goal.weeklyProgress = total > 0 ? Math.min(100, Math.round((done / total) * 100) + 24) : 0;
  db.goal.weeklyProgress = Math.min(100, Math.max(12, db.goal.weeklyProgress));
  db.goal.remainingTasks = todayRemaining;
}

export function computeOverallMastery(points: KnowledgePoint[]): number {
  const evaluated = points.filter((p) => p.score > 0);
  if (!evaluated.length) return 0;
  return Math.round(evaluated.reduce((sum, p) => sum + p.score, 0) / evaluated.length);
}

export async function readDb(): Promise<WorkspaceDatabase> {
  if (memoryFallback) {
    return structuredClone(memoryFallback);
  }
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as WorkspaceDatabase;
    memoryFallback = parsed;
    return structuredClone(parsed);
  } catch {
    const seed = createSeedDatabase();
    memoryFallback = seed;
    await persistDb(seed);
    return structuredClone(seed);
  }
}

async function persistDb(db: WorkspaceDatabase): Promise<void> {
  memoryFallback = structuredClone(db);
  writeQueue = writeQueue.then(async () => {
    try {
      await fs.mkdir(DATA_DIR, { recursive: true });
      const tmp = `${DB_FILE}.tmp`;
      await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
      await fs.rename(tmp, DB_FILE);
    } catch {
      // Fallback gracefully to in-memory if filesystem is read-only
    }
  });
  await writeQueue;
}

export async function mutateDb<T>(
  mutator: (db: WorkspaceDatabase) => T | Promise<T>,
): Promise<{ db: WorkspaceDatabase; result: T }> {
  const db = await readDb();
  const result = await mutator(db);
  recalcGoalProgress(db);
  await persistDb(db);
  return { db, result };
}

export async function resetDb(): Promise<WorkspaceDatabase> {
  const seed = createSeedDatabase();
  await persistDb(seed);
  return structuredClone(seed);
}

export function formatNowTime(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}
