"use client";

import type { ReportData } from "@/app/components/views/learning-views";
import {
  mutateWorkspaceDb,
  readWorkspaceDb,
  resetWorkspaceDb,
} from "./indexeddb";
import type {
  AgentMessage,
  AssessmentQuestion,
  LearnerProfile,
  StudyMaterial,
  WorkspaceDatabase,
} from "./types";
import {
  ASSESSMENT_QUESTIONS,
  classifyMastery,
  computeOverallMastery,
  computeReportData,
  DIAGNOSIS_QUICK_CHECK,
  extractConceptsFromFilename,
  formatNowTime,
} from "./workspace-seed";

export interface WorkspaceSnapshot {
  db: WorkspaceDatabase;
  overallMastery: number;
  questions: AssessmentQuestion[];
  report: ReportData;
}

export async function loadWorkspaceSnapshot(): Promise<WorkspaceSnapshot> {
  const db = await readWorkspaceDb();
  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    questions: ASSESSMENT_QUESTIONS,
    report: computeReportData(db),
  };
}

export async function toggleTodayTaskInIDB(
  taskId: string,
  completed: boolean,
): Promise<
  | { ok: true; db: WorkspaceDatabase; report: ReportData }
  | { ok: false; error: string }
> {
  const { db, result } = await mutateWorkspaceDb((draft) => {
    const task = draft.todayTasks.find((t) => t.id === taskId);
    if (!task) return { error: "未找到今日任务" };

    const prev = task.completed;
    task.completed = completed;
    if (!prev && task.completed) {
      draft.profile.todayFocusMinutes += task.durationMinutes;
      draft.weeklyRhythm[4] = Math.min(98, draft.weeklyRhythm[4] + 10);
    } else if (prev && !task.completed) {
      draft.profile.todayFocusMinutes = Math.max(
        0,
        draft.profile.todayFocusMinutes - task.durationMinutes,
      );
    }
    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { ok: false, error: result.error };
  }
  return { ok: true, db, report: computeReportData(db) };
}

export async function submitDiagnosisQuickCheckInIDB(answer: number): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
  report: ReportData;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    if (!DIAGNOSIS_QUICK_CHECK) return;
    const isCorrect = answer === DIAGNOSIS_QUICK_CHECK.correct;
    draft.diagnosisCheck = {
      submitted: true,
      answer,
      correct: isCorrect,
    };

    const kp = draft.knowledgePoints.find(
      (p) => p.id === DIAGNOSIS_QUICK_CHECK!.knowledgePointId,
    );
    if (kp) {
      kp.score = Math.min(100, Math.max(20, kp.score + (isCorrect ? 6 : -2)));
      kp.confidence = Math.min(98, kp.confidence + (isCorrect ? 5 : 2));
      const next = classifyMastery(kp.score);
      kp.status = next.status;
      kp.tone = next.tone;
      kp.note = isCorrect
        ? "快速检查已通过"
        : "该知识点仍有混淆，建议继续针对性练习";
    }

    draft.evidence.unshift({
      id: `ev-${Date.now()}`,
      knowledgePointId: DIAGNOSIS_QUICK_CHECK.knowledgePointId,
      knowledgePointName: kp?.name ?? "当前知识点",
      timeLabel: `今天 ${formatNowTime()}`,
      summary: isCorrect ? "诊断快速检查通过" : "诊断快速检查待巩固",
      detail: isCorrect
        ? "快速检查判断正确，诊断置信度提升。"
        : `选择了「${DIAGNOSIS_QUICK_CHECK.options[answer] ?? "未知"}」，仍需进一步巩固。`,
      outcome: isCorrect ? "pass" : "fail",
    });
  });

  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    report: computeReportData(db),
  };
}

export async function submitTutorCheckInIDB(answer: number): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
  report: ReportData;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    const isCorrect = answer === 2; // Setter 注入
    draft.tutor.understandingChecked = true;
    draft.tutor.understandingAnswer = answer;
    draft.tutor.understandingCorrect = isCorrect;

    const kp = draft.knowledgePoints.find((p) => p.id === "kp-di");
    if (kp) {
      kp.score = Math.min(100, kp.score + (isCorrect ? 5 : 1));
      kp.confidence = Math.min(98, kp.confidence + 4);
      const next = classifyMastery(kp.score);
      kp.status = next.status;
      kp.tone = next.tone;
    }

    draft.evidence.unshift({
      id: `ev-${Date.now()}`,
      knowledgePointId: "kp-di",
      knowledgePointName: "依赖注入方式",
      timeLabel: `今天 ${formatNowTime()}`,
      summary: isCorrect ? "辅导理解检查通过" : "辅导理解检查已记录",
      detail: isCorrect
        ? "准确区分可选依赖应使用 Setter 注入，已计入掌握证据。"
        : "在可选依赖场景中犹豫，系统已提供针对性解释。",
      outcome: isCorrect ? "pass" : "study",
    });
  });

  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    report: computeReportData(db),
  };
}

export async function queueTutorReviewInIDB(): Promise<{
  db: WorkspaceDatabase;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.tutor.inReviewQueue = true;
    draft.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      action: "tutor.queued_review",
      detail: "将「构造器注入与可选依赖」加入明日间隔复习队列",
      ruleVersion: "spaced-rep-v1.1",
      createdAt: new Date().toISOString(),
    });
  });
  return { db };
}

export async function uploadMaterialsInIDB(
  files: FileList | File[],
): Promise<
  | { ok: true; created: StudyMaterial[]; db: WorkspaceDatabase }
  | { ok: false; error: string }
> {
  const list = Array.from(files).filter((f) => f.name?.trim());
  if (!list.length) {
    return { ok: false, error: "请至少上传一份有效资料" };
  }

  const { db, result } = await mutateWorkspaceDb((draft) => {
    const created: StudyMaterial[] = list.slice(0, 4).map((file, index) => {
      const ext = file.name.split(".").pop()?.toUpperCase() || "FILE";
      const sizeBytes = file.size || 145000;
      const sizeLabel =
        sizeBytes > 1024 * 1024
          ? `${(sizeBytes / 1024 / 1024).toFixed(1)} MB`
          : `${Math.max(12, Math.round(sizeBytes / 1024))} KB`;
      const extracted = extractConceptsFromFilename(file.name);
      const pageCount = Math.max(6, Math.min(64, Math.round(sizeBytes / 42000) + 12));

      return {
        id: `mat-${Date.now()}-${index}`,
        name: file.name,
        format: ext,
        size: sizeLabel,
        pages: ext === "MD" ? `${pageCount} 段` : `${pageCount} 页`,
        uploadedAt: "刚刚",
        status: "ready",
        coverage: 86 + (index % 10),
        concepts: extracted.concepts,
        quote: extracted.quote,
        quotePage: extracted.quotePage,
      };
    });

    draft.materials = [...created, ...draft.materials];
    draft.notifications.unshift({
      id: `noti-${Date.now()}`,
      title: `资料解析完成 · ${created[0].name}`,
      body: `已抽取 ${created[0].concepts.length} 个知识点并建立原文引用索引。`,
      timeLabel: "刚刚",
      read: false,
      targetView: "library",
    });
    return created;
  });

  return { ok: true, created: result, db };
}

export async function deleteMaterialInIDB(
  id: string,
): Promise<
  | { ok: true; db: WorkspaceDatabase }
  | { ok: false; error: string }
> {
  const { db, result } = await mutateWorkspaceDb((draft) => {
    const idx = draft.materials.findIndex((m) => m.id === id);
    if (idx === -1) return { error: "未找到该资料" };
    const [removed] = draft.materials.splice(idx, 1);
    draft.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      action: "material.deleted",
      detail: `删除资料「${removed.name}」并移除对应引用索引`,
      ruleVersion: "rag-index-v1.0",
      createdAt: new Date().toISOString(),
    });
    return { ok: true as const };
  });

  if ("error" in result && result.error) {
    return { ok: false, error: result.error };
  }
  return { ok: true, db };
}

export async function completeAssessmentInIDB(
  answers: number[],
  elapsedSecondsInput: number,
): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
  report: ReportData;
  masteryDelta: number;
}> {
  const elapsedSeconds = Math.max(1, Number(elapsedSecondsInput) || 60);

  let masteryDelta = 0;

  const { db } = await mutateWorkspaceDb((draft) => {
    const questions =
      draft.activeQuestions && draft.activeQuestions.length > 0
        ? draft.activeQuestions
        : ASSESSMENT_QUESTIONS;

    if (questions.length === 0) {
      return;
    }

    let score = 0;
    const perQuestion = questions.map((q, index) => {
      const chosen = answers[index];
      const correct = chosen === q.correct;
      if (correct) score += 1;
      return { question: q, chosen, correct };
    });

    masteryDelta = score === questions.length ? 8 : score >= 2 ? 5 : 2;

    const record = {
      id: `asm-${Date.now()}`,
      completedAt: `今天 ${formatNowTime()}`,
      score,
      total: questions.length,
      elapsedSeconds,
      masteryDelta,
    };
    draft.assessmentHistory.unshift(record);

    for (const item of perQuestion) {
      const kp = draft.knowledgePoints.find(
        (p) => p.id === item.question.knowledgePointId,
      );
      if (kp) {
        kp.score = Math.min(100, Math.max(25, kp.score + (item.correct ? 4 : -1)));
        kp.confidence = Math.min(98, kp.confidence + 3);
        const next = classifyMastery(kp.score);
        kp.status = next.status;
        kp.tone = next.tone;
      }
    }

    const todayExam = draft.todayTasks.find((t) => t.type === "测评");
    if (todayExam && !todayExam.completed) {
      todayExam.completed = true;
    }

    const primaryKp = draft.knowledgePoints[0];
    draft.evidence.unshift({
      id: `ev-${Date.now()}`,
      knowledgePointId: primaryKp?.id ?? "general",
      knowledgePointName: primaryKp?.name ?? "综合测评",
      timeLabel: `今天 ${formatNowTime()}`,
      summary: `自适应测评 ${score}/${questions.length} 正确`,
      detail:
        score === questions.length
          ? "测评题目全部通过，掌握度显著提升。"
          : "已识别薄弱场景并关联错因，系统已生成下一步复习建议。",
      outcome: score >= Math.ceil(questions.length / 2) ? "pass" : "fail",
    });

    draft.profile.todayFocusMinutes += Math.max(2, Math.round(elapsedSeconds / 60));

    draft.auditEvents.unshift({
      id: `aud-${Date.now()}`,
      action: "assessment.completed",
      detail: `提交自适应测评（${score}/${questions.length}），掌握度 +${masteryDelta}`,
      ruleVersion: "mastery-model-v1.2",
      createdAt: new Date().toISOString(),
    });
  });

  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    report: computeReportData(db),
    masteryDelta,
  };
}

export async function appendChatMessagesInIDB(
  userMessage: AgentMessage,
  assistantMessage: AgentMessage,
): Promise<AgentMessage[]> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.messages.push(userMessage, assistantMessage);
    if (draft.messages.length > 40) {
      draft.messages = draft.messages.slice(-40);
    }
  });
  return db.messages;
}

export async function submitChatFeedbackInIDB(
  messageId: string,
  feedback: "helpful" | "inaccurate" | null,
): Promise<AgentMessage[]> {
  const { db } = await mutateWorkspaceDb((draft) => {
    const msg = draft.messages.find((m) => m.id === messageId);
    if (msg) {
      msg.feedback = feedback;
    }
  });
  return db.messages;
}

export async function clearChatInIDB(): Promise<AgentMessage[]> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.messages = [
      {
        id: `msg-reset-${Date.now()}`,
        role: "assistant",
        body: "对话上下文已清空。我已经同步了你最新的学习进度与资料库，随时可以接着问。",
        createdAt: formatNowTime(),
      },
    ];
  });
  return db.messages;
}

export async function markNotificationReadInIDB(notificationId: string): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.notifications = draft.notifications.map((n) =>
      n.id === notificationId ? { ...n, read: true } : n,
    );
  });
  return { db, overallMastery: computeOverallMastery(db.knowledgePoints) };
}

export async function markAllNotificationsReadInIDB(): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.notifications = draft.notifications.map((n) => ({ ...n, read: true }));
  });
  return { db, overallMastery: computeOverallMastery(db.knowledgePoints) };
}

export async function saveProfileSettingsInIDB(
  profilePatch: Partial<LearnerProfile>,
): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
  report: ReportData;
}> {
  const { db } = await mutateWorkspaceDb((draft) => {
    draft.profile = { ...draft.profile, ...profilePatch };
  });
  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    report: computeReportData(db),
  };
}

export async function resetWorkspaceInIDB(): Promise<{
  db: WorkspaceDatabase;
  overallMastery: number;
  report: ReportData;
}> {
  const db = await resetWorkspaceDb();
  return {
    db,
    overallMastery: computeOverallMastery(db.knowledgePoints),
    report: computeReportData(db),
  };
}

export async function exportWorkspaceJSONFromIDB(): Promise<void> {
  const db = await readWorkspaceDb();
  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      product: "智学伴 · 个性化学习智能体",
      storage: "IndexedDB",
      ...db,
    },
    null,
    2,
  );

  const blob = new Blob([payload], { type: "application/json; charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "zhixueban-learning-data.json";
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
