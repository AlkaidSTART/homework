"use client";

import Link from "next/link";
import { type CSSProperties, useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { MAXKB_CHAT_URL } from "@/lib/maxkb";
import { getViewByPathname, NAV_GROUPS, ROUTE_BY_ID } from "@/lib/routes";
import type { ViewId } from "@/lib/types";
import { useUIStore, useWorkspaceStore } from "@/store";
import { AgentPanel } from "./agent-panel";
import { HumanAuthDialog } from "./human-auth-dialog";
import { pageVariants, SPRING_SNAPPY } from "./motion-primitives";
import { CommandPalette, NotificationPopover, SettingsModal } from "./overlays";
import { ThemeToggle } from "./theme-toggle";
import { Icon } from "./ui-icon";
import {
  AssessmentView,
  DiagnosisView,
  LibraryView,
  ReportView,
  TutorView,
} from "./views/learning-views";
import { StudyPlanView } from "./views/study-plan-view";
import { TodayView } from "./views/today-plan-views";
import { UserCenterView } from "./views/user-center-view";

const SHELL_CLASS =
  "relative grid h-dvh w-full overflow-hidden bg-canvas transition-[grid-template-columns] duration-[260ms] ease-[cubic-bezier(0.22,1,0.36,1)]";

const SIDEBAR_BASE_CLASS =
  "flex h-dvh w-[232px] lg:w-full flex-col overflow-y-auto border-r border-line bg-sidebar px-3 pt-5 pb-3.5 text-ink";

export default function StudyWorkspace({ initialView }: { initialView?: ViewId } = {}) {
  const router = useRouter();
  const pathname = usePathname();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isResizingAgent, setIsResizingAgent] = useState(false);

  const currentView = useUIStore((s) => s.currentView);
  const toast = useUIStore((s) => s.toast);
  const commandPaletteOpen = useUIStore((s) => s.commandPaletteOpen);
  const notificationsOpen = useUIStore((s) => s.notificationsOpen);
  const settingsOpen = useUIStore((s) => s.settingsOpen);
  const agentPanelOpen = useUIStore((s) => s.agentPanelOpen);
  const agentPanelWidth = useUIStore((s) => s.agentPanelWidth);
  const selectedMaterialId = useUIStore((s) => s.selectedMaterialId);
  const navigate = useUIStore((s) => s.navigate);
  const notify = useUIStore((s) => s.notify);
  const setCommandPaletteOpen = useUIStore((s) => s.setCommandPaletteOpen);
  const toggleCommandPalette = useUIStore((s) => s.toggleCommandPalette);
  const setNotificationsOpen = useUIStore((s) => s.setNotificationsOpen);
  const toggleNotifications = useUIStore((s) => s.toggleNotifications);
  const setSettingsOpen = useUIStore((s) => s.setSettingsOpen);
  const setAgentPanelOpen = useUIStore((s) => s.setAgentPanelOpen);
  const setAgentPanelWidth = useUIStore((s) => s.setAgentPanelWidth);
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
  const submitQuickCheck = useWorkspaceStore((s) => s.submitQuickCheck);
  const submitTutorCheck = useWorkspaceStore((s) => s.submitTutorCheck);
  const queueTutorReview = useWorkspaceStore((s) => s.queueTutorReview);
  const uploadMaterials = useWorkspaceStore((s) => s.uploadMaterials);
  const deleteMaterial = useWorkspaceStore((s) => s.deleteMaterial);
  const generateStudyPlan = useWorkspaceStore((s) => s.generateStudyPlan);
  const toggleStudyPlanTask = useWorkspaceStore((s) => s.toggleStudyPlanTask);
  const syncPlanStageToToday = useWorkspaceStore((s) => s.syncPlanStageToToday);
  const deleteStudyPlan = useWorkspaceStore((s) => s.deleteStudyPlan);
  const completeAssessment = useWorkspaceStore((s) => s.completeAssessment);
  const sendChatMessage = useWorkspaceStore((s) => s.sendChatMessage);
  const humanAuthToken = useWorkspaceStore((s) => s.humanAuthToken);
  const humanAuthExpiresAt = useWorkspaceStore((s) => s.humanAuthExpiresAt);
  const humanChallengeOpen = useWorkspaceStore((s) => s.humanChallengeOpen);
  const pendingChatRequest = useWorkspaceStore((s) => s.pendingChatRequest);
  const openHumanChallenge = useWorkspaceStore((s) => s.openHumanChallenge);
  const completeHumanVerification = useWorkspaceStore((s) => s.completeHumanVerification);
  const cancelHumanVerification = useWorkspaceStore((s) => s.cancelHumanVerification);
  const resetHumanVerification = useWorkspaceStore((s) => s.resetHumanVerification);
  const submitChatFeedback = useWorkspaceStore((s) => s.submitChatFeedback);
  const clearChat = useWorkspaceStore((s) => s.clearChat);
  const markNotificationRead = useWorkspaceStore((s) => s.markNotificationRead);
  const markAllNotificationsRead = useWorkspaceStore((s) => s.markAllNotificationsRead);
  const saveSettings = useWorkspaceStore((s) => s.saveSettings);
  const resetWorkspace = useWorkspaceStore((s) => s.resetWorkspace);
  const diagnosisAnalysis = useWorkspaceStore((s) => s.diagnosisAnalysis);
  const diagnosisAnalyzing = useWorkspaceStore((s) => s.diagnosisAnalyzing);
  const runDiagnosisAnalysis = useWorkspaceStore((s) => s.runDiagnosisAnalysis);
  const reportInsights = useWorkspaceStore((s) => s.reportInsights);
  const reportAnalyzing = useWorkspaceStore((s) => s.reportAnalyzing);
  const generateReportInsights = useWorkspaceStore((s) => s.generateReportInsights);
  const tutorHint = useWorkspaceStore((s) => s.tutorHint);
  const tutorHintLoading = useWorkspaceStore((s) => s.tutorHintLoading);
  const requestTutorHint = useWorkspaceStore((s) => s.requestTutorHint);
  const assessmentGenerating = useWorkspaceStore((s) => s.assessmentGenerating);
  const assessmentFocusSummary = useWorkspaceStore((s) => s.assessmentFocusSummary);
  const assessmentModelLabel = useWorkspaceStore((s) => s.assessmentModelLabel);
  const generateAdaptiveAssessment = useWorkspaceStore((s) => s.generateAdaptiveAssessment);
  const reanalyzingMaterialId = useWorkspaceStore((s) => s.reanalyzingMaterialId);
  const reanalyzeMaterial = useWorkspaceStore((s) => s.reanalyzeMaterial);
  const replanningPlanId = useWorkspaceStore((s) => s.replanningPlanId);
  const replanStudyPlan = useWorkspaceStore((s) => s.replanStudyPlan);

  const isHumanVerified =
    Boolean(humanAuthToken) && typeof humanAuthExpiresAt === "number";
  const effectiveAgentPanelOpen = agentPanelOpen && isHumanVerified;

  useEffect(() => {
    if (!humanAuthToken || typeof humanAuthExpiresAt !== "number") return;
    const remaining = humanAuthExpiresAt - Date.now();
    if (remaining <= 0) {
      resetHumanVerification();
      return;
    }
    const timer = window.setTimeout(() => {
      resetHumanVerification();
    }, remaining);
    return () => window.clearTimeout(timer);
  }, [humanAuthToken, humanAuthExpiresAt, resetHumanVerification]);

  const prevPathnameRef = useRef(pathname);
  const prevAgentPanelOpenRef = useRef(effectiveAgentPanelOpen);

  useEffect(() => {
    if (prevAgentPanelOpenRef.current && !effectiveAgentPanelOpen) {
      resetHumanVerification();
    }
    prevAgentPanelOpenRef.current = effectiveAgentPanelOpen;
  }, [effectiveAgentPanelOpen, resetHumanVerification]);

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
    } else if (prevRouteView && useUIStore.getState().currentView === prevRouteView) {
      navigate("today");
    }
  }, [pathname, navigate]);

  const handleNavigate = useCallback(
    (view: ViewId) => {
      navigate(view);
      setMobileNavOpen(false);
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
      setMobileNavOpen(false);
      const targetPath = ROUTE_BY_ID.library.path;
      if (pathname !== targetPath) {
        router.push(targetPath);
      }
    },
    [openMaterialCitation, pathname, router],
  );

  const resolvedView: ViewId =
    getViewByPathname(pathname) ??
    ((currentView === "user" || currentView === "plan") && pathname === "/"
      ? (initialView ?? "today")
      : currentView);
  const activeView: ViewId = ROUTE_BY_ID[resolvedView] ? resolvedView : "today";

  const handleToggleAgentPanel = useCallback(() => {
    if (effectiveAgentPanelOpen) {
      setAgentPanelOpen(false);
      return;
    }
    if (humanChallengeOpen) {
      cancelHumanVerification();
      return;
    }
    const { humanAuthToken: token, humanAuthExpiresAt: expiresAt } =
      useWorkspaceStore.getState();
    const valid =
      Boolean(token) && typeof expiresAt === "number" && expiresAt > Date.now();
    if (valid) {
      setAgentPanelOpen(true);
    } else {
      openHumanChallenge();
    }
  }, [
    effectiveAgentPanelOpen,
    humanChallengeOpen,
    setAgentPanelOpen,
    cancelHumanVerification,
    openHumanChallenge,
  ]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        toggleCommandPalette();
      } else if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "j") {
        event.preventDefault();
        handleToggleAgentPanel();
      } else if (event.key === "Escape") {
        setMobileNavOpen(false);
        closeAllOverlays();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleCommandPalette, handleToggleAgentPanel, closeAllOverlays]);

  const askAgent = (prompt: string) => {
    const { humanAuthToken: token, humanAuthExpiresAt: expiresAt } =
      useWorkspaceStore.getState();
    const valid =
      Boolean(token) && typeof expiresAt === "number" && expiresAt > Date.now();
    if (MAXKB_CHAT_URL) {
      if (valid) {
        setAgentPanelOpen(true);
      } else {
        openHumanChallenge();
      }
      return;
    }
    if (valid) {
      setAgentPanelOpen(true);
    }
    void sendChatMessage(prompt, activeView);
  };

  const gridColsClass = effectiveAgentPanelOpen
    ? "grid-cols-1 md:grid-cols-[minmax(0,1fr)_min(var(--agent-w),48vw)] lg:grid-cols-[224px_minmax(0,1fr)_min(var(--agent-w),44vw)] xl:grid-cols-[224px_minmax(0,1fr)_var(--agent-w)]"
    : "grid-cols-1 md:grid-cols-[minmax(0,1fr)_0px] lg:grid-cols-[224px_minmax(0,1fr)_0px] xl:grid-cols-[224px_minmax(0,1fr)_0px]";

  const shellStyle = {
    "--agent-w": `${agentPanelWidth}px`,
  } as CSSProperties;

  if (loading && !db) {
    return (
      <div
        className={`${SHELL_CLASS} ${gridColsClass}`}
        style={shellStyle}
        aria-busy="true"
      >
        <aside className={`${SIDEBAR_BASE_CLASS} hidden lg:flex`} />
        <main className="relative z-[2] flex h-dvh min-w-0 flex-col">
          <header className="surface-glass relative z-20 flex h-14 flex-[0_0_56px] items-center justify-between border-b border-line px-4 sm:px-7">
            <div className="flex items-center gap-2 text-[13px] text-muted">
              <span>学习空间</span>
              <span className="opacity-60">
                <Icon name="chevronRight" size={13} />
              </span>
              <strong className="font-semibold text-ink">加载中…</strong>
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
        <aside className="relative z-[15] hidden h-dvh min-w-0 overflow-hidden border-l border-line bg-paper md:block" />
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

  const sidebarContent = (
    <>
      <div className="flex items-center justify-end lg:hidden">
        <button
          type="button"
          className="tiny-icon-button"
          onClick={() => setMobileNavOpen(false)}
          aria-label="关闭导航栏"
        >
          <Icon name="x" size={15} />
        </button>
      </div>

      <nav className="relative z-[1] mt-2 flex flex-col gap-5 lg:mt-1" aria-label="主导航">
        {NAV_GROUPS.map((group) => (
          <div className="flex flex-col gap-[2px]" key={group.label}>
            <p className="m-0 mb-1.5 ml-2.5 text-[11px] font-semibold tracking-[0.04em] text-muted-light">
              {group.label}
            </p>
            {group.items.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  className={`relative flex min-h-[38px] w-full items-center gap-[10px] rounded-[11px] border-0 bg-transparent px-2.5 text-left transition-colors duration-[160ms] ${
                    isActive
                      ? "font-semibold text-ink"
                      : "text-muted hover:bg-surface-hover hover:text-ink"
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
                      className="absolute inset-0 z-0 rounded-[11px] border border-line-strong bg-paper shadow-xs"
                      transition={SPRING_SNAPPY}
                    />
                  )}
                  <span className="relative z-[1] flex w-full items-center gap-[10px]">
                    <span className={isActive ? "text-accent" : "text-muted"}>
                      <Icon name={item.icon} size={18} />
                    </span>
                    <span className="flex-1 text-[13.5px]">{item.label}</span>
                    {item.id === "assessment" && pendingAssessments > 0 && (
                      <em
                        className={`grid h-[20px] min-w-[20px] place-items-center rounded-[6px] px-[5px] text-[11px] font-bold not-italic ${
                          isActive
                            ? "bg-[#ff6670] text-white"
                            : "bg-[var(--amber-bg)] text-amber"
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
          <p className="m-0 mb-1.5 ml-2.5 text-[11px] font-semibold tracking-[0.04em] text-muted-light">
            系统配置
          </p>
          <Link
            href="/models"
            className="relative flex min-h-[38px] w-full items-center gap-[10px] rounded-[11px] px-2.5 text-left text-muted transition-colors duration-[160ms] hover:bg-surface-hover hover:text-ink"
            title="大模型配置"
            aria-label="大模型配置"
            onClick={() => setMobileNavOpen(false)}
          >
            <span className="text-muted">
              <Icon name="cpu" size={18} />
            </span>
            <span className="flex-1 text-[13.5px]">大模型配置</span>
            <span className="rounded-[5px] border border-line bg-surface-subtle px-[6px] py-[1px] font-mono text-[11px] font-semibold text-muted">
              SDK
            </span>
          </Link>
        </div>
      </nav>

      <div className="relative z-[1] mt-auto flex items-center gap-2 border-t border-line pt-3">
        <button
          type="button"
          className={`flex min-w-0 flex-1 items-center gap-2.5 rounded-[10px] border-0 px-1.5 py-1 text-left transition-colors duration-150 ${
            activeView === "user" ? "bg-surface-tint" : "bg-transparent hover:bg-surface-hover"
          }`}
          onClick={() => handleNavigate("user")}
          aria-label="打开用户中心"
          aria-current={activeView === "user" ? "page" : undefined}
        >
          <span className="grid h-8 w-8 flex-none place-items-center rounded-[10px] border border-[var(--line-tint)] bg-surface-tint font-serif text-[14px] font-bold text-accent">
            {db.profile.avatarChar}
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <strong className="truncate text-[13px] font-semibold text-ink">
              {db.profile.name}
            </strong>
            <small className="truncate text-[11.5px] text-muted">
              {db.profile.levelLabel}
            </small>
          </span>
        </button>
        <button
          type="button"
          className="grid h-8 w-8 flex-none place-items-center rounded-[9px] border border-transparent bg-transparent text-muted transition-colors duration-150 hover:border-line hover:bg-paper hover:text-ink"
          aria-label="设置与隐私"
          title="设置与隐私"
          onClick={() => setSettingsOpen(true)}
        >
          <Icon name="settings" size={17} />
        </button>
      </div>
    </>
  );

  return (
    <div
      className={`${SHELL_CLASS} ${gridColsClass} ${isResizingAgent ? "!transition-none select-none" : ""}`}
      style={shellStyle}
    >
      <a href="#main-content" className="skip-link">
        跳至主要内容
      </a>

      {/* Desktop Sidebar */}
      <aside className={`${SIDEBAR_BASE_CLASS} relative z-[5] hidden lg:flex`} aria-label="侧边导航栏">
        {sidebarContent}
      </aside>

      {/* Mobile / Compact Sidebar Drawer */}
      <AnimatePresence>
        {mobileNavOpen && (
          <motion.div
            className="fixed inset-0 z-50 flex bg-[var(--backdrop)] backdrop-blur-[6px] lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobileNavOpen(false)}
          >
            <motion.aside
              className={SIDEBAR_BASE_CLASS}
              role="dialog"
              aria-modal="true"
              aria-label="移动导航菜单"
              initial={{ x: -240 }}
              animate={{ x: 0 }}
              exit={{ x: -240 }}
              transition={SPRING_SNAPPY}
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <main className="relative z-[2] flex h-dvh min-w-0 flex-col">
        <header className="surface-glass relative z-20 flex h-14 flex-[0_0_56px] items-center justify-between gap-3 border-b border-line px-4 sm:px-7">
          <div className="flex min-w-0 items-center gap-2 text-[13px] text-muted">
            <button
              type="button"
              className="tiny-icon-button lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
            >
              <Icon name="menu" size={16} />
            </button>
            <span className="hidden truncate sm:inline">{ROUTE_BY_ID[activeView].group}</span>
            <span className="hidden opacity-55 sm:inline">
              <Icon name="chevronRight" size={13} />
            </span>
            <strong className="truncate font-semibold text-ink">
              {ROUTE_BY_ID[activeView].label}
            </strong>
          </div>

          <div className="relative flex items-center gap-2">
            <button
              className={`relative flex h-[34px] items-center gap-2 rounded-[10px] border border-line bg-paper text-[12.5px] text-muted shadow-xs transition-colors duration-150 hover:border-line-strong hover:text-ink ${
                effectiveAgentPanelOpen
                  ? "w-[34px] justify-center px-0 xl:w-[204px] xl:justify-start xl:px-2.5"
                  : "justify-start px-2.5 sm:w-[204px]"
              }`}
              type="button"
              aria-label="全局搜索 (⌘K)"
              title="全局搜索 (⌘K)"
              onClick={() => setCommandPaletteOpen(true)}
            >
              <Icon name="search" size={15} />
              <span
                className={`hidden flex-1 text-left ${
                  effectiveAgentPanelOpen ? "xl:inline" : "sm:inline"
                }`}
              >
                搜索知识点或资料…
              </span>
              <kbd
                className={`hidden rounded-[5px] border border-line bg-surface-subtle px-[5px] py-[1px] font-mono text-[11px] text-muted ${
                  effectiveAgentPanelOpen ? "xl:inline" : "sm:inline"
                }`}
              >
                ⌘K
              </kbd>
            </button>

            <ThemeToggle />

            <button
              className="relative grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-transparent bg-transparent text-muted transition-colors duration-150 hover:border-line hover:bg-paper hover:text-ink"
              type="button"
              aria-label={unreadCount > 0 ? `通知，有 ${unreadCount} 条未读` : "通知"}
              aria-expanded={notificationsOpen}
              onClick={toggleNotifications}
            >
              <Icon name="bell" size={18} />
            </button>

            <button
              className={`relative inline-flex h-[34px] items-center gap-[6px] rounded-[10px] border px-3 text-[12.5px] font-semibold transition-all duration-[160ms] ${
                effectiveAgentPanelOpen
                  ? "border-line-strong bg-paper text-ink shadow-xs hover:bg-surface-hover [&>svg:first-child]:text-accent"
                  : "border-transparent bg-forest text-white shadow-xs hover:bg-forest-2 [&>svg:first-child]:text-[#ffd000]"
              }`}
              type="button"
              aria-expanded={effectiveAgentPanelOpen}
              aria-label={effectiveAgentPanelOpen ? "收起伴学助手" : "展开伴学助手"}
              title={effectiveAgentPanelOpen ? "收起伴学助手 (⌘J)" : "展开伴学助手 (⌘J)"}
              onClick={handleToggleAgentPanel}
            >
              <Icon name="sparkles" size={14} />
              <span className="hidden sm:inline">伴学助手</span>
              <Icon name={effectiveAgentPanelOpen ? "panelRightClose" : "panelRightOpen"} size={14} />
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

        <div
          id="main-content"
          tabIndex={-1}
          className="page-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain scroll-smooth outline-none"
        >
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
                <StudyPlanView
                  db={db}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onGenerateStudyPlan={generateStudyPlan}
                  onTogglePlanTask={toggleStudyPlanTask}
                  onSyncStageToToday={syncPlanStageToToday}
                  onDeleteStudyPlan={deleteStudyPlan}
                  onReplanStudyPlan={replanStudyPlan}
                  replanningPlanId={replanningPlanId}
                />
              )}
              {activeView === "diagnosis" && (
                <DiagnosisView
                  db={db}
                  overallMastery={overallMastery}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onSubmitQuickCheck={submitQuickCheck}
                  diagnosisAnalysis={diagnosisAnalysis}
                  diagnosisAnalyzing={diagnosisAnalyzing}
                  onRunDiagnosisAnalysis={runDiagnosisAnalysis}
                />
              )}
              {activeView === "tutor" && (
                <TutorView
                  db={db}
                  notify={notify}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onSubmitTutorCheck={submitTutorCheck}
                  onQueueReview={queueTutorReview}
                  tutorHint={tutorHint}
                  tutorHintLoading={tutorHintLoading}
                  onRequestTutorHint={requestTutorHint}
                />
              )}
              {activeView === "library" && (
                <LibraryView
                  db={db}
                  initialSelectedId={selectedMaterialId}
                  notify={notify}
                  onAskAgent={askAgent}
                  onUploadMaterials={uploadMaterials}
                  onDeleteMaterial={deleteMaterial}
                  onReanalyzeMaterial={reanalyzeMaterial}
                  reanalyzingMaterialId={reanalyzingMaterialId}
                />
              )}
              {activeView === "assessment" && (
                <AssessmentView
                  questions={questions}
                  onNavigate={handleNavigate}
                  onAskAgent={askAgent}
                  onCompleteAssessment={completeAssessment}
                  onGenerateAssessment={generateAdaptiveAssessment}
                  assessmentGenerating={assessmentGenerating}
                  assessmentFocusSummary={assessmentFocusSummary}
                  assessmentModelLabel={assessmentModelLabel}
                />
              )}
              {activeView === "report" && report && (
                <ReportView
                  report={report}
                  onAskAgent={askAgent}
                  reportInsights={reportInsights}
                  reportAnalyzing={reportAnalyzing}
                  onGenerateReportInsights={generateReportInsights}
                />
              )}
              {activeView === "user" && (
                <UserCenterView
                  key={`${db.profile.name}-${db.profile.levelLabel}-${db.profile.explanationStyle}-${db.profile.remindersEnabled}`}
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
        open={effectiveAgentPanelOpen}
        width={agentPanelWidth}
        currentView={activeView}
        messages={db.messages}
        isStreaming={isStreaming}
        isHumanVerified={isHumanVerified}
        onSend={(message) => void sendChatMessage(message, activeView)}
        onFeedback={(messageId, feedback) => void submitChatFeedback(messageId, feedback)}
        onClear={() => void clearChat()}
        onOpenCitation={handleOpenMaterialCitation}
        onCollapse={() => setAgentPanelOpen(false)}
        onResize={setAgentPanelWidth}
        onResizeStateChange={setIsResizingAgent}
      />

      <HumanAuthDialog
        open={humanChallengeOpen}
        pendingPrompt={pendingChatRequest?.raw}
        onVerified={(token, expiresAt) => {
          completeHumanVerification(token, expiresAt);
          notify("人机验证通过，已展开伴学助手");
        }}
        onClose={cancelHumanVerification}
      />

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        db={db}
        onNavigate={handleNavigate}
        onAskAgent={askAgent}
      />

      <SettingsModal
        key={db.profile.explanationStyle}
        open={settingsOpen}
        profile={db.profile}
        onClose={() => setSettingsOpen(false)}
        onSave={saveSettings}
        onResetDemo={resetWorkspace}
      />

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast-pill fixed bottom-6 left-1/2 z-[80] inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-[18px] py-[10px] text-[13px] font-medium"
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
