import type { Metadata } from "next";
import { ModelsConfigPage } from "../components/models-config-page";

export const metadata: Metadata = {
  title: "大模型配置 · 智学伴",
  description: "基于 Vercel AI SDK 管理多厂商大模型、兼容端点与智能体回退路由策略。",
};

export default function ModelsPage() {
  return <ModelsConfigPage />;
}
