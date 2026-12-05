"use client";

import { create } from "zustand";
import type {
  AgentMessage,
  AssessmentQuestion,
  LearnerProfile,
  LearningGoal,
  PlanTask,
  ViewId,
  WorkspaceDatabase,
} from "@/lib/types";
import type { ReportData } from "@/app/components/views/learning-views";
import { useUIStore } from "./use-ui-store";

type WorkspacePayload = WorkspaceDatabase & { overallMastery: number };

interface WorkspaceState {
  db: WorkspaceDatabase | null;
  overallMastery: number;
  questions: AssessmentQuestion[];
  report: ReportData | null;
  loading: boolean;
  error: string | null;
  isStreaming: boolean;

  hydrate: () => Promise<void>;
  refreshReport: () => Promise<void>;
  toggleTodayTask: (taskId: string, nextCompleted: boolean) => Promise<void>;
  togglePlanTask: (taskId: string, nextCompleted: boolean) => Promise<void>;
  toggleLockTask: (taskId: string, nextLocked: boolean) => Promise<void>;
  createPlanTask: (payload: {
    day: number;
    title: string;
    tag: PlanTask["tag"];
    durationMinutes: number;
  }) => Promise<void>;
  deletePlanTask: (taskId: string) => Promise<void>;
  adjustPlan: (action: "accept" | "decline" | "undo" | "replan") => Promise<void>;
  submitQuickCheck: (answer: number) => Promise<void>;
  submitTutorCheck: (answer: number) => Promise<void>;
  queueTutorReview: () => Promise<void>;
  uploadMaterials: (files: FileList | File[]) => Promise<void>;
  deleteMaterial: (id: string) => Promise<void>;
  completeAssessment: (
    answers: number[],
    elapsedSeconds: number,
  ) => Promise<{ masteryDelta: number } | null>;
  sendChatMessage: (raw: string, view?: ViewId) => Promise<void>;
  submitChatFeedback: (
    messageId: string,
    feedback: "helpful" | "inaccurate",
  ) => Promise<void>;
  clearChat: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  saveSettings: (payload: {
    profile: Partial<LearnerProfile>;
    goal: Partial<LearningGoal>;
  }) => Promise<void>;
  resetWorkspace: () => Promise<void>;
}

function splitWorkspacePayload(payload: WorkspacePayload): {
  db: WorkspaceDatabase;
  overallMastery: number;
} {
  const { overallMastery, ...db } = payload;
  return { db, overallMastery };
}

export const useWorkspaceStore = create<WorkspaceState>()((set, get) => ({
  db: null,
  overallMastery: 62,
  questions: [],
  report: null,
  loading: true,
  error: null,
  isStreaming: false,

  hydrate: async () => {
    set({ loading: true, error: null });
    try {
      const [wsRes, asmRes, repRes] = await Promise.all([
        fetch("/api/workspace", { cache: "no-store" }),
        fetch("/api/assessment", { cache: "no-store" }),
        fetch("/api/report", { cache: "no-store" }),
      ]);

      if (!wsRes.ok) throw new Error("无法加载学习空间数据");

      const wsPayload = (await wsRes.json()) as WorkspacePayload;
      const asmPayload = asmRes.ok
        ? ((await asmRes.json()) as { questions: AssessmentQuestion[] })
        : { questions: [] };
      const repPayload = repRes.ok ? ((await repRes.json()) as ReportData) : null;

      const { db, overallMastery } = splitWorkspacePayload(wsPayload);
      set({
        db,
        overallMastery,
        questions: asmPayload.questions ?? [],
        report: repPayload,
        loading: false,
      });

      const ui = useUIStore.getState();
      if (!ui.selectedMaterialId && db.materials[0]?.id) {
        ui.setSelectedMaterialId(db.materials[0].id);
      }
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : "加载工作台失败",
      });
    }
  },

  refreshReport: async () => {
    try {
      const res = await fetch("/api/report", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as ReportData;
        set({ report: data });
      }
    } catch {
      // Keep previous report snapshot on transient failure
    }
  },

  toggleTodayTask: async (taskId, nextCompleted) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "today", completed: nextCompleted }),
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
              todayTasks: data.todayTasks,
              profile: data.profile,
              goal: data.goal,
              weeklyRhythm: data.weeklyRhythm,
            },
          }
        : state,
    );
    useUIStore.getState().notify(nextCompleted ? "已完成今日任务，专注时长已同步" : "已恢复任务为未完成");
    void get().refreshReport();
  },

  togglePlanTask: async (taskId, nextCompleted) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "plan", completed: nextCompleted }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "无法更新该计划任务");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              planTasks: data.planTasks,
              goal: data.goal,
            },
          }
        : state,
    );
    void get().refreshReport();
  },

  toggleLockTask: async (taskId, nextLocked) => {
    const res = await fetch(`/api/tasks/${taskId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ scope: "plan", locked: nextLocked }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "锁定操作失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              planTasks: data.planTasks,
              goal: data.goal,
            },
          }
        : state,
    );
    useUIStore.getState().notify(nextLocked ? "已锁定任务，AI 调整时不会移动" : "已解锁任务");
  },

  createPlanTask: async (payload) => {
    const res = await fetch("/api/tasks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "创建任务失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              planTasks: data.planTasks,
              goal: data.goal,
            },
          }
        : state,
    );
    useUIStore.getState().setSelectedPlanDay(payload.day);
    useUIStore.getState().notify(`已添加任务「${payload.title}」`);
    void get().refreshReport();
  },

  deletePlanTask: async (taskId) => {
    const res = await fetch(`/api/tasks/${taskId}`, { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "删除任务失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              planTasks: data.planTasks,
              goal: data.goal,
            },
          }
        : state,
    );
    useUIStore.getState().notify("已删除该学习任务");
    void get().refreshReport();
  },

  adjustPlan: async (action) => {
    const res = await fetch("/api/plan/adjust", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "计划调整失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              planTasks: data.planTasks,
              planAdjustment: data.planAdjustment,
              goal: data.goal,
              auditEvents: data.auditEvents ?? state.db.auditEvents,
            },
          }
        : state,
    );
    useUIStore.getState().notify(data.message ?? "计划已更新");
    void get().refreshReport();
  },

  submitQuickCheck: async (answer) => {
    const res = await fetch("/api/diagnosis", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "submit", answer }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "提交检查失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            overallMastery: data.overallMastery,
            db: {
              ...state.db,
              knowledgePoints: data.knowledgePoints,
              evidence: data.evidence,
              diagnosisCheck: data.diagnosisCheck,
            },
          }
        : state,
    );
    useUIStore
      .getState()
      .notify(data.diagnosisCheck?.correct ? "判断正确，掌握度与置信度已更新" : "已记录错因并刷新诊断证据");
    void get().refreshReport();
  },

  submitTutorCheck: async (answer) => {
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
              tutor: data.tutor,
              knowledgePoints: data.knowledgePoints,
              evidence: data.evidence,
            },
          }
        : state,
    );
    useUIStore
      .getState()
      .notify(data.tutor?.understandingCorrect ? "理解检查通过，已写入掌握证据" : "已记录作答并提供针对性解析");
    void get().refreshReport();
  },

  queueTutorReview: async () => {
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
              tutor: data.tutor,
            },
          }
        : state,
    );
    useUIStore.getState().notify("已加入明日间隔复习队列");
  },

  uploadMaterials: async (files) => {
    const formData = new FormData();
    Array.from(files).forEach((file) => formData.append("files", file));

    const res = await fetch("/api/materials", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "资料上传失败");
      return;
    }

    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              materials: data.materials,
            },
          }
        : state,
    );
    if (data.created?.[0]?.id) {
      useUIStore.getState().setSelectedMaterialId(data.created[0].id);
    }
    useUIStore.getState().notify(`已解析 ${data.created?.length ?? 1} 份学习资料并建立引用索引`);
  },

  deleteMaterial: async (id) => {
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
              materials: data.materials,
            },
          }
        : state,
    );
    const ui = useUIStore.getState();
    if (ui.selectedMaterialId === id) {
      ui.setSelectedMaterialId(data.materials?.[0]?.id ?? "");
    }
    ui.notify("已删除资料并移除索引");
  },

  completeAssessment: async (answers, elapsedSeconds) => {
    const res = await fetch("/api/assessment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ answers, elapsedSeconds }),
    });
    const data = await res.json();
    if (!res.ok) {
      useUIStore.getState().notify(data.error ?? "测评提交失败");
      return null;
    }

    set((state) =>
      state.db
        ? {
            overallMastery: data.overallMastery,
            db: {
              ...state.db,
              knowledgePoints: data.knowledgePoints,
              evidence: data.evidence,
              todayTasks: data.todayTasks,
              planAdjustment: data.planAdjustment,
              profile: data.profile,
              goal: data.goal,
              assessmentHistory: [data.record, ...state.db.assessmentHistory],
            },
          }
        : state,
    );
    useUIStore.getState().notify(`测评已完成，掌握度 +${data.record?.masteryDelta ?? 5}%`);
    void get().refreshReport();
    return { masteryDelta: data.record?.masteryDelta ?? 5 };
  },

  sendChatMessage: async (raw, view) => {
    const text = raw.trim();
    if (!text || get().isStreaming) return;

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
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text, view: activeView, stream: true }),
      });

      if (!res.ok || !res.body) {
        throw new Error("发送消息失败");
      }

      const contentType = res.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream")) {
        const data = (await res.json()) as {
          userMessage: AgentMessage;
          assistantMessage: AgentMessage;
        };
        set((state) =>
          state.db
            ? {
                isStreaming: false,
                db: {
                  ...state.db,
                  messages: [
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
    const res = await fetch("/api/chat", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messageId, feedback }),
    });
    if (!res.ok) return;
    const data = (await res.json()) as { messages: AgentMessage[] };
    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              messages: data.messages,
            },
          }
        : state,
    );
    useUIStore.getState().notify(feedback === "helpful" ? "感谢反馈，已记录为有效讲解" : "已记录反馈，将优化后续回答");
  },

  clearChat: async () => {
    const res = await fetch("/api/chat", { method: "DELETE" });
    if (!res.ok) return;
    const data = (await res.json()) as { messages: AgentMessage[] };
    set((state) =>
      state.db
        ? {
            db: {
              ...state.db,
              messages: data.messages,
            },
          }
        : state,
    );
    useUIStore.getState().notify("已清空当前会话");
  },

  markNotificationRead: async (notificationId) => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markNotificationRead", notificationId }),
    });
    if (!res.ok) return;
    const payload = (await res.json()) as WorkspacePayload;
    const { db, overallMastery } = splitWorkspacePayload(payload);
    set({ db, overallMastery });
  },

  markAllNotificationsRead: async () => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "markAllNotificationsRead" }),
    });
    if (!res.ok) return;
    const payload = (await res.json()) as WorkspacePayload;
    const { db, overallMastery } = splitWorkspacePayload(payload);
    set({ db, overallMastery });
    useUIStore.getState().notify("通知已全部标记为已读");
  },

  saveSettings: async (payload) => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      useUIStore.getState().notify("保存偏好失败");
      return;
    }
    const wsPayload = (await res.json()) as WorkspacePayload;
    const { db, overallMastery } = splitWorkspacePayload(wsPayload);
    set({ db, overallMastery });
    useUIStore.getState().notify("学习画像与偏好已保存");
  },

  resetWorkspace: async () => {
    const res = await fetch("/api/workspace", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    if (!res.ok) {
      useUIStore.getState().notify("重置演示数据失败");
      return;
    }
    const wsPayload = (await res.json()) as WorkspacePayload;
    const { db, overallMastery } = splitWorkspacePayload(wsPayload);
    set({ db, overallMastery });
    void get().refreshReport();
    useUIStore.getState().notify("已重置为初始演示数据");
  },
}));
