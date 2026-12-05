import type { Metadata } from "next";
import StudyWorkspace from "../components/study-workspace";

export const metadata: Metadata = {
  title: "用户中心 · 智学伴",
  description: "管理个人学习档案、阶段目标、AI 讲解偏好与本地工作台数据。",
};

export default function UserCenterPage() {
  return <StudyWorkspace initialView="user" />;
}
