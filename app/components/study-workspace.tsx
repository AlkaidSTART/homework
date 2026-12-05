"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "motion/react";
import type { ViewId } from "@/lib/types";
import { useUIStore, useWorkspaceStore } from "@/store";
import { AgentPanel } from "./agent-panel";
import { pageVariants, SPRING_SNAPPY } from "./motion-primitives";
import { CommandPalette, NotificationPopover, SettingsModal } from "./overlays";
import { Icon, type IconName } from "./ui-icon";
import {
  AssessmentView,
  DiagnosisView,
  LibraryView,
  ReportView,
  TutorView,
} from "./views/learning-views";
import { PlanView, TodayView } from "./views/today-plan-views";

type NavItem = {
  id: ViewId;
  label: string;
  icon: IconName;
};

const PAGE_META: Record<ViewId, { label: string; eyebrow: string }> = {
  today: { label: "今日学习", eyebrow: "TODAY" },
  plan: { label: "学习计划", eyebrow: "PLAN" },
  diagnosis: { label: "学习诊断", eyebrow: "DIAGNOSIS" },
  tutor: { label: "AI 辅导", eyebrow: "TUTOR" },
  library: { label: "资料库", eyebrow: "LIBRARY" },
  assessment: { label: "模拟测评", eyebrow: "ASSESSMENT" },
  report: { label: "学习报告", eyebrow: "REPORT" },
};

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "学习闭环",
    items: [
      { id: "today", label: "今日学习", icon: "home" },
      { id: "plan", label: "学习计划", icon: "map" },
      { id: "diagnosis", label: "学习诊断", icon: "scan" },
      { id: "tutor", label: "AI 辅导", icon: "message" },
    ],
  },
  {
    label: "知识工具",
    items: [
      { id: "library", label: "资料库", icon: "book" },
      { id: "assessment", label: "模拟测评", icon: "target" },
      { id: "report", label: "学习报告", icon: "chart" },
    ],
  },
];

export default function StudyWorkspace() {
  const currentView = useUIStore((s) => s.currentView);
  const toast = useUIStore((s) => s.toast);
  const commandPaletteOpen = useUIStore((s) => s.commandPaletteOpen);
  const notificationsOpen = useUIStore((s) => s.notificationsOpen);
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const agentPanelOpen = useUIStore((s) => s.agentPanelOpen);
  const selectedMaterialId = useUIStore((s) => s.selectedMaterialId);
  const navigate = useUIStore((s) => s.navigate);
  const notify = useUIStore((s) => s.notify);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette);
  const setNotificationsOpen = useUIStore((s) => s.setNotificationsOpen);
  const toggleNotifications = useUIStore((s) => s.toggleNotifications);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const setAgentPanelOpen = useUIStore((s) => s.setAgentPanelOpen);
  const toggleAgentPanel = useUIStore((s) => s.toggleAgentPanel);
  const openMaterialCitation = useUIStore((s) => s.openMaterialCitation);
  const closeAllOverlays = useUIStore((s) => s.closeAllOverlays);

  const db = useWorkspaceStore((s) => s.db);
  const overallMastery = useWorkspaceStore((s) => s.overallMastery);
  const questions = useWorkspaceStore((s) => s.questions);
  const report = useWorkspaceStore((s) => s.report);
  const loading = useWorkspaceStore((s) => s.loading);
  const error = useWorkspaceStore((s) => s.error);
  const isStreaming = useWorkspaceStore((s) => s.isStreaming);
  const hydrate = useWorkspaceStore((s) => s.hydrate);
  const toggleTodayTask = useWorkspaceStore((s) => s.toggleTodayTask);
  const togglePlanTask = useWorkspaceStore((s) => s.togglePlanTask);
  const toggleLockTask = useWorkspaceStore((s) => s.toggleLockTask);
  const createPlanTask = useWorkspaceStore((s) => s.createPlanTask);
  const deletePlanTask = useWorkspaceStore((s) => s.deletePlanTask);
  const adjustPlan = useWorkspaceStore((s) => s.adjustPlan);
  const submitQuickCheck = useWorkspaceStore((s) => s.submitQuickCheck);
  const submitTutorCheck = useWorkspaceStore((s) => s.submitTutorCheck);
  const queueTutorReview = useWorkspaceStore((s) => s.queueTutorReview);
  const uploadMaterials = useWorkspaceStore((s) => s.uploadMaterials);
  const deleteMaterial = useWorkspaceStore((s) => s.deleteMaterial);
  const completeAssessment = useWorkspaceStore((s) => s.completeAssessment);
  const sendChatMessage = useWorkspaceStore((s) => s.sendChatMessage);
  const submitChatFeedback = useWorkspaceStore((s) => s.submitChatFeedback);
  const clearChat = useWorkspaceStore((s) => s.clearChat);
  const markNotificationRead = useWorkspaceStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const saveSettings = useWorkspaceStore((s) => s.saveSettings);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggleCommandPalette();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        toggleAgentPanel();
      } else if (event.key === "Escape") {
        closeAllOverlays();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleCommandPalette, toggleAgentPanel, closeAllOverlays]);

  const askAgent = (prompt: string) => {
    setAgentPanelOpen(true);
    void sendChatMessage(prompt, currentView);
  };

  if (loading && !db) {
    return (
      <div className={`study-app ${agentPanelOpen ? "" : "is-agent-collapsed"}`} aria-busy="true">
        <aside className="sidebar">
          <Brand />
        </aside>
        <main className="main-column">
          <header className="topbar">
            <div className="topbar-left">
              <div className="breadcrumb">
                <span>学习空间</span>
                <Icon name="chevronRight" size={13} />
                <strong>加载中…</strong>
              </div>
            </div>
          </header>
          <div className="page-scroll">
            <div className="page-content" style={{ gap: 18 }}>
              <div className="skeleton-shimmer" style={{ height: 48, borderRadius: 14, width: "42%" }} />
              <div className="skeleton-shimmer" style={{ height: 220, borderRadius: 24 }} />
              <div className="skeleton-shimmer" style={{ height: 180, borderRadius: 20 }} />
            </div>
          </div>
        </main>
        <aside className="agent-column" />
      </div>
    );
  }

  if (error || !db) {
    return (
      <div className="study-app" style={{ placeItems: "center", padding: 32 }}>
        <div className="card" style={{ maxWidth: 420, padding: 28, textAlign: "center" }}>
          <h2 style={{ marginBottom: 8 }}>无法连接学习工作台</h2>
          <p style={{ color: "var(--muted)", marginBottom: 18 }}>
            {error ?? "数据初始化失败，请重试。"}
          </p>
          <button
            type="button"
            className="button primary compact"
            onClick={() => void hydrate()}
          >
            重新加载
          </button>
        </div>
      </div>
    );
  }

  const unreadCount = db.notifications.filter((n) => !n.read).length;
  const pendingAssessments = db.todayTasks.filter(
    (t) => t.type === "测评" && !t.completed,
  ).length;

  return (
    <div className={`study-app ${agentPanelOpen ? "" : "is-agent-collapsed"}`}>
      <aside className="sidebar">
        <Brand />
        <nav className="side-nav" aria-label="主导航">
          {NAV_GROUPS.map((group) => (
            <div className="nav-group" key={group.label}>
              <p>{group.label}</p>
              {group.items.map((item) => (
                <button
                  key={item.id}
                  className={currentView === item.id ? "active" : ""}
                  type="button"
                  title={item.label}
                  aria-label={item.label}
                  aria-current={currentView === item.id ? "page" : undefined}
                  onClick={() => navigate(item.id)}
                >
                  <Icon name={item.icon} size={19} />
                  <span>{item.label}</span>
                  {item.id === "assessment" && pendingAssessments > 0 && (
                    <em>{pendingAssessments}</em>
                  )}
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="sidebar-goal">
          <div className="sidebar-goal-head">
            <span className="goal-orb">
              <Icon name="target" size={17} />
            </span>
            <span>本周目标</span>
            <strong>{db.goal.weeklyProgress}%</strong>
          </div>
          <p>{db.goal.title}</p>
          <div className="goal-progress">
            <i style={{ width: `${db.goal.weeklyProgress}%` }} />
          </div>
          <button type="button" onClick={() => navigate("plan")}>
            查看计划 <Icon name="arrowRight" size={15} />
          </button>
        </div>

        <div className="sidebar-bottom">
          <button
            type="button"
            className="settings-button"
            aria-label="设置与隐私"
            title="设置与隐私"
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="settings" size={19} />
            <span>设置与隐私</span>
          </button>
          <button
            type="button"
            className="profile-chip"
            onClick={() => navigate("report")}
            aria-label="打开个人学习报告"
          >
            <span className="avatar">{db.profile.avatarChar}</span>
            <span className="profile-copy">
              <strong>{db.profile.name}</strong>
              <small>{db.profile.levelLabel}</small>
            </span>
            <Icon name="chevronRight" size={16} />
          </button>
        </div>
      </aside>

      <main className="main-column">
        <header className="topbar">
          <div className="topbar-left">
            <div className="breadcrumb">
              <span>学习空间</span>
              <Icon name="chevronRight" size={13} />
              <strong>{PAGE_META[currentView].label}</strong>
            </div>
          </div>
          <div className="topbar-actions">
            <div className="streak-pill">
              <Icon name="flame" size={16} /> 连续学习 <strong>{db.profile.streakDays}</strong> 天
            </div>
            <button
              className="icon-button search-button"
              type="button"
              aria-label="全局搜索"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <Icon name="search" size={19} />
              <span>搜索</span>
              <kbd>⌘ K</kbd>
            </button>
            <button
              className="icon-button notification-button"
              type="button"
              aria-label={unreadCount > 0 ? `通知，有 ${unreadCount} 条未读` : "通知"}
              onClick={toggleNotifications}
            >
              <Icon name="bell" size={19} />
              {unreadCount > 0 && <i />}
            </button>
            <button
              className="avatar top-avatar"
              type="button"
              aria-label={`${db.profile.name}的设置与资料`}
              onClick={() => setSettingsOpen(true)}
            >
              {db.profile.avatarChar}
            </button>
            <button
              className={`agent-toggle-button ${agentPanelOpen ? "is-active" : ""}`}
              type="button"
              aria-expanded={agentPanelOpen}
              aria-label={agentPanelOpen ? "收起伴学助手" : "展开伴学助手"}
              title={agentPanelOpen ? "收起伴学助手 (⌘J)" : "展开伴学助手 (⌘J)"}
              onClick={toggleAgentPanel}
            >
              <Icon name="sparkles" size={15} />
              <span>伴学助手</span>
              {isStreaming && !agentPanelOpen && <i className="agent-toggle-pulse" />}
              <Icon name={agentPanelOpen ? "panelRightClose" : "panelRightOpen"} size={15} />
            </button>

            <NotificationPopover
              open={notificationsOpen}
              notifications={db.notifications}
              onMarkRead={(id) => void markNotificationRead(id)}
              onMarkAllRead={() => void markAllNotificationsRead()}
              onNavigate={navigate}
              onClose={() => setNotificationsOpen(false)}
            />
          </div>
        </header>

        <div className="page-scroll">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {currentView === "today" && (
                <TodayView
                  db={db}
                  onNavigate={navigate}
                  onAskAgent={askAgent}
                  onToggleTodayTask={toggleTodayTask}
                />
              )}
              {currentView === "plan" && (
                <PlanView
                  db={db}
                  notify={notify}
                  onAskAgent={askAgent}
                  onTogglePlanTask={togglePlanTask}
                  onToggleLockTask={toggleLockTask}
                  onCreatePlanTask={createPlanTask}
                  onDeletePlanTask={deletePlanTask}
                  onAdjustPlan={adjustPlan}
                />
              )}
              {currentView === "diagnosis" && (
                <DiagnosisView
                  db={db}
                  overallMastery={overallMastery}
                  onNavigate={navigate}
                  onAskAgent={askAgent}
                  onSubmitQuickCheck={submitQuickCheck}
                />
              )}
              {currentView === "tutor" && (
                <TutorView
                  db={db}
                  notify={notify}
                  onNavigate={navigate}
                  onSubmitTutorCheck={submitTutorCheck}
                  onQueueReview={queueTutorReview}
                />
              )}
              {currentView === "library" && (
                <LibraryView
                  db={db}
                  initialSelectedId={selectedMaterialId}
                  notify={notify}
                  onUploadMaterials={uploadMaterials}
                  onDeleteMaterial={deleteMaterial}
                />
              )}
              {currentView === "assessment" && (
                <AssessmentView
                  questions={questions}
                  onNavigate={navigate}
                  onAskAgent={askAgent}
                  onCompleteAssessment={completeAssessment}
                />
              )}
              {currentView === "report" && report && (
                <ReportView report={report} onAskAgent={askAgent} />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <AgentPanel
        open={agentPanelOpen}
        currentView={currentView}
        messages={db.messages}
        isStreaming={isStreaming}
        onSend={(message) => void sendChatMessage(message, currentView)}
        onFeedback={(messageId, feedback) => void submitChatFeedback(messageId, feedback)}
        onClear={() => void clearChat()}
        onOpenCitation={openMaterialCitation}
        onCollapse={() => setAgentPanelOpen(false)}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        db={db}
        onNavigate={navigate}
        onAskAgent={askAgent}
      />

      <SettingsModal
        key={`${db.goal.title}-${db.profile.weeklyHoursTarget}-${db.profile.explanationStyle}`}
        open={settingsOpen}
        profile={db.profile}
        goal={db.goal}
        onClose={() => setSettingsOpen(false)}
        onSave={saveSettings}
        onResetDemo={resetWorkspace}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast is-visible"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING_SNAPPY}
          >
            <Icon name="checkCircle" size={18} />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="brand-word">智学伴</span>
      <span className="brand-beta">BETA</span>
    </div>
  );
}
