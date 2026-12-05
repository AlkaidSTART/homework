"use client";

import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";
import type { ViewId } from "@/lib/types";

const noopStorage: StateStorage = {
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {},
};

export type TutorTab = "explain" | "code" | "check";

interface UIState {
  currentView: ViewId;
  toast: string;
  commandPaletteOpen: boolean;
  notificationsOpen: boolean;
  settingsOpen: boolean;
  addTaskModalOpen: boolean;
  agentPanelOpen: boolean;
  selectedPlanDay: number;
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
  setAddTaskModalOpen: (open: boolean) => void;
  setAgentPanelOpen: (open: boolean) => void;
  toggleAgentPanel: () => void;
  setSelectedPlanDay: (day: number) => void;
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
      addTaskModalOpen: false,
      agentPanelOpen: false,
      selectedPlanDay: 5,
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
      setAddTaskModalOpen: (open) => set({ addTaskModalOpen: open }),
      setAgentPanelOpen: (open) => set({ agentPanelOpen: open }),
      toggleAgentPanel: () =>
        set((state) => ({ agentPanelOpen: !state.agentPanelOpen })),
      setSelectedPlanDay: (day) => set({ selectedPlanDay: day }),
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
          addTaskModalOpen: false,
        }),
    }),
    {
      name: "zhixueban-ui-state",
      storage: createJSONStorage(() =>
        typeof window !== "undefined" ? window.localStorage : noopStorage,
      ),
      partialize: (state) => ({
        currentView: state.currentView,
        agentPanelOpen: state.agentPanelOpen,
        selectedPlanDay: state.selectedPlanDay,
        selectedMaterialId: state.selectedMaterialId,
        activeTutorTab: state.activeTutorTab,
      }),
    },
  ),
);
