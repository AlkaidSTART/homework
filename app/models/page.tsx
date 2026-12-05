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
    <div className="h-dvh w-full overflow-y-auto bg-canvas">
      <div className="h-14 border-b border-line bg-paper/80" />
      <div className="page-content space-y-7">
        <div className="space-y-2.5">
          <div className="skeleton-shimmer h-4 w-36 rounded-full" />
          <div className="skeleton-shimmer h-8 w-64 rounded-[10px]" />
          <div className="skeleton-shimmer h-4 w-96 max-w-full rounded-[8px]" />
        </div>
        <div className="skeleton-shimmer h-[220px] rounded-[20px]" />
        <div className="space-y-4">
          <div className="skeleton-shimmer h-11 w-80 max-w-full rounded-[12px]" />
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="skeleton-shimmer h-[200px] rounded-[18px]" />
            <div className="skeleton-shimmer h-[200px] rounded-[18px]" />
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
