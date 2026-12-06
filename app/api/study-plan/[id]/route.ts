import { NextResponse, connection } from "next/server";
import type { LLMStoreData } from "@/lib/llm-types";
import { formatZodError, StudyPlanPatchSchema } from "@/lib/schemas";
import { executeStructuredSkill, studyReplanSkill } from "@/lib/skills";
import { formatNowTime, mutateDb, readDb } from "@/lib/store";
import type { StudyPlanTask, TodayTask } from "@/lib/types";
import { computeReportData } from "@/lib/workspace-seed";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  await connection();
  const { id } = await context.params;
  const db = await readDb();
  const plan = (db.studyPlans ?? []).find((p) => p.id === id);
  if (!plan) {
    return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
  }
  return NextResponse.json({ plan });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const raw = await request.json();
    const parsed = StudyPlanPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;

    let structuredReplan:
      | {
          adjustmentSummary: string;
          remedialTasks: {
            title: string;
            type: "概念" | "实战" | "测评" | "复盘";
            durationMinutes: number;
            deliverable: string;
            reason: string;
          }[];
          modelLabel: string;
        }
      | undefined;

    if (body.action === "replan") {
      const currentDb = await readDb();
      const targetPlan = (currentDb.studyPlans ?? []).find((p) => p.id === id);
      if (!targetPlan) {
        return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
      }
      const execution = await executeStructuredSkill(
        studyReplanSkill,
        {
          plan: targetPlan,
          db: currentDb,
          reason: body.reason,
        },
        { llmStore: body.llmStore as LLMStoreData | undefined },
      );
      structuredReplan = {
        adjustmentSummary: execution.data.adjustmentSummary,
        remedialTasks: execution.data.remedialTasks,
        modelLabel: execution.modelLabel,
      };
    }

    const { db, result } = await mutateDb((draft) => {
      const plans = draft.studyPlans ?? [];
      const plan = plans.find((p) => p.id === id);
      if (!plan) {
        return { notFound: true as const };
      }

      if (body.action === "toggleTask") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        const task = stage?.tasks.find((t) => t.id === body.taskId);
        if (!stage || !task) {
          return { taskNotFound: true as const };
        }
        task.completed =
          typeof body.completed === "boolean" ? body.completed : !task.completed;
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "syncToToday") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        if (!stage) {
          return { taskNotFound: true as const };
        }
        const defaultKpId = draft.knowledgePoints[0]?.id ?? "kp-di";
        const newTodayTasks: TodayTask[] = stage.tasks.map((t, index) => ({
          id: `t-plan-${Date.now()}-${index}`,
          title: t.title,
          type: t.type === "复盘" ? "概念" : t.type,
          durationMinutes: t.durationMinutes,
          description: `${stage.phaseLabel} · 产出：${t.deliverable}`,
          completed: t.completed,
          knowledgePointId: defaultKpId,
        }));
        draft.todayTasks = newTodayTasks;
        plan.updatedAt = formatNowTime();
        draft.auditEvents.unshift({
          id: `aud-sync-${Date.now()}`,
          action: "study_plan.synced_to_today",
          detail: `将计划「${plan.title}」的「${stage.title}」同步到今日学习（${newTodayTasks.length} 项任务）`,
          ruleVersion: "plan-sync-v1.0",
          createdAt: new Date().toISOString(),
        });
        return { ok: true as const, plan, syncedCount: newTodayTasks.length };
      }

      if (body.action === "updateMeta") {
        if (body.title !== undefined) plan.title = body.title;
        if (body.goal !== undefined) plan.goal = body.goal;
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "addTask") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        if (!stage) {
          return { taskNotFound: true as const };
        }
        const newTask: StudyPlanTask = {
          id: `spt-custom-${Date.now()}`,
          title: body.title,
          type: body.type,
          durationMinutes: body.durationMinutes,
          deliverable: body.deliverable,
          completed: false,
          sourceDocName: body.sourceDocName ?? plan.sourceDocuments[0]?.name,
        };
        stage.tasks.push(newTask);
        stage.estimatedMinutes = stage.tasks.reduce(
          (sum, t) => sum + t.durationMinutes,
          0,
        );
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "updateTask") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        const task = stage?.tasks.find((t) => t.id === body.taskId);
        if (!stage || !task) {
          return { taskNotFound: true as const };
        }
        if (body.title !== undefined) task.title = body.title;
        if (body.type !== undefined) task.type = body.type;
        if (body.durationMinutes !== undefined) {
          task.durationMinutes = body.durationMinutes;
        }
        if (body.deliverable !== undefined) task.deliverable = body.deliverable;
        stage.estimatedMinutes = stage.tasks.reduce(
          (sum, t) => sum + t.durationMinutes,
          0,
        );
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "deleteTask") {
        const stage = plan.stages.find((s) => s.id === body.stageId);
        if (!stage) {
          return { taskNotFound: true as const };
        }
        const idx = stage.tasks.findIndex((t) => t.id === body.taskId);
        if (idx === -1) {
          return { taskNotFound: true as const };
        }
        stage.tasks.splice(idx, 1);
        stage.estimatedMinutes = stage.tasks.reduce(
          (sum, t) => sum + t.durationMinutes,
          0,
        );
        plan.updatedAt = formatNowTime();
        return { ok: true as const, plan };
      }

      if (body.action === "replan") {
        const targetStage =
          plan.stages.find((s) => s.tasks.some((t) => !t.completed)) ?? plan.stages[0];

        if (targetStage && structuredReplan) {
          const baseTs = Date.now();
          structuredReplan.remedialTasks.forEach((rt, idx) => {
            const alreadyExists = targetStage.tasks.some((t) => t.title === rt.title);
            if (!alreadyExists) {
              targetStage.tasks.unshift({
                id: `spt-replan-${baseTs}-${idx}`,
                title: rt.title,
                type: rt.type,
                durationMinutes: rt.durationMinutes,
                deliverable: rt.deliverable,
                completed: false,
                sourceDocName: plan.sourceDocuments[0]?.name,
              });
            }
          });
          targetStage.estimatedMinutes = targetStage.tasks.reduce(
            (sum, t) => sum + t.durationMinutes,
            0,
          );
        }

        const reasonText =
          structuredReplan?.adjustmentSummary ??
          body.reason?.trim() ??
          "已根据最新学习进度优化剩余阶段节奏";

        plan.strategy = `${plan.strategy}（动态重排：${reasonText}）`;
        plan.updatedAt = formatNowTime();

        draft.auditEvents.unshift({
          id: `aud-replan-${Date.now()}`,
          action: "study_plan.replanned",
          detail: `动态调整学习计划「${plan.title}」：${reasonText}`,
          ruleVersion: "skill-study-replan-1.0.0",
          createdAt: new Date().toISOString(),
        });
        return { ok: true as const, plan };
      }

      return { notFound: true as const };
    });

    if ("notFound" in result) {
      return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
    }
    if ("taskNotFound" in result) {
      return NextResponse.json({ error: "未找到对应的阶段或任务" }, { status: 404 });
    }

    return NextResponse.json({
      plan: result.plan,
      studyPlans: db.studyPlans,
      todayTasks: db.todayTasks,
      auditEvents: db.auditEvents,
      report: computeReportData(db),
      syncedCount: "syncedCount" in result ? result.syncedCount : undefined,
      replanResult: structuredReplan,
    });
  } catch {
    return NextResponse.json({ error: "更新学习计划失败" }, { status: 400 });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const { db, result } = await mutateDb((draft) => {
    const existing = draft.studyPlans ?? [];
    const before = existing.length;
    draft.studyPlans = existing.filter((p) => p.id !== id);
    return draft.studyPlans.length < before;
  });

  if (!result) {
    return NextResponse.json({ error: "未找到对应的学习计划" }, { status: 404 });
  }

  return NextResponse.json({ studyPlans: db.studyPlans });
}
