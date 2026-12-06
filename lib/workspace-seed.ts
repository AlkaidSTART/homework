import type {
  AssessmentQuestion,
  KnowledgePoint,
  MasteryStatus,
  MasteryTone,
  WorkspaceDatabase,
} from "./types";

export const ASSESSMENT_QUESTIONS: AssessmentQuestion[] = [];

export const DIAGNOSIS_QUICK_CHECK: {
  id: string;
  knowledgePointId: string;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
} | null = null;

export function createSeedDatabase(): WorkspaceDatabase {
  return {
    profile: {
      name: "学习者",
      avatarChar: "学",
      levelLabel: "未设置",
      streakDays: 0,
      todayFocusMinutes: 0,
      explanationStyle: "analogy",
      remindersEnabled: true,
    },
    todayTasks: [],
    knowledgePoints: [],
    evidence: [],
    materials: [],
    studyPlans: [],
    activeQuestions: [],
    assessmentHistory: [],
    messages: [],
    notifications: [],
    auditEvents: [],
    tutor: {
      lessonTitle: "",
      knowledgePointId: "",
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
    weeklyRhythm: [0, 0, 0, 0, 0, 0, 0],
  };
}

export function classifyMastery(score: number): {
  status: MasteryStatus;
  tone: MasteryTone;
} {
  if (score <= 0) return { status: "未评估", tone: "new" };
  if (score >= 75) return { status: "已掌握", tone: "strong" };
  if (score >= 60) return { status: "发展中", tone: "growing" };
  return { status: "薄弱", tone: "weak" };
}

export function computeOverallMastery(points: KnowledgePoint[]): number {
  const evaluated = points.filter((p) => p.score > 0);
  if (!evaluated.length) return 0;
  return Math.round(
    evaluated.reduce((sum, p) => sum + p.score, 0) / evaluated.length,
  );
}

export function formatNowTime(): string {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export function extractConceptsFromFilename(name: string): {
  concepts: string[];
  quote: string;
  quotePage: string;
} {
  const baseName = name.replace(/\.[^.]+$/, "").trim();
  return {
    concepts: baseName ? [baseName.slice(0, 24)] : [],
    quote: "",
    quotePage: "",
  };
}

export function computeReportData(db: WorkspaceDatabase) {
  const totalTasks = db.todayTasks.length;
  const completedTasks = db.todayTasks.filter((t) => t.completed).length;
  const completionRate =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const overallMastery = computeOverallMastery(db.knowledgePoints);
  const previousEvaluated = db.knowledgePoints.filter((p) => p.previousScore > 0);
  const previousOverall = previousEvaluated.length
    ? Math.round(
        previousEvaluated.reduce((sum, p) => sum + p.previousScore, 0) /
          previousEvaluated.length,
      )
    : 0;
  const masteryDelta = previousOverall > 0 ? overallMastery - previousOverall : 0;

  const totalMinutes = db.profile.todayFocusMinutes;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const trendPoints =
    overallMastery > 0 || db.assessmentHistory.length > 0
      ? [
          ...(previousOverall > 0
            ? [{ label: "前期", value: previousOverall, note: "历史基线" }]
            : []),
          {
            label: "今天",
            value: overallMastery,
            note: `当前掌握度 ${overallMastery}`,
            active: true,
          },
        ]
      : [];

  return {
    hours,
    minutes,
    completionRate,
    completedTasks,
    totalTasks,
    overallMastery,
    masteryDelta,
    streakDays: db.profile.streakDays,
    trendPoints,
    knowledgeComparison: db.knowledgePoints.filter((p) => p.score > 0),
    auditCount: db.auditEvents.length,
  };
}
