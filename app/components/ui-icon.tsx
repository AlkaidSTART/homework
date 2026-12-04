export type IconName =
  | "home"
  | "map"
  | "scan"
  | "message"
  | "book"
  | "target"
  | "chart"
  | "settings"
  | "search"
  | "bell"
  | "flame"
  | "arrowRight"
  | "arrowUpRight"
  | "play"
  | "clock"
  | "check"
  | "lock"
  | "unlock"
  | "sparkles"
  | "bookOpen"
  | "x"
  | "plus"
  | "upload"
  | "file"
  | "send"
  | "paperclip"
  | "mic"
  | "more"
  | "copy"
  | "calendar"
  | "chevronDown"
  | "chevronRight"
  | "menu"
  | "refresh"
  | "alert"
  | "checkCircle"
  | "download"
  | "filter"
  | "trophy"
  | "layers"
  | "code"
  | "lightbulb"
  | "timer"
  | "info"
  | "expand"
  | "trash"
  | "external";

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 20, className, strokeWidth = 1.8 }: IconProps) {
  const common = {
    width: size,
    height: size,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className,
    "aria-hidden": true,
  };

  switch (name) {
    case "home":
      return <svg {...common}><path d="m3 10.8 9-7.2 9 7.2" /><path d="M5.5 9.5V21h13V9.5" /><path d="M9.2 21v-6.5h5.6V21" /></svg>;
    case "map":
      return <svg {...common}><path d="m3.5 5.5 5.2-2 6.6 2.2 5.2-2v15l-5.2 2-6.6-2.2-5.2 2z" /><path d="M8.7 3.5v15" /><path d="M15.3 5.7v15" /></svg>;
    case "scan":
      return <svg {...common}><path d="M8 3H4a1 1 0 0 0-1 1v4" /><path d="M16 3h4a1 1 0 0 1 1 1v4" /><path d="M21 16v4a1 1 0 0 1-1 1h-4" /><path d="M8 21H4a1 1 0 0 1-1-1v-4" /><path d="M7 12h10" /><path d="M9 8.8 7 12l2 3.2" /><path d="m15 8.8 2 3.2-2 3.2" /></svg>;
    case "message":
      return <svg {...common}><path d="M20.5 11.5a8.2 8.2 0 0 1-9 8.1 9.2 9.2 0 0 1-3.3-1L3.5 20l1.3-4.4A7.7 7.7 0 0 1 3.5 12a8.2 8.2 0 0 1 8.5-8.3 8.2 8.2 0 0 1 8.5 7.8Z" /><path d="M8 11.8h.01M12 11.8h.01M16 11.8h.01" /></svg>;
    case "book":
      return <svg {...common}><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v17H6.5A2.5 2.5 0 0 0 4 22.5z" /><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v17h4.5a2.5 2.5 0 0 1 2.5 2.5z" /></svg>;
    case "target":
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><path d="M12 3.5V1.8M20.5 12h1.7M12 20.5v1.7M3.5 12H1.8" /></svg>;
    case "chart":
      return <svg {...common}><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /><path d="m3.8 8.2 6-4.7 6.3 5.2 4.2-3.1" /></svg>;
    case "settings":
      return <svg {...common}><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.86 2.86-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .62 1.7 1.7 0 0 0-.37 1.06V21H9.58v-.08a1.7 1.7 0 0 0-1.1-1.58 1.7 1.7 0 0 0-1.88.34l-.06.06-2.86-2.86.06-.06A1.7 1.7 0 0 0 4.08 15a1.7 1.7 0 0 0-.62-1 1.7 1.7 0 0 0-1.06-.37H2.3V9.58h.1A1.7 1.7 0 0 0 4 8.48a1.7 1.7 0 0 0-.34-1.88l-.06-.06L6.46 3.7l.06.06A1.7 1.7 0 0 0 8.4 4.1a1.7 1.7 0 0 0 1-.62 1.7 1.7 0 0 0 .37-1.06V2.3h4.1v.1a1.7 1.7 0 0 0 1.1 1.58 1.7 1.7 0 0 0 1.88-.34l.06-.06 2.86 2.86-.06.06A1.7 1.7 0 0 0 19.4 8.4c.37.25.7.62.85 1.06.16.44.1.93-.1 1.32v.34a1.7 1.7 0 0 0-.62 1 1.7 1.7 0 0 0 .34 1.88h.02l.06.06-2.86 2.86-.06-.06a1.7 1.7 0 0 0-1.3-.34 1.7 1.7 0 0 0-1.23 1.06V18h-.05Z" transform="translate(.9 -.35) scale(.93)" /></svg>;
    case "search":
      return <svg {...common}><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.2 4.2" /></svg>;
    case "bell":
      return <svg {...common}><path d="M18 8.8a6 6 0 0 0-12 0c0 7-2.5 7.5-2.5 8.7h17C20.5 16.3 18 15.8 18 8.8Z" /><path d="M9.5 21h5" /></svg>;
    case "flame":
      return <svg {...common}><path d="M12.3 21c4 0 7-2.4 7-6.3 0-2.7-1.5-4.7-4.1-7.4.2 2.2-.7 3.7-2 4.5.2-3.6-1.7-6.6-4.6-8.8.1 3.6-3.6 5.9-3.6 10.6C5 18 8.2 21 12.3 21Z" /><path d="M9.3 17.1c0-1.8 1.2-3 2.8-4.6 0 1.5.7 2.4 1.5 3.1.7.6 1.1 1.2 1.1 2.1 0 1.4-1.1 2.3-2.6 2.3-1.7 0-2.8-1.1-2.8-2.9Z" /></svg>;
    case "arrowRight":
      return <svg {...common}><path d="M4 12h16" /><path d="m14 6 6 6-6 6" /></svg>;
    case "arrowUpRight":
      return <svg {...common}><path d="M7 17 17 7" /><path d="M8 7h9v9" /></svg>;
    case "play":
      return <svg {...common}><path d="m9 6 9 6-9 6z" fill="currentColor" stroke="none" /></svg>;
    case "clock":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.3 2" /></svg>;
    case "check":
      return <svg {...common}><path d="m5 12.5 4.2 4.2L19 7" /></svg>;
    case "lock":
      return <svg {...common}><rect x="4.5" y="10" width="15" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>;
    case "unlock":
      return <svg {...common}><rect x="4.5" y="10" width="15" height="11" rx="2.5" /><path d="M8 10V7a4 4 0 0 1 7.4-2" /></svg>;
    case "sparkles":
      return <svg {...common}><path d="M12 3c.5 4.4 2.6 6.5 7 7-4.4.5-6.5 2.6-7 7-.5-4.4-2.6-6.5-7-7 4.4-.5 6.5-2.6 7-7Z" /><path d="M19 16c.2 1.8 1.2 2.8 3 3-1.8.2-2.8 1.2-3 3-.2-1.8-1.2-2.8-3-3 1.8-.2 2.8-1.2 3-3Z" /><path d="M5 2c.15 1.3.7 1.85 2 2-1.3.15-1.85.7-2 2-.15-1.3-.7-1.85-2-2 1.3-.15 1.85-.7 2-2Z" /></svg>;
    case "bookOpen":
      return <svg {...common}><path d="M2.8 4.5h5.7A3.5 3.5 0 0 1 12 8v12a3.5 3.5 0 0 0-3.5-3.5H2.8z" /><path d="M21.2 4.5h-5.7A3.5 3.5 0 0 0 12 8v12a3.5 3.5 0 0 1 3.5-3.5h5.7z" /></svg>;
    case "x":
      return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
    case "plus":
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case "upload":
      return <svg {...common}><path d="M12 16V4" /><path d="m7.5 8.5 4.5-4.5 4.5 4.5" /><path d="M5 15v4.5h14V15" /></svg>;
    case "file":
      return <svg {...common}><path d="M6 2.8h7l5 5V21H6z" /><path d="M13 2.8V8h5" /><path d="M9 12h6M9 16h6" /></svg>;
    case "send":
      return <svg {...common}><path d="m21 3-7.1 18-3.4-7.4L3 10.1z" /><path d="M10.5 13.6 21 3" /></svg>;
    case "paperclip":
      return <svg {...common}><path d="m9.5 12.5 6.1-6.1a3.5 3.5 0 0 1 5 5l-7.8 7.8a5.5 5.5 0 0 1-7.8-7.8l7.8-7.8" /></svg>;
    case "mic":
      return <svg {...common}><rect x="9" y="2.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0" /><path d="M12 18v3.5M8.5 21.5h7" /></svg>;
    case "more":
      return <svg {...common}><circle cx="5" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.3" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1.3" fill="currentColor" stroke="none" /></svg>;
    case "copy":
      return <svg {...common}><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>;
    case "calendar":
      return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2.5" /><path d="M8 3v4M16 3v4M3 9h18" /><path d="M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></svg>;
    case "chevronDown":
      return <svg {...common}><path d="m6 9 6 6 6-6" /></svg>;
    case "chevronRight":
      return <svg {...common}><path d="m9 6 6 6-6 6" /></svg>;
    case "menu":
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case "refresh":
      return <svg {...common}><path d="M20 7v5h-5" /><path d="M4 17v-5h5" /><path d="M6.1 8.2A7 7 0 0 1 18.8 7l1.2 5" /><path d="M17.9 15.8A7 7 0 0 1 5.2 17L4 12" /></svg>;
    case "alert":
      return <svg {...common}><path d="M10.3 3.8 2.7 17a2 2 0 0 0 1.8 3h15a2 2 0 0 0 1.8-3L13.7 3.8a2 2 0 0 0-3.4 0Z" /><path d="M12 9v4M12 17h.01" /></svg>;
    case "checkCircle":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m8 12.2 2.6 2.6 5.7-6" /></svg>;
    case "download":
      return <svg {...common}><path d="M12 3v12" /><path d="m7.5 10.5 4.5 4.5 4.5-4.5" /><path d="M5 20h14" /></svg>;
    case "filter":
      return <svg {...common}><path d="M4 5h16l-6.3 7.4V19l-3.4 1.6v-8.2z" /></svg>;
    case "trophy":
      return <svg {...common}><path d="M8 4h8v4.5a4 4 0 0 1-8 0z" /><path d="M8 5H4v2.5A4.5 4.5 0 0 0 8.5 12M16 5h4v2.5a4.5 4.5 0 0 1-4.5 4.5" /><path d="M12 12.5V17M8.5 21h7M10 17h4" /></svg>;
    case "layers":
      return <svg {...common}><path d="m12 3 9 5-9 5-9-5z" /><path d="m3 12 9 5 9-5" /><path d="m3 16 9 5 9-5" /></svg>;
    case "code":
      return <svg {...common}><path d="m8 8-4 4 4 4M16 8l4 4-4 4" /><path d="m14 4-4 16" /></svg>;
    case "lightbulb":
      return <svg {...common}><path d="M9 18h6M9.5 21h5" /><path d="M8.3 15.5A6.6 6.6 0 1 1 15.7 15.5c-.7.5-1.2 1.4-1.2 2.5H9.5c0-1.1-.5-2-1.2-2.5Z" /></svg>;
    case "timer":
      return <svg {...common}><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 1.5M9 2h6M12 2v3M18.5 5.5 20 7" /></svg>;
    case "info":
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>;
    case "expand":
      return <svg {...common}><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M3 16v5h5" /><path d="m3 8 5-5M21 8l-5-5M21 16l-5 5M3 16l5 5" /></svg>;
    case "trash":
      return <svg {...common}><path d="M4 7h16M9 7V4h6v3M6.5 7l.8 14h9.4l.8-14" /><path d="M10 11v6M14 11v6" /></svg>;
    case "external":
      return <svg {...common}><path d="M14 4h6v6M20 4l-9 9" /><path d="M18 13v6a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h6" /></svg>;
    default:
      return null;
  }
}
