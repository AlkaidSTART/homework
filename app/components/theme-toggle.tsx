"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./ui-icon";

const STORAGE_KEY = "zhixueban-theme";
const THEME_EVENT = "zhixueban-theme-change";

function getResolvedTheme(): "light" | "dark" {
  if (typeof document === "undefined") return "light";
  const explicit = document.documentElement.getAttribute("data-theme");
  return explicit === "dark" ? "dark" : "light";
}

function subscribe(callback: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const handler = () => callback();
  window.addEventListener(THEME_EVENT, handler);
  window.addEventListener("storage", handler);
  media.addEventListener("change", handler);
  return () => {
    window.removeEventListener(THEME_EVENT, handler);
    window.removeEventListener("storage", handler);
    media.removeEventListener("change", handler);
  };
}

export function ThemeToggle() {
  const theme = useSyncExternalStore(
    subscribe,
    getResolvedTheme,
    () => "light" as const,
  );

  const toggle = () => {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    window.dispatchEvent(new Event(THEME_EVENT));
  };

  return (
    <button
      type="button"
      onClick={toggle}
      className="relative grid h-[34px] w-[34px] place-items-center rounded-[10px] border border-transparent bg-transparent text-muted transition-colors duration-150 hover:border-line hover:bg-paper hover:text-ink"
      aria-label={theme === "dark" ? "切换至浅色模式" : "切换至深色模式"}
      title={theme === "dark" ? "切换至浅色模式" : "切换至深色模式"}
    >
      <Icon name={theme === "dark" ? "sun" : "moon"} size={17} />
    </button>
  );
}
