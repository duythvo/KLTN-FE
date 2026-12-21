import {
  AlertTriangle,
  BookOpen,
  CalendarPlus,
  Download,
  ExternalLink,
  Eye,
  FileSpreadsheet,
  FileText,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
  Users,
} from "lucide-react";

/**
 * Mỗi hành động một icon (UI_RULES §3). ESLint (no-restricted-imports) chặn các icon na ná: Edit/Edit2/FilePenLine,
 * TriangleAlert, RotateCw, Users2, FileUp, Library.
 */
export const ACTION_ICONS = {
  create: Plus,
  edit: Pencil,
  delete: Trash2,
  view: Eye,
  viewPdf: FileText,
  search: Search,
  refresh: RefreshCw,
  rescore: RotateCcw,
  exportExcel: FileSpreadsheet,
  upload: Upload,
  download: Download,
  extend: CalendarPlus,
  warning: AlertTriangle,
  openPage: ExternalLink,
  library: BookOpen,
  users: Users,
} as const;
