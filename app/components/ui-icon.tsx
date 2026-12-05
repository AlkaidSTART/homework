import {
  ArrowLeft,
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
  Cpu,
  Download,
  Ellipsis,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Funnel,
  House,
  Info,
  KeyRound,
  Layers,
  Lightbulb,
  Lock,
  LockOpen,
  Map,
  Maximize2,
  Menu,
  MessageCircleMore,
  Mic,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  ScanSearch,
  Search,
  Send,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Target,
  Timer,
  Trash2,
  TriangleAlert,
  Trophy,
  Upload,
  User,
  X,
  Zap,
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
  | "arrowLeft"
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
  | "cpu"
  | "key"
  | "eye"
  | "eyeOff"
  | "pencil"
  | "sliders"
  | "zap"
  | "user"
  | "sun"
  | "moon";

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
  arrowLeft: ArrowLeft,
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
  cpu: Cpu,
  key: KeyRound,
  eye: Eye,
  eyeOff: EyeOff,
  pencil: Pencil,
  sliders: SlidersHorizontal,
  zap: Zap,
  user: User,
  sun: Sun,
  moon: Moon,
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
