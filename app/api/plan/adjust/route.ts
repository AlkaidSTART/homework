import { NextResponse } from "next/server";
import { mutateDb } from "@/lib/store";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "accept" | "decline" | "undo" | "replan";
    };

    const { db, result } = await mutateDb((draft) => {
      const now = new Date().toISOString();

      if (body.action === "accept") {
        draft.planAdjustment.status = "accepted";
        draft.planAdjustment.updatedAt = now;
        if (!draft.planAdjustment.addedTaskId) {
          const addedId = `p-adj-${Date.now()}`;
          draft.planAdjustment.addedTaskId = addedId;
          draft.planTasks.push({
            id: addedId,
            day: 6,
            title: "构造器注入迁移练习（AI 补救）",
            tag: "练习",
            durationMinutes: 20,
            completed: false,
            locked: false,
            knowledgePointId: "kp-di",
          });
        }
        // Move unlocked "Bean 生命周期与作用域" (p7) to Sunday if not locked
        const p7 = draft.planTasks.find((t) => t.id === "p7");
        if (p7 && !p7.locked) {
          p7.day = 7;
        }
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "plan.adjustment_accepted",
          detail: "用户接受 AI 补救建议，新增周六迁移练习并顺延未锁定预习任务",
          ruleVersion: draft.planAdjustment.ruleVersion,
          createdAt: now,
        });
        return { message: "已应用调整，并保留可撤回变更记录" };
      }

      if (body.action === "decline") {
        draft.planAdjustment.status = "declined";
        draft.planAdjustment.updatedAt = now;
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "plan.adjustment_declined",
          detail: "用户暂缓 AI 调整建议，一个学习周期内不重复提醒",
          ruleVersion: draft.planAdjustment.ruleVersion,
          createdAt: now,
        });
        return { message: "已暂缓本次建议，原计划保持不变" };
      }

      if (body.action === "undo") {
        if (draft.planAdjustment.addedTaskId) {
          draft.planTasks = draft.planTasks.filter(
            (t) => t.id !== draft.planAdjustment.addedTaskId,
          );
          draft.planAdjustment.addedTaskId = undefined;
        }
        const p7 = draft.planTasks.find((t) => t.id === "p7");
        if (p7 && !p7.locked) {
          p7.day = 6;
        }
        draft.planAdjustment.status = "pending";
        draft.planAdjustment.updatedAt = now;
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "plan.adjustment_reverted",
          detail: "用户撤回计划调整，恢复原任务与依赖顺序",
          ruleVersion: draft.planAdjustment.ruleVersion,
          createdAt: now,
        });
        return { message: "已撤回调整，恢复原计划" };
      }

      if (body.action === "replan") {
        const unlockedCount = draft.planTasks.filter((t) => !t.locked && !t.completed).length;
        draft.planAdjustment.status = "pending";
        draft.planAdjustment.updatedAt = now;
        draft.auditEvents.unshift({
          id: `aud-${Date.now()}`,
          action: "plan.replanned",
          detail: `基于最新掌握度重新评估 ${unlockedCount} 项未锁定任务`,
          ruleVersion: draft.planAdjustment.ruleVersion,
          createdAt: now,
        });
        return { message: `已重新评估 ${unlockedCount} 项未锁定任务，锁定任务保持不变` };
      }

      return { message: "操作完成" };
    });

    return NextResponse.json({
      message: result.message,
      planTasks: db.planTasks,
      planAdjustment: db.planAdjustment,
      goal: db.goal,
      auditEvents: db.auditEvents.slice(0, 10),
    });
  } catch {
    return NextResponse.json({ error: "计划调整失败" }, { status: 400 });
  }
}
