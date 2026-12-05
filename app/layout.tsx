import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "智学伴 · 个性化学习智能体",
  description: "根据学习证据持续调整计划的 AI 学习工作台。",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-CN" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
