export type ViewId =
  | "today"
  | "plan"
  | "diagnosis"
  | "tutor"
  | "library"
  | "assessment"
  | "report"
  | "user";

export type MasteryTone = "strong" | "weak" | "growing" | "new";
export type MasteryStatus = "已掌握" | "薄弱" | "发展中" | "未评估";

export interface LearnerProfile {
  name: string;
  avatarChar: string;
  levelLabel: string;
  streakDays: number;
  todayFocusMinutes: number;
  weeklyHoursTarget: number;
  explanationStyle: "analogy" | "code-first" | "concise";
  remindersEnabled: boolean;
}

export interface LearningGoal {
  topic: string;
  title: string;
  description: string;
  deadlineLabel: string;
  weeklyProgress: number;
  remainingTasks: number;
}

export interface TodayTask {
  id: string;
  title: string;
  type: "概念" | "实战" | "测评";
  durationMinutes: number;
  description: string;
  completed: boolean;
  knowledgePointId: string;
}

export interface PlanTask {
  id: string;
  day: number; // 1 (Mon) - 7 (Sun)
  title: string;
  tag: "复习" | "资料" | "概念" | "核心" | "练习" | "预习" | "复盘";
  durationMinutes: number;
  completed: boolean;
  locked: boolean;
  knowledgePointId?: string;
}

export interface PlanAdjustmentChange {
  kind: "added" | "moved";
  title: string;
  detail: string;
}

export interface PlanAdjustment {
  id: string;
  title: string;
  status: "pending" | "accepted" | "declined";
  reason: string;
  ruleVersion: string;
  changes: PlanAdjustmentChange[];
  addedTaskId?: string;
  updatedAt: string;
}

export interface KnowledgePoint {
  id: string;
  name: string;
  score: number;
  previousScore: number;
  confidence: number;
  status: MasteryStatus;
  tone: MasteryTone;
  note: string;
}

export interface EvidenceRecord {
  id: string;
  knowledgePointId: string;
  knowledgePointName: string;
  timeLabel: string;
  summary: string;
  detail: string;
  outcome: "pass" | "fail" | "study";
}

export interface StudyMaterial {
  id: string;
  name: string;
  format: string;
  size: string;
  pages: string;
  uploadedAt: string;
  status: "ready" | "processing";
  coverage: number;
  concepts: string[];
  quote: string;
  quotePage: string;
}

export interface AssessmentQuestion {
  id: string;
  type: "单选题" | "代码阅读" | "判断题";
  difficulty: "基础" | "进阶" | "迁移";
  knowledgePointId: string;
  prompt: string;
  options: string[];
  correct: number;
  explanation: string;
}

export interface AssessmentRecord {
  id: string;
  completedAt: string;
  score: number;
  total: number;
  elapsedSeconds: number;
  masteryDelta: number;
}

export interface AgentMessage {
  id: string;
  role: "assistant" | "user";
  body: string;
  citation?: string;
  citationMaterialId?: string;
  modelLabel?: string;
  feedback?: "helpful" | "inaccurate" | null;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  timeLabel: string;
  read: boolean;
  targetView: ViewId;
}

export interface AuditEvent {
  id: string;
  action: string;
  detail: string;
  ruleVersion: string;
  createdAt: string;
}

export interface TutorState {
  lessonTitle: string;
  knowledgePointId: string;
  understandingChecked: boolean;
  understandingAnswer: number | null;
  understandingCorrect: boolean;
  inReviewQueue: boolean;
}

export interface DiagnosisCheckState {
  submitted: boolean;
  answer: number | null;
  correct: boolean;
}

export interface WorkspaceDatabase {
  profile: LearnerProfile;
  goal: LearningGoal;
  todayTasks: TodayTask[];
  planTasks: PlanTask[];
  planAdjustment: PlanAdjustment;
  knowledgePoints: KnowledgePoint[];
  evidence: EvidenceRecord[];
  materials: StudyMaterial[];
  assessmentHistory: AssessmentRecord[];
  messages: AgentMessage[];
  notifications: NotificationItem[];
  auditEvents: AuditEvent[];
  tutor: TutorState;
  diagnosisCheck: DiagnosisCheckState;
  weeklyRhythm: number[]; // Mon-Sun focus intensity 0-100
}
