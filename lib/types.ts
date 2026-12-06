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
  explanationStyle: "analogy" | "code-first" | "concise";
  remindersEnabled: boolean;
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
  summary?: string;
  difficulty?: "基础" | "进阶" | "综合";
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

export interface AssessmentQuestionResult {
  questionId: string;
  knowledgePointId: string;
  prompt: string;
  chosen: number;
  correct: number;
  isCorrect: boolean;
  explanation: string;
}

export interface AssessmentRecord {
  id: string;
  completedAt: string;
  score: number;
  total: number;
  elapsedSeconds: number;
  masteryDelta: number;
  details?: AssessmentQuestionResult[];
}

export interface AgentMessage {
  id: string;
  role: "assistant" | "user";
  body: string;
  keyTakeaway?: string;
  followUpPrompts?: string[];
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

export interface StudyPlanDocument {
  id: string;
  name: string;
  format: string;
  size: string;
  charCount: number;
  summary: string;
  keyTopics: string[];
  difficulty: "基础" | "进阶" | "综合";
  uploadedAt: string;
  materialId?: string;
}

export interface StudyPlanTask {
  id: string;
  title: string;
  type: "概念" | "实战" | "测评" | "复盘";
  durationMinutes: number;
  deliverable: string;
  completed: boolean;
  sourceDocName?: string;
}

export interface StudyPlanStage {
  id: string;
  phaseLabel: string;
  title: string;
  goal: string;
  estimatedMinutes: number;
  topics: string[];
  tasks: StudyPlanTask[];
}

export type StudyPlanLevel = "零基础入门" | "巩固进阶" | "冲刺实战";

export interface StudyPlan {
  id: string;
  title: string;
  goal: string;
  targetDays: number;
  dailyMinutes: number;
  level: StudyPlanLevel;
  strategy: string;
  tips: string[];
  sourceDocuments: StudyPlanDocument[];
  stages: StudyPlanStage[];
  modelLabel: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceDatabase {
  profile: LearnerProfile;
  todayTasks: TodayTask[];
  knowledgePoints: KnowledgePoint[];
  evidence: EvidenceRecord[];
  materials: StudyMaterial[];
  studyPlans?: StudyPlan[];
  activeQuestions?: AssessmentQuestion[];
  assessmentHistory: AssessmentRecord[];
  messages: AgentMessage[];
  notifications: NotificationItem[];
  auditEvents: AuditEvent[];
  tutor: TutorState;
  diagnosisCheck: DiagnosisCheckState;
  weeklyRhythm: number[]; // Mon-Sun focus intensity 0-100
}
