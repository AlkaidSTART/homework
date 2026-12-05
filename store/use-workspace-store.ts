"use client";

import { create } from "zustand";
import type { ReportData } from "@/app/components/views/learning-views";
import { loadLLMStoreFull } from "@/lib/llm-service";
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
import {
  appendChatMessagesInIDB,
  clearChatInIDB,
  completeAssessmentInIDB,
  deleteMaterialInIDB,
  loadWorkspaceSnapshot,
  markAllNotificationsReadInIDB,
  markNotificationReadInIDB,
  queueTutorReviewInIDB,
  resetWorkspaceInIDB,
  saveProfileSettingsInIDB,
  submitChatFeedbackInIDB,
  submitDiagnosisQuickCheckInIDB,
  submitTutorCheckInIDB,
  toggleTodayTaskInIDB,
  uploadMaterialsInIDB,
} from "@/lib/workspace-service";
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

  hydrate: () => Promise<void>;
  refreshReport: () => Promise<void>;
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

  hydrate: async () => {
    set({ loading: true, error: null });
    try {
      const [snapshot, plansRes] = await Promise.all([
        loadWorkspaceSnapshot(),
        fetch("/api/study-plan", { cache: "no-store" }).catch(() => null),
      ]);
      let studyPlans: StudyPlan[] = snapshot.db.studyPlans ?? [];
      if (plansRes?.ok) {
        const plansPayload = (await plansRes.json()) as { studyPlans?: StudyPlan[] };
        if (Array.isArray(plansPayload.studyPlans)) {
          studyPlans = plansPayload.studyPlans;
        }
      }
      set({
        db: { ...snapshot.db, studyPlans },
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
      set({
        loading: false,
        error: err instanceof Error ? err.message : "加载工作台失败",
      });
    }
  },

  refreshReport: async () => {
    const currentDb = get().db;
    if (!currentDb) return;
    set({ report: computeReportData(currentDb) });
  },

  toggleTodayTask: async (taskId, nextCompleted) => {
    const res = await toggleTodayTaskInIDB(taskId, nextCompleted);
    if (!res.ok) {
      useUIStore.getState().notify(res.error);
      return;
    }

    set({ db: res.db, report: res.report });
    useUIStore
      .getState()
      .notify(nextCompleted ? "已完成今日任务，专注时长已同步" : "已恢复任务为未完成");
  },

  submitQuickCheck: async (answer) => {
    const res = await submitDiagnosisQuickCheckInIDB(answer);
    set({
      db: res.db,
      overallMastery: res.overallMastery,
      report: res.report,
    });
    useUIStore
      .getState()
      .notify(
        res.db.diagnosisCheck.correct
          ? "判断正确，掌握度与置信度已更新"
          : "已记录错因并刷新诊断证据",
      );
  },

  submitTutorCheck: async (answer) => {
    const res = await submitTutorCheckInIDB(answer);
    set({
      db: res.db,
      overallMastery: res.overallMastery,
      report: res.report,
    });
    useUIStore
      .getState()
      .notify(
        res.db.tutor.understandingCorrect
          ? "理解检查通过，已写入掌握证据"
          : "已记录作答并提供针对性解析",
      );
  },

  queueTutorReview: async () => {
    const res = await queueTutorReviewInIDB();
    set({ db: res.db });
    useUIStore.getState().notify("已加入明日间隔复习队列");
  },

  uploadMaterials: async (files) => {
    const res = await uploadMaterialsInIDB(files);
    if (!res.ok) {
      useUIStore.getState().notify(res.error);
      return;
    }

    set({ db: res.db });
    if (res.created[0]?.id) {
      useUIStore.getState().setSelectedMaterialId(res.created[0].id);
    }
    useUIStore
      .getState()
      .notify(`已解析 ${res.created.length} 份学习资料并建立引用索引`);
  },

  deleteMaterial: async (id) => {
    const res = await deleteMaterialInIDB(id);
    if (!res.ok) {
      useUIStore.getState().notify(res.error);
      return;
    }

    set({ db: res.db });
    const ui = useUIStore.getState();
    if (ui.selectedMaterialId === id) {
      ui.setSelectedMaterialId(res.db.materials[0]?.id ?? "");
    }
    ui.notify("已删除资料并移除索引");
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
      useUIStore.getState().notify("AI 已解析文档并生成个性化学习计划");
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
    const res = await completeAssessmentInIDB(answers, elapsedSeconds);
    set({
      db: res.db,
      overallMastery: res.overallMastery,
      report: res.report,
    });
    useUIStore.getState().notify(`测评已完成，掌握度 +${res.masteryDelta}%`);
    return { masteryDelta: res.masteryDelta };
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

  sendChatMessage: async (raw, view) => {
    const text = raw.trim();
    if (!text || get().isStreaming) return;

    const currentDb = get().db;
    if (!currentDb) return;

    const { humanAuthToken, humanAuthExpiresAt } = get();
    const isTokenValid =
      Boolean(humanAuthToken) &&
      typeof humanAuthExpiresAt === "number" &&
      humanAuthExpiresAt > Date.now();

    if (!isTokenValid) {
      set({
        pendingChatRequest: { raw: text, view },
        humanChallengeOpen: true,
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
      const llmStore = await loadLLMStoreFull();
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-human-auth": humanAuthToken!,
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
        set((state) => ({
          isStreaming: false,
          humanAuthToken: null,
          humanAuthExpiresAt: null,
          pendingChatRequest: { raw: text, view },
          humanChallengeOpen: true,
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
          userMessage: AgentMessage;
          assistantMessage: AgentMessage;
        };
        const persistedMessages = await appendChatMessagesInIDB(
          data.userMessage,
          data.assistantMessage,
        );
        set((state) =>
          state.db
            ? {
                isStreaming: false,
                db: {
                  ...state.db,
                  messages: persistedMessages,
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
      let resolvedUserMsg: AgentMessage = {
        id: optimisticUserId,
        role: "user",
        body: text,
        createdAt: timeLabel,
      };
      let resolvedAssistantMsg: AgentMessage | null = null;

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
          citation?: string;
          citationMaterialId?: string;
          modelLabel?: string;
          createdAt?: string;
          delta?: string;
          assistantMessage?: AgentMessage;
        };

        if (eventType === "meta") {
          activeAssistantId = payload.assistantId ?? optimisticAssistantId;
          if (payload.userMessage) {
            resolvedUserMsg = payload.userMessage;
          }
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
          resolvedAssistantMsg = finalMsg;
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

      if (resolvedAssistantMsg) {
        const persistedMessages = await appendChatMessagesInIDB(
          resolvedUserMsg,
          resolvedAssistantMsg,
        );
        set((state) =>
          state.db
            ? {
                isStreaming: false,
                db: { ...state.db, messages: persistedMessages },
              }
            : { isStreaming: false },
        );
      } else {
        set({ isStreaming: false });
      }
    } catch {
      set({ isStreaming: false });
      useUIStore.getState().notify("伴学助手暂时不可用，请稍后重试");
    }
  },

  submitChatFeedback: async (messageId, feedback) => {
    const messages = await submitChatFeedbackInIDB(messageId, feedback);
    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              messages,
            },
          }
        : state,
    );
    useUIStore
      .getState()
      .notify(feedback === "helpful" ? "感谢反馈，已记录为有效讲解" : "已记录反馈，将优化后续回答");
  },

  clearChat: async () => {
    const messages = await clearChatInIDB();
    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              messages,
            },
          }
        : state,
    );
    useUIStore.getState().notify("已清空当前会话");
  },

  markNotificationRead: async (notificationId) => {
    const { db, overallMastery } = await markNotificationReadInIDB(notificationId);
    set({ db, overallMastery });
  },

  markAllNotificationsRead: async () => {
    const { db, overallMastery } = await markAllNotificationsReadInIDB();
    set({ db, overallMastery });
    useUIStore.getState().notify("通知已全部标记为已读");
  },

  saveSettings: async (payload) => {
    const { db, overallMastery, report } = await saveProfileSettingsInIDB(
      payload.profile,
    );
    set({ db, overallMastery, report });
    useUIStore.getState().notify("学习画像与偏好已保存");
  },

  resetWorkspace: async () => {
    const { db, overallMastery, report } = await resetWorkspaceInIDB();
    set({ db, overallMastery, report });
    const ui = useUIStore.getState();
    if (db.materials[0]?.id) {
      ui.setSelectedMaterialId(db.materials[0].id);
    }
    ui.notify("已重置为初始演示数据");
  },
}));
