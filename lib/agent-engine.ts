import type { ViewId, WorkspaceDatabase } from "./types";

export interface GeneratedAgentReply {
  body: string;
  citation?: string;
  citationMaterialId?: string;
}

export function generateContextualReply(
  rawMessage: string,
  db: WorkspaceDatabase,
  activeView: ViewId = "today",
): GeneratedAgentReply {
  const message = rawMessage.trim();
  const weakPoints = db.knowledgePoints.filter((kp) => kp.tone === "weak");
  const primaryWeak = weakPoints[0] ?? db.knowledgePoints[1];
  const firstMaterial = db.materials[0];
  const secondMaterial = db.materials[1] ?? firstMaterial;
  const completedToday = db.todayTasks.filter((t) => t.completed).length;

  if (message.includes("练习") || message.includes("题") || message.includes("出题")) {
    return {
      body: `好的，针对你当前较薄弱的「${primaryWeak?.name ?? "依赖注入方式"}」（当前掌握度 ${primaryWeak?.score ?? 54}%），先做一道场景判断：\n\n假设 OrderService 必须依赖 PaymentGateway 才能完成扣款，同时可选依赖 MetricsReporter 上报监控。如果把 PaymentGateway 写成 @Autowired 字段注入，在单元测试中直接 new OrderService() 会发生什么？\n\n先说出你的直觉，我会顺着你的思路追问，不直接抛答案。`,
      citation: firstMaterial ? `${firstMaterial.name.replace(/\.[^.]+$/, "")} · ${firstMaterial.quotePage}` : undefined,
      citationMaterialId: firstMaterial?.id,
    };
  }

  if (message.includes("计划") || message.includes("调整") || message.includes("安排") || message.includes("下周")) {
    const lockedCount = db.planTasks.filter((t) => t.locked).length;
    return {
      body: `我结合你的周目标（每周 ${db.profile.weeklyHoursTarget} 小时）和最新掌握度核对了一遍：\n\n1. 今日已完成 ${completedToday} / ${db.todayTasks.length} 个任务，剩余重点是把「必需 vs 可选依赖」规则迁移到代码。\n2. 你的 ${lockedCount} 项已锁定任务保持不动；未锁定槽位已优先给「${primaryWeak?.name ?? "依赖注入方式"}」补齐 20 分钟迁移练习。\n3. 下周重点转向「Bean 生命周期」，建议先做一次最小初始化回调实验再进测评。`,
      citation: "学习计划引擎 · planner-rule-v1.4",
    };
  }

  if (message.includes("例子") || message.includes("类比") || message.includes("代码")) {
    if (db.profile.explanationStyle === "code-first") {
      return {
        body: `直接看最小对比代码：\n\n// 推荐：构造器注入（必需依赖 + final 不可变）\npublic class OrderService {\n  private final PaymentGateway gateway;\n  public OrderService(PaymentGateway gateway) {\n    this.gateway = gateway;\n  }\n}\n\n离开 Spring 容器也能直接 new OrderService(mockGateway) 单测；而字段注入把依赖藏在私有字段里，启动前难以暴露缺失。`,
        citation: firstMaterial ? `${firstMaterial.name.replace(/\.[^.]+$/, "")} · ${firstMaterial.quotePage}` : undefined,
        citationMaterialId: firstMaterial?.id,
      };
    }
    return {
      body: `想象一家精品咖啡馆：CoffeeMaker 必须拿到 CoffeeBean 才能出杯。\n\n• 构造器注入 = 入职签合同时写明「必须带豆子才能开工」，缺了立刻报错；\n• Setter 注入 = 奶泡机是可选项，开业后有需要再接上；\n• 字段注入 = 偷偷把豆子塞进口袋，外人从门口完全看不出它依赖什么。\n\n你想接着看对应的 Java Bean 装配代码，还是直接做 1 道判断？`,
      citation: secondMaterial ? `${secondMaterial.name.replace(/\.[^.]+$/, "")} · ${secondMaterial.quotePage}` : undefined,
      citationMaterialId: secondMaterial?.id,
    };
  }

  if (message.includes("证据") || message.includes("诊断") || message.includes("薄弱")) {
    const failCount = db.evidence.filter((e) => e.outcome === "fail").length;
    return {
      body: `当前「${primaryWeak?.name ?? "依赖注入方式"}」判定为${primaryWeak?.status ?? "薄弱"}（${primaryWeak?.score ?? 54} 分，置信度 ${primaryWeak?.confidence ?? 82}%），依据如下：\n\n• 近 3 天累计 ${failCount} 条未通过记录，错误集中在“可选依赖误选构造器注入”；\n• 概念题作答犹豫 18 秒，说明规则尚未自动化。\n\n只要你在「模拟测评」或「诊断快速检查」中连续答对变式题，系统会立刻回写掌握度并解锁下一阶段。`,
      citation: "学习者模型 · 证据链记录",
    };
  }

  if (message.includes("报告") || message.includes("解读") || message.includes("总结")) {
    return {
      body: `本周你的核心突破是「从背定义转向按规则做判断」：\n\n• 强项稳固：IoC 容器达到 78%，3 类题型全部通过；\n• 最大提分点：依赖注入方式已从 48% 升至 ${primaryWeak?.score ?? 54}%，再完成 1 次代码迁移即可进入「发展中」；\n• 下周建议：压缩重复阅读时间，直接用 2 次小实验攻克 Bean 生命周期。`,
      citation: "第 49 周学习报告 · 实时计算",
    };
  }

  if (message.includes("资料") || message.includes("附件") || message.includes("上传")) {
    return {
      body: `当前知识库已索引 ${db.materials.length} 份资料（含《${firstMaterial?.name ?? "Spring 实战"}》）。你可以在「资料库」拖入新的 PDF、DOCX 或 Markdown，我会自动抽取知识点并把可定位的原文片段带进这里的每次回答。`,
      citation: firstMaterial ? `${firstMaterial.name.replace(/\.[^.]+$/, "")} · ${firstMaterial.quotePage}` : undefined,
      citationMaterialId: firstMaterial?.id,
    };
  }

  const viewHint: Record<ViewId, string> = {
    today: "今日学习路径",
    plan: "本周学习计划",
    diagnosis: "掌握度诊断图谱",
    tutor: "构造器注入辅导课",
    library: "个人知识资料库",
    assessment: "自适应模拟测评",
    report: "第 49 周学习报告",
    user: "用户中心与学习偏好",
  };

  return {
    body: `我结合你正在查看的「${viewHint[activeView]}」与当前薄弱点（${primaryWeak?.name ?? "依赖注入方式"}）来回答：\n\n判断注入方式只需一条硬规则——先问「离开这个依赖，对象还能正常工作吗？」不能就用构造器注入，可以再考虑 Setter 注入。\n\n需要我围绕这个点举个反例，还是直接出 1 道 30 秒小测验证？`,
    citation: firstMaterial ? `${firstMaterial.name.replace(/\.[^.]+$/, "")} · ${firstMaterial.quotePage}` : undefined,
    citationMaterialId: firstMaterial?.id,
  };
}
