import { NextResponse, connection } from "next/server";
import { readLLMStore } from "@/lib/llm-store";
import { listRegisteredSkills } from "@/lib/skills";
import { computeOverallMastery, readDb } from "@/lib/store";

export async function GET() {
  await connection();
  const [db, llmStore] = await Promise.all([readDb(), readLLMStore()]);
  const skills = listRegisteredSkills();

  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    workspace: {
      overallMastery: computeOverallMastery(db.knowledgePoints),
      todayTasksCount: db.todayTasks.length,
      materialsCount: db.materials.length,
      studyPlansCount: db.studyPlans?.length ?? 0,
      messagesCount: db.messages.length,
    },
    llm: {
      routingMode: llmStore.settings.mode,
      configuredModelsCount: llmStore.models.length,
      activeModelId: llmStore.settings.activeModelId,
    },
    skillsCount: skills.length,
  });
}
