import type { IconName } from "@/app/components/ui-icon";
import type { ViewId } from "@/lib/types";

export type RouteGroup = "学习闭环" | "知识工具" | "个人账户";

export interface WorkspaceRouteConfig {
  id: ViewId;
  path: string;
  label: string;
  commandLabel: string;
  group: RouteGroup;
  icon: IconName;
  hint: string;
}

export const WORKSPACE_ROUTES: WorkspaceRouteConfig[] = [
  {
    id: "today",
    path: "/",
    label: "今日学习",
    commandLabel: "今日学习工作台",
    group: "学习闭环",
    icon: "home",
    hint: "页面",
  },
  {
    id: "plan",
    path: "/plan",
    label: "学习计划",
    commandLabel: "AI 学习计划规划",
    group: "学习闭环",
    icon: "calendar",
    hint: "/plan",
  },
  {
    id: "diagnosis",
    path: "/",
    label: "学习诊断",
    commandLabel: "学习诊断与掌握图谱",
    group: "学习闭环",
    icon: "scan",
    hint: "页面",
  },
  {
    id: "tutor",
    path: "/",
    label: "AI 辅导",
    commandLabel: "AI 分步辅导",
    group: "学习闭环",
    icon: "message",
    hint: "页面",
  },
  {
    id: "library",
    path: "/",
    label: "资料库",
    commandLabel: "资料库与原文引用",
    group: "知识工具",
    icon: "book",
    hint: "页面",
  },
  {
    id: "assessment",
    path: "/",
    label: "模拟测评",
    commandLabel: "自适应模拟测评",
    group: "知识工具",
    icon: "target",
    hint: "页面",
  },
  {
    id: "report",
    path: "/",
    label: "学习报告",
    commandLabel: "第 49 周学习报告",
    group: "知识工具",
    icon: "chart",
    hint: "页面",
  },
  {
    id: "user",
    path: "/user",
    label: "用户中心",
    commandLabel: "用户中心与学习偏好",
    group: "个人账户",
    icon: "user",
    hint: "/user",
  },
];

export const ROUTE_BY_ID: Record<ViewId, WorkspaceRouteConfig> = WORKSPACE_ROUTES.reduce(
  (acc, route) => {
    acc[route.id] = route;
    return acc;
  },
  {} as Record<ViewId, WorkspaceRouteConfig>,
);

const GROUP_ORDER: RouteGroup[] = ["学习闭环", "知识工具", "个人账户"];

export const NAV_GROUPS: { label: RouteGroup; items: WorkspaceRouteConfig[] }[] = GROUP_ORDER.map(
  (group) => ({
    label: group,
    items: WORKSPACE_ROUTES.filter((route) => route.group === group),
  }),
);

export const NAV_COMMANDS = WORKSPACE_ROUTES.map((route) => ({
  id: route.id,
  label: route.commandLabel,
  icon: route.icon,
  hint: route.hint,
}));

export function getViewByPathname(pathname: string | null): ViewId | null {
  if (!pathname) return null;
  if (pathname === "/plan" || pathname.startsWith("/plan/")) {
    return "plan";
  }
  if (pathname === "/user" || pathname.startsWith("/user/")) {
    return "user";
  }
  return null;
}
