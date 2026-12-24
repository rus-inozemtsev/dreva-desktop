/**
 * @see https://lucide.dev/guide/packages/lucide-react
 */
import {
  ChevronDown,
  ChevronRight,
  Columns3,
  Eye,
  Folder,
  FolderPlus,
  Keyboard,
  ListFilter,
  Menu,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  SquareArrowOutUpRight,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";

/** Lucide icons by their purpose. */
const ICONS = {
  chevron: ChevronRight,
  close: X,
  columns: Columns3,
  edit: Pencil,
  expand: ChevronDown,
  filters: ListFilter,
  folder: Folder,
  keyboard: Keyboard,
  menu: Menu,
  newFolder: FolderPlus,
  plus: Plus,
  read: Eye,
  reveal: SquareArrowOutUpRight,
  search: Search,
  settings: Settings,
  sync: RefreshCw,
  table: Table2,
  trash: Trash2,
  upload: Upload,
} as const;

/** Name of an icon. */
export type IconName = keyof typeof ICONS;

/** Properties of an icon. */
interface IconProps {
  name: IconName;
  className?: string;
}

/** Decorative icon in the color of the text. */
export function Icon({ name, className = "" }: IconProps) {
  const Drawing = ICONS[name];
  return <Drawing className={`size-4 shrink-0 ${className}`} />;
}
