"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import { MAXKB_ENABLED } from "@/lib/maxkb";
import type { ViewId } from "@/lib/types";

const VALID_VIEWS: ReadonlySet<string> = new Set<ViewId>([
  "today",
  "diagnosis",
  "tutor",
  "library",
  "assessment",
  "report",
  "user",
]);

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export const DEFAULT_AGENT_PANEL_WIDTH = MAXKB_ENABLED ? 580 : 416;
export const MIN_AGENT_PANEL_WIDTH = MAXKB_ENABLED ? 500 : 340;
export const MAX_AGENT_PANEL_WIDTH = 580;

function clampAgentPanelWidth(width: unknown): number {
  if (typeof width !== "number" || !Number.isFinite(width)) {
    return DEFAULT_AGENT_PANEL_WIDTH;
  }
  return Math.min(MAX_AGENT_PANEL_WIDTH, Math.max(MIN_AGENT_PANEL_WIDTH, Math.round(width)));
}

export type TutorTab = "explain" | "code" | "check";

interface UIState {
  currentView: ViewId;
  toast: string;
  commandPaletteOpen: boolean;
  notificationsOpen: boolean;
  settingsOpen: boolean;
  agentPanelOpen: boolean;
  agentPanelWidth: number;
  selectedMaterialId: string;
  activeTutorTab: TutorTab;

  navigate: (view: ViewId) => void;
  notify: (message: string) => void;
  clearToast: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  setNotificationsOpen: (open: boolean) => void;
  toggleNotifications: () => void;
  setSettingsOpen: (open: boolean) => void;
  setAgentPanelOpen: (open: boolean) => void;
  toggleAgentPanel: () => void;
  setAgentPanelWidth: (width: number) => void;
  setSelectedMaterialId: (id: string) => void;
  setActiveTutorTab: (tab: TutorTab) => void;
  openMaterialCitation: (materialId?: string) => void;
  closeAllOverlays: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      currentView: "today",
      toast: "",
      commandPaletteOpen: false,
      notificationsOpen: false,
      settingsOpen: false,
      agentPanelOpen: false,
      agentPanelWidth: DEFAULT_AGENT_PANEL_WIDTH,
      selectedMaterialId: "",
      activeTutorTab: "explain",

      navigate: (view) => {
        set({ currentView: view, notificationsOpen: false });
        if (typeof document !== "undefined") {
          document.querySelector(".page-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
        }
      },

      notify: (message) => {
        set({ toast: message });
        if (toastTimer) clearTimeout(toastTimer);
        toastTimer = setTimeout(() => {
          set({ toast: "" });
          toastTimer = null;
        }, 2600);
      },

      clearToast: () => {
        if (toastTimer) {
          clearTimeout(toastTimer);
          toastTimer = null;
        }
        set({ toast: "" });
      },

      setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
      toggleCommandPalette: () =>
        set((state) => ({ commandPaletteOpen: !state.commandPaletteOpen })),

      setNotificationsOpen: (open) => set({ notificationsOpen: open }),
      toggleNotifications: () =>
        set((state) => ({ notificationsOpen: !state.notificationsOpen })),

      setSettingsOpen: (open) => set({ settingsOpen: open }),
      setAgentPanelOpen: (open) => set({ agentPanelOpen: open }),
      toggleAgentPanel: () =>
        set((state) => ({ agentPanelOpen: !state.agentPanelOpen })),
      setAgentPanelWidth: (width) => set({ agentPanelWidth: clampAgentPanelWidth(width) }),
      setSelectedMaterialId: (id) => set({ selectedMaterialId: id }),
      setActiveTutorTab: (tab) => set({ activeTutorTab: tab }),

      openMaterialCitation: (materialId) => {
        set((state) => ({
          currentView: "library",
          notificationsOpen: false,
          selectedMaterialId: materialId || state.selectedMaterialId,
        }));
        if (typeof document !== "undefined") {
          document.querySelector(".page-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
        }
      },

      closeAllOverlays: () =>
        set({
          commandPaletteOpen: false,
          notificationsOpen: false,
          settingsOpen: false,
        }),
    }),
    {
      name: "zhixueban-ui-state",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      partialize: (state) => ({
        currentView: state.currentView,
        agentPanelWidth: state.agentPanelWidth,
        selectedMaterialId: state.selectedMaterialId,
        activeTutorTab: state.activeTutorTab,
      }),
      merge: (persisted, current) => {
        const raw = (persisted as Partial<UIState> | undefined) ?? {};
        const nextView =
          raw.currentView && VALID_VIEWS.has(raw.currentView) ? raw.currentView : "today";
        return {
          ...current,
          ...raw,
          currentView: nextView,
          agentPanelOpen: false,
          agentPanelWidth: clampAgentPanelWidth(raw.agentPanelWidth),
        };
      },
    },
  ),
);
