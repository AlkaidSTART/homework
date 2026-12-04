"use client";

import {
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
} from "react";
import { Icon, type IconName } from "./ui-icon";

type View = "today" | "plan" | "diagnosis" | "tutor" | "library" | "assessment" | "report";

type AgentMessage = {
  id: number;
  role: "assistant" | "user";
  body: string;
  citation?: string;
};

type NavItem = {
  id: View;
  label: string;
  icon: IconName;
};

const PAGE_META: Record<View, { label: string; eyebrow: string }> = {
  today: { label: "今日学习", eyebrow: "TODAY" },
  plan: { label: "学习计划", eyebrow: "PLAN" },
  diagnosis: { label: "学习诊断", eyebrow: "DIAGNOSIS" },
  tutor: { label: "AI 辅导", eyebrow: "TUTOR" },
  library: { label: "资料库", eyebrow: "LIBRARY" },
  assessment: { label: "模拟测评", eyebrow: "ASSESSMENT" },
  report: { label: "学习报告", eyebrow: "REPORT" },
};

const NAV_GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "学习闭环",
    items: [
      { id: "today", label: "今日学习", icon: "home" },
      { id: "plan", label: "学习计划", icon: "map" },
      { id: "diagnosis", label: "学习诊断", icon: "scan" },
      { id: "tutor", label: "AI 辅导", icon: "message" },
    ],
  },
  {
    label: "知识工具",
    items: [
      { id: "library", label: "资料库", icon: "book" },
      { id: "assessment", label: "模拟测评", icon: "target" },
      { id: "report", label: "学习报告", icon: "chart" },
    ],
  },
];

const INITIAL_AGENT_MESSAGES: AgentMessage[] = [
  {
    id: 1,
    role: "assistant",
    body: "早上好，林同学。我看过你昨天的练习：注入方式的选择题错了 2 道。今天先不背概念，我们用一段真实代码把依赖注入弄明白，好吗？",
  },
  {
    id: 2,
    role: "user",
    body: "好，为什么更推荐构造器注入？",
  },
  {
    id: 3,
    role: "assistant",
    body: "因为构造器注入把「必需依赖」变成了对象创建的前提：依赖缺失时，应用会立即失败，而不是等到调用方法时才出现空指针。\n\n它还让依赖关系清晰可见，也更容易写单元测试。字段注入看起来更短，但隐藏了依赖，违反了显式设计的原则。",
    citation: "《Spring 实战》第 3 章 · 依赖注入",
  },
];

const AGENT_QUICK_PROMPTS = ["再举一个例子", "出 3 道练习题", "帮我调整今日计划"];

function makeAgentReply(message: string) {
  if (message.includes("练习") || message.includes("题")) {
    return "可以。先做一道判断题：\n\n如果一个 Bean 只有通过反射才能把依赖写进字段，而构造器中没有声明它，这种设计是否更好？\n\n先别急着答，我会根据你的选择继续追问，而不是直接给答案。";
  }

  if (message.includes("计划") || message.includes("调整")) {
    return "我把今天的学习拆成了三步：先用 8 分钟厘清概念，再看 12 分钟代码示例，最后做 5 道针对练习。\n\n这样安排的依据是：你已经在概念题上稳定通过，但「注入方式选择」仍有 2 次错误，所以需要更多主动判断，而不是继续阅读。";
  }

  if (message.includes("例子") || message.includes("代码")) {
    return "想象一个咖啡店：CoffeeMaker 必须拿到一个 CoffeeBean 才能工作。构造器注入就像在招聘时明确要求「必须会做咖啡」；字段注入则像员工入职后才突然发现要学。\n\n对应到代码，把 CoffeeBean 放进 CoffeeMaker 的构造参数，Spring 就会在创建 CoffeeMaker 时自动传入一个可用的 Bean。";
  }

  if (message.includes("依赖") || message.includes("注入") || message.includes("Spring")) {
    return "抓住一个判断标准：依赖到底是不是这个对象正常工作所必需的？\n\n必需依赖优先用构造器注入；可选依赖再考虑 setter。字段注入虽然代码短，但它把对象真实依赖藏了起来，也让测试更麻烦。你可以先用这条规则判断两道题，我再帮你对照。";
  }

  return "我记下了。结合你当前的学习目标，我建议先从「依赖注入的三种方式」这个知识点入手，再用一道场景题确认是否真正理解。\n\n你可以继续追问，或者让我把这一步加入今天的学习计划。";
}

export default function StudyWorkspace() {
  const [view, setView] = useState<View>("today");
  const [messages, setMessages] = useState<AgentMessage[]>(INITIAL_AGENT_MESSAGES);
  const [isTyping, setIsTyping] = useState(false);
  const [toast, setToast] = useState("");
  const replyTimer = useRef<number | null>(null);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (replyTimer.current) window.clearTimeout(replyTimer.current);
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const notify = (message: string) => {
    setToast(message);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2400);
  };

  const navigate = (nextView: View) => {
    setView(nextView);
    document.querySelector(".page-scroll")?.scrollTo({ top: 0, behavior: "smooth" });
  };

  const askAgent = (prompt?: string) => {
    if (prompt) {
      window.setTimeout(() => sendAgentText(prompt), 120);
    }
  };

  const sendAgentText = (raw: string) => {
    const text = raw.trim();
    if (!text || isTyping) return;

    setMessages((current) => [
      ...current,
      { id: Date.now(), role: "user", body: text },
    ]);
    setIsTyping(true);

    if (replyTimer.current) window.clearTimeout(replyTimer.current);
    replyTimer.current = window.setTimeout(() => {
      const reply = makeAgentReply(text);
      setMessages((current) => [
        ...current,
        {
          id: Date.now() + 1,
          role: "assistant",
          body: reply,
          citation: reply.includes("Spring") ? "当前对话 · 学情上下文" : undefined,
        },
      ]);
      setIsTyping(false);
    }, 850);
  };

  return (
    <div className="study-app">
      <Sidebar currentView={view} onNavigate={navigate} />
      <main className="main-column">
        <Topbar currentView={view} />
        <div className="page-scroll">
          {view === "today" && (
            <TodayView onNavigate={navigate} onAskAgent={askAgent} />
          )}
          {view === "plan" && <PlanView notify={notify} onAskAgent={askAgent} />}
          {view === "diagnosis" && (
            <DiagnosisView onNavigate={navigate} onAskAgent={askAgent} />
          )}
          {view === "tutor" && <TutorView notify={notify} />}
          {view === "library" && <LibraryView notify={notify} />}
          {view === "assessment" && (
            <AssessmentView onNavigate={navigate} notify={notify} />
          )}
          {view === "report" && <ReportView onAskAgent={askAgent} />}
        </div>
      </main>

      <AgentPanel
        messages={messages}
        isTyping={isTyping}
        onSend={sendAgentText}
      />

      <div className={`toast ${toast ? "is-visible" : ""}`} role="status" aria-live="polite">
        <Icon name="checkCircle" size={18} />
        <span>{toast}</span>
      </div>
    </div>
  );
}

function Brand() {
  return (
    <div className="brand">
      <span className="brand-mark" aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      <span className="brand-word">智学伴</span>
      <span className="brand-beta">BETA</span>
    </div>
  );
}

function Sidebar({
  currentView,
  onNavigate,
}: {
  currentView: View;
  onNavigate: (view: View) => void;
}) {
  return (
    <aside className="sidebar">
      <Brand />
      <nav className="side-nav" aria-label="主导航">
        {NAV_GROUPS.map((group) => (
          <div className="nav-group" key={group.label}>
            <p>{group.label}</p>
            {group.items.map((item) => (
              <button
                key={item.id}
                className={currentView === item.id ? "active" : ""}
                type="button"
                title={item.label}
                aria-label={item.label}
                aria-current={currentView === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
              >
                <Icon name={item.icon} size={19} />
                <span>{item.label}</span>
                {item.id === "assessment" && <em>2</em>}
              </button>
            ))}
          </div>
        ))}
      </nav>

      <div className="sidebar-goal">
        <div className="sidebar-goal-head">
          <span className="goal-orb"><Icon name="target" size={17} /></span>
          <span>本周目标</span>
          <strong>68%</strong>
        </div>
        <p>完成依赖注入与 Bean 生命周期</p>
        <div className="goal-progress"><i /></div>
        <button type="button" onClick={() => onNavigate("plan")}>
          查看计划 <Icon name="arrowRight" size={15} />
        </button>
      </div>

      <div className="sidebar-bottom">
        <button type="button" className="settings-button" aria-label="设置与隐私" title="设置与隐私">
          <Icon name="settings" size={19} />
          <span>设置与隐私</span>
        </button>
        <button type="button" className="profile-chip" onClick={() => onNavigate("report")} aria-label="打开个人学习报告">
          <span className="avatar">林</span>
          <span className="profile-copy">
            <strong>林一凡</strong>
            <small>Java 进阶中</small>
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
      </div>
    </aside>
  );
}

function Topbar({ currentView }: { currentView: View }) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="breadcrumb">
          <span>学习空间</span>
          <Icon name="chevronRight" size={13} />
          <strong>{PAGE_META[currentView].label}</strong>
        </div>
      </div>
      <div className="topbar-actions">
        <div className="streak-pill"><Icon name="flame" size={16} /> 连续学习 <strong>12</strong> 天</div>
        <button className="icon-button search-button" type="button" aria-label="搜索">
          <Icon name="search" size={19} />
          <span>搜索</span>
          <kbd>⌘ K</kbd>
        </button>
        <button className="icon-button notification-button" type="button" aria-label="通知，有 2 条未读">
          <Icon name="bell" size={19} />
          <i />
        </button>
        <button className="avatar top-avatar" type="button" aria-label="林一凡的个人资料">林</button>
      </div>
    </header>
  );
}

function AgentPanel({
  messages,
  isTyping,
  onSend,
}: {
  messages: AgentMessage[];
  isTyping: boolean;
  onSend: (message: string) => void;
}) {
  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (element) {
      element.scrollTo({ top: element.scrollHeight, behavior: "smooth" });
    }
  }, [messages, isTyping]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!input.trim()) return;
    onSend(input);
    setInput("");
  };

  return (
    <aside className="agent-column" aria-label="伴学助手">
      <div className="agent-shell">
        <header className="agent-head">
          <div className="agent-identity">
            <span className="agent-logo"><Icon name="sparkles" size={20} /></span>
            <div>
              <div className="agent-name-line">
                <strong>伴学助手</strong>
                <span className="online-dot">在线</span>
              </div>
              <p>随时理解你的学习状态</p>
            </div>
          </div>
          <div className="agent-head-actions">
            <button type="button" aria-label="更多选项"><Icon name="more" size={19} /></button>
          </div>
        </header>

        <div className="agent-context">
          <span className="context-icon"><Icon name="code" size={16} /></span>
          <div>
            <small>当前学习上下文</small>
            <strong>Spring Boot · 依赖注入</strong>
          </div>
          <span className="context-page">03 / 06</span>
        </div>

        <div className="agent-thread" ref={scrollRef}>
          <div className="thread-date"><span>今天 09:42</span></div>
          {messages.map((message) => (
            <div key={message.id} className={`agent-message ${message.role}`}>
              {message.role === "assistant" && (
                <span className="agent-mini-avatar"><Icon name="sparkles" size={15} /></span>
              )}
              <div className="message-stack">
                <div className="message-bubble">
                  {message.body.split("\n").map((line, index) =>
                    line ? <p key={`${message.id}-${index}`}>{line}</p> : <br key={`${message.id}-br-${index}`} />,
                  )}
                </div>
                {message.citation && (
                  <button className="citation-chip" type="button">
                    <Icon name="bookOpen" size={13} />
                    {message.citation}
                    <Icon name="external" size={11} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {isTyping && (
            <div className="agent-message assistant">
              <span className="agent-mini-avatar"><Icon name="sparkles" size={15} /></span>
              <div className="typing-bubble" aria-label="伴学助手正在输入">
                <i /><i /><i />
              </div>
            </div>
          )}
        </div>

        <div className="agent-quick-prompts">
          {AGENT_QUICK_PROMPTS.map((prompt) => (
            <button key={prompt} type="button" onClick={() => onSend(prompt)} disabled={isTyping}>
              {prompt}
              <Icon name="arrowUpRight" size={12} />
            </button>
          ))}
        </div>

        <form className="agent-composer" onSubmit={submit}>
          <div className="composer-box">
            <button type="button" className="composer-tool" aria-label="添加附件" onClick={() => onSend("我想把这份资料加入学习上下文")}>
              <Icon name="paperclip" size={18} />
            </button>
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="接着问，或让我调整计划…"
              aria-label="向伴学助手提问"
            />
            <button type="button" className="composer-tool mic-button" aria-label="语音输入">
              <Icon name="mic" size={17} />
            </button>
            <button className="send-button" type="submit" disabled={!input.trim() || isTyping} aria-label="发送消息">
              <Icon name="send" size={17} />
            </button>
          </div>
          <p className="agent-disclaimer">
            <Icon name="sparkles" size={11} /> AI 生成内容仅供参考，重要结论请核对资料
          </p>
        </form>
      </div>
    </aside>
  );
}

type PageHeaderProps = {
  eyebrow: string;
  title: ReactNode;
  description: string;
  actions?: ReactNode;
};

function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow"><span />{eyebrow}</div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </div>
  );
}

type TodayTask = {
  id: number;
  title: string;
  type: string;
  duration: string;
  description: string;
};

const TODAY_TASKS: TodayTask[] = [
  {
    id: 1,
    title: "理解 IoC 与 DI 的核心区别",
    type: "概念",
    duration: "12 分钟",
    description: "用咖啡店类比建立第一层直觉",
  },
  {
    id: 2,
    title: "动手实现三种依赖注入方式",
    type: "实战",
    duration: "18 分钟",
    description: "在同一个 Spring Boot 项目中对比效果",
  },
  {
    id: 3,
    title: "完成 5 道针对性练习",
    type: "测评",
    duration: "12 分钟",
    description: "根据错因即时调整明日计划",
  },
];

function TodayView({
  onNavigate,
  onAskAgent,
}: {
  onNavigate: (view: View) => void;
  onAskAgent: (prompt?: string) => void;
}) {
  const [completed, setCompleted] = useState<boolean[]>([true, false, false]);
  const completedCount = completed.filter(Boolean).length;
  const activeTaskIndex = completed.findIndex((item) => !item);

  const toggleTask = (index: number) => {
    setCompleted((current) => current.map((value, taskIndex) => (taskIndex === index ? !value : value)));
  };

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="12月4日 · 星期五"
        title={<>早上好，林同学 <span className="title-spark">✦</span></>}
        description="今天的学习已经根据昨天的答题情况重新排好了。"
        actions={
          <>
            <button className="button secondary compact" type="button" onClick={() => onNavigate("report")}>
              <Icon name="chart" size={17} /> 查看进展
            </button>
            <button className="button primary compact" type="button" onClick={() => onNavigate("tutor")}>
              <Icon name="play" size={15} /> 开始学习
            </button>
          </>
        }
      />

      <section className="hero-card">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="kicker-icon"><Icon name="sparkles" size={14} /></span>
            今日学习路径已更新
            <span className="kicker-change">+1 个补救任务</span>
          </div>
          <h2>把依赖注入，<br />从「看懂」练到「会用」。</h2>
          <p>昨天有 2 道错题集中在注入方式的选择上。今天用 42 分钟，完成概念、代码和迁移练习。</p>
          <div className="hero-actions">
            <button className="button lime" type="button" onClick={() => onNavigate("tutor")}>
              继续学习 <Icon name="arrowRight" size={17} />
            </button>
            <button className="button glass" type="button" onClick={() => onNavigate("plan")}>
              查看完整安排
            </button>
          </div>
        </div>

        <div className="hero-visual" aria-label="本周目标完成 68%">
          <div className="hero-orbit orbit-one" />
          <div className="hero-orbit orbit-two" />
          <div className="floating-note note-top">
            <span className="floating-icon"><Icon name="flame" size={13} /></span>
            <span><strong>12 天</strong><small>连续学习</small></span>
          </div>
          <div className="progress-orb">
            <div className="progress-orb-inner">
              <span className="orb-caption">本周目标</span>
              <strong>68<small>%</small></strong>
              <span className="orb-meta">还差 2 个任务</span>
            </div>
          </div>
          <div className="floating-note note-bottom">
            <span className="mini-check"><Icon name="check" size={12} /></span>
            <span><strong>依赖注入</strong><small>掌握度 +12%</small></span>
          </div>
        </div>
      </section>

      <div className="quick-stats">
        <article className="stat-card">
          <div className="stat-icon green"><Icon name="clock" size={18} /></div>
          <div>
            <span>今日专注</span>
            <strong>26 <small>分钟</small></strong>
          </div>
          <span className="stat-trend positive">+8%</span>
        </article>
        <article className="stat-card">
          <div className="stat-icon yellow"><Icon name="flame" size={18} /></div>
          <div>
            <span>连续学习</span>
            <strong>12 <small>天</small></strong>
          </div>
          <div className="mini-week" aria-label="本周学习 5 天">
            {[1, 2, 3, 4, 5, 6, 7].map((day) => <i key={day} className={day <= 5 ? "done" : ""} />)}
          </div>
        </article>
        <article className="stat-card">
          <div className="stat-icon lavender"><Icon name="target" size={18} /></div>
          <div>
            <span>今日任务</span>
            <strong>{completedCount} <small>/ 3</small></strong>
          </div>
          <div className="tiny-progress"><i style={{ width: `${(completedCount / 3) * 100}%` }} /></div>
        </article>
      </div>

      <div className="home-grid">
        <section className="card learning-path-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">TODAY&apos;S PATH</span>
              <h3>今日学习路径</h3>
            </div>
            <span className="duration-badge"><Icon name="clock" size={14} /> 42 分钟</span>
          </div>

          <div className="path-list">
            {TODAY_TASKS.map((task, index) => {
              const done = completed[index];
              const active = index === activeTaskIndex;
              return (
                <article key={task.id} className={`path-item ${done ? "is-done" : ""} ${active ? "is-active" : ""}`}>
                  <button
                    className="task-check"
                    type="button"
                    aria-label={done ? `标记${task.title}为未完成` : `完成${task.title}`}
                    aria-pressed={done}
                    onClick={() => toggleTask(index)}
                  >
                    {done ? <Icon name="check" size={14} /> : <span>{String(index + 1).padStart(2, "0")}</span>}
                  </button>
                  <div className="path-copy">
                    <div className="path-title-row">
                      <h4>{task.title}</h4>
                      <span className={`task-type type-${task.type}`}>{task.type}</span>
                    </div>
                    <p>{task.description}</p>
                  </div>
                  <div className="path-meta">
                    <span>{task.duration}</span>
                    {active && (
                      <button type="button" className="round-link" onClick={() => onNavigate("tutor")} aria-label="开始当前任务">
                        <Icon name="arrowRight" size={17} />
                      </button>
                    )}
                    {done && <span className="done-label">已完成</span>}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="path-footer">
            <span><Icon name="lightbulb" size={15} /> 完成全部任务后，AI 会自动更新明日计划</span>
            <button type="button" onClick={() => onNavigate("assessment")}>去测评 <Icon name="arrowRight" size={14} /></button>
          </div>
        </section>

        <div className="home-side-stack">
          <section className="card insight-card">
            <div className="insight-top">
              <span className="ai-badge"><Icon name="sparkles" size={15} /></span>
              <span>AI 学情洞察</span>
              <span className="confidence">置信度 82%</span>
            </div>
            <h3>你的薄弱点不在语法，而在「何时选哪种注入」。</h3>
            <p>两次错题都发生在可选依赖和必需依赖的判断上。建议先建立判断规则，再进入代码。</p>
            <div className="evidence-row">
              <span><i /> 2 道错题</span>
              <span><i /> 回答犹豫 18s</span>
            </div>
            <button type="button" className="text-button" onClick={() => onAskAgent("帮我理解什么时候该用构造器注入，什么时候该用 setter 注入")}>
              和 AI 聊聊这个盲点 <Icon name="arrowUpRight" size={15} />
            </button>
          </section>

          <section className="card rhythm-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">THIS WEEK</span>
                <h3>本周节奏</h3>
              </div>
              <button type="button" className="tiny-icon-button" onClick={() => onNavigate("plan")} aria-label="查看本周计划">
                <Icon name="arrowUpRight" size={16} />
              </button>
            </div>
            <div className="rhythm-bars">
              {[42, 68, 36, 82, 58, 24, 16].map((height, index) => (
                <div className="rhythm-day" key={index}>
                  <div className="bar-track"><i className={index === 4 ? "today" : index < 4 ? "done" : ""} style={{ height: `${height}%` }} /></div>
                  <span>{["一", "二", "三", "四", "五", "六", "日"][index]}</span>
                </div>
              ))}
            </div>
            <div className="rhythm-note"><span className="pulse-dot" /> 周五状态最佳，适合安排一次迁移练习</div>
          </section>
        </div>
      </div>
    </div>
  );
}

type PlanTask = {
  id: string;
  day: number;
  title: string;
  tag: string;
  duration: string;
};

const PLAN_DAYS = [
  { day: 1, label: "一", date: "30" },
  { day: 2, label: "二", date: "1" },
  { day: 3, label: "三", date: "2" },
  { day: 4, label: "四", date: "3" },
  { day: 5, label: "五", date: "4", today: true },
  { day: 6, label: "六", date: "5" },
  { day: 7, label: "日", date: "6" },
];

const PLAN_TASKS: PlanTask[] = [
  { id: "p1", day: 2, title: "Java 注解与反射回顾", tag: "复习", duration: "20 分钟" },
  { id: "p2", day: 2, title: "阅读 Spring IoC 容器基础", tag: "资料", duration: "25 分钟" },
  { id: "p3", day: 4, title: "Bean 的定义与作用域", tag: "概念", duration: "20 分钟" },
  { id: "p4", day: 5, title: "依赖注入：从 IoC 到三种注入方式", tag: "核心", duration: "25 分钟" },
  { id: "p5", day: 5, title: "阅读《Spring 实战》3.1–3.2", tag: "资料", duration: "15 分钟" },
  { id: "p6", day: 5, title: "5 道依赖注入自测题", tag: "练习", duration: "15 分钟" },
  { id: "p7", day: 6, title: "Bean 生命周期与作用域", tag: "预习", duration: "30 分钟" },
  { id: "p8", day: 6, title: "构造器注入迁移练习", tag: "练习", duration: "20 分钟" },
  { id: "p9", day: 7, title: "周复盘：绘制知识地图", tag: "复盘", duration: "20 分钟" },
];

function PlanView({
  notify,
  onAskAgent,
}: {
  notify: (message: string) => void;
  onAskAgent: (prompt?: string) => void;
}) {
  const [selectedDay, setSelectedDay] = useState(5);
  const [doneTasks, setDoneTasks] = useState<Record<string, boolean>>({ p3: true, p4: true });
  const [lockedTasks, setLockedTasks] = useState<string[]>(["p5"]);
  const [adjustment, setAdjustment] = useState<"pending" | "accepted" | "declined">("pending");

  const dayTasks = PLAN_TASKS.filter((task) => task.day === selectedDay);
  const totalDone = Object.values(doneTasks).filter(Boolean).length;
  const selectedLabel = PLAN_DAYS.find((day) => day.day === selectedDay)?.today
    ? "今天"
    : `周${PLAN_DAYS.find((day) => day.day === selectedDay)?.label}`;

  const toggleTask = (id: string) => {
    if (lockedTasks.includes(id)) {
      notify("该任务已锁定，请先解锁再修改");
      return;
    }
    setDoneTasks((current) => ({ ...current, [id]: !current[id] }));
  };

  const toggleLock = (id: string) => {
    setLockedTasks((current) =>
      current.includes(id) ? current.filter((taskId) => taskId !== id) : [...current, id],
    );
  };

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="11月30日 – 12月6日"
        title={<>一周学习计划</>}
        description="每一天都有明确产出，也可以随时锁定或调整任务。"
        actions={
          <>
            <button className="button secondary compact" type="button" onClick={() => onAskAgent("帮我检查本周学习计划是否合理")}>
              <Icon name="sparkles" size={16} /> 让 AI 检查
            </button>
            <button className="button primary compact" type="button" onClick={() => notify("已根据最近的测评结果重新规划未锁定任务")}>
              <Icon name="refresh" size={16} /> 重新规划
            </button>
          </>
        }
      />

      <section className="plan-overview">
        <div className="plan-overview-copy">
          <span className="section-kicker">WEEK 49</span>
          <h2>本周再用 3 小时 20 分钟，完成依赖注入模块。</h2>
          <p>比原计划少 40 分钟。AI 已将重复讲解替换为一次迁移练习。</p>
        </div>
        <div className="overview-metrics">
          <div><span>计划完成</span><strong>{totalDone}<small> / 9</small></strong></div>
          <div><span>预计时长</span><strong>3.3<small> 小时</small></strong></div>
          <div><span>任务锁定</span><strong>{lockedTasks.length}<small> 项</small></strong></div>
        </div>
      </section>

      <section className="week-strip card" aria-label="本周日期">
        {PLAN_DAYS.map((day) => (
          <button
            key={day.day}
            className={`${selectedDay === day.day ? "selected" : ""} ${day.today ? "today" : ""}`}
            type="button"
            onClick={() => setSelectedDay(day.day)}
          >
            <span>周{day.label}</span>
            <strong>{day.date}</strong>
            <i className={PLAN_TASKS.some((task) => task.day === day.day) ? "has-task" : ""} />
          </button>
        ))}
      </section>

      <div className="plan-layout">
        <section className="card plan-list-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">{selectedLabel.toUpperCase()} · TASKS</span>
              <h3>{selectedLabel}的学习任务</h3>
            </div>
            <button className="tiny-icon-button" type="button" aria-label="添加任务" onClick={() => notify("新建任务功能将在接入后端后开放")}>
              <Icon name="plus" size={17} />
            </button>
          </div>

          <div className="plan-tasks">
            {dayTasks.length > 0 ? dayTasks.map((task) => {
              const done = Boolean(doneTasks[task.id]);
              const locked = lockedTasks.includes(task.id);
              return (
                <article className={`plan-task ${done ? "done" : ""} ${locked ? "locked" : ""}`} key={task.id}>
                  <div className="plan-task-time">
                    <span>{task.duration.split(" ")[0]}</span>
                    <small>MIN</small>
                  </div>
                  <button className="task-check" type="button" onClick={() => toggleTask(task.id)} aria-label={done ? "标记未完成" : "标记完成"}>
                    {done ? <Icon name="check" size={14} /> : <span />}
                  </button>
                  <div className="plan-task-copy">
                    <div>
                      <h4>{task.title}</h4>
                      <span className={`task-type type-${task.tag}`}>{task.tag}</span>
                    </div>
                    <p>{task.duration} · {locked ? "已锁定，不参与自动调整" : "可随学习反馈动态调整"}</p>
                  </div>
                  <button
                    className={`lock-button ${locked ? "is-locked" : ""}`}
                    type="button"
                    onClick={() => toggleLock(task.id)}
                    aria-label={locked ? "解锁任务" : "锁定任务"}
                  >
                    <Icon name={locked ? "lock" : "unlock"} size={17} />
                  </button>
                </article>
              );
            }) : (
              <div className="empty-state small-empty">
                <span><Icon name="calendar" size={24} /></span>
                <h4>这一天暂时没有任务</h4>
                <p>把缓冲时间留给复盘，也是一种计划。</p>
              </div>
            )}
          </div>

          <div className="plan-legend">
            <span><Icon name="lock" size={13} /> 锁定任务不会被 AI 自动修改</span>
            <button type="button" onClick={() => notify("计划已导出为日历文件")}><Icon name="download" size={14} /> 导出日历</button>
          </div>
        </section>

        <div className="side-stack">
          <section className={`card adjustment-card ${adjustment !== "pending" ? "resolved" : ""}`}>
            <div className="adjustment-head">
              <span className="ai-badge"><Icon name="sparkles" size={15} /></span>
              <div>
                <small>计划调整建议</small>
                <h3>{adjustment === "accepted" ? "调整已应用" : adjustment === "declined" ? "调整已暂缓" : "补一个迁移练习"}</h3>
              </div>
              <span className="change-count">2 项</span>
            </div>
            {adjustment === "pending" ? (
              <>
                <div className="change-row added">
                  <span>新增</span>
                  <div><strong>构造器注入迁移练习</strong><small>明天 · 20 分钟</small></div>
                </div>
                <div className="change-row moved">
                  <span>顺延</span>
                  <div><strong>Bean 生命周期预习</strong><small>周日 · 仍保留原任务</small></div>
                </div>
                <p className="adjust-reason"><Icon name="lightbulb" size={14} /> 依据：依赖方式选择题连续 2 次未达标。</p>
                <div className="adjust-actions">
                  <button className="button primary full" type="button" onClick={() => { setAdjustment("accepted"); notify("已应用调整，并保留变更记录"); }}>
                    接受调整
                  </button>
                  <button className="button ghost full" type="button" onClick={() => { setAdjustment("declined"); notify("已暂缓这次建议，一个学习周期内不会重复提醒"); }}>
                    暂不调整
                  </button>
                </div>
              </>
            ) : (
              <div className="resolved-state">
                <span className="resolved-icon"><Icon name={adjustment === "accepted" ? "check" : "clock"} size={20} /></span>
                <p>{adjustment === "accepted" ? "新增任务已加入明天，所有变更都可以在记录中撤回。" : "原计划保持不变，明天会继续观察你的答题表现。"}</p>
                <button type="button" className="text-button" onClick={() => setAdjustment("pending")}>
                  {adjustment === "accepted" ? "撤回调整" : "重新考虑"} <Icon name="arrowRight" size={14} />
                </button>
              </div>
            )}
          </section>

          <section className="card plan-why-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">WHY THIS PLAN</span>
                <h3>为什么这样安排？</h3>
              </div>
              <span className="question-mark">?</span>
            </div>
            <ul className="reason-list">
              <li><span>01</span><p><strong>先补先修缺口</strong>注解与反射是理解 IoC 的前置知识。</p></li>
              <li><span>02</span><p><strong>小步实践</strong>每个概念后紧跟一次代码任务，避免只看不练。</p></li>
              <li><span>03</span><p><strong>间隔复习</strong>周日的复盘会再次提取本周核心知识。</p></li>
            </ul>
            <button type="button" className="text-button" onClick={() => onAskAgent("为什么我的计划里要安排注解与反射的复习？")}>
              继续追问计划依据 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>
        </div>
      </div>
    </div>
  );
}

const KNOWLEDGE_POINTS = [
  { name: "IoC 容器", score: 78, status: "已掌握", tone: "strong", note: "3 次不同题型均通过" },
  { name: "依赖注入方式", score: 54, status: "薄弱", tone: "weak", note: "注入方式判断题错误 2 次" },
  { name: "Bean 生命周期", score: 42, status: "薄弱", tone: "weak", note: "尚未完成实际代码验证" },
  { name: "配置管理", score: 68, status: "发展中", tone: "growing", note: "基础题正确，迁移题不稳定" },
  { name: "AOP 基础", score: 0, status: "未评估", tone: "new", note: "完成当前模块后进入" },
];

function DiagnosisView({
  onNavigate,
  onAskAgent,
}: {
  onNavigate: (view: View) => void;
  onAskAgent: (prompt?: string) => void;
}) {
  const [answer, setAnswer] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const correctAnswer = 1;

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="最近更新 · 今天 09:20"
        title={<>先看清会什么，<br className="desktop-break" />再决定学什么。</>}
        description="诊断结论来自你的描述、5 道自适应题和最近的任务行为。"
        actions={
          <>
            <span className="status-chip complete"><i /> 诊断已完成</span>
            <button className="button secondary compact" type="button" onClick={() => onAskAgent("根据我的诊断报告，重新分析我的薄弱点")}>
              <Icon name="refresh" size={16} /> 重新诊断
            </button>
          </>
        }
      />

      <div className="diagnosis-grid">
        <section className="card mastery-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">KNOWLEDGE MAP</span>
              <h3>Java 与 Spring Boot 掌握图谱</h3>
            </div>
            <div className="mastery-score">
              <strong>62</strong><span>/100</span>
            </div>
          </div>

          <div className="mastery-summary">
            <div className="summary-ring"><span>整体</span><strong>62</strong></div>
            <div className="summary-copy">
              <strong>基础概念已建立，实践证据仍然不足。</strong>
              <p>优先修复「依赖注入方式」和「Bean 生命周期」，再进入配置管理与 AOP。</p>
            </div>
            <span className="mastery-delta">+6 本周</span>
          </div>

          <div className="knowledge-list">
            {KNOWLEDGE_POINTS.map((point) => (
              <div className="knowledge-row" key={point.name}>
                <div className="knowledge-name">
                  <span className={`knowledge-dot ${point.tone}`} />
                  <strong>{point.name}</strong>
                  <span className={`knowledge-status ${point.tone}`}>{point.status}</span>
                </div>
                <div className="knowledge-bar-row">
                  <div className="knowledge-bar"><i className={point.tone} style={{ width: `${point.score}%` }} /></div>
                  <strong>{point.score > 0 ? `${point.score}%` : "—"}</strong>
                </div>
                <p>{point.note}</p>
              </div>
            ))}
          </div>

          <div className="diagnosis-actions">
            <button className="button primary" type="button" onClick={() => onNavigate("plan")}>
              生成补救计划 <Icon name="arrowRight" size={16} />
            </button>
            <button className="button secondary" type="button" onClick={() => onAskAgent("帮我解释诊断报告中依赖注入薄弱的具体证据")}>
              查看判定依据
            </button>
          </div>
        </section>

        <div className="side-stack">
          <section className="card evidence-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">EVIDENCE</span>
                <h3>薄弱点证据</h3>
              </div>
              <span className="evidence-count">3 条</span>
            </div>
            <div className="evidence-main">
              <span className="evidence-icon"><Icon name="alert" size={20} /></span>
              <div>
                <small>依赖注入方式 · 判断失误</small>
                <p>「可选依赖应优先使用构造器注入」——你选择了“正确”。</p>
              </div>
            </div>
            <div className="evidence-timeline">
              <div><i /><span>今天 09:18</span><strong>迁移题未通过</strong></div>
              <div><i /><span>昨天 20:42</span><strong>概念题未通过</strong></div>
              <div><i className="mint" /><span>前天 19:10</span><strong>讲解任务完成</strong></div>
            </div>
            <button className="text-button" type="button" onClick={() => onAskAgent("我想查看依赖注入薄弱点的完整证据记录")}>
              查看完整证据 <Icon name="arrowUpRight" size={14} />
            </button>
          </section>

          <section className="next-step-card">
            <span className="next-step-number">01</span>
            <div>
              <small>建议从这里开始</small>
              <h3>用「必需 / 可选」二分法重新判断依赖</h3>
              <p>预计 18 分钟 · 2 个示例 + 3 道变式题</p>
            </div>
            <button type="button" onClick={() => onNavigate("tutor")} aria-label="开始建议学习">
              <Icon name="arrowRight" size={18} />
            </button>
          </section>
        </div>
      </div>

      <section className="card quick-check-card">
        <div className="quick-check-copy">
          <span className="eyebrow"><span />验证一下</span>
          <h3>2 分钟快速检查</h3>
          <p>这道题会立即验证你对“构造器注入”的判断，并更新诊断置信度。</p>
          <span className="question-number">问题 01 / 03</span>
        </div>
        <div className="quick-check-question">
          <p className="question-text">如果一个类必须依赖另一个 Bean 才能正常工作，下面哪种注入方式更合适？</p>
          <div className="answer-options">
            {["字段注入", "构造器注入", "Setter 注入", "方法注入"].map((option, index) => (
              <button
                key={option}
                className={`${answer === index ? "selected" : ""} ${submitted && index === correctAnswer ? "correct" : ""} ${submitted && answer === index && index !== correctAnswer ? "wrong" : ""}`}
                type="button"
                onClick={() => !submitted && setAnswer(index)}
                disabled={submitted}
              >
                <span>{String.fromCharCode(65 + index)}</span>{option}
              </button>
            ))}
          </div>
          {submitted ? (
            <div className={`answer-feedback ${answer === correctAnswer ? "success" : "review"}`}>
              <Icon name={answer === correctAnswer ? "checkCircle" : "lightbulb"} size={18} />
              <div>
                <strong>{answer === correctAnswer ? "判断正确，诊断置信度已提升。" : "还差一步：必需依赖优先使用构造器注入。"}</strong>
                <p>构造器会强制在对象创建时提供依赖，避免运行期出现缺失依赖。</p>
              </div>
            </div>
          ) : (
            <button className="button primary check-submit" type="button" onClick={() => setSubmitted(true)} disabled={answer === null}>
              提交答案 <Icon name="arrowRight" size={15} />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}

type TutorTab = "explain" | "code" | "check";

const CODE_SAMPLE = `@Configuration
public class CoffeeConfig {

  @Bean
  public CoffeeBean coffeeBean() {
    return new ArabicaCoffeeBean();
  }

  @Bean
  public CoffeeMaker coffeeMaker(CoffeeBean bean) {
    return new CoffeeMaker(bean);
  }
}`;

function TutorView({ notify }: { notify: (message: string) => void }) {
  const [tab, setTab] = useState<TutorTab>("explain");
  const [understanding, setUnderstanding] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(CODE_SAMPLE);
      notify("代码已复制到剪贴板");
    } catch {
      notify("复制失败，请长按选择代码");
    }
  };

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="当前任务 · 依赖注入"
        title={<>把「构造器注入」<br className="desktop-break" />真正讲明白。</>}
        description="AI 已结合当前任务、昨天的错题和上传资料生成这节讲解。"
        actions={<span className="ai-generated-chip"><Icon name="sparkles" size={14} /> AI 生成 · 已核对 2 份资料</span>}
      />

      <div className="tutor-layout">
        <section className="card tutor-main-card">
          <div className="tutor-tabs" role="tablist" aria-label="辅导内容">
            <button className={tab === "explain" ? "active" : ""} type="button" role="tab" aria-selected={tab === "explain"} onClick={() => setTab("explain")}>
              <Icon name="lightbulb" size={16} /> 分步讲解
            </button>
            <button className={tab === "code" ? "active" : ""} type="button" role="tab" aria-selected={tab === "code"} onClick={() => setTab("code")}>
              <Icon name="code" size={16} /> 示例代码
            </button>
            <button className={tab === "check" ? "active" : ""} type="button" role="tab" aria-selected={tab === "check"} onClick={() => setTab("check")}>
              <Icon name="checkCircle" size={16} /> 理解检查
            </button>
          </div>

          {tab === "explain" && (
            <div className="tutor-tab-content">
              <div className="tutor-intro">
                <span className="tutor-number">01</span>
                <div>
                  <span className="section-kicker">先抓住一句话</span>
                  <h2>构造器注入，把依赖从「藏起来」变成「写在门口」。</h2>
                  <p>如果一个对象没有某个依赖就无法工作，就应该在创建它时明确要求这个依赖。Spring 会在构造对象前准备好并传入它。</p>
                </div>
              </div>

              <div className="explain-steps">
                <article>
                  <span>1</span>
                  <div>
                    <small>WHY · 为什么需要</small>
                    <h3>让「缺失依赖」提前暴露</h3>
                    <p>字段注入可能让对象先创建成功，直到调用方法才出现空指针。构造器注入会在应用启动时就失败，问题更早、更清楚。</p>
                  </div>
                </article>
                <article>
                  <span>2</span>
                  <div>
                    <small>HOW · 怎么判断</small>
                    <h3>先问：它是必需品还是可选项？</h3>
                    <p>必需依赖使用构造器注入；可选依赖才考虑 setter 注入。字段注入虽然更短，但会隐藏对象真实依赖。</p>
                    <div className="rule-pills">
                      <span><i className="mint" /> 必需 → 构造器</span>
                      <span><i className="sand" /> 可选 → Setter</span>
                    </div>
                  </div>
                </article>
                <article>
                  <span>3</span>
                  <div>
                    <small>TRANSFER · 迁移到代码</small>
                    <h3>在 CoffeeMaker 中试一次</h3>
                    <p>把 CoffeeBean 放进 CoffeeMaker 的构造参数，再观察 Spring 如何自动注入。这是从“看懂”走向“会用”的关键一步。</p>
                    <button className="inline-code-link" type="button" onClick={() => setTab("code")}>
                      查看对应的 Java 代码 <Icon name="arrowRight" size={14} />
                    </button>
                  </div>
                </article>
              </div>

              <div className="tutor-bottom-note">
                <Icon name="info" size={16} />
                <span>这不是唯一写法。BeanFactory 和 ApplicationContext 等概念会在后续任务中继续展开。</span>
              </div>
            </div>
          )}

          {tab === "code" && (
            <div className="tutor-tab-content code-tab-content">
              <div className="code-intro">
                <div>
                  <span className="section-kicker">示例代码</span>
                  <h2>把依赖写进构造参数</h2>
                  <p>下面是一个最小化的 Spring Boot 配置示例。注意 CoffeeMaker 的构造器参数。</p>
                </div>
                <button className="button secondary compact" type="button" onClick={copyCode}>
                  <Icon name="copy" size={15} /> 复制代码
                </button>
              </div>
              <div className="code-window">
                <div className="code-window-bar">
                  <span><i /><i /><i /></span>
                  <strong>CoffeeConfig.java</strong>
                  <span>Java</span>
                </div>
                <pre><code>{CODE_SAMPLE}</code></pre>
              </div>
              <div className="code-annotation">
                <span className="annotation-index">01</span>
                <div><strong>Bean 声明</strong><p><code>@Bean</code> 告诉 Spring：这个方法返回的对象由容器管理。</p></div>
              </div>
              <div className="code-annotation">
                <span className="annotation-index">02</span>
                <div><strong>构造器参数注入</strong><p>Spring 发现了 CoffeeBean 参数，会先准备一个 Bean，再调用构造器。</p></div>
              </div>
              <button className="button primary code-next" type="button" onClick={() => setTab("check")}>
                我理解了，去验证 <Icon name="arrowRight" size={15} />
              </button>
            </div>
          )}

          {tab === "check" && (
            <div className="tutor-tab-content check-tab-content">
              <span className="eyebrow"><span />理解检查 · 01</span>
              <h2>如果 CoffeeMaker 的依赖是可选的，哪种方式更合适？</h2>
              <p className="check-lead">别查资料，先凭直觉选择。回答后我会解释原因。</p>
              <div className="large-answer-options">
                {["字段注入", "构造器注入", "Setter 注入"].map((option, index) => (
                  <button
                    key={option}
                    className={`${understanding === index ? "selected" : ""} ${checked && index === 2 ? "correct" : ""} ${checked && understanding === index && index !== 2 ? "wrong" : ""}`}
                    type="button"
                    onClick={() => !checked && setUnderstanding(index)}
                    disabled={checked}
                  >
                    <span>{String.fromCharCode(65 + index)}</span>
                    <strong>{option}</strong>
                    <small>{index === 0 ? "代码最短，但隐藏依赖" : index === 1 ? "强制提供必需依赖" : "适合可选依赖，可后续设置"}</small>
                  </button>
                ))}
              </div>
              {checked ? (
                <div className={`answer-feedback ${understanding === 2 ? "success" : "review"}`}>
                  <Icon name={understanding === 2 ? "checkCircle" : "lightbulb"} size={18} />
                  <div>
                    <strong>{understanding === 2 ? "正确，你已经抓住“可选”这个关键词。" : "再想一步：可选依赖不该强制在构造时提供。"}</strong>
                    <p>Setter 注入允许对象先创建，再按需设置依赖。不过如果依赖是必需的，构造器注入仍然更清晰。</p>
                  </div>
                </div>
              ) : (
                <button className="button primary check-submit" type="button" disabled={understanding === null} onClick={() => setChecked(true)}>
                  检查理解 <Icon name="arrowRight" size={15} />
                </button>
              )}
              {checked && (
                <div className="check-complete">
                  <Icon name="checkCircle" size={17} />
                  <span>本次理解检查已计入学习证据</span>
                  <button type="button" onClick={() => notify("已加入复习队列，明天会安排一次间隔复习")}>加入复习队列</button>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="tutor-side">
          <section className="card lesson-goal-card">
            <span className="section-kicker">LESSON GOAL</span>
            <h3>这节结束后，你应该能…</h3>
            <ul>
              <li><Icon name="check" size={14} /> 区分 IoC 与 DI</li>
              <li><Icon name="check" size={14} /> 解释构造器注入的优势</li>
              <li><Icon name="check" size={14} /> 判断必需 / 可选依赖</li>
            </ul>
            <div className="lesson-time"><Icon name="clock" size={14} /> 建议用时 18 分钟</div>
          </section>

          <section className="card citation-card">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">SOURCES</span>
                <h3>本次引用</h3>
              </div>
              <Icon name="bookOpen" size={18} />
            </div>
            <button type="button">
              <span className="file-type pdf">PDF</span>
              <span><strong>Spring 实战 · 第 3 章</strong><small>依赖注入 · 第 42–47 页</small></span>
              <Icon name="chevronRight" size={15} />
            </button>
            <button type="button">
              <span className="file-type doc">DOC</span>
              <span><strong>课堂讲义 03</strong><small>IoC 与 DI 概念对照</small></span>
              <Icon name="chevronRight" size={15} />
            </button>
          </section>

          <section className="up-next-card">
            <span>接下来</span>
            <h3>用 5 道题确认是否真正掌握</h3>
            <p>AI 会根据你的选择，自动调整明天的练习难度。</p>
            <button type="button" onClick={() => notify("练习已生成，可以在模拟测评中完成")}>
              进入练习 <Icon name="arrowRight" size={15} />
            </button>
          </section>
        </aside>
      </div>
    </div>
  );
}

type StudyDocument = {
  id: number;
  name: string;
  format: string;
  size: string;
  pages: string;
  uploadedAt: string;
  status: "ready" | "processing";
  concepts: string[];
};

const INITIAL_DOCUMENTS: StudyDocument[] = [
  {
    id: 1,
    name: "Spring 实战 · 第 3 章.pdf",
    format: "PDF",
    size: "4.2 MB",
    pages: "48 页",
    uploadedAt: "今天 08:56",
    status: "ready",
    concepts: ["IoC 容器", "依赖注入", "构造器注入", "Bean 生命周期"],
  },
  {
    id: 2,
    name: "课堂讲义 03 - IoC 与 DI.docx",
    format: "DOCX",
    size: "1.1 MB",
    pages: "12 页",
    uploadedAt: "昨天 19:16",
    status: "ready",
    concepts: ["控制反转", "依赖查找", "依赖注入方式"],
  },
  {
    id: 3,
    name: "Spring 官方文档摘录.md",
    format: "MD",
    size: "86 KB",
    pages: "9 段",
    uploadedAt: "12月2日",
    status: "ready",
    concepts: ["ApplicationContext", "BeanFactory"],
  },
];

function LibraryView({ notify }: { notify: (message: string) => void }) {
  const [documents, setDocuments] = useState<StudyDocument[]>(INITIAL_DOCUMENTS);
  const [selectedId, setSelectedId] = useState(1);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const selectedDocument = documents.find((document) => document.id === selectedId) ?? documents[0];

  const addFiles = (fileList: FileList | File[]) => {
    const files = Array.from(fileList).slice(0, 4);
    if (!files.length) return;

    const createdAt = Date.now();
    const additions: StudyDocument[] = files.map((file, index) => {
      const extension = file.name.split(".").pop()?.toUpperCase() ?? "FILE";
      return {
        id: createdAt + index,
        name: file.name,
        format: extension,
        size: file.size > 1024 * 1024
          ? `${(file.size / 1024 / 1024).toFixed(1)} MB`
          : `${Math.max(1, Math.round(file.size / 1024))} KB`,
        pages: "识别中",
        uploadedAt: "刚刚",
        status: "processing",
        concepts: [],
      };
    });

    setDocuments((current) => [...additions, ...current]);
    setSelectedId(additions[0].id);
    notify(`正在解析 ${additions.length} 份资料，通常需要几秒钟`);

    window.setTimeout(() => {
      setDocuments((current) => current.map((document) => {
        const added = additions.find((item) => item.id === document.id);
        return added
          ? {
              ...document,
              status: "ready",
              pages: "16 页",
              concepts: ["依赖注入", "Bean 配置", "组件扫描"],
            }
          : document;
      }));
    }, 1600);
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.files) addFiles(event.target.files);
    event.target.value = "";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    addFiles(event.dataTransfer.files);
  };

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="知识来源 · 3 份已解析"
        title={<>把资料变成<br className="desktop-break" />可学习、可引用的知识。</>}
        description="上传课程资料后，AI 会提取知识点、定位原文，并映射到当前学习计划。"
        actions={
          <>
            <span className="status-chip complete"><span className="status-dot-pulse" /> 解析服务正常</span>
            <button className="button primary compact" type="button" onClick={() => fileInputRef.current?.click()}>
              <Icon name="upload" size={16} /> 上传资料
            </button>
          </>
        }
      />

      <input
        ref={fileInputRef}
        className="visually-hidden"
        type="file"
        accept=".pdf,.doc,.docx,.md,.txt"
        multiple
        onChange={handleFileChange}
      />

      <div className="library-grid">
        <section className="library-main">
          <div
            className={`upload-zone ${dragActive ? "is-dragging" : ""}`}
            onDragEnter={(event) => { event.preventDefault(); setDragActive(true); }}
            onDragOver={(event) => event.preventDefault()}
            onDragLeave={(event) => { event.preventDefault(); setDragActive(false); }}
            onDrop={handleDrop}
          >
            <div className="upload-illustration">
              <span className="upload-page page-back" />
              <span className="upload-page page-front">
                <Icon name="file" size={22} />
                <i /><i /><i />
              </span>
              <span className="upload-add"><Icon name="plus" size={16} /></span>
            </div>
            <div>
              <h3>拖入资料，开始解析</h3>
              <p>支持 PDF、DOCX、Markdown，单文件最大 30 MB</p>
              <button className="button secondary compact" type="button" onClick={() => fileInputRef.current?.click()}>
                选择本地文件
              </button>
            </div>
            <div className="upload-security"><Icon name="lock" size={13} /> 资料仅用于你的个人学习，不会公开分享</div>
          </div>

          <section className="card document-library">
            <div className="card-heading">
              <div>
                <span className="section-kicker">MY MATERIALS</span>
                <h3>我的资料</h3>
              </div>
              <div className="library-tools">
                <button type="button" className="tiny-icon-button" aria-label="筛选资料"><Icon name="filter" size={16} /></button>
                <button type="button" className="tiny-icon-button" aria-label="更多操作"><Icon name="more" size={16} /></button>
              </div>
            </div>
            <div className="document-list">
              {documents.map((document) => (
                <button
                  key={document.id}
                  className={`document-row ${selectedDocument?.id === document.id ? "selected" : ""}`}
                  type="button"
                  onClick={() => setSelectedId(document.id)}
                >
                  <span className={`document-format format-${document.format.toLowerCase()}`}>{document.format}</span>
                  <span className="document-copy">
                    <strong>{document.name}</strong>
                    <small>{document.size} · {document.pages} · {document.uploadedAt}</small>
                    {document.status === "processing" && (
                      <span className="parse-progress"><i /></span>
                    )}
                  </span>
                  <span className={`parse-status ${document.status}`}>
                    {document.status === "ready" ? <><Icon name="check" size={12} /> 已解析</> : "解析中"}
                  </span>
                  <Icon name="chevronRight" size={16} />
                </button>
              ))}
            </div>
          </section>
        </section>

        <aside className="library-side">
          <section className="card extraction-card">
            <div className="extraction-head">
              <span className="extraction-icon"><Icon name="sparkles" size={19} /></span>
              <div>
                <small>AI 知识提取</small>
                <h3>已建立 4 个关联知识点</h3>
              </div>
            </div>
            <div className="selected-document-name">{selectedDocument?.name ?? "请选择一份资料"}</div>
            <div className="extraction-score-row">
              <span>内容覆盖率</span>
              <strong>92%</strong>
            </div>
            <div className="extraction-score-bar"><i /></div>
            <div className="concept-cloud">
              {(selectedDocument?.concepts.length ? selectedDocument.concepts : ["正在识别知识点"]).map((concept, index) => (
                <span key={concept}>
                  <i className={index === 1 ? "related" : ""} /> {concept}
                </span>
              ))}
            </div>
            <div className="mapping-note">
              <Icon name="lightbulb" size={15} />
              <p><strong>已映射到当前计划</strong><br />「依赖注入」与今天的学习任务高度相关。</p>
            </div>
            <button className="button secondary full" type="button" onClick={() => notify("已打开资料中的对应引用位置")}>
              <Icon name="bookOpen" size={15} /> 查看原文引用
            </button>
          </section>

          <section className="card reference-preview">
            <div className="card-heading compact-heading">
              <div>
                <span className="section-kicker">REFERENCE PREVIEW</span>
                <h3>原文片段</h3>
              </div>
              <span className="page-badge">P. 42</span>
            </div>
            <blockquote>
              “Constructor-based dependency injection is recommended for mandatory dependencies as it enforces strong dependencies.”
            </blockquote>
            <div className="reference-source">
              <Icon name="file" size={14} />
              <span>Spring 实战 · 第 3 章.pdf</span>
            </div>
            <button className="text-button" type="button" onClick={() => notify("已复制引用出处")}>
              复制引用 <Icon name="copy" size={13} />
            </button>
          </section>

          <section className="library-stat-card">
            <Icon name="layers" size={20} />
            <div><strong>3 份</strong><span>资料已加入知识库</span></div>
            <div><strong>17</strong><span>个知识点被引用</span></div>
          </section>
        </aside>
      </div>
    </div>
  );
}

const ASSESSMENT_QUESTIONS = [
  {
    type: "单选题",
    difficulty: "基础",
    prompt: "在 Spring Boot 中，如果一个 Bean 的所有依赖都是必需的，最推荐的注入方式是？",
    options: ["字段注入", "构造器注入", "Setter 注入", "接口注入"],
    correct: 1,
    explanation: "构造器注入会让必需依赖在对象创建时就明确出现，缺失时应用会尽早失败，也更方便单元测试。",
  },
  {
    type: "单选题",
    difficulty: "进阶",
    prompt: "某个 Bean 的缓存组件不是必需依赖，即使缓存不可用也应该允许应用启动。哪种方式更合适？",
    options: ["构造器注入", "字段注入", "Setter 注入", "静态注入"],
    correct: 2,
    explanation: "可选依赖更适合 Setter 注入，因为它允许对象先创建，再按需设置依赖。",
  },
  {
    type: "代码阅读",
    difficulty: "迁移",
    prompt: "CoffeeMaker 的构造器只接收一个 CoffeeBean 参数。Spring 创建该 Bean 时最可能发生什么？",
    options: ["先创建 CoffeeMaker，之后再注入", "先准备 CoffeeBean，再调用构造器", "抛出空指针异常", "跳过构造器直接实例化"],
    correct: 1,
    explanation: "Spring 会先解析构造器参数，从容器中准备 CoffeeBean，然后调用构造器完成 CoffeeMaker 的创建。",
  },
];

function AssessmentView({
  onNavigate,
  notify,
}: {
  onNavigate: (view: View) => void;
  notify: (message: string) => void;
}) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [score, setScore] = useState(0);
  const [completed, setCompleted] = useState(false);
  const [timeLeft, setTimeLeft] = useState(8 * 60 + 32);

  const question = ASSESSMENT_QUESTIONS[questionIndex];

  useEffect(() => {
    if (completed) return;
    const timer = window.setInterval(() => {
      setTimeLeft((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [completed]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60).toString().padStart(2, "0");
    const rest = (seconds % 60).toString().padStart(2, "0");
    return `${minutes}:${rest}`;
  };

  const submitAnswer = () => {
    if (selected === null || submitted) return;
    setSubmitted(true);
    if (selected === question.correct) setScore((current) => current + 1);
  };

  const nextQuestion = () => {
    if (questionIndex < ASSESSMENT_QUESTIONS.length - 1) {
      setQuestionIndex((current) => current + 1);
      setSelected(null);
      setSubmitted(false);
    } else {
      setCompleted(true);
      notify("测评已完成，掌握度与学习计划已更新");
    }
  };

  const restart = () => {
    setQuestionIndex(0);
    setSelected(null);
    setSubmitted(false);
    setScore(0);
    setCompleted(false);
    setTimeLeft(8 * 60 + 32);
  };

  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="Spring Boot · 依赖注入"
        title={<>做题不是目的，<br className="desktop-break" />看清掌握程度才是。</>}
        description="3 道自适应题，覆盖概念判断、场景选择与代码阅读。"
        actions={
          <>
            <span className="assessment-timer"><Icon name="timer" size={16} /> {formatTime(timeLeft)}</span>
            <button className="button ghost compact" type="button" onClick={() => notify("退出后会保存本次作答，可稍后继续")}>
              暂时离开
            </button>
          </>
        }
      />

      <div className="assessment-layout">
        <section className="card assessment-main">
          <div className="assessment-progress-head">
            <div>
              <span className="section-kicker">ADAPTIVE CHECK · 01</span>
              <h3>依赖注入掌握检查</h3>
            </div>
            <div className="question-progress-dots" aria-label="测评进度">
              {ASSESSMENT_QUESTIONS.map((item, index) => (
                <span key={item.prompt} className={`${index === questionIndex ? "active" : ""} ${index < questionIndex || completed ? "done" : ""}`}>
                  {index < questionIndex || completed ? <Icon name="check" size={10} /> : index + 1}
                </span>
              ))}
            </div>
          </div>

          {!completed ? (
            <div className="question-stage">
              <div className="question-meta">
                <span className="question-type">{question.type}</span>
                <span className={`difficulty difficulty-${question.difficulty}`}>{question.difficulty}</span>
                <span>预计 2 分钟</span>
              </div>
              <div className="question-title-row">
                <span className="question-index">{String(questionIndex + 1).padStart(2, "0")}</span>
                <h2>{question.prompt}</h2>
              </div>

              <div className="exam-options">
                {question.options.map((option, index) => (
                  <button
                    key={option}
                    type="button"
                    className={`${selected === index ? "selected" : ""} ${submitted && index === question.correct ? "correct" : ""} ${submitted && selected === index && index !== question.correct ? "wrong" : ""}`}
                    onClick={() => !submitted && setSelected(index)}
                    disabled={submitted}
                  >
                    <span>{String.fromCharCode(65 + index)}</span>
                    <strong>{option}</strong>
                    {submitted && index === question.correct && <Icon name="checkCircle" size={19} />}
                    {submitted && selected === index && index !== question.correct && <Icon name="x" size={19} />}
                  </button>
                ))}
              </div>

              {submitted && (
                <div className={`answer-feedback exam-feedback ${selected === question.correct ? "success" : "review"}`}>
                  <Icon name={selected === question.correct ? "checkCircle" : "lightbulb"} size={19} />
                  <div>
                    <strong>{selected === question.correct ? "回答正确" : "这题需要再看一步"}</strong>
                    <p>{question.explanation}</p>
                  </div>
                  <span className="evidence-tag">已记入掌握证据</span>
                </div>
              )}

              <div className="assessment-actions">
                <span className="autosave"><Icon name="check" size={13} /> 作答自动保存</span>
                {submitted ? (
                  <button className="button primary" type="button" onClick={nextQuestion}>
                    {questionIndex === ASSESSMENT_QUESTIONS.length - 1 ? "查看测评结果" : "下一题"} <Icon name="arrowRight" size={16} />
                  </button>
                ) : (
                  <button className="button primary" type="button" onClick={submitAnswer} disabled={selected === null}>
                    提交答案 <Icon name="arrowRight" size={16} />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="assessment-result">
              <span className="result-confetti confetti-one" />
              <span className="result-confetti confetti-two" />
              <span className="result-confetti confetti-three" />
              <span className="result-icon"><Icon name="trophy" size={30} /></span>
              <span className="section-kicker">CHECK COMPLETE</span>
              <h2>这次测评，比上一次更稳了。</h2>
              <p>你答对了 {score} / {ASSESSMENT_QUESTIONS.length} 题。关键进步是从“记住定义”走到了“能判断使用场景”。</p>
              <div className="result-stats">
                <div><span>正确率</span><strong>{Math.round((score / ASSESSMENT_QUESTIONS.length) * 100)}%</strong></div>
                <div><span>用时</span><strong>{formatTime(8 * 60 + 32 - timeLeft)}</strong></div>
                <div><span>掌握度</span><strong className="green-text">+8</strong></div>
              </div>
              <div className="result-plan-change">
                <span className="ai-badge"><Icon name="sparkles" size={15} /></span>
                <div><strong>学习计划已自动调整</strong><p>明天减少 1 个重复讲解任务，新增 1 道 Bean 生命周期的迁移题。</p></div>
                <Icon name="arrowRight" size={17} />
              </div>
              <div className="result-actions">
                <button className="button primary" type="button" onClick={() => onNavigate("report")}>
                  查看学习反馈 <Icon name="arrowRight" size={15} />
                </button>
                <button className="button secondary" type="button" onClick={restart}>
                  <Icon name="refresh" size={15} /> 再练一次
                </button>
              </div>
            </div>
          )}
        </section>

        <aside className="assessment-side">
          <section className="card assessment-overview-card">
            <span className="section-kicker">THIS CHECK</span>
            <h3>本次测评</h3>
            <div className="assessment-detail-row"><span>题目数量</span><strong>3 题</strong></div>
            <div className="assessment-detail-row"><span>预计用时</span><strong>6 分钟</strong></div>
            <div className="assessment-detail-row"><span>已用时间</span><strong>{formatTime(8 * 60 + 32 - timeLeft)}</strong></div>
            <div className="assessment-detail-row"><span>当前得分</span><strong>{score} / {submitted ? ASSESSMENT_QUESTIONS.length : questionIndex + 1}</strong></div>
            <div className="weight-chart">
              <span>知识点覆盖</span>
              <div><i style={{ width: "46%" }} /><em>依赖注入 46%</em></div>
              <div><i style={{ width: "32%" }} /><em>Bean 生命周期 32%</em></div>
              <div><i style={{ width: "22%" }} /><em>配置管理 22%</em></div>
            </div>
          </section>

          <section className="card assessment-policy-card">
            <span className="policy-icon"><Icon name="target" size={18} /></span>
            <h3>怎么判断是否掌握？</h3>
            <p>不是答对一次就算掌握。系统会结合题型、难度、作答时间和后续间隔复习，持续更新掌握度。</p>
            <ul>
              <li><Icon name="check" size={12} /> 客观题自动批改</li>
              <li><Icon name="check" size={12} /> 错因关联知识点</li>
              <li><Icon name="check" size={12} /> 自动进入复习计划</li>
            </ul>
          </section>

          <button className="assessment-help-card" type="button" onClick={() => notify("已暂停计时，你可以随时继续")}>
            <Icon name="lightbulb" size={19} />
            <span><strong>被卡住了？</strong><small>可以索要一个不直接给答案的提示</small></span>
            <Icon name="arrowUpRight" size={15} />
          </button>
        </aside>
      </div>
    </div>
  );
}

const REPORT_KNOWLEDGE = [
  { name: "IoC 容器", before: 66, after: 78, tone: "strong" },
  { name: "依赖注入", before: 48, after: 54, tone: "weak" },
  { name: "Bean 生命周期", before: 38, after: 42, tone: "weak" },
  { name: "配置管理", before: 62, after: 68, tone: "growing" },
];

function ReportView({ onAskAgent }: { onAskAgent: (prompt?: string) => void }) {
  return (
    <div className="page-content view-enter">
      <PageHeader
        eyebrow="11月30日 – 12月6日 · 第 49 周"
        title={<>你的进步，<br className="desktop-break" />藏在每一次练习里。</>}
        description="本周你完成了 7 个任务，学习节奏稳定，解决了一个关键概念盲点。"
        actions={
          <>
            <span className="status-chip"><Icon name="calendar" size={13} /> 本周</span>
            <button className="button secondary compact" type="button" onClick={() => onAskAgent("请帮我总结本周学习报告，并给出下周建议")}>
              <Icon name="sparkles" size={16} /> 让 AI 解读
            </button>
          </>
        }
      />

      <div className="report-kpis">
        <article className="report-kpi">
          <div className="report-kpi-head"><span>学习时长</span><span className="kpi-icon"><Icon name="clock" size={17} /></span></div>
          <strong>4<small>h</small> 18<small>m</small></strong>
          <p className="positive"><Icon name="arrowUpRight" size={13} /> 比上周多 38 分钟</p>
        </article>
        <article className="report-kpi">
          <div className="report-kpi-head"><span>任务完成率</span><span className="kpi-icon"><Icon name="checkCircle" size={17} /></span></div>
          <strong>78<small>%</small></strong>
          <p className="positive"><Icon name="arrowUpRight" size={13} /> 连续 3 周提升</p>
        </article>
        <article className="report-kpi">
          <div className="report-kpi-head"><span>知识掌握</span><span className="kpi-icon"><Icon name="target" size={17} /></span></div>
          <strong>62<small>/100</small></strong>
          <p className="positive"><Icon name="arrowUpRight" size={13} /> 本周 +6</p>
        </article>
        <article className="report-kpi highlight">
          <div className="report-kpi-head"><span>学习连续性</span><span className="kpi-icon"><Icon name="flame" size={17} /></span></div>
          <strong>12<small>天</small></strong>
          <p>距离新纪录还差 3 天</p>
        </article>
      </div>

      <div className="report-grid">
        <section className="card trend-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">MASTERY TREND</span>
              <h3>知识掌握趋势</h3>
            </div>
            <div className="chart-legend"><span><i /> 掌握度</span><span className="target-line-legend"><i /> 本周目标</span></div>
          </div>
          <div className="chart-value-row">
            <div><strong>62</strong><span>当前掌握度</span></div>
            <span className="chart-delta"><Icon name="arrowUpRight" size={13} /> +6.4%</span>
          </div>
          <div className="trend-chart-wrap">
            <svg className="trend-chart" viewBox="0 0 760 250" role="img" aria-label="本周知识掌握度从 56 提升到 62">
              <defs>
                <linearGradient id="reportArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#bfe978" stopOpacity=".42" />
                  <stop offset="100%" stopColor="#bfe978" stopOpacity="0" />
                </linearGradient>
              </defs>
              <g className="chart-grid">
                <line x1="54" y1="37" x2="736" y2="37" />
                <line x1="54" y1="90" x2="736" y2="90" />
                <line x1="54" y1="143" x2="736" y2="143" />
                <line x1="54" y1="196" x2="736" y2="196" />
                <text x="24" y="42">70</text>
                <text x="24" y="95">65</text>
                <text x="24" y="148">60</text>
                <text x="24" y="201">55</text>
              </g>
              <path className="target-path" d="M54 106 H736" />
              <path className="area-path" d="M54 164 C92 162 110 154 136 152 S205 150 217 158 S278 144 299 136 S365 140 380 144 S430 127 463 128 S512 115 545 94 S602 90 624 80 S694 82 736 63 L736 220 L54 220 Z" />
              <path className="line-path" d="M54 164 C92 162 110 154 136 152 S205 150 217 158 S278 144 299 136 S365 140 380 144 S430 127 463 128 S512 115 545 94 S602 90 624 80 S694 82 736 63" />
              <g className="chart-points">
                <circle cx="54" cy="164" r="4" />
                <circle cx="136" cy="152" r="4" />
                <circle cx="217" cy="158" r="4" />
                <circle cx="299" cy="136" r="4" />
                <circle cx="380" cy="144" r="4" />
                <circle cx="463" cy="128" r="4" />
                <circle cx="545" cy="94" r="4" />
                <circle cx="624" cy="80" r="5" className="active-point" />
                <circle cx="736" cy="63" r="4" />
              </g>
              <g className="chart-labels">
                <text x="54" y="242">11/30</text>
                <text x="136" y="242">12/1</text>
                <text x="217" y="242">12/2</text>
                <text x="299" y="242">12/3</text>
                <text x="380" y="242">12/4</text>
                <text x="463" y="242">12/5</text>
                <text x="545" y="242">12/6</text>
                <text x="624" y="242">目标</text>
                <text x="718" y="242">预期</text>
              </g>
              <g className="chart-tooltip">
                <rect x="570" y="35" width="108" height="30" rx="8" />
                <text x="588" y="54">掌握度 62 · +2</text>
              </g>
            </svg>
          </div>
        </section>

        <aside className="card weekly-insight-card">
          <div className="insight-top">
            <span className="ai-badge"><Icon name="sparkles" size={15} /></span>
            <span>AI 周报解读</span>
          </div>
          <h3>你正在从“知道”走向“会判断”。</h3>
          <p>本周最大的进步不是多做对一道题，而是开始能用「必需 / 可选」规则判断注入方式。</p>
          <div className="weekly-wins">
            <div><span>01</span><p><strong>最明显的进步</strong>依赖注入掌握度提升 6 分，代码阅读题首次全对。</p></div>
            <div><span>02</span><p><strong>仍需关注</strong>Bean 生命周期缺少实践证据，建议保持一次迁移练习。</p></div>
          </div>
          <button className="text-button" type="button" onClick={() => onAskAgent("详细解读我本周的学习报告")}>
            展开完整解读 <Icon name="arrowUpRight" size={14} />
          </button>
        </aside>
      </div>

      <div className="report-bottom-grid">
        <section className="card mastery-change-card">
          <div className="card-heading">
            <div>
              <span className="section-kicker">KNOWLEDGE CHANGE</span>
              <h3>本周知识点变化</h3>
            </div>
            <button className="text-button" type="button" onClick={() => onAskAgent("帮我分析本周知识点掌握度变化的原因")}>
              查看依据 <Icon name="arrowRight" size={13} />
            </button>
          </div>
          <div className="knowledge-change-list">
            {REPORT_KNOWLEDGE.map((item) => (
              <div className="knowledge-change-row" key={item.name}>
                <div className="knowledge-change-name">
                  <span className={`knowledge-dot ${item.tone}`} />
                  <strong>{item.name}</strong>
                </div>
                <div className="compare-bar">
                  <i className="before" style={{ width: `${item.before}%` }} />
                  <i className={`after ${item.tone}`} style={{ width: `${item.after - item.before}%`, left: `${item.before}%` }} />
                </div>
                <span className="change-value">+{item.after - item.before}</span>
                <strong>{item.after}%</strong>
              </div>
            ))}
          </div>
          <div className="compare-legend"><span><i className="before" /> 上周</span><span><i className="after" /> 本周</span></div>
        </section>

        <section className="next-week-card">
          <div className="next-week-head">
            <span className="section-kicker">NEXT WEEK</span>
            <span className="next-week-tag">AI 建议</span>
          </div>
          <h3>下周，把 Bean 生命周期补成下一块拼图。</h3>
          <p>基于本周证据，建议减少重复讲解，增加 2 次代码验证和 1 次延迟测评。</p>
          <div className="next-week-focus">
            <span><Icon name="target" size={17} /></span>
            <div><small>下周核心目标</small><strong>独立完成 Bean 生命周期实验</strong></div>
          </div>
          <button className="button lime" type="button" onClick={() => onAskAgent("帮我制定下周学习计划")}>
            让 AI 制定下周计划 <Icon name="arrowRight" size={16} />
          </button>
        </section>
      </div>
    </div>
  );
}






