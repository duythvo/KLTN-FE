import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate, useOutletContext, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/formTemplates/api";
import { useTemplateEditorStore } from "@/store/templateEditorStore";
import type { TemplateFieldResponse, TemplateFieldDataType } from "@/services/templateField.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { format } from "date-fns";
import {
  ArrowLeft,
  Type,
  Hash,
  Calendar,
  Table as TableIcon,
  Trash2,
  Loader2,
  CheckCircle,
  MousePointer2,
  FileText,
  Zap,
  Sparkles,
  FileDown,
  PenTool,
  Check,
  X,
  Settings2,
  Plus,
  Layers,
  Bold,
  Italic,
  Underline,
  Strikethrough,
  AlignLeft,
  AlignCenter,
  AlignRight,
  AlignJustify,
  List,
  ListOrdered,
  RemoveFormatting,
  Undo2,
  Redo2,
  Subscript,
  Superscript,
  Indent,
  Outdent,
  Highlighter,
  Minus,
  Maximize2,
  Minimize2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  PanelRightClose,
  PanelRightOpen,
  PanelLeft,
  RefreshCw,
  Tag,
  ArrowUpDown,
  Save,
  Lock,
  Unlock,
  PlayCircle,
  Search,
  Upload,
  Download,
  Copy,
  Scissors,
  ArrowUp,
  ArrowDown,
  Image as ImageIcon,
  Move,
} from "lucide-react";
import * as XLSX from "xlsx";
import { toast } from "sonner";

// ── Word Typography Constants ──────────────────────────────────────────────────

const WORD_FONTS = [
  { label: "Times New Roman (Chuẩn)", value: "Times New Roman" },
  { label: "Arial", value: "Arial" },
  { label: "Calibri", value: "Calibri" },
  { label: "Roboto", value: "Roboto" },
  { label: "Tahoma", value: "Tahoma" },
  { label: "Georgia", value: "Georgia" },
  { label: "Courier New", value: "Courier New" },
  { label: "Verdana", value: "Verdana" },
];

const WORD_FONT_SIZES = [
  { label: "8 pt", value: "8pt" },
  { label: "9 pt", value: "9pt" },
  { label: "10 pt", value: "10pt" },
  { label: "11 pt", value: "11pt" },
  { label: "12 pt", value: "12pt" },
  { label: "13 pt (Chuẩn NĐ 30)", value: "13pt" },
  { label: "14 pt (Chuẩn NĐ 30)", value: "14pt" },
  { label: "16 pt (Tiêu đề)", value: "16pt" },
  { label: "18 pt (Tiêu đề lớn)", value: "18pt" },
  { label: "20 pt", value: "20pt" },
  { label: "24 pt", value: "24pt" },
  { label: "28 pt", value: "28pt" },
  { label: "36 pt", value: "36pt" },
];

const WORD_LINE_SPACINGS = [
  { label: "1.0 (Đơn)", value: "1.0" },
  { label: "1.15 (Chuẩn)", value: "1.15" },
  { label: "1.5 (Giãn 1.5)", value: "1.5" },
  { label: "2.0 (Gấp đôi)", value: "2.0" },
];

const WORD_TEXT_COLORS = [
  { color: "#000000", label: "Đen (Mặc định)" },
  { color: "#21409A", label: "Xanh IUH" },
  { color: "#dc2626", label: "Đỏ tươi" },
  { color: "#991b1b", label: "Đỏ đô" },
  { color: "#ea580c", label: "Cam đậm" },
  { color: "#ca8a04", label: "Vàng nâu" },
  { color: "#16a34a", label: "Xanh lá" },
  { color: "#0284c7", label: "Xanh da trời" },
  { color: "#1e40af", label: "Xanh navy" },
  { color: "#7c3aed", label: "Tím" },
  { color: "#4b5563", label: "Xám đậm" },
  { color: "#9ca3af", label: "Xám nhạt" },
];

const WORD_HIGHLIGHT_COLORS = [
  { color: "#fef08a", label: "Vàng dạ quang" },
  { color: "#bbf7d0", label: "Xanh lá nhạt" },
  { color: "#bae6fd", label: "Xanh da trời" },
  { color: "#fbcfe8", label: "Hồng phấn" },
  { color: "#fed7aa", label: "Cam đào" },
  { color: "#e2e8f0", label: "Xám nhạt" },
  { color: "#fecaca", label: "Đỏ nhạt" },
  { color: "#e9d5ff", label: "Tím nhạt" },
  { color: "transparent", label: "Không màu (Xóa nền)" },
];

// ── Types ─────────────────────────────────────────────────────────────────────

type DataType = TemplateFieldDataType;

interface TableColumnItem {
  key: string;
  label: string;
}

const DATA_TYPE_CONFIG: Record<
  DataType,
  { icon: typeof Type; label: string; color: string; bg: string }
> = {
  TEXT:   { icon: Type,      label: "Văn bản",  color: "text-blue-600",  bg: "bg-blue-50 border-blue-200" },
  NUMBER: { icon: Hash,      label: "Số",        color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  DATE:   { icon: Calendar,  label: "Ngày",      color: "text-green-600", bg: "bg-green-50 border-green-200" },
  TABLE:  { icon: TableIcon, label: "Bảng",      color: "text-purple-600",bg: "bg-purple-50 border-purple-200" },
  IMAGE:  { icon: PenTool,   label: "Chữ ký số (3×4 cm)", color: "text-rose-600", bg: "bg-rose-50 border-rose-200" },
};

const SMART_PRESETS = [
  { key: "user_full_name", label: "Họ và tên tác giả", dataType: "TEXT" as DataType },
  { key: "user_department", label: "Nơi công tác (Khoa/Viện)", dataType: "TEXT" as DataType },
  { key: "user_title", label: "Chức danh / Chức vụ", dataType: "TEXT" as DataType },
  { key: "user_dob", label: "Ngày tháng năm sinh", dataType: "TEXT" as DataType },
  { key: "user_qualification", label: "Trình độ chuyên môn", dataType: "TEXT" as DataType },
  { key: "user_email", label: "Email liên hệ", dataType: "TEXT" as DataType },
  { key: "nam_hoc", label: "Năm học hiện tại", dataType: "TEXT" as DataType },
  { key: "chu_ky_so", label: "Chữ ký số cá nhân (3×4 cm)", dataType: "IMAGE" as DataType },
];

// ── Inline Variable Positioning Helpers (Character-Level Insertion & DND) ──────

function getCaretRangeFromPoint(x: number, y: number): Range | null {
  if (document.caretRangeFromPoint) {
    return document.caretRangeFromPoint(x, y);
  }
  if ((document as any).caretPositionFromPoint) {
    const pos = (document as any).caretPositionFromPoint(x, y);
    if (pos && pos.offsetNode) {
      const range = document.createRange();
      range.setStart(pos.offsetNode, pos.offset);
      range.collapse(true);
      return range;
    }
  }
  return null;
}

function getCharOffsetInContainer(container: HTMLElement, targetNode: Node, targetOffset: number): number {
  if (!container.contains(targetNode) && container !== targetNode) {
    return 0;
  }

  try {
    const testRange = document.createRange();
    testRange.setStart(container, 0);
    testRange.setEnd(targetNode, targetOffset);

    const fragment = testRange.cloneContents();
    fragment.querySelectorAll?.(".template-variable-badge, #inline-drag-indicator").forEach((el: Element) => el.remove());
    return fragment.textContent?.length || 0;
  } catch {
    const walker = document.createTreeWalker(
      container,
      NodeFilter.SHOW_TEXT,
      {
        acceptNode: (node) => {
          if (node.parentElement?.closest(".template-variable-badge, #inline-drag-indicator")) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      }
    );

    let totalOffset = 0;
    let textNode = walker.nextNode();

    while (textNode) {
      if (textNode === targetNode) {
        return totalOffset + Math.min(targetOffset, textNode.nodeValue?.length || 0);
      }
      totalOffset += textNode.nodeValue?.length || 0;
      textNode = walker.nextNode();
    }

    return totalOffset;
  }
}

// Returns only top-level body paragraphs (excluding paragraphs inside table cells)
// so that paragraph indexing 100% mirrors Apache POI's doc.getParagraphs() and Word structure
const getTopLevelParagraphs = (container: HTMLElement | null): HTMLElement[] => {
  if (!container) return [];
  return Array.from(container.querySelectorAll("p, .docx-para")).filter(
    (el) => !el.closest("table")
  ) as HTMLElement[];
};

function insertBadgeAtCharOffset(container: HTMLElement, badgeEl: HTMLElement, charOffset: number = 0) {
  // If badge is already attached somewhere in this container or another, detach it first
  if (badgeEl.parentElement) {
    badgeEl.remove();
    container.normalize();
  }

  // 1. If charOffset is 0 or less, insert before the very first non-badge node (ở đầu dòng)
  if (charOffset <= 0) {
    const firstTextOrChild = Array.from(container.childNodes).find(
      (n) => n !== badgeEl && !(n instanceof HTMLElement && n.classList.contains("template-variable-badge"))
    );
    if (firstTextOrChild) {
      container.insertBefore(badgeEl, firstTextOrChild);
    } else {
      container.appendChild(badgeEl);
    }
    return;
  }

  const walker = document.createTreeWalker(
    container,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        if (node.parentElement?.closest(".template-variable-badge, #inline-drag-indicator")) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );

  let currentOffset = 0;
  let textNode = walker.nextNode() as Text | null;
  let placed = false;

  while (textNode) {
    const len = textNode.nodeValue?.length || 0;
    if (currentOffset + len >= charOffset) {
      const offsetInNode = Math.max(0, Math.min(charOffset - currentOffset, len));
      if (offsetInNode === len) {
        textNode.parentNode?.insertBefore(badgeEl, textNode.nextSibling);
      } else if (offsetInNode === 0) {
        textNode.parentNode?.insertBefore(badgeEl, textNode);
      } else {
        // Split text node cleanly and insert badge right in the middle between characters!
        const secondHalf = textNode.splitText(offsetInNode);
        secondHalf.parentNode?.insertBefore(badgeEl, secondHalf);
      }
      placed = true;
      break;
    }
    currentOffset += len;
    textNode = walker.nextNode() as Text | null;
  }

  // 2. Fallback: append at the end of container (ở cuối dòng)
  if (!placed) {
    container.appendChild(badgeEl);
  }
}

// ── Interactive Table Editor for Test Form Modal ──────────────────────────────

interface TestFormTableEditorProps {
  field?: TemplateFieldResponse;
  tableGroup?: {
    tableIndex: number;
    userTableNumber: number;
    tableName: string;
    columns: TableColumnItem[];
  };
  value: string;
  onChange: (val: string) => void;
}

function TestFormTableEditor({ field, tableGroup, value, onChange }: TestFormTableEditorProps) {
  // Parse columns from tableGroup or field.tableColumns
  const columns: TableColumnItem[] = (() => {
    if (tableGroup && tableGroup.columns && tableGroup.columns.length > 0) {
      return tableGroup.columns;
    }
    try {
      if (field?.tableColumns) {
        const parsed = JSON.parse(field.tableColumns);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    return [
      { key: "cot_1", label: "Cột 1" },
      { key: "cot_2", label: "Cột 2" },
      { key: "cot_3", label: "Cột 3" },
    ];
  })();

  // Parse rows from value
  const rows: Record<string, string>[] = (() => {
    try {
      if (value && value.trim().startsWith("[")) {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    // default 2 rows
    const r1: Record<string, string> = {};
    const r2: Record<string, string> = {};
    columns.forEach((c) => {
      r1[c.key] = "";
      r2[c.key] = "";
    });
    return [r1, r2];
  })();

  const updateRows = (newRows: Record<string, string>[]) => {
    onChange(JSON.stringify(newRows));
  };

  const handleCellChange = (rowIndex: number, colKey: string, cellVal: string) => {
    const updated = [...rows];
    updated[rowIndex] = { ...updated[rowIndex], [colKey]: cellVal };
    updateRows(updated);
  };

  const handleAddRow = () => {
    const newRow: Record<string, string> = {};
    columns.forEach((c) => {
      newRow[c.key] = "";
    });
    updateRows([...rows, newRow]);
  };

  const handleRemoveRow = (rowIndex: number) => {
    if (rows.length <= 1) {
      toast.warning("Bảng cần ít nhất 1 dòng dữ liệu");
      return;
    }
    const updated = rows.filter((_, idx) => idx !== rowIndex);
    updateRows(updated);
  };

  const handleExportExcelTemplate = () => {
    const headers = columns.map((c) => `${c.label || c.key} [${c.key}]`);
    const sample1 = columns.map((c) => `Mẫu 1 (${c.label || c.key})`);
    const sample2 = columns.map((c) => `Mẫu 2 (${c.label || c.key})`);
    const ws = XLSX.utils.aoa_to_sheet([headers, sample1, sample2]);
    ws["!cols"] = columns.map((c) => ({
      wch: Math.max((c.label || "").length + c.key.length + 8, 22),
    }));
    const wb = XLSX.utils.book_new();
    const sheetName = tableGroup ? `Bang_${tableGroup.userTableNumber}` : "Du_lieu_bang";
    XLSX.utils.book_append_sheet(wb, ws, sheetName);
    const fileName = tableGroup
      ? `mau_nhap_Bang_${tableGroup.userTableNumber}.xlsx`
      : `mau_nhap_${field?.fieldKey || "bang"}.xlsx`;
    XLSX.writeFile(wb, fileName);
    toast.success(`Đã tải file Excel mẫu: ${fileName}`);
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = new Uint8Array(evt.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const jsonRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
        if (!jsonRows || jsonRows.length < 2) {
          toast.warning("File Excel không có dữ liệu hàng nào");
          return;
        }

        const fileHeaders: string[] = (jsonRows[0] || []).map((h) => String(h || "").trim().toLowerCase());

        const colMapping: number[] = columns.map((col, cIdx) => {
          const colLabelLower = (col.label || "").trim().toLowerCase();
          const colKeyLower = (col.key || "").trim().toLowerCase();
          let foundIdx = fileHeaders.findIndex(
            (fh) =>
              fh === colLabelLower ||
              fh === colKeyLower ||
              fh === `[${colKeyLower}]` ||
              fh.includes(`[${colKeyLower}]`) ||
              fh.includes(colLabelLower)
          );
          return foundIdx >= 0 ? foundIdx : cIdx;
        });

        const newParsedRows: Record<string, string>[] = [];
        for (let r = 1; r < jsonRows.length; r++) {
          const rowData = jsonRows[r];
          if (!rowData || !rowData.some((v) => v !== null && v !== undefined && String(v).trim() !== "")) continue;
          const rObj: Record<string, string> = {};
          columns.forEach((col, cIdx) => {
            const mappedIdx = colMapping[cIdx];
            if (mappedIdx !== -1 && rowData[mappedIdx] !== undefined && rowData[mappedIdx] !== null) {
              rObj[col.key] = String(rowData[mappedIdx]).trim();
            } else if (rowData[cIdx] !== undefined && rowData[cIdx] !== null) {
              rObj[col.key] = String(rowData[cIdx]).trim();
            } else {
              rObj[col.key] = "";
            }
          });
          newParsedRows.push(rObj);
        }

        if (newParsedRows.length > 0) {
          updateRows(newParsedRows);
          toast.success(`Đã nạp ${newParsedRows.length} dòng từ file Excel thành công!`);
        } else {
          toast.warning("Không tìm thấy dòng dữ liệu hợp lệ trong file Excel");
        }
      } catch (err: any) {
        toast.error("Lỗi khi đọc file Excel: " + (err?.message || ""));
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = "";
  };

  return (
    <div className="rounded-xl border border-purple-200 bg-purple-50/40 p-3 space-y-2.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900">
          <TableIcon className="h-4 w-4 text-purple-600" />
          <span>{tableGroup ? tableGroup.tableName : "Bảng dữ liệu"} ({rows.length} dòng × {columns.length} cột)</span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportExcelTemplate}
            className="h-7 px-2 text-[11px] bg-white border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-semibold gap-1 cursor-pointer"
            title="Tải file mẫu Excel (.xlsx) đúng các cột để điền số liệu"
          >
            <Download className="h-3 w-3 text-emerald-600" />
            Tải mẫu Excel (.xlsx)
          </Button>

          <label className="h-7 px-2 text-[11px] bg-white border border-blue-300 text-blue-800 hover:bg-blue-50 font-semibold rounded-md flex items-center gap-1 cursor-pointer transition-colors shadow-2xs">
            <Upload className="h-3 w-3 text-blue-600" />
            <span>Nhập Excel</span>
            <input
              type="file"
              accept=".xlsx, .xls, .csv"
              onChange={handleImportExcel}
              className="hidden"
            />
          </label>

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleAddRow}
            className="h-7 px-2 text-[11px] bg-purple-600 hover:bg-purple-700 text-white font-semibold gap-1 cursor-pointer"
          >
            <Plus className="h-3 w-3" />
            Thêm dòng
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-purple-200 bg-white max-h-56 overflow-y-auto custom-scrollbar">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-purple-100/70 border-b border-purple-200 text-purple-950 font-semibold sticky top-0 z-10">
              <th className="py-2 px-2.5 w-10 text-center">STT</th>
              {columns.map((col, idx) => (
                <th key={col.key || idx} className="py-2 px-2.5 min-w-[120px]">
                  <div>{col.label || `Cột ${idx + 1}`}</div>
                  <div className="font-mono text-[9px] text-purple-700 font-normal">[{col.key}]</div>
                </th>
              ))}
              <th className="py-2 px-2 w-10 text-center">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-purple-50/30 transition-colors">
                <td className="py-1.5 px-2.5 text-center font-mono text-[11px] text-gray-500 font-semibold">
                  {rIdx + 1}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="py-1 px-1.5">
                    <Input
                      value={row[col.key] || ""}
                      onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                      placeholder={`Nhập ${col.label}...`}
                      className="h-7 text-xs bg-slate-50 border-gray-200 focus-visible:ring-purple-400 px-2"
                    />
                  </td>
                ))}
                <td className="py-1 px-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(rIdx)}
                    className="p-1 rounded text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Xóa dòng này"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function TemplateFieldEditor() {
  const { id: templateId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const previewRef = useRef<HTMLDivElement>(null);
  const lastHtmlRef = useRef<string | null>(null);
  const draggedSidebarFieldRef = useRef<string | null>(null);
  const isCreatingFieldFromSelectionRef = useRef(false);
  const lastSavedRangeRef = useRef<Range | null>(null);

  // Outlet context from DashboardLayout for collapsing the left system menu
  const outletContext = useOutletContext<{
    isDesktopCollapsed?: boolean;
    setIsDesktopCollapsed?: React.Dispatch<React.SetStateAction<boolean>>;
  }>() || {};

  // Separate modes: "VARIABLE" (mapping variables) vs "WORD" (rich text editing)
  const [editorMode, setEditorMode] = useState<"VARIABLE" | "WORD">("VARIABLE");

  const { draftFields, setDraftFields, addDraftField, updateDraftField, removeDraftField } =
    useTemplateEditorStore();

  // Active field being configured in the right sidebar
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);

  // Sidebar toggle state for wide screens
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSidebarLocked, setIsSidebarLocked] = useState(false);
  const [variableSearchTerm, setVariableSearchTerm] = useState("");

  // Toolbar color state
  const [currentTextColor, setCurrentTextColor] = useState("#000000");
  const [currentHighlightColor, setCurrentHighlightColor] = useState("transparent");
  const [showTextColorPopover, setShowTextColorPopover] = useState(false);
  const [showHighlightPopover, setShowHighlightPopover] = useState(false);

  // Table Grid Picker state (Word 10x8 grid of squares)
  const [showTableGridPicker, setShowTableGridPicker] = useState(false);
  const [gridHover, setGridHover] = useState<{ r: number; c: number }>({ r: 1, c: 2 });
  const [customGridRows, setCustomGridRows] = useState(2);
  const [customGridCols, setCustomGridCols] = useState(3);
  const [selectedTableFilter, setSelectedTableFilter] = useState<number | "ALL">("ALL");

  // Microsoft Word Custom Context Menu state
  const [contextMenu, setContextMenu] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    targetType: "TABLE" | "VARIABLE" | "IMAGE" | "TEXT";
    targetElement?: HTMLElement | null;
    cellEl?: HTMLTableCellElement | null;
    rowEl?: HTMLTableRowElement | null;
    tableEl?: HTMLTableElement | null;
    fieldId?: string | null;
    fieldKey?: string | null;
    imageEl?: HTMLImageElement | null;
    selectedText?: string;
  } | null>(null);

  // Zoom & View controls
  const [zoomLevel, setZoomLevel] = useState(100);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [docWordCount, setDocWordCount] = useState(0);
  const [docCharCount, setDocCharCount] = useState(0);

  // Configuration fields for currently active field
  const [editCategory, setEditCategory] = useState<"NORMAL" | "SMART" | "TABLE">("NORMAL");
  const [editFieldKey, setEditFieldKey] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editDataType, setEditDataType] = useState<DataType>("TEXT");
  const [editSmartPreset, setEditSmartPreset] = useState("user_full_name");
  const [editTableColumns, setEditTableColumns] = useState<TableColumnItem[]>([
    { key: "cot_1", label: "Cột 1" },
    { key: "cot_2", label: "Cột 2" },
  ]);

  // Protection & Debounce locks
  const isMovingLineRef = useRef(false);
  const [isWordVariablesLocked, setIsWordVariablesLocked] = useState(true);

  // Test form modal state
  const [testFormOpen, setTestFormOpen] = useState(false);
  const [testFormData, setTestFormData] = useState<Record<string, string>>({});
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [generatedDocxUrl, setGeneratedDocxUrl] = useState<string | null>(null);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);

  // Delete template & file modal state
  const [showDeleteTemplateModal, setShowDeleteTemplateModal] = useState(false);
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false);
  // Auto-save and explicit save states
  const [isSavingContent, setIsSavingContent] = useState(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerDebouncedAutoSave = useCallback(() => {
    if (!templateId || !previewRef.current) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(async () => {
      if (previewRef.current && templateId) {
        try {
          await formTemplateApi.saveWordContent(templateId, previewRef.current.innerHTML);
          console.log("Auto-saved Word edits to server");
        } catch (err) {
          console.warn("Auto-save failed:", err);
        }
      }
    }, 2000);
  }, [templateId]);

  const persistFullDocumentAndVariables = async (): Promise<boolean> => {
    if (!templateId || !previewRef.current) return false;
    try {
      // 1. If user is currently editing a variable in the right sidebar, auto-save its settings first
      if (activeFieldId) {
        const activeField = draftFields.find((f) => f.id === activeFieldId);
        if (activeField && editFieldKey.trim()) {
          try {
            await formTemplateApi.updateRunField(templateId, activeFieldId, {
              fieldKey: editFieldKey.trim(),
              label: editLabel.trim(),
              dataType: editDataType,
              tableColumns:
                editCategory === "TABLE" || editDataType === "TABLE"
                  ? JSON.stringify(editTableColumns)
                  : undefined,
              paragraphIndex: activeField.paragraphIndex,
              runIndex: activeField.runIndex,
              startOffset: activeField.startOffset,
              endOffset: activeField.endOffset,
              tableIndex: activeField.tableIndex,
              tableRowIndex: activeField.tableRowIndex,
            });
          } catch (e) {
            console.warn("Auto-saving active field before persist:", e);
          }
        }
      }

      // 2. Synchronize all variable positions in DOM
      await syncDomParagraphsAndFieldPositions(true);

      // 3. Save full Word HTML with all formatting, text modifications, and variable placeholders
      const clone = previewRef.current.cloneNode(true) as HTMLElement;
      clone.querySelectorAll(".table-caption-bar, .table-toolbar, [data-ui-only]").forEach((el) => el.remove());
      clone.querySelectorAll("*").forEach((el) => {
        if (el.textContent && el.textContent.includes("Bấm vào đây để lọc danh sách biến")) {
          if (!el.querySelector("table")) el.remove();
        }
      });
      const cleanHtml = clone.innerHTML;
      await formTemplateApi.saveWordContent(templateId, cleanHtml);

      queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
      return true;
    } catch (err: any) {
      console.error("Error in persistFullDocumentAndVariables:", err);
      return false;
    }
  };

  const handleExplicitSaveWordContent = async () => {
    if (!templateId || !previewRef.current) return;
    setIsSavingContent(true);
    try {
      const ok = await persistFullDocumentAndVariables();
      if (ok) {
        toast.success("Đã lưu toàn bộ định dạng Word và các biến vào tài liệu thành công!");
      } else {
        toast.error("Không thể lưu tài liệu");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Lỗi khi lưu nội dung");
    } finally {
      setIsSavingContent(false);
    }
  };

  const handleDownloadCurrentDocx = async () => {
    if (!templateId) return;
    const toastId = toast.loading("Đang chuẩn bị file Word...");
    try {
      await persistFullDocumentAndVariables();
      const res = await formTemplateApi.download(templateId);
      const blob = new Blob([res.data], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = templateData?.originalFileName || "template.docx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.dismiss(toastId);
      toast.success("Đã tải file Word mẫu đã cập nhật thành công!");
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error("Không thể tải file Word: " + (err?.response?.data?.message || err?.message || ""));
    }
  };

  const handleOpenTestForm = async () => {
    await persistFullDocumentAndVariables();
    navigate(`/templates/${templateId}/test-form`);
  };

  const handleDeleteTemplateAndFile = async () => {
    setIsDeletingTemplate(true);
    try {
      await formTemplateApi.clearAllRunFields(templateId!);
      queryClient.invalidateQueries({ queryKey: ["form-templates"] });
      queryClient.invalidateQueries({ queryKey: ["form-templates-library"] });
      queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      toast.success("Đã xóa cấu hình và file mẫu thành công! Vui lòng tải file mới để cấu hình lại.");
      navigate("/innovation-rounds?tab=templates");
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || "Không thể xóa biểu mẫu");
    } finally {
      setIsDeletingTemplate(false);
      setShowDeleteTemplateModal(false);
    }
  };

  // ── Word Document Statistics ──────────────────────────────────────────────
  const updateDocStats = useCallback(() => {
    if (!previewRef.current) return;
    const text = previewRef.current.innerText || "";
    setDocCharCount(text.length);
    const words = text.trim().split(/\s+/).filter(Boolean);
    setDocWordCount(words.length);
  }, []);

  // ── Word Toolbar helpers ──────────────────────────────────────────────────
  const execCommand = (command: string, arg: string | undefined = undefined) => {
    document.execCommand(command, false, arg);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleSetFontFamily = (font: string) => {
    document.execCommand("fontName", false, font);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleSetFontSize = (sizePt: string) => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      toast.info("Bôi đen đoạn văn bản để đổi cỡ chữ");
      return;
    }
    const range = sel.getRangeAt(0);
    const span = document.createElement("span");
    span.style.fontSize = sizePt;
    try {
      span.appendChild(range.extractContents());
      range.insertNode(span);
    } catch {
      document.execCommand("fontSize", false, "3");
    }
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleSetLineHeight = (lh: string) => {
    const sel = window.getSelection();
    const p = (sel?.anchorNode instanceof Element ? sel.anchorNode : sel?.anchorNode?.parentElement)?.closest("p, div, h1, h2, h3, li") as HTMLElement | null;
    if (p) {
      p.style.lineHeight = lh;
      toast.info(`Đã đặt giãn dòng: ${lh}`);
    } else if (previewRef.current) {
      previewRef.current.style.lineHeight = lh;
      toast.info(`Đã đặt giãn dòng: ${lh}`);
    }
    triggerDebouncedAutoSave();
  };

  const handleTextColor = (color: string) => {
    setCurrentTextColor(color);
    document.execCommand("foreColor", false, color);
    updateDocStats();
    triggerDebouncedAutoSave();
    setShowTextColorPopover(false);
  };

  const handleHighlight = (color: string) => {
    setCurrentHighlightColor(color);
    if (color === "transparent") {
      document.execCommand("removeFormat", false);
    } else {
      document.execCommand("hiliteColor", false, color);
    }
    updateDocStats();
    triggerDebouncedAutoSave();
    setShowHighlightPopover(false);
  };

  // Keyboard shortcut Ctrl+S / Cmd+S for explicit save
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleExplicitSaveWordContent();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [templateId, activeFieldId, editFieldKey, editLabel, editDataType]);

  // Global listener to close context menu and popovers on outside click or escape
  useEffect(() => {
    const handleGlobalClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (
        target.closest("#word-context-menu") ||
        target.closest("#table-grid-wrapper") ||
        target.closest("#table-grid-popover") ||
        target.closest("#btn-table-grid-toggle")
      ) {
        return;
      }
      setContextMenu(null);
      setShowTableGridPicker(false);
    };
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setContextMenu(null);
        setShowTableGridPicker(false);
        setShowTextColorPopover(false);
        setShowHighlightPopover(false);
      }
    };
    window.addEventListener("click", handleGlobalClick);
    window.addEventListener("keydown", handleGlobalKey);
    return () => {
      window.removeEventListener("click", handleGlobalClick);
      window.removeEventListener("keydown", handleGlobalKey);
    };
  }, []);

  // ── Microsoft Word Table & Context Menu Handlers ──────────────────────────

  const handleInsertCustomTable = async (numRows = 2, numCols = 3) => {
    setShowTableGridPicker(false);
    if (!templateId || !previewRef.current) return;

    // 1. Identify insertion position: active selection or last saved cursor range
    let targetRange: Range | null = null;
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0 && previewRef.current.contains(sel.anchorNode)) {
      targetRange = sel.getRangeAt(0);
    } else if (lastSavedRangeRef.current && previewRef.current.contains(lastSavedRangeRef.current.commonAncestorContainer)) {
      targetRange = lastSavedRangeRef.current;
    }

    // 1. Determine user-facing table number (starts at 1 for first custom table, then 2, 3...)
    const existingCustomContainers = Array.from(
      previewRef.current.querySelectorAll(".docx-table-container, table.custom-user-table, table[data-user-table]")
    ).filter((el) => el.classList.contains("docx-table-container") || !el.closest(".docx-table-container"));

    const userTableNumber = existingCustomContainers.length + 1; // Always 1 for first inserted table!

    const existingKeys = new Set(useTemplateEditorStore.getState().draftFields.map((f) => f.fieldKey));

    // 2. Prepare column keys and labels:
    // - Table headers show standard titles: "Tiêu đề 1", "Tiêu đề 2", "Tiêu đề 3"...
    // - Data row badges contain variables: "cot_1_1", "cot_1_2"... with labels "Cột 1.1", "Cột 1.2"...
    const colDefs: { key: string; label: string; headerText: string; tempId: string }[] = [];
    for (let c = 0; c < numCols; c++) {
      const colNum = c + 1;
      const headerText = `Tiêu đề ${colNum}`;
      const colLabel = `Cột ${userTableNumber}.${colNum}`;
      let colKey = `cot_${userTableNumber}_${colNum}`;
      if (existingKeys.has(colKey)) {
        colKey = `bang_${userTableNumber}_cot_${colNum}`;
      }
      existingKeys.add(colKey);
      colDefs.push({
        key: colKey,
        label: colLabel,
        headerText,
        tempId: `col_temp_${Date.now()}_${c}`,
      });
    }

    // 3. Build HTML table with auto-fitted column widths and FULL borders (Times New Roman 13pt)
    const colWidthPct = (100 / numCols).toFixed(2);
    let thCells = "";
    colDefs.forEach((col, idx) => {
      thCells += `<th class="border border-black font-bold bg-gray-100 text-center" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; font-weight: bold; text-align: center; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;" contenteditable="true" data-col-idx="${idx}">${col.headerText}</th>`;
    });

    const dataRowCount = Math.max(1, numRows - 1);
    let bodyRows = "";
    for (let r = 0; r < dataRowCount; r++) {
      let tdCells = "";
      colDefs.forEach((col, cIdx) => {
        if (r === 0) {
          const fakeField: TemplateFieldResponse = {
            id: col.tempId,
            fieldKey: col.key,
            label: col.label,
            dataType: "TEXT",
            paragraphIndex: -1,
            runIndex: 0,
            startOffset: 0,
            endOffset: 0,
            tableIndex: 0,
            tableRowIndex: 1,
          };
          tdCells += `<td class="border border-black bg-white text-center align-middle" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;" contenteditable="true" data-col-idx="${cIdx}"><span class="${getBadgeClassName(fakeField, false)}" data-field-id="${col.tempId}" data-field-key="${col.key}" contenteditable="false" title="[${col.key}] (${col.label}) - Nhấp để cấu hình kiểu dữ liệu">${buildBadgeInnerHtml(fakeField)}</span></td>`;
        } else {
          tdCells += `<td class="border border-black bg-white text-center align-middle" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000;" contenteditable="true" data-col-idx="${cIdx}">&nbsp;</td>`;
        }
      });
      bodyRows += `<tr data-row="${r + 1}" class="prototype-row">${tdCells}</tr>`;
    }

    const tableEl = document.createElement("table");
    tableEl.className = "docx-table w-full border-collapse border border-black table-fixed custom-user-table my-3";
    tableEl.setAttribute("data-user-table", String(userTableNumber));
    tableEl.setAttribute("data-table-number", String(userTableNumber));
    tableEl.style.cssText = "width: 100%; table-layout: fixed; border-collapse: collapse; border: 1px solid #000000; font-family: 'Times New Roman', serif; font-size: 13pt; word-wrap: break-word; overflow-wrap: break-word; margin: 12px auto;";
    tableEl.innerHTML = `
      <thead><tr data-row="0" class="bg-gray-100 font-semibold" style="font-family: 'Times New Roman', serif; font-size: 13pt;">${thCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    `;

    const spacerP = document.createElement("p");
    spacerP.className = "docx-para";
    spacerP.innerHTML = "&nbsp;";

    // 4. Insert table into DOM at target cursor position
    if (targetRange && previewRef.current.contains(targetRange.commonAncestorContainer)) {
      const containerNode = targetRange.startContainer;
      const containingBlock = containerNode instanceof Element
        ? containerNode.closest("p, .docx-para, table")
        : containerNode.parentElement?.closest("p, .docx-para, table");

      if (containingBlock && containingBlock.parentElement && previewRef.current.contains(containingBlock)) {
        if ((containingBlock.textContent || "").trim() === "" || containingBlock.innerHTML === "&nbsp;") {
          containingBlock.parentElement.insertBefore(tableEl, containingBlock);
          containingBlock.parentElement.insertBefore(spacerP, containingBlock);
          containingBlock.remove();
        } else {
          containingBlock.parentElement.insertBefore(tableEl, containingBlock.nextSibling);
          containingBlock.parentElement.insertBefore(spacerP, tableEl.nextSibling);
        }
      } else {
        targetRange.deleteContents();
        targetRange.insertNode(spacerP);
        targetRange.insertNode(tableEl);
      }
    } else {
      previewRef.current.appendChild(tableEl);
      previewRef.current.appendChild(spacerP);
    }

    // Scroll to the inserted table immediately
    tableEl.scrollIntoView({ behavior: "smooth", block: "center" });

    // 5. Calculate physical table index in document for backend storage
    const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
    const tIdx = allTables.indexOf(tableEl);
    const rowIdx = 1;

    // 6. Save variables to server and map real IDs to the badges in the table
    const createdFields: TemplateFieldResponse[] = [];
    for (let c = 0; c < colDefs.length; c++) {
      const col = colDefs[c];
      try {
        const res = await formTemplateApi.saveRunField(templateId, {
          fieldKey: col.key,
          label: col.label,
          dataType: "TEXT",
          tableIndex: tIdx >= 0 ? tIdx : 0,
          tableRowIndex: rowIdx,
        });
        const saved = res.data.result;
        createdFields.push(saved);
        addDraftField(saved);

        // Update badge attributes in DOM with real saved ID
        const badge = (
          tableEl.querySelector(`[data-field-id="${col.tempId}"]`) ||
          tableEl.querySelector(`[data-field-key="${col.key}"]`) ||
          previewRef.current.querySelector(`[data-field-id="${col.tempId}"]`) ||
          previewRef.current.querySelector(`[data-field-key="${col.key}"]`)
        ) as HTMLElement | null;

        if (badge) {
          badge.setAttribute("data-field-id", saved.id);
          badge.setAttribute("data-field-key", saved.fieldKey);
          badge.className = getBadgeClassName(saved, false);
          badge.innerHTML = buildBadgeInnerHtml(saved);
        }
      } catch (err) {
        console.warn("Error creating column variable:", err);
      }
    }

    if (createdFields.length > 0) {
      setActiveFieldId(createdFields[0].id);
      setIsSidebarCollapsed(false);
      setSelectedTableFilter(userTableNumber);
      queryClient.setQueryData<TemplateFieldResponse[]>(
        ["run-fields", templateId],
        (old) => (old ? [...old.filter((f) => !createdFields.some((c) => c.id === f.id)), ...createdFields] : createdFields)
      );
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      toast.success(
        `Đã chèn Bảng ${userTableNumber} (${numCols} cột x ${numRows} dòng) với các biến [${createdFields.map((f) => f.fieldKey).join(", ")}]!`
      );
    } else {
      toast.success(`Đã chèn Bảng ${userTableNumber} (${numCols} cột x ${numRows} dòng)!`);
    }

    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    const target = e.target as HTMLElement;
    const badge = target.closest(".template-variable-badge") as HTMLElement | null;
    const cell = target.closest("td, th") as HTMLTableCellElement | null;
    const img = target.closest("img") as HTMLImageElement | null;
    const sel = window.getSelection();
    const selText = sel?.toString().trim() || "";

    const menuWidth = 280;
    const menuHeight = 360;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 20);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 20);

    if (badge) {
      const fieldId = badge.getAttribute("data-field-id");
      const fieldKey = badge.getAttribute("data-field-key");
      setContextMenu({
        isOpen: true,
        x,
        y,
        targetType: "VARIABLE",
        targetElement: badge,
        fieldId,
        fieldKey,
      });
      return;
    }

    if (cell) {
      const row = cell.closest("tr") as HTMLTableRowElement | null;
      const table = cell.closest("table") as HTMLTableElement | null;
      setContextMenu({
        isOpen: true,
        x,
        y,
        targetType: "TABLE",
        targetElement: cell,
        cellEl: cell,
        rowEl: row,
        tableEl: table,
      });
      return;
    }

    if (img) {
      setContextMenu({
        isOpen: true,
        x,
        y,
        targetType: "IMAGE",
        targetElement: img,
        imageEl: img,
      });
      return;
    }

    setContextMenu({
      isOpen: true,
      x,
      y,
      targetType: "TEXT",
      targetElement: target,
      selectedText: selText,
    });
  };

  const handleInsertTableRowContext = (cell?: HTMLTableCellElement | null, position: "ABOVE" | "BELOW" = "BELOW") => {
    const targetCell = cell || contextMenu?.cellEl;
    const tr = targetCell?.closest("tr");
    if (!tr || !tr.parentElement) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }
    const newTr = tr.cloneNode(true) as HTMLTableRowElement;
    Array.from(newTr.querySelectorAll("td, th")).forEach((c, idx) => {
      const span = c.querySelector(".template-variable-badge");
      if (span) {
        const rand = Math.floor(100 + Math.random() * 900);
        const newKey = `bien_dong_${rand}_c${idx + 1}`;
        span.setAttribute("data-field-key", newKey);
        span.textContent = `[${newKey}]`;
      } else {
        c.textContent = "Dòng mới";
      }
    });

    if (position === "ABOVE") {
      tr.parentElement.insertBefore(newTr, tr);
      toast.success("Đã thêm 1 dòng lên trên");
    } else {
      tr.parentElement.insertBefore(newTr, tr.nextSibling);
      toast.success("Đã thêm 1 dòng xuống dưới");
    }
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleInsertTableColContext = async (cell?: HTMLTableCellElement | null, position: "LEFT" | "RIGHT" = "RIGHT") => {
    const targetCell = cell || contextMenu?.cellEl;
    const table = targetCell?.closest("table");
    if (!table || !targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }
    const colIdx = targetCell.cellIndex;
    const insertIdx = position === "LEFT" ? colIdx : colIdx + 1;
    const totalCols = table.rows[0]?.cells.length || 0;
    const newColNum = totalCols + 1;
    const container = targetCell.closest(".docx-table-container");
    const userTableNum = container?.getAttribute("data-user-table") || table?.getAttribute("data-user-table") || "1";
    let newKey = `cot_${userTableNum}_${newColNum}`;
    if (draftFields.some((f) => f.fieldKey === newKey)) {
      newKey = `cot_${userTableNum}_${newColNum}_${Date.now().toString().slice(-3)}`;
    }
    const newHeaderText = `Tiêu đề ${newColNum}`;
    const newLabel = `Cột ${userTableNum}.${newColNum}`;

    let savedField: TemplateFieldResponse | null = null;
    try {
      const res = await formTemplateApi.saveRunField(templateId!, {
        fieldKey: newKey,
        label: newLabel,
        dataType: "TEXT",
      });
      savedField = res.data.result;
      addDraftField(savedField);
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
    } catch (err) {
      console.warn("Error creating field for new column:", err);
    }

    const newColWidthPct = (100 / (totalCols + 1)).toFixed(2);
    Array.from(table.rows).forEach((row, rIdx) => {
      const isHeader = rIdx === 0 || row.parentElement?.tagName.toLowerCase() === "thead";
      const newCell = row.insertCell(insertIdx);
      newCell.style.width = `${newColWidthPct}%`;
      newCell.style.maxWidth = `${newColWidthPct}%`;
      newCell.style.wordBreak = "break-word";
      newCell.style.overflowWrap = "break-word";

      if (isHeader) {
        newCell.className = "border border-black font-bold bg-gray-100 text-center";
        newCell.style.cssText = `width: ${newColWidthPct}%; min-width: 36px; max-width: ${newColWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; font-weight: bold; text-align: center; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;`;
        newCell.textContent = newHeaderText;
        newCell.contentEditable = "true";
      } else if (savedField && rIdx === 1) {
        newCell.className = "border border-black bg-white text-center align-middle";
        newCell.style.cssText = `width: ${newColWidthPct}%; min-width: 36px; max-width: ${newColWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;`;
        newCell.contentEditable = "true";
        newCell.innerHTML = `<span class="${getBadgeClassName(savedField, false)}" data-field-id="${savedField.id}" data-field-key="${savedField.fieldKey}" contenteditable="false" title="[${savedField.fieldKey}] (${savedField.label}) - Nhấp để cấu hình kiểu dữ liệu">${buildBadgeInnerHtml(savedField)}</span>`;
      } else {
        newCell.className = "border border-black bg-white text-center align-middle";
        newCell.style.cssText = `width: ${newColWidthPct}%; min-width: 36px; max-width: ${newColWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000;`;
        newCell.contentEditable = "true";
        newCell.innerHTML = "&nbsp;";
      }
    });

    // Re-adjust all cell widths in table to fit Word page
    Array.from(table.rows).forEach((row) => {
      Array.from(row.cells).forEach((c) => {
        c.style.width = `${newColWidthPct}%`;
        c.style.maxWidth = `${newColWidthPct}%`;
      });
    });

    if (savedField) {
      setActiveFieldId(savedField.id);
      setIsSidebarCollapsed(false);
    }
    toast.success(`Đã thêm cột mới bên ${position === "LEFT" ? "trái" : "phải"} kèm biến [${newKey}]!`);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleDeleteTableRowContext = (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    const tr = targetCell?.closest("tr");
    if (tr && tr.parentElement && tr.parentElement.children.length > 1) {
      tr.remove();
      toast.success("Đã xóa dòng khỏi bảng");
      updateDocStats();
      triggerDebouncedAutoSave();
    } else if (tr) {
      toast.warning("Bảng cần có ít nhất 1 dòng");
    }
  };

  const handleDeleteTableColContext = (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    const table = targetCell?.closest("table");
    if (table && targetCell && table.rows[0]?.cells.length > 1) {
      const colIdx = targetCell.cellIndex;
      // Also delete the variable registered for this column if present
      const badgeInCol = table.rows[1]?.cells[colIdx]?.querySelector(".template-variable-badge");
      const fid = badgeInCol?.getAttribute("data-field-id");
      if (fid) {
        deleteMutation.mutate(fid);
      }
      Array.from(table.rows).forEach((row) => {
        if (row.cells[colIdx]) {
          row.deleteCell(colIdx);
        }
      });
      toast.success("Đã xóa cột và biến tương ứng khỏi bảng");
      updateDocStats();
      triggerDebouncedAutoSave();
    } else if (table) {
      toast.warning("Bảng cần có ít nhất 1 cột");
    }
  };

  const handleDeleteWholeTableContext = (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl;
    if (tbl) {
      const badges = tbl.querySelectorAll(".template-variable-badge");
      badges.forEach((b) => {
        const fid = b.getAttribute("data-field-id");
        if (fid) {
          deleteMutation.mutate(fid);
        }
      });
      tbl.remove();
      toast.success("Đã xóa toàn bộ bảng và các biến trong bảng");
      updateDocStats();
      triggerDebouncedAutoSave();
    }
  };

  const handleMoveTable = (targetTable: HTMLTableElement | number | null | undefined, direction: "UP" | "DOWN") => {
    if (!previewRef.current) return;
    const allTables = Array.from(previewRef.current.querySelectorAll("table"));
    let currTable: HTMLTableElement | null = null;
    let currIdx = -1;

    if (typeof targetTable === "number") {
      currIdx = targetTable;
      currTable = allTables[targetTable] || null;
    } else if (targetTable instanceof HTMLTableElement) {
      currTable = targetTable;
      currIdx = allTables.indexOf(targetTable);
    } else if (contextMenu?.tableEl) {
      currTable = contextMenu.tableEl;
      currIdx = allTables.indexOf(currTable);
    }

    if (!currTable || currIdx === -1) {
      toast.warning("Không tìm thấy bảng để di chuyển");
      return;
    }

    const isDataTable = (tbl: HTMLTableElement) => {
      return !(
        tbl.classList.contains("docx-table-borderless") ||
        tbl.getAttribute("data-borderless") === "true" ||
        tbl.style.border.includes("none") ||
        (tbl.rows.length <= 1 && tbl.rows[0]?.cells.length === 2 && !tbl.classList.contains("custom-user-table"))
      );
    };

    const dataTables = allTables.filter(isDataTable);
    const currDtIdx = dataTables.indexOf(currTable);

    let targetSiblingTable: HTMLTableElement | null = null;

    if (currDtIdx !== -1) {
      const targetDtIdx = direction === "UP" ? currDtIdx - 1 : currDtIdx + 1;
      if (targetDtIdx < 0) {
        toast.info("Bảng đã ở vị trí trên cùng trong các bảng dữ liệu");
        return;
      }
      if (targetDtIdx >= dataTables.length) {
        toast.info("Bảng đã ở vị trí dưới cùng trong các bảng dữ liệu");
        return;
      }
      targetSiblingTable = dataTables[targetDtIdx];
    } else {
      if (direction === "UP") {
        if (currIdx <= 0) {
          toast.info("Bảng đã ở vị trí trên cùng");
          return;
        }
        targetSiblingTable = allTables[currIdx - 1];
      } else {
        if (currIdx >= allTables.length - 1) {
          toast.info("Bảng đã ở vị trí dưới cùng");
          return;
        }
        targetSiblingTable = allTables[currIdx + 1];
      }
    }

    if (!targetSiblingTable || !targetSiblingTable.parentNode || !currTable.parentNode) {
      toast.warning("Không thể di chuyển vị trí bảng");
      return;
    }

    // Tag all tables with original indices
    allTables.forEach((t, i) => t.setAttribute("data-orig-ti", String(i)));

    // Perform DOM move
    if (direction === "UP") {
      targetSiblingTable.parentNode.insertBefore(currTable, targetSiblingTable);
    } else {
      targetSiblingTable.parentNode.insertBefore(currTable, targetSiblingTable.nextSibling);
    }

    // Re-index updated tables
    const updatedTables = Array.from(previewRef.current.querySelectorAll("table"));
    const indexMap = new Map<number, number>();
    updatedTables.forEach((t, newIdx) => {
      const oldIdx = Number(t.getAttribute("data-orig-ti"));
      if (!isNaN(oldIdx)) {
        indexMap.set(oldIdx, newIdx);
      }
      t.removeAttribute("data-orig-ti");
      t.setAttribute("data-t", String(newIdx));
      t.querySelectorAll("[data-t]").forEach((child) => child.setAttribute("data-t", String(newIdx)));
    });

    // Update draftFields tableIndex
    const updatedFields = draftFields.map((f) => {
      if (typeof f.tableIndex === "number" && indexMap.has(f.tableIndex)) {
        return { ...f, tableIndex: indexMap.get(f.tableIndex)! };
      }
      return f;
    });

    setDraftFields(updatedFields);
    setDomRevision((r) => r + 1);
    toast.success(`Đã di chuyển bảng ${direction === "UP" ? "lên trên" : "xuống dưới"} thành công!`);
    updateDocStats();
    persistFullDocumentAndVariables(updatedFields);
  };

  const handleAddVariableToCell = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) return;
    const colIdx = targetCell.cellIndex;
    const table = targetCell.closest("table");
    const container = targetCell.closest(".docx-table-container");
    const userTableNum = container?.getAttribute("data-user-table") || table?.getAttribute("data-user-table") || "1";
    const key = `cot_${userTableNum}_${colIdx + 1}_${Date.now().toString().slice(-3)}`;
    const label = `Cột ${userTableNum}.${colIdx + 1}`;

    try {
      const res = await formTemplateApi.saveRunField(templateId!, {
        fieldKey: key,
        label,
        dataType: "TEXT",
      });
      const saved = res.data.result;
      addDraftField(saved);
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      targetCell.innerHTML = `<span class="${getBadgeClassName(saved, false)}" data-field-id="${saved.id}" data-field-key="${saved.fieldKey}" contenteditable="false" title="[${saved.fieldKey}] (${saved.label}) - Nhấp để cấu hình kiểu dữ liệu">${buildBadgeInnerHtml(saved)}</span>`;
      setActiveFieldId(saved.id);
      setIsSidebarCollapsed(false);
      toast.success(`Đã gán biến [${key}] cho ô này!`);
      updateDocStats();
      triggerDebouncedAutoSave();
    } catch (err: any) {
      toast.error(err?.message || "Không thể gán biến cho ô");
    }
  };

  const handleExportTableExcel = (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl || (previewRef.current?.querySelector("table.docx-table") as HTMLTableElement | null);
    if (!tbl) {
      toast.warning("Không tìm thấy bảng để xuất Excel");
      return;
    }
    const headers: string[] = [];
    const headerCells = tbl.querySelectorAll("th");
    if (headerCells.length > 0) {
      headerCells.forEach((th, i) => headers.push(th.innerText.trim() || `Cột ${i + 1}`));
    } else {
      const firstRow = tbl.rows[0];
      if (firstRow) {
        Array.from(firstRow.cells).forEach((c, i) => headers.push(c.innerText.trim() || `Cột ${i + 1}`));
      }
    }
    if (headers.length === 0) {
      headers.push("Cột 1", "Cột 2", "Cột 3");
    }
    const sample1 = headers.map((h) => `Dữ liệu mẫu 1 (${h})`);
    const sample2 = headers.map((h) => `Dữ liệu mẫu 2 (${h})`);
    const ws = XLSX.utils.aoa_to_sheet([headers, sample1, sample2]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Dữ liệu");
    const fileName = `mau_bang_${Date.now().toString().slice(-4)}.xlsx`;
    XLSX.writeFile(wb, fileName);
    toast.success(`Đã tải file Excel mẫu: ${fileName}`);
  };

  const handleImportExcelToTable = (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl || (previewRef.current?.querySelector("table.docx-table") as HTMLTableElement | null);
    if (!tbl) {
      toast.warning("Không tìm thấy bảng để nhập dữ liệu");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx, .xls, .csv";
    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (re) => {
        try {
          const data = new Uint8Array(re.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: "array" });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const sheetData: any[][] = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
          if (!sheetData || sheetData.length < 2) {
            toast.warning("File Excel không có dữ liệu hàng nào");
            return;
          }
          const tbody = tbl.querySelector("tbody") || tbl;
          const colCount = tbl.rows[0]?.cells.length || sheetData[0].length;
          let addedCount = 0;
          for (let r = 1; r < sheetData.length; r++) {
            const rowData = sheetData[r];
            if (!rowData || !rowData.some((v) => v !== null && v !== undefined && String(v).trim() !== "")) continue;
            const newRow = tbody.insertRow();
            newRow.className = "prototype-row";
            for (let c = 0; c < colCount; c++) {
              const cell = newRow.insertCell(c);
              cell.className = "border border-gray-400 p-2.5 text-xs bg-white";
              cell.contentEditable = "true";
              cell.textContent = rowData[c] !== undefined && rowData[c] !== null ? String(rowData[c]) : "";
            }
            addedCount++;
          }
          toast.success(`Đã nhập thành công ${addedCount} dòng từ file Excel vào bảng!`);
          updateDocStats();
          triggerDebouncedAutoSave();
        } catch (err: any) {
          toast.error("Lỗi khi đọc file Excel: " + (err?.message || ""));
        }
      };
      reader.readAsArrayBuffer(file);
    };
    input.click();
  };

  const handleQuickChangeDataType = async (fieldId?: string | null, newType: DataType = "TEXT") => {
    if (!fieldId) return;
    const field = draftFields.find((f) => f.id === fieldId);
    if (!field) return;
    try {
      const res = await formTemplateApi.updateRunField(templateId!, field.id, {
        fieldKey: field.fieldKey,
        label: field.label,
        dataType: newType,
        paragraphIndex: field.paragraphIndex,
        runIndex: field.runIndex,
        startOffset: field.startOffset,
        endOffset: field.endOffset,
        tableIndex: field.tableIndex,
        tableRowIndex: field.tableRowIndex,
        tableColumns: field.tableColumns,
      });
      const updated = res.data.result;
      updateDraftField(updated);
      setActiveFieldId(updated.id);
      queryClient.setQueryData<TemplateFieldResponse[]>(
        ["run-fields", templateId],
        (old) => (old ? old.map((f) => (f.id === updated.id ? updated : f)) : [updated])
      );
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      highlightSavedSpan(updated);
      toast.success(`Đã đổi kiểu dữ liệu của [${updated.fieldKey}] thành ${DATA_TYPE_CONFIG[newType]?.label || newType}`);
      triggerDebouncedAutoSave();
    } catch (err: any) {
      toast.error(err?.message || "Không thể đổi kiểu dữ liệu");
    }
  };

  const handleSetImageSize = (img?: HTMLImageElement | null, width = "85px", height = "113px") => {
    if (!img) return;
    img.style.width = width;
    img.style.height = height;
    img.style.objectFit = "contain";
    img.classList.add("border", "border-dashed", "border-sky-300", "p-0.5", "rounded");
    toast.success(`Đã đặt kích thước hình ảnh: ${width} × ${height}`);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleConvertImageToSignatureVar = (img?: HTMLImageElement | null) => {
    if (!img) return;
    const sigKey = `chu_ky_${Date.now().toString().slice(-4)}`;
    img.setAttribute("data-field-key", sigKey);
    saveMutation.mutate({
      fieldKey: sigKey,
      label: "Chữ ký số / Ảnh",
      dataType: "IMAGE",
    });
    toast.success(`Đã gán biến Chữ ký số [${sigKey}] cho ảnh này!`);
  };

  const handleCreateVariableFromContext = (text: string) => {
    if (!text.trim()) return;
    const baseSlug = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30) || "bien_moi";

    let uniqueKey = baseSlug;
    let suffix = 2;
    while (draftFields.some((f) => f.fieldKey === uniqueKey)) {
      uniqueKey = `${baseSlug}_${suffix++}`;
    }

    saveMutation.mutate({
      fieldKey: uniqueKey,
      label: text.slice(0, 40),
      dataType: "TEXT",
    });
    toast.success(`Đã tạo biến [${uniqueKey}] từ đoạn văn bản!`);
  };

  // Active caret / cursor tracker in the document sheet
  const [activeCaretPos, setActiveCaretPos] = useState<{
    pIdx: number;
    rIdx: number;
    tIdx?: number;
    rowIdx?: number;
    charOffset: number;
    lineLabel: string;
  } | null>(null);

  const updateCaretLocation = useCallback(() => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !previewRef.current?.contains(sel.anchorNode)) {
      return;
    }
    try {
      lastSavedRangeRef.current = sel.getRangeAt(0).cloneRange();
    } catch {}
    const node = sel.anchorNode;
    const parentEl = node instanceof Element ? node : node?.parentElement;
    const p = parentEl?.closest("p, .docx-para");
    const cell = parentEl?.closest("[data-cell], td, th");

    if (cell) {
      const tIdx = parseInt(cell.getAttribute("data-t") || "0");
      const rowIdx = parseInt(cell.getAttribute("data-row") || "0");
      const range = sel.getRangeAt(0);
      const charOffset = getCharOffsetInContainer(cell as HTMLElement, range.startContainer, range.startOffset);
      const totalChars = (cell.textContent || "").length;
      let posDesc = `Ký tự ${charOffset}`;
      if (charOffset <= 0) posDesc = "Đầu ô (0)";
      else if (charOffset >= totalChars) posDesc = `Cuối ô (${charOffset})`;
      setActiveCaretPos({
        pIdx: p ? parseInt(p.getAttribute("data-p") || "0") : 0,
        rIdx: 0,
        tIdx,
        rowIdx,
        charOffset,
        lineLabel: `Bảng ${tIdx + 1}, Hàng ${rowIdx + 1} • ${posDesc}`,
      });
    } else if (p && previewRef.current) {
      const allPs = getTopLevelParagraphs(previewRef.current);
      let pIdx = allPs.indexOf(p as HTMLElement);
      if (pIdx < 0) {
        pIdx = parseInt(p.getAttribute("data-p") || "0");
      } else {
        p.setAttribute("data-p", String(pIdx));
      }
      const r = parentEl?.closest("[data-r]");
      const rIdx = r ? parseInt(r.getAttribute("data-r") || "0") : 0;
      const range = sel.getRangeAt(0);
      const charOffset = getCharOffsetInContainer(p as HTMLElement, range.startContainer, range.startOffset);
      const totalChars = (p.textContent || "").length;
      let posDesc = `Ký tự ${charOffset}`;
      if (charOffset <= 0) posDesc = "Đầu dòng (0)";
      else if (charOffset >= totalChars) posDesc = `Cuối dòng (${charOffset})`;
      setActiveCaretPos({
        pIdx,
        rIdx,
        charOffset,
        lineLabel: `Dòng ${pIdx + 1} • ${posDesc}`,
      });
    }
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // Both modes allow full typing & text editing. Update caret location on navigation
    if (
      e.key.startsWith("Arrow") ||
      e.key === "Home" ||
      e.key === "End" ||
      e.key === "PageUp" ||
      e.key === "PageDown"
    ) {
      setTimeout(updateCaretLocation, 10);
    }
  };

  const handleInsertVariableAtCaret = () => {
    if (!previewRef.current) return;

    // Ensure all top-level paragraphs are indexed
    const allPs = getTopLevelParagraphs(previewRef.current);
    allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

    const selection = window.getSelection();
    let pIdx = activeCaretPos?.pIdx ?? 0;
    let rIdx = activeCaretPos?.rIdx ?? 0;
    let tIdx = activeCaretPos?.tIdx;
    let rowIdx = activeCaretPos?.rowIdx;
    let charOffset = activeCaretPos?.charOffset ?? 0;
    let selectedText = "";

    if (selection && selection.rangeCount > 0 && previewRef.current.contains(selection.anchorNode)) {
      const range = selection.getRangeAt(0);
      if (!selection.isCollapsed) {
        selectedText = selection.toString().trim();
      }
      const parentEl =
        selection.anchorNode instanceof Element ? selection.anchorNode : selection.anchorNode?.parentElement;
      const cell = parentEl?.closest("[data-cell], td, th");
      const p = parentEl?.closest("p, .docx-para");
      const r = parentEl?.closest("[data-r]");

      if (cell) {
        tIdx = parseInt(cell.getAttribute("data-t") || "0");
        rowIdx = parseInt(cell.getAttribute("data-row") || "0");
        charOffset = getCharOffsetInContainer(cell as HTMLElement, range.startContainer, range.startOffset);
      } else if (p) {
        const foundIdx = allPs.indexOf(p as HTMLElement);
        if (foundIdx >= 0) pIdx = foundIdx;
        charOffset = getCharOffsetInContainer(p as HTMLElement, range.startContainer, range.startOffset);
      }
      if (r) rIdx = parseInt(r.getAttribute("data-r") || "0");
    }

    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    let baseKey = "bien_moi";
    if (selectedText) {
      baseKey = selectedText
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]/g, "_")
        .replace(/_+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 30) || "bien_moi";
    }
    let uniqueKey = baseKey;
    let count = 2;
    while (currentDrafts.some((f) => f.fieldKey === uniqueKey)) {
      uniqueKey = `${baseKey}_${count++}`;
    }

    if (!isSidebarLocked) {
      setIsSidebarCollapsed(false);
    }
    saveMutation.mutate({
      fieldKey: uniqueKey,
      label: selectedText || "Biến mới",
      dataType: "TEXT",
      paragraphIndex: pIdx,
      runIndex: rIdx,
      tableIndex: tIdx,
      tableRowIndex: rowIdx,
      startOffset: charOffset,
      endOffset: charOffset,
    });
  };

  const handleMoveFieldLine = useCallback(
    async (fieldId: string, direction: "UP" | "DOWN") => {
      if (!previewRef.current) return;
      if (isMovingLineRef.current) return;
      isMovingLineRef.current = true;
      setTimeout(() => {
        isMovingLineRef.current = false;
      }, 350);

      const badge = previewRef.current.querySelector(`[data-field-id="${fieldId}"]`) as HTMLElement | null;
      if (!badge) return;

      // Re-index all top-level paragraphs to guarantee 100% accurate sequential ordering
      const allPs = getTopLevelParagraphs(previewRef.current);
      allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const existing = currentDrafts.find((f) => f.id === fieldId);

      const currentP = badge.closest("p, .docx-para");
      const currentDomIdx = currentP ? allPs.indexOf(currentP as HTMLElement) : -1;
      const currentPIdx =
        existing?.paragraphIndex != null && existing.paragraphIndex >= 0
          ? existing.paragraphIndex
          : (currentDomIdx >= 0 ? currentDomIdx : 0);

      const targetIndex = direction === "UP" ? currentPIdx - 1 : currentPIdx + 1;

      if (targetIndex >= 0 && targetIndex < allPs.length) {
        const targetP = allPs[targetIndex];
        const pIdx = targetIndex;
        const rIdx = 0;

        // 1. Instant DOM relocation
        targetP.appendChild(badge);

        // 2. Smoothly scroll target into view
        badge.scrollIntoView({ behavior: "smooth", block: "nearest" });

        // 3. Smooth highlight flash animation (radiant amber)
        badge.classList.add("ring-4", "ring-amber-400", "scale-105");
        setTimeout(() => {
          badge.classList.remove("ring-4", "ring-amber-400", "scale-105");
        }, 350);

        // 4. Optimistic store & cache update
        const currentDrafts = useTemplateEditorStore.getState().draftFields;
        const existing = currentDrafts.find((f) => f.id === fieldId);
        if (existing) {
          const updated = { ...existing, paragraphIndex: pIdx, runIndex: rIdx };
          updateDraftField(updated);
          if (templateId) {
            queryClient.setQueryData<TemplateFieldResponse[]>(
              ["run-fields", templateId],
              (old) => (old ? old.map((f) => (f.id === fieldId ? updated : f)) : [updated])
            );
          }
        }

        // 5. Background API sync
        try {
          await formTemplateApi.updateFieldPosition(templateId!, fieldId, {
            paragraphIndex: pIdx,
            runIndex: rIdx,
            startOffset: 0,
            endOffset: (targetP.textContent || "").length,
          });
        } catch {
          toast.error("Không thể lưu vị trí biến");
        }
      } else {
        toast.info(direction === "UP" ? "Đã ở dòng đầu tiên" : "Đã ở dòng cuối cùng");
      }
    },
    [templateId, updateDraftField, queryClient]
  );

  // ── Queries ───────────────────────────────────────────────────────────────

  const { data: templateData } = useQuery({
    queryKey: ["template", templateId],
    queryFn: () => formTemplateApi.getById(templateId!).then((r) => r.data.result),
    enabled: !!templateId,
  });

  const { data: previewHtml, isLoading: previewLoading } = useQuery({
    queryKey: ["preview-runs", templateId],
    queryFn: () => formTemplateApi.getPreviewRuns(templateId!).then((r) => r.data),
    enabled: !!templateId,
    staleTime: Infinity,
  });

  const { data: savedFields } = useQuery({
    queryKey: ["run-fields", templateId],
    queryFn: () => formTemplateApi.getRunFields(templateId!).then((r) => r.data.result),
    enabled: !!templateId,
  });

  useEffect(() => {
    if (savedFields) {
      setDraftFields(savedFields);
    }
  }, [savedFields, setDraftFields]);

  // Populate active field edit form when activeFieldId changes
  useEffect(() => {
    if (!activeFieldId) return;
    const field = draftFields.find((f) => f.id === activeFieldId);
    if (!field) return;

    setEditFieldKey(field.fieldKey);
    setEditLabel(field.label);
    setEditDataType(field.dataType);

    // Determine category: ONLY "TABLE" if dataType is actually TABLE!
    if (field.dataType === "TABLE") {
      setEditCategory("TABLE");
      if (field.tableColumns) {
        try {
          const parsed = JSON.parse(field.tableColumns);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setEditTableColumns(parsed);
          }
        } catch {
          // ignore parse error
        }
      }
    } else {
      const matchSmart = SMART_PRESETS.find((p) => p.key === field.fieldKey);
      if (matchSmart) {
        setEditCategory("SMART");
        setEditSmartPreset(matchSmart.key);
      } else {
        setEditCategory("NORMAL");
      }
    }
  }, [activeFieldId, draftFields]);

  // ── Highlight saved fields in preview with distinctive color badges ───

  const buildBadgeInnerHtml = (field: TemplateFieldResponse) => {
    if (field.dataType === "IMAGE") {
      return `<div class="flex flex-col items-center justify-between w-full h-full p-2 select-none"><div class="flex items-center justify-between w-full border-b border-rose-200/80 pb-1"><span class="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 uppercase tracking-wider bg-rose-100/90 px-1.5 py-0.5 rounded"><svg class="w-3 h-3 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>3×4 cm</span><span class="text-[9px] font-semibold text-rose-600">Chữ ký số / Ảnh</span></div><div class="my-auto flex flex-col items-center justify-center text-center py-1"><div class="w-9 h-9 rounded-full border border-rose-300 bg-white/90 flex items-center justify-center mb-1 shadow-2xs"><svg class="w-4 h-4 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2 2v12a2 2 0 002 2z"></path></svg></div><span class="font-mono font-bold text-xs text-rose-950 px-1 break-all">[${field.fieldKey}]</span><span class="text-[10px] text-gray-500 truncate max-w-[100px]">${field.label || ""}</span></div><div class="w-full flex items-center justify-between pt-1 border-t border-rose-200"><span class="text-[9px] text-rose-500 select-none font-medium">Kéo dời</span><span class="badge-actions inline-flex items-center bg-white rounded border border-rose-300 divide-x divide-rose-200 shadow-2xs"><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-nudge-up px-1 hover:bg-rose-100 text-rose-800 text-[9px] font-bold cursor-pointer" title="Di chuyển lên 1 dòng">▲</button><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-nudge-down px-1 hover:bg-rose-100 text-rose-800 text-[9px] font-bold cursor-pointer" title="Di chuyển xuống 1 dòng">▼</button><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-delete-field px-1 hover:bg-red-200 text-red-700 text-[10px] font-bold cursor-pointer" title="Xóa">✕</button></span></div></div>`;
    }

    const actionsHtml = `<span class="badge-actions inline-flex items-center ml-0.5 bg-white rounded border border-slate-300 divide-x divide-slate-200 shadow-2xs"><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-nudge-up px-1 hover:bg-indigo-100 text-indigo-800 text-[9px] font-bold cursor-pointer" title="Di chuyển lên 1 dòng">▲</button><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-nudge-down px-1 hover:bg-indigo-100 text-indigo-800 text-[9px] font-bold cursor-pointer" title="Di chuyển xuống 1 dòng">▼</button><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-delete-field px-1 hover:bg-red-100 text-red-600 text-[10px] font-bold cursor-pointer" title="Xóa biến này">✕</button></span>`;

    const gripSvg = `<svg class="w-2.5 h-2.5 inline-block shrink-0 pointer-events-none text-current opacity-70" viewBox="0 0 24 24" fill="currentColor"><circle cx="8" cy="6" r="2.5"/><circle cx="16" cy="6" r="2.5"/><circle cx="8" cy="12" r="2.5"/><circle cx="16" cy="12" r="2.5"/><circle cx="8" cy="18" r="2.5"/><circle cx="16" cy="18" r="2.5"/></svg>`;
    const tableSvg = `<svg class="w-2.5 h-2.5 inline-block shrink-0 pointer-events-none text-purple-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`;

    if (field.dataType === "TABLE") {
      return `<span class="badge-icon inline-flex items-center select-none pointer-events-none">${tableSvg}</span><span class="badge-text font-bold pointer-events-none whitespace-nowrap tracking-tight">[BẢNG: ${field.fieldKey}]</span>${actionsHtml}`;
    }

    return `<span class="badge-icon inline-flex items-center select-none pointer-events-none text-current opacity-75">${gripSvg}</span><span class="badge-text font-bold pointer-events-none whitespace-nowrap tracking-tight">[${field.fieldKey}]</span>${actionsHtml}`;
  };

  const getBadgeClassName = (field: TemplateFieldResponse, isActive: boolean) => {
    // If in WORD mode with lock enabled, render variables in protected non-intrusive mode
    const isWordLocked = editorMode === "WORD" && isWordVariablesLocked;

    // ACTIVE SELECTED BADGE: Radiant Amber Gold so it stands out prominently!
    if (isActive) {
      if (field.dataType === "IMAGE") {
        return "template-variable-badge template-variable-badge-image badge-active inline-flex flex-col items-center justify-between bg-amber-50 text-amber-950 border-2 border-amber-500 ring-2 ring-amber-300 shadow-md font-bold rounded-md text-xs font-mono my-1 mx-1 cursor-grab active:cursor-grabbing select-none transition-all w-[114px] h-[152px] align-middle shrink-0";
      }
      return "template-variable-badge badge-active inline-flex items-center gap-0.5 bg-amber-100 text-amber-950 border-2 border-amber-500 ring-1 ring-amber-300 shadow-2xs font-bold rounded px-1 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all w-max max-w-fit shrink-0";
    }

    // INACTIVE BADGES BY DATA TYPE
    if (field.dataType === "IMAGE") {
      return cn(
        "template-variable-badge template-variable-badge-image inline-flex flex-col items-center justify-between bg-rose-50/95 text-rose-950 border-2 border-dashed border-rose-400 hover:border-rose-600 shadow-sm rounded-md text-xs font-mono my-1 mx-1 cursor-grab active:cursor-grabbing select-none transition-all w-[114px] h-[152px] align-middle shrink-0",
        isWordLocked && "opacity-85 pointer-events-none"
      );
    }
    if (field.dataType === "TABLE") {
      return cn(
        "template-variable-badge inline-flex items-center gap-0.5 bg-purple-50 text-purple-900 border border-purple-300 hover:bg-purple-100 shadow-2xs font-semibold rounded px-1 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all w-max max-w-fit shrink-0",
        isWordLocked && "opacity-85 pointer-events-none"
      );
    }
    const isSmart = SMART_PRESETS.some((p) => p.key === field.fieldKey);
    if (isSmart) {
      return cn(
        "template-variable-badge inline-flex items-center gap-0.5 bg-teal-50 text-teal-900 border border-teal-300 hover:bg-teal-100 shadow-2xs font-semibold rounded px-1 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all w-max max-w-fit shrink-0",
        isWordLocked && "opacity-85 pointer-events-none"
      );
    }
    return cn(
      "template-variable-badge inline-flex items-center gap-0.5 bg-indigo-50 text-indigo-900 border border-indigo-300 hover:bg-indigo-100 hover:border-indigo-400 shadow-2xs font-semibold rounded px-1 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all w-max max-w-fit shrink-0",
      isWordLocked && "opacity-85 pointer-events-none"
    );
  };

  const highlightSavedSpan = useCallback(
    (field: TemplateFieldResponse) => {
      if (!previewRef.current) return;
      const isActive = field.id === activeFieldId;

      // 1. Check if badge already exists anywhere in preview: update styling & attributes in-place, DO NOT RELOCATE!
      const existingBadge = (previewRef.current.querySelector(
        `[data-field-id="${field.id}"]`
      ) || previewRef.current.querySelector(
        `[data-field-key="${field.fieldKey}"]`
      )) as HTMLElement | null;

      if (existingBadge) {
        existingBadge.setAttribute("data-field-id", field.id);
        existingBadge.setAttribute("data-field-key", field.fieldKey);
        existingBadge.className = getBadgeClassName(field, isActive);
        existingBadge.innerHTML = buildBadgeInnerHtml(field);
        return;
      }

      // Ensure all top-level paragraphs are indexed sequentially matching doc.getParagraphs()
      const allPs = getTopLevelParagraphs(previewRef.current);
      allPs.forEach((p, i) => {
        if (p.getAttribute("data-p") !== String(i)) {
          p.setAttribute("data-p", String(i));
        }
      });

      // 2. Find target element to host newly created badge
      let targetEl: HTMLElement | null = null;
      const isTableField = field.dataType === "TABLE";

      if (isTableField) {
        const tIdx = field.tableIndex ?? 0;
        const rowIdx = field.tableRowIndex ?? 0;
        const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
        const table = allTables[tIdx] || (previewRef.current.querySelector(`[data-t="${tIdx}"]`) as HTMLTableElement | null);
        if (table) {
          const row = table.rows[rowIdx] || (table.querySelector(`[data-row="${rowIdx}"]`) as HTMLTableRowElement | null);
          if (row) {
            row.style.backgroundColor = "rgba(14, 165, 233, 0.12)";
            row.style.outline = "2px dashed #0284c7";
            targetEl = (row.cells[0] || row) as HTMLElement;
          } else {
            targetEl = (table.rows[0]?.cells[0] || table) as HTMLElement;
          }
        }
      }

      // If variable belongs to a table cell
      if (!targetEl && typeof field.tableIndex === "number" && field.tableIndex >= 0) {
        const tIdx = field.tableIndex;
        const rowIdx = field.tableRowIndex ?? 1;
        const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
        const table = allTables[tIdx] || (previewRef.current.querySelector(`[data-t="${tIdx}"]`) as HTMLTableElement | null);
        if (table) {
          const row = table.rows[rowIdx] || (table.querySelector(`[data-row="${rowIdx}"]`) as HTMLTableRowElement | null);
          if (row) {
            const colIdx = typeof field.runIndex === "number" && field.runIndex >= 0 ? field.runIndex : 0;
            const cell = row.cells[colIdx] || row.cells[0];
            targetEl = (cell || row) as HTMLElement;
          }
        }
      }

      const hasParagraph =
        field.paragraphIndex !== null &&
        field.paragraphIndex !== undefined &&
        field.paragraphIndex >= 0;

      if (!targetEl && hasParagraph) {
        const pIdx = Math.min(field.paragraphIndex!, Math.max(0, allPs.length - 1));
        const rIdx = field.runIndex ?? 0;
        const targetPara = allPs[pIdx] as HTMLElement | null;
        if (targetPara) {
          targetEl = (targetPara.querySelector(`[data-r="${rIdx}"]`) ||
            targetPara.querySelector("[data-r]") ||
            targetPara) as HTMLElement;
        }
      }

      // Fallback: first paragraph or document body so no badge is EVER omitted
      if (!targetEl) {
        targetEl = (allPs[0] ||
          previewRef.current.firstElementChild ||
          previewRef.current) as HTMLElement;
      }

      // 3. Create badge and insert into container at exact startOffset
      const badgeEl = document.createElement("span");
      badgeEl.setAttribute("draggable", "true");
      badgeEl.setAttribute("data-field-id", field.id);
      badgeEl.setAttribute("data-field-key", field.fieldKey);
      badgeEl.contentEditable = "false";
      badgeEl.className = getBadgeClassName(field, isActive);
      badgeEl.title = `[${field.fieldKey}] (${field.label}) - Kéo thả tới bất kỳ chữ nào hoặc bấm ▲/▼ để đổi vị trí`;
      badgeEl.innerHTML = buildBadgeInnerHtml(field);

      const container = (targetEl.closest("p, .docx-para, td, th") || targetEl) as HTMLElement;
      insertBadgeAtCharOffset(container, badgeEl, field.startOffset ?? 0);
    },
    [activeFieldId]
  );

  const syncAllBadges = useCallback(() => {
    if (!previewRef.current) return;
    const currentDrafts = useTemplateEditorStore.getState().draftFields;

    // Clean up any lingering table-caption-bar or elements with text "Bấm vào đây để lọc danh sách biến"
    previewRef.current.querySelectorAll(".table-caption-bar").forEach((el) => el.remove());
    previewRef.current.querySelectorAll("*").forEach((el) => {
      if (el.textContent && el.textContent.includes("Bấm vào đây để lọc danh sách biến")) {
        if (!el.querySelector("table")) el.remove();
      }
    });

    // 1. Re-index data tables in DOM sequentially: Bảng 1, Bảng 2... (excluding borderless layout tables)
    const allTables = Array.from(previewRef.current.querySelectorAll("table"));
    let userSeq = 1;
    allTables.forEach((tbl) => {
      const isBorderless =
        tbl.classList.contains("docx-table-borderless") ||
        tbl.getAttribute("data-borderless") === "true" ||
        tbl.style.border.includes("none") ||
        (tbl.rows.length <= 1 && tbl.rows[0]?.cells.length === 2 && !tbl.classList.contains("custom-user-table"));

      if (!isBorderless) {
        const userNum = userSeq++;
        tbl.setAttribute("data-user-table", String(userNum));
        tbl.setAttribute("data-table-number", String(userNum));
        tbl.removeAttribute("data-borderless");
      } else {
        tbl.removeAttribute("data-user-table");
        tbl.removeAttribute("data-table-number");
        tbl.setAttribute("data-borderless", "true");
      }
    });

    // 2. Highlight all variable badges
    if (!currentDrafts.length) return;
    currentDrafts.forEach((field) => highlightSavedSpan(field));
  }, [highlightSavedSpan]);

  // Synchronizes DOM paragraph indexing and updates draftFields/React Query/backend for any relocated badges
  const syncDomParagraphsAndFieldPositions = useCallback(
    async (persistToServer: boolean = false) => {
      if (!previewRef.current) return;

      // 1. Re-index all top-level paragraphs sequentially
      const allPs = getTopLevelParagraphs(previewRef.current);
      allPs.forEach((p, i) => {
        p.setAttribute("data-p", String(i));
      });

      // 2. Scan every badge currently in the preview DOM
      const badges = Array.from(
        previewRef.current.querySelectorAll(".template-variable-badge")
      ) as HTMLElement[];

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      let hasChanges = false;
      const updatedFields: TemplateFieldResponse[] = [];

      for (const badge of badges) {
        const fid = badge.getAttribute("data-field-id");
        if (!fid) continue;

        const field = currentDrafts.find((f) => f.id === fid);
        if (!field) continue;

        // Check if badge is inside a table cell
        const cell = badge.closest("td, th") as HTMLTableCellElement | null;
        const table = badge.closest("table") as HTMLTableElement | null;

        if (cell && table) {
          const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
          const tIdx = allTables.indexOf(table);
          const row = cell.closest("tr") as HTMLTableRowElement | null;
          const rowIdx = row ? row.rowIndex : 1;

          if (field.tableIndex !== tIdx || field.tableRowIndex !== rowIdx) {
            hasChanges = true;
            const updated = {
              ...field,
              tableIndex: tIdx >= 0 ? tIdx : 0,
              tableRowIndex: rowIdx,
              paragraphIndex: -1,
            };
            updatedFields.push(updated);
            updateDraftField(updated);

            if (persistToServer && templateId) {
              formTemplateApi
                .updateFieldPosition(templateId, fid, {
                  tableIndex: tIdx >= 0 ? tIdx : 0,
                  tableRowIndex: rowIdx,
                  paragraphIndex: -1,
                })
                .catch(() => {});
            }
          }
          continue;
        }

        const containingP = badge.closest("p, .docx-para");
        if (!containingP) continue;

        const currentPIdx = allPs.indexOf(containingP as HTMLElement);
        const charOffset = getCharOffsetInContainer(containingP as HTMLElement, badge, 0);

        const prevSpan = badge.previousElementSibling?.closest("[data-r]") || badge.closest("[data-r]");
        const currentRIdx = prevSpan ? parseInt(prevSpan.getAttribute("data-r") || "0") : 0;

        if (currentPIdx >= 0 && (currentPIdx !== field.paragraphIndex || charOffset !== field.startOffset || currentRIdx !== field.runIndex)) {
          hasChanges = true;
          const updated = { ...field, paragraphIndex: currentPIdx, runIndex: currentRIdx, startOffset: charOffset, endOffset: charOffset };
          updatedFields.push(updated);
          updateDraftField(updated);

          if (persistToServer && templateId) {
            formTemplateApi
              .updateFieldPosition(templateId, fid, {
                paragraphIndex: currentPIdx,
                runIndex: currentRIdx,
                startOffset: charOffset,
                endOffset: charOffset,
              })
              .catch(() => {});
          }
        }
      }

      if (hasChanges && templateId) {
        queryClient.setQueryData<TemplateFieldResponse[]>(
          ["run-fields", templateId],
          (old) => {
            if (!old) return old;
            return old.map((f) => {
              const matched = updatedFields.find((u) => u.id === f.id);
              return matched ? matched : f;
            });
          }
        );
      }
    },
    [templateId, updateDraftField, queryClient]
  );

  // Seamless mode switching with guaranteed position preservation & auto-save
  const handleSwitchMode = async (newMode: "VARIABLE" | "WORD") => {
    if (newMode === editorMode) return;

    // 1. Pre-switch full persist: saves any active variable, syncs DOM positions, and saves Word HTML
    await persistFullDocumentAndVariables();

    // 2. Switch mode
    setEditorMode(newMode);

    // 3. Staggered post-switch sync
    setTimeout(() => {
      syncAllBadges();
      updateCaretLocation();
      updateDocStats();
    }, 50);

    toast.info(
      newMode === "WORD"
        ? "Đã chuyển sang chế độ Soạn thảo Word"
        : "Đã chuyển sang chế độ Gán & Cấu hình biến",
      { id: "mode-switch-toast", duration: 1500 }
    );
  };

  // Initialize and synchronize preview HTML only when content genuinely updates
  useEffect(() => {
    if (!previewRef.current || !previewHtml) return;
    if (lastHtmlRef.current !== previewHtml) {
      previewRef.current.innerHTML = previewHtml;
      lastHtmlRef.current = previewHtml;
      // Staggered initial badge sync passes
      setTimeout(syncAllBadges, 50);
      setTimeout(syncAllBadges, 200);
      setTimeout(syncAllBadges, 500);
    }
  }, [previewHtml, syncAllBadges]);

  // Re-apply highlights when saved fields change or mode toggles
  useEffect(() => {
    if (!draftFields.length) return;
    const t1 = setTimeout(syncAllBadges, 30);
    const t2 = setTimeout(syncAllBadges, 150);
    const t3 = setTimeout(syncAllBadges, 400);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
    };
  }, [draftFields, editorMode, syncAllBadges]);

  // Update badge styles when activeFieldId changes, preserving type-specific aesthetics
  useEffect(() => {
    if (!previewRef.current) return;
    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    const badges = previewRef.current.querySelectorAll(".template-variable-badge");
    badges.forEach((b) => {
      const fid = b.getAttribute("data-field-id");
      const isCurrent = fid === activeFieldId;
      const field = currentDrafts.find((f) => f.id === fid);
      if (field) {
        b.className = getBadgeClassName(field, isCurrent);
      }
    });
  }, [activeFieldId]);

  // ── Mutations ─────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: (req: Parameters<typeof formTemplateApi.saveRunField>[1]) =>
      formTemplateApi.saveRunField(templateId!, req).then((r) => r.data.result),
    onSuccess: (saved) => {
      addDraftField(saved);
      setActiveFieldId(saved.id);
      if (templateId) {
        queryClient.setQueryData<TemplateFieldResponse[]>(
          ["run-fields", templateId],
          (old) => (old ? [...old, saved] : [saved])
        );
        queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      }
      toast.success(
        `Đã tạo biến [${saved.fieldKey}] (kiểu Văn bản)! Bạn có thể chỉnh sửa ở thanh bên phải.`,
        { duration: 4000 }
      );
      highlightSavedSpan(saved);
      if (previewRef.current && templateId) {
        setTimeout(() => {
          if (previewRef.current && templateId) {
            formTemplateApi.saveWordContent(templateId, previewRef.current.innerHTML).catch(console.warn);
          }
        }, 100);
      }
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || err?.message || "Không thể lưu trường"),
  });

  const updateMutation = useMutation({
    mutationFn: (req: Parameters<typeof formTemplateApi.updateRunField>[2]) =>
      formTemplateApi.updateRunField(templateId!, activeFieldId!, req).then((r) => r.data.result),
    onSuccess: (updated) => {
      updateDraftField(updated);
      if (templateId) {
        queryClient.setQueryData<TemplateFieldResponse[]>(
          ["run-fields", templateId],
          (old) => (old ? old.map((f) => (f.id === updated.id ? updated : f)) : [updated])
        );
        queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      }
      toast.success(`Đã cập nhật cấu hình biến [${updated.fieldKey}]`);
      highlightSavedSpan(updated);
      if (previewRef.current && templateId) {
        setTimeout(() => {
          if (previewRef.current && templateId) {
            formTemplateApi.saveWordContent(templateId, previewRef.current.innerHTML).catch(console.warn);
          }
        }, 100);
      }
    },
    onError: (err: any) =>
      toast.error(err?.response?.data?.message || err?.message || "Không thể cập nhật cấu hình"),
  });

  const deleteMutation = useMutation({
    mutationFn: (fieldId: string) =>
      formTemplateApi.deleteRunField(templateId!, fieldId),
    onSuccess: (_, fieldId) => {
      removeDraftField(fieldId);
      if (activeFieldId === fieldId) {
        setActiveFieldId(null);
      }
      // Remove badge from DOM immediately
      previewRef.current?.querySelector(`[data-field-id="${fieldId}"]`)?.remove();
      if (templateId) {
        queryClient.setQueryData<TemplateFieldResponse[]>(
          ["run-fields", templateId],
          (old) => (old ? old.filter((f) => f.id !== fieldId) : [])
        );
        queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
        queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
      }
      toast.success("Đã xóa biến thành công");
      if (previewRef.current && templateId) {
        setTimeout(() => {
          if (previewRef.current && templateId) {
            formTemplateApi.saveWordContent(templateId, previewRef.current.innerHTML).catch(console.warn);
          }
        }, 100);
      }
    },
    onError: () => toast.error("Xóa biến thất bại"),
  });

  const activateMutation = useMutation({
    mutationFn: () => formTemplateApi.activate(templateId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      toast.success("Biểu mẫu đã được kích hoạt thành công!");
      navigate("/innovation-rounds?tab=templates");
    },
    onError: () => toast.error("Kích hoạt thất bại"),
  });


  // ── Drag Selection: MouseUp in editor automatically adds field without popup ──

  const handleMouseUp = useCallback(
    (e?: React.MouseEvent | MouseEvent) => {
      // Only sweep text to create variables when in VARIABLE mode.
      // In WORD mode, selecting text is used for formatting and text editing without creating variables.
      if (editorMode !== "VARIABLE") {
        return;
      }

      if (!previewRef.current) return;

      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || selection.rangeCount === 0) return;

      // Ensure selection is inside our document preview
      const anchorNode = selection.anchorNode;
      const focusNode = selection.focusNode;
      if (
        !anchorNode ||
        !focusNode ||
        !previewRef.current.contains(anchorNode) ||
        !previewRef.current.contains(focusNode)
      ) {
        return;
      }

      const selectedText = selection.toString().trim();
      if (!selectedText || selectedText.length < 1) return;

      // Don't trigger if user clicked an interactive badge button without text selection
      const target = e?.target as HTMLElement | undefined;
      if (target?.closest("button, input, select, .btn-nudge-up, .btn-nudge-down, .btn-delete-field, #active-field-config-panel")) {
        return;
      }

      // Mark that a field is being created from drag-select so onClick won't cancel it
      isCreatingFieldFromSelectionRef.current = true;
      setTimeout(() => {
        isCreatingFieldFromSelectionRef.current = false;
      }, 400);

      const range = selection.getRangeAt(0);

      // Auto slugify to clean key: e.g. "Họ và tên tác giả:" -> "ho_va_ten_tac_gia"
      const baseSlug =
        selectedText
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "")
          .replace(/đ/g, "d")
          .replace(/[^a-z0-9]/g, "_")
          .replace(/_+/g, "_")
          .replace(/^_+|_+$/g, "")
          .slice(0, 30) || "bien_so";

      // Ensure key uniqueness
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      let uniqueKey = baseSlug;
      let suffix = 2;
      while (currentDrafts.some((f) => f.fieldKey === uniqueKey)) {
        uniqueKey = `${baseSlug}_${suffix++}`;
      }

      const startNode = range.startContainer;
      const endNode = range.endContainer;
      const startEl = (startNode instanceof Element ? startNode : startNode?.parentElement) as HTMLElement | null;
      const endEl = (endNode instanceof Element ? endNode : endNode?.parentElement) as HTMLElement | null;

      // Check if inside table cell or paragraph
      const anchorCell = (startEl?.closest("[data-cell], td, th") || endEl?.closest("[data-cell], td, th")) as HTMLElement | null;
      const anchorPara = (startEl?.closest("p, .docx-para") || endEl?.closest("p, .docx-para")) as HTMLElement | null;

      let tIdx: number | undefined = undefined;
      let rowIdx: number | undefined = undefined;
      let isHeaderSweep = false;

      // Ensure all top-level paragraphs are indexed sequentially matching doc.getParagraphs()
      const allPs = getTopLevelParagraphs(previewRef.current);
      allPs.forEach((p, i) => {
        p.setAttribute("data-p", String(i));
      });

      let pIdx = 0;
      let rIdx = 0;

      if (anchorCell) {
        const containingTable = anchorCell.closest("table") as HTMLTableElement | null;
        if (containingTable && previewRef.current) {
          const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
          const domTIdx = allDocTables.indexOf(containingTable);
          tIdx = domTIdx >= 0 ? domTIdx : parseInt(containingTable.getAttribute("data-t") || anchorCell.getAttribute("data-t") || "0", 10);

          const isBorderless =
            containingTable.classList.contains("docx-table-borderless") ||
            containingTable.getAttribute("data-borderless") === "true" ||
            containingTable.style.border.includes("none") ||
            (containingTable.rows.length <= 1 && containingTable.rows[0]?.cells.length === 2 && !containingTable.classList.contains("custom-user-table"));

          const containingRow = anchorCell.closest("tr") as HTMLTableRowElement | null;
          const rIndex = containingRow ? containingRow.rowIndex : parseInt(anchorCell.getAttribute("data-row") || "0", 10);
          const cIndex = (anchorCell as HTMLTableCellElement).cellIndex ?? 0;

          // If this is a data table (NOT borderless layout) AND user swept the header (rowIndex 0 or TH)
          if (!isBorderless && (rIndex === 0 || anchorCell.tagName.toLowerCase() === "th" || containingRow?.parentElement?.tagName.toLowerCase() === "thead")) {
            isHeaderSweep = true;
            rowIdx = 1;
            rIdx = cIndex;

            // Ensure the table has row 1 for data variables
            if (containingTable.rows.length <= 1) {
              const dataRow = containingTable.insertRow(1);
              dataRow.setAttribute("data-row", "1");
              const totalCols = containingRow ? containingRow.cells.length : 1;
              for (let ci = 0; ci < totalCols; ci++) {
                const c = dataRow.insertCell(ci);
                c.className = "border border-black bg-white text-center align-middle";
                c.style.cssText = "padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000;";
                c.contentEditable = "true";
                c.setAttribute("data-t", String(tIdx));
                c.setAttribute("data-row", "1");
                c.setAttribute("data-cell", String(ci));
                c.innerHTML = "&nbsp;";
              }
            }
          } else {
            rowIdx = rIndex;
            rIdx = cIndex;
          }
        }

        // Variable created inside a table cell
        const cellParas = Array.from(anchorCell.querySelectorAll("p, .docx-para, div"));
        if (anchorPara && cellParas.length > 0) {
          const found = cellParas.indexOf(anchorPara);
          pIdx = found >= 0 ? found : 0;
        } else {
          pIdx = 0;
        }
      } else if (anchorPara) {
        // Variable created in top-level body paragraph
        const foundP = allPs.indexOf(anchorPara);
        if (foundP >= 0) {
          pIdx = foundP;
        } else {
          const dataP = anchorPara.getAttribute("data-p");
          if (dataP !== null && dataP !== undefined) {
            pIdx = parseInt(dataP, 10);
          }
        }
      }

      const anchorSpan = (startEl?.closest("[data-r]") || endEl?.closest("[data-r]")) as HTMLElement | null;
      if (anchorSpan && !isHeaderSweep) {
        const dataR = anchorSpan.getAttribute("data-r");
        if (dataR !== null && dataR !== undefined) {
          rIdx = parseInt(dataR, 10);
        }
      }

      const containerEl = (anchorCell || anchorPara || allPs[0] || previewRef.current) as HTMLElement;
      let startOffset = 0;
      let endOffset = 0;

      if (containerEl && !isHeaderSweep) {
        startOffset = getCharOffsetInContainer(containerEl, range.startContainer, range.startOffset);
        endOffset = getCharOffsetInContainer(containerEl, range.endContainer, range.endOffset);
        if (endOffset < startOffset) {
          const temp = startOffset;
          startOffset = endOffset;
          endOffset = temp;
        }
      }

      // Automatically save field immediately with default TEXT type and focus right sidebar
      if (!isSidebarLocked) {
        setIsSidebarCollapsed(false);
      }
      saveMutation.mutate({
        fieldKey: uniqueKey,
        label: selectedText.trim(),
        dataType: "TEXT",
        paragraphIndex: pIdx,
        runIndex: rIdx,
        tableIndex: tIdx,
        tableRowIndex: rowIdx,
        startOffset,
        endOffset,
      });

      selection.removeAllRanges();
    },
    [saveMutation, editorMode]
  );

  // Global mouseup listener so dragging and releasing outside the inner div still triggers variable creation cleanly
  useEffect(() => {
    const onWindowMouseUp = (e: MouseEvent) => {
      const sel = window.getSelection();
      if (sel && !sel.isCollapsed && previewRef.current && previewRef.current.contains(sel.anchorNode)) {
        handleMouseUp(e);
      }
    };
    window.addEventListener("mouseup", onWindowMouseUp);
    return () => window.removeEventListener("mouseup", onWindowMouseUp);
  }, [handleMouseUp]);

  // ── Drag and Drop handlers for repositioning badges across lines & characters ─
  useEffect(() => {
    const container = previewRef.current;
    if (!container) return;

    let draggedFieldId: string | null = null;
    let draggedFieldKey: string | null = null;
    let dragIndicatorEl: HTMLElement | null = null;

    const cleanupIndicator = () => {
      if (dragIndicatorEl && dragIndicatorEl.parentNode) {
        dragIndicatorEl.remove();
      }
    };

    const handleDragStart = (e: DragEvent) => {
      const badge = (e.target as HTMLElement)?.closest(".template-variable-badge") as HTMLElement | null;
      if (badge) {
        draggedFieldId = badge.getAttribute("data-field-id");
        draggedFieldKey = badge.getAttribute("data-field-key");
        e.dataTransfer?.setData("text/plain", draggedFieldKey || "");
        e.dataTransfer?.setData("field-id", draggedFieldId || "");
        badge.classList.add("opacity-40", "scale-95");
      }
    };

    const handleDragEnd = (e: DragEvent) => {
      const badge = (e.target as HTMLElement)?.closest(".template-variable-badge") as HTMLElement | null;
      if (badge) {
        badge.classList.remove("opacity-40", "scale-95");
      }
      cleanupIndicator();
      draggedFieldId = null;
      draggedFieldKey = null;
      draggedSidebarFieldRef.current = null;
    };

    const handleDragOver = (e: DragEvent) => {
      const activeId = draggedFieldId || draggedSidebarFieldRef.current;
      if (!activeId) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }

      const range = getCaretRangeFromPoint(e.clientX, e.clientY);
      if (!range || !container.contains(range.startContainer)) return;

      const targetContainer = (
        (range.startContainer instanceof HTMLElement
          ? range.startContainer
          : range.startContainer.parentElement
        )?.closest("p, .docx-para, td, th") || range.startContainer.parentElement
      ) as HTMLElement | null;

      if (!targetContainer || !container.contains(targetContainer)) return;

      if (!dragIndicatorEl) {
        dragIndicatorEl = document.createElement("span");
        dragIndicatorEl.id = "inline-drag-indicator";
        dragIndicatorEl.className = "word-drag-indicator";
      }

      try {
        range.insertNode(dragIndicatorEl);
      } catch {
        // ignore
      }

      // Update selection and live caret tracker dynamically
      const sel = window.getSelection();
      sel?.removeAllRanges();
      sel?.addRange(range);

      const allPs = getTopLevelParagraphs(container);
      let pIdx = allPs.indexOf(targetContainer as HTMLElement);
      if (pIdx < 0) {
        const p = targetContainer.closest("p, .docx-para");
        if (p) pIdx = allPs.indexOf(p as HTMLElement);
      }
      if (pIdx >= 0) {
        const charOffset = getCharOffsetInContainer(targetContainer, dragIndicatorEl, 0);
        setActiveCaretPos({
          pIdx,
          rIdx: 0,
          charOffset,
          lineLabel: `Dòng ${pIdx + 1} • Ký tự ${charOffset} (Thả để chèn)`,
        });
      }
    };

    const handleDragLeave = (e: DragEvent) => {
      if (e.relatedTarget && !container.contains(e.relatedTarget as Node)) {
        cleanupIndicator();
      }
    };

    const handleDrop = async (e: DragEvent) => {
      const activeId = draggedFieldId || draggedSidebarFieldRef.current || e.dataTransfer?.getData("field-id");
      if (!activeId || !container) {
        cleanupIndicator();
        return;
      }
      e.preventDefault();

      let targetContainer: HTMLElement | null = null;
      let charOffset = 0;

      if (dragIndicatorEl && dragIndicatorEl.parentNode) {
        targetContainer = (dragIndicatorEl.closest("p, .docx-para, td, th") || dragIndicatorEl.parentElement) as HTMLElement;
        charOffset = getCharOffsetInContainer(targetContainer, dragIndicatorEl, 0);
        cleanupIndicator();
      } else {
        const range = getCaretRangeFromPoint(e.clientX, e.clientY);
        if (range) {
          targetContainer = (
            (range.startContainer instanceof HTMLElement
              ? range.startContainer
              : range.startContainer.parentElement
            )?.closest("p, .docx-para, td, th") || targetContainer
          ) as HTMLElement | null;
          if (targetContainer) {
            charOffset = getCharOffsetInContainer(targetContainer, range.startContainer, range.startOffset);
          }
        }
      }

      if (!targetContainer) {
        cleanupIndicator();
        return;
      }

      const allPs = getTopLevelParagraphs(container);
      allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

      let pIdx = allPs.indexOf(targetContainer as HTMLElement);
      if (pIdx < 0) {
        const p = targetContainer.closest("p, .docx-para");
        if (p) pIdx = allPs.indexOf(p as HTMLElement);
      }
      if (pIdx < 0) pIdx = 0;

      const cell = targetContainer.closest("[data-cell], td, th") as HTMLElement | null;
      const tIdx = cell ? parseInt(cell.getAttribute("data-t") || "0") : undefined;
      const rowIdx = cell ? parseInt(cell.getAttribute("data-row") || "0") : undefined;

      // Find or create badge in DOM
      let badge = container.querySelector(`[data-field-id="${activeId}"]`) as HTMLElement | null;
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const targetField = currentDrafts.find((f) => f.id === activeId);

      if (!badge && targetField) {
        highlightSavedSpan(targetField);
        badge = container.querySelector(`[data-field-id="${activeId}"]`) as HTMLElement | null;
      }

      if (badge) {
        insertBadgeAtCharOffset(targetContainer, badge, charOffset);
        badge.scrollIntoView({ behavior: "smooth", block: "nearest" });
        badge.classList.add("ring-4", "ring-amber-400", "scale-105");
        setTimeout(() => {
          badge?.classList.remove("ring-4", "ring-amber-400", "scale-105");
        }, 400);
      }

      if (targetField) {
        const prevSpan = badge?.previousElementSibling?.closest("[data-r]") || badge?.closest("[data-r]");
        const rIdx = prevSpan ? parseInt(prevSpan.getAttribute("data-r") || "0") : 0;

        const updated = {
          ...targetField,
          paragraphIndex: pIdx,
          runIndex: rIdx,
          tableIndex: tIdx,
          tableRowIndex: rowIdx,
          startOffset: charOffset,
          endOffset: charOffset,
        };
        updateDraftField(updated);
        setActiveFieldId(activeId);
        if (templateId) {
          queryClient.setQueryData<TemplateFieldResponse[]>(
            ["run-fields", templateId],
            (old) => (old ? old.map((f) => (f.id === activeId ? updated : f)) : [updated])
          );
        }

        try {
          await formTemplateApi.updateFieldPosition(templateId!, activeId, {
            paragraphIndex: pIdx,
            runIndex: rIdx,
            startOffset: charOffset,
            endOffset: charOffset,
          });
          const posText =
            charOffset <= 0
              ? "đầu dòng"
              : `vị trí ký tự thứ ${charOffset}`;
          toast.success(
            `Đã chèn biến [${targetField.fieldKey}] vào ${posText} của Dòng ${pIdx + 1}!`
          );
        } catch {
          toast.error("Không thể lưu vị trí biến");
        }
      }

      draggedFieldId = null;
      draggedFieldKey = null;
      draggedSidebarFieldRef.current = null;
    };

    container.addEventListener("dragstart", handleDragStart);
    container.addEventListener("dragend", handleDragEnd);
    container.addEventListener("dragover", handleDragOver);
    container.addEventListener("dragleave", handleDragLeave);
    container.addEventListener("drop", handleDrop);

    return () => {
      container.removeEventListener("dragstart", handleDragStart);
      container.removeEventListener("dragend", handleDragEnd);
      container.removeEventListener("dragover", handleDragOver);
      container.removeEventListener("dragleave", handleDragLeave);
      container.removeEventListener("drop", handleDrop);
      cleanupIndicator();
    };
  }, [templateId, queryClient, updateDraftField, highlightSavedSpan]);

  // ── Handle preview click: Select badge in document editor ───────────────────
  const handlePreviewClick = (e: React.MouseEvent) => {
    const target = e.target as HTMLElement;

    // Check line nudge buttons
    const nudgeUp = target.closest(".btn-nudge-up");
    if (nudgeUp) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeUp.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveFieldLine(fid, "UP");
      return;
    }

    const nudgeDown = target.closest(".btn-nudge-down");
    if (nudgeDown) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeDown.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveFieldLine(fid, "DOWN");
      return;
    }

    // Check quick delete button on badge
    const delBtn = target.closest(".btn-delete-field");
    if (delBtn) {
      e.stopPropagation();
      e.preventDefault();
      const badge = delBtn.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      badge?.remove();
      if (fid) {
        deleteMutation.mutate(fid);
      }
      return;
    }

    const badge = target.closest(".template-variable-badge") as HTMLElement | null;
    if (badge) {
      const fId = badge.getAttribute("data-field-id");
      const fKey = badge.getAttribute("data-field-key");
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const matchedField = currentDrafts.find((f) => (fId && f.id === fId) || (fKey && f.fieldKey === fKey));
      const targetId = matchedField ? matchedField.id : fId;

      if (targetId) {
        // Toggle selection: if already active, clicking it again deselects!
        if (activeFieldId === targetId) {
          setActiveFieldId(null);
        } else {
          setActiveFieldId(targetId);
          setIsSidebarCollapsed(false);
          if (matchedField) {
            const userNum = getUserTableNumber(matchedField);
            if (userNum != null) {
              setSelectedTableFilter(userNum);
            }
          }
          const configPanel = document.getElementById("active-field-config-panel");
          configPanel?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
        return;
      }
    } else {
      // Check if user clicked anywhere inside a table or table header/caption
      const tableEl = target.closest("table") as HTMLTableElement | null;
      const tableContainerEl = target.closest(".docx-table-container") as HTMLElement | null;
      if ((tableEl || tableContainerEl) && previewRef.current) {
        const allDocTables = Array.from(previewRef.current.querySelectorAll("table.docx-table, table"));
        const t = tableEl || (tableContainerEl?.querySelector("table") as HTMLTableElement | null);
        if (t) {
          const domIdx = allDocTables.indexOf(t);
          const matchedUserTable = userTableList.find((ut) => ut.tableIndex === domIdx);
          if (matchedUserTable) {
            setSelectedTableFilter(matchedUserTable.userNumber);
          } else if (tableContainerEl) {
            const userAttr = tableContainerEl.getAttribute("data-user-table");
            if (userAttr) setSelectedTableFilter(parseInt(userAttr, 10));
          }
        }
      }

      // If user just swept text to create a variable, ignore the click to avoid deselecting the new variable
      if (isCreatingFieldFromSelectionRef.current) {
        return;
      }
      // User clicked outside any variable badge:
      // If clicking in document text/whitespace (not inside an interactive button/input/sidebar), deselect!
      if (!target.closest("button, input, select, textarea, #active-field-config-panel, .btn-nudge-up, .btn-nudge-down, .btn-delete-field")) {
        setActiveFieldId(null);
      }
    }

    // Shift + click on table cell
    if (e.shiftKey) {
      const cell = target.closest("[data-cell], td, th") as HTMLElement | null;
      if (cell) {
        e.preventDefault();
        const tIdx = parseInt(cell.getAttribute("data-t") || "0");
        const rowIdx = parseInt(cell.getAttribute("data-row") || "0");
        const tableKey = `bang_${tIdx + 1}`;
        let finalKey = tableKey;
        let counter = 2;
        while (draftFields.some((f) => f.fieldKey === finalKey)) {
          finalKey = `${tableKey}_${counter++}`;
        }
        saveMutation.mutate({
          fieldKey: finalKey,
          label: cell.closest("tr")?.innerText?.trim().slice(0, 30) || "Bảng dữ liệu",
          dataType: "TABLE",
          tableIndex: tIdx,
          tableRowIndex: rowIdx,
          tableColumns: JSON.stringify([
            { key: "cot_1", label: "Cột 1" },
            { key: "cot_2", label: "Cột 2" },
          ]),
        });
      }
    }
  };

  // ── Sidebar field selection & pulse animation ───────────────────────────────
  const handleSelectFieldFromSidebar = (field: TemplateFieldResponse) => {
    setActiveFieldId(field.id);
    if (previewRef.current) {
      highlightSavedSpan(field);
      const badge = previewRef.current.querySelector(
        `[data-field-id="${field.id}"]`
      ) as HTMLElement | null;
      if (badge) {
        badge.scrollIntoView({ behavior: "smooth", block: "center" });
        badge.classList.add("ring-4", "ring-sky-400", "animate-pulse");
        setTimeout(() => {
          badge.classList.remove("ring-4", "ring-sky-400", "animate-pulse");
        }, 1500);
      }
    }
  };

  // ── Active field category change ────────────────────────────────────────────
  const handleCategoryChange = (cat: "NORMAL" | "SMART" | "TABLE") => {
    setEditCategory(cat);
    let newDataType = editDataType;
    let newKey = editFieldKey;
    let newLabel = editLabel;

    if (cat === "SMART") {
      const preset = SMART_PRESETS.find((p) => p.key === editSmartPreset) || SMART_PRESETS[0];
      newKey = preset.key;
      newLabel = preset.label;
      newDataType = preset.dataType;
      setEditFieldKey(newKey);
      setEditLabel(newLabel);
      setEditDataType(newDataType);
    } else if (cat === "TABLE") {
      newDataType = "TABLE";
      setEditDataType("TABLE");
      if (!editFieldKey.startsWith("bang_")) {
        newKey = `bang_${editFieldKey}`;
        setEditFieldKey(newKey);
      }
    } else {
      if (editDataType === "TABLE") {
        newDataType = "TEXT";
        setEditDataType("TEXT");
      }
    }

    if (activeFieldId) {
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const target = currentDrafts.find((f) => f.id === activeFieldId);
      if (target) {
        const updated = {
          ...target,
          dataType: newDataType,
          fieldKey: newKey,
          label: newLabel,
        };
        updateDraftField(updated);
        highlightSavedSpan(updated);
      }
    }
  };

  // ── Active field data type change ──────────────────────────────────────────
  const handleDataTypeChange = (newType: DataType) => {
    setEditDataType(newType);
    if (activeFieldId) {
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const target = currentDrafts.find((f) => f.id === activeFieldId);
      if (target) {
        const updated = { ...target, dataType: newType };
        updateDraftField(updated);
        highlightSavedSpan(updated);
      }
    }
  };

  // ── Active field smart preset change ────────────────────────────────────────
  const handleSmartPresetChange = (presetKey: string) => {
    setEditSmartPreset(presetKey);
    const preset = SMART_PRESETS.find((p) => p.key === presetKey);
    if (preset) {
      setEditFieldKey(preset.key);
      setEditLabel(preset.label);
      setEditDataType(preset.dataType);

      if (activeFieldId) {
        const currentDrafts = useTemplateEditorStore.getState().draftFields;
        const target = currentDrafts.find((f) => f.id === activeFieldId);
        if (target) {
          const updated = {
            ...target,
            dataType: preset.dataType,
            fieldKey: preset.key,
            label: preset.label,
          };
          updateDraftField(updated);
          highlightSavedSpan(updated);
        }
      }
    }
  };

  // ── Active field save configuration ─────────────────────────────────────────
  const handleSaveActiveConfig = async () => {
    if (!activeFieldId) return;
    const cleanKey = editFieldKey.trim().replace(/\s+/g, "_");
    const cleanLabel = editLabel.trim();

    if (!cleanKey) {
      toast.error("Vui lòng nhập tên biến");
      return;
    }
    if (!cleanLabel) {
      toast.error("Vui lòng nhập nhãn hiển thị");
      return;
    }

    // 1. Sync DOM paragraphs and variable positions
    await syncDomParagraphsAndFieldPositions(true);

    // 2. Persist Word content & edits immediately so any typed or deleted text is saved!
    if (previewRef.current && templateId) {
      const cleanHtml = previewRef.current.innerHTML;
      try {
        await formTemplateApi.saveWordContent(templateId, cleanHtml);
      } catch (err) {
        console.warn("Failed to auto-save Word content during variable config:", err);
      }
    }

    const activeField = draftFields.find((f) => f.id === activeFieldId);

    const payload: Parameters<typeof formTemplateApi.updateRunField>[2] = {
      fieldKey: cleanKey,
      label: cleanLabel,
      dataType: editDataType,
      tableColumns:
        editCategory === "TABLE" || editDataType === "TABLE"
          ? JSON.stringify(editTableColumns)
          : undefined,
      paragraphIndex:
        activeField?.tableIndex != null
          ? undefined
          : typeof activeField?.paragraphIndex === "number" && activeField.paragraphIndex >= 0
          ? activeField.paragraphIndex
          : undefined,
      runIndex:
        typeof activeField?.runIndex === "number" && activeField.runIndex >= 0
          ? activeField.runIndex
          : undefined,
      startOffset: activeField?.startOffset,
      endOffset: activeField?.endOffset,
      tableIndex: activeField?.tableIndex,
      tableRowIndex: activeField?.tableRowIndex,
    };

    updateMutation.mutate(payload, {
      onSuccess: () => {
        // Deselect active variable after saving configuration
        setActiveFieldId(null);
        toast.success(`Đã lưu cấu hình biến [${cleanKey}] và cập nhật nội dung văn bản thành công!`);
      },
    });
  };

  // ── Table columns manipulation ──────────────────────────────────────────────
  const handleAddColumn = () => {
    const idx = editTableColumns.length + 1;
    setEditTableColumns([...editTableColumns, { key: `cot_${idx}`, label: `Cột ${idx}` }]);
  };

  const handleRemoveColumn = (idx: number) => {
    if (editTableColumns.length <= 1) {
      toast.error("Bảng phải có ít nhất 1 cột");
      return;
    }
    setEditTableColumns(editTableColumns.filter((_, i) => i !== idx));
  };

  const handleUpdateColumn = (idx: number, field: "key" | "label", value: string) => {
    const updated = [...editTableColumns];
    updated[idx] = { ...updated[idx], [field]: value };
    setEditTableColumns(updated);
  };

  // ── Active field object & Filtering ─────────────────────────────────────────
  const activeField = draftFields.find((f) => f.id === activeFieldId);
  const isActive = templateData?.status === "ACTIVE";
  const isRoundTemplate = Boolean(searchParams.get("roundId") || templateData?.innovationRoundId);

  // ── Unified User Table List (Only data tables, sequentially numbered: Bảng 1, Bảng 2...) ─────────────
  const userTableList = useMemo<{ userNumber: number; tableIndex: number; fields: TemplateFieldResponse[] }[]>(() => {
    if (!previewRef.current) return [];

    const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
    const dataTableEntries: { userNumber: number; tableIndex: number; fields: TemplateFieldResponse[] }[] = [];
    let userSeq = 1;

    allDocTables.forEach((tbl, physIdx) => {
      const isBorderless =
        tbl.classList.contains("docx-table-borderless") ||
        tbl.getAttribute("data-borderless") === "true" ||
        tbl.style.border.includes("none") ||
        (tbl.rows.length <= 1 && tbl.rows[0]?.cells.length === 2 && !tbl.classList.contains("custom-user-table"));

      if (!isBorderless) {
        const userNum = userSeq++;
        const fieldsForThisTable = draftFields.filter((f) => f.tableIndex === physIdx);
        dataTableEntries.push({
          userNumber: userNum,
          tableIndex: physIdx,
          fields: fieldsForThisTable,
        });
      }
    });

    // Also include any table that has fields with tableIndex >= 0 (unless explicitly borderless)
    draftFields.forEach((f) => {
      if (typeof f.tableIndex === "number" && f.tableIndex >= 0) {
        const already = dataTableEntries.some((ut) => ut.tableIndex === f.tableIndex);
        if (!already && f.tableIndex < allDocTables.length) {
          const tbl = allDocTables[f.tableIndex];
          const isBorderless =
            tbl?.classList.contains("docx-table-borderless") ||
            tbl?.getAttribute("data-borderless") === "true" ||
            tbl?.style.border.includes("none");
          if (!isBorderless) {
            dataTableEntries.push({
              userNumber: userSeq++,
              tableIndex: f.tableIndex,
              fields: draftFields.filter((df) => df.tableIndex === f.tableIndex),
            });
          }
        }
      }
    });

    dataTableEntries.sort((a, b) => a.tableIndex - b.tableIndex);
    return dataTableEntries.map((item, idx) => ({
      ...item,
      userNumber: idx + 1,
    }));
  }, [draftFields, previewHtml]);

  const getUserTableNumber = useCallback((field: TemplateFieldResponse): number | null => {
    if (typeof field.tableIndex === "number" && field.tableIndex >= 0) {
      const found = userTableList.find((ut) => ut.tableIndex === field.tableIndex);
      if (found) return found.userNumber;
    }
    // If userTableList has only 1 table, any table field belongs to Bảng 1
    if (userTableList.length === 1 && typeof field.tableIndex === "number" && field.tableIndex >= 0) {
      return 1;
    }
    // Fallback: match cot_1_ or cot_6_
    const m = field.fieldKey.match(/(?:cot|bang)_(\d+)/i);
    if (m) {
      if (userTableList.length === 1) return 1;
      return parseInt(m[1], 10);
    }
    return null;
  }, [userTableList]);

  const displayedFields = useMemo(() => {
    return draftFields.filter((f) => {
      if (selectedTableFilter !== "ALL") {
        const userNum = getUserTableNumber(f);
        if (userNum !== selectedTableFilter) {
          return false;
        }
      }
      if (variableSearchTerm.trim()) {
        const q = variableSearchTerm.toLowerCase();
        return (
          f.fieldKey.toLowerCase().includes(q) ||
          (f.label && f.label.toLowerCase().includes(q))
        );
      }
      return true;
    });
  }, [draftFields, selectedTableFilter, getUserTableNumber, variableSearchTerm]);

  return (
    <div className="h-screen max-h-screen bg-slate-100 flex flex-col overflow-hidden">
      {/* Top Header: Row 1 - Breadcrumb, System Menu Toggle & Template Name */}
      <div className="bg-white border-b border-gray-200 shadow-2xs shrink-0 z-20">
        <div className="max-w-[1800px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => navigate("/innovation-rounds?tab=templates")}
              className="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 transition-colors py-1 px-2.5 rounded-lg hover:bg-gray-100 font-medium text-xs sm:text-sm shrink-0 cursor-pointer"
              title="Quay lại danh sách biểu mẫu"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Quay lại</span>
            </button>

            <div className="h-4 w-px bg-gray-200 shrink-0" />

            {/* Toggle Left System Menu */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => outletContext.setIsDesktopCollapsed?.((prev) => !prev)}
              className="flex items-center gap-1.5 text-gray-700 hover:text-gray-900 hover:bg-gray-100 py-1 px-2.5 rounded-lg text-xs font-semibold shrink-0 cursor-pointer"
              title={outletContext.isDesktopCollapsed ? "Mở menu hệ thống bên trái" : "Thu gọn menu hệ thống bên trái"}
            >
              <PanelLeft className="h-4 w-4 text-[#21409A]" />
              <span className="hidden md:inline">{outletContext.isDesktopCollapsed ? "Mở menu trái" : "Thu gọn menu trái"}</span>
            </Button>

            <div className="h-4 w-px bg-gray-200 shrink-0" />

            {/* Template Name */}
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4.5 w-4.5 text-[#21409A] shrink-0" />
              <h1 className="font-bold text-gray-900 text-xs sm:text-sm md:text-base truncate max-w-md lg:max-w-xl">
                {templateData?.name || "Đang tải biểu mẫu..."}
              </h1>
              {isActive && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 shrink-0">
                  <CheckCircle className="h-3 w-3" /> Đã kích hoạt
                </span>
              )}
              {isRoundTemplate && templateData?.innovationRoundName && (
                <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 shrink-0 truncate max-w-[200px]">
                  Đợt: {templateData.innovationRoundName}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Sub-Header: Row 2 - Mode Switches (Left) & Context-Dependent Action Button (Right) */}
        <div className="border-t border-gray-100 bg-slate-50/90 px-4 sm:px-6 py-2">
          <div className="max-w-[1800px] mx-auto flex items-center justify-between gap-3 flex-wrap">
            {/* Left: Mode Switcher */}
            <div className="flex items-center bg-slate-200/80 p-0.5 rounded-xl border border-slate-300 shadow-2xs">
              <button
                type="button"
                onClick={() => handleSwitchMode("VARIABLE")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                  editorMode === "VARIABLE"
                    ? "bg-indigo-700 text-white shadow-sm ring-1 ring-black/10"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                )}
                title="Chế độ Gán & Cấu hình biến"
              >
                <Tag className={cn("h-3.5 w-3.5", editorMode === "VARIABLE" ? "text-white" : "text-indigo-600")} />
                <span>Gán & Cấu hình biến</span>
                <span className={cn(
                  "font-mono text-[10px] px-1.5 py-0.2 rounded-full font-bold",
                  editorMode === "VARIABLE" ? "bg-indigo-800 text-indigo-100" : "bg-indigo-100 text-indigo-700"
                )}>
                  {draftFields.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode("WORD")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap",
                  editorMode === "WORD"
                    ? "bg-[#21409A] text-white shadow-sm ring-1 ring-black/10"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                )}
                title="Chế độ Soạn thảo nội dung Word"
              >
                <PenTool className={cn("h-3.5 w-3.5", editorMode === "WORD" ? "text-white" : "text-blue-600")} />
                <span>Soạn thảo Word</span>
              </button>
            </div>

            {/* Right: Actions (Save / Test / Download / Delete / Library / Round) */}
            <div className="flex items-center gap-1.5 flex-wrap justify-end">
              {/* Save Word Content & Variables */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleExplicitSaveWordContent}
                disabled={isSavingContent}
                className="h-8 px-2.5 text-xs text-blue-700 border-blue-300 hover:bg-blue-50 font-semibold gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                title="Lưu lại toàn bộ nội dung chỉnh sửa và cấu hình biến vào file Word"
              >
                {isSavingContent ? <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" /> : <Save className="h-3.5 w-3.5 text-blue-600" />}
                Lưu thay đổi
              </Button>

              {/* Test Form & Generate Document */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleOpenTestForm}
                disabled={draftFields.length === 0}
                className="h-8 px-2.5 text-xs text-indigo-700 border-indigo-300 hover:bg-indigo-50 font-semibold gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                title="Thử nghiệm điền dữ liệu form và xuất tài liệu kiểm tra"
              >
                <PlayCircle className="h-3.5 w-3.5 text-indigo-600" />
                Thử nghiệm Form
              </Button>

              {/* Download Word Document Template */}
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadCurrentDocx}
                className="h-8 px-2.5 text-xs text-emerald-700 border-emerald-300 hover:bg-emerald-50 font-semibold gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                title="Tải file Word mẫu (.docx) đã cập nhật mọi chỉnh sửa về máy"
              >
                <FileDown className="h-3.5 w-3.5 text-emerald-600" />
                Tải file Word
              </Button>

              <Button
                size="sm"
                variant="outline"
                onClick={() => setShowDeleteTemplateModal(true)}
                className="h-8 px-2 text-xs text-rose-700 border-rose-300 hover:bg-rose-50 hover:border-rose-400 font-semibold gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
                title="Xóa cấu hình và file của biểu mẫu này"
              >
                <Trash2 className="h-3.5 w-3.5 text-rose-600" />
                Xóa
              </Button>

              {isRoundTemplate ? (
                /* Round Mode: Dedicated button to save / activate for round */
                <Button
                  size="sm"
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm cursor-pointer"
                  onClick={async () => {
                    await persistFullDocumentAndVariables();
                    activateMutation.mutate();
                  }}
                  disabled={activateMutation.isPending || draftFields.length === 0}
                  title="Lưu cấu hình và kích hoạt mẫu cho đợt sáng kiến này"
                >
                  {activateMutation.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                  ) : (
                    <Zap className="h-3.5 w-3.5 shrink-0" />
                  )}
                  Lưu mẫu cho đợt sáng kiến
                </Button>
              ) : (
                /* Library Mode: Save to shared template library */
                <Button
                  size="sm"
                  onClick={async () => {
                    await persistFullDocumentAndVariables();
                    if (!templateData?.isLibraryTemplate) {
                      await formTemplateApi.toggleLibrary(templateId!, true);
                    }
                    queryClient.invalidateQueries({ queryKey: ["template", templateId] });
                    queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
                    toast.success("Đã lưu nội dung và cấu hình biểu mẫu vào Thư viện thành công!");
                    navigate("/innovation-rounds?tab=templates");
                  }}
                  className="bg-[#21409A] hover:bg-[#21409A]/90 text-white gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm transition-all cursor-pointer"
                  title="Lưu cấu hình mẫu này vào Thư viện và quay lại danh sách biểu mẫu"
                >
                  <Save className="h-3.5 w-3.5 shrink-0" />
                  Lưu mẫu vào thư viện
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Workspace Layout: strictly fit into remaining viewport height */}
      <div className={cn(
        "flex-1 min-h-0 w-full max-w-[1920px] mx-auto px-3 sm:px-5 py-2 flex gap-4 overflow-hidden transition-all duration-300",
        isFullscreen ? "p-0 max-w-none" : ""
      )}>
        {/* Document Editor Preview with Rich Word Toolbar */}
        <div className="flex-1 min-w-0 h-full flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Header & Comprehensive Word Ribbon */}
          <div className="bg-gray-50 border-b border-gray-200">
            {/* Top Toolbar Bar: Document info & View controls */}
            <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/80 bg-white">
              <div className="flex items-center gap-2">
                <FileText className="h-4.5 w-4.5 text-[#21409A] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-gray-800 whitespace-nowrap">
                  Soạn thảo Văn bản & Cấu hình Biến
                </span>
                <span className="text-[11px] text-gray-500 hidden md:inline font-mono truncate max-w-[220px]">
                  ({templateData?.originalFileName || "template.docx"})
                </span>
              </div>

              {/* View & Zoom controls */}
              <div className="flex items-center gap-2 shrink-0">
                <div className="flex items-center bg-gray-100 rounded-lg p-0.5 border border-gray-200">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
                    className="h-6 w-6 flex items-center justify-center rounded text-gray-600 hover:bg-white transition-colors"
                    title="Thu nhỏ"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-[11px] font-mono font-medium px-1.5 text-gray-700 min-w-[42px] text-center">
                    {zoomLevel}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
                    className="h-6 w-6 flex items-center justify-center rounded text-gray-600 hover:bg-white transition-colors"
                    title="Phóng to"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Sync & Refresh Badges button */}
                <button
                  type="button"
                  onClick={() => {
                    syncAllBadges();
                    toast.success(`Đã đồng bộ hiển thị ${draftFields.length} thẻ biến`);
                  }}
                  className="h-7 px-2 flex items-center gap-1 rounded border border-sky-200 bg-sky-50 text-sky-800 hover:bg-sky-100 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  title="Hiển thị và làm mới lại tất cả thẻ biến trên văn bản"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-sky-600" />
                  <span className="hidden sm:inline">Hiện biến ({draftFields.length})</span>
                </button>

                {/* Toggle Sidebar Lock */}
                <button
                  type="button"
                  onClick={() => {
                    const next = !isSidebarLocked;
                    setIsSidebarLocked(next);
                    if (next) {
                      toast.info("Đã khóa thanh bên. Thanh bên sẽ cố định và không tự bung ra khi thao tác Word.");
                    } else {
                      toast.info("Đã mở khóa thanh bên.");
                    }
                  }}
                  className={cn(
                    "h-7 px-2.5 flex items-center gap-1.5 rounded border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer",
                    isSidebarLocked
                      ? "bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                  )}
                  title={
                    isSidebarLocked
                      ? "Thanh bên đang bị khóa (bấm để mở khóa)"
                      : "Khóa thanh bên (giữ thanh bên ẩn hoặc cố định để thoải mái soạn thảo Word)"
                  }
                >
                  {isSidebarLocked ? (
                    <>
                      <Lock className="h-3.5 w-3.5 text-amber-700" />
                      <span>Đã khóa thanh</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5 text-gray-400" />
                      <span className="hidden sm:inline">Khóa thanh bên</span>
                    </>
                  )}
                </button>

                {/* Toggle Sidebar Collapse / Expand */}
                <button
                  type="button"
                  onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                  className="h-7 px-2.5 flex items-center gap-1.5 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-100 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  title={isSidebarCollapsed ? "Mở thanh cấu hình biến bên phải" : "Thu gọn thanh bên để mở rộng không gian Word"}
                >
                  {isSidebarCollapsed ? (
                    <>
                      <PanelRightOpen className="h-3.5 w-3.5 text-[#21409A]" />
                      <span>Mở thanh bên ({draftFields.length})</span>
                    </>
                  ) : (
                    <>
                      <PanelRightClose className="h-3.5 w-3.5 text-gray-500" />
                      <span className="hidden sm:inline">Thu gọn thanh bên</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="h-7 px-2 flex items-center gap-1 rounded border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-xs font-medium transition-colors whitespace-nowrap"
                  title={isFullscreen ? "Thu nhỏ lại bình thường" : "Mở rộng toàn màn hình"}
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span className="hidden sm:inline">{isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
                </button>
              </div>
            </div>

            {/* Mode Notification Banner when in Variable Mode */}
            {editorMode === "VARIABLE" && (
              <div className="px-4 py-1.5 bg-indigo-50/80 border-b border-indigo-200/80 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-indigo-100 text-indigo-900 font-bold text-xs border border-indigo-200">
                    <Tag className="h-3.5 w-3.5 text-indigo-600" />
                    Chế độ Gán & Cấu hình Biến
                  </span>
                  <span className="text-gray-600 text-xs hidden md:inline">
                    Quét chọn bất kỳ đoạn chữ nào để gán biến tự động, hoặc gõ văn bản và dùng đầy đủ thanh công cụ định dạng Word bên dưới.
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 bg-white border border-indigo-200 rounded text-xs text-indigo-900 font-medium shadow-2xs">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-pulse shrink-0" />
                    <span>Con trỏ: <strong className="text-[#21409A] font-semibold">{activeCaretPos?.lineLabel || "Dòng 1"}</strong></span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={handleInsertVariableAtCaret}
                    className="h-7 px-2.5 text-xs text-[#21409A] border-indigo-300 bg-white hover:bg-indigo-50 font-bold gap-1.5 shadow-2xs cursor-pointer"
                    title="Chèn biến mới kiểu văn bản tại vị trí con trỏ chuột hoặc từ văn bản đang chọn"
                  >
                    <Plus className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
                    Chèn biến tại con trỏ
                  </Button>
                </div>
              </div>
            )}

            {/* Word Formatting Ribbon - Always available in all modes */}
            <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-gray-200/60 bg-gray-50/90 text-xs">
              <div className="flex flex-wrap items-center gap-1">
                {/* Undo / Redo */}
                <button
                  type="button"
                  onClick={() => execCommand("undo")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Hoàn tác (Ctrl+Z)"
                >
                  <Undo2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("redo")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Làm lại (Ctrl+Y)"
                >
                  <Redo2 className="h-3.5 w-3.5" />
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Font Family selector */}
                <select
                  onChange={(e) => handleSetFontFamily(e.target.value)}
                  className="h-7 text-xs rounded border border-gray-300 bg-white px-2 text-gray-700 font-medium shrink-0 max-w-[150px]"
                  defaultValue="Times New Roman"
                  title="Phông chữ (Font)"
                >
                  {WORD_FONTS.map((f) => (
                    <option key={f.value} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>

                {/* Font Size selector */}
                <select
                  onChange={(e) => handleSetFontSize(e.target.value)}
                  className="h-7 text-xs rounded border border-gray-300 bg-white px-1.5 text-gray-700 font-medium shrink-0"
                  defaultValue="13pt"
                  title="Cỡ chữ (Size)"
                >
                  {WORD_FONT_SIZES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>

                {/* Heading / Format Block */}
                <select
                  onChange={(e) => execCommand("formatBlock", e.target.value)}
                  className="h-7 text-xs rounded border border-gray-300 bg-white px-2 text-gray-700 font-medium shrink-0"
                  defaultValue="<p>"
                  title="Kiểu đoạn văn / Tiêu đề"
                >
                  <option value="<p>">Văn bản thường (Normal)</option>
                  <option value="<h1>">Tiêu đề 1 (Heading 1)</option>
                  <option value="<h2>">Tiêu đề 2 (Heading 2)</option>
                  <option value="<h3>">Tiêu đề 3 (Heading 3)</option>
                </select>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Bold, Italic, Underline, Strike, Sub, Super */}
                <button
                  type="button"
                  onClick={() => execCommand("bold")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 font-bold shrink-0 transition-colors"
                  title="In đậm (Ctrl+B)"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("italic")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 italic shrink-0 transition-colors"
                  title="In nghiêng (Ctrl+I)"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("underline")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 underline shrink-0 transition-colors"
                  title="Gạch chân (Ctrl+U)"
                >
                  <Underline className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("strikeThrough")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 line-through shrink-0 transition-colors"
                  title="Gạch ngang chữ"
                >
                  <Strikethrough className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("subscript")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Chỉ số dưới (X₂)"
                >
                  <Subscript className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("superscript")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Chỉ số trên (X²)"
                >
                  <Superscript className="h-3.5 w-3.5" />
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Text Color Picker Popover */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowTextColorPopover(!showTextColorPopover);
                      setShowHighlightPopover(false);
                    }}
                    className={cn(
                      "h-7 px-2 flex items-center gap-1 rounded hover:bg-gray-200 transition-colors border cursor-pointer",
                      showTextColorPopover ? "bg-blue-50 border-blue-300 text-blue-700" : "bg-white border-gray-300 text-gray-700"
                    )}
                    title="Màu chữ (Bôi đen văn bản để đổi màu)"
                  >
                    <div className="flex flex-col items-center justify-center leading-none">
                      <span className="font-serif font-black text-xs leading-none">A</span>
                      <div
                        className="h-1 w-3.5 mt-0.5 rounded-full border border-black/10"
                        style={{ backgroundColor: currentTextColor }}
                      />
                    </div>
                    <ChevronDown className="h-2.5 w-2.5 text-gray-400" />
                  </button>

                  {showTextColorPopover && (
                    <div className="absolute left-0 top-full mt-1.5 z-50 w-56 bg-white rounded-lg shadow-xl border border-gray-200 p-2.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                        <span className="text-[11px] font-bold text-gray-700">Màu chữ văn bản</span>
                        <button
                          type="button"
                          onClick={() => handleTextColor("#000000")}
                          className="text-[10px] text-blue-600 hover:underline font-semibold cursor-pointer"
                        >
                          Mặc định (Đen)
                        </button>
                      </div>

                      {/* Palette Grid */}
                      <div className="grid grid-cols-6 gap-1.5">
                        {WORD_TEXT_COLORS.map((c) => (
                          <button
                            key={c.color}
                            type="button"
                            onClick={() => handleTextColor(c.color)}
                            className={cn(
                              "h-6 w-6 rounded border transition-all hover:scale-110 shadow-2xs flex items-center justify-center cursor-pointer",
                              currentTextColor === c.color ? "ring-2 ring-blue-500 ring-offset-1 border-white" : "border-gray-200"
                            )}
                            style={{ backgroundColor: c.color }}
                            title={c.label}
                          >
                            {currentTextColor === c.color && (
                              <Check className={cn("h-3 w-3", c.color === "#ffffff" ? "text-black" : "text-white")} />
                            )}
                          </button>
                        ))}
                      </div>

                      {/* Custom color input */}
                      <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between">
                        <span className="text-[11px] text-gray-600 font-medium">Tùy chọn:</span>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={currentTextColor}
                            onChange={(e) => handleTextColor(e.target.value)}
                            className="h-6 w-8 p-0 border border-gray-300 rounded cursor-pointer"
                            title="Bấm để chọn mã màu bất kỳ"
                          />
                          <span className="font-mono text-[10px] text-gray-500 uppercase">{currentTextColor}</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-4 w-px bg-gray-300 mx-0.5 shrink-0" />

                {/* Highlight Marker Color Popover */}
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setShowHighlightPopover(!showHighlightPopover);
                      setShowTextColorPopover(false);
                    }}
                    className={cn(
                      "h-7 px-2 flex items-center gap-1 rounded hover:bg-gray-200 transition-colors border cursor-pointer",
                      showHighlightPopover ? "bg-amber-50 border-amber-300 text-amber-700" : "bg-white border-gray-300 text-gray-700"
                    )}
                    title="Màu dạ quang (Highlight)"
                  >
                    <div className="flex flex-col items-center justify-center leading-none">
                      <Highlighter className="h-3.5 w-3.5 text-amber-600" />
                      <div
                        className="h-1 w-3.5 mt-0.5 rounded-full border border-black/10"
                        style={{ backgroundColor: currentHighlightColor === "transparent" ? "#fef08a" : currentHighlightColor }}
                      />
                    </div>
                    <ChevronDown className="h-2.5 w-2.5 text-gray-400" />
                  </button>

                  {showHighlightPopover && (
                    <div className="absolute left-0 top-full mt-1.5 z-50 w-56 bg-white rounded-lg shadow-xl border border-gray-200 p-2.5 space-y-2">
                      <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                        <span className="text-[11px] font-bold text-gray-700">Màu dạ quang</span>
                        <button
                          type="button"
                          onClick={() => handleHighlight("transparent")}
                          className="text-[10px] text-red-600 hover:underline font-semibold cursor-pointer"
                        >
                          Xóa dạ quang
                        </button>
                      </div>

                      {/* Highlight Palette Grid */}
                      <div className="grid grid-cols-4 gap-1.5">
                        {WORD_HIGHLIGHT_COLORS.filter(hc => hc.color !== "transparent").map((hc) => (
                          <button
                            key={hc.color}
                            type="button"
                            onClick={() => handleHighlight(hc.color)}
                            className={cn(
                              "h-7 rounded border transition-all hover:scale-105 shadow-2xs flex items-center justify-center cursor-pointer",
                              currentHighlightColor === hc.color ? "ring-2 ring-blue-500 ring-offset-1 border-white" : "border-gray-300"
                            )}
                            style={{ backgroundColor: hc.color }}
                            title={hc.label}
                          >
                            {currentHighlightColor === hc.color && (
                              <Check className="h-3 w-3 text-gray-800" />
                            )}
                          </button>
                        ))}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleHighlight("transparent")}
                        className="w-full text-center py-1 text-[11px] font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded transition-colors cursor-pointer"
                      >
                        Không màu (Xóa nền)
                      </button>
                    </div>
                  )}
                </div>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Clear format */}
                <button
                  type="button"
                  onClick={() => execCommand("removeFormat")}
                  className="h-7 px-1.5 flex items-center gap-1 rounded hover:bg-gray-200 text-gray-600 shrink-0 text-[11px] transition-colors cursor-pointer"
                  title="Xóa định dạng"
                >
                  <RemoveFormatting className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Xóa định dạng</span>
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Explicit Save Word Button with Ctrl+S indicator */}
                <Button
                  type="button"
                  size="sm"
                  onClick={handleExplicitSaveWordContent}
                  disabled={isSavingContent}
                  className="h-7 px-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-sm cursor-pointer shrink-0 transition-all ml-auto"
                  title="Lưu toàn bộ nội dung Word, định dạng font chữ, màu sắc và các biến (Phím tắt: Ctrl+S)"
                >
                  {isSavingContent ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  <span>{isSavingContent ? "Đang lưu..." : "Lưu Word (Ctrl+S)"}</span>
                </Button>
              </div>
            </div>

            {/* Word Formatting Ribbon - Row 2: Paragraph layout, Table & Variable tools */}
            <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 bg-gray-100/70 text-xs">
              <div className="flex flex-wrap items-center gap-1">
                {/* Alignments */}
                <button
                  type="button"
                  onClick={() => execCommand("justifyLeft")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Căn trái (Ctrl+L)"
                >
                  <AlignLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("justifyCenter")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Căn giữa (Ctrl+E)"
                >
                  <AlignCenter className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("justifyRight")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Căn phải (Ctrl+R)"
                >
                  <AlignRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("justifyFull")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Căn đều hai bên (Ctrl+J)"
                >
                  <AlignJustify className="h-3.5 w-3.5" />
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Line Spacing */}
                <select
                  onChange={(e) => handleSetLineHeight(e.target.value)}
                  className="h-7 text-xs rounded border border-gray-300 bg-white px-1.5 text-gray-700 font-medium shrink-0"
                  defaultValue="1.5"
                  title="Khoảng cách dòng (Line Spacing)"
                >
                  {WORD_LINE_SPACINGS.map((lh) => (
                    <option key={lh.value} value={lh.value}>
                      {lh.label}
                    </option>
                  ))}
                </select>

                {/* Indent & Outdent */}
                <button
                  type="button"
                  onClick={() => execCommand("outdent")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Giảm lề thụt đầu dòng (Outdent)"
                >
                  <Outdent className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("indent")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Tăng lề thụt đầu dòng (Indent)"
                >
                  <Indent className="h-3.5 w-3.5" />
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Lists */}
                <button
                  type="button"
                  onClick={() => execCommand("insertUnorderedList")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Danh sách dấu chấm"
                >
                  <List className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => execCommand("insertOrderedList")}
                  className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-200 text-gray-700 shrink-0 transition-colors"
                  title="Danh sách số thứ tự"
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                </button>

                {/* Divider Rule */}
                <button
                  type="button"
                  onClick={() => execCommand("insertHorizontalRule")}
                  className="h-7 px-1.5 flex items-center gap-1 rounded hover:bg-gray-200 text-gray-700 shrink-0 text-xs transition-colors"
                  title="Chèn đường kẻ ngang trang"
                >
                  <Minus className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Kẻ ngang</span>
                </button>

                <div className="h-4 w-px bg-gray-300 mx-1 shrink-0" />

                {/* Interactive Microsoft Word Table Grid Picker */}
                <div id="table-grid-wrapper" className="relative shrink-0">
                  <Button
                    id="btn-table-grid-toggle"
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowTableGridPicker((prev) => !prev);
                      setShowTextColorPopover(false);
                      setShowHighlightPopover(false);
                    }}
                    className={cn(
                      "h-7 px-2 text-xs font-semibold gap-1 whitespace-nowrap shrink-0 border cursor-pointer",
                      showTableGridPicker
                        ? "bg-purple-100 text-purple-900 border-purple-300"
                        : "bg-purple-50/70 text-purple-800 border-purple-200 hover:bg-purple-100"
                    )}
                    title="Chèn bảng Word với ô vuông tùy biến số dòng số cột"
                  >
                    <TableIcon className="h-3.5 w-3.5 text-purple-700 shrink-0" />
                    <span>Chèn Bảng</span>
                    <ChevronDown className="h-2.5 w-2.5 text-purple-600" />
                  </Button>

                  {showTableGridPicker && (
                    <div
                      id="table-grid-popover"
                      onClick={(e) => e.stopPropagation()}
                      className="absolute left-0 top-full mt-1.5 z-50 w-72 bg-white rounded-xl shadow-2xl border border-purple-200 p-3 space-y-2.5 animate-in fade-in zoom-in-95 duration-100"
                    >
                      <div className="flex items-center justify-between pb-1 border-b border-gray-100">
                        <span className="text-xs font-bold text-purple-950 flex items-center gap-1.5">
                          <TableIcon className="h-3.5 w-3.5 text-purple-600" />
                          Chèn Bảng Word
                        </span>
                        <span className="font-mono text-xs font-bold text-purple-700 bg-purple-50 px-1.5 py-0.5 rounded border border-purple-200">
                          {gridHover.c + 1} × {gridHover.r + 1}
                        </span>
                      </div>

                      <p className="text-[11px] text-gray-500">
                        Di chuột qua các ô vuông bên dưới để chọn số cột và số hàng:
                      </p>

                      {/* 10 x 8 Squares Interactive Grid */}
                      <div className="p-1 bg-slate-50 rounded-lg border border-gray-200 inline-block w-full">
                        <div className="grid grid-cols-10 gap-1 w-full justify-items-center">
                          {Array.from({ length: 8 }).map((_, rIdx) =>
                            Array.from({ length: 10 }).map((_, cIdx) => {
                              const isHighlighted = rIdx <= gridHover.r && cIdx <= gridHover.c;
                              return (
                                <button
                                  key={`${rIdx}-${cIdx}`}
                                  type="button"
                                  onMouseDown={(e) => {
                                    e.preventDefault();
                                  }}
                                  onMouseEnter={() => setGridHover({ r: rIdx, c: cIdx })}
                                  onClick={() => handleInsertCustomTable(rIdx + 1, cIdx + 1)}
                                  className={cn(
                                    "h-5 w-5 rounded-[3px] border transition-all cursor-pointer",
                                    isHighlighted
                                      ? "bg-purple-600 border-purple-800 shadow-2xs scale-105"
                                      : "bg-white border-gray-300 hover:border-purple-400"
                                  )}
                                  title={`Bảng ${cIdx + 1} cột x ${rIdx + 1} dòng`}
                                />
                              );
                            })
                          )}
                        </div>
                      </div>

                      <div className="text-center font-medium text-xs text-purple-900 bg-purple-50/60 py-1 rounded border border-purple-100">
                        Bảng <strong>{gridHover.c + 1} cột</strong> × <strong>{gridHover.r + 1} dòng</strong> (tự sinh biến dữ liệu)
                      </div>

                      {/* Manual inputs fallback */}
                      <div className="pt-1.5 border-t border-gray-100 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-xs text-gray-600">
                          <span>Cột:</span>
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={customGridCols}
                            onChange={(e) => setCustomGridCols(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-12 h-6.5 text-center font-bold text-xs border border-gray-300 rounded"
                          />
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-gray-600">
                          <span>Dòng:</span>
                          <input
                            type="number"
                            min="1"
                            max="50"
                            value={customGridRows}
                            onChange={(e) => setCustomGridRows(Math.max(1, parseInt(e.target.value) || 1))}
                            className="w-12 h-6.5 text-center font-bold text-xs border border-gray-300 rounded"
                          />
                        </div>
                        <Button
                          type="button"
                          size="sm"
                          onMouseDown={(e) => {
                            e.preventDefault();
                          }}
                          onClick={() => handleInsertCustomTable(customGridRows, customGridCols)}
                          className="h-6.5 text-xs bg-purple-700 hover:bg-purple-800 text-white font-semibold px-2 cursor-pointer"
                        >
                          Tạo bảng
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Special Word Action Buttons: Variable Protection Lock & Insert Variable at Cursor */}
              <div className="flex items-center gap-2 shrink-0">
                <Button
                  type="button"
                  size="sm"
                  variant={isWordVariablesLocked ? "default" : "outline"}
                  onClick={() => {
                    setIsWordVariablesLocked(!isWordVariablesLocked);
                    toast.info(
                      !isWordVariablesLocked
                        ? "Đã bật khóa bảo vệ biến: Các biến sẽ được cố định an toàn khi soạn thảo text."
                        : "Đã mở khóa biến: Có thể chỉnh sửa vị trí biến."
                    );
                  }}
                  className={cn(
                    "h-7 px-2.5 text-xs font-semibold gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer",
                    isWordVariablesLocked
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white shadow-2xs"
                      : "border-amber-400 text-amber-800 bg-amber-50 hover:bg-amber-100"
                  )}
                  title={
                    isWordVariablesLocked
                      ? "Đang khóa biến (Được bảo vệ không bị nhảy khi gõ văn bản). Bấm để mở khóa."
                      : "Đang mở khóa biến. Bấm để khóa bảo vệ."
                  }
                >
                  {isWordVariablesLocked ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      <span>Khóa biến (Bảo vệ)</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      <span>Mở khóa biến</span>
                    </>
                  )}
                </Button>

                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white border border-blue-200 rounded text-xs text-blue-900 font-medium shadow-2xs">
                  <span className="w-2 h-2 rounded-full bg-blue-600 animate-pulse shrink-0" />
                  <span>Con trỏ: <strong className="text-[#21409A] font-semibold">{activeCaretPos?.lineLabel || "Dòng 1"}</strong></span>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleInsertVariableAtCaret}
                  className="h-7 px-2.5 text-xs text-[#21409A] border-blue-200 bg-blue-50/80 hover:bg-blue-100 font-semibold gap-1 whitespace-nowrap shrink-0"
                  title="Chèn thẻ biến mới ngay tại vị trí con trỏ chuột"
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" />
                  Chèn biến tại con trỏ
                </Button>
              </div>
            </div>
          </div>

          {/* Word Margin Ruler - Only visible in Word mode */}
          {editorMode === "WORD" && (
            <div className="bg-slate-200/90 border-b border-gray-300 py-1 px-4 flex justify-center overflow-hidden select-none shrink-0">
              <div className="w-full max-w-[850px] flex items-center justify-between text-[9px] text-gray-500 font-mono tracking-widest px-8">
                <span>| 0</span>
                <span>| 2</span>
                <span>| 4</span>
                <span>| 6</span>
                <span>| 8</span>
                <span>| 10</span>
                <span>| 12</span>
                <span>| 14</span>
                <span>| 16</span>
                <span>| 18 (cm)</span>
              </div>
            </div>
          )}

          {/* Document Sheet Canvas: flex-1 min-h-0 overflow-y-auto */}
          <div
            onContextMenu={handleContextMenu}
            className="p-4 sm:p-6 overflow-y-auto flex-1 min-h-0 bg-slate-100/90 flex flex-col items-center custom-scrollbar relative"
          >
            {previewLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                <Loader2 className="h-8 w-8 animate-spin text-[#21409A] mb-3 shrink-0" />
                <p className="text-sm font-medium">Đang tải và chuẩn bị nội dung tài liệu Word...</p>
              </div>
            ) : previewHtml ? (
              <div
                ref={previewRef}
                onContextMenu={handleContextMenu}
                contentEditable={true}
                suppressContentEditableWarning={true}
                className={cn(
                  "docx-preview h-auto min-h-[1123px] w-full max-w-[794px] bg-white shadow-2xl border border-slate-300 my-4 text-gray-900 leading-normal select-text shrink-0 cursor-text outline-none focus:ring-2 focus:ring-blue-400",
                  editorMode === "WORD" ? "docx-editor-word-mode" : "docx-editor-variable-mode"
                )}
                style={{
                  width: "794px",
                  minHeight: "1123px",
                  height: "auto",
                  padding: "75px 57px 75px 95px",
                  boxSizing: "border-box",
                  fontFamily: "'Times New Roman', Times, serif",
                  fontSize: "13pt",
                  lineHeight: "1.25",
                  backgroundColor: "#ffffff",
                  transform: `scale(${zoomLevel / 100})`,
                  transformOrigin: "top center",
                }}
                onMouseUp={(e) => {
                  handleMouseUp(e);
                  updateCaretLocation();
                }}
                onClick={(e) => {
                  handlePreviewClick(e);
                  updateCaretLocation();
                }}
                onKeyUp={(e) => {
                  updateCaretLocation();
                  if (e.key === "Enter" || e.key === "Backspace" || e.key === "Delete") {
                    syncDomParagraphsAndFieldPositions(false);
                  }
                }}
                onKeyDown={handleKeyDown}
                onBlur={(e) => {
                  const target = e.target as HTMLElement;
                  const th = target.closest("th");
                  if (th) {
                    const colIdxStr = th.getAttribute("data-col-idx");
                    const table = th.closest("table");
                    if (table && colIdxStr !== null) {
                      const cIdx = parseInt(colIdxStr, 10);
                      const row1 = table.rows[1];
                      const cell = row1?.cells[cIdx];
                      const badge = cell?.querySelector(".template-variable-badge");
                      const fid = badge?.getAttribute("data-field-id");
                      if (fid) {
                        const field = draftFields.find((f) => f.id === fid);
                        const newText = th.innerText.trim();
                        if (field && newText && field.label !== newText) {
                          updateMutation.mutate({
                            fieldKey: field.fieldKey,
                            label: newText,
                            dataType: field.dataType,
                            paragraphIndex: field.paragraphIndex,
                            runIndex: field.runIndex,
                            startOffset: field.startOffset,
                            endOffset: field.endOffset,
                            tableIndex: field.tableIndex,
                            tableRowIndex: field.tableRowIndex,
                            tableColumns: field.tableColumns,
                          });
                        }
                      }
                    }
                  }
                }}
                onInput={() => {
                  updateDocStats();
                  syncDomParagraphsAndFieldPositions(false);
                  triggerDebouncedAutoSave();
                }}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                <FileText className="h-10 w-10 mb-2 text-gray-300" />
                <p className="text-sm">Không thể tải bản xem trước tài liệu.</p>
              </div>
            )}
          </div>

          {/* Word Document Status Bar */}
          <div className="px-4 py-1.5 bg-gray-100 border-t border-gray-200 flex flex-wrap items-center justify-between text-xs text-gray-600 shrink-0">
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              <span className="font-medium text-[#21409A] flex items-center gap-1">
                <FileText className="h-3.5 w-3.5" /> Trang 1 / 1
              </span>
              <span>Số từ: <strong>{docWordCount}</strong></span>
              <span>Số ký tự: <strong>{docCharCount}</strong></span>
              <span className="bg-sky-100 text-sky-800 px-2 py-0.5 rounded font-mono font-semibold">
                {draftFields.length} biến đã cấu hình
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-gray-500">
              <span className="hidden sm:inline">Tiếng Việt (VN)</span>
              <span>•</span>
              <span className="font-mono">{zoomLevel}%</span>
            </div>
          </div>
        </div>

        {/* Right Configuration Sidebar - Width reduced by 10% (340px - 368px) */}
        {!isSidebarCollapsed && !isFullscreen && (
          <div className="w-full md:w-[340px] lg:w-[368px] shrink-0 h-full min-h-0 flex flex-col space-y-2 overflow-hidden">
            {/* Sidebar Top Header with Lock & Minimize Controls */}
            <div className="bg-white rounded-xl border border-gray-200 px-3 py-2 shadow-2xs flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Settings2 className="h-4 w-4 text-[#21409A] shrink-0" />
                <span className="text-xs font-bold text-gray-800 truncate">Cấu hình biến & Bảng</span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    const next = !isSidebarLocked;
                    setIsSidebarLocked(next);
                    if (next) toast.info("Đã khóa thanh bên cố định");
                    else toast.info("Đã mở khóa thanh bên");
                  }}
                  className={cn(
                    "h-6.5 px-2 flex items-center gap-1 rounded text-[11px] font-semibold border transition-all cursor-pointer",
                    isSidebarLocked
                      ? "bg-amber-100 text-amber-900 border-amber-300 hover:bg-amber-200"
                      : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
                  )}
                  title={isSidebarLocked ? "Thanh bên đang bị khóa (bấm để mở khóa)" : "Khóa thanh bên này"}
                >
                  {isSidebarLocked ? <Lock className="h-3 w-3 text-amber-700" /> : <Unlock className="h-3 w-3 text-slate-400" />}
                  <span>{isSidebarLocked ? "Đã khóa" : "Khóa"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSidebarCollapsed(true)}
                  className="h-6.5 px-2 flex items-center gap-1 rounded text-[11px] font-semibold border border-gray-200 bg-gray-50 text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                  title="Thu nhỏ thanh bên để mở rộng không gian Word"
                >
                  <PanelRightClose className="h-3 w-3 text-gray-500" />
                  <span>Thu nhỏ</span>
                </button>
              </div>
            </div>

            {/* Mini Quick Guide Card - Only shown when no variable is being configured */}
            {!activeField && (
              <div className="bg-slate-50 border border-slate-200/90 rounded-lg p-2 text-xs text-slate-800 space-y-0.5 shadow-2xs shrink-0">
                <div className="flex items-center gap-1 font-bold text-slate-900 text-[11px]">
                  <Sparkles className="h-3 w-3 text-amber-500 shrink-0" />
                  <span>Hướng dẫn thao tác nhanh</span>
                </div>
                <ul className="text-[10px] text-slate-600 list-disc list-inside space-y-0.5">
                  <li><strong className="text-slate-800">Quét chữ</strong>: Bôi đen để tự động tạo biến.</li>
                  <li><strong className="text-slate-800">Bảng</strong>: Nhấp vào bảng để lọc danh sách biến theo từng bảng.</li>
                </ul>
              </div>
            )}

            {/* Active Field Configuration Panel - Compact layout */}
            {activeField ? (
              <div
                id="active-field-config-panel"
                className="bg-white rounded-xl border-2 border-amber-400 shadow-md flex flex-col shrink-0 max-h-[36vh] overflow-hidden transition-all"
              >
                <div className="bg-gradient-to-r from-amber-50 to-orange-50 border-b border-amber-200 px-3 py-1.5 flex items-center justify-between shrink-0">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Settings2 className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                    <div className="truncate">
                      <p className="text-[11px] font-bold text-gray-800">Cấu hình biến đang chọn</p>
                      <p className="font-mono text-[10px] font-bold text-amber-900 truncate">
                        [{editFieldKey}]
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveFieldId(null)}
                    className="p-1 rounded-md text-gray-400 hover:text-gray-700 hover:bg-white/80 transition-colors"
                    title="Đóng cấu hình biến này"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="p-2.5 space-y-2 overflow-y-auto custom-scrollbar flex-1 min-h-0">
                  {/* Vị trí */}
                  <div className="flex items-center justify-between bg-amber-50/70 px-2 py-1.5 rounded-lg border border-amber-200 text-xs">
                    <div className="font-semibold text-amber-950 flex items-center gap-1 text-[11px]">
                      <ArrowUpDown className="h-3 w-3 text-amber-700" />
                      <span>
                        {typeof activeField.tableIndex === "number" && activeField.tableIndex >= 0
                          ? `Bảng ${getUserTableNumber(activeField) ?? ((activeField.tableIndex ?? 0) + 1)} • Hàng ${(activeField.tableRowIndex ?? 0) + 1}`
                          : `Dòng ${(activeField.paragraphIndex ?? 0) + 1}`}
                      </span>
                    </div>
                    {(!activeField.tableIndex && activeField.tableIndex !== 0) && (
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleMoveFieldLine(activeField.id, "UP")}
                          className="h-6 px-1.5 text-[10px] font-bold text-amber-900 border-amber-300 hover:bg-amber-100 cursor-pointer"
                          title="Di chuyển biến lên 1 dòng"
                        >
                          ▲ Lên
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleMoveFieldLine(activeField.id, "DOWN")}
                          className="h-6 px-1.5 text-[10px] font-bold text-amber-900 border-amber-300 hover:bg-amber-100 cursor-pointer"
                          title="Di chuyển biến xuống 1 dòng"
                        >
                          ▼ Xuống
                        </Button>
                      </div>
                    )}
                  </div>

                  {/* 1 & 2. Nhóm & Kiểu dữ liệu - Compact side-by-side */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label className="text-[10px] font-bold text-gray-700">Nhóm loại</Label>
                      <Select
                        value={editCategory}
                        onValueChange={(val) => handleCategoryChange(val as any)}
                      >
                        <SelectTrigger className="bg-white text-xs h-7.5 border-gray-200 font-medium px-2">
                          <SelectValue placeholder="Chọn nhóm" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NORMAL">Thông thường</SelectItem>
                          <SelectItem value="SMART">Thông minh</SelectItem>
                          <SelectItem value="TABLE">Bảng / Lặp lại</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    {editCategory === "NORMAL" && (
                      <div className="space-y-1">
                        <Label className="text-[10px] font-bold text-gray-700">Kiểu dữ liệu</Label>
                        <Select
                          value={editDataType}
                          onValueChange={(val) => handleDataTypeChange(val as DataType)}
                        >
                          <SelectTrigger className="bg-white text-xs h-7.5 font-medium px-2">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="TEXT">
                              <span className="flex items-center gap-1">
                                <Type className="h-3 w-3 text-blue-600" />
                                Văn bản
                              </span>
                            </SelectItem>
                            <SelectItem value="NUMBER">
                              <span className="flex items-center gap-1">
                                <Hash className="h-3 w-3 text-amber-600" />
                                Số
                              </span>
                            </SelectItem>
                            <SelectItem value="DATE">
                              <span className="flex items-center gap-1">
                                <Calendar className="h-3 w-3 text-green-600" />
                                Ngày
                              </span>
                            </SelectItem>
                            <SelectItem value="IMAGE">
                              <span className="flex items-center gap-1">
                                <PenTool className="h-3 w-3 text-rose-600" />
                                Ảnh/Ký
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  {editCategory === "SMART" && (
                    <div className="space-y-1.5 bg-teal-50/70 p-2 rounded-lg border border-teal-200">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-teal-900">
                        <Sparkles className="h-3 w-3 text-teal-600" />
                        <span>Trường thông minh</span>
                      </div>
                      <Select
                        value={editSmartPreset}
                        onValueChange={handleSmartPresetChange}
                      >
                        <SelectTrigger className="bg-white text-xs h-7.5 border-teal-300 font-semibold text-teal-900 px-2">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {SMART_PRESETS.map((p) => (
                            <SelectItem key={p.key} value={p.key}>
                              <span className="font-medium text-gray-800">{p.label}</span>
                              <span className="text-[10px] font-mono text-teal-600 ml-2">[{p.key}]</span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  )}

                  {editCategory === "TABLE" && (
                    <div className="space-y-2 bg-purple-50/70 p-2 rounded-lg border border-purple-200">
                      <div className="flex items-center justify-between">
                        <Label className="text-[11px] font-bold text-purple-950 flex items-center gap-1">
                          <TableIcon className="h-3 w-3 text-purple-600" />
                          Cột của bảng
                        </Label>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleAddColumn}
                          className="h-5 text-[10px] text-purple-700 hover:bg-purple-100 px-1 font-semibold whitespace-nowrap shrink-0"
                        >
                          <Plus className="h-2.5 w-2.5 mr-0.5 shrink-0" /> Thêm cột
                        </Button>
                      </div>

                      <div className="space-y-1.5 max-h-36 overflow-y-auto pr-0.5">
                        {editTableColumns.map((col, idx) => (
                          <div key={idx} className="bg-white p-1.5 rounded border border-purple-200 space-y-1 shadow-2xs">
                            <div className="flex items-center justify-between text-[10px] font-semibold text-purple-900">
                              <span>Cột {idx + 1}</span>
                              <button
                                type="button"
                                onClick={() => handleRemoveColumn(idx)}
                                className="text-gray-400 hover:text-red-600 transition-colors"
                                title="Xóa cột này"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                            <div className="grid grid-cols-2 gap-1">
                              <div>
                                <Input
                                  placeholder="Tiêu đề"
                                  value={col.label}
                                  onChange={(e) => handleUpdateColumn(idx, "label", e.target.value)}
                                  className="h-6 text-[10px] bg-slate-50"
                                />
                              </div>
                              <div>
                                <Input
                                  placeholder="Mã biến"
                                  value={col.key}
                                  onChange={(e) => handleUpdateColumn(idx, "key", e.target.value.replace(/\s+/g, "_"))}
                                  className="h-6 text-[10px] font-mono text-purple-800 bg-purple-50/40 font-bold"
                                />
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 3. Tên biến (Field Key) - Input dài ra toàn chiều ngang */}
                  <div className="space-y-1">
                    <Label htmlFor="side-field-key" className="text-[11px] font-bold text-gray-700 flex items-center justify-between">
                      <span>Tên biến (Field Key)</span>
                      <span className="text-[10px] text-amber-700 font-normal">Mã trong văn bản</span>
                    </Label>
                    <Input
                      id="side-field-key"
                      placeholder="vd: ho_ten, cot_1_1"
                      value={editFieldKey}
                      onChange={(e) =>
                        setEditFieldKey(
                          e.target.value
                            .toLowerCase()
                            .replace(/\s+/g, "_")
                            .replace(/[^a-z0-9_]/g, "")
                        )
                      }
                      className="font-mono text-xs font-bold text-amber-950 bg-white h-8 border-amber-300 focus-visible:ring-amber-400 px-2.5 w-full shadow-2xs"
                    />
                  </div>

                  {/* 4. Nhãn hiển thị trong Form - Input dài ra toàn chiều ngang */}
                  <div className="space-y-1">
                    <Label htmlFor="side-field-label" className="text-[11px] font-bold text-gray-700 flex items-center justify-between">
                      <span>Nhãn hiển thị</span>
                      <span className="text-[10px] text-gray-500 font-normal">Tên trong form nhập</span>
                    </Label>
                    <Input
                      id="side-field-label"
                      placeholder="vd: Cột 1.1, Họ và tên"
                      value={editLabel}
                      onChange={(e) => setEditLabel(e.target.value)}
                      className="bg-white text-xs h-8 px-2.5 w-full shadow-2xs"
                    />
                  </div>

                  {/* 5. Action Buttons */}
                  <div className="pt-1.5 flex items-center gap-1.5 border-t border-gray-100">
                    <Button
                      size="sm"
                      onClick={handleSaveActiveConfig}
                      disabled={updateMutation.isPending}
                      className="flex-1 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs h-7.5 gap-1 whitespace-nowrap shrink-0 shadow-xs cursor-pointer"
                    >
                      {updateMutation.isPending ? (
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                      ) : (
                        <Check className="h-3 w-3 shrink-0" />
                      )}
                      Lưu cấu hình
                    </Button>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => deleteMutation.mutate(activeField.id)}
                      disabled={deleteMutation.isPending}
                      className="text-xs h-7.5 text-red-600 border-red-200 hover:bg-red-50 hover:text-red-700 px-2 whitespace-nowrap shrink-0 cursor-pointer"
                      title="Xóa biến này"
                    >
                      <Trash2 className="h-3 w-3 shrink-0" />
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center gap-2 text-slate-600 shrink-0">
                <MousePointer2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span className="text-[11px]">Bấm vào một biến trên tài liệu để chỉnh sửa</span>
              </div>
            )}

            {/* List of Marked Variables */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden flex flex-col flex-1 min-h-0">
              <div className="bg-gray-50 border-b border-gray-200 px-3 py-1.5 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-1.5">
                  <Layers className="h-3.5 w-3.5 text-gray-500" />
                  <span className="text-xs font-bold text-gray-700">Các biến đã đánh dấu</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] bg-sky-100 text-[#21409A] font-bold px-1.5 py-0.2 rounded-full">
                    {displayedFields.length}/{draftFields.length}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsSidebarCollapsed(true)}
                    className="p-1 rounded text-gray-400 hover:text-gray-700 hover:bg-gray-200 transition-colors cursor-pointer"
                    title="Thu gọn thanh bên"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Table Filter Pills: Only user-inserted / configured tables! */}
              {userTableList.length > 0 && (
                <div className="flex items-center gap-1 px-2.5 py-1.5 bg-slate-50 border-b border-gray-200 overflow-x-auto custom-scrollbar shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedTableFilter("ALL")}
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-bold transition-all shrink-0 cursor-pointer",
                      selectedTableFilter === "ALL"
                        ? "bg-[#21409A] text-white shadow-2xs"
                        : "bg-white text-gray-600 border border-gray-200 hover:bg-gray-100"
                    )}
                  >
                    Tất cả ({draftFields.length})
                  </button>
                  {userTableList.map((ut, utIdx) => {
                    const isSelected = selectedTableFilter === ut.userNumber;
                    return (
                      <div
                        key={ut.userNumber}
                        className={cn(
                          "flex items-center rounded text-[10px] font-bold transition-all shrink-0 border",
                          isSelected
                            ? "bg-purple-700 text-white border-purple-800 shadow-2xs"
                            : "bg-white text-purple-900 border-purple-200 hover:bg-purple-50"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedTableFilter(ut.userNumber)}
                          className="px-2 py-0.5 flex items-center gap-1 cursor-pointer"
                          title={`Xem danh sách các biến của Bảng ${ut.userNumber}`}
                        >
                          <TableIcon className="h-2.5 w-2.5 shrink-0" />
                          <span>Bảng {ut.userNumber}</span>
                          <span
                            className={cn(
                              "px-1 py-0.2 rounded-full text-[9px] font-bold",
                              isSelected ? "bg-purple-900/60 text-purple-100" : "bg-purple-100 text-purple-800"
                            )}
                          >
                            {ut.fields.length}
                          </span>
                        </button>
                        {userTableList.length > 1 && (
                          <div
                            className={cn(
                              "flex items-center border-l px-0.5 gap-0.5",
                              isSelected ? "border-purple-600" : "border-purple-200"
                            )}
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveTable(ut.tableIndex, "UP");
                              }}
                              disabled={utIdx === 0}
                              className={cn(
                                "p-0.5 rounded transition-colors",
                                isSelected
                                  ? "hover:bg-purple-800 text-purple-200 disabled:opacity-30"
                                  : "hover:bg-purple-200 text-purple-700 disabled:opacity-30",
                                "disabled:cursor-not-allowed cursor-pointer"
                              )}
                              title={`Di chuyển Bảng ${ut.userNumber} lên trên`}
                            >
                              <ArrowUp className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleMoveTable(ut.tableIndex, "DOWN");
                              }}
                              disabled={utIdx === userTableList.length - 1}
                              className={cn(
                                "p-0.5 rounded transition-colors",
                                isSelected
                                  ? "hover:bg-purple-800 text-purple-200 disabled:opacity-30"
                                  : "hover:bg-purple-200 text-purple-700 disabled:opacity-30",
                                "disabled:cursor-not-allowed cursor-pointer"
                              )}
                              title={`Di chuyển Bảng ${ut.userNumber} xuống dưới`}
                            >
                              <ArrowDown className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Variable Search Filter */}
              {draftFields.length > 3 && (
                <div className="p-1.5 border-b border-gray-100 bg-slate-50/80 shrink-0">
                  <div className="relative">
                    <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                    <Input
                      placeholder="Tìm biến hoặc nhãn..."
                      value={variableSearchTerm}
                      onChange={(e) => setVariableSearchTerm(e.target.value)}
                      className="h-6.5 pl-6 pr-6 text-[11px] bg-white border-gray-200"
                    />
                    {variableSearchTerm && (
                      <button
                        type="button"
                        onClick={() => setVariableSearchTerm("")}
                        className="absolute right-1.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 p-0.5 rounded cursor-pointer"
                      >
                        <X className="h-2.5 w-2.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Scrollable Column for Marked Variables - Compact yet complete cards */}
              <div className="overflow-y-auto custom-scrollbar p-1.5 space-y-1 flex-1 min-h-0">
                {displayedFields.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-8 text-gray-400">
                    <FileText className="h-7 w-7 mb-1.5 text-gray-300" />
                    <p className="text-[11px] text-center font-medium px-3 text-gray-500">
                      {variableSearchTerm
                        ? `Không tìm thấy biến khớp với "${variableSearchTerm}".`
                        : selectedTableFilter !== "ALL"
                        ? `Bảng ${selectedTableFilter} chưa có biến nào.`
                        : "Chưa có biến nào. Bôi đen chữ hoặc chèn bảng để tạo biến mới."}
                    </p>
                  </div>
                ) : (
                  displayedFields.map((field: TemplateFieldResponse) => {
                    const cfg = DATA_TYPE_CONFIG[field.dataType as TemplateFieldDataType] || DATA_TYPE_CONFIG.TEXT;
                    const Icon = cfg.icon;
                    const isCurrent = field.id === activeFieldId;

                    return (
                      <div
                        key={field.id}
                        id={`field-card-${field.id}`}
                        draggable={true}
                        onDragStart={(e) => {
                          draggedSidebarFieldRef.current = field.id;
                          e.dataTransfer.setData("field-id", field.id);
                          e.dataTransfer.setData("field-key", field.fieldKey);
                          e.dataTransfer.setData("text/plain", field.fieldKey);
                          e.dataTransfer.effectAllowed = "move";
                        }}
                        onDragEnd={() => {
                          draggedSidebarFieldRef.current = null;
                        }}
                        onClick={() => handleSelectFieldFromSidebar(field)}
                        className={cn(
                          "flex items-center justify-between gap-1.5 px-2 py-1.5 rounded-lg border transition-all cursor-pointer group shadow-2xs select-none",
                          isCurrent
                            ? "bg-amber-50/90 border-amber-400 ring-2 ring-amber-300"
                            : "border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/30 bg-white"
                        )}
                        title="Bấm để cấu hình, hoặc kéo thả vào vị trí bất kỳ trong Word"
                      >
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <div
                            className={cn(
                              "w-5.5 h-5.5 rounded flex items-center justify-center shrink-0 border",
                              isCurrent
                                ? "bg-amber-100 border-amber-300 text-amber-800"
                                : "bg-slate-50 border-slate-200 text-slate-600"
                            )}
                          >
                            <Icon className="h-3 w-3" />
                          </div>

                          <div className="min-w-0 flex-1 leading-tight">
                            <div className="flex items-center gap-1">
                              <span
                                className={cn(
                                  "font-mono font-bold text-[11px] px-1 py-0.2 rounded border truncate max-w-[110px]",
                                  isCurrent
                                    ? "bg-amber-200/90 text-amber-950 border-amber-400"
                                    : "bg-indigo-50 text-indigo-900 border-indigo-200"
                                )}
                              >
                                [{field.fieldKey}]
                              </span>
                              <span className="text-[9.5px] font-semibold text-slate-500 bg-slate-100 border border-slate-200 px-1 py-0.2 rounded shrink-0">
                                {getUserTableNumber(field) != null
                                  ? `Bảng ${getUserTableNumber(field)}`
                                  : typeof field.tableIndex === "number" && field.tableIndex >= 0
                                  ? `Bảng ${field.tableIndex + 1}`
                                  : `Dòng ${(field.paragraphIndex ?? 0) + 1}`}
                              </span>
                            </div>
                            <div className="flex items-center gap-1 text-[10.5px] text-gray-700 truncate mt-0.5">
                              <span className="font-medium truncate">{field.label || "Chưa đặt nhãn"}</span>
                              <span className="text-[9.5px] text-gray-400 shrink-0">({cfg.label})</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteMutation.mutate(field.id);
                            }}
                            disabled={deleteMutation.isPending}
                            className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-gray-400 hover:text-red-600 transition-all cursor-pointer"
                            title="Xóa biến này"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Docked vertical strip on right edge when collapsed */}
      {isSidebarCollapsed && !isFullscreen && (
        <aside
          onClick={() => setIsSidebarCollapsed(false)}
          className="fixed right-0 top-1/2 -translate-y-1/2 z-40 bg-white border-y border-l border-gray-300 rounded-l-xl shadow-lg flex flex-col items-center py-3 px-1.5 gap-2 transition-all hover:bg-slate-50 cursor-pointer group"
          title="Mở thanh cấu hình biến"
        >
          <PanelRightOpen className="h-4 w-4 text-[#21409A] group-hover:scale-110 transition-transform" />
          <div className="text-[10px] font-bold text-gray-700 [writing-mode:vertical-lr] tracking-wider py-1 select-none">
            CẤU HÌNH BIẾN ({draftFields.length})
          </div>
          {isSidebarLocked ? (
            <Lock className="h-3.5 w-3.5 text-amber-600" />
          ) : (
            <Unlock className="h-3.5 w-3.5 text-gray-400" />
          )}
        </aside>
      )}

      {/* Floating button to restore right sidebar when collapsed */}
      {isSidebarCollapsed && !isFullscreen && (
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(false)}
          className="fixed right-5 bottom-8 z-40 bg-[#21409A] hover:bg-blue-800 text-white font-medium text-xs px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border-2 border-white hover:scale-105 transition-all cursor-pointer"
          title="Mở thanh cấu hình biến"
        >
          <Settings2 className="h-4 w-4" />
          <span>Cấu hình biến</span>
          <span className="bg-sky-300 text-sky-950 font-mono text-[10px] font-bold px-1.5 py-0.2 rounded-full">
            {draftFields.length}
          </span>
          <ChevronLeft className="h-4 w-4" />
        </button>
      )}

      {/* ── Microsoft Word Right-Click Context Menu ── */}
      {contextMenu?.isOpen && (
        <div
          id="word-context-menu"
          style={{
            position: "fixed",
            left: `${contextMenu.x}px`,
            top: `${contextMenu.y}px`,
            zIndex: 9999,
          }}
          className="bg-white rounded-xl shadow-2xl border border-gray-200/90 text-xs text-gray-800 py-1.5 select-none w-72 max-w-[90vw] animate-in fade-in zoom-in-95 duration-100 divide-y divide-gray-100"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Mini Formatting Ribbon at top (Word right-click mini bar) */}
          <div className="px-2.5 py-1.5 flex items-center justify-between gap-1 bg-slate-50/90 rounded-t-lg">
            <select
              onChange={(e) => {
                handleSetFontFamily(e.target.value);
                setContextMenu(null);
              }}
              defaultValue="Times New Roman"
              className="h-6 text-[11px] rounded border border-gray-300 bg-white px-1 text-gray-700 font-medium max-w-[110px]"
              title="Phông chữ"
            >
              {WORD_FONTS.slice(0, 5).map((f) => (
                <option key={f.value} value={f.value}>
                  {f.label.split(" ")[0]}
                </option>
              ))}
            </select>

            <select
              onChange={(e) => {
                handleSetFontSize(e.target.value);
                setContextMenu(null);
              }}
              defaultValue="13pt"
              className="h-6 text-[11px] rounded border border-gray-300 bg-white px-1 text-gray-700 font-medium w-14"
              title="Cỡ chữ"
            >
              {WORD_FONT_SIZES.slice(2, 8).map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label.split(" ")[0]}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => {
                  execCommand("bold");
                  setContextMenu(null);
                }}
                className="h-6 w-6 flex items-center justify-center rounded hover:bg-gray-200 font-bold text-gray-700"
                title="In đậm"
              >
                <Bold className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  execCommand("italic");
                  setContextMenu(null);
                }}
                className="h-6 w-6 flex items-center justify-center rounded hover:bg-gray-200 italic text-gray-700"
                title="In nghiêng"
              >
                <Italic className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={() => {
                  execCommand("underline");
                  setContextMenu(null);
                }}
                className="h-6 w-6 flex items-center justify-center rounded hover:bg-gray-200 underline text-gray-700"
                title="Gạch chân"
              >
                <Underline className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Context Target Specific Actions */}
          {contextMenu.targetType === "TABLE" && (
            <div className="p-1.5 space-y-1">
              <div className="px-2 py-1 text-[11px] font-bold text-purple-900 bg-purple-50 rounded flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <TableIcon className="h-3.5 w-3.5 text-purple-600" />
                  Thao tác Bảng Word
                </span>
                <span className="text-[10px] text-purple-600 font-mono font-normal">
                  Ô hàng {(contextMenu.rowEl?.rowIndex ?? 0) + 1} • cột {(contextMenu.cellEl?.cellIndex ?? 0) + 1}
                </span>
              </div>

              <div className="space-y-0.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleInsertTableRowContext(contextMenu.cellEl, "ABOVE");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-purple-600" />
                  <span>Thêm dòng lên trên</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleInsertTableRowContext(contextMenu.cellEl, "BELOW");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-purple-600" />
                  <span>Thêm dòng xuống dưới</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleInsertTableColContext(contextMenu.cellEl, "LEFT");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-purple-600" />
                  <span>Thêm cột bên trái</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleInsertTableColContext(contextMenu.cellEl, "RIGHT");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-purple-600" />
                  <span>Thêm cột bên phải</span>
                </button>

                <div className="h-px bg-gray-100 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    handleAddVariableToCell(contextMenu.cellEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-indigo-50 hover:text-indigo-900 flex items-center gap-2 text-xs font-semibold text-indigo-700 transition-colors cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Gán biến cho ô này</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleExportTableExcel(contextMenu.tableEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Tải mẫu Excel (.xlsx) từ bảng này</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    handleImportExcelToTable(contextMenu.tableEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-emerald-50 hover:text-emerald-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Nhập dữ liệu từ file Excel</span>
                </button>

                <div className="h-px bg-gray-100 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    handleMoveTable(contextMenu.tableEl, "UP");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 text-sky-800 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <ArrowUp className="h-3.5 w-3.5 text-sky-600" />
                  <span>Di chuyển bảng lên trên</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleMoveTable(contextMenu.tableEl, "DOWN");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 text-sky-800 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <ArrowDown className="h-3.5 w-3.5 text-sky-600" />
                  <span>Di chuyển bảng xuống dưới</span>
                </button>

                <div className="h-px bg-gray-100 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    handleDeleteTableRowContext(contextMenu.cellEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  <span>Xóa dòng này</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteTableColContext(contextMenu.cellEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  <span>Xóa cột này</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDeleteWholeTableContext(contextMenu.tableEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-700 font-semibold flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-600" />
                  <span>Xóa toàn bộ bảng</span>
                </button>
              </div>
            </div>
          )}

          {/* Target is VARIABLE */}
          {contextMenu.targetType === "VARIABLE" && (
            <div className="p-1.5 space-y-1">
              <div className="px-2 py-1 text-[11px] font-bold text-indigo-900 bg-indigo-50 rounded flex items-center justify-between">
                <span className="flex items-center gap-1.5 truncate">
                  <Tag className="h-3.5 w-3.5 text-indigo-600" />
                  Biến: [{contextMenu.fieldKey}]
                </span>
              </div>

              <div className="space-y-0.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    if (contextMenu.fieldId) {
                      setActiveFieldId(contextMenu.fieldId);
                      setIsSidebarCollapsed(false);
                    }
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-amber-50 hover:text-amber-900 flex items-center gap-2 text-xs font-semibold text-amber-800 transition-colors cursor-pointer"
                >
                  <Settings2 className="h-3.5 w-3.5 text-amber-600" />
                  <span>Cấu hình chi tiết ở thanh bên</span>
                </button>

                <div className="px-2.5 pt-1.5 pb-0.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                  Đổi nhanh kiểu dữ liệu:
                </div>
                <div className="grid grid-cols-2 gap-1 px-1">
                  <button
                    type="button"
                    onClick={() => {
                      handleQuickChangeDataType(contextMenu.fieldId, "TEXT");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-slate-100 text-xs flex items-center gap-1 text-gray-700 cursor-pointer"
                  >
                    <Type className="h-3 w-3 text-blue-600" />
                    <span>Văn bản</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleQuickChangeDataType(contextMenu.fieldId, "NUMBER");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-slate-100 text-xs flex items-center gap-1 text-gray-700 cursor-pointer"
                  >
                    <Hash className="h-3 w-3 text-amber-600" />
                    <span>Số</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleQuickChangeDataType(contextMenu.fieldId, "DATE");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-slate-100 text-xs flex items-center gap-1 text-gray-700 cursor-pointer"
                  >
                    <Calendar className="h-3 w-3 text-amber-600" />
                    <span>Ngày</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleQuickChangeDataType(contextMenu.fieldId, "IMAGE");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-slate-100 text-xs flex items-center gap-1 text-gray-700 cursor-pointer"
                  >
                    <PenTool className="h-3 w-3 text-rose-600" />
                    <span>Chữ ký / Ảnh</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleQuickChangeDataType(contextMenu.fieldId, "TABLE");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-slate-100 text-xs flex items-center gap-1 text-gray-700 col-span-2 cursor-pointer"
                  >
                    <TableIcon className="h-3 w-3 text-purple-600" />
                    <span>Bảng dữ liệu</span>
                  </button>
                </div>

                <div className="h-px bg-gray-100 my-1" />

                {contextMenu.fieldId && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        handleMoveFieldLine(contextMenu.fieldId!, "UP");
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-2 text-xs text-gray-700 transition-colors cursor-pointer"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5 text-gray-500" />
                      <span>Di chuyển biến lên 1 dòng</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleMoveFieldLine(contextMenu.fieldId!, "DOWN");
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-2 text-xs text-gray-700 transition-colors cursor-pointer"
                    >
                      <ArrowUpDown className="h-3.5 w-3.5 text-gray-500" />
                      <span>Di chuyển biến xuống 1 dòng</span>
                    </button>

                    <div className="h-px bg-gray-100 my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        deleteMutation.mutate(contextMenu.fieldId!);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      <span>Xóa biến này</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Target is IMAGE */}
          {contextMenu.targetType === "IMAGE" && (
            <div className="p-1.5 space-y-1">
              <div className="px-2 py-1 text-[11px] font-bold text-sky-900 bg-sky-50 rounded flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <PenTool className="h-3.5 w-3.5 text-sky-600" />
                  Tùy chỉnh Hình ảnh & Chữ ký
                </span>
              </div>

              <div className="space-y-0.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    handleSetImageSize(contextMenu.imageEl, "85px", "113px");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 hover:text-sky-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <span>📐 Đặt kích thước chuẩn 3×4 cm</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSetImageSize(contextMenu.imageEl, "113px", "170px");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 hover:text-sky-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <span>📐 Đặt kích thước chuẩn 4×6 cm</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleSetImageSize(contextMenu.imageEl, "auto", "auto");
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 hover:text-sky-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <span>📐 Đặt kích thước Tự động (Auto)</span>
                </button>

                <div className="h-px bg-gray-100 my-1" />

                <button
                  type="button"
                  onClick={() => {
                    handleConvertImageToSignatureVar(contextMenu.imageEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-indigo-50 hover:text-indigo-900 flex items-center gap-2 text-xs font-semibold text-indigo-700 transition-colors cursor-pointer"
                >
                  <Tag className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Gán biến Chữ ký số cho ảnh này</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    contextMenu.imageEl?.remove();
                    setContextMenu(null);
                    toast.success("Đã xóa hình ảnh");
                    updateDocStats();
                    triggerDebouncedAutoSave();
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  <span>Xóa ảnh này</span>
                </button>
              </div>
            </div>
          )}

          {/* Target is TEXT or generic document */}
          {contextMenu.targetType === "TEXT" && (
            <div className="p-1.5 space-y-1">
              {contextMenu.selectedText ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleCreateVariableFromContext(contextMenu.selectedText!);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-900 flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-indigo-700 shrink-0" />
                    <span className="truncate">Tạo biến từ "{contextMenu.selectedText.slice(0, 18)}..."</span>
                  </button>

                  <div className="h-px bg-gray-100 my-1" />

                  <button
                    type="button"
                    onClick={() => {
                      document.execCommand("copy");
                      setContextMenu(null);
                      toast.info("Đã sao chép vào bộ nhớ đệm");
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-2 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Copy className="h-3.5 w-3.5 text-gray-500" />
                    <span>Sao chép (Copy)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      document.execCommand("cut");
                      setContextMenu(null);
                      toast.info("Đã cắt đoạn văn bản");
                      updateDocStats();
                      triggerDebouncedAutoSave();
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-2 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Scissors className="h-3.5 w-3.5 text-gray-500" />
                    <span>Cắt (Cut)</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      handleInsertVariableAtCaret();
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-900 flex items-center gap-2 text-xs font-bold transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-indigo-700 shrink-0" />
                    <span>Chèn biến tại con trỏ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTableGridPicker(true);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 text-purple-900 flex items-center gap-2 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <TableIcon className="h-3.5 w-3.5 text-purple-600 shrink-0" />
                    <span>Chèn bảng Word (chọn số dòng/cột)</span>
                  </button>
                </>
              )}

              <div className="h-px bg-gray-100 my-1" />

              {/* Alignments */}
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-[11px] text-gray-500">Căn lề:</span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      execCommand("justifyLeft");
                      setContextMenu(null);
                    }}
                    className="p-1 hover:bg-gray-100 rounded text-gray-700 cursor-pointer"
                    title="Căn trái"
                  >
                    <AlignLeft className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      execCommand("justifyCenter");
                      setContextMenu(null);
                    }}
                    className="p-1 hover:bg-gray-100 rounded text-gray-700 cursor-pointer"
                    title="Căn giữa"
                  >
                    <AlignCenter className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      execCommand("justifyRight");
                      setContextMenu(null);
                    }}
                    className="p-1 hover:bg-gray-100 rounded text-gray-700 cursor-pointer"
                    title="Căn phải"
                  >
                    <AlignRight className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      execCommand("justifyFull");
                      setContextMenu(null);
                    }}
                    className="p-1 hover:bg-gray-100 rounded text-gray-700 cursor-pointer"
                    title="Căn đều hai bên"
                  >
                    <AlignJustify className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Test Document Generation Modal ── */}
      <Dialog open={testFormOpen} onOpenChange={setTestFormOpen}>
        <DialogContent className="sm:max-w-3xl max-h-[85vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          <DialogHeader className="p-5 border-b shrink-0 bg-white sticky top-0 z-10">
            <DialogTitle className="text-lg font-bold text-[#21409A] flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Thử nghiệm Form & Xuất tài liệu
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-500">
              Form nhập liệu tự động sinh dựa trên các trường biến đã cấu hình cho mẫu "{templateData?.name}"
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 p-5 overflow-y-auto flex-1 min-h-0">
            {(() => {
              const testNormalFields: TemplateFieldResponse[] = [];
              const testTableMap = new Map<number, TemplateFieldResponse[]>();

              draftFields.forEach((field) => {
                if (typeof field.tableIndex === "number" && field.tableIndex >= 0) {
                  if (!testTableMap.has(field.tableIndex)) {
                    testTableMap.set(field.tableIndex, []);
                  }
                  testTableMap.get(field.tableIndex)!.push(field);
                } else if (field.dataType === "TABLE") {
                  const fakeIdx = field.tableIndex ?? 999;
                  if (!testTableMap.has(fakeIdx)) {
                    testTableMap.set(fakeIdx, []);
                  }
                  testTableMap.get(fakeIdx)!.push(field);
                } else {
                  testNormalFields.push(field);
                }
              });

              const testSortedIndices = Array.from(testTableMap.keys()).sort((a, b) => a - b);
              const testTableGroups = testSortedIndices.map((tIdx, idx) => {
                const userNum = idx + 1;
                const fields = testTableMap.get(tIdx)!;

                let cols: TableColumnItem[] = [];
                if (fields.length === 1 && fields[0].dataType === "TABLE" && fields[0].tableColumns) {
                  try {
                    const parsed = JSON.parse(fields[0].tableColumns);
                    if (Array.isArray(parsed) && parsed.length > 0) cols = parsed;
                  } catch {}
                } else {
                  cols = fields.map((f, fIdx) => ({
                    key: f.fieldKey,
                    label: f.label || `Cột ${userNum}.${fIdx + 1}`,
                  }));
                  cols.sort((a, b) => {
                    const mA = a.key.match(/_(\d+)$/);
                    const mB = b.key.match(/_(\d+)$/);
                    if (mA && mB) return parseInt(mA[1], 10) - parseInt(mB[1], 10);
                    return a.key.localeCompare(b.key);
                  });
                }

                return {
                  tableIndex: tIdx,
                  userTableNumber: userNum,
                  tableName: `Bảng ${userNum}`,
                  columns: cols,
                };
              });

              return (
                <>
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        const sample: Record<string, string> = {
                          ho_ten: "Nguyễn Văn A",
                          don_vi: "Khoa Công nghệ Thông tin",
                          nam_hoc: "2024-2025",
                          ten_sang_kien: "Hệ thống quản lý sáng kiến trực tuyến IUH",
                          mo_ta: "Áp dụng công nghệ số hóa quy trình thẩm định sáng kiến toàn trường.",
                          ngay_nop: format(new Date(), "yyyy-MM-dd"),
                        };
                        testNormalFields.forEach((f) => {
                          if (f.dataType === "DATE") {
                            sample[f.fieldKey] = format(new Date(), "yyyy-MM-dd");
                          } else if (f.dataType === "NUMBER") {
                            sample[f.fieldKey] = "50000000";
                          } else if (f.dataType === "IMAGE") {
                            sample[f.fieldKey] =
                              "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'><path d='M20,80 Q50,20 90,60 T160,50 T220,70' fill='none' stroke='%2321409A' stroke-width='4'/><text x='30' y='105' font-family='serif' font-size='14' font-style='italic' fill='%231e3a8a'>Nguyễn Văn A (Đã ký điện tử)</text></svg>";
                          } else if (!sample[f.fieldKey]) {
                            sample[f.fieldKey] = `Dữ liệu mẫu cho ${f.label}`;
                          }
                        });

                        testTableGroups.forEach((tg) => {
                          const r1: Record<string, string> = {};
                          const r2: Record<string, string> = {};
                          tg.columns.forEach((c) => {
                            r1[c.key] = `Dữ liệu mẫu 1 (${c.label})`;
                            r2[c.key] = `Dữ liệu mẫu 2 (${c.label})`;
                          });
                          const json = JSON.stringify([r1, r2]);
                          sample[`table_${tg.tableIndex}`] = json;
                          sample[`bang_${tg.userTableNumber}`] = json;
                          sample[`table_${tg.userTableNumber}`] = json;
                        });

                        setTestFormData((prev) => ({ ...prev, ...sample }));
                        toast.info("Đã nạp dữ liệu mẫu thử nghiệm (kèm bảng dữ liệu)");
                      }}
                      className="h-7 text-xs text-[#21409A] hover:bg-blue-50 cursor-pointer"
                    >
                      <Sparkles className="h-3 w-3 mr-1 text-amber-500" />
                      Nạp dữ liệu mẫu nhanh
                    </Button>
                  </div>

                  {draftFields.length === 0 ? (
                    <div className="py-8 text-center text-xs text-gray-400">
                      Chưa có trường nào được cấu hình trong template này.
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {/* Normal scalar fields */}
                      {testNormalFields.map((field) => (
                        <div key={field.id} className="space-y-1">
                          <Label className="text-xs font-semibold text-gray-700 flex items-center justify-between">
                            <span>{field.label}</span>
                            <span className="font-mono text-[10px] text-sky-600 bg-sky-50 px-1 rounded">
                              [{field.fieldKey}]
                            </span>
                          </Label>
                          {field.dataType === "DATE" ? (
                            <Input
                              type="date"
                              value={testFormData[field.fieldKey] || ""}
                              onChange={(e) =>
                                setTestFormData({ ...testFormData, [field.fieldKey]: e.target.value })
                              }
                              className="bg-white text-xs h-9"
                            />
                          ) : field.dataType === "NUMBER" ? (
                            <Input
                              type="number"
                              placeholder="Nhập số..."
                              value={testFormData[field.fieldKey] || ""}
                              onChange={(e) =>
                                setTestFormData({ ...testFormData, [field.fieldKey]: e.target.value })
                              }
                              className="bg-white text-xs h-9 font-mono"
                            />
                          ) : field.dataType === "IMAGE" ? (
                            <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-2.5 space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-gray-600 font-medium">Chữ ký số (chuẩn 3×4 cm)</span>
                                {testFormData[field.fieldKey] ? (
                                  <span className="text-emerald-600 font-semibold text-[11px] flex items-center gap-1">
                                    <CheckCircle className="h-3 w-3" /> Đã nạp chữ ký
                                  </span>
                                ) : (
                                  <span className="text-amber-600 text-[11px]">Chưa có ảnh chữ ký</span>
                                )}
                              </div>
                              {testFormData[field.fieldKey] && (
                                <div className="flex items-center justify-center p-2 bg-white rounded-md border border-gray-200">
                                  <img
                                    src={testFormData[field.fieldKey]}
                                    alt="Signature"
                                    className="max-h-16 object-contain border border-dashed border-sky-300 p-1 rounded bg-gray-50"
                                  />
                                </div>
                              )}
                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  className="text-xs h-7.5 bg-white border-sky-300 hover:bg-sky-50 text-[#21409A]"
                                  onClick={() => {
                                    const input = document.createElement("input");
                                    input.type = "file";
                                    input.accept = "image/*";
                                    input.onchange = (e) => {
                                      const file = (e.target as HTMLInputElement).files?.[0];
                                      if (file) {
                                        const reader = new FileReader();
                                        reader.onload = () => {
                                          setTestFormData((prev) => ({
                                            ...prev,
                                            [field.fieldKey]: reader.result as string,
                                          }));
                                          toast.success("Đã tải chữ ký thành công");
                                        };
                                        reader.readAsDataURL(file);
                                      }
                                    };
                                    input.click();
                                  }}
                                >
                                  <PenTool className="h-3 w-3 mr-1" />
                                  Tải file ảnh chữ ký
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-xs h-7.5 text-gray-500 hover:text-gray-700"
                                  onClick={() => {
                                    setTestFormData((prev) => ({
                                      ...prev,
                                      [field.fieldKey]:
                                        "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='240' height='120' viewBox='0 0 240 120'><path d='M20,80 Q50,20 90,60 T160,50 T220,70' fill='none' stroke='%2321409A' stroke-width='4'/><text x='30' y='105' font-family='serif' font-size='14' font-style='italic' fill='%231e3a8a'>Nguyễn Văn A (Đã ký điện tử)</text></svg>",
                                    }));
                                    toast.info("Đã dùng chữ ký mẫu");
                                  }}
                                >
                                  Dùng mẫu
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <Input
                              value={testFormData[field.fieldKey] || ""}
                              onChange={(e) =>
                                setTestFormData({ ...testFormData, [field.fieldKey]: e.target.value })
                              }
                              placeholder={`Nhập ${field.label.toLowerCase()}...`}
                              className="bg-white text-xs h-9"
                            />
                          )}
                        </div>
                      ))}

                      {/* Grouped Tables with Excel Import/Export */}
                      {testTableGroups.map((tg) => (
                        <div key={tg.tableIndex} className="pt-1">
                          <TestFormTableEditor
                            tableGroup={tg}
                            value={
                              testFormData[`table_${tg.tableIndex}`] ||
                              testFormData[`bang_${tg.userTableNumber}`] ||
                              ""
                            }
                            onChange={(val) =>
                              setTestFormData((prev) => ({
                                ...prev,
                                [`table_${tg.tableIndex}`]: val,
                                [`bang_${tg.userTableNumber}`]: val,
                                [`table_${tg.userTableNumber}`]: val,
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </>
              );
            })()}

            {/* Generated results download links */}
            {(generatedDocxUrl || generatedPdfUrl) && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
                <p className="text-xs font-bold text-emerald-800 flex items-center gap-1.5">
                  <CheckCircle className="h-4 w-4 text-emerald-600" />
                  Tài liệu đã xuất thành công! Bạn có thể tải về để kiểm tra:
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {generatedDocxUrl && (
                    <Button
                      size="sm"
                      onClick={() => window.open(generatedDocxUrl, "_blank")}
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs h-8 gap-1.5"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Tải file Word (.docx)
                    </Button>
                  )}
                  {generatedPdfUrl && (
                    <Button
                      size="sm"
                      onClick={() => window.open(generatedPdfUrl, "_blank")}
                      className="bg-rose-600 hover:bg-rose-700 text-white text-xs h-8 gap-1.5"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      Tải file PDF (.pdf)
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="p-4 border-t bg-gray-50 flex items-center justify-end gap-2 shrink-0">
            <Button variant="outline" size="sm" onClick={() => setTestFormOpen(false)} className="whitespace-nowrap shrink-0">
              Đóng
            </Button>
            <Button
              size="sm"
              disabled={isGeneratingTest || draftFields.length === 0}
              onClick={async () => {
                setIsGeneratingTest(true);
                try {
                  if (previewRef.current && templateId) {
                    try {
                      await syncDomParagraphsAndFieldPositions(true);
                      await formTemplateApi.saveWordContent(templateId, previewRef.current.innerHTML);
                    } catch (e) {
                      console.warn("Auto-save Word content before test form generation:", e);
                    }
                  }

                  // Build payload with multi-row table data
                  const payload: Record<string, any> = { ...testFormData };
                  const testTableMap = new Map<number, TemplateFieldResponse[]>();
                  draftFields.forEach((f) => {
                    if (typeof f.tableIndex === "number" && f.tableIndex >= 0) {
                      if (!testTableMap.has(f.tableIndex)) testTableMap.set(f.tableIndex, []);
                      testTableMap.get(f.tableIndex)!.push(f);
                    }
                  });

                  const sortedTIndices = Array.from(testTableMap.keys()).sort((a, b) => a - b);
                  sortedTIndices.forEach((tIdx, idx) => {
                    const userNum = idx + 1;
                    const jsonStr = testFormData[`table_${tIdx}`] || testFormData[`bang_${userNum}`];
                    let rows: any[] = [];
                    try {
                      if (jsonStr) rows = JSON.parse(jsonStr);
                    } catch {}
                    if (Array.isArray(rows) && rows.length > 0) {
                      payload[`table_${tIdx}`] = rows;
                      payload[`bang_${userNum}`] = rows;
                      payload[`table_${userNum}`] = rows;
                      const cols = testTableMap.get(tIdx)!;
                      cols.forEach((col) => {
                        if (!payload[col.fieldKey]) {
                          payload[col.fieldKey] = rows[0]?.[col.fieldKey] || "";
                        }
                      });
                    }
                  });

                  const res = await formTemplateApi.generateV2(templateId!, payload);
                  const result = res.data?.result;
                  if (result?.docxPresignedUrl) {
                    setGeneratedDocxUrl(result.docxPresignedUrl);
                  }
                  if (result?.pdfPresignedUrl) {
                    setGeneratedPdfUrl(result.pdfPresignedUrl);
                  }
                  toast.success("Tạo tài liệu thử nghiệm thành công!");
                  if (result?.docxPresignedUrl) {
                    window.open(result.docxPresignedUrl, "_blank");
                  }
                } catch (err: any) {
                  toast.error(err?.response?.data?.message || err?.message || "Tạo tài liệu thử nghiệm thất bại!");
                } finally {
                  setIsGeneratingTest(false);
                }
              }}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white font-medium gap-1.5 whitespace-nowrap shrink-0"
            >
              {isGeneratingTest && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <FileDown className="h-3.5 w-3.5" />
              Tạo & Tải tài liệu đã điền
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Delete Template & File Dialog */}
      <Dialog open={showDeleteTemplateModal} onOpenChange={setShowDeleteTemplateModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-rose-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-rose-600 shrink-0" />
              Xác nhận xóa cấu hình & File biểu mẫu
            </DialogTitle>
            <DialogDescription className="text-xs text-gray-600 mt-2 space-y-2">
              <p>
                Bạn có chắc chắn muốn xóa cấu hình và file của biểu mẫu{" "}
                <strong className="text-gray-900">{templateData?.name || "này"}</strong>?
              </p>
              <p className="text-rose-600 font-semibold bg-rose-50 border border-rose-200 p-2.5 rounded-lg">
                ⚠️ Biểu mẫu sẽ mất đi file hiện tại. Bạn sẽ bắt buộc phải tải lên file Word mới để tiến hành cấu hình lại.
              </p>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0 mt-4">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowDeleteTemplateModal(false)}
              disabled={isDeletingTemplate}
            >
              Hủy
            </Button>
            <Button
              size="sm"
              className="bg-rose-600 hover:bg-rose-700 text-white font-medium gap-1.5"
              onClick={handleDeleteTemplateAndFile}
              disabled={isDeletingTemplate}
            >
              {isDeletingTemplate && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Xác nhận xóa cấu hình & File
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <style>{`
        .docx-preview {
          caret-color: #21409A !important;
          min-height: 1056px !important;
          height: auto !important;
          background-color: #ffffff !important;
          background: #ffffff !important;
          font-family: 'Times New Roman', Times, serif !important;
          font-size: 13pt !important;
          line-height: 1.5 !important;
          color: #111827 !important;
        }
        .docx-preview:focus {
          outline: none !important;
        }
        .docx-preview .docx-runs-preview {
          min-height: 100% !important;
          height: auto !important;
          background-color: #ffffff !important;
          background: #ffffff !important;
          font-family: 'Times New Roman', Times, serif !important;
          font-size: 13pt !important;
          line-height: 1.5 !important;
          color: #111827 !important;
        }
        .docx-preview p.docx-para {
          margin-bottom: 0.4em;
          line-height: 1.5;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
        }
        .docx-preview .docx-heading-1 { font-size: 1.45rem !important; font-weight: 700 !important; color: #1e3a8a !important; margin-top: 1.2rem !important; margin-bottom: 0.5rem !important; font-family: 'Times New Roman', Times, serif; }
        .docx-preview .docx-heading-2 { font-size: 1.25rem !important; font-weight: 700 !important; color: #1e40af !important; margin-top: 1rem !important; margin-bottom: 0.35rem !important; font-family: 'Times New Roman', Times, serif; }
        .docx-preview .docx-heading-3 { font-size: 1.1rem !important; font-weight: 600 !important; color: #1e3a8a !important; margin-top: 0.75rem !important; margin-bottom: 0.25rem !important; font-family: 'Times New Roman', Times, serif; }
        .docx-preview span[data-r] { cursor: text; border-radius: 2px; }
        .docx-preview span[data-r]:hover { background: rgba(14,165,233,0.08); }
        /* Borderless tables (Header Quốc hiệu, Chữ ký...) */
        .docx-preview table.docx-table-borderless,
        .docx-preview table[data-borderless="true"],
        .docx-preview table.docx-table-borderless td,
        .docx-preview table[data-borderless="true"] td,
        .docx-preview table.docx-table-borderless th,
        .docx-preview table[data-borderless="true"] th {
          border: none !important;
          background-color: transparent !important;
        }

        /* Bordered Data tables */
        .docx-preview table.docx-table-bordered,
        .docx-preview table.custom-user-table,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) {
          border-collapse: collapse !important;
          width: 100% !important;
          margin: 1.2em 0 !important;
          border: 1px solid #000000 !important;
          font-family: 'Times New Roman', Times, serif !important;
          font-size: 13pt !important;
        }
        .docx-preview table.docx-table-bordered th,
        .docx-preview table.custom-user-table th,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) th {
          border: 1px solid #000000 !important;
          background-color: #f1f5f9;
          color: #000000;
          font-weight: 700;
          padding: 8px 10px;
          font-size: 13pt !important;
          font-family: 'Times New Roman', Times, serif !important;
          text-align: center;
        }
        .docx-preview table.docx-table-bordered td,
        .docx-preview table.custom-user-table td,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) td {
          border: 1px solid #000000 !important;
          padding: 7px 10px;
          font-size: 13pt !important;
          font-family: 'Times New Roman', Times, serif !important;
        }
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) tr:hover td {
          background-color: rgba(241, 245, 249, 0.45);
        }
        .docx-preview span[data-cell] { cursor: pointer; display: block; }
        .docx-preview span[data-cell]:hover { background: rgba(14,165,233,0.12); }
        .docx-preview .template-variable-badge:not(.template-variable-badge-image),
        .template-variable-badge:not(.template-variable-badge-image),
        span[data-field-id]:not(.template-variable-badge-image) {
          display: inline-flex !important;
          flex-direction: row !important;
          align-items: center !important;
          justify-content: flex-start !important;
          width: auto !important;
          width: max-content !important;
          max-width: max-content !important;
          min-width: 0 !important;
          flex: 0 0 auto !important;
          flex-grow: 0 !important;
          flex-shrink: 0 !important;
          height: auto !important;
          min-height: 18px !important;
          max-height: 22px !important;
          vertical-align: baseline !important;
          margin: 0 1.5px !important;
          padding: 0 4px !important;
          user-select: none !important;
          white-space: nowrap !important;
          box-sizing: border-box !important;
          text-align: left !important;
          text-justify: none !important;
          letter-spacing: -0.01em !important;
          word-spacing: 0 !important;
          line-height: normal !important;
          position: relative !important;
          cursor: grab !important;
          gap: 2.5px !important;
          transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease !important;
        }
        .docx-preview .template-variable-badge:not(.template-variable-badge-image) > span,
        .template-variable-badge:not(.template-variable-badge-image) > span,
        span[data-field-id]:not(.template-variable-badge-image) > span {
          display: inline-flex !important;
          align-items: center !important;
          flex: 0 0 auto !important;
          flex-grow: 0 !important;
          flex-shrink: 0 !important;
          width: auto !important;
          max-width: none !important;
          text-align: left !important;
          text-justify: none !important;
          white-space: nowrap !important;
          letter-spacing: normal !important;
          word-spacing: normal !important;
          margin: 0 !important;
          padding: 0 !important;
        }
        .docx-preview .template-variable-badge:not(:hover) .badge-actions,
        .template-variable-badge:not(:hover) .badge-actions {
          display: none !important;
        }
        .docx-preview .template-variable-badge:hover .badge-actions,
        .template-variable-badge:hover .badge-actions {
          display: inline-flex !important;
          align-items: center !important;
          margin-left: 2px !important;
          vertical-align: middle !important;
        }
        .docx-preview .template-variable-badge .badge-actions button,
        .template-variable-badge .badge-actions button {
          line-height: 1 !important;
          padding: 0 2px !important;
          font-size: 8px !important;
        }
        .docx-preview .template-variable-badge:active,
        .template-variable-badge:active {
          cursor: grabbing !important;
        }
        .docx-preview .template-variable-badge:hover,
        .template-variable-badge:hover {
          transform: translateY(-1px);
        }
        .word-drag-indicator {
          display: inline-block !important;
          width: 2.5px !important;
          min-width: 2.5px !important;
          height: 1.25em !important;
          background-color: #2563eb !important;
          box-shadow: 0 0 6px rgba(37, 99, 235, 0.7) !important;
          vertical-align: middle !important;
          margin: 0 3px !important;
          border-radius: 1px !important;
          pointer-events: none !important;
          position: relative !important;
          animation: wordCaretBlink 0.6s infinite alternate !important;
          z-index: 50 !important;
        }
        .word-drag-indicator::before {
          content: "▼";
          position: absolute;
          top: -9px;
          left: -3px;
          font-size: 7px;
          color: #2563eb;
          line-height: 1;
        }
        .word-drag-indicator::after {
          content: "▲";
          position: absolute;
          bottom: -9px;
          left: -3px;
          font-size: 7px;
          color: #2563eb;
          line-height: 1;
        }
        @keyframes wordCaretBlink {
          from { opacity: 1; }
          to { opacity: 0.35; }
        }
      `}</style>
    </div>
  );
}
