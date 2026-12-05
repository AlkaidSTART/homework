import type { Metadata } from "next";
import StudyWorkspace from "../components/study-workspace";

export const metadata: Metadata = {
  title: "学习计划 · 智学伴",
  description: "上传学习文档由 AI 智能解析核心知识点，结合目标周期与每日节奏自动规划分阶段学习计划。",
};

export default function StudyPlanPage() {
  return <StudyWorkspace initialView="plan" />;
}
