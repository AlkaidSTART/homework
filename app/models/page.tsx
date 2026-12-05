import type { Metadata } from "next";
import { type ComponentType, Suspense } from "react";
import { connection } from "next/server";
import { readLLMStore, toPublicLLMStore } from "@/lib/llm-store";
import { ModelsConfigPage } from "../components/models-config-page";

export const metadata: Metadata = {
  title: "大模型配置 · 智学伴",
  description: "基于 Vercel AI SDK 管理多厂商大模型、兼容端点与智能体回退路由策略。",
};

async function ModelsConfigLoaderImpl() {
  await connection();
  const data = await readLLMStore();
  return <ModelsConfigPage initialData={toPublicLLMStore(data)} />;
}

// TypeScript 5.0 does not yet recognize async Server Components in JSX return types.
const ModelsConfigLoader = ModelsConfigLoaderImpl as unknown as ComponentType;

function ModelsConfigSkeleton() {
  return (
    <div className="flex h-dvh w-full flex-col overflow-hidden bg-canvas">
      <div className="h-12 flex-none border-b border-line bg-paper/80" />
      <div className="h-10 flex-none border-b border-line bg-surface-subtle" />
      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[310px_1fr] xl:grid-cols-[340px_1fr]">
        <div className="flex flex-col gap-2 border-r border-line bg-sidebar/60 p-3">
          <div className="skeleton-shimmer h-7 rounded-[7px]" />
          <div className="skeleton-shimmer h-12 rounded-[8px]" />
          <div className="skeleton-shimmer h-12 rounded-[8px]" />
        </div>
        <div className="flex flex-col gap-3 bg-paper p-5">
          <div className="skeleton-shimmer h-8 w-64 rounded-[8px]" />
          <div className="grid grid-cols-2 gap-4">
            <div className="skeleton-shimmer h-12 rounded-[8px]" />
            <div className="skeleton-shimmer h-12 rounded-[8px]" />
            <div className="skeleton-shimmer h-12 rounded-[8px]" />
            <div className="skeleton-shimmer h-12 rounded-[8px]" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ModelsPage() {
  return (
    <Suspense fallback={<ModelsConfigSkeleton />}>
      <ModelsConfigLoader />
    </Suspense>
  );
}
