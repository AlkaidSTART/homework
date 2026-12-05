"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { getViewByPathname, NAV_GROUPS, ROUTE_BY_ID } from "@/lib/routes";
import type { ViewId } from "@/lib/types";
import { useUIStore, useWorkspaceStore } from "@/store";
import { AgentPanel } from "./agent-panel";
import { pageVariants, SPRING_SNAPPY } from "./motion-primitives";
import { CommandPalette, NotificationPopover, SettingsModal } from "./overlays";
import { Icon } from "./ui-icon";
import {
  AssessmentView,
  DiagnosisView,
  LibraryView,
  ReportView,
  TutorView,
} from "./views/learning-views";
import { PlanView, TodayView } from "./views/today-plan-views";
import { UserCenterView } from "./views/user-center-view";

const SHELL_CLASS =
  "relative grid h-dvh w-full overflow-hidden bg-canvas transition-[grid-template-columns] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]";

const SIDEBAR_CLASS =
  "relative z-[5] flex h-dvh flex-col overflow-hidden border-r border-[var(--line)] bg-[#f6f7f3] px-3 pt-5 pb-3.5 text-ink";

export default function StudyWorkspace({ initialView }: { initialView?: ViewId } = {}) {
  const router = useRouter();
  const pathname = usePathname();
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

  const prevPathnameRef = useRef(pathname);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (initialView && useUIStore.getState().currentView !== initialView) {
      navigate(initialView);
    }
  }, [initialView, navigate]);

  useEffect(() => {
    const routeView = getViewByPathname(pathname);
    const prevRouteView = getViewByPathname(prevPathnameRef.current);
    prevPathnameRef.current = pathname;

    if (routeView) {
      if (useUIStore.getState().currentView !== routeView) {
        navigate(routeView);
      }
    } else if (prevRouteView === "user" && useUIStore.getState().currentView === "user") {
      navigate("today");
    }
  }, [pathname, navigate]);

  const handleNavigate = useCallback(
    (view: ViewId) => {
      navigate(view);
      const targetPath = ROUTE_BY_ID[view].path;
      if (pathname !== targetPath) {
        router.push(targetPath);
      }
    },
    [navigate, pathname, router],
  );

  const handleOpenMaterialCitation = useCallback(
    (materialId?: string) => {
      openMaterialCitation(materialId);
      const targetPath = ROUTE_BY_ID.library.path;
      if (pathname !== targetPath) {
        router.push(targetPath);
      }
    },
    [openMaterialCitation, pathname, router],
  );

  const activeView: ViewId =
    getViewByPathname(pathname) ??
    (currentView === "user" && pathname === "/" ? (initialView ?? "today") : currentView);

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
    void sendChatMessage(prompt, activeView);
  };

  if (loading && !db) {
    return (
      <div
        className={`${SHELL_CLASS} ${agentPanelOpen ? "grid-cols-[224px_minmax(0,1fr)_368px]" : "grid-cols-[224px_minmax(0,1fr)_0px]"}`}
        aria-busy="true"
      >
        <aside className={SIDEBAR_CLASS}>
          <Brand />
        </aside>
        <main className="relative z-[2] flex h-dvh min-w-0 flex-col">
          <header className="relative z-20 flex h-14 flex-[0_0_56px] items-center justify-between border-b border-[var(--line)] bg-[rgba(251,252,249,0.85)] px-7 backdrop-blur-[14px]">
            <div className="flex items-center gap-2 text-[12.5px] text-muted-light">
              <span>学习空间</span>
              <span className="opacity-55">
                <Icon name="chevronRight" size={13} />
              </span>
              <strong className="font-[650] text-ink">加载中…</strong>
            </div>
          </header>
          <div className="page-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth">
            <div className="page-content flex flex-col gap-4">
              <div className="skeleton-shimmer h-10 w-[38%] rounded-[12px]" />
              <div className="skeleton-shimmer h-[180px] rounded-[20px]" />
              <div className="skeleton-shimmer h-[220px] rounded-[18px]" />
            </div>
          </div>
        </main>
        <aside className="relative z-[15] h-dvh min-w-0 overflow-hidden border-l border-[var(--line)] bg-[#f2f4ee] p-2.5" />
      </div>
    );
  }

  if (error || !db) {
    return (
      <div className={`${SHELL_CLASS} grid-cols-1 place-items-center p-8`}>
        <div className="card relative z-10 max-w-[420px] p-7 text-center">
          <h2 className="mb-2 text-lg font-bold text-ink">无法连接学习工作台</h2>
          <p className="mb-[18px] text-muted">{error ?? "数据初始化失败，请重试。"}</p>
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
    <div
      className={`${SHELL_CLASS} ${agentPanelOpen ? "grid-cols-[224px_minmax(0,1fr)_368px]" : "grid-cols-[224px_minmax(0,1fr)_0px]"}`}
    >
      <aside className={SIDEBAR_CLASS}>
        <Brand />
        <nav className="relative z-[1] mt-6 flex flex-col gap-5" aria-label="主导航">
          {NAV_GROUPS.map((group) => (
            <div className="flex flex-col gap-[2px]" key={group.label}>
              <p className="m-0 mb-1.5 ml-2.5 text-[11px] font-semibold text-muted-light">
                {group.label}
              </p>
              {group.items.map((item) => {
                const isActive = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    className={`relative flex min-h-[38px] w-full items-center gap-[10px] rounded-[11px] border-0 bg-transparent px-2.5 text-left transition-colors duration-[160ms] ${
                      isActive
                        ? "font-semibold text-forest"
                        : "text-muted hover:bg-[#f0f3ec] hover:text-ink"
                    }`}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => handleNavigate(item.id)}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-pill"
                        className="absolute inset-0 z-0 rounded-[11px] border border-[#cfe3d4] bg-[#e9f4ec] shadow-[0_2px_8px_-2px_rgba(24,48,34,0.08)]"
                        transition={SPRING_SNAPPY}
                      />
                    )}
                    <span className="relative z-[1] flex w-full items-center gap-[10px]">
                      <span className={isActive ? "text-emerald" : "text-muted-light"}>
                        <Icon name={item.icon} size={18} />
                      </span>
                      <span className="flex-1 text-[13.5px]">{item.label}</span>
                      {item.id === "assessment" && pendingAssessments > 0 && (
                        <em
                          className={`grid h-[19px] min-w-[19px] place-items-center rounded-[6px] px-[5px] text-[10.5px] font-bold not-italic ${
                            isActive
                              ? "bg-forest text-lime"
                              : "bg-[#fcf0e1] text-[#a35e1a]"
                          }`}
                        >
                          {pendingAssessments}
                        </em>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
          <div className="flex flex-col gap-[2px]">
            <p className="m-0 mb-1.5 ml-2.5 text-[11px] font-semibold text-muted-light">
              系统配置
            </p>
            <Link
              href="/models"
              className="relative flex min-h-[38px] w-full items-center gap-[10px] rounded-[11px] px-2.5 text-left text-muted transition-colors duration-[160ms] hover:bg-[#f0f3ec] hover:text-ink"
              title="大模型配置"
              aria-label="大模型配置"
            >
              <span className="text-muted-light">
                <Icon name="cpu" size={18} />
              </span>
              <span className="flex-1 text-[13.5px]">大模型配置</span>
              <span className="rounded-[5px] border border-[#dce4d9] bg-[#f4f7f2] px-[5px] py-[1px] font-mono text-[9.5px] font-semibold text-muted">
                SDK
              </span>
            </Link>
          </div>
        </nav>

        <div className="relative z-[1] mt-auto rounded-[16px] border border-[#dde5d8] bg-[linear-gradient(160deg,#f4f8f1,#eef4ea)] p-3.5">
          <div className="flex items-center gap-2 text-[11.5px] font-medium text-ink-soft">
            <span className="grid h-6 w-6 place-items-center rounded-[7px] bg-[#dff0e3] text-emerald">
              <Icon name="target" size={14} />
            </span>
            <span>本周目标</span>
            <strong className="ml-auto font-serif text-[18px] leading-none font-normal text-forest tabular-nums">
              {db.goal.weeklyProgress}%
            </strong>
          </div>
          <p className="my-2 text-[12px] leading-[1.5] font-medium text-ink">
            {db.goal.title}
          </p>
          <div className="h-[5px] overflow-hidden rounded-full bg-[#dce6d8]">
            <i
              className="block h-full rounded-[inherit] bg-[linear-gradient(90deg,#2c7a4b,#5ba56c)] transition-[width] duration-300"
              style={{ width: `${db.goal.weeklyProgress}%` }}
            />
          </div>
          <button
            type="button"
            className="mt-2.5 flex items-center gap-1 border-0 bg-transparent p-0 text-[11.5px] font-semibold text-emerald transition-colors duration-150 hover:text-forest"
            onClick={() => handleNavigate("plan")}
          >
            查看计划 <Icon name="arrowRight" size={13} />
          </button>
        </div>

        <div className="relative z-[1] mt-3 flex items-center gap-2 border-t border-[var(--line)] pt-3">
          <button
            type="button"
            className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] border-0 px-1.5 py-1 text-left transition-colors duration-150 ${
              activeView === "user" ? "bg-[#e9f4ec]" : "bg-transparent hover:bg-[#f0f3ec]"
            }`}
            onClick={() => handleNavigate("user")}
            aria-label="打开用户中心"
            aria-current={activeView === "user" ? "page" : undefined}
          >
            <span className="grid h-8 w-8 flex-none place-items-center rounded-[10px] bg-[linear-gradient(145deg,#f3e5cd,#dfc9a5)] font-serif text-[14px] font-bold text-[#3f311f] shadow-[inset_0_1px_0_rgba(255,255,255,0.6)]">
              {db.profile.avatarChar}
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
              <strong className="truncate text-[12.5px] font-semibold text-ink">
                {db.profile.name}
              </strong>
              <small className="truncate text-[11px] text-muted-light">
                {db.profile.levelLabel}
              </small>
            </span>
          </button>
          <button
            type="button"
            className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border border-transparent bg-transparent text-muted transition-colors duration-150 hover:border-[var(--line)] hover:bg-white hover:text-ink"
            aria-label="设置与隐私"
            title="设置与隐私"
            onClick={() => setSettingsOpen(true)}
          >
            <Icon name="settings" size={17} />
          </button>
        </div>
      </aside>

      <main className="relative z-[2] flex h-dvh min-w-0 flex-col">
        <header className="relative z-20 flex h-14 flex-[0_0_56px] items-center justify-between border-b border-[var(--line)] bg-[rgba(251,252,249,0.84)] px-7 backdrop-blur-[16px]">
          <div className="flex items-center gap-2 text-[12.5px] text-muted-light">
            <span>{ROUTE_BY_ID[activeView].group}</span>
            <span className="opacity-50">
              <Icon name="chevronRight" size={13} />
            </span>
            <strong className="font-semibold text-ink">{ROUTE_BY_ID[activeView].label}</strong>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              className="relative flex h-[34px] w-[196px] items-center justify-start gap-2 rounded-[10px] border border-[var(--line)] bg-white px-2.5 text-[12px] text-muted shadow-xs transition-colors duration-150 hover:border-[var(--line-strong)] hover:text-ink"
              type="button"
              aria-label="全局搜索"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <Icon name="search" size={15} />
              <span className="flex-1 text-left">搜索知识点或资料…</span>
              <kbd className="rounded-[5px] border border-[#e2e7de] bg-[#f6f8f4] px-[5px] py-[1px] font-mono text-[10px] text-muted-light">
                ⌘K
              </kbd>
            </button>

            <button
              className="relative grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-transparent bg-transparent text-muted transition-colors duration-150 hover:border-[var(--line)] hover:bg-white hover:text-ink"
              type="button"
              aria-label={unreadCount > 0 ? `通知，有 ${unreadCount} 条未读` : "通知"}
              onClick={toggleNotifications}
            >
              <Icon name="bell" size={18} />
              {unreadCount > 0 && (
                <i className="absolute top-[6px] right-[6px] h-[7px] w-[7px] rounded-full border-[1.5px] border-[#fbfcf9] bg-orange" />
              )}
            </button>

            <button
              className={`relative inline-flex h-[34px] items-center gap-[6px] rounded-[10px] border px-3 text-[12.5px] font-semibold transition-all duration-[160ms] ${
                agentPanelOpen
                  ? "border-[#c7dfc9] bg-[#ebf5ee] text-forest hover:bg-[#e1f0e5] [&>svg:first-child]:text-emerald"
                  : "border-transparent bg-forest text-[#f4f8f0] shadow-[0_6px_14px_-4px_rgba(24,48,34,0.26)] hover:bg-forest-2 [&>svg:first-child]:text-lime"
              }`}
              type="button"
              aria-expanded={agentPanelOpen}
              aria-label={agentPanelOpen ? "收起伴学助手" : "展开伴学助手"}
              title={agentPanelOpen ? "收起伴学助手 (⌘J)" : "展开伴学助手 (⌘J)"}
              onClick={toggleAgentPanel}
            >
              <Icon name="sparkles" size={14} />
              <span>伴学助手</span>
              {isStreaming && !agentPanelOpen && (
                <i className="h-[6px] w-[6px] animate-[typing_1.2s_infinite_ease-in-out] rounded-full bg-lime" />
              )}
              <Icon name={agentPanelOpen ? "panelRightClose" : "panelRightOpen"} size={14} />
            </button>

            <NotificationPopover
              open={notificationsOpen}
              notifications={db.notifications}
              onMarkRead={(id) => void markNotificationRead(id)}
              onMarkAllRead={() => void markAllNotificationsRead()}
              onNavigate={handleNavigate}
              onClose={() => setNotificationsOpen(false)}
            />
          </div>
        </header>

        <div className="page-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeView}
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
            >
              {activeView === "today" && (
                <TodayView
                  db={db}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onToggleTodayTask={toggleTodayTask}
                />
              )}
              {activeView === "plan" && (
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
              {activeView === "diagnosis" && (
                <DiagnosisView
                  db={db}
                  overallMastery={overallMastery}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onSubmitQuickCheck={submitQuickCheck}
                />
              )}
              {activeView === "tutor" && (
                <TutorView
                  db={db}
                  notify={notify}
                  onNavigate={handleNavigate}
                  onSubmitTutorCheck={submitTutorCheck}
                  onQueueReview={queueTutorReview}
                />
              )}
              {activeView === "library" && (
                <LibraryView
                  db={db}
                  initialSelectedId={selectedMaterialId}
                  notify={notify}
                  onUploadMaterials={uploadMaterials}
                  onDeleteMaterial={deleteMaterial}
                />
              )}
              {activeView === "assessment" && (
                <AssessmentView
                  questions={questions}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onCompleteAssessment={completeAssessment}
                />
              )}
              {activeView === "report" && report && (
                <ReportView report={report} onAskAgent={askAgent} />
              )}
              {activeView === "user" && (
                <UserCenterView
                  key={`${db.profile.name}-${db.profile.levelLabel}-${db.goal.title}-${db.profile.weeklyHoursTarget}-${db.profile.explanationStyle}-${db.profile.remindersEnabled}`}
                  db={db}
                  overallMastery={overallMastery}
                  notify={notify}
                  onNavigate={handleNavigate}
                  onSaveSettings={saveSettings}
                  onResetDemo={resetWorkspace}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      <AgentPanel
        open={agentPanelOpen}
        currentView={activeView}
        messages={db.messages}
        isStreaming={isStreaming}
        onSend={(message) => void sendChatMessage(message, activeView)}
        onFeedback={(messageId, feedback) => void submitChatFeedback(messageId, feedback)}
        onClear={() => void clearChat()}
        onOpenCitation={handleOpenMaterialCitation}
        onCollapse={() => setAgentPanelOpen(false)}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        db={db}
        onNavigate={handleNavigate}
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
            className="fixed bottom-6 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full border border-[rgba(199,238,122,0.28)] bg-[rgba(24,48,34,0.95)] px-[18px] py-[10px] text-[13px] font-medium text-[#f4f8f0] shadow-[0_16px_36px_rgba(15,26,19,0.28)] backdrop-blur-[12px] [&_svg]:text-lime"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={SPRING_SNAPPY}
          >
            <Icon name="checkCircle" size={17} />
            <span>{toast}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Brand() {
  return (
    <div className="relative z-[1] flex min-h-[36px] items-center gap-2.5 px-2">
      <span
        className="relative inline-block h-[28px] w-[28px] flex-[0_0_28px] -rotate-3 rounded-[9px] bg-[linear-gradient(135deg,#1d3a29,var(--forest))] shadow-[0_6px_14px_rgba(24,48,34,0.18)]"
        aria-hidden="true"
      >
        <i className="absolute top-[6px] left-[7px] block h-[11px] w-[5px] rotate-[36deg] rounded-full bg-lime" />
        <i className="absolute top-[6px] left-[14px] block h-[8px] w-[5px] -rotate-[38deg] rounded-full bg-lime" />
        <i className="absolute right-[5px] bottom-[5px] block h-[5px] w-[5px] rounded-full bg-lime" />
      </span>
      <span className="text-[17px] font-bold tracking-[0.04em] text-forest">智学伴</span>
      <span className="rounded-[5px] border border-[#cfe3d4] bg-[#ebf5ee] px-[5px] py-[1px] text-[9px] leading-[1.3] font-bold tracking-[0.1em] text-emerald">
        AI
      </span>
    </div>
  );
}
