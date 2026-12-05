import { NextResponse, connection } from "next/server";
import {
  formatZodError,
  NotificationCreateSchema,
  NotificationPatchSchema,
} from "@/lib/schemas";
import { mutateDb, readDb } from "@/lib/store";
import type { NotificationItem } from "@/lib/types";

export async function GET(request: Request) {
  await connection();
  const { searchParams } = new URL(request.url);
  const unreadOnly = searchParams.get("unreadOnly") === "true";

  const db = await readDb();
  const unreadCount = db.notifications.filter((n) => !n.read).length;
  const notifications = unreadOnly
    ? db.notifications.filter((n) => !n.read)
    : db.notifications;

  return NextResponse.json({
    notifications,
    unreadCount,
    total: db.notifications.length,
  });
}

export async function POST(request: Request) {
  try {
    const raw = await request.json();
    const parsed = NotificationCreateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const created: NotificationItem = {
      id: `noti-${Date.now()}`,
      title: parsed.data.title,
      body: parsed.data.body,
      timeLabel: "刚刚",
      read: false,
      targetView: parsed.data.targetView,
    };

    const { db } = await mutateDb((draft) => {
      draft.notifications.unshift(created);
      if (draft.notifications.length > 50) {
        draft.notifications = draft.notifications.slice(0, 50);
      }
    });

    return NextResponse.json(
      {
        notification: created,
        notifications: db.notifications,
        unreadCount: db.notifications.filter((n) => !n.read).length,
      },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "创建通知失败" }, { status: 400 });
  }
}

export async function PATCH(request: Request) {
  try {
    const raw = await request.json();
    const parsed = NotificationPatchSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      );
    }

    const body = parsed.data;
    if (body.action !== "markAllRead" && !body.notificationId) {
      return NextResponse.json({ error: "缺少 notificationId" }, { status: 400 });
    }

    const { db, result } = await mutateDb((draft) => {
      if (body.action === "markAllRead") {
        draft.notifications = draft.notifications.map((n) => ({ ...n, read: true }));
        return { ok: true as const };
      }

      const target = draft.notifications.find((n) => n.id === body.notificationId);
      if (!target) {
        return { error: "未找到对应的通知", status: 404 as const };
      }
      target.read = body.action === "markRead";
      return { ok: true as const };
    });

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      notifications: db.notifications,
      unreadCount: db.notifications.filter((n) => !n.read).length,
    });
  } catch {
    return NextResponse.json({ error: "更新通知状态失败" }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  const readOnly = searchParams.get("readOnly") === "true";

  const { db, result } = await mutateDb((draft) => {
    if (id) {
      const idx = draft.notifications.findIndex((n) => n.id === id);
      if (idx === -1) {
        return { error: "未找到对应的通知", status: 404 as const };
      }
      draft.notifications.splice(idx, 1);
      return { ok: true as const };
    }

    if (readOnly) {
      draft.notifications = draft.notifications.filter((n) => !n.read);
      return { ok: true as const };
    }

    draft.notifications = [];
    return { ok: true as const };
  });

  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: result.status });
  }

  return NextResponse.json({
    notifications: db.notifications,
    unreadCount: db.notifications.filter((n) => !n.read).length,
  });
}
