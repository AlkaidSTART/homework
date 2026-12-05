import {
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  BookText,
  Calendar,
  ChartNoAxesCombined,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Clock,
  CodeXml,
  Copy,
  Download,
  Ellipsis,
  ExternalLink,
  FileText,
  Flame,
  Funnel,
  House,
  Info,
  Layers,
  Lightbulb,
  Lock,
  LockOpen,
  Map,
  Maximize2,
  Menu,
  MessageCircleMore,
  Mic,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Play,
  Plus,
  RefreshCw,
  ScanSearch,
  Search,
  Send,
  Settings,
  Sparkles,
  Target,
  Timer,
  Trash2,
  TriangleAlert,
  Trophy,
  Upload,
  User,
  X,
  type LucideIcon,
} from "lucide-react";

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
  | "external"
  | "panelRightClose"
  | "panelRightOpen"
  | "user";

const ICON_MAP: Record<IconName, LucideIcon> = {
  home: House,
  map: Map,
  scan: ScanSearch,
  message: MessageCircleMore,
  book: BookText,
  target: Target,
  chart: ChartNoAxesCombined,
  settings: Settings,
  search: Search,
  bell: Bell,
  flame: Flame,
  arrowRight: ArrowRight,
  arrowUpRight: ArrowUpRight,
  play: Play,
  clock: Clock,
  check: Check,
  lock: Lock,
  unlock: LockOpen,
  sparkles: Sparkles,
  bookOpen: BookOpen,
  x: X,
  plus: Plus,
  upload: Upload,
  file: FileText,
  send: Send,
  paperclip: Paperclip,
  mic: Mic,
  more: Ellipsis,
  copy: Copy,
  calendar: Calendar,
  chevronDown: ChevronDown,
  chevronRight: ChevronRight,
  menu: Menu,
  refresh: RefreshCw,
  alert: TriangleAlert,
  checkCircle: CircleCheck,
  download: Download,
  filter: Funnel,
  trophy: Trophy,
  layers: Layers,
  code: CodeXml,
  lightbulb: Lightbulb,
  timer: Timer,
  info: Info,
  expand: Maximize2,
  trash: Trash2,
  external: ExternalLink,
  panelRightClose: PanelRightClose,
  panelRightOpen: PanelRightOpen,
  user: User,
};

type IconProps = {
  name: IconName;
  size?: number;
  className?: string;
  strokeWidth?: number;
};

export function Icon({ name, size = 20, className, strokeWidth = 1.8 }: IconProps) {
  const IconComponent = ICON_MAP[name];
  if (!IconComponent) return null;

  return (
    <IconComponent
      size={size}
      strokeWidth={strokeWidth}
      fill={name === "play" ? "currentColor" : "none"}
      className={className}
      aria-hidden="true"
    />
  );
}
