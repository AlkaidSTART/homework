import { NextResponse, connection } from "next/server";
import { mutateDb, readDb } from "@/lib/store";
import type { StudyMaterial } from "@/lib/types";

function extractConceptsFromFilename(name: string): {
  concepts: string[];
  quote: string;
  quotePage: string;
} {
  const lower = name.toLowerCase();
  if (lower.includes("aop") || lower.includes("代理")) {
    return {
      concepts: ["AOP 切面", "动态代理", "Pointcut 表达式", "事务管理"],
      quote: "Spring AOP uses standard JDK dynamic proxies or CGLIB proxies to weave cross-cutting concerns cleanly.",
      quotePage: "P. 14",
    };
  }
  if (lower.includes("bean") || lower.includes("life") || lower.includes("生命")) {
    return {
      concepts: ["Bean 生命周期", "InitializingBean", "BeanPostProcessor", "销毁回调"],
      quote: "BeanPostProcessor callbacks execute before and after initialization, enabling Spring's dependency injection and proxying.",
      quotePage: "P. 23",
    };
  }
  if (lower.includes("mvc") || lower.includes("controller") || lower.includes("web")) {
    return {
      concepts: ["DispatcherServlet", "Controller 装配", "Service 分层", "请求映射"],
      quote: "Controllers should delegate business logic to injected Service beans rather than instantiating collaborators directly.",
      quotePage: "P. 19",
    };
  }
  return {
    concepts: ["依赖注入", "Spring Boot 自动装配", "Bean 配置", "组件扫描"],
    quote: "Prefer constructor injection for required collaborators so that every managed bean is initialized in a valid state.",
    quotePage: "P. 11",
  };
}

export async function GET() {
  await connection();
  const db = await readDb();
  return NextResponse.json({ materials: db.materials });
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") ?? "";
    const uploadedMeta: Array<{ name: string; sizeBytes: number }> = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const files = formData.getAll("files");
      for (const entry of files) {
        if (entry instanceof File) {
          uploadedMeta.push({ name: entry.name, sizeBytes: entry.size });
        }
      }
    } else {
      const body = (await request.json()) as {
        files?: Array<{ name: string; sizeBytes?: number }>;
      };
      for (const f of body.files ?? []) {
        if (f.name?.trim()) {
          uploadedMeta.push({ name: f.name.trim(), sizeBytes: f.sizeBytes ?? 145000 });
        }
      }
    }

    if (!uploadedMeta.length) {
      return NextResponse.json({ error: "请至少上传一份有效资料" }, { status: 400 });
    }

    const { db, result } = await mutateDb((draft) => {
      const created: StudyMaterial[] = uploadedMeta.slice(0, 4).map((file, index) => {
        const ext = file.name.split(".").pop()?.toUpperCase() || "FILE";
        const sizeLabel =
          file.sizeBytes > 1024 * 1024
            ? `${(file.sizeBytes / 1024 / 1024).toFixed(1)} MB`
            : `${Math.max(12, Math.round(file.sizeBytes / 1024))} KB`;
        const extracted = extractConceptsFromFilename(file.name);
        const pageCount = Math.max(6, Math.min(64, Math.round(file.sizeBytes / 42000) + 12));

        return {
          id: `mat-${Date.now()}-${index}`,
          name: file.name,
          format: ext,
          size: sizeLabel,
          pages: ext === "MD" ? `${pageCount} 段` : `${pageCount} 页`,
          uploadedAt: "刚刚",
          status: "ready",
          coverage: 86 + (index % 10),
          concepts: extracted.concepts,
          quote: extracted.quote,
          quotePage: extracted.quotePage,
        };
      });

      draft.materials = [...created, ...draft.materials];
      draft.notifications.unshift({
        id: `noti-${Date.now()}`,
        title: `资料解析完成 · ${created[0].name}`,
        body: `已抽取 ${created[0].concepts.length} 个知识点并建立原文引用索引。`,
        timeLabel: "刚刚",
        read: false,
        targetView: "library",
      });
      return created;
    });

    return NextResponse.json({ created: result, materials: db.materials }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "资料解析失败，请稍后重试" }, { status: 400 });
  }
}
