"use client";

import { create } from "zustand";
import type { ReportData } from "@/app/components/views/learning-views";
import { loadLLMStoreFull } from "@/lib/llm-service";
import type {
  DiagnosisReportOutput,
  ReportInsightsOutput,
  TutorHintOutput,
} from "@/lib/schemas/learning";
import type {
  AgentMessage,
  AssessmentQuestion,
  LearnerProfile,
  StudyPlan,
  StudyPlanLevel,
  ViewId,
  WorkspaceDatabase,
} from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";
import { loadWorkspaceSnapshot } from "@/lib/workspace-service";
import { useUIStore } from "./use-ui-store";

interface WorkspaceState {
  db: WorkspaceDatabase | null;
  overallMastery: number;
  questions: AssessmentQuestion[];
  report: ReportData | null;
  loading: boolean;
  error: string | null;
  isStreaming: boolean;
  humanAuthToken: string | null;
  humanAuthExpiresAt: number | null;
  humanChallengeOpen: boolean;
  pendingChatRequest: { raw: string; view?: ViewId } | null;
  diagnosisAnalysis: { data: DiagnosisReportOutput; modelLabel: string } | null;
  diagnosisAnalyzing: boolean;
  reportInsights: { data: ReportInsightsOutput; modelLabel: string } | null;
  reportAnalyzing: boolean;
  tutorHint: { data: TutorHintOutput; modelLabel: string } | null;
  tutorHintLoading: boolean;
  assessmentGenerating: boolean;
  assessmentFocusSummary: string | null;
  assessmentModelLabel: string | null;
  reanalyzingMaterialId: string | null;
  replanningPlanId: string | null;

  hydrate: () => Promise<void>;
  refreshReport: () => Promise<void>;
  runDiagnosisAnalysis: () => Promise<void>;
  generateReportInsights: () => Promise<void>;
  requestTutorHint: (questionPrompt: string, knowledgePointId?: string) => Promise<void>;
  generateAdaptiveAssessment: (count?: number, focusKnowledgePointId?: string) => Promise<void>;
  reanalyzeMaterial: (id: string) => Promise<void>;
  replanStudyPlan: (planId: string, reason?: string) => Promise<void>;
  toggleTodayTask: (taskId: string, nextCompleted: boolean) => Promise<void>;
  submitQuickCheck: (answer: number) => Promise<void>;
  submitTutorCheck: (answer: number) => Promise<void>;
  queueTutorReview: () => Promise<void>;
  uploadMaterials: (files: FileList | File[]) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  generateStudyPlan: (payload: {
    files: File[];
    materialIds: string[];
    goal: string;
    targetDays: number;
    dailyMinutes: number;
    level: StudyPlanLevel;
  }) => Promise<StudyPlan | null>;
  toggleStudyPlanTask: (
    planId: string,
    stageId: string,
    taskId: string,
    completed: boolean,
  ) => Promise<void>;
  syncPlanStageToToday: (planId: string, stageId: string) => Promise<void>;
  deleteStudyPlan: (planId: string) => Promise<void>;
  completeAssessment: (
    answers: number[],
    elapsedSeconds: number,
  ) => Promise<{ masteryDelta: number } | null>;
  sendChatMessage: (raw: string, view?: ViewId) => Promise<void>;
  openHumanChallenge: () => void;
  completeHumanVerification: (token: string, expiresAt: number) => void;
  cancelHumanVerification: () => void;
  resetHumanVerification: () => void;
  submitChatFeedback: (
    messageId: string,
    feedback: "helpful" | "inaccurate",
  ) => Promise<void>;
  clearChat: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  saveSettings: (payload: {
    profile: Partial<LearnerProfile>;
  }) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  db: null,
  overallMastery: 62,
  questions: [],
  report: null,
  loading: true,
  error: null,
  isStreaming: false,
  humanAuthToken: null,
  humanAuthExpiresAt: null,
  humanChallengeOpen: false,
  pendingChatRequest: null,
  diagnosisAnalysis: null,
  diagnosisAnalyzing: false,
  reportInsights: null,
  reportAnalyzing: false,
  tutorHint: null,
  tutorHintLoading: false,
  assessmentGenerating: false,
  assessmentFocusSummary: null,
  assessmentModelLabel: null,
  reanalyzingMaterialId: null,
  replanningPlanId: null,

  hydrate: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch("/api/workspace", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as WorkspaceDatabase & {
          overallMastery: number;
          questions: AssessmentQuestion[];
          report: ReportData;
        };
        const { overallMastery, questions, report, ...db } = data;
        set({
          db: { ...db, studyPlans: db.studyPlans ?? [] },
          overallMastery,
          questions,
          report,
          loading: false,
        });

        const ui = useUIStore.getState();
        if (!ui.selectedMaterialId && db.materials[0]?.id) {
          ui.setSelectedMaterialId(db.materials[0].id);
        }
        return;
      }

      // Offline fallback to IndexedDB
      const snapshot = await loadWorkspaceSnapshot();
      set({
        db: snapshot.db,
        overallMastery: snapshot.overallMastery,
        questions: snapshot.questions,
        report: snapshot.report,
        loading: false,
      });

      const ui = useUIStore.getState();
      if (!ui.selectedMaterialId && snapshot.db.materials[0]?.id) {
        ui.setSelectedMaterialId(snapshot.db.materials[0].id);
      }
    } catch (err) {
      try {
        const snapshot = await loadWorkspaceSnapshot();
        set({
          db: snapshot.db,
          overallMastery: snapshot.overallMastery,
          questions: snapshot.questions,
          report: snapshot.report,
          loading: false,
        });
      } catch {
        set({
          loading: false,
          error: err instanceof Error ? err.message : "加载工作台失败",
        });
      }
    }
  },

  refreshReport: async () => {
    try {
      const res = await fetch("/api/report", { cache: "no-store" });
      if (res.ok) {
        const report = (await res.json()) as ReportData;
        set({ report });
        return;
      }
    } catch {
      // Fallback to local computation
    }
    const currentDb = get().db;
    if (!currentDb) return;
    set({ report: computeReportData(currentDb) });
  },

  runDiagnosisAnalysis: async () => {
    set({ diagnosisAnalyzing: true });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch("/api/diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "analyze", llmStore }),
      });
      const data = await res.json();
      if (!res.ok || !data.analysis) {
        useUIStore.getState().notify(data.error ?? "生成诊断分析失败");
        return;
      }
      set({
        diagnosisAnalysis: {
          data: data.analysis as DiagnosisReportOutput,
          modelLabel: data.modelLabel ?? "结构化诊断引擎",
        },
      });
      useUIStore.getState().notify("已完成结构化学习诊断分析");
    } catch {
      useUIStore.getState().notify("网络异常，诊断分析失败");
    } finally {
      set({ diagnosisAnalyzing: false });
    }
  },

  generateReportInsights: async () => {
    set({ reportAnalyzing: true });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch("/api/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ llmStore }),
      });
      const data = await res.json();
      if (!res.ok || !data.insights) {
        useUIStore.getState().notify(data.error ?? "生成周报深度解读失败");
        return;
      }
      set({
        report: data.report ?? get().report,
        reportInsights: {
          data: data.insights as ReportInsightsOutput,
          modelLabel: data.modelLabel ?? "周报解读引擎",
        },
      });
      useUIStore.getState().notify("已生成结构化周报深度解读");
    } catch {
      useUIStore.getState().notify("网络异常，生成周报解读失败");
    } finally {
      set({ reportAnalyzing: false });
    }
  },

  requestTutorHint: async (questionPrompt, knowledgePointId) => {
    set({ tutorHintLoading: true });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "hint",
          questionPrompt,
          knowledgePointId,
          llmStore,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.hintData) {
        useUIStore.getState().notify(data.error ?? "获取启发提示失败");
        return;
      }
      set({
        tutorHint: {
          data: data.hintData as TutorHintOutput,
          modelLabel: data.modelLabel ?? "启发式辅导教练",
        },
      });
    } catch {
      useUIStore.getState().notify("网络异常，获取启发提示失败");
    } finally {
      set({ tutorHintLoading: false });
    }
  },

  generateAdaptiveAssessment: async (count = 3, focusKnowledgePointId) => {
    set({ assessmentGenerating: true });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch("/api/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate",
          count,
          focusKnowledgePointId,
          llmStore,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.questions)) {
        useUIStore.getState().notify(data.error ?? "生成自适应测评失败");
        return;
      }
      set({
        questions: data.questions as AssessmentQuestion[],
        assessmentFocusSummary: data.focusSummary ?? null,
        assessmentModelLabel: data.modelLabel ?? null,
      });
      useUIStore.getState().notify(`已按 Schema 生成 ${data.questions.length} 道自适应测评题`);
    } catch {
      useUIStore.getState().notify("网络异常，生成测评题目失败");
    } finally {
      set({ assessmentGenerating: false });
    }
  },

  reanalyzeMaterial: async (id) => {
    set({ reanalyzingMaterialId: id });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch(`/api/materials/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reanalyze", llmStore }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "重新解析资料失败");
        return;
      }
      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                materials: data.materials ?? state.db.materials,
              },
            }
          : state,
      );
      useUIStore.getState().notify("已通过 Skill 重新索引资料并更新摘要");
    } catch {
      useUIStore.getState().notify("网络异常，重新解析资料失败");
    } finally {
      set({ reanalyzingMaterialId: null });
    }
  },

  replanStudyPlan: async (planId, reason) => {
    set({ replanningPlanId: planId });
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const res = await fetch(`/api/study-plan/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "replan", reason, llmStore }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "动态重规划失败");
        return;
      }
      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                studyPlans: data.studyPlans ?? state.db.studyPlans,
                auditEvents: data.auditEvents ?? state.db.auditEvents,
              },
            }
          : state,
      );
      useUIStore.getState().notify("已结合薄弱点完成结构化动态重规划");
    } catch {
      useUIStore.getState().notify("网络异常，动态重规划失败");
    } finally {
      set({ replanningPlanId: null });
    }
  },

  toggleTodayTask: async (taskId, nextCompleted) => {
    try {
      const res = await fetch(`/api/tasks/${taskId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ completed: nextCompleted }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "更新任务状态失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                todayTasks: data.todayTasks ?? state.db.todayTasks,
                profile: data.profile ?? state.db.profile,
                weeklyRhythm: data.weeklyRhythm ?? state.db.weeklyRhythm,
              },
              report: data.report ?? state.report,
            }
          : state,
      );
      useUIStore
        .getState()
        .notify(nextCompleted ? "已完成今日任务，专注时长已同步" : "已恢复任务为未完成");
    } catch {
      useUIStore.getState().notify("网络异常，更新任务状态失败");
    }
  },

  submitQuickCheck: async (answer) => {
    try {
      const res = await fetch("/api/diagnosis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", answer }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "提交诊断检查失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                knowledgePoints: data.knowledgePoints ?? state.db.knowledgePoints,
                evidence: data.evidence ?? state.db.evidence,
                diagnosisCheck: data.diagnosisCheck ?? state.db.diagnosisCheck,
              },
              overallMastery: data.overallMastery ?? state.overallMastery,
              report: data.report ?? state.report,
            }
          : state,
      );
      useUIStore
        .getState()
        .notify(
          data.diagnosisCheck?.correct
            ? "判断正确，掌握度与置信度已更新"
            : "已记录错因并刷新诊断证据",
        );
    } catch {
      useUIStore.getState().notify("网络异常，提交诊断检查失败");
    }
  },

  submitTutorCheck: async (answer) => {
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check", answer }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "提交理解检查失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                tutor: data.tutor ?? state.db.tutor,
                knowledgePoints: data.knowledgePoints ?? state.db.knowledgePoints,
                evidence: data.evidence ?? state.db.evidence,
              },
              overallMastery: data.overallMastery ?? state.overallMastery,
              report: data.report ?? state.report,
            }
          : state,
      );
      useUIStore
        .getState()
        .notify(
          data.tutor?.understandingCorrect
            ? "理解检查通过，已写入掌握证据"
            : "已记录作答并提供针对性解析",
        );
    } catch {
      useUIStore.getState().notify("网络异常，提交理解检查失败");
    }
  },

  queueTutorReview: async () => {
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "queue_review" }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "加入复习队列失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                tutor: data.tutor ?? state.db.tutor,
                auditEvents: data.auditEvents ?? state.db.auditEvents,
              },
            }
          : state,
      );
      useUIStore.getState().notify("已加入明日间隔复习队列");
    } catch {
      useUIStore.getState().notify("网络异常，加入复习队列失败");
    }
  },

  uploadMaterials: async (files) => {
    const list = Array.from(files).filter((f) => f.name?.trim());
    if (!list.length) {
      useUIStore.getState().notify("请至少上传一份有效资料");
      return;
    }

    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const formData = new FormData();
      list.slice(0, 4).forEach((file) => formData.append("files", file));
      if (llmStore) {
        formData.append("llmStore", JSON.stringify(llmStore));
      }

      const res = await fetch("/api/materials", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "资料解析失败，请稍后重试");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                materials: data.materials ?? state.db.materials,
                notifications: data.notifications ?? state.db.notifications,
              },
            }
          : state,
      );
      if (data.created?.[0]?.id) {
        useUIStore.getState().setSelectedMaterialId(data.created[0].id);
      }
      useUIStore
        .getState()
        .notify(`已解析 ${data.created?.length ?? list.length} 份学习资料并建立引用索引`);
    } catch {
      useUIStore.getState().notify("网络异常，资料上传失败");
    }
  },

  deleteMaterial: async (id) => {
    try {
      const res = await fetch(`/api/materials/${id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "删除资料失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                materials: data.materials ?? state.db.materials,
              },
            }
          : state,
      );
      const ui = useUIStore.getState();
      if (ui.selectedMaterialId === id) {
        ui.setSelectedMaterialId(data.materials?.[0]?.id ?? "");
      }
      ui.notify("已删除资料并移除索引");
    } catch {
      useUIStore.getState().notify("网络异常，删除资料失败");
    }
  },

  generateStudyPlan: async ({ files, materialIds, goal, targetDays, dailyMinutes, level }) => {
    try {
      const llmStore = await loadLLMStoreFull().catch(() => null);
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      if (materialIds.length > 0) {
        formData.append("materialIds", JSON.stringify(materialIds));
      }
      if (goal.trim()) {
        formData.append("goal", goal.trim());
      }
      formData.append("targetDays", String(targetDays));
      formData.append("dailyMinutes", String(dailyMinutes));
      formData.append("level", level);
      if (llmStore) {
        formData.append("llmStore", JSON.stringify(llmStore));
      }

      const res = await fetch("/api/study-plan", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "生成学习计划失败，请稍后重试");
        return null;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                studyPlans: data.studyPlans ?? state.db.studyPlans,
                materials: data.materials ?? state.db.materials,
                notifications: data.notifications ?? state.db.notifications,
              },
            }
          : state,
      );
      useUIStore.getState().notify("AI 已按 Schema 规范解析文档并生成学习计划");
      return (data.plan as StudyPlan) ?? null;
    } catch {
      useUIStore.getState().notify("网络异常，生成学习计划失败");
      return null;
    }
  },

  toggleStudyPlanTask: async (planId, stageId, taskId, completed) => {
    const res = await fetch(`/api/study-plan/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "toggleTask", stageId, taskId, completed }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "更新任务状态失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              studyPlans: data.studyPlans ?? state.db.studyPlans,
            },
          }
        : state,
    );
    useUIStore.getState().notify(completed ? "已完成计划任务" : "已恢复任务为待完成");
  },

  syncPlanStageToToday: async (planId, stageId) => {
    const res = await fetch(`/api/study-plan/${planId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "syncToToday", stageId }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "导入今日学习失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              studyPlans: data.studyPlans ?? state.db.studyPlans,
              todayTasks: data.todayTasks ?? state.db.todayTasks,
            },
            report: data.report ?? state.report,
          }
        : state,
    );
    useUIStore.getState().notify(`已将该阶段 ${data.syncedCount ?? ""} 项任务导入「今日学习」`);
  },

  deleteStudyPlan: async (planId) => {
    const res = await fetch(`/api/study-plan/${planId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "删除学习计划失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              studyPlans: data.studyPlans ?? state.db.studyPlans,
            },
          }
        : state,
    );
    useUIStore.getState().notify("已删除该学习计划");
  },

  completeAssessment: async (answers, elapsedSeconds) => {
    try {
      const res = await fetch("/api/assessment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "submit", answers, elapsedSeconds }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "提交测评失败");
        return null;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                assessmentHistory: data.assessmentHistory ?? state.db.assessmentHistory,
                knowledgePoints: data.knowledgePoints ?? state.db.knowledgePoints,
                evidence: data.evidence ?? state.db.evidence,
                todayTasks: data.todayTasks ?? state.db.todayTasks,
                profile: data.profile ?? state.db.profile,
                auditEvents: data.auditEvents ?? state.db.auditEvents,
              },
              overallMastery: data.overallMastery ?? state.overallMastery,
              report: data.report ?? state.report,
            }
          : state,
      );
      const masteryDelta = Number(data.masteryDelta ?? 0);
      useUIStore.getState().notify(`测评已完成，掌握度 +${masteryDelta}%`);
      return { masteryDelta };
    } catch {
      useUIStore.getState().notify("网络异常，测评提交失败");
      return null;
    }
  },

  openHumanChallenge: () => {
    set({ humanChallengeOpen: true });
  },

  completeHumanVerification: (token, expiresAt) => {
    const pending = get().pendingChatRequest;
    set({
      humanAuthToken: token,
      humanAuthExpiresAt: expiresAt,
      humanChallengeOpen: false,
      pendingChatRequest: null,
    });
    useUIStore.getState().setAgentPanelOpen(true);
    if (pending) {
      void get().sendChatMessage(pending.raw, pending.view);
    }
  },

  cancelHumanVerification: () => {
    set({
      humanChallengeOpen: false,
      pendingChatRequest: null,
    });
  },

  resetHumanVerification: () => {
    set({
      humanAuthToken: null,
      humanAuthExpiresAt: null,
      humanChallengeOpen: false,
      pendingChatRequest: null,
    });
    if (typeof window !== "undefined") {
      void fetch("/api/chat/verify", { method: "DELETE" }).catch(() => {});
    }
  },

  sendChatMessage: async (raw, view) => {
    const text = raw.trim();
    if (!text || get().isStreaming) return;

    const currentDb = get().db;
    if (!currentDb) return;

    const { humanAuthToken, humanAuthExpiresAt } = get();
    const tokenValid =
      Boolean(humanAuthToken) &&
      typeof humanAuthExpiresAt === "number" &&
      humanAuthExpiresAt > Date.now();

    if (!tokenValid) {
      // Gate before expanding the agent sidebar: prompt verification dialog first.
      set({
        humanAuthToken: null,
        humanAuthExpiresAt: null,
        humanChallengeOpen: true,
        pendingChatRequest: { raw: text, view },
      });
      return;
    }

    const activeView = view ?? useUIStore.getState().currentView;
    const optimisticUserId = `msg-u-local-${Date.now()}`;
    const optimisticAssistantId = `msg-a-local-${Date.now() + 1}`;
    const timeLabel = new Date().toLocaleTimeString("zh-CN", {
      hour: "2-digit",
      minute: "2-digit",
    });

    set((state) =>
      state.db
        ? {
            isStreaming: true,
            db: {
              ...state.db,
              messages: [
                ...state.db.messages,
                {
                  id: optimisticUserId,
                  role: "user",
                  body: text,
                  createdAt: timeLabel,
                },
              ],
            },
          }
        : { isStreaming: true },
    );

    try {
      const llmStore = await loadLLMStoreFull().catch(() => undefined);
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-human-auth": humanAuthToken as string,
        },
        body: JSON.stringify({
          message: text,
          view: activeView,
          stream: true,
          humanToken: humanAuthToken,
          workspace: currentDb,
          llmStore,
        }),
      });

      if (res.status === 403) {
        useUIStore.getState().setAgentPanelOpen(false);
        set((state) => ({
          isStreaming: false,
          humanAuthToken: null,
          humanAuthExpiresAt: null,
          humanChallengeOpen: true,
          pendingChatRequest: { raw: text, view },
          db: state.db
            ? {
                ...state.db,
                messages: state.db.messages.filter((m) => m.id !== optimisticUserId),
              }
            : state.db,
        }));
        return;
      }

      if (!res.ok || !res.body) {
        throw new Error("发送消息失败");
      }

      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        const data = (await res.json()) as {
          messages?: AgentMessage[];
          userMessage: AgentMessage;
          assistantMessage: AgentMessage;
        };
        set((state) =>
          state.db
            ? {
                isStreaming: false,
                db: {
                  ...state.db,
                  messages:
                    data.messages ?? [
                      ...state.db.messages.filter((m) => m.id !== optimisticUserId),
                      data.userMessage,
                      data.assistantMessage,
                    ],
                },
              }
            : { isStreaming: false },
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let activeAssistantId = optimisticAssistantId;

      const processBlock = (block: string) => {
        const lines = block.split("\n");
        let eventType = "";
        let dataLine = "";
        for (const line of lines) {
          if (line.startsWith("event:")) {
            eventType = line.slice(6).trim();
          } else if (line.startsWith("data:")) {
            dataLine += line.slice(5).trim();
          }
        }
        if (!eventType || !dataLine) return;

        const payload = JSON.parse(dataLine) as {
          userMessage?: AgentMessage;
          assistantId?: string;
          keyTakeaway?: string;
          followUpPrompts?: string[];
          citation?: string;
          citationMaterialId?: string;
          modelLabel?: string;
          createdAt?: string;
          delta?: string;
          assistantMessage?: AgentMessage;
        };

        if (eventType === "meta") {
          activeAssistantId = payload.assistantId ?? optimisticAssistantId;
          set((state) => {
            if (!state.db) return state;
            const replaced = state.db.messages.map((m) =>
              m.id === optimisticUserId && payload.userMessage ? payload.userMessage : m,
            );
            return {
              db: {
                ...state.db,
                messages: [
                  ...replaced,
                  {
                    id: activeAssistantId,
                    role: "assistant",
                    body: "",
                    keyTakeaway: payload.keyTakeaway,
                    followUpPrompts: payload.followUpPrompts,
                    citation: payload.citation,
                    citationMaterialId: payload.citationMaterialId,
                    modelLabel: payload.modelLabel,
                    feedback: null,
                    createdAt: payload.createdAt ?? timeLabel,
                  },
                ],
              },
            };
          });
        } else if (eventType === "chunk" && payload.delta) {
          const delta = payload.delta;
          set((state) => {
            if (!state.db) return state;
            return {
              db: {
                ...state.db,
                messages: state.db.messages.map((m) =>
                  m.id === activeAssistantId ? { ...m, body: m.body + delta } : m,
                ),
              },
            };
          });
        } else if (eventType === "done" && payload.assistantMessage) {
          const finalMsg = payload.assistantMessage;
          set((state) => {
            if (!state.db) return state;
            return {
              db: {
                ...state.db,
                messages: state.db.messages.map((m) =>
                  m.id === activeAssistantId ? finalMsg : m,
                ),
              },
            };
          });
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split("\n\n");
        buffer = parts.pop() ?? "";
        for (const part of parts) {
          if (part.trim()) processBlock(part);
        }
      }

      if (buffer.trim()) {
        processBlock(buffer);
      }

      set({ isStreaming: false });
    } catch {
      set({ isStreaming: false });
      useUIStore.getState().notify("伴学助手暂时不可用，请稍后重试");
    }
  },

  submitChatFeedback: async (messageId, feedback) => {
    try {
      const res = await fetch("/api/chat", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messageId, feedback }),
      });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "提交反馈失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                messages: data.messages ?? state.db.messages,
              },
            }
          : state,
      );
      useUIStore
        .getState()
        .notify(feedback === "helpful" ? "感谢反馈，已记录为有效讲解" : "已记录反馈，将优化后续回答");
    } catch {
      useUIStore.getState().notify("网络异常，提交反馈失败");
    }
  },

  clearChat: async () => {
    try {
      const res = await fetch("/api/chat", { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        useUIStore.getState().notify(data.error ?? "清空会话失败");
        return;
      }

      set((state) =>
        state.db
          ? {
              db: {
                ...state.db,
                messages: data.messages ?? state.db.messages,
              },
            }
          : state,
      );
      useUIStore.getState().notify("已清空当前会话");
    } catch {
      useUIStore.getState().notify("网络异常，清空会话失败");
    }
  },

  markNotificationRead: async (notificationId) => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markNotificationRead", notificationId }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const { overallMastery, report, ...db } = data;
    set({ db, overallMastery, report });
  },

  markAllNotificationsRead: async () => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markAllNotificationsRead" }),
    });
    if (!res.ok) return;
    const data = await res.json();
    const { overallMastery, report, ...db } = data;
    set({ db, overallMastery, report });
    useUIStore.getState().notify("通知已全部标记为已读");
  },

  saveSettings: async (payload) => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ profile: payload.profile }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "保存设置失败");
      return;
    }
    const { overallMastery, report, ...db } = data;
    set({ db, overallMastery, report });
    useUIStore.getState().notify("学习画像与偏好已保存");
  },

  resetWorkspace: async () => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (!res.ok) {
      useUIStore.getState().notify("重置工作台失败");
      return;
    }
    const data = await res.json();
    const { overallMastery, questions, report, ...db } = data;
    set({
      db: { ...db, studyPlans: db.studyPlans ?? [] },
      overallMastery,
      questions,
      report,
    });
    const ui = useUIStore.getState();
    if (db.materials?.[0]?.id) {
      ui.setSelectedMaterialId(db.materials[0].id);
    }
    ui.notify("已重置为初始演示数据");
  },
}));
