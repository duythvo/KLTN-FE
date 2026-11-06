import { applyFloatingTextPosition, isStandaloneTextVariable, readFloatingTextFieldConfig } from "../utils/floatingTextVariables";
import { inferSignatureCellAnchor, resolveSignatureAnchor, signatureParagraphs } from "../utils/signatureAnchors";
import {
  pxToPt,
  ptToPx,
  PAGE_STRIDE_PX,
  getPageForDocTop,
} from "../utils/imageDragGeometry";
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useParams, useNavigate, useSearchParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/formTemplates/api";
import { generateSampleSignatureBlob } from "../utils/signatureUtils";
import { useTemplateEditorStore } from "@/store/templateEditorStore";
import type {
  TemplateFieldResponse,
  TemplateFieldDataType,
  WordWrapMode,
} from "@/services/templateField.types";
import {
  WordWrapOptionsMenu,
  WordWrapModeIcon,
  WordLayoutOptionsButtonIcon,
  WORD_WRAP_OPTIONS,
} from "./WordWrapOptionsMenu";
import { SignatureSizeDialog } from "./SignatureSizeDialog";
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
  FilePlus,
  FileMinus,
  Columns,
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
  Tag,
  Paperclip,
  ArrowUpDown,
  Save,
  Lock,
  Unlock,
  Search,
  Upload,
  Download,
  Copy,
  Scissors,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Image as ImageIcon,
  Move,
  FileSignature,
  Square,
  BookmarkPlus,
  Split,
  Combine,
  Eraser,
  Grid,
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
  IMAGE:  { icon: ImageIcon, label: "Chữ ký", color: "text-emerald-700", bg: "bg-emerald-50 border-emerald-300" },
  FILE:   { icon: Paperclip, label: "Tệp đính kèm", color: "text-amber-700", bg: "bg-amber-50 border-amber-300" },
};

const SMART_PRESETS = [
  { key: "user_full_name", label: "Họ và tên tác giả", dataType: "TEXT" as DataType },
  { key: "user_department", label: "Nơi công tác (Khoa/Viện)", dataType: "TEXT" as DataType },
  { key: "user_title", label: "Chức danh / Chức vụ", dataType: "TEXT" as DataType },
  { key: "user_dob", label: "Ngày tháng năm sinh", dataType: "TEXT" as DataType },
  { key: "user_qualification", label: "Trình độ chuyên môn", dataType: "TEXT" as DataType },
  { key: "user_email", label: "Email liên hệ", dataType: "TEXT" as DataType },
  { key: "nam_hoc", label: "Năm học hiện tại", dataType: "TEXT" as DataType },
  { key: "chu_ky_so", label: "Chữ ký số cá nhân", dataType: "IMAGE" as DataType },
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

// Helper lấy danh sách các đoạn văn con đại diện cho các dòng văn bản bên trong một ô bảng (td/th)
function getCellParagraphs(cell: HTMLElement): HTMLElement[] {
  if (!cell) return [];
  const rawList = Array.from(
    cell.querySelectorAll(":scope > div[data-p], :scope > span > div[data-p], div[data-p], p, .docx-para")
  ) as HTMLElement[];
  return rawList.filter((el) => {
    if (el.classList.contains("sig-drop-slot-preview")) return false;
    if (el.classList.contains("sig-badge-container")) return false;
    return !rawList.some((parent) => parent !== el && parent.contains(el));
  });
}

// Helper nhận diện đoạn văn thuộc khối ghi chú ký tên (Signer Footer Block) ở dưới cùng ô bảng
// e.g. "(Ký ghi rõ họ tên)", "(hoặc đồng tác giả, trưởng nhóm)", "(Ký, đóng dấu và ghi rõ họ tên)", "(\n Ký ghi rõ họ tên\n )"
function isSignerNameParagraph(el: HTMLElement | null | undefined): boolean {
  if (!el) return false;
  const rawText = (el.textContent || "").trim();
  const text = rawText
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .trim();
  if (!text) return false;
  return (
    text.includes("ghi ro ho ten") ||
    text.includes("ky va ghi ro") ||
    text.includes("ky, ghi ro") ||
    text.includes("ky va dong dau") ||
    text.includes("ky ten") ||
    text.includes("dong dau") ||
    (text.startsWith("(") && text.includes("ky")) ||
    text === "(" ||
    text === ")" ||
    text === "ky" ||
    text === "(ky)"
  );
}

// Helper tìm điểm chèn cho chữ ký trong ô bảng: Luôn nằm TRƯỚC khối ký tên để (Ký ghi rõ họ tên) luôn ở DƯỚI CÙNG
function findSignatureInsertionPoint(cell: HTMLElement): {
  referenceNode: HTMLElement | null;
  cellParas: HTMLElement[];
  pIdx: number;
} {
  const cellParas = getCellParagraphs(cell);
  if (cellParas.length === 0) {
    return { referenceNode: null, cellParas: [], pIdx: 0 };
  }

  // Quét tìm đoạn văn bắt đầu khối ký tên (Signer Footer Block)
  // Bỏ qua index = 0 vì đoạn đầu tiên là tiêu đề chức vụ/vai trò (Xác nhận của đơn vị, Tác giả...)
  let signerBlockStartIndex = -1;
  for (let i = 1; i < cellParas.length; i++) {
    if (isSignerNameParagraph(cellParas[i])) {
      signerBlockStartIndex = i;
      break;
    }
  }

  // Nếu không tìm thấy từ i = 1, kiểm tra từ i = 0 (trường hợp ô chỉ có dòng ký tên)
  if (signerBlockStartIndex === -1) {
    for (let i = 0; i < cellParas.length; i++) {
      if (isSignerNameParagraph(cellParas[i])) {
        signerBlockStartIndex = i;
        break;
      }
    }
  }

  if (signerBlockStartIndex !== -1) {
    return {
      referenceNode: cellParas[signerBlockStartIndex],
      cellParas,
      pIdx: signerBlockStartIndex,
    };
  }

  // Nếu không có từ khóa ký tên: chèn sau đoạn có chữ cuối cùng
  let lastNonEmptyIndex = -1;
  for (let i = cellParas.length - 1; i >= 0; i--) {
    if ((cellParas[i].textContent || "").trim().length > 0) {
      lastNonEmptyIndex = i;
      break;
    }
  }
  if (lastNonEmptyIndex >= 0 && lastNonEmptyIndex < cellParas.length - 1) {
    return {
      referenceNode: cellParas[lastNonEmptyIndex + 1],
      cellParas,
      pIdx: lastNonEmptyIndex + 1,
    };
  }

  return { referenceNode: null, cellParas, pIdx: cellParas.length };
}

// Helper định vị và gán badge chữ ký vào CHÍNH GIỮA ô bảng, trên dòng (Ký ghi rõ họ tên)
function placeSignatureBadgeInCell(
  cell: HTMLElement,
  badgeEl: HTMLElement,
  fieldId?: string
): { sigPara: HTMLElement; pIdx: number } {
  // Dọn sạch mọi container chữ ký rỗng còn sót trong ô
  cell.querySelectorAll(".sig-badge-container").forEach((cont) => {
    if (cont !== badgeEl.parentElement && (!cont.children.length || !cont.querySelector(".template-variable-badge"))) {
      cont.remove();
    }
  });

  const { referenceNode, cellParas, pIdx } = findSignatureInsertionPoint(cell);

  // Dọn dẹp sigPara cũ nếu badge đang được di chuyển từ nơi khác tới
  const oldParent = badgeEl.parentElement;
  if (oldParent && oldParent.classList.contains("sig-badge-container") && oldParent.children.length <= 1) {
    oldParent.remove();
  }

  let sigPara: HTMLElement | null = null;
  if (fieldId) {
    sigPara = cell.querySelector(`.sig-badge-container[data-field-id="${fieldId}"]`) as HTMLElement | null;
  }

  if (!sigPara) {
    sigPara = document.createElement("div");
    sigPara.className = "docx-para sig-badge-container";
    if (fieldId) sigPara.setAttribute("data-field-id", fieldId);
    sigPara.style.display = "flex";
    sigPara.style.justifyContent = "center";
    sigPara.style.alignItems = "center";
    sigPara.style.width = "100%";
    sigPara.style.margin = "8px auto";
    sigPara.style.textAlign = "center";
  }

  if (referenceNode) {
    if (sigPara.nextSibling !== referenceNode) {
      referenceNode.parentNode?.insertBefore(sigPara, referenceNode);
    }
  } else {
    if (sigPara.parentElement !== cell) {
      cell.appendChild(sigPara);
    }
  }

  if (badgeEl.parentElement !== sigPara) {
    sigPara.appendChild(badgeEl);
  }

  // Thu gọn các đoạn văn trống thừa nằm giữa tiêu đề và referenceNode để chữ ký nằm cân đối ở chính giữa
  cellParas.forEach((p) => {
    if (p === referenceNode || p.contains(referenceNode) || referenceNode?.contains(p)) return;
    if (p === sigPara || p.contains(sigPara)) return;
    const txt = (p.textContent || "").replace(/\u00a0/g, " ").trim();
    if (!txt) {
      p.setAttribute("data-sig-empty-spacer", "true");
      p.style.display = "none";
    }
  });

  // Đảm bảo khối footer ký tên (Ký ghi rõ họ tên) LUÔN NẰM DƯỚI CÙNG của ô!
  // Xóa các paragraph trống rỗng nằm sau referenceNode
  if (referenceNode) {
    let nextNode = referenceNode.nextElementSibling;
    while (nextNode) {
      const cur = nextNode;
      nextNode = nextNode.nextElementSibling;
      if (!cur.querySelector(".template-variable-badge") && !(cur.textContent || "").replace(/\u00a0/g, " ").trim()) {
        cur.remove();
      }
    }
  }

  badgeEl.setAttribute("data-wrap-mode", "inline");
  badgeEl.setAttribute("draggable", "false");
  badgeEl.removeAttribute("data-left");
  badgeEl.removeAttribute("data-top");
  badgeEl.style.position = "relative";
  badgeEl.style.left = "";
  badgeEl.style.top = "";
  badgeEl.style.margin = "2px auto";
  badgeEl.style.display = "inline-flex";

  return { sigPara, pIdx };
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
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-2xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
          <span>{tableGroup ? tableGroup.tableName : "Bảng dữ liệu"}</span>
          <span className="text-[11px] font-normal text-slate-500">
            ({rows.length} dòng × {columns.length} cột)
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0 flex-nowrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportExcelTemplate}
            className="h-7 px-2 text-xs bg-white border-slate-200 text-slate-700 hover:bg-slate-50 font-medium gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-2xs"
            title="Tải file mẫu Excel (.xlsx)"
          >
            <Download className="h-3 w-3 text-slate-500" />
            Tải mẫu Excel
          </Button>

          <label className="h-7 px-2 text-xs bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 font-medium rounded-md flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 shadow-2xs">
            <Upload className="h-3 w-3 text-emerald-600" />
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
            className="h-7 px-2 text-xs bg-blue-50/60 border-blue-200 hover:bg-blue-100/70 text-[#21409A] font-medium gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="h-3 w-3 text-[#21409A]" />
            Thêm dòng
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white max-h-56 overflow-y-auto custom-scrollbar">
        <table className="w-full text-xs text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold sticky top-0 z-10">
              <th className="py-2 px-2.5 w-10 text-center border-r border-slate-200 text-slate-600">STT</th>
              {columns.map((col, idx) => (
                <th key={col.key || idx} className="py-2 px-2.5 min-w-[120px] border-r border-slate-200 last:border-r-0">
                  <div className="text-slate-800">{col.label || `Cột ${idx + 1}`}</div>
                  <div className="font-mono text-[10px] text-slate-400 font-normal">[{col.key}]</div>
                </th>
              ))}
              <th className="py-2 px-2 w-10 text-center text-slate-600">Xóa</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((row, rIdx) => (
              <tr key={rIdx} className="hover:bg-slate-50/60 transition-colors">
                <td className="py-1.5 px-2.5 text-center font-mono text-[11px] text-slate-500 font-medium border-r border-slate-200 bg-slate-50/40">
                  {rIdx + 1}
                </td>
                {columns.map((col) => (
                  <td key={col.key} className="py-1 px-1.5 border-r border-slate-100 last:border-r-0">
                    <Input
                      value={row[col.key] || ""}
                      onChange={(e) => handleCellChange(rIdx, col.key, e.target.value)}
                      placeholder={`Nhập ${col.label}...`}
                      className="h-7 text-xs bg-white border-slate-200 focus-visible:ring-1 focus-visible:ring-[#21409A] px-2"
                    />
                  </td>
                ))}
                <td className="py-1 px-1.5 text-center">
                  <button
                    type="button"
                    onClick={() => handleRemoveRow(rIdx)}
                    className="p-1 rounded text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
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

// ── Helper: Clean Document HTML from UI clutter & orphaned badge fragments ──

export const cleanDocumentHtml = (rawHtml: string): string => {
  if (!rawHtml || !rawHtml.trim()) return "";
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawHtml, "text/html");

    // 1. Remove all UI buttons, action toolbars, resize handles, drag indicators, UI toolbars
    doc.querySelectorAll(
      "button, .badge-actions, .btn-wrap-options, .btn-adjust-size, .badge-resize-handle, .badge-move-handle, .badge-live-drag-coord, #inline-drag-indicator, .word-drag-indicator, #signature-drop-indicator, .sig-drop-slot-preview, .table-caption-bar, .table-toolbar, [data-ui-only]"
    ).forEach((el) => el.remove());

    // 2. Remove lingering helper messages
    doc.querySelectorAll("*").forEach((el) => {
      if (el.textContent && el.textContent.includes("Bấm vào đây để lọc danh sách biến")) {
        if (!el.querySelector("table")) el.remove();
      }
    });

    // 2b. Restore hidden signature empty spacers so Word export keeps original layout
    doc.querySelectorAll("[data-sig-empty-spacer]").forEach((el: Element) => {
      el.removeAttribute("data-sig-empty-spacer");
      (el as HTMLElement).style.display = "";
    });

    // 3. Collect valid variable badges
    const validBadges = new Set(
      Array.from(doc.querySelectorAll(".template-variable-badge, [data-field-id]"))
    );

    // 4. For any valid variable badge, simplify inner HTML to [fieldKey] so it can be hydrated fresh
    validBadges.forEach((badge) => {
      const fieldKey = badge.getAttribute("data-field-key") || "";
      if (fieldKey) {
        badge.innerHTML = `[${fieldKey}]`;
      }
    });

    // 5. Remove any orphaned border-emerald-200 or badge fragment outside .template-variable-badge
    doc.querySelectorAll(".border-emerald-200, [class*='border-emerald'], .badge-dimension-indicator").forEach((el) => {
      let isInsideValid = false;
      let curr: HTMLElement | null = el as HTMLElement;
      while (curr && curr !== doc.body) {
        if (validBadges.has(curr)) {
          isInsideValid = true;
          break;
        }
        curr = curr.parentElement;
      }
      if (!isInsideValid) {
        el.remove();
      }
    });

    // 6. Remove any orphaned remnant divs/spans (like SVG + [chu_ky] or action text without a valid badge)
    doc.querySelectorAll("p, div, span").forEach((el) => {
      if (!el.getAttribute("data-field-id") && !el.closest(".template-variable-badge, [data-field-id]")) {
        const text = el.textContent?.trim() || "";
        const hasSvg = !!el.querySelector("svg");
        const hasTable = !!el.querySelector("table");
        if (hasSvg && !hasTable && (text.includes("chữ ký") || text.includes("chu_ky") || text === "▲▼✕" || text === "◀▲▼▶✕")) {
          el.remove();
        }
      }
    });

    // 7. Clean up empty orphan paragraphs that were created from broken badge divs
    doc.querySelectorAll("p").forEach((p) => {
      const text = p.textContent?.replace(/\u00a0/g, " ").trim();
      if (!text && p.children.length === 0 && !p.getAttribute("data-r") && !p.querySelector("img, svg, table")) {
        const pIdx = p.getAttribute("data-p");
        if (pIdx && parseInt(pIdx, 10) >= 36) {
          p.remove();
        }
      }
    });

    // 8. Clean any old page break dividers in rawHtml and remove old artificial auto-breaks
    doc.querySelectorAll("[data-auto-break='true']").forEach((el) => el.remove());
    doc.querySelectorAll(".docx-page-break, [data-page-break='true']").forEach((pb) => {
      pb.innerHTML = `<span style="display:none;">[PAGE_BREAK]</span>`;
      pb.classList.add("docx-page-break");
      pb.setAttribute("data-page-break", "true");
    });

    // 9. If the entire body is wrapped in a single .docx-runs-preview, flatten it so previewRef directly hosts blocks
    const runsWrapper = doc.body.querySelector(".docx-runs-preview");
    if (runsWrapper && runsWrapper.parentElement === doc.body && doc.body.children.length === 1) {
      doc.body.innerHTML = runsWrapper.innerHTML;
    }

    // 10a. Trim leading empty paragraphs and leading breaks to prevent white space gap at header
    while (doc.body.firstElementChild) {
      const first = doc.body.firstElementChild as HTMLElement;
      if (first.tagName.toLowerCase() === "p") {
        const text = first.textContent?.replace(/\u00a0/g, " ").trim();
        const hasSpecial = first.querySelector("table, img, svg, [data-field-id], .template-variable-badge");
        if (!text && !hasSpecial) {
          first.remove();
          continue;
        }
      } else if (first.classList.contains("docx-page-break") || first.getAttribute("data-page-break") === "true") {
        first.remove();
        continue;
      }
      break;
    }

    // 10b. Trim trailing empty paragraphs and trailing empty page breaks to prevent phantom pages
    while (doc.body.lastElementChild) {
      const last = doc.body.lastElementChild as HTMLElement;
      if (last.tagName.toLowerCase() === "p") {
        const text = last.textContent?.replace(/\u00a0/g, " ").trim();
        const hasSpecial = last.querySelector("table, img, svg, [data-field-id]");
        if (!text && !hasSpecial) {
          last.remove();
          continue;
        }
      } else if (last.classList.contains("docx-page-break") || last.getAttribute("data-page-break") === "true") {
        last.remove();
        continue;
      }
      break;
    }

    return doc.body.innerHTML;
  } catch (err) {
    console.warn("cleanDocumentHtml error:", err);
    return rawHtml;
  }
};

export const hydrateRawPlaceholdersInDom = (root: HTMLElement, fields: TemplateFieldResponse[]) => {
  if (!root || !fields || !fields.length) return;
  const fieldMap = new Map<string, TemplateFieldResponse>();
  fields.forEach((f) => {
    if (f.fieldKey) fieldMap.set(f.fieldKey.toLowerCase(), f);
  });

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => {
      if (node.parentElement?.closest(".template-variable-badge, #inline-drag-indicator, button")) {
        return NodeFilter.FILTER_REJECT;
      }
      if (node.nodeValue && /\[[a-zA-Z0-9_]+\]/.test(node.nodeValue)) {
        return NodeFilter.FILTER_ACCEPT;
      }
      return NodeFilter.FILTER_SKIP;
    },
  });

  const textNodes: Text[] = [];
  let n = walker.nextNode() as Text | null;
  while (n) {
    textNodes.push(n);
    n = walker.nextNode() as Text | null;
  }

  textNodes.forEach((node) => {
    const parent = node.parentNode;
    if (!parent) return;
    const text = node.nodeValue || "";
    const regex = /\[([a-zA-Z0-9_]+)\]/g;
    let match: RegExpExecArray | null;
    let lastIndex = 0;
    const fragments: (Node | HTMLElement)[] = [];

    while ((match = regex.exec(text)) !== null) {
      const key = match[1];
      const matchedField = fieldMap.get(key.toLowerCase());
      if (!matchedField) continue;

      if (match.index > lastIndex) {
        fragments.push(document.createTextNode(text.substring(lastIndex, match.index)));
      }

      const badge = document.createElement("span");
      badge.className = "template-variable-badge inline-flex items-center gap-1 font-mono text-[10.5px] px-1.5 py-0.5 rounded border border-blue-400 bg-blue-50 text-blue-800 shadow-2xs select-none cursor-pointer align-baseline my-0.5 transition-all";
      badge.setAttribute("data-field-id", matchedField.id);
      badge.setAttribute("data-field-key", matchedField.fieldKey);
      badge.setAttribute("data-data-type", matchedField.dataType || "TEXT");
      badge.contentEditable = "false";
      badge.title = `[${matchedField.fieldKey}] (${matchedField.label || matchedField.fieldKey}) - Nhấp để cấu hình`;
      badge.innerHTML = `<span class="badge-text font-bold pointer-events-none whitespace-nowrap tracking-tight">[${matchedField.fieldKey}]</span>`;
      fragments.push(badge);

      lastIndex = regex.lastIndex;
    }

    if (fragments.length > 0) {
      if (lastIndex < text.length) {
        fragments.push(document.createTextNode(text.substring(lastIndex)));
      }
      fragments.forEach((frag) => parent.insertBefore(frag, node));
      parent.removeChild(node);
    }
  });
};


// ── Component ─────────────────────────────────────────────────────────────────

export default function TemplateFieldEditor() {
  const { id: templateId } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const previewRef = useRef<HTMLDivElement>(null);
  const canvasScrollContainerRef = useRef<HTMLDivElement>(null);
  const lastHtmlRef = useRef<string | null>(null);
  const draggedSidebarFieldRef = useRef<string | null>(null);
  const isCreatingFieldFromSelectionRef = useRef(false);
  const lastSavedRangeRef = useRef<Range | null>(null);
  const lastActiveCellRef = useRef<HTMLTableCellElement | null>(null);
  const justFinishedDragRef = useRef(false);
  const activeImageDragCleanupRef = useRef<(() => void) | null>(null);
  useEffect(() => () => activeImageDragCleanupRef.current?.(), []);
  useEffect(() => {
    const handleSelectionChange = () => {
      const sel = window.getSelection();
      if (!sel || sel.rangeCount === 0 || !previewRef.current?.contains(sel.anchorNode)) {
        return;
      }
      try {
        lastSavedRangeRef.current = sel.getRangeAt(0).cloneRange();
      } catch {}
    };
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, []);
  const syncDomParagraphsAndFieldPositionsRef = useRef<((persistToServer?: boolean) => Promise<void>) | null>(null);


  // Separate modes: "VARIABLE" (mapping variables) vs "WORD" (rich text editing)
  const [editorMode, setEditorMode] = useState<"VARIABLE" | "WORD">("VARIABLE");
  const editorModeRef = useRef<"VARIABLE" | "WORD">(editorMode);
  editorModeRef.current = editorMode;

  const { draftFields, setDraftFields, addDraftField, updateDraftField, removeDraftField } =
    useTemplateEditorStore();

  // Active field being configured in the right sidebar
  const [activeFieldId, setActiveFieldId] = useState<string | null>(null);
  const activeFieldIdRef = useRef<string | null>(activeFieldId);
  useEffect(() => {
    activeFieldIdRef.current = activeFieldId;
  }, [activeFieldId]);
  const handleMoveFieldRef = useRef<any>(null);
  const deleteMutationRef = useRef<any>(null);

  // Sidebar toggle state for wide screens
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSidebarLocked, setIsSidebarLocked] = useState(false);
  const [variableSearchTerm, setVariableSearchTerm] = useState("");

  // Toolbar color state
  const [currentTextColor, setCurrentTextColor] = useState("#000000");
  const [currentHighlightColor, setCurrentHighlightColor] = useState("transparent");
  const [showTextColorPopover, setShowTextColorPopover] = useState(false);
  const [showHighlightPopover, setShowHighlightPopover] = useState(false);
  const [showBulletPopover, setShowBulletPopover] = useState(false);
  const [showNumberingPopover, setShowNumberingPopover] = useState(false);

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
  const [pageCount, setPageCount] = useState<number>(1);
  const [currentPage, setCurrentPage] = useState<number>(1);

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
  const [editImageWidth, setEditImageWidth] = useState(194);
  const [editImageHeight, setEditImageHeight] = useState(124);
  const [editImageWrapMode, setEditImageWrapMode] = useState<WordWrapMode>("inline");
  const [editImageLeft, setEditImageLeft] = useState<number | null>(null);
  const [editImageTop, setEditImageTop] = useState<number | null>(null);
  const [editImageAlign, setEditImageAlign] = useState<"left" | "center" | "right">("left");
  const [editImageUrl, setEditImageUrl] = useState<string | null>(null);
  const [editImageKey, setEditImageKey] = useState<string | null>(null);

  // Word Layout Options Menu state (Wrap Text popup)
    // Signature Size Adjustment Dialog state
  const [signatureSizeState, setSignatureSizeState] = useState<{
    isOpen: boolean;
    fieldId: string;
    fieldKey: string;
    label: string;
    width: number;
    height: number;
    wrapMode?: WordWrapMode;
    x: number;
    y: number;
  } | null>(null);

  const [wrapOptionsMenuState, setWrapOptionsMenuState] = useState<{
    isOpen: boolean;
    x: number;
    y: number;
    targetType: "IMAGE_BADGE" | "IMG_ELEMENT";
    fieldId?: string;
    imgEl?: HTMLImageElement | null;
    currentMode: WordWrapMode;
  } | null>(null);

  const draggedTableIndexRef = useRef<number | null>(null);

  const [hoveredTableState, setHoveredTableState] = useState<{
    tableEl: HTMLTableElement;
    userTableNum: number;
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const [, setDomRevision] = useState(0);

  // Protection & Debounce locks
  const isMovingLineRef = useRef(false);



  // Test form modal state
  const [testFormOpen, setTestFormOpen] = useState(false);
  const [testFormData, setTestFormData] = useState<Record<string, string>>({});
  const [testImagePreviews, setTestImagePreviews] = useState<Record<string, string>>({});
  const [testUploadingFieldKey, setTestUploadingFieldKey] = useState<string | null>(null);
  const [isGeneratingTest, setIsGeneratingTest] = useState(false);
  const [generatedDocxUrl, setGeneratedDocxUrl] = useState<string | null>(null);
  const [generatedPdfUrl, setGeneratedPdfUrl] = useState<string | null>(null);

  // Delete template & file modal state
  const [showDeleteTemplateModal, setShowDeleteTemplateModal] = useState(false);
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false);
  // Auto-save and explicit save states
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [isSaveCompleted, setIsSaveCompleted] = useState(false);
  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tableToolbarLeaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const ensureParagraphBetweenAdjacentTables = (root: HTMLElement) => {
  const tableElements = Array.from(root.querySelectorAll(".docx-table-container, table.docx-table, table"));
  tableElements.forEach((el) => {
    const wrapper = (el.closest(".docx-table-container") || el) as HTMLElement;
    let next = wrapper.nextElementSibling as HTMLElement | null;
    while (next && next.getAttribute("data-ui-only") === "true") {
      next = next.nextElementSibling as HTMLElement | null;
    }
    if (next && (next.classList.contains("docx-table-container") || next.tagName.toLowerCase() === "table" || next.querySelector("table"))) {
      const p = document.createElement("p");
      p.className = "docx-para";
      p.style.margin = "6pt 0";
      p.style.fontSize = "13pt";
      p.style.lineHeight = "1.25";
      p.innerHTML = "&nbsp;";
      wrapper.parentNode?.insertBefore(p, next);
    }
  });
};

  const getCleanWordHtml = useCallback((): string => {
    if (!previewRef.current) return "";
    const clone = previewRef.current.cloneNode(true) as HTMLElement;

    // 1. Remove all UI buttons, action toolbars, resize handles, drag indicators, UI toolbars
    clone.querySelectorAll(
      "button, .badge-actions, .btn-wrap-options, .btn-adjust-size, .badge-resize-handle, .badge-move-handle, .badge-live-drag-coord, #inline-drag-indicator, .word-drag-indicator, #signature-drop-indicator, .sig-drop-slot-preview, .table-caption-bar, .table-toolbar, [data-ui-only]"
    ).forEach((el) => el.remove());

    // 2. Remove lingering helper messages
    clone.querySelectorAll("*").forEach((el) => {
      if (el.textContent && el.textContent.includes("Bấm vào đây để lọc danh sách biến")) {
        if (!el.querySelector("table")) el.remove();
      }
    });

    // 2b. Restore hidden signature empty spacers so Word export keeps original layout
    clone.querySelectorAll("[data-sig-empty-spacer]").forEach((el: Element) => {
      el.removeAttribute("data-sig-empty-spacer");
      (el as HTMLElement).style.display = "";
    });

    // 3. For any valid variable badge, preserve <img> element for IMAGE variables with MinIO images, or strip to [fieldKey]
    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    clone.querySelectorAll(".template-variable-badge, [data-field-id]").forEach((badge) => {
      const fieldId = badge.getAttribute("data-field-id") || "";
      const fieldKey = badge.getAttribute("data-field-key") || "";
      const field = currentDrafts.find((f) => f.id === fieldId || f.fieldKey === fieldKey);

      const isImage = field?.dataType === "IMAGE" || badge.getAttribute("data-data-type") === "IMAGE";
      // Keep floating signatures attached to their saved paragraph; embedding their preview
      // image here would create an inline picture and change the document's line layout.
      const wrapMode = badge.getAttribute("data-wrap-mode");
      if (isImage && (wrapMode === "front" || wrapMode === "behind")) {
        const anchorIndex = Number(badge.getAttribute("data-anchor-p") ?? field?.paragraphIndex ?? 0);
        let config = {};
        try { config = JSON.parse(field?.tableColumns || "{}"); } catch {}
        const anchor = resolveSignatureAnchor(clone, { anchorParagraphIndex: anchorIndex, ...config });
        if (anchor) {
          anchor.appendChild(document.createTextNode(`[${fieldKey}]`));
          badge.remove();
          return;
        }
      }
      badge.innerHTML = `[${fieldKey}]`;
    });

    // 4. Remove any orphaned border-emerald-200 or badge fragment outside .template-variable-badge
    clone.querySelectorAll(".border-emerald-200, [class*='border-emerald'], .badge-dimension-indicator").forEach((el) => {
      if (!el.closest(".template-variable-badge, [data-field-id]")) {
        el.remove();
      }
    });

    // 4b. Remove empty sig-badge-containers and trailing empty paragraphs in table cells
    clone.querySelectorAll(".sig-badge-container").forEach((el) => {
      if (!el.textContent?.trim() && !el.querySelector(".template-variable-badge, img")) {
        el.remove();
      }
    });
    clone.querySelectorAll("td, th").forEach((cell) => {
      let last = cell.lastElementChild;
      while (last && (last.tagName.toLowerCase() === "p" || last.classList.contains("docx-para"))) {
        const text = (last.textContent || "").replace(/\u00a0/g, " ").trim();
        if (!text && !last.querySelector(".template-variable-badge, img")) {
          const prev = last.previousElementSibling;
          last.remove();
          last = prev;
        } else {
          break;
        }
      }
    });

    // 5. Remove any orphaned remnant divs/spans
    clone.querySelectorAll("p, div, span").forEach((el) => {
      if (!el.getAttribute("data-field-id") && !el.closest(".template-variable-badge, [data-field-id]")) {
        const text = el.textContent?.trim() || "";
        const hasSvg = !!el.querySelector("svg");
        const hasTable = !!el.querySelector("table");
        if (hasSvg && !hasTable && (text.includes("chữ ký") || text.includes("chu_ky") || text === "▲▼✕" || text === "◀▲▼▶✕")) {
          el.remove();
        }
      }
    });

    // 6. Ensure no two tables directly touch without a separating paragraph
    ensureParagraphBetweenAdjacentTables(clone);

    // 7. Standardize and clean Word page break elements: strip UI chrome, keep [PAGE_BREAK]
    clone.querySelectorAll(".docx-page-break, [data-page-break='true']").forEach((pb) => {
      pb.removeAttribute("contenteditable");
      pb.classList.add("docx-page-break");
      pb.setAttribute("data-page-break", "true");
      pb.setAttribute("style", "page-break-before: always; margin: 30px 0;");
      pb.innerHTML = `<span style="display:none;">[PAGE_BREAK]</span>`;
    });

    return clone.innerHTML;
  }, []);

  const triggerDebouncedAutoSave = useCallback(() => {
    if (!templateId || !previewRef.current) return;
    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = setTimeout(async () => {
      if (previewRef.current && templateId) {
        try {
          const cleanHtml = getCleanWordHtml();
          await formTemplateApi.saveWordContent(templateId, cleanHtml);
          console.log("Auto-saved Word edits to server");
        } catch (err) {
          console.warn("Auto-save failed:", err);
        }
      }
    }, 2000);
  }, [templateId, getCleanWordHtml]);

  const persistFullDocumentAndVariables = async (): Promise<boolean> => {
    if (!templateId || !previewRef.current) return false;
    try {
      // 1. If user is currently editing a variable in the right sidebar, auto-save its settings first
      if (activeFieldId) {
        const currentDrafts = useTemplateEditorStore.getState().draftFields;
        const activeField = currentDrafts.find((f) => f.id === activeFieldId);
        if (activeField && editFieldKey.trim()) {
          try {
            const badge = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
            let finalLeft = editImageLeft;
            let finalTop = editImageTop;
            let finalWrap = editImageWrapMode;
            let finalWidth = editImageWidth;
            let finalHeight = editImageHeight;
            let finalAlign = editImageAlign;

            const effectiveDataType = (activeField.dataType === "IMAGE" || editDataType === "IMAGE") ? "IMAGE" : editDataType;
            const isImage = effectiveDataType === "IMAGE";

            if (badge && isImage) {
              const domL = badge.getAttribute("data-left") || (badge.style.left ? parseInt(badge.style.left, 10) : null);
              const domT = badge.getAttribute("data-top") || (badge.style.top ? parseInt(badge.style.top, 10) : null);
              const domWrap = (badge.getAttribute("data-wrap-mode") as WordWrapMode) || null;
              const domW = badge.getAttribute("data-img-width") || (badge.style.width ? parseInt(badge.style.width, 10) : null);
              const domH = badge.getAttribute("data-img-height") || (badge.style.height ? parseInt(badge.style.height, 10) : null);
              const domAlign = badge.getAttribute("data-align") as any;

              if (domL != null && !isNaN(Number(domL))) finalLeft = Number(domL);
              if (domT != null && !isNaN(Number(domT))) finalTop = Number(domT);
              if (domWrap != null) finalWrap = domWrap;
              if (domW != null && !isNaN(Number(domW))) finalWidth = Number(domW);
              if (domH != null && !isNaN(Number(domH))) finalHeight = Number(domH);
              if (domAlign != null) finalAlign = domAlign;
            }

            let existingCfg: any = {};
            if (activeField.tableColumns) {
              try { existingCfg = JSON.parse(activeField.tableColumns); } catch {}
            }

            const updatedCfg =
              editCategory === "TABLE" || effectiveDataType === "TABLE"
                ? JSON.stringify(editTableColumns)
                : isImage
                ? JSON.stringify({
                    ...existingCfg,
                    width: finalWidth,
                    height: finalHeight,
                    wrapMode: finalWrap,
                    left: finalLeft,
                    top: finalTop,
                    align: finalAlign,
                    imageUrl: editImageUrl || existingCfg.imageUrl || undefined,
                    imageKey: editImageKey || existingCfg.imageKey || undefined,
                    isLayoutTable: activeField.tableIndex !== null && activeField.tableIndex !== undefined ? true : undefined,
                    cellIndex: activeField.runIndex,
                  })
                : activeField.tableColumns || undefined;

            await formTemplateApi.updateRunField(templateId, activeFieldId, {
              fieldKey: editFieldKey.trim().replace(/\s+/g, "_"),
              label: editLabel.trim(),
              dataType: effectiveDataType,
              tableColumns: updatedCfg,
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

      // 2. Synchronize all tables and column variables
      try {
        await syncAndReindexAllTablesAndColumns(true);
      } catch (e) {
        console.warn("Reindexing tables before persist:", e);
      }

      // 3. Synchronize all variable positions in DOM and strictly await server responses
      await syncDomParagraphsAndFieldPositions(true);

      // 4. Save full clean Word HTML with all formatting, text modifications, and variable placeholders
      const cleanHtml = getCleanWordHtml();
      await formTemplateApi.saveWordContent(templateId, cleanHtml);

      await queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      await queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      await queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
      await queryClient.invalidateQueries({ queryKey: ["form-templates-library"] });
      await queryClient.invalidateQueries({ queryKey: ["form-templates"] });
      return true;
    } catch (err: any) {
      console.error("Error in persistFullDocumentAndVariables:", err);
      return false;
    }
  };

  const handleSaveTemplate = async () => {
    if (!templateId || !previewRef.current) return;
    setIsSavingAll(true);
    try {
      const ok = await persistFullDocumentAndVariables();
      if (!ok) {
        toast.error("Không thể lưu cấu hình biểu mẫu. Vui lòng thử lại!");
        return;
      }
      if (isRoundTemplate) {
        activateMutation.mutate();
      } else {
        if (!templateData?.isLibraryTemplate) {
          await formTemplateApi.toggleLibrary(templateId, true);
        }
        await queryClient.invalidateQueries({ queryKey: ["template", templateId] });
        await queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
        await queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
        await queryClient.invalidateQueries({ queryKey: ["form-templates-library"] });
        await queryClient.invalidateQueries({ queryKey: ["form-templates"] });
        toast.success("Đã lưu biểu mẫu thành công!");
        setIsSaveCompleted(true);
      }
    } catch (err: any) {
      toast.error("Lỗi khi lưu biểu mẫu: " + (err?.response?.data?.message || err?.message || ""));
    } finally {
      setIsSavingAll(false);
    }
  };

  const [isTogglingLibrary, setIsTogglingLibrary] = useState(false);
  const handleSaveToLibrary = async () => {
    if (!templateId) return;
    setIsTogglingLibrary(true);
    try {
      await formTemplateApi.toggleLibrary(templateId, true);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["template", templateId] }),
        queryClient.invalidateQueries({ queryKey: ["form-templates-library"] }),
        queryClient.invalidateQueries({ queryKey: ["form-templates"] }),
      ]);
      toast.success(`Đã lưu biểu mẫu "${templateData?.name || ""}" vào Thư viện mẫu hệ thống!`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Không thể lưu vào thư viện mẫu");
    } finally {
      setIsTogglingLibrary(false);
    }
  };

  // Return to previous page upon successful save using useEffect
  useEffect(() => {
    if (isSaveCompleted) {
      const timer = setTimeout(() => {
        if (window.history.length > 1) {
          navigate(-1);
        } else {
          navigate("/innovation-rounds?tab=templates");
        }
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [isSaveCompleted, navigate]);

  const handleExplicitSaveWordContent = handleSaveTemplate;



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
  const restoreSelection = () => {
    try {
      if (lastSavedRangeRef.current) {
        const sel = window.getSelection();
        if (sel) {
          sel.removeAllRanges();
          sel.addRange(lastSavedRangeRef.current);
        }
      }
    } catch {}
  };

  const execCommand = (command: string, arg: string | undefined = undefined) => {
    restoreSelection();
    document.execCommand(command, false, arg);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleSetFontFamily = (font: string) => {
    restoreSelection();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
      document.execCommand("fontName", false, font);
    } else if (lastSavedRangeRef.current) {
      const node = lastSavedRangeRef.current.startContainer;
      const target = (node instanceof Element ? node : node?.parentElement)?.closest("p, td, th, div, span") as HTMLElement | null;
      if (target) {
        target.style.fontFamily = font;
      }
    } else {
      document.execCommand("fontName", false, font);
    }
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleSetFontSize = (sizePt: string) => {
    restoreSelection();
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed) {
      if (lastSavedRangeRef.current) {
        const node = lastSavedRangeRef.current.startContainer;
        const target = (node instanceof Element ? node : node?.parentElement)?.closest("p, td, th, div, span") as HTMLElement | null;
        if (target) {
          target.style.fontSize = sizePt;
          updateDocStats();
          triggerDebouncedAutoSave();
          toast.info(`Đã đặt cỡ chữ ${sizePt}`);
          return;
        }
      }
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
    restoreSelection();
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.rangeCount > 0) {
      document.execCommand("foreColor", false, color);
    } else if (lastSavedRangeRef.current) {
      const node = lastSavedRangeRef.current.startContainer;
      const target = (node instanceof Element ? node : node?.parentElement)?.closest("p, td, th, div, span") as HTMLElement | null;
      if (target) {
        target.style.color = color;
      }
    } else {
      document.execCommand("foreColor", false, color);
    }
    updateDocStats();
    triggerDebouncedAutoSave();
    setShowTextColorPopover(false);
  };

  const handleHighlight = (color: string) => {
    setCurrentHighlightColor(color);
    restoreSelection();
    if (color === "transparent") {
      document.execCommand("removeFormat", false);
    } else {
      document.execCommand("hiliteColor", false, color);
    }
    updateDocStats();
    triggerDebouncedAutoSave();
    setShowHighlightPopover(false);
  };

  const handleInsertTab = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const inLi = (sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement)?.closest("li");
    if (inLi) {
      execCommand("indent");
    } else {
      execCommand("insertText", "\u00A0\u00A0\u00A0\u00A0");
    }
    triggerDebouncedAutoSave();
  };

  const handleApplyBulletStyle = (marker: string) => {
    setShowBulletPopover(false);
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const anchorNode = sel.anchorNode;
    const parentUl = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement)?.closest("ul");
    if (parentUl) {
      if (marker === "-") {
        parentUl.style.listStyleType = "'- '";
        parentUl.classList.add("list-dash");
      } else if (marker === "•") {
        parentUl.style.listStyleType = "disc";
        parentUl.classList.remove("list-dash");
      } else if (marker === "▪") {
        parentUl.style.listStyleType = "square";
        parentUl.classList.remove("list-dash");
      } else {
        parentUl.style.listStyleType = `'${marker} '`;
        parentUl.classList.remove("list-dash");
      }
    } else {
      execCommand("insertUnorderedList");
      setTimeout(() => {
        const newSel = window.getSelection();
        const newUl = (newSel?.anchorNode instanceof HTMLElement ? newSel.anchorNode : newSel?.anchorNode?.parentElement)?.closest("ul");
        if (newUl) {
          if (marker === "-") {
            newUl.style.listStyleType = "'- '";
            newUl.classList.add("list-dash");
          } else if (marker === "•") {
            newUl.style.listStyleType = "disc";
          } else if (marker === "▪") {
            newUl.style.listStyleType = "square";
          } else {
            newUl.style.listStyleType = `'${marker} '`;
          }
        }
        triggerDebouncedAutoSave();
      }, 30);
    }
    triggerDebouncedAutoSave();
  };

  const handleApplyNumberingStyle = (fmt: string) => {
    setShowNumberingPopover(false);
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const parentOl = (sel.anchorNode instanceof HTMLElement ? sel.anchorNode : sel.anchorNode?.parentElement)?.closest("ol");
    if (parentOl) {
      parentOl.style.listStyleType = fmt;
    } else {
      execCommand("insertOrderedList");
      setTimeout(() => {
        const newSel = window.getSelection();
        const newOl = (newSel?.anchorNode instanceof HTMLElement ? newSel.anchorNode : newSel?.anchorNode?.parentElement)?.closest("ol");
        if (newOl) {
          newOl.style.listStyleType = fmt;
        }
        triggerDebouncedAutoSave();
      }, 30);
    }
    triggerDebouncedAutoSave();
  };

  // Keyboard shortcuts: Ctrl+S for explicit save, and Arrow keys to move active variable
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // 1. Ctrl+S or Cmd+S for explicit save
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        handleExplicitSaveWordContent();
        return;
      }

      // 2. Arrow keys navigation to move active variable in VARIABLE mode
      const currentActiveId = activeFieldIdRef.current;
      if (currentActiveId && editorModeRef.current === "VARIABLE") {
        const target = e.target as HTMLElement;
        const isEditingInput =
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          (target.isContentEditable && target !== previewRef.current && !previewRef.current?.contains(target));

        if (!isEditingInput) {
          if (e.key === "ArrowUp") {
            e.preventDefault();
            handleMoveFieldRef.current?.(currentActiveId, "UP", e.shiftKey ? 40 : 20);
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            handleMoveFieldRef.current?.(currentActiveId, "DOWN", e.shiftKey ? 40 : 20);
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            handleMoveFieldRef.current?.(currentActiveId, "LEFT", e.shiftKey ? 40 : 20);
          } else if (e.key === "ArrowRight") {
            e.preventDefault();
            handleMoveFieldRef.current?.(currentActiveId, "RIGHT", e.shiftKey ? 40 : 20);
          } else if (e.key === "Delete" && !target.closest("#active-field-config-panel")) {
            e.preventDefault();
            deleteMutationRef.current?.mutate(currentActiveId);
            setActiveFieldId(null);
          }
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleExplicitSaveWordContent]);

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

  const isSignatureLayoutTable = (tbl: HTMLTableElement | null | undefined): boolean => {
    if (!tbl) return false;
    if (tbl.classList.contains("custom-user-table")) return false;
    if (tbl.rows.length > 5) return false;
    const text = (tbl.textContent || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d");
    const sigKeywords = [
      "truong don vi", "nguoi bao cao", "thu truong", "hieu truong", "giam doc",
      "chu tich", "xac nhan", "chu ky", "ky ten", "ky va dong dau", "ky, dong dau",
      "ky, ghi ro", "ghi ro ho ten", "tac gia", "nguoi lap", "nguoi de nghi", "dong dau"
    ];
    const hasKeyword = sigKeywords.some((k) => text.includes(k));
    const hasImageBadge = !!tbl.querySelector(".template-variable-badge-image");
    return hasKeyword || hasImageBadge;
  };

  const isDataTable = (tbl: HTMLTableElement | null | undefined): boolean => {
    if (!tbl) return false;
    if (isSignatureLayoutTable(tbl)) {
      return false;
    }
    if (tbl.classList.contains("custom-user-table") || tbl.classList.contains("docx-table-bordered")) {
      return true;
    }
    const colCount = tbl.rows[0]?.cells.length ?? 0;
    // Multi-column tables (3+ columns) are always real data tables in administrative templates
    if (colCount >= 3) {
      return true;
    }
    if (
      tbl.classList.contains("docx-table-borderless") ||
      tbl.getAttribute("data-borderless") === "true" ||
      tbl.style.border.includes("none")
    ) {
      return false;
    }
    const is2ColLayout =
      tbl.rows.length <= 1 &&
      colCount === 2 &&
      !tbl.classList.contains("custom-user-table");
    return !is2ColLayout;
  };

  const imageFlowAnchorsRef = useRef(new WeakMap<HTMLElement, { parent: Node; next: Node | null }>());

  const applyImageWrapStyles = useCallback(
    (
      el: HTMLElement,
      wrapMode: WordWrapMode = "inline",
      left?: number | null,
      top?: number | null,
      width?: number,
      height?: number,
      align?: "left" | "center" | "right"
    ) => {
      // If wrapMode is front or behind, it is explicitly a floating badge
      const isFloatingRequested = wrapMode === "front" || wrapMode === "behind";

      if (isFloatingRequested) {
        if (previewRef.current && el.parentElement !== previewRef.current) {
          if (el.parentNode && el.parentElement !== previewRef.current) {
            imageFlowAnchorsRef.current.set(el, { parent: el.parentNode, next: el.nextSibling });
          }
          previewRef.current.appendChild(el);
        }
      } else {
        // If the image badge is inside a table cell (and not floating), enforce wrapMode = "inline"
        const isInTableCell = Boolean(
          el.closest("td, th, table") ||
          ((imageFlowAnchorsRef.current.get(el)?.parent as HTMLElement | undefined)?.closest?.("td, th, table"))
        );
        if (isInTableCell) {
          wrapMode = "inline";
          left = null;
          top = null;
          if (!align) align = "center";
        }
      }

      if (width) el.style.width = `${width}px`;
      if (height) el.style.height = `${height}px`;
      if (align) el.setAttribute("data-align", align);

      el.classList.remove(
        "wrap-inline",
        "wrap-square",
        "wrap-tight",
        "wrap-through",
        "wrap-top-bottom",
        "wrap-behind",
        "wrap-front"
      );
      el.classList.add(`wrap-${wrapMode}`);
      el.setAttribute("data-wrap-mode", wrapMode);

      if (wrapMode !== "front" && wrapMode !== "behind") {
        const anchor = imageFlowAnchorsRef.current.get(el);
        if (anchor && previewRef.current?.contains(anchor.parent)) {
          anchor.parent.insertBefore(el, anchor.next?.parentNode === anchor.parent ? anchor.next : null);
          imageFlowAnchorsRef.current.delete(el);
        }
      }

      if (wrapMode === "front" || wrapMode === "behind") {
        if (previewRef.current && el.parentElement !== previewRef.current) {
          if (el.parentNode) imageFlowAnchorsRef.current.set(el, { parent: el.parentNode, next: el.nextSibling });
          previewRef.current.appendChild(el);
        }
        el.setAttribute("draggable", "false");
        el.style.position = "absolute";
        el.style.margin = "0";
        el.style.zIndex = wrapMode === "front" ? "35" : "1";
        el.style.float = "none";
        el.style.clear = "none";
        el.style.display = "inline-flex";
        el.style.opacity = wrapMode === "behind" ? "0.92" : "1";
        if (left != null && top != null) {
          el.style.left = `${left}px`;
          el.style.top = `${top}px`;
          el.setAttribute("data-left", String(left));
          el.setAttribute("data-top", String(top));
        }
      } else if (wrapMode === "square") {
        el.setAttribute("draggable", editorModeRef.current === "WORD" ? "false" : "true");
        el.style.position = "relative";
        el.style.zIndex = "auto";
        el.style.float = align === "right" ? "right" : "left";
        el.style.margin = align === "right" ? "4px 0 4px 14px" : "4px 14px 4px 0";
        el.style.clear = "none";
        el.style.display = "inline-flex";
        el.style.opacity = "1";
        el.style.left = "";
        el.style.top = "";
        el.removeAttribute("data-left");
        el.removeAttribute("data-top");
      } else if (wrapMode === "tight" || wrapMode === "through") {
        el.setAttribute("draggable", editorModeRef.current === "WORD" ? "false" : "true");
        el.style.position = "relative";
        el.style.zIndex = "auto";
        el.style.float = align === "right" ? "right" : "left";
        el.style.margin = align === "right" ? "2px 0 2px 8px" : "2px 8px 2px 0";
        el.style.clear = "none";
        el.style.display = "inline-flex";
        el.style.opacity = "1";
        el.style.left = "";
        el.style.top = "";
        el.removeAttribute("data-left");
        el.removeAttribute("data-top");
      } else if (wrapMode === "top-bottom") {
        el.setAttribute("draggable", editorModeRef.current === "WORD" ? "false" : "true");
        el.style.position = "relative";
        el.style.zIndex = "auto";
        el.style.float = "none";
        el.style.clear = "both";
        el.style.display = "flex";
        if (align === "left") el.style.margin = "10px auto 10px 0";
        else if (align === "right") el.style.margin = "10px 0 10px auto";
        else el.style.margin = "10px auto";
        el.style.opacity = "1";
        el.style.left = "";
        el.style.top = "";
        el.removeAttribute("data-left");
        el.removeAttribute("data-top");
      } else {
        // inline
        const isImgBadge = el.classList.contains("template-variable-badge-image") || el.getAttribute("data-data-type") === "IMAGE";
        el.setAttribute("draggable", editorModeRef.current === "WORD" || isImgBadge ? "false" : "true");
        el.style.position = "relative";
        el.style.zIndex = "auto";
        el.style.float = "none";
        el.style.clear = "none";
        el.style.display = "inline-flex";
        if (align === "center") el.style.margin = "2px auto";
        else if (align === "right") el.style.margin = "2px 0 2px auto";
        else el.style.margin = "2px 4px";
        el.style.verticalAlign = "middle";
        el.style.opacity = "1";
        el.style.left = "";
        el.style.top = "";
        el.removeAttribute("data-left");
        el.removeAttribute("data-top");
      }
    },
    []
  );

  const formatKeyWithWordBreakSpans = (key: string): string => {
    if (!key) return "[]";
    const regex = /([^_ \-]+[_ \-]?)/g;
    const matches = key.match(regex);
    if (!matches || matches.length <= 1) {
      return `<span class="inline-block whitespace-nowrap">[${key}]</span>`;
    }
    return matches
      .map((chunk, idx) => {
        const isFirst = idx === 0;
        const isLast = idx === matches.length - 1;
        const prefix = isFirst ? "[" : "";
        const suffix = isLast ? "]" : "";
        return `<span class="inline-block whitespace-nowrap">${prefix}${chunk}${suffix}</span>`;
      })
      .join("");
  };

  const buildBadgeInnerHtml = (field: TemplateFieldResponse) => {
    if (field.dataType === "IMAGE") {
      let imageUrl: string | null = null;
      let imageKey: string | null = null;
      if (field.tableColumns) {
        try {
          const cfg = JSON.parse(field.tableColumns);
          if (cfg.imageUrl) imageUrl = cfg.imageUrl;
          if (cfg.imageKey) imageKey = cfg.imageKey;
        } catch {}
      }

      const isWordMode = editorModeRef.current === "WORD";

      // Nút xóa biến tinh gọn (hover mới hiển thị)
      const deleteBtnHtml = isWordMode
        ? ""
        : `<button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-delete-field absolute top-1 right-1 flex items-center justify-center w-4 h-4 bg-white/90 hover:bg-rose-100 text-slate-400 hover:text-rose-600 rounded text-[10px] font-bold cursor-pointer transition-opacity opacity-0 group-hover/badge:opacity-100 shadow-2xs z-20" title="Xóa biến này">✕</button>`;

      // Nút kéo kích cỡ góc dưới bên phải
      const resizeHandleHtml = isWordMode
        ? ""
        : `<span class="badge-resize-handle" data-resize-for="${field.id}" title="Kéo để điều chỉnh kích thước">
          <svg width="8" height="8" viewBox="0 0 8 8" fill="none" stroke="currentColor" stroke-width="1.5">
            <path d="M7 1v6H1M7 7L2 2" stroke-linecap="round" stroke-linejoin="round"/>
          </svg>
        </span>`;

      // Nội dung ở giữa: nếu có ảnh đã upload thì hiện ảnh, còn lại là [tenbien] ở chính giữa khung
      const centerContentHtml = imageUrl
        ? `<div class="w-full h-full flex items-center justify-center p-1 overflow-hidden pointer-events-none select-none">
            <img src="${imageUrl}" data-image-key="${imageKey || ''}" alt="${field.label || field.fieldKey}" draggable="false" class="w-full h-full object-contain pointer-events-none select-none max-h-full" onerror="this.onerror=null; this.parentElement.innerHTML='<span class=\\'font-mono text-[11px] font-medium text-rose-600 select-none\\'>[${field.fieldKey}]</span>';" />
          </div>`
        : `<span class="font-mono text-[11px] font-medium text-emerald-800 tracking-tight pointer-events-none select-none text-center px-1 truncate max-w-[90%]">[${field.fieldKey}]</span>`;

      return `<span class="relative flex items-center justify-center w-full h-full p-1 select-none pointer-events-auto box-border overflow-hidden rounded-[inherit]">
        ${deleteBtnHtml}
        ${centerContentHtml}
        ${resizeHandleHtml}
      </span>`;
    }

    const isWordMode = editorModeRef.current === "WORD";
    const isInTable = (typeof field.tableIndex === "number" && field.tableIndex >= 0) || field.dataType === "TABLE";

    const actionsHtml = isWordMode
      ? ""
      : `<span class="badge-actions inline-flex items-center ml-0.5 gap-0.5"><button type="button" draggable="false" onmousedown="event.stopPropagation()" class="btn-delete-field px-1 py-0 hover:bg-rose-100 text-rose-600 hover:text-rose-800 text-[9px] font-bold rounded cursor-pointer transition-colors" title="Xóa biến này">✕</button></span>`;

    const tableSvg = `<svg class="w-2.5 h-2.5 inline-block shrink-0 pointer-events-none text-purple-700 mr-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>`;

    if (field.dataType === "TABLE") {
      return `<span class="badge-icon inline-flex items-center select-none pointer-events-none">${tableSvg}</span><span class="badge-text font-bold pointer-events-none whitespace-nowrap tracking-tight">[BẢNG: ${field.fieldKey}]</span>${actionsHtml}`;
    }

    if (field.dataType === "FILE") {
      const fileSvg = `<svg class="w-2.5 h-2.5 inline-block shrink-0 pointer-events-none text-amber-700 mr-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg>`;
      return `<span class="badge-icon inline-flex items-center select-none pointer-events-none">${fileSvg}</span><span class="badge-text font-bold pointer-events-none ${isInTable ? "whitespace-normal" : "whitespace-nowrap"} tracking-tight">[TỆP: ${field.fieldKey}]</span>${actionsHtml}`;
    }

    const keyHtml = isInTable
      ? formatKeyWithWordBreakSpans(field.fieldKey)
      : `[${field.fieldKey}]`;

    return `<span class="badge-text font-bold pointer-events-none ${isInTable ? "whitespace-normal" : "whitespace-nowrap"} tracking-tight">${keyHtml}</span>${actionsHtml}`;
  };

  const isGenericHeader = (text?: string | null): boolean => {
    if (!text || !text.trim()) return true;
    const t = text.trim();
    return (
      /^tiêu đề( \d+)?$/i.test(t) ||
      /^cột( \d+(\.\d+)?)?$/i.test(t) ||
      /^column( \d+)?$/i.test(t) ||
      /^header( \d+)?$/i.test(t)
    );
  };

  const slugifyHeaderToKey = (text: string, fallbackKey: string): string => {
    if (!text || !text.trim()) return fallbackKey;
    const clean = text
      .replace(/[\r\n]+/g, " ")
      .replace(/\(.*?\)/g, " ")
      .replace(/\[.*?\]/g, " ")
      .replace(/[\{\}\(\)]/g, " ")
      .replace(/[;,\.:\?\/\\–—\-]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    const lower = clean.toLowerCase();
    if (/^(số\s*t\s*t|stt|số\s*thứ\s*tự)$/i.test(lower)) return "so_tt";
    if (/^(họ\s*(và\s*)?tên|tác\s*giả)$/i.test(lower)) return "ho_va_ten";
    if (/^(ngày\s*(tháng\s*năm\s*)?sinh|năm\s*sinh)$/i.test(lower)) return "ngay_sinh";
    if (/^nơi\s*công\s*tác/i.test(lower)) return "noi_cong_tac";
    if (/^chức\s*danh/i.test(lower)) return "chuc_danh";
    if (/^chức\s*vụ/i.test(lower)) return "chuc_vu";
    if (/^trình\s*độ/i.test(lower)) return "trinh_do_cm";
    if (/^tỷ\s*lệ/i.test(lower)) return "ty_le_dong_gop";
    if (/^đơn\s*vị\s*tính/i.test(lower) || /^đvt$/i.test(lower)) return "don_vi_tinh";
    if (/^số\s*lượng/i.test(lower)) return "so_luong";
    if (/^đơn\s*giá/i.test(lower)) return "don_gia";
    if (/^thành\s*tiền/i.test(lower)) return "thanh_tien";
    if (/^ghi\s*chú/i.test(lower)) return "ghi_chu";

    const words = clean
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3);

    const slug = words.join("_").slice(0, 18).replace(/^_+|_+$/g, "");
    return slug || fallbackKey;
  };

  const syncAndReindexAllTablesAndColumns = useCallback(
    async (persistToServer: boolean = false) => {
      if (activeImageDragCleanupRef.current) return;
      if (!previewRef.current) return;
      ensureParagraphBetweenAdjacentTables(previewRef.current);

      const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
      const dataTables = allDocTables.filter(isDataTable);

      const currentDrafts = [...useTemplateEditorStore.getState().draftFields];
      let hasChanges = false;
      const fieldsToSave: {
        id: string;
        key: string;
        label: string;
        dataType: TemplateFieldDataType;
        tableIndex: number;
        runIndex: number;
      }[] = [];

      // 1. Tag and renumber every data table sequentially: 1, 2, 3... from top to bottom
      dataTables.forEach((tbl, dtIdx) => {
        const userTableNum = dtIdx + 1; // 1, 2, 3...
        const physicalTIdx = allDocTables.indexOf(tbl);

        tbl.setAttribute("data-user-table", String(userTableNum));
        tbl.setAttribute("data-table-number", String(userTableNum));
        tbl.setAttribute("data-t", String(physicalTIdx));

        const container = tbl.closest(".docx-table-container");
        if (container) {
          container.setAttribute("data-user-table", String(userTableNum));
        }

        const headerRow = tbl.rows[0];

        // 2. Scan prototype rows for column badges
        const targetRow = tbl.rows.length > 1 ? tbl.rows[1] : tbl.rows[0];
        if (targetRow) {
          const cells = Array.from(targetRow.cells);

          // Cleanup: distribute any stacked multi-badges across empty cells in this row
          const allBadgesInRow: HTMLElement[] = [];
          cells.forEach((cell) => {
            const bList = Array.from(cell.querySelectorAll(".template-variable-badge")) as HTMLElement[];
            allBadgesInRow.push(...bList);
          });

          // Ensure each cell has at most 1 badge
          if (allBadgesInRow.length > 0) {
            cells.forEach((cell) => {
              const currentBadges = Array.from(cell.querySelectorAll(".template-variable-badge")) as HTMLElement[];
              if (currentBadges.length > 1) {
                // Keep only the first badge in this cell
                for (let b = 1; b < currentBadges.length; b++) {
                  const extraBadge = currentBadges[b];
                  // Look for an empty cell in the same row
                  const emptyCell = cells.find((c) => !c.querySelector(".template-variable-badge"));
                  if (emptyCell) {
                    emptyCell.appendChild(extraBadge);
                  } else {
                    // Orphaned/zombie badge exceeding table column count -> remove
                    extraBadge.remove();
                  }
                }
              }
            });
          }

          // Now process each column cell cleanly
          cells.forEach((cell, cIdx) => {
            const colNum = cIdx + 1;
            const headerCell = headerRow?.cells[cIdx];
            const headerText = (headerCell?.innerText || headerCell?.textContent || "")
              .replace(/\r?\n/g, " ")
              .replace(/\s+/g, " ")
              .trim();

            const generic = isGenericHeader(headerText);
            const fallbackKey = `cot_${userTableNum}_${colNum}`;
            const fallbackLabel = `Cột ${userTableNum}.${colNum}`;

            let idealKey = fallbackKey;
            let idealLabel = fallbackLabel;

            if (!generic) {
              idealLabel = headerText;
              idealKey = slugifyHeaderToKey(headerText, fallbackKey);
            }

            const badge = cell.querySelector(".template-variable-badge") as HTMLElement | null;
            if (badge) {
              const fieldId = badge.getAttribute("data-field-id");
              const oldKey = badge.getAttribute("data-field-key");

              const matched = (fieldId && currentDrafts.find((f) => f.id === fieldId)) ||
                currentDrafts.find((f) => f.tableIndex === physicalTIdx && f.runIndex === cIdx) ||
                currentDrafts.find((f) => f.tableIndex === physicalTIdx && f.fieldKey === oldKey);

              if (matched) {
                // Biến chữ ký / ảnh là trường độc lập, không bao giờ được đổi tên thành cột bảng
                if (matched.dataType === "IMAGE") {
                  return;
                }

                let targetKey = idealKey;
                let targetLabel = idealLabel;

                const isOldGenericKey = /^cot_?\d+(_\d+)*$/i.test(matched.fieldKey);
                if (!generic) {
                  // Existing table with non-generic header: prefer header name, ensuring key uniqueness across other fields
                  let candidateKey = idealKey;
                  let counter = 2;
                  while (currentDrafts.some((f) => f.id !== matched.id && f.fieldKey === candidateKey)) {
                    candidateKey = `${idealKey}_${counter++}`;
                  }
                  targetKey = candidateKey;
                  targetLabel = idealLabel;
                } else if (!isOldGenericKey && matched.fieldKey && !matched.fieldKey.startsWith("cot_")) {
                  // User customized the key with custom non-generic name: keep it
                  targetKey = matched.fieldKey;
                  targetLabel = matched.label || idealLabel;
                } else {
                  // Generic table column: always strictly sync with userTableNum (e.g. cot_1_1, cot_2_1, cot_3_1)
                  targetKey = `cot_${userTableNum}_${colNum}`;
                  targetLabel = `Cột ${userTableNum}.${colNum}`;
                }

                if (
                  matched.fieldKey !== targetKey ||
                  matched.label !== targetLabel ||
                  matched.tableIndex !== physicalTIdx ||
                  matched.runIndex !== cIdx
                ) {
                  hasChanges = true;
                  matched.fieldKey = targetKey;
                  matched.label = targetLabel;
                  matched.tableIndex = physicalTIdx;
                  matched.tableRowIndex = 1;
                  matched.runIndex = cIdx;
                  fieldsToSave.push({
                    id: matched.id,
                    key: targetKey,
                    label: targetLabel,
                    dataType: matched.dataType,
                    tableIndex: physicalTIdx,
                    runIndex: cIdx,
                  });
                }
                badge.setAttribute("data-field-key", targetKey);
                badge.removeAttribute("data-line-break");
                badge.classList.remove("badge-multiline");
                badge.setAttribute("title", `[${targetKey}] (${targetLabel}) - Nhấp để cấu hình`);
                badge.innerHTML = buildBadgeInnerHtml(matched);
              }
            }
          });
        }
      });

      // Clean up non-user-repeating tables without forcing bordered tables to become borderless
      allDocTables
        .filter((t) => !isDataTable(t))
        .forEach((tbl) => {
          tbl.removeAttribute("data-user-table");
          tbl.removeAttribute("data-table-number");
          if (
            tbl.classList.contains("docx-table-borderless") ||
            isSignatureLayoutTable(tbl) ||
            tbl.style.border.includes("none")
          ) {
            tbl.setAttribute("data-borderless", "true");
          }
        });

      if (hasChanges) {
        setDraftFields([...currentDrafts]);
        if (templateId) {
          queryClient.setQueryData(["run-fields", templateId], currentDrafts);
        }

        if (persistToServer && templateId && fieldsToSave.length > 0) {
          // Pass 1: Temporarily assign unique temporary keys to avoid TEMPLATE_FIELD_OVERLAP in backend
          for (const item of fieldsToSave) {
            try {
              const tempKey = `_tmp_${item.id.replace(/-/g, "").slice(0, 8)}_${Date.now()}`;
              await formTemplateApi.updateRunField(templateId, item.id, {
                fieldKey: tempKey,
                label: item.label,
                dataType: item.dataType,
                tableIndex: item.tableIndex,
                tableRowIndex: 1,
                runIndex: item.runIndex,
              });
            } catch (err) {
              console.warn("Lỗi cập nhật key tạm thời khi re-index:", err);
            }
          }

          // Pass 2: Set final canonical keys
          for (const item of fieldsToSave) {
            try {
              await formTemplateApi.updateRunField(templateId, item.id, {
                fieldKey: item.key,
                label: item.label,
                dataType: item.dataType,
                tableIndex: item.tableIndex,
                tableRowIndex: 1,
                runIndex: item.runIndex,
              });
            } catch (err) {
              console.warn("Lỗi cập nhật key chính thức khi re-index:", err);
            }
          }
          queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
        }
      }
    },
    [templateId, queryClient, setDraftFields]
  );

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

    // Prepare temp IDs for columns
    const colTempDefs: { tempId: string; headerText: string }[] = [];
    for (let c = 0; c < numCols; c++) {
      const colNum = c + 1;
      colTempDefs.push({
        tempId: `col_temp_${Date.now()}_${c}`,
        headerText: `Cột ${colNum}`,
      });
    }

    // Build HTML table with auto-fitted column widths and FULL borders (Times New Roman 13pt)
    const colWidthPct = (100 / numCols).toFixed(2);
    let thCells = "";
    colTempDefs.forEach((col, idx) => {
      thCells += `<th class="border border-black font-bold bg-gray-100 text-center" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; font-weight: bold; text-align: center; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;" contenteditable="true" data-col-idx="${idx}">${col.headerText}</th>`;
    });

    const dataRowCount = Math.max(1, numRows - 1);
    let bodyRows = "";
    for (let r = 0; r < dataRowCount; r++) {
      let tdCells = "";
      colTempDefs.forEach((col, cIdx) => {
        if (r === 0) {
          tdCells += `<td class="border border-black bg-white text-center align-middle" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000; word-break: break-word; overflow-wrap: break-word;" contenteditable="true" data-col-idx="${cIdx}"><span class="template-variable-badge inline-flex items-center gap-1 bg-blue-50 text-blue-900 border border-blue-200 font-semibold rounded px-1.5 py-0.5 text-xs select-none" data-field-id="${col.tempId}" contenteditable="false">Khởi tạo biến...</span></td>`;
        } else {
          tdCells += `<td class="border border-black bg-white text-center align-middle" style="width: ${colWidthPct}%; min-width: 36px; max-width: ${colWidthPct}%; padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000;" contenteditable="true" data-col-idx="${cIdx}">&nbsp;</td>`;
        }
      });
      bodyRows += `<tr data-row="${r + 1}" class="${r === 0 ? "prototype-row" : ""}">${tdCells}</tr>`;
    }

    const tableEl = document.createElement("table");
    tableEl.className = "docx-table w-full border-collapse border border-black table-fixed custom-user-table my-3";
    tableEl.setAttribute("data-is-inserted", "true");
    tableEl.style.cssText = "width: 100%; table-layout: fixed; border-collapse: collapse; border: 1px solid #000000; font-family: 'Times New Roman', serif; font-size: 13pt; word-wrap: break-word; overflow-wrap: break-word; margin: 12px auto;";
    tableEl.innerHTML = `
      <thead><tr data-row="0" class="bg-gray-100 font-semibold" style="font-family: 'Times New Roman', serif; font-size: 13pt;">${thCells}</tr></thead>
      <tbody>${bodyRows}</tbody>
    `;

    const spacerP = document.createElement("p");
    spacerP.className = "docx-para";
    spacerP.innerHTML = "&nbsp;";

    // Insert table into DOM at target cursor position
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

    // Step 1: Pre-calculate table positions and user table numbers in DOM order
    await syncAndReindexAllTablesAndColumns(false);

    // Read real user-facing table number determined by its physical DOM position!
    const userTableNumber = parseInt(tableEl.getAttribute("data-user-table") || "1", 10);
    const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
    const tIdx = allTables.indexOf(tableEl);
    const rowIdx = 1;

    // Step 2: Automatically initialize variables for all columns in this new table
    const currentDrafts = [...useTemplateEditorStore.getState().draftFields];
    const usedKeys = new Set(currentDrafts.map((f) => f.fieldKey));
    const createdFields: TemplateFieldResponse[] = [];
    const toastId = toast.loading(`Đang chèn Bảng ${userTableNumber} và tự động khởi tạo sẵn các biến cột...`);

    for (let c = 0; c < colTempDefs.length; c++) {
      const col = colTempDefs[c];
      const colNum = c + 1;
      const baseKey = `cot_${userTableNumber}_${colNum}`;
      let colKey = baseKey;
      let counter = 2;
      while (usedKeys.has(colKey) || currentDrafts.some((f) => f.fieldKey === colKey)) {
        colKey = `${baseKey}_${counter++}`;
      }
      usedKeys.add(colKey);
      const colLabel = `Cột ${userTableNumber}.${colNum}`;

      try {
        const res = await formTemplateApi.saveRunField(templateId, {
          fieldKey: colKey,
          label: colLabel,
          dataType: "TEXT",
          tableIndex: tIdx >= 0 ? tIdx : 0,
          tableRowIndex: rowIdx,
          runIndex: c,
        });
        const saved = res.data.result;
        createdFields.push(saved);
        currentDrafts.push(saved);
        addDraftField(saved);

        const badge = (
          tableEl.querySelector(`[data-field-id="${col.tempId}"]`) ||
          previewRef.current.querySelector(`[data-field-id="${col.tempId}"]`)
        ) as HTMLElement | null;

        if (badge) {
          badge.setAttribute("data-field-id", saved.id);
          badge.setAttribute("data-field-key", saved.fieldKey);
          badge.className = getBadgeClassName(saved, false);
          badge.setAttribute("title", `[${saved.fieldKey}] (${saved.label}) - Nhấp để cấu hình`);
          badge.innerHTML = buildBadgeInnerHtml(saved);
        } else {
          const cell = tableEl.rows[1]?.cells[c];
          if (cell) {
            cell.innerHTML = `<span class="${getBadgeClassName(saved, false)}" data-field-id="${saved.id}" data-field-key="${saved.fieldKey}" contenteditable="false" title="[${saved.fieldKey}] (${saved.label}) - Nhấp để cấu hình">${buildBadgeInnerHtml(saved)}</span>`;
          }
        }
      } catch (err) {
        console.warn("Lỗi khởi tạo biến cột cho bảng:", err);
      }
    }

    toast.dismiss(toastId);

    // Sync state to zustand store and React Query cache immediately
    setDraftFields([...currentDrafts]);
    queryClient.setQueryData<TemplateFieldResponse[]>(
      ["run-fields", templateId],
      currentDrafts
    );

    // Step 3: Run comprehensive re-indexing to ensure all existing tables below are re-synchronized
    await syncAndReindexAllTablesAndColumns(true);
    queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });

    // Step 4: Persist Word HTML immediately so newly created table and variable badges are saved
    try {
      const cleanHtml = getCleanWordHtml();
      await formTemplateApi.saveWordContent(templateId, cleanHtml);
    } catch (saveErr) {
      console.warn("Lưu nội dung Word sau khi chèn bảng:", saveErr);
    }

    if (createdFields.length > 0) {
      setActiveFieldId(createdFields[0].id);
      setIsSidebarCollapsed(false);
      setSelectedTableFilter(userTableNumber);
      toast.success(
        `Đã chèn Bảng ${userTableNumber} (${numCols} cột x ${numRows} dòng) và tạo sẵn ${createdFields.length} biến cột!`
      );
    } else {
      toast.success(`Đã chèn Bảng ${userTableNumber} (${numCols} cột x ${numRows} dòng)!`);
    }

    updateDocStats();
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

    const menuWidth = 320;
    const menuHeight = 520;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 20);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 20);

    if (badge) {
      const fieldId = badge.getAttribute("data-field-id");
      const fieldKey = badge.getAttribute("data-field-key");
      const parentCell = badge.closest("td, th") as HTMLTableCellElement | null;
      const parentRow = parentCell?.closest("tr") as HTMLTableRowElement | null;
      const parentTable = parentCell?.closest("table") as HTMLTableElement | null;
      setContextMenu({
        isOpen: true,
        x,
        y,
        targetType: "VARIABLE",
        targetElement: badge,
        fieldId,
        fieldKey,
        cellEl: parentCell,
        rowEl: parentRow,
        tableEl: parentTable,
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

  const deleteFieldCleanly = useCallback(
    async (fid: string) => {
      if (!templateId || !fid) return;
      removeDraftField(fid);
      if (activeFieldIdRef.current === fid) {
        setActiveFieldId(null);
      }
      previewRef.current?.querySelector(`[data-field-id="${fid}"]`)?.remove();
      queryClient.setQueryData<TemplateFieldResponse[]>(
        ["run-fields", templateId],
        (old) => (old ? old.filter((f) => f.id !== fid) : [])
      );
      try {
        await formTemplateApi.deleteRunField(templateId, fid);
      } catch (err) {
        console.warn("Lỗi khi xóa field từ server:", fid, err);
      }
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      queryClient.invalidateQueries({ queryKey: ["preview-runs", templateId] });
    },
    [templateId, removeDraftField, setActiveFieldId, queryClient]
  );

  const handleInsertTableRowContext = async (cell?: HTMLTableCellElement | null, position: "ABOVE" | "BELOW" = "BELOW") => {
    const targetCell = cell || contextMenu?.cellEl;
    const tr = targetCell?.closest("tr");
    const table = tr?.closest("table");
    if (!tr || !table || !tr.parentElement) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }
    const newTr = tr.cloneNode(true) as HTMLTableRowElement;
    Array.from(newTr.querySelectorAll("td, th")).forEach((c) => {
      const badges = c.querySelectorAll(".template-variable-badge, [data-field-id]");
      badges.forEach((b) => b.remove());
      c.innerHTML = "&nbsp;";
      (c as HTMLElement).contentEditable = "true";
      c.removeAttribute("data-field-id");
      c.removeAttribute("data-field-key");
    });

    if (position === "ABOVE") {
      tr.parentElement.insertBefore(newTr, tr);
      toast.success("Đã thêm 1 dòng lên trên");
    } else {
      tr.parentElement.insertBefore(newTr, tr.nextSibling);
      toast.success("Đã thêm 1 dòng xuống dưới");
    }

    Array.from(table.rows).forEach((row, rIdx) => {
      row.setAttribute("data-row", String(rIdx));
      Array.from(row.cells).forEach((c, cIdx) => {
        c.setAttribute("data-row", String(rIdx));
        c.setAttribute("data-cell", String(cIdx));
      });
    });

    await syncAndReindexAllTablesAndColumns(true);
    await syncDomParagraphsAndFieldPositions(true);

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

    Array.from(table.rows).forEach((row, rIdx) => {
      row.setAttribute("data-row", String(rIdx));
      Array.from(row.cells).forEach((c, cIdx) => {
        c.setAttribute("data-row", String(rIdx));
        c.setAttribute("data-cell", String(cIdx));
        c.style.width = `${newColWidthPct}%`;
        c.style.maxWidth = `${newColWidthPct}%`;
      });
    });

    if (savedField) {
      setActiveFieldId(savedField.id);
      setIsSidebarCollapsed(false);
    }

    await syncAndReindexAllTablesAndColumns(true);
    await syncDomParagraphsAndFieldPositions(true);

    toast.success(`Đã thêm cột mới bên ${position === "LEFT" ? "trái" : "phải"} kèm biến [${newKey}]!`);
    updateDocStats();
    triggerDebouncedAutoSave();
  };

  const handleDeleteTableRowContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    const tr = targetCell?.closest("tr");
    const table = tr?.closest("table");
    if (!tr || !table || !tr.parentElement) {
      toast.info("Vui lòng nhấp vào một ô trong dòng cần xóa");
      return;
    }

    if (table.rows.length <= 1) {
      toast.warning("Bảng cần có ít nhất 1 dòng, không thể xóa dòng cuối cùng");
      return;
    }

    const badgesInRow = Array.from(tr.querySelectorAll(".template-variable-badge, [data-field-id]")) as HTMLElement[];
    const fieldIdsToDelete: string[] = [];
    badgesInRow.forEach((b) => {
      const fid = b.getAttribute("data-field-id");
      if (fid && !fieldIdsToDelete.includes(fid)) {
        fieldIdsToDelete.push(fid);
      }
    });

    for (const fid of fieldIdsToDelete) {
      await deleteFieldCleanly(fid);
    }

    tr.remove();

    Array.from(table.rows).forEach((row, rIdx) => {
      row.setAttribute("data-row", String(rIdx));
      Array.from(row.cells).forEach((c, cIdx) => {
        c.setAttribute("data-row", String(rIdx));
        c.setAttribute("data-cell", String(cIdx));
      });
    });

    await syncAndReindexAllTablesAndColumns(true);
    await syncDomParagraphsAndFieldPositions(true);

    updateDocStats();
    triggerDebouncedAutoSave();

    const countMsg = fieldIdsToDelete.length > 0 ? ` (đã hủy ${fieldIdsToDelete.length} biến liên kết)` : "";
    toast.success(`Đã xóa 1 dòng khỏi bảng${countMsg}`);
  };

  const handleDeleteTableColContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    const table = targetCell?.closest("table");
    if (!table || !targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong cột cần xóa");
      return;
    }

    const currentTotalCols = table.rows[0]?.cells.length || 0;
    if (currentTotalCols <= 1) {
      toast.warning("Bảng cần có ít nhất 1 cột, không thể xóa cột cuối cùng");
      return;
    }

    const colIdx = targetCell.cellIndex;
    const allDocTables = previewRef.current ? Array.from(previewRef.current.querySelectorAll("table")) : [];
    const physicalTIdx = allDocTables.indexOf(table);

    const fieldIdsToDelete: string[] = [];
    Array.from(table.rows).forEach((row) => {
      const cellInCol = row.cells[colIdx];
      if (cellInCol) {
        const badges = Array.from(cellInCol.querySelectorAll(".template-variable-badge, [data-field-id]")) as HTMLElement[];
        badges.forEach((b) => {
          const fid = b.getAttribute("data-field-id");
          if (fid && !fieldIdsToDelete.includes(fid)) {
            fieldIdsToDelete.push(fid);
          }
        });
      }
    });

    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    const tableField = currentDrafts.find((f) => f.tableIndex === physicalTIdx && f.dataType === "TABLE");
    if (tableField && tableField.tableColumns) {
      try {
        const parsed = JSON.parse(tableField.tableColumns);
        if (Array.isArray(parsed)) {
          const updatedCols = parsed.filter((_, idx) => idx !== colIdx);
          const newColsJson = JSON.stringify(updatedCols);
          const updatedField = { ...tableField, tableColumns: newColsJson };
          updateDraftField(updatedField);
          if (activeFieldId === tableField.id) {
            setEditTableColumns(updatedCols);
          }
          if (templateId) {
            await formTemplateApi.updateRunField(templateId, tableField.id, {
              fieldKey: tableField.fieldKey,
              label: tableField.label,
              dataType: "TABLE",
              tableColumns: newColsJson,
              tableIndex: tableField.tableIndex,
              tableRowIndex: tableField.tableRowIndex,
              runIndex: tableField.runIndex,
              paragraphIndex: tableField.paragraphIndex,
            }).catch(console.warn);
          }
        }
      } catch (err) {
        console.warn("Lỗi đồng bộ cấu hình cột bảng động:", err);
      }
    }

    for (const fid of fieldIdsToDelete) {
      await deleteFieldCleanly(fid);
    }

    Array.from(table.rows).forEach((row) => {
      if (row.cells[colIdx]) {
        row.deleteCell(colIdx);
      }
    });

    const remainingCols = table.rows[0]?.cells.length || 0;
    if (remainingCols > 0) {
      const newColWidthPct = (100 / remainingCols).toFixed(2);
      Array.from(table.rows).forEach((row, rIdx) => {
        row.setAttribute("data-row", String(rIdx));
        Array.from(row.cells).forEach((c, cIdx) => {
          c.setAttribute("data-row", String(rIdx));
          c.setAttribute("data-cell", String(cIdx));
          c.style.width = `${newColWidthPct}%`;
          c.style.maxWidth = `${newColWidthPct}%`;
        });
      });
    }

    await syncAndReindexAllTablesAndColumns(true);
    await syncDomParagraphsAndFieldPositions(true);

    updateDocStats();
    triggerDebouncedAutoSave();

    const countMsg = fieldIdsToDelete.length > 0 ? ` (đã hủy ${fieldIdsToDelete.length} biến trong cột)` : "";
    toast.success(`Đã xóa cột ${colIdx + 1} khỏi bảng${countMsg}`);
  };

  const handleDeleteWholeTableContext = async (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl;
    if (!tbl) {
      toast.info("Không tìm thấy bảng cần xóa");
      return;
    }

    const allDocTables = previewRef.current ? Array.from(previewRef.current.querySelectorAll("table")) : [];
    const physicalTIdx = allDocTables.indexOf(tbl);

    const badges = Array.from(tbl.querySelectorAll(".template-variable-badge, [data-field-id]")) as HTMLElement[];
    const fieldIdsToDelete: string[] = [];
    badges.forEach((b) => {
      const fid = b.getAttribute("data-field-id");
      if (fid && !fieldIdsToDelete.includes(fid)) {
        fieldIdsToDelete.push(fid);
      }
    });

    if (physicalTIdx >= 0) {
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      currentDrafts.forEach((f) => {
        if (f.tableIndex === physicalTIdx && !fieldIdsToDelete.includes(f.id)) {
          fieldIdsToDelete.push(f.id);
        }
      });
    }

    for (const fid of fieldIdsToDelete) {
      await deleteFieldCleanly(fid);
    }

    const container = tbl.closest(".docx-table-container");
    if (container) {
      container.remove();
    } else {
      tbl.remove();
    }

    await syncAndReindexAllTablesAndColumns(true);
    await syncDomParagraphsAndFieldPositions(true);

    updateDocStats();
    triggerDebouncedAutoSave();

    const countMsg = fieldIdsToDelete.length > 0 ? ` (đã hủy ${fieldIdsToDelete.length} biến liên kết)` : "";
    toast.success(`Đã xóa toàn bộ bảng${countMsg}`);
  };

  const handleClearCellContentContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) {
      toast.info("Vui lòng nhấp vào ô cần xóa nội dung");
      return;
    }

    const badges = Array.from(targetCell.querySelectorAll(".template-variable-badge, [data-field-id]")) as HTMLElement[];
    for (const b of badges) {
      const fid = b.getAttribute("data-field-id");
      if (fid) {
        await deleteFieldCleanly(fid);
      }
    }

    targetCell.innerHTML = "&nbsp;";
    await syncDomParagraphsAndFieldPositions(true);
    updateDocStats();
    triggerDebouncedAutoSave();
    toast.success("Đã xóa trắng nội dung ô và hủy liên kết biến");
  };

  const handleMergeCellRightContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }
    const nextCell = targetCell.nextElementSibling as HTMLTableCellElement | null;
    if (!nextCell) {
      toast.warning("Không có ô nào ở bên phải để gộp");
      return;
    }

    const targetHtml = targetCell.innerHTML.trim();
    const nextHtml = nextCell.innerHTML.trim();
    if (nextHtml && nextHtml !== "&nbsp;" && nextHtml !== "<br>") {
      if (targetHtml && targetHtml !== "&nbsp;" && targetHtml !== "<br>") {
        targetCell.innerHTML = `${targetHtml} ${nextHtml}`;
      } else {
        targetCell.innerHTML = nextHtml;
      }
    }

    const targetSpan = targetCell.colSpan || 1;
    const nextSpan = nextCell.colSpan || 1;
    targetCell.colSpan = targetSpan + nextSpan;

    const targetW = parseFloat(targetCell.style.width || "0");
    const nextW = parseFloat(nextCell.style.width || "0");
    if (targetW > 0 && nextW > 0) {
      const combinedW = (targetW + nextW).toFixed(2);
      targetCell.style.width = `${combinedW}%`;
      targetCell.style.maxWidth = `${combinedW}%`;
    }

    nextCell.remove();

    await syncDomParagraphsAndFieldPositions(true);
    updateDocStats();
    triggerDebouncedAutoSave();
    toast.success(`Đã gộp ô sang phải (Độ rộng: ${targetCell.colSpan} cột)`);
  };

  const handleMergeCellDownContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    const tr = targetCell?.closest("tr");
    const table = tr?.closest("table");
    if (!targetCell || !tr || !table) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }

    const nextTr = tr.nextElementSibling as HTMLTableRowElement | null;
    if (!nextTr) {
      toast.warning("Không có hàng nào bên dưới để gộp");
      return;
    }

    const colIdx = targetCell.cellIndex;
    const cellBelow = nextTr.cells[colIdx];
    if (!cellBelow) {
      toast.warning("Không tìm thấy ô tương ứng ở hàng bên dưới");
      return;
    }

    const targetHtml = targetCell.innerHTML.trim();
    const belowHtml = cellBelow.innerHTML.trim();
    if (belowHtml && belowHtml !== "&nbsp;" && belowHtml !== "<br>") {
      if (targetHtml && targetHtml !== "&nbsp;" && targetHtml !== "<br>") {
        targetCell.innerHTML = `${targetHtml}<br/>${belowHtml}`;
      } else {
        targetCell.innerHTML = belowHtml;
      }
    }

    const targetRowSpan = targetCell.rowSpan || 1;
    const belowRowSpan = cellBelow.rowSpan || 1;
    targetCell.rowSpan = targetRowSpan + belowRowSpan;

    cellBelow.remove();

    await syncDomParagraphsAndFieldPositions(true);
    updateDocStats();
    triggerDebouncedAutoSave();
    toast.success(`Đã gộp ô xuống dưới (Độ cao: ${targetCell.rowSpan} dòng)`);
  };

  const handleSplitCellContext = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong bảng");
      return;
    }

    const colSpan = targetCell.colSpan || 1;
    const rowSpan = targetCell.rowSpan || 1;

    if (colSpan <= 1 && rowSpan <= 1) {
      toast.info("Ô này chưa bị gộp, không cần tách");
      return;
    }

    const table = targetCell.closest("table");

    if (colSpan > 1) {
      for (let i = 1; i < colSpan; i++) {
        const newCell = document.createElement("td");
        newCell.className = targetCell.className;
        newCell.style.cssText = targetCell.style.cssText;
        newCell.style.width = "";
        newCell.style.maxWidth = "";
        newCell.contentEditable = "true";
        newCell.innerHTML = "&nbsp;";
        targetCell.parentElement?.insertBefore(newCell, targetCell.nextSibling);
      }
      targetCell.colSpan = 1;
    }

    if (rowSpan > 1) {
      targetCell.rowSpan = 1;
      const tr = targetCell.closest("tr");
      let currTr = tr?.nextElementSibling as HTMLTableRowElement | null;
      for (let r = 1; r < rowSpan && currTr; r++) {
        const newCell = currTr.insertCell(Math.min(targetCell.cellIndex, currTr.cells.length));
        newCell.className = targetCell.className;
        newCell.style.cssText = targetCell.style.cssText;
        newCell.style.width = "";
        newCell.style.maxWidth = "";
        newCell.contentEditable = "true";
        newCell.innerHTML = "&nbsp;";
        currTr = currTr.nextElementSibling as HTMLTableRowElement | null;
      }
    }

    if (table) {
      handleDistributeTableColsEvenly(table);
    }

    await syncDomParagraphsAndFieldPositions(true);
    updateDocStats();
    triggerDebouncedAutoSave();
    toast.success("Đã tách ô về kích thước chuẩn");
  };

  const handleSetCellTextAlign = (align: "left" | "center" | "right" | "justify", cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) return;
    targetCell.style.textAlign = align;
    Array.from(targetCell.querySelectorAll("p, .docx-para")).forEach((p) => {
      (p as HTMLElement).style.textAlign = align;
    });
    triggerDebouncedAutoSave();
    toast.success(`Đã căn ${align === "left" ? "trái" : align === "center" ? "giữa" : align === "right" ? "phải" : "đều"} cho ô`);
  };

  const handleSetCellVerticalAlign = (vAlign: "top" | "middle" | "bottom", cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) return;
    targetCell.style.verticalAlign = vAlign;
    triggerDebouncedAutoSave();
    toast.success(`Đã căn dọc ${vAlign === "top" ? "đỉnh" : vAlign === "middle" ? "giữa" : "đáy"} cho ô`);
  };

  const handleSetCellBgColor = (color: string, cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) return;
    targetCell.style.backgroundColor = color;
    triggerDebouncedAutoSave();
    toast.success("Đã đổi màu nền ô");
  };

  const handleDistributeTableColsEvenly = (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl;
    if (!tbl) return;
    const numCols = tbl.rows[0]?.cells.length || 0;
    if (numCols > 0) {
      const pct = (100 / numCols).toFixed(2) + "%";
      Array.from(tbl.rows).forEach((row) => {
        Array.from(row.cells).forEach((c) => {
          c.style.width = pct;
          c.style.maxWidth = pct;
        });
      });
      triggerDebouncedAutoSave();
      toast.success(`Đã chia đều độ rộng cho ${numCols} cột`);
    }
  };

  const handleToggleCellBottomBorder = (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || lastActiveCellRef.current || (contextMenu?.cellEl ?? null);
    if (!targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong bảng để chỉnh viền");
      return;
    }
    const currentBottom = targetCell.style.borderBottom || "";
    const hasBottom = currentBottom && !currentBottom.includes("none") && !currentBottom.includes("0px");
    if (hasBottom) {
      targetCell.style.borderBottom = "none";
      toast.success("Đã xóa gạch viền dưới của ô");
    } else {
      targetCell.style.borderBottom = "1.5pt solid #000000";
      toast.success("Đã thêm gạch viền dưới ô (Bottom border)");
    }
    triggerDebouncedAutoSave();
  };

  const handleToggleCellAllBorders = (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || lastActiveCellRef.current || (contextMenu?.cellEl ?? null);
    if (!targetCell) {
      toast.info("Vui lòng nhấp vào một ô trong bảng để chỉnh viền");
      return;
    }
    const currentBorder = targetCell.style.border || "";
    const hasBorder = currentBorder && !currentBorder.includes("none") && !currentBorder.includes("0px");
    if (hasBorder) {
      targetCell.style.border = "none";
      toast.success("Đã xóa toàn bộ viền ô");
    } else {
      targetCell.style.border = "1px solid #000000";
      toast.success("Đã đóng khung viền cho ô này");
    }
    triggerDebouncedAutoSave();
  };

  const handleClearCellBorder = (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || lastActiveCellRef.current || (contextMenu?.cellEl ?? null);
    if (!targetCell) return;
    targetCell.style.border = "none";
    triggerDebouncedAutoSave();
    toast.success("Đã xóa viền cho ô này");
  };

  const handleToggleTableFullBorder = (table?: HTMLTableElement | null, enable: boolean = true) => {
    const tbl = table || contextMenu?.tableEl;
    if (!tbl) return;
    if (enable) {
      tbl.classList.remove("docx-table-borderless");
      tbl.classList.add("docx-table-bordered");
      tbl.removeAttribute("data-borderless");
      tbl.style.borderCollapse = "collapse";
      tbl.style.border = "1px solid #000000";
      Array.from(tbl.rows).forEach((r) =>
        Array.from(r.cells).forEach((c) => {
          c.style.border = "1px solid #000000";
        })
      );
      toast.success("Đã bật toàn bộ khung viền bảng");
    } else {
      tbl.classList.remove("docx-table-bordered");
      tbl.classList.add("docx-table-borderless");
      tbl.setAttribute("data-borderless", "true");
      tbl.style.border = "none";
      Array.from(tbl.rows).forEach((r) =>
        Array.from(r.cells).forEach((c) => {
          c.style.border = "none";
        })
      );
      toast.success("Đã ẩn toàn bộ viền bảng");
    }
    triggerDebouncedAutoSave();
  };

    const handleApplySignatureSize = async (
      fieldId: string,
      newWidth: number,
      newHeight: number,
      newWrapMode?: WordWrapMode
    ) => {
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const existing = currentDrafts.find((f) => f.id === fieldId);
      let oldCfg: Record<string, any> = {};
      if (existing?.tableColumns) {
        try {
          oldCfg = JSON.parse(existing.tableColumns);
        } catch {}
      }
      const wrapMode = newWrapMode || oldCfg.wrapMode || "inline";
      let left = oldCfg.left ?? null;
      let top = oldCfg.top ?? null;

      // 1. Update DOM badge in previewRef
      if (previewRef.current) {
        const badge = previewRef.current.querySelector(`[data-field-id="${fieldId}"]`) as HTMLElement | null;
        if (badge) {
          if ((wrapMode === "front" || wrapMode === "behind") && (left == null || top == null)) {
            const bRect = badge.getBoundingClientRect();
            const pRect = previewRef.current.getBoundingClientRect();
            const scale = zoomLevel / 100;
            left = Math.round((bRect.left - pRect.left) / scale);
            top = Math.round((bRect.top - pRect.top) / scale);
          } else if (wrapMode === "inline") {
            left = null;
            top = null;
            badge.removeAttribute("data-left");
            badge.removeAttribute("data-top");
            if (badge.parentElement === previewRef.current) {
              const allPs = getTopLevelParagraphs(previewRef.current);
              const targetP = (existing?.paragraphIndex != null && allPs[existing.paragraphIndex]) ? allPs[existing.paragraphIndex] : (allPs[0] || previewRef.current);
              if (targetP && targetP !== previewRef.current) {
                insertBadgeAtCharOffset(targetP, badge, existing?.startOffset ?? 0);
              }
            }
          }
          applyImageWrapStyles(badge, wrapMode, left, top, newWidth, newHeight);
          badge.setAttribute("data-img-width", String(newWidth));
          badge.setAttribute("data-img-height", String(newHeight));
          const updatedCfgDom = JSON.stringify({ ...oldCfg, width: newWidth, height: newHeight, wrapMode, left, top });
          badge.innerHTML = buildBadgeInnerHtml({
            ...(existing || {}),
            id: fieldId,
            dataType: "IMAGE",
            label: existing?.label || "Chữ ký",
            fieldKey: existing?.fieldKey || badge.getAttribute("data-field-key") || "",
            tableColumns: updatedCfgDom,
          } as TemplateFieldResponse);
        }
      }

      setEditImageWidth(newWidth);
      setEditImageHeight(newHeight);
      setEditImageWrapMode(wrapMode);
      if (left != null) setEditImageLeft(left);
      if (top != null) setEditImageTop(top);

      const updatedCfg = JSON.stringify({ ...oldCfg, width: newWidth, height: newHeight, wrapMode, left, top });

      // 2. Update store
      if (existing) {
        const updatedField = { ...existing, tableColumns: updatedCfg };
        updateDraftField(updatedField);
        if (templateId) {
          queryClient.setQueryData<TemplateFieldResponse[]>(
            ["run-fields", templateId],
            (old) => (old ? old.map((f) => (f.id === fieldId ? updatedField : f)) : [updatedField])
          );
        }

        // 3. Save to backend
        try {
          await formTemplateApi.updateRunField(templateId!, fieldId, {
            fieldKey: existing.fieldKey,
            label: existing.label,
            dataType: existing.dataType,
            paragraphIndex: existing.paragraphIndex,
            runIndex: existing.runIndex,
            startOffset: existing.startOffset,
            endOffset: existing.endOffset,
            tableIndex: existing.tableIndex,
            tableRowIndex: existing.tableRowIndex,
            tableColumns: updatedCfg,
          });
          toast.success(`Đã cập nhật chữ ký: ${newWidth} × ${newHeight} px (${wrapMode === "inline" ? "Trong dòng" : "Nổi đè"})`);
          triggerDebouncedAutoSave();
        } catch (err) {
          console.warn("Failed to save signature settings:", err);
          toast.error("Không thể lưu cấu hình chữ ký lên máy chủ");
        }
      }
      setSignatureSizeState(null);
    };

  const handleSelectWrapMode = async (
    wrapMode: WordWrapMode,
    targetType: "IMAGE_BADGE" | "IMG_ELEMENT",
    fieldId?: string,
    imgEl?: HTMLImageElement | null
  ) => {
    if (targetType === "IMAGE_BADGE" && fieldId && previewRef.current) {
      const badge = previewRef.current.querySelector(`[data-field-id="${fieldId}"]`) as HTMLElement | null;
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const existing = currentDrafts.find((f) => f.id === fieldId);
      if (!existing) return;

      let w = 194;
      let h = 124;
      let left: number | null = null;
      let top: number | null = null;

      let oldCfg: Record<string, any> = {};
      if (existing.tableColumns) {
        try {
          const cfg = JSON.parse(existing.tableColumns);
          oldCfg = cfg;
          if (cfg.width) w = cfg.width;
          if (cfg.height) h = cfg.height;
          if (cfg.left !== undefined) left = cfg.left;
          if (cfg.top !== undefined) top = cfg.top;
        } catch {}
      }

      // If switching to floating (front or behind)
      if ((wrapMode === "front" || wrapMode === "behind") && badge) {
        if (left == null || top == null) {
          const bRect = badge.getBoundingClientRect();
          const pRect = previewRef.current.getBoundingClientRect();
          const scale = pRect.width / previewRef.current.offsetWidth || 1;
          left = Math.round((bRect.left - pRect.left) / scale - previewRef.current.clientLeft);
          top = Math.round((bRect.top - pRect.top) / scale - previewRef.current.clientTop);
        }
      } else if (badge) {
        // Switching to inline: return to document text flow
        left = null;
        top = null;
        badge.removeAttribute("data-left");
        badge.removeAttribute("data-top");
        if (badge.parentElement === previewRef.current) {
          const bRect = badge.getBoundingClientRect();
          const range = getCaretRangeFromPoint(bRect.left + bRect.width / 2, bRect.top + bRect.height / 2);
          let targetContainer: HTMLElement | null = null;
          let offset = 0;
          if (range && previewRef.current.contains(range.startContainer)) {
            targetContainer = ((range.startContainer instanceof HTMLElement ? range.startContainer : range.startContainer.parentElement)?.closest("p, .docx-para, td, th") || range.startContainer.parentElement) as HTMLElement | null;
            if (targetContainer) {
              offset = getCharOffsetInContainer(targetContainer, range.startContainer, range.startOffset);
            }
          }
          if (!targetContainer) {
            const allPs = getTopLevelParagraphs(previewRef.current);
            targetContainer = (existing.paragraphIndex != null && allPs[existing.paragraphIndex]) ? allPs[existing.paragraphIndex] : (allPs[0] || previewRef.current);
          }
          if (targetContainer && targetContainer !== previewRef.current) {
            insertBadgeAtCharOffset(targetContainer, badge, offset);
          }
        }
      }

      const updatedConfigStr = JSON.stringify({ ...oldCfg, width: w, height: h, wrapMode, left, top });

      if (badge) {
        applyImageWrapStyles(badge, wrapMode, left, top, w, h);
        badge.innerHTML = buildBadgeInnerHtml({
          ...existing,
          tableColumns: updatedConfigStr,
        });
      }
      const updatedField = { ...existing, tableColumns: updatedConfigStr };
      updateDraftField(updatedField);
      setEditImageWrapMode(wrapMode);
      if (left != null) setEditImageLeft(left);
      if (top != null) setEditImageTop(top);

      try {
        await formTemplateApi.updateRunField(templateId!, fieldId, {
          fieldKey: existing.fieldKey,
          label: existing.label,
          dataType: existing.dataType,
          paragraphIndex: existing.paragraphIndex,
          runIndex: existing.runIndex,
          startOffset: existing.startOffset,
          endOffset: existing.endOffset,
          tableIndex: existing.tableIndex,
          tableRowIndex: existing.tableRowIndex,
          tableColumns: updatedConfigStr,
        });
        toast.success(`Đã đổi chế độ bố trí: ${WORD_WRAP_OPTIONS.find(option => option.key === wrapMode)?.viLabel || wrapMode}`);
        triggerDebouncedAutoSave();
      } catch {
        toast.error("Không thể lưu cấu hình bố trí");
      }
    } else if (targetType === "IMG_ELEMENT" && imgEl && previewRef.current) {
      const scale = previewRef.current.getBoundingClientRect().width / previewRef.current.offsetWidth || 1;
      let left: number | null = null;
      let top: number | null = null;
      if (wrapMode === "front" || wrapMode === "behind") {
        const iRect = imgEl.getBoundingClientRect();
        const pRect = previewRef.current.getBoundingClientRect();
        left = Math.round((iRect.left - pRect.left) / scale - previewRef.current.clientLeft);
        top = Math.round((iRect.top - pRect.top) / scale - previewRef.current.clientTop);
      }
      applyImageWrapStyles(imgEl, wrapMode, left, top);
      toast.success(`Đã đổi chế độ bố trí cho hình ảnh: ${wrapMode.toUpperCase()}`);
      updateDocStats();
      triggerDebouncedAutoSave();
    }
  };

  const handleMoveTable = async (targetTable: HTMLTableElement | number | null | undefined, direction: "UP" | "DOWN") => {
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

    // Bảo vệ bảng cố định: Table 0 (Quốc hiệu tiêu ngữ) hoặc Table chữ ký không di chuyển
    if (currIdx === 0 || isSignatureLayoutTable(currTable) || !isDataTable(currTable)) {
      toast.info("Bảng định dạng cố định này không thể di chuyển");
      return;
    }

    const currWrapper = (currTable.closest(".docx-table-container") || currTable) as HTMLElement;
    const rootContainer = (currWrapper.parentElement || previewRef.current.querySelector(".docx-runs-preview") || previewRef.current) as HTMLElement;
    const topBlocks = Array.from(rootContainer.children) as HTMLElement[];
    const currBlockIdx = topBlocks.indexOf(currWrapper);

    if (currBlockIdx === -1) {
      toast.warning("Không tìm thấy vị trí bảng trong văn bản");
      return;
    }

    // Ranh giới an toàn: không chèn trước Table 0 (Quốc hiệu tiêu ngữ) hoặc sau Table chữ ký
    const headerBoundaryIdx = topBlocks.findIndex((b) => {
      const tbl = b.tagName.toLowerCase() === "table" ? b : b.querySelector("table");
      return tbl && !isDataTable(tbl as HTMLTableElement);
    });
    const safeMinIdx = Math.max(1, headerBoundaryIdx >= 0 ? headerBoundaryIdx + 1 : 1);

    const sigTable = allTables.find(isSignatureLayoutTable);
    const sigBlock = sigTable ? (sigTable.closest(".docx-table-container") || sigTable) : null;
    const sigBlockIdx = sigBlock ? topBlocks.indexOf(sigBlock as HTMLElement) : -1;
    const safeMaxIdx = sigBlockIdx >= 0 ? sigBlockIdx - 1 : topBlocks.length - 1;

    let targetBlock: HTMLElement | null = null;

    if (direction === "UP") {
      // Tìm khối nội dung hoặc Data Table có ý nghĩa phía trên
      for (let i = currBlockIdx - 1; i >= safeMinIdx; i--) {
        const blk = topBlocks[i];
        if (blk.getAttribute("data-ui-only") === "true") continue;
        const text = blk.textContent?.trim() || "";
        const hasTbl = blk.tagName.toLowerCase() === "table" || !!blk.querySelector("table");
        if (hasTbl || (text !== "" && text !== "\u00a0")) {
          targetBlock = blk;
          break;
        }
      }

      if (!targetBlock) {
        toast.info("Bảng đã ở vị trí trên cùng cho phép của tài liệu");
        return;
      }

      rootContainer.insertBefore(currWrapper, targetBlock);
    } else {
      // DOWN: Tìm khối nội dung hoặc Data Table có ý nghĩa phía dưới
      for (let i = currBlockIdx + 1; i <= safeMaxIdx; i++) {
        const blk = topBlocks[i];
        if (blk.getAttribute("data-ui-only") === "true") continue;
        const text = blk.textContent?.trim() || "";
        const hasTbl = blk.tagName.toLowerCase() === "table" || !!blk.querySelector("table");
        if (hasTbl || (text !== "" && text !== "\u00a0")) {
          targetBlock = blk;
          break;
        }
      }

      if (!targetBlock) {
        toast.info("Bảng đã ở vị trí dưới cùng cho phép của tài liệu");
        return;
      }

      rootContainer.insertBefore(currWrapper, targetBlock.nextSibling);
    }

    ensureParagraphBetweenAdjacentTables(rootContainer);

    // Re-index all tables and column variables immediately to reflect new DOM order!
    await syncAndReindexAllTablesAndColumns(true);

    setDomRevision((r) => r + 1);
    toast.success(`Đã dời bảng ${direction === "UP" ? "lên trên" : "xuống dưới"} và tự động đồng bộ lại thứ tự các bảng!`);
    updateDocStats();
    persistFullDocumentAndVariables();

    // Tự động định vị lại floating toolbar và cuộn mượt đến bảng sau khi di chuyển
    setTimeout(() => {
      if (previewRef.current && currTable.isConnected) {
        const scale = zoomLevel / 100;
        const tableRect = currTable.getBoundingClientRect();
        const previewRect = previewRef.current.getBoundingClientRect();
        const top = (tableRect.top - previewRect.top) / scale;
        const left = (tableRect.left - previewRect.left) / scale;
        const newUserTableNum = parseInt(currTable.getAttribute("data-user-table") || "1", 10);
        setHoveredTableState({
          tableEl: currTable,
          userTableNum: newUserTableNum,
          top,
          left,
          width: tableRect.width / scale,
        });
        currTable.scrollIntoView({ behavior: "smooth", block: "nearest" });
      }
    }, 50);
  };

  const handleAutoFitTableVariables = useCallback(
    (tableEl?: HTMLTableElement | null) => {
      const targetTable = tableEl || (hoveredTableState?.tableEl as HTMLTableElement | null);
      if (!targetTable || !previewRef.current) return;

      const cells = Array.from(targetTable.querySelectorAll("td, th")) as HTMLElement[];

      cells.forEach((cell) => {
        if (cell.closest("tr") === targetTable.rows[0] || cell.closest("table") !== targetTable) return;
        const badges = Array.from(cell.querySelectorAll(".template-variable-badge")) as HTMLElement[];
        if (badges.length === 0) return;

        // Clean up any extra duplicate badges in this cell
        if (badges.length > 1) {
          for (let b = 1; b < badges.length; b++) {
            badges[b].remove();
          }
        }

        const badge = badges[0];
        badge.removeAttribute("data-line-break");
        badge.classList.remove("badge-multiline");

        // Allow neat auto-wrap between whole word segments only
        badge.style.maxWidth = "100%";
        badge.style.width = "auto";
        badge.style.overflow = "visible";
        badge.style.whiteSpace = "normal";
        badge.style.wordBreak = "normal";
        badge.style.overflowWrap = "normal";
        badge.style.height = "auto";
        badge.style.minHeight = "18px";
        badge.style.maxHeight = "none";
        badge.style.boxSizing = "border-box";
        badge.style.margin = "1px auto";
        badge.style.display = "inline-flex";
        badge.style.flexWrap = "wrap";
        badge.style.alignItems = "center";
        badge.style.justifyContent = "center";
        badge.style.textAlign = "center";
        badge.style.lineHeight = "1.2";

        const textSpan = badge.querySelector(".badge-text") as HTMLElement | null;
        if (textSpan) {
          textSpan.style.overflow = "visible";
          textSpan.style.textOverflow = "clip";
          textSpan.style.whiteSpace = "normal";
          textSpan.style.wordBreak = "normal";
          textSpan.style.overflowWrap = "normal";
          textSpan.style.display = "inline";
          textSpan.style.textAlign = "center";
          textSpan.style.maxWidth = "100%";
          textSpan.style.lineHeight = "1.2";

          const fieldKey = badge.getAttribute("data-field-key");
          if (fieldKey) {
            textSpan.innerHTML = formatKeyWithWordBreakSpans(fieldKey);
          }
        }

        const cellWidth = cell.getBoundingClientRect().width;
        if (cellWidth > 0 && cellWidth < 55) {
          badge.style.fontSize = "9.5px";
          badge.style.padding = "1px 3px";
        } else if (cellWidth > 0 && cellWidth < 90) {
          badge.style.fontSize = "10px";
          badge.style.padding = "1.5px 3.5px";
        } else {
          badge.style.fontSize = "10.5px";
          badge.style.padding = "1.5px 4.5px";
        }

      });

    },
    [hoveredTableState]
  );

  const handleAddVariableToCell = async (cell?: HTMLTableCellElement | null) => {
    const targetCell = cell || contextMenu?.cellEl;
    if (!targetCell) return;
    const colIdx = targetCell.cellIndex;
    const table = targetCell.closest("table");
    const container = targetCell.closest(".docx-table-container");
    const userTableNum = container?.getAttribute("data-user-table") || table?.getAttribute("data-user-table") || "1";

    const headerCell = table?.rows[0]?.cells[colIdx];
    const rawHeaderText = (headerCell?.innerText || headerCell?.textContent || "").trim();
    const headerText = rawHeaderText.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
    const generic = isGenericHeader(headerText);

    let baseKey: string;
    let label: string;

    if (!generic) {
      label = headerText;
      baseKey = slugifyHeaderToKey(headerText, `cot_${userTableNum}_${colIdx + 1}`);
    } else {
      label = `Cột ${userTableNum}.${colIdx + 1}`;
      baseKey = `cot_${userTableNum}_${colIdx + 1}`;
    }

    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    let key = baseKey;
    let counter = 2;
    while (currentDrafts.some((f) => f.fieldKey === key)) {
      key = `${baseKey}_${counter++}`;
    }

    const allTables = previewRef.current
      ? (Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[])
      : [];
    const tIdx = table ? allTables.indexOf(table) : 0;
    const row = targetCell.closest("tr");
    const rowIdx = row ? row.rowIndex : 1;

    try {
      const res = await formTemplateApi.saveRunField(templateId!, {
        fieldKey: key,
        label,
        dataType: "TEXT",
        tableIndex: tIdx >= 0 ? tIdx : 0,
        tableRowIndex: rowIdx,
        runIndex: colIdx,
      });
      const saved = res.data.result;
      addDraftField(saved);
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      targetCell.innerHTML = `<span class="${getBadgeClassName(saved, false)}" data-field-id="${saved.id}" data-field-key="${saved.fieldKey}" contenteditable="false" title="[${saved.fieldKey}] (${saved.label}) - Nhấp để cấu hình kiểu dữ liệu">${buildBadgeInnerHtml(saved)}</span>`;
      setActiveFieldId(saved.id);
      setIsSidebarCollapsed(false);
      toast.success(`Đã gán biến [${key}] (${label}) cho ô này!`);
      if (table) {
        handleAutoFitTableVariables(table);
      }
      updateDocStats();
      triggerDebouncedAutoSave();
    } catch (err: any) {
      toast.error(err?.message || "Không thể gán biến cho ô");
    }
  };

  const handleScanTableVariablesFromHeaders = async (table?: HTMLTableElement | null) => {
    const tbl = table || contextMenu?.tableEl || (hoveredTableState?.tableEl as HTMLTableElement | null);
    if (!tbl || !templateId || !previewRef.current) {
      toast.warning("Không tìm thấy bảng để quét");
      return;
    }

    const allDocTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
    const tIdx = allDocTables.indexOf(tbl);
    if (tIdx < 0) return;

    const userTableNum = tbl.getAttribute("data-user-table") || String(tIdx + 1);
    const headerRow = tbl.rows[0];
    if (!headerRow || headerRow.cells.length === 0) {
      toast.warning("Bảng không có hàng tiêu đề");
      return;
    }

    // Ensure table has at least 2 rows (row 0 is header, row 1 is prototype row for variables)
    if (tbl.rows.length <= 1) {
      const dataRow = tbl.insertRow(1);
      dataRow.setAttribute("data-row", "1");
      dataRow.className = "prototype-row";
      for (let ci = 0; ci < headerRow.cells.length; ci++) {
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

    const row1 = tbl.rows[1];
    const currentDrafts = [...useTemplateEditorStore.getState().draftFields];

    // Ensure row1 has the exact same number of cells as headerRow
    while (row1.cells.length < headerRow.cells.length) {
      const newCi = row1.cells.length;
      const c = row1.insertCell(newCi);
      c.className = "border border-black bg-white text-center align-middle";
      c.style.cssText = "padding: 6px 4px; font-family: 'Times New Roman', serif; font-size: 13pt; border: 1px solid #000000; text-align: center;";
      c.setAttribute("data-t", String(tIdx));
      c.setAttribute("data-row", "1");
      c.setAttribute("data-cell", String(newCi));
      c.innerHTML = "&nbsp;";
    }

    let createdCount = 0;
    const toastId = toast.loading("Đang quét tiêu đề và tạo biến cho các cột...");

    for (let ci = 0; ci < headerRow.cells.length; ci++) {
      const headerCell = headerRow.cells[ci];
      const dataCell = row1.cells[ci];

      const rawHeaderText = (headerCell.innerText || headerCell.textContent || "").trim();
      const headerText = rawHeaderText.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();

      const generic = isGenericHeader(headerText);
      const fallbackKey = `cot_${userTableNum}_${ci + 1}`;
      const fallbackLabel = `Cột ${userTableNum}.${ci + 1}`;

      // Clean up duplicate badges if multiple badges were placed in this single cell
      const cellBadges = Array.from(dataCell.querySelectorAll(".template-variable-badge")) as HTMLElement[];
      if (cellBadges.length > 1) {
        for (let b = 1; b < cellBadges.length; b++) {
          cellBadges[b].remove();
        }
      }

      // Check if dataCell already has a variable badge: update it if header changed
      const existingBadge = cellBadges[0] || null;
      if (existingBadge) {
        const fieldId = existingBadge.getAttribute("data-field-id");
        const oldKey = existingBadge.getAttribute("data-field-key");
        const existingField = currentDrafts.find((f) => (fieldId && f.id === fieldId) || (oldKey && f.fieldKey === oldKey));
        if (existingField && existingField.dataType !== "IMAGE") {
          let colKey: string;
          let colLabel: string;
          if (!generic) {
            colLabel = headerText;
            const baseKey = slugifyHeaderToKey(headerText, fallbackKey);
            colKey = baseKey;
            let counter = 2;
            while (currentDrafts.some((f) => f.id !== existingField.id && f.fieldKey === colKey)) {
              colKey = `${baseKey}_${counter++}`;
            }
          } else {
            colKey = fallbackKey;
            colLabel = fallbackLabel;
            let counter = 2;
            while (currentDrafts.some((f) => f.id !== existingField.id && f.fieldKey === colKey)) {
              colKey = `${fallbackKey}_${counter++}`;
            }
          }

          try {
            const res = await formTemplateApi.updateRunField(templateId, existingField.id, {
              fieldKey: colKey,
              label: colLabel,
              dataType: existingField.dataType,
              paragraphIndex: existingField.paragraphIndex,
              runIndex: ci,
              startOffset: existingField.startOffset,
              endOffset: existingField.endOffset,
              tableIndex: tIdx,
              tableRowIndex: 1,
              tableColumns: undefined,
            });
            const saved = res.data.result;
            Object.assign(existingField, saved);
            existingBadge.setAttribute("data-field-key", colKey);
            existingBadge.removeAttribute("data-line-break");
            existingBadge.classList.remove("badge-multiline");
            existingBadge.setAttribute("title", `[${colKey}] (${colLabel}) - Nhấp để cấu hình`);
            existingBadge.innerHTML = buildBadgeInnerHtml(existingField);
            createdCount++;
          } catch (err) {
            console.warn("Failed to update field for column:", ci, err);
          }
        }
        continue;
      }

      let colKey: string;
      let colLabel: string;

      if (!generic) {
        colLabel = headerText;
        const baseKey = slugifyHeaderToKey(headerText, fallbackKey);
        colKey = baseKey;
        let counter = 2;
        while (currentDrafts.some((f) => f.fieldKey === colKey)) {
          colKey = `${baseKey}_${counter++}`;
        }
      } else {
        colKey = fallbackKey;
        colLabel = fallbackLabel;
        let counter = 2;
        while (currentDrafts.some((f) => f.fieldKey === colKey)) {
          colKey = `${fallbackKey}_${counter++}`;
        }
      }

      try {
        const res = await formTemplateApi.saveRunField(templateId, {
          fieldKey: colKey,
          label: colLabel,
          dataType: "TEXT",
          tableIndex: tIdx,
          tableRowIndex: 1,
          runIndex: ci,
        });
        const saved = res.data.result;
        addDraftField(saved);
        currentDrafts.push(saved);

        dataCell.innerHTML = `<span class="${getBadgeClassName(saved, false)}" data-field-id="${saved.id}" data-field-key="${saved.fieldKey}" contenteditable="false" title="[${saved.fieldKey}] (${saved.label}) - Nhấp để cấu hình">${buildBadgeInnerHtml(saved)}</span>`;
        createdCount++;
      } catch (err) {
        console.warn("Failed to create field for column:", ci, err);
      }
    }

    // Sync state to zustand store and React Query cache immediately
    setDraftFields([...currentDrafts]);
    queryClient.setQueryData<TemplateFieldResponse[]>(
      ["run-fields", templateId],
      currentDrafts
    );

    await syncAndReindexAllTablesAndColumns(true);
    handleAutoFitTableVariables(tbl);
    queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });

    // Persist Word HTML immediately
    try {
      const cleanHtml = getCleanWordHtml();
      await formTemplateApi.saveWordContent(templateId, cleanHtml);
    } catch (saveErr) {
      console.warn("Lưu nội dung Word sau khi quét tiêu đề bảng:", saveErr);
    }

    toast.dismiss(toastId);
    if (createdCount > 0) {
      toast.success(`Đã quét và tạo thành công ${createdCount} biến từ tiêu đề cột của Bảng ${userTableNum}!`);
      setIsSidebarCollapsed(false);
      setSelectedTableFilter(parseInt(userTableNum, 10));
    } else {
      toast.success(`Đã đồng bộ lại tên biến từ tiêu đề cột của Bảng ${userTableNum}!`);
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
    const isImage = newType === "IMAGE";
    try {
      let defaultImageConfig = field.tableColumns;
      if (isImage) {
        const domBadge = previewRef.current?.querySelector(`[data-field-id="${field.id}"]`);
        const inTable = (field.tableIndex != null && field.tableIndex >= 0) || Boolean(domBadge?.closest("td, th, table"));
        try {
          const parsed = field.tableColumns ? JSON.parse(field.tableColumns) : {};
          defaultImageConfig = JSON.stringify({
            ...parsed,
            width: parsed.width || 194,
            height: parsed.height || 124,
            wrapMode: inTable ? "inline" : (parsed.wrapMode || "front"),
            left: inTable ? null : parsed.left,
            top: inTable ? null : parsed.top,
            align: inTable ? "center" : (parsed.align || "left"),
            imageUrl: parsed.imageUrl,
            imageKey: parsed.imageKey,
            cellIndex: inTable && typeof parsed.cellIndex === "number" ? parsed.cellIndex : (field.runIndex ?? 0),
            isLayoutTable: inTable ? true : undefined,
          });
        } catch {
          defaultImageConfig = JSON.stringify({
            width: 194,
            height: 124,
            wrapMode: inTable ? "inline" : "front",
            align: inTable ? "center" : "left",
            isLayoutTable: inTable ? true : undefined,
          });
        }
      }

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
        tableColumns: isImage ? defaultImageConfig : field.tableColumns,
      });
      const updated = {
        ...res.data.result,
      };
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

  const handleConvertImageToSignatureVar = async (img?: HTMLImageElement | null) => {
    if (!img) return;
    const currentDrafts = useTemplateEditorStore.getState().draftFields;
    const baseKey = "chu_ky";
    let sigKey = baseKey;
    let count = 2;
    while (currentDrafts.some((f) => f.fieldKey === sigKey)) {
      sigKey = `${baseKey}_${count++}`;
    }

    let url = img.src;
    let fileKey = img.getAttribute("data-file-key") || undefined;
    const w = img.offsetWidth || img.naturalWidth || 194;
    const h = img.offsetHeight || img.naturalHeight || 124;

    // If src is base64 data URL (e.g. from imported docx), upload to MinIO to persist permanently
    if (url && url.startsWith("data:")) {
      try {
        const toastId = toast.loading("Đang lưu trữ ảnh vào Object Storage...");
        const res = await fetch(url);
        const blob = await res.blob();
        const file = new File([blob], `${sigKey}.png`, { type: blob.type || "image/png" });
        const upRes = await formTemplateApi.uploadImage(file);
        fileKey = upRes.data?.result?.fileKey;
        url = upRes.data?.result?.url || url;
        toast.dismiss(toastId);
      } catch (e) {
        console.warn("Could not upload base64 image:", e);
      }
    }

    const configStr = JSON.stringify({
      width: w,
      height: h,
      wrapMode: "inline",
      imageUrl: url,
      imageKey: fileKey,
    });

    let pIdx = -1;
    let rIdx = 0;
    let tIdx: number | undefined = undefined;
    let rowIdx: number | undefined = undefined;
    if (previewRef.current) {
      const cell = img.closest("[data-cell], td, th");
      const p = img.closest("p, .docx-para");
      if (cell) {
        const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
        const tbl = cell.closest("table");
        if (tbl) tIdx = allDocTables.indexOf(tbl as HTMLTableElement);
        const row = cell.closest("tr");
        if (row) rowIdx = row.rowIndex;
        const td = cell.closest("td, th");
        if (td && "cellIndex" in td) rIdx = (td as HTMLTableCellElement).cellIndex;
      } else if (p) {
        const allPs = getTopLevelParagraphs(previewRef.current);
        const found = allPs.indexOf(p as HTMLElement);
        if (found >= 0) pIdx = found;
      }
    }

    img.remove();

    saveMutation.mutate({
      fieldKey: sigKey,
      label: "Chữ ký số / Ảnh",
      dataType: "IMAGE",
      paragraphIndex: pIdx >= 0 ? pIdx : 0,
      runIndex: rIdx,
      tableIndex: tIdx,
      tableRowIndex: rowIdx,
      startOffset: 0,
      endOffset: 0,
      tableColumns: configStr,
    });
    toast.success(`Đã chuyển đổi ảnh thành biến Chữ ký [${sigKey}] thành công!`);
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

    let pIdx: number | null = null;
    let rIdx: number | null = null;
    let tIdx: number | null = null;
    let rowIdx: number | null = null;
    let startOffset = 0;
    let endOffset = 0;
    let tableColumnsConfig: string | undefined = undefined;

    const sel = window.getSelection();
    let range: Range | null = null;
    if (sel && sel.rangeCount > 0 && previewRef.current?.contains(sel.anchorNode)) {
      range = sel.getRangeAt(0);
    } else if (lastSavedRangeRef.current && previewRef.current?.contains(lastSavedRangeRef.current.startContainer)) {
      range = lastSavedRangeRef.current;
    }

    const anchorNode = range?.startContainer || contextMenu?.targetElement;
    const anchorEl = anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement;

    if (anchorEl && previewRef.current) {
      const cell = anchorEl.closest("td, th") as HTMLTableCellElement | null;
      const p = anchorEl.closest("p, .docx-para") as HTMLElement | null;
      if (cell) {
        const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
        const tbl = cell.closest("table");
        if (tbl) tIdx = allDocTables.indexOf(tbl as HTMLTableElement);
        const row = cell.closest("tr");
        if (row) rowIdx = row.rowIndex;
        const cellIdx = cell.cellIndex ?? 0;
        rIdx = cellIdx;
        const isLayout = !isDataTable(cell.closest("table") || undefined);
        tableColumnsConfig = isLayout ? JSON.stringify({ isLayoutTable: true, cellIndex: cellIdx }) : undefined;
        if (range) {
          startOffset = getCharOffsetInContainer(cell, range.startContainer, range.startOffset);
          endOffset = getCharOffsetInContainer(cell, range.endContainer, range.endOffset);
        }
      } else if (p) {
        const allPs = getTopLevelParagraphs(previewRef.current);
        const found = allPs.indexOf(p);
        pIdx = found >= 0 ? found : parseInt(p.getAttribute("data-p") || "0");
        const r = anchorEl.closest("[data-r]");
        rIdx = r ? parseInt(r.getAttribute("data-r") || "0") : 0;
        if (range) {
          startOffset = getCharOffsetInContainer(p, range.startContainer, range.startOffset);
          endOffset = getCharOffsetInContainer(p, range.endContainer, range.endOffset);
        }
      }
    } else if (activeCaretPos) {
      pIdx = activeCaretPos.pIdx;
      rIdx = activeCaretPos.rIdx;
      tIdx = activeCaretPos.tIdx ?? null;
      rowIdx = activeCaretPos.rowIdx ?? null;
      startOffset = activeCaretPos.charOffset;
      endOffset = activeCaretPos.charOffset;
    }

    if (range) {
      try {
        const insertRange = range.cloneRange();
        insertRange.collapse(false);
        const pendingBadge = document.createElement("span");
        pendingBadge.className = getBadgeClassName({ dataType: "TEXT", fieldKey: uniqueKey, label: text.trim() } as any, false);
        pendingBadge.setAttribute("data-field-key", uniqueKey);
        pendingBadge.setAttribute("data-field-id", `pending_${uniqueKey}`);
        pendingBadge.setAttribute("data-data-type", "TEXT");
        pendingBadge.setAttribute("draggable", "true");
        pendingBadge.contentEditable = "false";
        pendingBadge.innerHTML = buildBadgeInnerHtml({ dataType: "TEXT", fieldKey: uniqueKey, label: text.trim() } as any);
        insertRange.insertNode(pendingBadge);
      } catch (e) {
        console.warn("Could not insert pending badge inline:", e);
      }
    }

    saveMutation.mutate({
      fieldKey: uniqueKey,
      label: text.slice(0, 40),
      dataType: "TEXT",
      paragraphIndex: pIdx ?? undefined,
      runIndex: rIdx ?? undefined,
      tableIndex: tIdx ?? undefined,
      tableRowIndex: rowIdx ?? undefined,
      startOffset: endOffset || startOffset,
      endOffset: endOffset || startOffset,
      tableColumns: tableColumnsConfig,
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

  const updatePageInfo = useCallback(() => {
    if (!previewRef.current) return;
    const pageBreaks = Array.from(
      previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
    ) as HTMLElement[];
    let maxContentBottom = 0;
    Array.from(previewRef.current.children).forEach((c) => {
      const el = c as HTMLElement;
      if (el.style.position !== "absolute" && !el.classList.contains("docx-page-break")) {
        const bottom = el.offsetTop + el.offsetHeight;
        if (bottom > maxContentBottom) maxContentBottom = bottom;
      }
    });
    const naturalHeightPages = maxContentBottom > 0 ? Math.ceil(maxContentBottom / 1048) : 1;
    const total = Math.max(pageBreaks.length + 1, naturalHeightPages, 1);
    setPageCount(total);

    const sel = window.getSelection();
    let curr = 1;
    if (sel && sel.rangeCount > 0 && previewRef.current.contains(sel.anchorNode)) {
      const anchorNode = sel.anchorNode;
      const anchorEl = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement) as HTMLElement | null;
      if (anchorEl) {
        for (let i = 0; i < pageBreaks.length; i++) {
          const pb = pageBreaks[i];
          if (pb.compareDocumentPosition(anchorEl) & Node.DOCUMENT_POSITION_FOLLOWING) {
            curr = i + 2;
          }
        }
      }
    } else if (canvasScrollContainerRef.current) {
      const containerTop = canvasScrollContainerRef.current.scrollTop + 140;
      for (let i = 0; i < pageBreaks.length; i++) {
        const pb = pageBreaks[i];
        if (pb.offsetTop <= containerTop) {
          curr = i + 2;
        }
      }
    }
    setCurrentPage(curr);
  }, []);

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
      lastActiveCellRef.current = cell as HTMLTableCellElement;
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

    updatePageInfo();
  }, [updatePageInfo]);

  const updatePageSpacers = useCallback(() => {
    if (!previewRef.current) return;
    const breaks = Array.from(
      previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
    ) as HTMLElement[];

    let maxContentBottom = 0;
    Array.from(previewRef.current.children).forEach((c) => {
      const el = c as HTMLElement;
      if (el.style.position !== "absolute" && !el.classList.contains("docx-page-break")) {
        const bottom = el.offsetTop + el.offsetHeight;
        if (bottom > maxContentBottom) maxContentBottom = bottom;
      }
    });
    const naturalHeightPages = maxContentBottom > 0 ? Math.ceil(maxContentBottom / 1048) : 1;
    const count = Math.max(breaks.length + 1, naturalHeightPages, 1);
    setPageCount(count);

    const PAGE_HEIGHT = 1123;
    const PAGE_GAP = 32;
    const PAGE_STRIDE = PAGE_HEIGHT + PAGE_GAP; // 1155px
    const CONTENT_MAX = 1048; // 1123px - bottom margin 75px

    breaks.forEach((pb, idx) => {
      const spacer = pb.querySelector(".page-break-spacer") as HTMLElement | null;
      if (!spacer) return;

      // Đặt spacer về 0px để đo chính xác chiều cao nội dung thực tế trước ngắt trang
      spacer.style.height = "0px";

      // Điểm kết thúc vùng in của tờ giấy A4 hiện tại
      const targetContentEnd = idx * PAGE_STRIDE + CONTENT_MAX;

      // Chiều cao nội dung từ đỉnh trang đến vị trí ngắt trang
      const neededSpacer = Math.max(0, targetContentEnd - pb.offsetTop);
      spacer.style.height = `${neededSpacer}px`;
    });

    // Đảm bảo tổng chiều cao tối thiểu của previewRef đủ cho tất cả các trang khổ A4 (1123px mỗi trang) cùng khoảng cách giữa các trang
    let totalMinHeight = count * PAGE_HEIGHT + (count - 1) * PAGE_GAP;
    if (breaks.length > 0) {
      const lastPb = breaks[breaks.length - 1];
      const lastSpacer = lastPb.querySelector(".page-break-spacer") as HTMLElement | null;
      const lastSpacerH = lastSpacer ? lastSpacer.offsetHeight : 0;
      const lastPageTop = lastPb.offsetTop + lastSpacerH + 75 + PAGE_GAP;
      totalMinHeight = Math.max(totalMinHeight, lastPageTop + PAGE_HEIGHT);
    }

    previewRef.current.style.setProperty("--docx-doc-min-height", `${totalMinHeight}px`);
    previewRef.current.style.minHeight = `${totalMinHeight}px`;
  }, []);

  const createPageBreakElement = useCallback((pageNum: number): HTMLDivElement => {
    const pb = document.createElement("div");
    pb.className = "docx-page-break group/page-break relative print:break-before-page";
    pb.setAttribute("data-page-break", "true");
    pb.setAttribute("data-page-num", String(pageNum));
    pb.setAttribute("contenteditable", "false");
    pb.style.pageBreakBefore = "always";
    pb.style.margin = "0 -57px 0 -95px";
    pb.style.width = "calc(100% + 152px)";
    pb.style.userSelect = "none";
    pb.innerHTML = `
      <span style="display:none;">[PAGE_BREAK]</span>
      <div class="page-break-spacer" style="height: 0px; background: #ffffff; pointer-events: none;"></div>
      <div class="page-bottom-edge" style="height: 75px; background: #ffffff; border-bottom: 1px solid #cbd5e1; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.07); pointer-events: none;"></div>
      <div class="page-gap relative flex items-center justify-center" style="height: 32px; background: #e2e8f0; user-select: none;">
        <button
          type="button"
          class="btn-delete-page opacity-0 group-hover/page-break:opacity-100 hover:opacity-100 transition-opacity duration-150 inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 hover:text-rose-800 bg-white hover:bg-rose-50 border border-rose-300 rounded-full shadow-sm cursor-pointer"
          title="Xóa ngắt trang này"
        >
          <svg class="w-3 h-3 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
          </svg>
          <span>Xóa ngắt trang</span>
        </button>
      </div>
      <div class="page-top-edge" style="height: 75px; background: #ffffff; border-top: 1px solid #cbd5e1; box-shadow: 0 -2px 4px -1px rgba(0, 0, 0, 0.05); pointer-events: none;"></div>
    `;
    return pb;
  }, []);

  const hydratePageBreaks = useCallback(() => {
    if (!previewRef.current) return;
    const breaks = Array.from(
      previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
    ) as HTMLElement[];

    breaks.forEach((pb, idx) => {
      const pageNum = idx + 2;
      pb.classList.add("docx-page-break", "group/page-break", "relative", "print:break-before-page");
      pb.setAttribute("data-page-break", "true");
      pb.setAttribute("data-page-num", String(pageNum));
      pb.setAttribute("contenteditable", "false");
      pb.style.pageBreakBefore = "always";
      pb.style.margin = "0 -57px 0 -95px";
      pb.style.width = "calc(100% + 152px)";
      pb.style.userSelect = "none";

      const gap = pb.querySelector(".page-gap");
      if (!gap) {
        pb.innerHTML = `
          <span style="display:none;">[PAGE_BREAK]</span>
          <div class="page-break-spacer" style="height: 0px; background: #ffffff; pointer-events: none;"></div>
          <div class="page-bottom-edge" style="height: 75px; background: #ffffff; border-bottom: 1px solid #cbd5e1; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.07); pointer-events: none;"></div>
          <div class="page-gap relative flex items-center justify-center" style="height: 32px; background: #e2e8f0; user-select: none;">
            <button
              type="button"
              class="btn-delete-page opacity-0 group-hover/page-break:opacity-100 hover:opacity-100 transition-opacity duration-150 inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium text-rose-700 hover:text-rose-800 bg-white hover:bg-rose-50 border border-rose-300 rounded-full shadow-sm cursor-pointer"
              title="Xóa ngắt trang này"
            >
              <svg class="w-3 h-3 text-rose-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
              <span>Xóa ngắt trang</span>
            </button>
          </div>
          <div class="page-top-edge" style="height: 75px; background: #ffffff; border-top: 1px solid #cbd5e1; box-shadow: 0 -2px 4px -1px rgba(0, 0, 0, 0.05); pointer-events: none;"></div>
        `;
      }
    });

    updatePageSpacers();
  }, [updatePageSpacers]);

  // Đồng bộ và hiển thị chính xác các trang theo khổ A4 và ngắt trang của file Word
  const checkAndAutoPaginateContent = useCallback(() => {
      if (activeImageDragCleanupRef.current) return;
    if (!previewRef.current) return;

    // 1. First hydrate existing page breaks
    hydratePageBreaks();

    const existingBreaks = Array.from(
      previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
    ) as HTMLElement[];

    // If explicit page breaks exist (not created by auto-break), hydrate them and don't overwrite
    const explicitBreaks = existingBreaks.filter((b) => b.getAttribute("data-auto-break") !== "true");
    if (explicitBreaks.length > 0) {
      // Remove any auto breaks
      previewRef.current.querySelectorAll("[data-auto-break='true']").forEach((el) => {
        el.remove();
      });
      hydratePageBreaks();
      updatePageSpacers();
      updatePageInfo();
      return;
    }

    // 2. Check if total document content exceeds 1 A4 page
    const PAGE_HEIGHT = 1123;
    const CONTENT_MAX = 1048; // 1123px - bottom margin 75px

    if (previewRef.current.scrollHeight <= PAGE_HEIGHT + 15) {
      // Single page document, clear any auto breaks
      previewRef.current.querySelectorAll("[data-auto-break='true']").forEach((el) => {
        el.remove();
      });
      hydratePageBreaks();
      updatePageSpacers();
      updatePageInfo();
      return;
    }

    // 3. Document has content exceeding 1 page.
    // Clean old auto breaks to measure fresh positions
    previewRef.current.querySelectorAll("[data-auto-break='true']").forEach((el) => {
      el.remove();
    });

    const children = Array.from(previewRef.current.children) as HTMLElement[];
    let currentLimit = CONTENT_MAX;
    let nextNum = 2;

    for (let i = 0; i < children.length; i++) {
      const child = children[i];
      if (
        child.classList.contains("docx-page-break") ||
        child.style.position === "absolute" ||
        child.classList.contains("template-variable-badge-image") ||
        child.classList.contains("wrap-front") ||
        child.classList.contains("wrap-behind") ||
        child.getAttribute("data-wrap-mode") === "front" ||
        child.getAttribute("data-wrap-mode") === "behind"
      ) {
        continue;
      }

      const childBottom = child.offsetTop + child.offsetHeight;
      if (childBottom > currentLimit && i > 0) {
        // Break before this child element
        const autoPb = createPageBreakElement(nextNum++);
        autoPb.setAttribute("data-auto-break", "true");
        previewRef.current.insertBefore(autoPb, child);

        // Next page limit
        currentLimit = autoPb.offsetTop + 1155;
      }
    }

    hydratePageBreaks();
    updatePageSpacers();
    updatePageInfo();
  }, [hydratePageBreaks, updatePageSpacers, updatePageInfo, createPageBreakElement]);

  const autoPaginateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerDebouncedAutoPaginate = useCallback(() => {
    if (autoPaginateTimerRef.current) {
      clearTimeout(autoPaginateTimerRef.current);
    }
    autoPaginateTimerRef.current = setTimeout(() => {
    checkAndAutoPaginateContent();
    updatePageSpacers();
    updatePageInfo();
  }, 120);
}, [checkAndAutoPaginateContent, updatePageSpacers, updatePageInfo]);



  const handleAddNewPage = useCallback(
    (atEnd: boolean = false) => {
      if (!previewRef.current) return;

      const breaks = Array.from(
        previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
      ) as HTMLElement[];
      const nextNum = breaks.length + 2;
      const pageBreak = createPageBreakElement(nextNum);

      const newPara = document.createElement("p");
      newPara.className = "docx-para";
      newPara.style.marginTop = "0pt";
      newPara.style.marginBottom = "2px";
      newPara.style.lineHeight = "1.25";
      newPara.style.minHeight = "1.2em";
      newPara.style.fontFamily = "'Times New Roman', Times, serif";
      newPara.style.fontSize = "13pt";
      newPara.innerHTML = "<br>";

      const sel = window.getSelection();
      let inserted = false;

      if (!atEnd && sel && sel.rangeCount > 0 && previewRef.current.contains(sel.anchorNode)) {
        const anchorNode = sel.anchorNode;
        const parentBlock = (
          anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement
        )?.closest("p, .docx-para, table") as HTMLElement | null;

        if (parentBlock && parentBlock.parentElement === previewRef.current) {
          if (parentBlock.nextSibling) {
            previewRef.current.insertBefore(pageBreak, parentBlock.nextSibling);
            previewRef.current.insertBefore(newPara, pageBreak.nextSibling);
          } else {
            previewRef.current.appendChild(pageBreak);
            previewRef.current.appendChild(newPara);
          }
          inserted = true;
        }
      }

      if (!inserted) {
        previewRef.current.appendChild(pageBreak);
        previewRef.current.appendChild(newPara);
      }

      hydratePageBreaks();
      syncDomParagraphsAndFieldPositionsRef.current?.(true);
      updatePageInfo();

      try {
        const range = document.createRange();
        range.selectNodeContents(newPara);
        range.collapse(true);
        const s = window.getSelection();
        s?.removeAllRanges();
        s?.addRange(range);
        newPara.focus();
        newPara.scrollIntoView({ behavior: "smooth", block: "center" });
      } catch {}

      triggerDebouncedAutoSave();
      toast.success(`Đã thêm Trang ${nextNum} mới! Bạn có thể nhập nội dung ngay.`, { duration: 3000 });
    },
    [createPageBreakElement, hydratePageBreaks, updatePageInfo, triggerDebouncedAutoSave]
  );

  const handleDeletePageBreak = useCallback(
    async (pageBreakEl: HTMLElement, deleteContent: boolean) => {
      if (!previewRef.current || !previewRef.current.contains(pageBreakEl)) return;

      const pageNumStr = pageBreakEl.getAttribute("data-page-num") || "này";

      if (deleteContent) {
        const elementsToDelete: HTMLElement[] = [];
        let sibling = pageBreakEl.nextElementSibling as HTMLElement | null;
        while (sibling && !sibling.classList.contains("docx-page-break")) {
          elementsToDelete.push(sibling);
          sibling = sibling.nextElementSibling as HTMLElement | null;
        }

        const hasContent = elementsToDelete.some((el) => {
          const text = el.textContent?.trim() || "";
          const hasTable = el.tagName === "TABLE" || !!el.querySelector("table");
          const hasBadge = !!el.querySelector(".template-variable-badge, [data-field-id]");
          return (text.length > 0 && text !== "\u00a0") || hasTable || hasBadge;
        });

        if (hasContent) {
          const ok = window.confirm(
            `Bạn có chắc chắn muốn xóa Trang ${pageNumStr} cùng toàn bộ nội dung (${elementsToDelete.length} khối/đoạn/bảng) của trang này không?`
          );
          if (!ok) return;
        }

        elementsToDelete.forEach((el) => el.remove());
        pageBreakEl.remove();
      } else {
        pageBreakEl.remove();
      }

      if (!previewRef.current.querySelector("p, .docx-para, table")) {
        const p = document.createElement("p");
        p.className = "docx-para";
        p.style.lineHeight = "1.25";
        p.style.minHeight = "1.2em";
        p.innerHTML = "<br>";
        previewRef.current.appendChild(p);
      }

      hydratePageBreaks();
      await syncDomParagraphsAndFieldPositionsRef.current?.(true);
      updatePageInfo();
      triggerDebouncedAutoSave();
      toast.success(deleteContent ? `Đã xóa Trang ${pageNumStr}!` : `Đã gộp Trang ${pageNumStr} vào trang trước!`);
    },
    [hydratePageBreaks, updatePageInfo, triggerDebouncedAutoSave]
  );

  const handleDeleteCurrentPage = useCallback(async () => {
    if (!previewRef.current) return;
    const pageBreaks = Array.from(
      previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']")
    ) as HTMLElement[];
    if (pageBreaks.length === 0) {
      toast.info("Tài liệu hiện tại chỉ có 1 trang, không thể xóa thêm trang.");
      return;
    }

    if (currentPage <= 1) {
      const firstPb = pageBreaks[0];
      const elementsToDelete: HTMLElement[] = [];
      let sibling = previewRef.current.firstElementChild as HTMLElement | null;
      while (sibling && sibling !== firstPb) {
        elementsToDelete.push(sibling);
        sibling = sibling.nextElementSibling as HTMLElement | null;
      }

      const hasContent = elementsToDelete.some((el) => {
        const text = el.textContent?.trim() || "";
        return text.length > 0 || el.tagName === "TABLE" || !!el.querySelector("table, .template-variable-badge");
      });

      if (hasContent) {
        const ok = window.confirm("Bạn có chắc muốn xóa toàn bộ nội dung của Trang 1?");
        if (!ok) return;
      }

      elementsToDelete.forEach((el) => el.remove());
      firstPb.remove();
      hydratePageBreaks();
      await syncDomParagraphsAndFieldPositionsRef.current?.(true);
      updatePageInfo();
      triggerDebouncedAutoSave();
      toast.success("Đã xóa Trang 1!");
      return;
    } else {
      const targetPb = pageBreaks[currentPage - 2] || pageBreaks[pageBreaks.length - 1];
      if (targetPb) {
        handleDeletePageBreak(targetPb, true);
      }
    }
  }, [currentPage, handleDeletePageBreak, hydratePageBreaks, updatePageInfo, triggerDebouncedAutoSave]);

  const moveCaretToStartOfElement = (el: HTMLElement) => {
    try {
      const range = document.createRange();
      const sel = window.getSelection();
      if (el.firstChild) {
        if (el.firstChild.nodeType === Node.TEXT_NODE) {
          range.setStart(el.firstChild, 0);
        } else {
          range.setStart(el, 0);
        }
      } else {
        range.setStart(el, 0);
      }
      range.collapse(true);
      sel?.removeAllRanges();
      sel?.addRange(range);
      el.focus();
    } catch {}
  };

  const findFirstTextNodeOrCaretTarget = (el: Node): Node | null => {
    if (el.nodeType === Node.TEXT_NODE) return el;
    if (el.nodeName.toLowerCase() === "br") return el;
    for (let i = 0; i < el.childNodes.length; i++) {
      const res = findFirstTextNodeOrCaretTarget(el.childNodes[i]);
      if (res) return res;
    }
    return el;
  };

  const handleOutdentBlock = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const anchor = sel.anchorNode;
    const block = (anchor instanceof HTMLElement ? anchor : anchor?.parentElement)?.closest("p, .docx-para, div[data-docx-ppr], li") as HTMLElement | null;
    if (!block) return;
    if (block.tagName.toLowerCase() === "li") {
      execCommand("outdent");
      return;
    }
    const currentMl = parseFloat(block.style.marginLeft || "0");
    const newMl = Math.max(0, currentMl - 18);
    block.style.marginLeft = newMl > 0 ? `${newMl}pt` : "0px";
    block.style.textIndent = "0px";
    block.removeAttribute("data-docx-ppr");
    if (block.style.textAlign === "center" || block.style.textAlign === "right") {
      block.style.textAlign = "left";
    }
    if (newMl === 0) {
      block.classList.remove("docx-list-item");
      const marker = block.querySelector(".docx-list-marker");
      if (marker) marker.classList.remove("docx-list-marker");
    }
    syncDomParagraphsAndFieldPositions(false);
    triggerDebouncedAutoSave();
  };

  const handleIndentBlock = () => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const anchor = sel.anchorNode;
    const block = (anchor instanceof HTMLElement ? anchor : anchor?.parentElement)?.closest("p, .docx-para, div[data-docx-ppr], li") as HTMLElement | null;
    if (!block) return;
    if (block.tagName.toLowerCase() === "li") {
      execCommand("indent");
      return;
    }
    const currentMl = parseFloat(block.style.marginLeft || "0");
    const newMl = currentMl + 18;
    block.style.marginLeft = `${newMl}pt`;
    block.removeAttribute("data-docx-ppr");
    syncDomParagraphsAndFieldPositions(false);
    triggerDebouncedAutoSave();
  };

  const handleAlignBlock = (align: "left" | "center" | "right" | "justify") => {
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0) return;
    const anchor = sel.anchorNode;
    const block = (anchor instanceof HTMLElement ? anchor : anchor?.parentElement)?.closest("p, .docx-para, div[data-docx-ppr], td, th, h1, h2, h3") as HTMLElement | null;
    if (block) {
      block.style.textAlign = align;
      block.removeAttribute("data-docx-ppr");
      if (align === "left") {
        block.style.marginLeft = "0px";
        block.style.textIndent = "0px";
      }
      syncDomParagraphsAndFieldPositions(false);
      triggerDebouncedAutoSave();
    } else {
      const cmd = align === "left" ? "justifyLeft" : align === "center" ? "justifyCenter" : align === "right" ? "justifyRight" : "justifyFull";
      execCommand(cmd);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    // 1. Phím Tab: Di chuyển qua lại giữa các ô trong bảng hoặc thụt lề
    if (e.key === "Tab") {
      e.preventDefault();
      e.stopPropagation();
      const sel = window.getSelection();
      const anchorEl = (sel?.anchorNode instanceof HTMLElement ? sel.anchorNode : sel?.anchorNode?.parentElement) as HTMLElement | null;
      const currentCell = anchorEl?.closest("td, th") as HTMLTableCellElement | null;
      if (currentCell) {
        const tr = currentCell.closest("tr") as HTMLTableRowElement | null;
        const table = tr?.closest("table") as HTMLTableElement | null;
        if (tr && table) {
          const allCells = Array.from(table.querySelectorAll("td, th")) as HTMLTableCellElement[];
          const cellIdx = allCells.indexOf(currentCell);
          if (e.shiftKey) {
            // Shift + Tab: Di chuyển về ô trước
            if (cellIdx > 0) {
              const prevCell = allCells[cellIdx - 1];
              moveCaretToStartOfElement(prevCell);
            }
          } else {
            // Tab: Di chuyển sang ô kế tiếp; nếu đang ở ô cuối cùng thì tự động thêm 1 dòng mới
            if (cellIdx < allCells.length - 1) {
              const nextCell = allCells[cellIdx + 1];
              moveCaretToStartOfElement(nextCell);
            } else {
              handleInsertTableRowContext(currentCell, "BELOW").then(() => {
                const updatedRows = Array.from(table.rows);
                const lastRow = updatedRows[updatedRows.length - 1];
                if (lastRow && lastRow.cells.length > 0) {
                  moveCaretToStartOfElement(lastRow.cells[0]);
                }
              });
            }
          }
        }
        return;
      }
      if (e.shiftKey) {
        handleOutdentBlock();
      } else {
        handleInsertTab();
      }
      return;
    }

    // 2. Phím tắt Ctrl + Enter: Tạo trang Word mới
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      handleAddNewPage(false);
      return;
    }

    // 3. Phím Shift + Enter: Xuống dòng mềm (<br>) chuẩn văn bản Word
    if (e.shiftKey && e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        range.deleteContents();
        const br = document.createElement("br");
        range.insertNode(br);
        range.setStartAfter(br);
        range.collapse(true);
        sel.removeAllRanges();
        sel.addRange(range);
      }
      triggerDebouncedAutoSave();
      return;
    }

    // 4. Phím Enter thông thường: Tách đoạn văn bản (split paragraph) chuẩn xác tại con trỏ
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey && e.key === "Enter") {
      e.preventDefault();
      e.stopPropagation();
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0) {
        const range = sel.getRangeAt(0);
        if (!range.collapsed) {
          range.deleteContents();
        }

        const anchorNode = range.startContainer;
        const currentBlock = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement)?.closest("p, .docx-para, div[data-docx-ppr], td, th, li, h1, h2, h3") as HTMLElement | null;
        const insideCell = currentBlock?.closest("td, th") as HTMLTableCellElement | null;

        if (currentBlock && currentBlock.tagName.toLowerCase() !== "td" && currentBlock.tagName.toLowerCase() !== "th") {
          // Trích xuất nửa sau của đoạn văn bản từ vị trí con trỏ đến hết block
          const tailRange = document.createRange();
          tailRange.setStart(range.startContainer, range.startOffset);
          tailRange.setEndAfter(currentBlock.lastChild || currentBlock);
          const tailFrag = tailRange.extractContents();

          const newP = document.createElement("p");
          newP.className = "docx-para font-['Times_New_Roman',_serif]";
          newP.style.margin = "0";
          newP.style.fontFamily = "'Times New Roman', serif";
          newP.style.fontSize = currentBlock.style.fontSize || "13pt";
          newP.style.lineHeight = currentBlock.style.lineHeight || "1.25";
          if (currentBlock.style.textAlign) {
            newP.style.textAlign = currentBlock.style.textAlign;
          }

          const hasTailText = tailFrag.textContent && tailFrag.textContent.replace(/[\s\u00A0\r\n]/g, "").length > 0;
          const hasTailNodes = tailFrag.querySelector && tailFrag.querySelector(".template-variable-badge, img, br, svg") !== null;

          if (hasTailText || hasTailNodes) {
            newP.appendChild(tailFrag);
          } else {
            newP.innerHTML = "<br>";
          }

          const hasHeadText = currentBlock.textContent && currentBlock.textContent.replace(/[\s\u00A0\r\n]/g, "").length > 0;
          const hasHeadNodes = currentBlock.querySelector(".template-variable-badge, img, br, svg") !== null;
          if (!hasHeadText && !hasHeadNodes) {
            currentBlock.innerHTML = "<br>";
          }

          currentBlock.parentNode?.insertBefore(newP, currentBlock.nextSibling);

          const newRange = document.createRange();
          const targetNode = findFirstTextNodeOrCaretTarget(newP);
          if (targetNode) {
            if (targetNode.nodeType === Node.TEXT_NODE) {
              newRange.setStart(targetNode, 0);
            } else if (targetNode.nodeName.toLowerCase() === "br") {
              newRange.setStartBefore(targetNode);
            } else {
              newRange.setStart(targetNode, 0);
            }
          } else {
            newRange.setStart(newP, 0);
          }
          newRange.collapse(true);
          sel.removeAllRanges();
          sel.addRange(newRange);

          syncDomParagraphsAndFieldPositions(false);
          triggerDebouncedAutoPaginate();
          triggerDebouncedAutoSave();
        } else if (insideCell) {
          const targetP = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement)?.closest("p, .docx-para") as HTMLElement | null;
          if (targetP && insideCell.contains(targetP)) {
            const tailRange = document.createRange();
            tailRange.setStart(range.startContainer, range.startOffset);
            tailRange.setEndAfter(targetP.lastChild || targetP);
            const tailFrag = tailRange.extractContents();

            const newP = document.createElement("p");
            newP.className = "docx-para font-['Times_New_Roman',_serif]";
            newP.style.margin = "0";
            newP.style.fontFamily = "'Times New Roman', serif";
            newP.style.fontSize = targetP.style.fontSize || "13pt";
            newP.style.lineHeight = targetP.style.lineHeight || "1.25";
            if (targetP.style.textAlign) newP.style.textAlign = targetP.style.textAlign;

            const hasTailText = tailFrag.textContent && tailFrag.textContent.replace(/[\s\u00A0\r\n]/g, "").length > 0;
            const hasTailNodes = tailFrag.querySelector && tailFrag.querySelector(".template-variable-badge, img, br, svg") !== null;
            if (hasTailText || hasTailNodes) {
              newP.appendChild(tailFrag);
            } else {
              newP.innerHTML = "<br>";
            }

            const hasHeadText = targetP.textContent && targetP.textContent.replace(/[\s\u00A0\r\n]/g, "").length > 0;
            const hasHeadNodes = targetP.querySelector(".template-variable-badge, img, br, svg") !== null;
            if (!hasHeadText && !hasHeadNodes) targetP.innerHTML = "<br>";

            targetP.parentNode?.insertBefore(newP, targetP.nextSibling);

            const newRange = document.createRange();
            const targetNode = findFirstTextNodeOrCaretTarget(newP);
            if (targetNode) {
              if (targetNode.nodeType === Node.TEXT_NODE) newRange.setStart(targetNode, 0);
              else if (targetNode.nodeName.toLowerCase() === "br") newRange.setStartBefore(targetNode);
              else newRange.setStart(targetNode, 0);
            } else {
              newRange.setStart(newP, 0);
            }
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
          } else {
            const newP = document.createElement("p");
            newP.className = "docx-para font-['Times_New_Roman',_serif]";
            newP.style.margin = "0";
            newP.style.fontFamily = "'Times New Roman', serif";
            newP.style.fontSize = "13pt";
            newP.style.lineHeight = "1.25";
            newP.innerHTML = "<br>";
            insideCell.appendChild(newP);

            const newRange = document.createRange();
            newRange.setStart(newP, 0);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
          }
          syncDomParagraphsAndFieldPositions(false);
          triggerDebouncedAutoPaginate();
          triggerDebouncedAutoSave();
        }
      }
      return;
    }

    // 5. Phím Backspace / Delete: Xóa badge nguyên vẹn, xóa thụt lề đầu dòng, xóa ngắt trang và merge đoạn
    if (e.key === "Backspace" || e.key === "Delete") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && previewRef.current?.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        let badgeToDelete: HTMLElement | null = null;

        if (!range.collapsed) {
          const frag = range.cloneContents();
          const badgeInFrag = frag.querySelector(".template-variable-badge");
          if (badgeInFrag) {
            const fid = badgeInFrag.getAttribute("data-field-id");
            if (fid) {
              const domBadge = previewRef.current.querySelector(`.template-variable-badge[data-field-id="${fid}"]`) as HTMLElement | null;
              if (domBadge) badgeToDelete = domBadge;
            }
          }
        } else {
          if (e.key === "Backspace") {
            const container = range.startContainer;
            const offset = range.startOffset;
            if (container.nodeType === Node.ELEMENT_NODE) {
              const el = container as HTMLElement;
              if (offset > 0 && el.childNodes[offset - 1]) {
                const prev = el.childNodes[offset - 1] as HTMLElement;
                if (prev.classList?.contains("template-variable-badge")) badgeToDelete = prev;
              }
            } else if (container.nodeType === Node.TEXT_NODE && offset === 0) {
              const prev = container.previousSibling as HTMLElement | null;
              if (prev && prev.classList?.contains("template-variable-badge")) badgeToDelete = prev;
            }
          } else if (e.key === "Delete") {
            const container = range.startContainer;
            const offset = range.startOffset;
            if (container.nodeType === Node.ELEMENT_NODE) {
              const el = container as HTMLElement;
              if (offset < el.childNodes.length && el.childNodes[offset]) {
                const next = el.childNodes[offset] as HTMLElement;
                if (next.classList?.contains("template-variable-badge")) badgeToDelete = next;
              }
            } else if (container.nodeType === Node.TEXT_NODE && offset === (container.textContent?.length || 0)) {
              const next = container.nextSibling as HTMLElement | null;
              if (next && next.classList?.contains("template-variable-badge")) badgeToDelete = next;
            }
          }
        }

        if (badgeToDelete) {
          e.preventDefault();
          e.stopPropagation();
          const fid = badgeToDelete.getAttribute("data-field-id");
          if (fid) {
            deleteFieldCleanly(fid);
          } else {
            badgeToDelete.remove();
          }
          triggerDebouncedAutoSave();
          return;
        }

        // Xử lý Backspace ở đầu đoạn văn bản (xóa thụt lề, xóa căn giữa, hoặc merge dòng)
        const anchorNode = sel.anchorNode;
        const currentBlock = (anchorNode instanceof HTMLElement ? anchorNode : anchorNode?.parentElement)?.closest("p, .docx-para, div[data-docx-ppr], td, th, li") as HTMLElement | null;

        if (e.key === "Backspace" && range.collapsed && currentBlock && currentBlock.tagName.toLowerCase() !== "td" && currentBlock.tagName.toLowerCase() !== "th") {
          // Kiểm tra xem con trỏ có đang ở đầu đoạn hoặc ngay trước text chính hay không
          let isAtStart = false;
          try {
            const preRange = document.createRange();
            preRange.setStart(currentBlock, 0);
            preRange.setEnd(range.startContainer, range.startOffset);
            const textBefore = preRange.toString();
            const cleanTextBefore = textBefore.replace(/[\s\u00A0]/g, "");
            const marker = currentBlock.querySelector(".docx-list-marker");
            const markerText = marker?.textContent?.replace(/[\s\u00A0]/g, "") || "";
            if (cleanTextBefore === "" || (markerText && cleanTextBefore === markerText)) {
              isAtStart = true;
            }
          } catch {}

          if (isAtStart) {
            // Kiểm tra ngắt trang ngay phía trước
            const prevSibling = currentBlock.previousElementSibling as HTMLElement | null;
            if (prevSibling && prevSibling.classList.contains("docx-page-break")) {
              e.preventDefault();
              e.stopPropagation();
              handleDeletePageBreak(prevSibling, false);
              return;
            }

            const ml = parseFloat(currentBlock.style.marginLeft || "0");
            const ti = parseFloat(currentBlock.style.textIndent || "0");
            const pl = parseFloat(currentBlock.style.paddingLeft || "0");
            const isCentered = currentBlock.style.textAlign === "center" || currentBlock.style.textAlign === "right";

            // 1. Nếu đoạn đang có thụt lề (margin-left, text-indent): nhấn Backspace sẽ xóa sạch thụt lề, căn bằng với lề trái!
            if (ml > 0 || ti > 0 || pl > 0) {
              e.preventDefault();
              e.stopPropagation();
              currentBlock.style.marginLeft = "0px";
              currentBlock.style.textIndent = "0px";
              currentBlock.style.paddingLeft = "0px";
              currentBlock.removeAttribute("data-docx-ppr");
              currentBlock.classList.remove("docx-list-item");
              const marker = currentBlock.querySelector(".docx-list-marker");
              if (marker) {
                marker.classList.remove("docx-list-marker");
              }
              syncDomParagraphsAndFieldPositions(false);
              triggerDebouncedAutoSave();
              return;
            }

            // 2. Nếu đoạn đang bị căn giữa hoặc căn phải: nhấn Backspace sẽ chuyển về căn trái!
            if (isCentered) {
              e.preventDefault();
              e.stopPropagation();
              currentBlock.style.textAlign = "left";
              currentBlock.style.marginLeft = "0px";
              currentBlock.style.textIndent = "0px";
              currentBlock.removeAttribute("data-docx-ppr");
              syncDomParagraphsAndFieldPositions(false);
              triggerDebouncedAutoSave();
              return;
            }

            // 3. Nếu đoạn đã sát lề trái: nhấn Backspace ở đầu sẽ merge nội dung vào đoạn phía trước!
            if (prevSibling && (prevSibling.matches("p, .docx-para") || prevSibling.tagName.toLowerCase() === "p")) {
              e.preventDefault();
              e.stopPropagation();

              const lastChild = prevSibling.lastChild;
              if (lastChild && lastChild.nodeName.toLowerCase() === "br" && prevSibling.childNodes.length === 1) {
                lastChild.remove();
              }

              const mergeMarker = document.createTextNode("");
              prevSibling.appendChild(mergeMarker);

              while (currentBlock.firstChild) {
                const child = currentBlock.firstChild;
                if (child.nodeName.toLowerCase() === "br" && currentBlock.childNodes.length === 1) {
                  child.remove();
                  break;
                }
                prevSibling.appendChild(child);
              }

              currentBlock.remove();

              const mergeRange = document.createRange();
              mergeRange.setStartBefore(mergeMarker);
              mergeRange.collapse(true);
              sel.removeAllRanges();
              sel.addRange(mergeRange);
              mergeMarker.remove();

              syncDomParagraphsAndFieldPositions(false);
              triggerDebouncedAutoPaginate();
              triggerDebouncedAutoSave();
              return;
            }
          }
        }
      }
    }

    // 6. Phím Space: Khi gõ sát biến (badge), chèn non-breaking space chuẩn xác không bị nuốt con trỏ
    if (e.key === " ") {
      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && sel.isCollapsed && previewRef.current?.contains(sel.anchorNode)) {
        const range = sel.getRangeAt(0);
        const container = range.startContainer;
        const offset = range.startOffset;
        let isNearBadge = false;
        if (container.nodeType === Node.ELEMENT_NODE) {
          const el = container as HTMLElement;
          if ((offset > 0 && (el.childNodes[offset - 1] as HTMLElement)?.classList?.contains("template-variable-badge")) ||
              (offset < el.childNodes.length && (el.childNodes[offset] as HTMLElement)?.classList?.contains("template-variable-badge"))) {
            isNearBadge = true;
          }
        } else if (container.nodeType === Node.TEXT_NODE) {
          if (offset === 0 && (container.previousSibling as HTMLElement)?.classList?.contains("template-variable-badge")) {
            isNearBadge = true;
          } else if (offset === (container.textContent?.length || 0) && (container.nextSibling as HTMLElement)?.classList?.contains("template-variable-badge")) {
            isNearBadge = true;
          }
        }
        if (isNearBadge) {
          e.preventDefault();
          e.stopPropagation();
          const spaceNode = document.createTextNode(" ");
          range.insertNode(spaceNode);
          range.setStartAfter(spaceNode);
          range.collapse(true);
          sel.removeAllRanges();
          sel.addRange(range);
          triggerDebouncedAutoSave();
          return;
        }
      }
    }

    // Phím tắt di chuyển bảng: Alt + Mũi tên Lên / Xuống hoặc Ctrl + Shift + Mũi tên Lên / Xuống
    if ((e.altKey || (e.ctrlKey && e.shiftKey)) && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      const sel = window.getSelection();
      const anchorEl = (sel?.anchorNode instanceof HTMLElement ? sel.anchorNode : sel?.anchorNode?.parentElement) as HTMLElement | null;
      const targetTable = (anchorEl?.closest("table") || hoveredTableState?.tableEl) as HTMLTableElement | null;
      if (targetTable && isDataTable(targetTable)) {
        e.preventDefault();
        e.stopPropagation();
        handleMoveTable(targetTable, e.key === "ArrowUp" ? "UP" : "DOWN");
        return;
      }
    }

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

  const handleMoveField = useCallback(
    async (
      fieldId: string,
      direction: "UP" | "DOWN" | "LEFT" | "RIGHT",
      stepPx: number = 20
    ) => {
      if (!previewRef.current) return;
      if (isMovingLineRef.current) return;
      isMovingLineRef.current = true;
      setTimeout(() => {
        isMovingLineRef.current = false;
      }, 75);

      const badge = previewRef.current.querySelector(`[data-field-id="${fieldId}"]`) as HTMLElement | null;
      if (!badge) return;

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const existing = currentDrafts.find((f) => f.id === fieldId);
      if (!existing) return;

      let wrapMode: WordWrapMode = "inline";
      let curLeft: number | null = null;
      let curTop: number | null = null;
      let curW = 194;
      let curH = 124;
      let curAlign: "left" | "center" | "right" = "left";

      let parsedCfg: Record<string, any> = {};
      if (existing.tableColumns) {
        try {
          const cfg = JSON.parse(existing.tableColumns);
          parsedCfg = cfg;
          if (cfg.wrapMode) wrapMode = cfg.wrapMode;
          if (cfg.left !== undefined) curLeft = cfg.left;
          if (cfg.top !== undefined) curTop = cfg.top;
          if (cfg.width) curW = cfg.width;
          if (cfg.height) curH = cfg.height;
          if (cfg.align) curAlign = cfg.align;
        } catch {}
      }

      // ── CASE 1: FLOATING / FREE POSITION (front or behind) ──
      if (wrapMode === "front" || wrapMode === "behind") {
        const bRect = badge.getBoundingClientRect();
        const pRect = previewRef.current.getBoundingClientRect();
        const scale = zoomLevel / 100;

        let l = curLeft ?? Math.round((bRect.left - pRect.left) / scale);
        let t = curTop ?? Math.round((bRect.top - pRect.top) / scale);

        if (direction === "UP") t = Math.max(0, t - stepPx);
        else if (direction === "DOWN") t = t + stepPx;
        else if (direction === "LEFT") l = Math.max(0, l - stepPx);
        else if (direction === "RIGHT") l = Math.min(794 - badge.offsetWidth, l + stepPx);

        badge.style.left = `${l}px`;
        badge.style.top = `${t}px`;
        badge.setAttribute("data-left", String(l));
        badge.setAttribute("data-top", String(t));

        setEditImageLeft(l);
        setEditImageTop(t);

        const updatedCfg = JSON.stringify({
          ...parsedCfg,
          width: curW,
          height: curH,
          wrapMode,
          left: l,
          top: t,
          align: curAlign,
        });

        const updated = { ...existing, tableColumns: updatedCfg };
        updateDraftField(updated);

        badge.classList.add("ring-2", "ring-emerald-500");
        setTimeout(() => badge.classList.remove("ring-2", "ring-emerald-500"), 300);

        try {
          await formTemplateApi.updateRunField(templateId!, fieldId, {
            fieldKey: existing.fieldKey,
            label: existing.label,
            dataType: existing.dataType,
            paragraphIndex: existing.paragraphIndex,
            runIndex: existing.runIndex,
            startOffset: existing.startOffset,
            endOffset: existing.endOffset,
            tableIndex: existing.tableIndex,
            tableRowIndex: existing.tableRowIndex,
            tableColumns: updatedCfg,
          });
          toast.success(`Đã dời chữ ký tới (X: ${l}px, Y: ${t}px)`);
          triggerDebouncedAutoSave();
        } catch {}
        return;
      }

      // ── CASE 2: FIELD IS INSIDE A TABLE CELL ──
      const cell = badge.closest("td, th") as HTMLTableCellElement | null;
      if (cell) {
        const row = cell.closest("tr") as HTMLTableRowElement | null;
        const table = row?.closest("table") as HTMLTableElement | null;
        if (!row || !table) return;

        if (direction === "LEFT") {
          const prevCell = cell.previousElementSibling as HTMLTableCellElement | null;
          if (prevCell) {
            prevCell.appendChild(badge);
            toast.success(`Đã chuyển sang ô bên trái (Cột ${prevCell.cellIndex + 1})`);
          } else {
            toast.info("Đã ở ô đầu tiên bên trái của bảng");
            return;
          }
        } else if (direction === "RIGHT") {
          const nextCell = cell.nextElementSibling as HTMLTableCellElement | null;
          if (nextCell) {
            nextCell.appendChild(badge);
            toast.success(`Đã chuyển sang ô bên phải (Cột ${nextCell.cellIndex + 1})`);
          } else {
            toast.info("Đã ở ô cuối cùng bên phải của bảng");
            return;
          }
        } else if (direction === "UP") {
          const prevRow = row.previousElementSibling as HTMLTableRowElement | null;
          if (prevRow) {
            const targetCell = prevRow.cells[cell.cellIndex] || prevRow.cells[prevRow.cells.length - 1];
            if (targetCell) {
              targetCell.appendChild(badge);
              toast.success("Đã chuyển lên hàng trên của bảng");
            }
          } else {
            const prevElem = table.previousElementSibling as HTMLElement | null;
            if (prevElem) {
              prevElem.appendChild(badge);
              toast.success("Đã dời biến ra trước bảng");
            } else {
              toast.info("Đã ở hàng trên cùng của bảng");
              return;
            }
          }
        } else if (direction === "DOWN") {
          const nextRow = row.nextElementSibling as HTMLTableRowElement | null;
          if (nextRow) {
            const targetCell = nextRow.cells[cell.cellIndex] || nextRow.cells[0];
            if (targetCell) {
              targetCell.appendChild(badge);
              toast.success("Đã chuyển xuống hàng dưới của bảng");
            }
          } else {
            const nextElem = table.nextElementSibling as HTMLElement | null;
            if (nextElem) {
              nextElem.appendChild(badge);
              toast.success("Đã dời biến ra sau bảng");
            } else {
              toast.info("Đã ở hàng dưới cùng của bảng");
              return;
            }
          }
        }

        badge.scrollIntoView({ behavior: "smooth", block: "nearest" });
        badge.classList.add("ring-4", "ring-emerald-400", "scale-105");
        setTimeout(() => badge.classList.remove("ring-4", "ring-emerald-400", "scale-105"), 350);

        const newCell = badge.closest("td, th") as HTMLTableCellElement | null;
        const newRow = badge.closest("tr") as HTMLTableRowElement | null;
        const newTable = badge.closest("table") as HTMLTableElement | null;
        const allTables = Array.from(previewRef.current.querySelectorAll("table"));
        const tIdx = newTable ? allTables.indexOf(newTable) : undefined;
        const rIdx = newTable && newRow ? Array.from(newTable.rows).indexOf(newRow) : undefined;
        const colIdx = newCell ? newCell.cellIndex : 0;

        const updated = {
          ...existing,
          tableIndex: tIdx,
          tableRowIndex: rIdx,
          runIndex: colIdx,
        };
        updateDraftField(updated);

        try {
          await formTemplateApi.updateFieldPosition(templateId!, fieldId, {
            tableIndex: tIdx,
            tableRowIndex: rIdx,
            runIndex: colIdx,
            paragraphIndex: existing.paragraphIndex,
          });
          triggerDebouncedAutoSave();
        } catch {}
        return;
      }

      // ── CASE 3: FIELD IS IN A NORMAL TOP-LEVEL PARAGRAPH ──
      const allPs = getTopLevelParagraphs(previewRef.current);
      allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

      const currentP = badge.closest("p, .docx-para") as HTMLElement | null;
      const currentDomIdx = currentP ? allPs.indexOf(currentP) : -1;
      const currentPIdx =
        existing.paragraphIndex != null && existing.paragraphIndex >= 0
          ? existing.paragraphIndex
          : currentDomIdx >= 0
          ? currentDomIdx
          : 0;

      if (direction === "LEFT") {
        if (currentP) {
          currentP.prepend(badge);
          toast.success("Đã dời biến về đầu đoạn văn");
        }
      } else if (direction === "RIGHT") {
        if (currentP) {
          currentP.appendChild(badge);
          toast.success("Đã dời biến về cuối đoạn văn");
        }
      } else {
        const targetIndex = direction === "UP" ? currentPIdx - 1 : currentPIdx + 1;
        if (targetIndex >= 0 && targetIndex < allPs.length) {
          const targetP = allPs[targetIndex];
          targetP.appendChild(badge);
          badge.scrollIntoView({ behavior: "smooth", block: "nearest" });
          badge.classList.add("ring-4", "ring-emerald-400", "scale-105");
          setTimeout(() => badge.classList.remove("ring-4", "ring-emerald-400", "scale-105"), 350);

          const updated = { ...existing, paragraphIndex: targetIndex, runIndex: 0 };
          updateDraftField(updated);

          try {
            await formTemplateApi.updateFieldPosition(templateId!, fieldId, {
              paragraphIndex: targetIndex,
              runIndex: 0,
              startOffset: 0,
              endOffset: (targetP.textContent || "").length,
            });
            toast.success(direction === "UP" ? "Đã chuyển biến lên 1 dòng" : "Đã chuyển biến xuống 1 dòng");
            triggerDebouncedAutoSave();
          } catch {
            toast.error("Không thể lưu vị trí biến");
          }
        } else {
          toast.info(direction === "UP" ? "Đã ở dòng đầu tiên" : "Đã ở dòng cuối cùng");
        }
      }
    },
    [templateId, zoomLevel, updateDraftField, triggerDebouncedAutoSave]
  );
  handleMoveFieldRef.current = handleMoveField;

  const handleMoveFieldLine = useCallback(
    async (fieldId: string, direction: "UP" | "DOWN") => {
      await handleMoveField(fieldId, direction);
    },
    [handleMoveField]
  );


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
      if (field.dataType === "IMAGE") {
        let w = 194;
        let h = 124;
        let wrap: WordWrapMode = "inline";
        let left: number | null = null;
        let top: number | null = null;
        let align: "left" | "center" | "right" = "left";
        let imgUrl: string | null = null;
        let imgKey: string | null = null;
        if (field.tableColumns) {
          try {
            const parsed = JSON.parse(field.tableColumns);
            if (parsed.width) w = parseInt(parsed.width, 10);
            if (parsed.height) h = parseInt(parsed.height, 10);
            if (parsed.wrapMode) wrap = parsed.wrapMode;
            if (parsed.left !== undefined) left = parsed.left;
            if (parsed.top !== undefined) top = parsed.top;
            if (parsed.align) align = parsed.align;
            if (parsed.imageUrl) imgUrl = parsed.imageUrl;
            if (parsed.imageKey) imgKey = parsed.imageKey;
          } catch {}
        }
        setEditImageWidth(w);
        setEditImageHeight(h);
        setEditImageWrapMode(wrap);
        setEditImageLeft(left);
        setEditImageTop(top);
        setEditImageAlign(align);
        setEditImageUrl(imgUrl);
        setEditImageKey(imgKey);
      } else {
        setEditImageUrl(null);
        setEditImageKey(null);
      }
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

  const getBadgeClassName = (field: TemplateFieldResponse, isActive: boolean) => {
    // If in WORD mode with lock enabled, render variables in protected non-intrusive mode
    const isWordLocked = editorModeRef.current === "WORD";
    const isInTable = typeof field.tableIndex === "number" && field.tableIndex >= 0;

    // ACTIVE SELECTED BADGE: Radiant Amber Gold so it stands out prominently!
    if (isActive) {
      if (field.dataType === "IMAGE") {
        return "template-variable-badge template-variable-badge-image badge-active relative inline-flex items-center justify-center bg-emerald-50/70 text-slate-800 border-2 border-emerald-600 ring-2 ring-emerald-400/50 shadow-md rounded-md text-xs font-sans my-1 mx-1 cursor-grab active:cursor-grabbing select-none transition-all align-middle shrink-0 group/badge";
      }
      return cn(
        "template-variable-badge badge-active inline-flex items-center gap-0.5 bg-amber-100 text-amber-950 border-2 border-amber-500 ring-1 ring-amber-300 shadow-2xs font-bold rounded px-1.5 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all",
        isInTable ? "truncate max-w-full text-center" : "w-max max-w-fit shrink-0"
      );
    }

    // INACTIVE BADGES BY DATA TYPE
    if (field.dataType === "IMAGE") {
      return cn(
        "template-variable-badge template-variable-badge-image relative inline-flex items-center justify-center bg-emerald-50/25 hover:bg-emerald-50/50 text-slate-800 border-2 border-dashed border-emerald-400 hover:border-emerald-500 shadow-2xs rounded-md text-xs font-sans my-1 mx-1 cursor-grab active:cursor-grabbing select-none transition-all align-middle shrink-0 group/badge",
        isWordLocked && "opacity-85"
      );
    }
    if (field.dataType === "TABLE") {
      return cn(
        "template-variable-badge inline-flex items-center gap-0.5 bg-purple-50 text-purple-900 border border-purple-300 hover:bg-purple-100 shadow-2xs font-semibold rounded px-1.5 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all w-max max-w-fit shrink-0",
        isWordLocked && "opacity-85"
      );
    }
    if (field.dataType === "FILE") {
      return cn(
        "template-variable-badge inline-flex items-center gap-0.5 bg-amber-50 text-amber-900 border border-amber-300 hover:bg-amber-100 shadow-2xs font-semibold rounded px-1.5 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all",
        isInTable ? "truncate max-w-full text-center" : "w-max max-w-fit shrink-0",
        isWordLocked && "opacity-85"
      );
    }
    const isSmart = SMART_PRESETS.some((p) => p.key === field.fieldKey);
    if (isSmart) {
      return cn(
        "template-variable-badge inline-flex items-center gap-0.5 bg-teal-50 text-teal-900 border border-teal-300 hover:bg-teal-100 shadow-2xs font-semibold rounded px-1.5 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all",
        isInTable ? "truncate max-w-full text-center" : "w-max max-w-fit shrink-0",
        isWordLocked && "opacity-85"
      );
    }
    return cn(
      "template-variable-badge inline-flex items-center gap-0.5 bg-indigo-50 text-indigo-900 border border-indigo-300 hover:bg-indigo-100 hover:border-indigo-400 shadow-2xs font-semibold rounded px-1.5 py-0 text-[11px] font-sans mx-0.5 cursor-grab active:cursor-grabbing select-none transition-all",
      isInTable ? "truncate max-w-full text-center" : "w-max max-w-fit shrink-0",
      isWordLocked && "opacity-85"
    );
  };

  const highlightSavedSpan = useCallback(
    (field: TemplateFieldResponse) => {
      if (!previewRef.current) return;
      const isActive = field.id === activeFieldId;

      // 1. Find all existing badges for this field: match by exact field.id, OR pending badge, OR within the field's specific table/paragraph
      let existingBadges = Array.from(
        previewRef.current.querySelectorAll(`[data-field-id="${field.id}"]`)
      ) as HTMLElement[];

      if (existingBadges.length === 0) {
        // Also look for pending badge by field-key or pending ID anywhere in document!
        const pendingMatches = Array.from(
          previewRef.current.querySelectorAll(
            `[data-field-id="pending_${field.fieldKey}"], [data-field-key="${field.fieldKey}"][data-field-id^="pending_"], [data-field-key="${field.fieldKey}"]`
          )
        ) as HTMLElement[];
        if (pendingMatches.length > 0) {
          existingBadges = pendingMatches;
        }
      }

      if (existingBadges.length === 0) {
        // If not found by ID, look inside the specific table or paragraph for matching key
        if (typeof field.tableIndex === "number" && field.tableIndex >= 0) {
          const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
          const targetTbl = allDocTables[field.tableIndex] || (previewRef.current.querySelector(`[data-t="${field.tableIndex}"]`) as HTMLTableElement | null);
          if (targetTbl) {
            const matches = Array.from(targetTbl.querySelectorAll(`[data-field-key="${field.fieldKey}"]`)) as HTMLElement[];
            if (matches.length > 0) existingBadges = matches;
          }
        } else if (typeof field.paragraphIndex === "number" && field.paragraphIndex >= 0) {
          const allPs = getTopLevelParagraphs(previewRef.current);
          const targetP = allPs[field.paragraphIndex] || previewRef.current.querySelector(`[data-p="${field.paragraphIndex}"]`);
          if (targetP) {
            const matches = Array.from(targetP.querySelectorAll(`[data-field-key="${field.fieldKey}"]`)) as HTMLElement[];
            if (matches.length > 0) existingBadges = matches;
          }
        }
      }

      if (existingBadges.length > 0) {
        existingBadges.forEach((existingBadge) => {
          if (existingBadge.getAttribute("data-dragging") === "true") return;
          existingBadge.setAttribute("data-field-id", field.id);
          existingBadge.setAttribute("data-field-key", field.fieldKey);
          existingBadge.setAttribute("data-data-type", field.dataType);
          const inTable = Boolean(existingBadge.closest("td, th, table"));
          const isFloating = field.dataType === "IMAGE" && !inTable && field.tableColumns?.includes('"wrapMode":"front"');
          existingBadge.setAttribute("draggable", editorModeRef.current === "WORD" || isFloating ? "false" : "true");
          existingBadge.removeAttribute("data-line-break");
          existingBadge.classList.remove("badge-multiline");
          existingBadge.className = getBadgeClassName(field, isActive);
          if (editorModeRef.current === "VARIABLE") {
            existingBadge.classList.remove("pointer-events-none");
          }
          if (field.dataType === "IMAGE") {
            existingBadge.title = `[${field.fieldKey}] (${field.label}) - Nhấn giữ và kéo thả tự do tới bất kỳ vị trí nào trên trang • Bấm để cấu hình`;
            let w = 194;
            let h = 124;
            let wrap: WordWrapMode = "inline";
            let left: number | null = null;
            let top: number | null = null;
            let pageIdx: number | null = null;
            let xPtVal: number | null = null;
            let yPtVal: number | null = null;
            if (field.tableColumns) {
              try {
                const cfg = JSON.parse(field.tableColumns);
                if (cfg.width) w = parseInt(cfg.width, 10);
                if (cfg.height) h = parseInt(cfg.height, 10);
                if (cfg.wrapMode) wrap = cfg.wrapMode;
                if (cfg.left !== undefined) left = cfg.left;
                if (cfg.top !== undefined) top = cfg.top;
                if (cfg.pageIndex !== undefined) pageIdx = cfg.pageIndex;
                if (cfg.xPt !== undefined) xPtVal = cfg.xPt;
                if (cfg.yPt !== undefined) yPtVal = cfg.yPt;
                if (top == null && cfg.pageIndex !== undefined && cfg.yPt !== undefined) {
                  top = cfg.pageIndex * PAGE_STRIDE_PX + Math.round(ptToPx(cfg.yPt));
                  if (left == null && cfg.xPt !== undefined) left = Math.round(ptToPx(cfg.xPt));
                }
                if (cfg.anchorParagraphIndex !== undefined) existingBadge.setAttribute("data-anchor-p", String(cfg.anchorParagraphIndex));
                if (cfg.paraOffsetY !== undefined) existingBadge.setAttribute("data-para-offset-y", String(cfg.paraOffsetY));
                if (cfg.paraOffsetYPt !== undefined) existingBadge.setAttribute("data-para-offset-y-pt", String(cfg.paraOffsetYPt));
              } catch {}
            }
            if (wrap !== "front" && wrap !== "behind" && inTable) {
              wrap = "inline";
              left = null;
              top = null;
            }
            applyImageWrapStyles(existingBadge, wrap, left, top, w, h);
            existingBadge.setAttribute("data-img-width", String(w));
            existingBadge.setAttribute("data-img-height", String(h));
            if (pageIdx !== null) existingBadge.setAttribute("data-page-index", String(pageIdx));
            if (xPtVal !== null) existingBadge.setAttribute("data-x-pt", String(xPtVal));
            if (yPtVal !== null) existingBadge.setAttribute("data-y-pt", String(yPtVal));
          }
          existingBadge.innerHTML = buildBadgeInnerHtml(field);
          const floatingText = field.dataType !== "IMAGE" && readFloatingTextFieldConfig(field.tableColumns);
          if (floatingText && previewRef.current) {
            applyFloatingTextPosition(existingBadge, previewRef.current, floatingText.left, floatingText.top);
          }
        });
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
        const rowIdx = field.tableRowIndex ?? (field.dataType === "IMAGE" ? 0 : 1);
        const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
        const table = allTables[tIdx] || (previewRef.current.querySelector(`[data-t="${tIdx}"]`) as HTMLTableElement | null);
        if (table) {
          const row = table.rows[rowIdx] || (table.querySelector(`[data-row="${rowIdx}"]`) as HTMLTableRowElement | null);
          if (row) {
            let colIdx = typeof field.runIndex === "number" && field.runIndex >= 0 ? field.runIndex : 0;
            if (field.tableColumns) {
              try {
                const cfg = JSON.parse(field.tableColumns);
                if (typeof cfg.cellIndex === "number" && cfg.cellIndex >= 0) colIdx = cfg.cellIndex;
              } catch {}
            }
            const cell = row.cells[colIdx] || row.cells[0];
            targetEl = (cell || row) as HTMLElement;
          }
        }
      }

      // If variable is an IMAGE and has no tableIndex, check if any signature table cell matches its label or fieldKey
      if (!targetEl && field.dataType === "IMAGE" && !field.tableColumns?.match(/"wrapMode"\s*:\s*"(?:front|behind)"/)) {
        const normKey = field.fieldKey.toLowerCase().replace(/_/g, " ");
        const normLabel = (field.label || "").toLowerCase().trim();
        const allDocTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];

        outerTableLoop: for (let ti = allDocTables.length - 1; ti >= 0; ti--) {
          const tbl = allDocTables[ti];
          for (let ri = 0; ri < tbl.rows.length; ri++) {
            const row = tbl.rows[ri];
            for (let ci = 0; ci < row.cells.length; ci++) {
              const cellText = row.cells[ci].innerText.toLowerCase();
              if (
                (normLabel && cellText.includes(normLabel)) ||
                (normKey && cellText.includes(normKey)) ||
                (normKey.includes("truong don vi") && cellText.includes("trưởng đơn vị")) ||
                (normKey.includes("nguoi bao cao") && cellText.includes("người báo cáo"))
              ) {
                targetEl = row.cells[ci];
                field.tableIndex = ti;
                field.tableRowIndex = ri;
                try {
                  const cfg = field.tableColumns ? JSON.parse(field.tableColumns) : {};
                  cfg.cellIndex = ci;
                  field.tableColumns = JSON.stringify(cfg);
                } catch {}
                break outerTableLoop;
              }
            }
          }
        }
      }

      const hasParagraph =
        field.paragraphIndex !== null &&
        field.paragraphIndex !== undefined &&
        field.paragraphIndex >= 0;

      if (!targetEl && hasParagraph) {
        let pIdx = Math.min(field.paragraphIndex!, Math.max(0, allPs.length - 1));
        if (field.dataType === "IMAGE" && pIdx <= 0 && allPs.length > 0) {
          pIdx = allPs.length - 1;
        }
        const rIdx = field.runIndex ?? 0;
        const targetPara = allPs[pIdx] as HTMLElement | null;
        if (targetPara) {
          targetEl = (targetPara.querySelector(`[data-r="${rIdx}"]`) ||
            targetPara.querySelector("[data-r]") ||
            targetPara) as HTMLElement;
        }
      }

      // Fallback: bottom paragraph for IMAGE fields if not placed, or paragraphIndex if valid
      if (!targetEl) {
        if (field.dataType === "IMAGE") {
          targetEl = (allPs.length > 0 ? allPs[allPs.length - 1] : previewRef.current) as HTMLElement;
        } else if (hasParagraph) {
          targetEl = (allPs[Math.min(field.paragraphIndex!, Math.max(0, allPs.length - 1))] || allPs[0]) as HTMLElement;
        } else if (lastSavedRangeRef.current && previewRef.current.contains(lastSavedRangeRef.current.startContainer)) {
          const container = lastSavedRangeRef.current.startContainer;
          targetEl = (container instanceof HTMLElement ? container : container.parentElement) as HTMLElement;
        } else {
          // Never default blindly to allPs[0] (which places the variable before "1. Tên sáng kiến:")
          console.warn(`Could not place field [${field.fieldKey}] - no valid target container found.`);
          return;
        }
      }

      // 3. Create badge and insert into container at exact startOffset
      const badgeEl = document.createElement("span");
      badgeEl.setAttribute("draggable", editorModeRef.current === "WORD" || field.dataType === "IMAGE" ? "false" : "true");
      badgeEl.setAttribute("data-field-id", field.id);
      badgeEl.setAttribute("data-field-key", field.fieldKey);
      badgeEl.setAttribute("data-data-type", field.dataType);
      badgeEl.contentEditable = "false";
      badgeEl.className = getBadgeClassName(field, isActive);
      badgeEl.title =
        field.dataType === "IMAGE"
          ? `[${field.fieldKey}] (${field.label}) - Nhấn giữ và kéo thả tự do tới bất kỳ vị trí nào trên trang • Bấm để cấu hình`
          : `[${field.fieldKey}] (${field.label}) - Bấm để chọn • Dùng phím mũi tên ▲/▼/◀/▶ trên bàn phím để di chuyển • Kéo thả chuột`;
      if (field.dataType === "IMAGE") {
        let w = 194;
        let h = 124;
        let wrap: WordWrapMode = "inline";
        let left: number | null = null;
        let top: number | null = null;
        let pageIdx: number | null = null;
        let xPtVal: number | null = null;
        let yPtVal: number | null = null;
        if (field.tableColumns) {
          try {
            const cfg = JSON.parse(field.tableColumns);
            if (cfg.width) w = parseInt(cfg.width, 10);
            if (cfg.height) h = parseInt(cfg.height, 10);
            if (cfg.wrapMode) wrap = cfg.wrapMode;
            if (cfg.left !== undefined) left = cfg.left;
            if (cfg.top !== undefined) top = cfg.top;
            if (cfg.pageIndex !== undefined) pageIdx = cfg.pageIndex;
            if (cfg.xPt !== undefined) xPtVal = cfg.xPt;
            if (cfg.yPt !== undefined) yPtVal = cfg.yPt;
            if (top == null && cfg.pageIndex !== undefined && cfg.yPt !== undefined) {
              pageIdx = cfg.pageIndex;
              xPtVal = cfg.xPt ?? 0;
              yPtVal = cfg.yPt;
              top = cfg.pageIndex * PAGE_STRIDE_PX + Math.round(ptToPx(cfg.yPt));
              if (left == null && cfg.xPt !== undefined) left = Math.round(ptToPx(cfg.xPt));
            }
            if (cfg.anchorParagraphIndex !== undefined) badgeEl.setAttribute("data-anchor-p", String(cfg.anchorParagraphIndex));
            if (cfg.paraOffsetY !== undefined) badgeEl.setAttribute("data-para-offset-y", String(cfg.paraOffsetY));
            if (cfg.paraOffsetYPt !== undefined) badgeEl.setAttribute("data-para-offset-y-pt", String(cfg.paraOffsetYPt));
          } catch {}
        }
        applyImageWrapStyles(badgeEl, wrap, left, top, w, h);
        badgeEl.setAttribute("data-img-width", String(w));
        badgeEl.setAttribute("data-img-height", String(h));
        if (pageIdx !== null) badgeEl.setAttribute("data-page-index", String(pageIdx));
        if (xPtVal !== null) badgeEl.setAttribute("data-x-pt", String(xPtVal));
        if (yPtVal !== null) badgeEl.setAttribute("data-y-pt", String(yPtVal));
      }
      badgeEl.innerHTML = buildBadgeInnerHtml(field);

      const isFloatingImage = field.dataType === "IMAGE" && (
        badgeEl.getAttribute("data-wrap-mode") === "front" ||
        badgeEl.getAttribute("data-wrap-mode") === "behind" ||
        Boolean(badgeEl.getAttribute("data-left") && badgeEl.getAttribute("data-top"))
      );

      if (isFloatingImage) {
        return;
      }

      const targetCell = (targetEl?.closest("td, th") || (targetEl?.tagName.toLowerCase() === "td" || targetEl?.tagName.toLowerCase() === "th" ? targetEl : null)) as HTMLElement | null;
      if (targetCell) {
        const existingInCell = targetCell.querySelector(`.template-variable-badge[data-field-id="${field.id}"]`) as HTMLElement | null;
        if (existingInCell) {
          existingInCell.setAttribute("data-field-id", field.id);
          existingInCell.setAttribute("data-field-key", field.fieldKey);
          existingInCell.className = getBadgeClassName(field, isActive);
          existingInCell.innerHTML = buildBadgeInnerHtml(field);
          return;
        }

        if (field.dataType === "IMAGE") {
          placeSignatureBadgeInCell(targetCell, badgeEl, field.id);
          applyImageWrapStyles(badgeEl, "inline", null, null, undefined, undefined, "center");
          badgeEl.setAttribute("data-wrap-mode", "inline");
          badgeEl.removeAttribute("data-left");
          badgeEl.removeAttribute("data-top");
          badgeEl.style.position = "relative";
          badgeEl.style.left = "";
          badgeEl.style.top = "";
          badgeEl.style.margin = "2px auto";
          badgeEl.style.display = "inline-flex";
          return;
        }
      }

      const container = (targetEl.closest("p, .docx-para, td, th") || targetEl) as HTMLElement;
      insertBadgeAtCharOffset(container, badgeEl, field.startOffset ?? 0);
      const floatingText = field.dataType !== "IMAGE" && readFloatingTextFieldConfig(field.tableColumns);
      if (floatingText && previewRef.current) {
        applyFloatingTextPosition(badgeEl, previewRef.current, floatingText.left, floatingText.top);
      }
      if (field.dataType === "IMAGE" && ["front", "behind"].includes(badgeEl.getAttribute("data-wrap-mode") || "")) {
        applyImageWrapStyles(badgeEl, badgeEl.getAttribute("data-wrap-mode") as WordWrapMode,
          Number(badgeEl.getAttribute("data-left")), Number(badgeEl.getAttribute("data-top")));
      }
    },
    [activeFieldId, applyImageWrapStyles, editorMode]
  );

  const syncAllBadges = useCallback(() => {
      if (activeImageDragCleanupRef.current) return;
    if (!previewRef.current) return;
    const currentDrafts = useTemplateEditorStore.getState().draftFields;

    // Clean up any lingering table-caption-bar or elements with text "Bấm vào đây để lọc danh sách biến"
    previewRef.current.querySelectorAll(".table-caption-bar").forEach((el) => el.remove());
    previewRef.current.querySelectorAll("*").forEach((el) => {
      if (el.textContent && el.textContent.includes("Bấm vào đây để lọc danh sách biến")) {
        if (!el.querySelector("table")) el.remove();
      }
    });

    // 1. Hydrate raw text placeholders in DOM into variable badges so all occurrences are visible
    if (currentDrafts.length > 0) {
      hydrateRawPlaceholdersInDom(previewRef.current, currentDrafts);
    }

    // 2. Re-index data tables and their column variables
    syncAndReindexAllTablesAndColumns(false);

    // 3. Remove badges from DOM that no longer exist in draftFields (e.g. deleted fields or ghost fields)
    const validFieldIds = new Set(currentDrafts.map((f) => f.id));
    previewRef.current.querySelectorAll(".template-variable-badge, [data-field-id]").forEach((el) => {
      const fid = el.getAttribute("data-field-id");
      if (fid && !validFieldIds.has(fid)) {
        el.remove();
      }
    });

    // 4. Highlight all variable badges
    if (!currentDrafts.length) return;
    currentDrafts.forEach((field) => highlightSavedSpan(field));
  }, [highlightSavedSpan, syncAndReindexAllTablesAndColumns]);

  // Synchronizes DOM paragraph indexing and updates draftFields/React Query/backend for any relocated badges
  const syncDomParagraphsAndFieldPositions = useCallback(
    async (persistToServer: boolean = false) => {
      if (activeImageDragCleanupRef.current) return;
      if (!previewRef.current) return;

      // Hydrate page break banners & update page count
      hydratePageBreaks();
      updatePageInfo();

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
      const savePromises: Promise<any>[] = [];

      for (const badge of badges) {
        const fid = badge.getAttribute("data-field-id");
        if (!fid) continue;

        const field = currentDrafts.find((f) => f.id === fid);
        if (!field) continue;

        // Check if badge is genuinely inside a table cell (and NOT floating in front/behind)
        const badgeWrapMode = badge.getAttribute("data-wrap-mode");
        const isFloatingBadge = badgeWrapMode === "front" || badgeWrapMode === "behind";
        const cell = !isFloatingBadge ? (badge.closest("td, th") as HTMLTableCellElement | null) : null;
        const table = !isFloatingBadge ? (badge.closest("table") as HTMLTableElement | null) : null;

        if (cell && table) {
          const allTables = Array.from(previewRef.current.querySelectorAll("table")) as HTMLTableElement[];
          const tIdx = allTables.indexOf(table);
          const row = cell.closest("tr") as HTMLTableRowElement | null;
          const rowIdx = row ? row.rowIndex : 0;
          const cellParas = Array.from(cell.querySelectorAll("p, .docx-para"));
          const cellP = badge.closest("p, .docx-para");
          const cellPIdx = cellP ? cellParas.indexOf(cellP as HTMLElement) : 0;

          const isImage = field.dataType === "IMAGE" || badge.getAttribute("data-data-type") === "IMAGE";
          if (isImage) {
            const wrapMode: WordWrapMode = "inline";
            const widthStr = badge.getAttribute("data-img-width");
            const width = widthStr ? parseInt(widthStr, 10) : (badge.style.width ? parseInt(badge.style.width, 10) : 160);
            const heightStr = badge.getAttribute("data-img-height");
            const height = heightStr ? parseInt(heightStr, 10) : (badge.style.height ? parseInt(badge.style.height, 10) : 100);
            const align = (badge.getAttribute("data-align") as any) || "center";
            const cellIdx = cell.cellIndex;

            let oldCfg: any = {};
            if (field.tableColumns) {
              try { oldCfg = JSON.parse(field.tableColumns); } catch {}
            }
            delete oldCfg.left;
            delete oldCfg.top;
            delete oldCfg.paraOffsetY;
            delete oldCfg.paraOffsetYPt;
            delete oldCfg.anchorParagraphIndex;
            delete oldCfg.pageIndex;
            delete oldCfg.xPt;
            delete oldCfg.yPt;

            const tableColumnsChanged =
              oldCfg.wrapMode !== wrapMode ||
              oldCfg.width !== width ||
              oldCfg.height !== height ||
              oldCfg.align !== align ||
              oldCfg.cellIndex !== cellIdx;
            const newTableColumnsStr = JSON.stringify({ ...oldCfg, width, height, wrapMode, align, cellIndex: cellIdx, isLayoutTable: true });

            if (field.tableIndex !== tIdx || field.tableRowIndex !== rowIdx || field.runIndex !== cellIdx || tableColumnsChanged || field.dataType !== "IMAGE") {
              hasChanges = true;
              const updated = {
                ...field,
                dataType: "IMAGE" as DataType,
                tableIndex: tIdx >= 0 ? tIdx : 0,
                tableRowIndex: rowIdx,
                runIndex: cellIdx,
                paragraphIndex: cellPIdx >= 0 ? cellPIdx : 0,
                tableColumns: newTableColumnsStr,
              };
              updatedFields.push(updated);
              updateDraftField(updated);

              if (persistToServer && templateId) {
                savePromises.push(
                  formTemplateApi.updateFieldPosition(templateId, fid, {
                    tableIndex: tIdx >= 0 ? tIdx : 0,
                    tableRowIndex: rowIdx,
                    runIndex: cellIdx,
                    paragraphIndex: cellPIdx >= 0 ? cellPIdx : 0,
                    tableColumns: newTableColumnsStr,
                    dataType: "IMAGE",
                  })
                );
              }
            }
            continue;
          }

          if (field.tableIndex !== tIdx || field.tableRowIndex !== rowIdx || field.runIndex !== cell.cellIndex) {
            hasChanges = true;
            let oldCfg: any = {};
            if (field.tableColumns) {
              try { oldCfg = JSON.parse(field.tableColumns); } catch {}
            }
            const isLayout = !isDataTable(table);
            const newCfgStr = JSON.stringify({ ...oldCfg, cellIndex: cell.cellIndex, isLayoutTable: isLayout });
            const updated = {
              ...field,
              tableIndex: tIdx >= 0 ? tIdx : 0,
              tableRowIndex: rowIdx,
              runIndex: cell.cellIndex,
              paragraphIndex: cellPIdx >= 0 ? cellPIdx : 0,
              tableColumns: newCfgStr,
            };
            updatedFields.push(updated);
            updateDraftField(updated);

            if (persistToServer && templateId) {
              savePromises.push(
                formTemplateApi.updateFieldPosition(templateId, fid, {
                  tableIndex: tIdx >= 0 ? tIdx : 0,
                  tableRowIndex: rowIdx,
                  runIndex: cell.cellIndex,
                  paragraphIndex: cellPIdx >= 0 ? cellPIdx : 0,
                  tableColumns: newCfgStr,
                  dataType: field.dataType,
                })
              );
            }
          }
          continue;
        }

        const containingP = badge.closest("p, .docx-para");
        let currentPIdx = containingP ? allPs.indexOf(containingP as HTMLElement) : -1;

        if (currentPIdx < 0 && previewRef.current) {
          // Badge is floating / absolute positioned: find the nearest paragraph vertically
          const badgeRect = badge.getBoundingClientRect();
          let closestP: HTMLElement | null = null;
          let minDiff = Infinity;
          allPs.forEach((p) => {
            const pRect = p.getBoundingClientRect();
            const diff = Math.abs(pRect.top - badgeRect.top);
            if (diff < minDiff) {
              minDiff = diff;
              closestP = p;
            }
          });
          if (closestP) {
            currentPIdx = allPs.indexOf(closestP);
          } else {
            currentPIdx = field.paragraphIndex ?? (allPs.length > 0 ? allPs.length - 1 : 0);
          }
        }
        const charOffset = containingP ? getCharOffsetInContainer(containingP as HTMLElement, badge, 0) : (field.startOffset ?? 0);

        const prevSpan = badge.previousElementSibling?.closest("[data-r]") || badge.closest("[data-r]");
        const currentRIdx = prevSpan ? parseInt(prevSpan.getAttribute("data-r") || "0", 10) : (field.runIndex ?? 0);

        let tableColumnsChanged = false;
        let newTableColumnsStr = field.tableColumns;
        if (field.dataType === "IMAGE") {
          const wrapMode = (badge.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
          const leftStr = badge.getAttribute("data-left");
          const topStr = badge.getAttribute("data-top");
          const left = leftStr != null ? parseInt(leftStr, 10) : (badge.style.left ? parseInt(badge.style.left, 10) : undefined);
          let top = topStr != null ? parseInt(topStr, 10) : (badge.style.top ? parseInt(badge.style.top, 10) : undefined);
          const widthStr = badge.getAttribute("data-img-width");
          const width = widthStr ? parseInt(widthStr, 10) : (badge.style.width ? parseInt(badge.style.width, 10) : 194);
          const heightStr = badge.getAttribute("data-img-height");
          const height = heightStr ? parseInt(heightStr, 10) : (badge.style.height ? parseInt(badge.style.height, 10) : 124);
          const align = (badge.getAttribute("data-align") as any) || "left";

          let oldCfg: any = {};
          if (field.tableColumns) {
            try { oldCfg = JSON.parse(field.tableColumns); } catch {}
          }

          if ((wrapMode === "front" || wrapMode === "behind") && oldCfg.anchorVersion !== 2 && oldCfg.anchorTableIndex == null) {
            const inferred = inferSignatureCellAnchor(previewRef.current, badge);
            if (inferred) {
              Object.assign(oldCfg, inferred);
              oldCfg.anchorVersion = 2;
              badge.setAttribute("data-anchor-p", "0");
              badge.setAttribute("data-para-offset-y", String(inferred.paraOffsetY));
              tableColumnsChanged = true;
            }
          }
          // Dynamically track anchor paragraph position so floating badges follow table expansions
          const anchorPAttr = badge.getAttribute("data-anchor-p");
          const paraOffsetYAttr = badge.getAttribute("data-para-offset-y");
          let pageIdx = oldCfg.pageIndex ?? 0;
          let xPtVal = oldCfg.xPt ?? (left != null ? Number(pxToPt(left).toFixed(1)) : 0);
          let yPtVal = oldCfg.yPt;
          let paraOffsetYPtVal = oldCfg.paraOffsetYPt;

          if (anchorPAttr != null && paraOffsetYAttr != null && previewRef.current) {
            const anchorPIndex = parseInt(anchorPAttr, 10);
            const anchorPara = resolveSignatureAnchor(previewRef.current, { anchorParagraphIndex: anchorPIndex, ...oldCfg });
            if (anchorPara) {
              const paraOffsetY = parseFloat(paraOffsetYAttr) || 0;
              const rootRect = previewRef.current.getBoundingClientRect();
              const scale = rootRect.width / previewRef.current.offsetWidth || 1;
              const expectedTop = (anchorPara.getBoundingClientRect().top - rootRect.top) / scale + paraOffsetY;
              if (top == null || Math.abs(expectedTop - top) > 2) {
                badge.style.top = `${expectedTop}px`;
                badge.setAttribute("data-top", String(expectedTop));
                top = expectedTop;
                tableColumnsChanged = true;
              }
              paraOffsetYPtVal = Number(pxToPt(paraOffsetY).toFixed(1));
              badge.setAttribute("data-para-offset-y-pt", String(paraOffsetYPtVal));
            }
          }

          if (top != null && previewRef.current) {
            const pageInfo = getPageForDocTop(previewRef.current, top);
            pageIdx = pageInfo.pageIndex;
            yPtVal = Number(pxToPt(pageInfo.yInPage).toFixed(1));
            badge.setAttribute("data-page-index", String(pageIdx));
            badge.setAttribute("data-y-pt", String(yPtVal));
          }
          if (left != null) {
            xPtVal = Number(pxToPt(left).toFixed(1));
            badge.setAttribute("data-x-pt", String(xPtVal));
          }

          if (
            tableColumnsChanged || oldCfg.wrapMode !== wrapMode ||
            oldCfg.left !== left ||
            oldCfg.top !== top ||
            oldCfg.width !== width ||
            oldCfg.height !== height ||
            oldCfg.align !== align ||
            oldCfg.pageIndex !== pageIdx ||
            oldCfg.yPt !== yPtVal
          ) {
            tableColumnsChanged = true;
            newTableColumnsStr = JSON.stringify({
              ...oldCfg,
              width,
              height,
              wrapMode,
              left,
              top,
              pageIndex: pageIdx,
              xPt: xPtVal,
              yPt: yPtVal,
              align,
              ...(anchorPAttr != null ? {
                relativeTo: "paragraph",
                anchorParagraphIndex: parseInt(anchorPAttr, 10),
                paraOffsetY: paraOffsetYAttr != null ? parseFloat(paraOffsetYAttr) : 0,
                paraOffsetYPt: paraOffsetYPtVal ?? 0,
              } : {}),
            });
          }
        }

        const posChanged =
          currentPIdx >= 0 &&
          (currentPIdx !== field.paragraphIndex ||
            charOffset !== field.startOffset ||
            currentRIdx !== field.runIndex);

        if (posChanged || tableColumnsChanged) {
          hasChanges = true;
          const updated = {
            ...field,
            paragraphIndex: currentPIdx >= 0 ? currentPIdx : field.paragraphIndex,
            runIndex: currentRIdx,
            startOffset: charOffset,
            endOffset: charOffset,
            tableIndex: -1,
            tableRowIndex: -1,
            tableColumns: newTableColumnsStr,
          };
          updatedFields.push(updated);
          updateDraftField(updated);

          if (persistToServer && templateId) {
            savePromises.push(
              formTemplateApi.updateFieldPosition(templateId, fid, {
                paragraphIndex: currentPIdx >= 0 ? currentPIdx : field.paragraphIndex,
                runIndex: currentRIdx,
                startOffset: charOffset,
                endOffset: charOffset,
                tableIndex: -1,
                tableRowIndex: -1,
                tableColumns: newTableColumnsStr,
                dataType: field.dataType,
              })
            );
          }
        }
      }

      if (persistToServer && savePromises.length > 0) {
        try {
          await Promise.all(savePromises);
        } catch (e) {
          console.warn("Failed persisting some field positions:", e);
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
    [templateId, updateDraftField, queryClient, hydratePageBreaks, updatePageInfo]
  );
  syncDomParagraphsAndFieldPositionsRef.current = syncDomParagraphsAndFieldPositions;

  // Instantaneous mode switching with zero lag, instant DOM updates & background auto-save
  const handleSwitchMode = (newMode: "VARIABLE" | "WORD") => {
    if (newMode === editorModeRef.current) return;

    editorModeRef.current = newMode;
    setEditorMode(newMode);

    // 1. Instantaneous DOM class updates for immediate visual and interactive response
    if (previewRef.current) {
      if (newMode === "WORD") {
        previewRef.current.classList.add("docx-editor-word-mode");
        previewRef.current.classList.remove("docx-editor-variable-mode");
      } else {
        previewRef.current.classList.remove("docx-editor-word-mode");
        previewRef.current.classList.add("docx-editor-variable-mode");
      }

      // Synchronously update draggable and remove pointer-events-none from all badges
      const badges = previewRef.current.querySelectorAll(".template-variable-badge");
      badges.forEach((b) => {
        const isInTable = Boolean(b.closest("td, th, table"));
        const wrapMode = b.getAttribute("data-wrap-mode") || "inline";
        const isFloating = (b.classList.contains("template-variable-badge-image") || b.getAttribute("data-data-type") === "IMAGE") && (wrapMode === "front" || wrapMode === "behind") && !isInTable;
        if (newMode === "WORD") {
          b.setAttribute("draggable", "false");
        } else {
          b.setAttribute("draggable", isFloating ? "false" : "true");
          b.classList.remove("pointer-events-none");
        }
      });
    }

    // 2. Non-blocking background auto-save to persist word changes without freezing UI
    triggerDebouncedAutoSave();

    // 3. Fast staggered sync
    setTimeout(() => {
      syncAllBadges();
      updateCaretLocation();
      updateDocStats();
    }, 15);

    setTimeout(() => {
      syncAllBadges();
    }, 120);

    toast.info(
      newMode === "WORD"
        ? "Đã chuyển sang chế độ Soạn thảo Word"
        : "Đã chuyển sang chế độ Gán & Cấu hình biến",
      { id: "mode-switch-toast", duration: 1200 }
    );
  };

  // Initialize and synchronize preview HTML only when content genuinely updates
  useEffect(() => {
    let retryFrame: number | null = null;
    const synchronizePreview = () => {
      if (!previewRef.current || !previewHtml) return;
      if (activeImageDragCleanupRef.current) {
        retryFrame = requestAnimationFrame(synchronizePreview);
        return;
      }
      if (lastHtmlRef.current !== previewHtml) {
        previewRef.current.innerHTML = cleanDocumentHtml(previewHtml);
        lastHtmlRef.current = previewHtml;
        const rawBreaks = previewRef.current.querySelectorAll(".docx-page-break, [data-page-break='true']");
        const initialPages = rawBreaks.length + 1;
        setPageCount(initialPages);
        hydratePageBreaks();
        updatePageInfo();
        updatePageSpacers();
        setTimeout(() => {
          checkAndAutoPaginateContent();
          updatePageSpacers();
          updatePageInfo();
        }, 60);
        // Staggered initial badge sync passes followed by final auto-paginate pass
        setTimeout(syncAllBadges, 80);
        setTimeout(syncAllBadges, 250);
        setTimeout(() => {
          syncAllBadges();
          checkAndAutoPaginateContent();
          updatePageSpacers();
          updatePageInfo();
        }, 500);
      }
    };
    synchronizePreview();
    return () => { if (retryFrame !== null) cancelAnimationFrame(retryFrame); };
  }, [previewHtml, syncAllBadges, hydratePageBreaks, updatePageInfo, checkAndAutoPaginateContent, updatePageSpacers]);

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
      if (b.getAttribute("data-dragging") === "true") return;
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
      if (typeof saved.tableIndex === "number" && saved.tableIndex >= 0 && previewRef.current) {
        const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
        const tbl = allDocTables[saved.tableIndex];
        if (tbl) handleAutoFitTableVariables(tbl);
      }
      if (previewRef.current && templateId) {
        setTimeout(() => {
          if (previewRef.current && templateId) {
            formTemplateApi.saveWordContent(templateId, getCleanWordHtml()).catch(console.warn);
          }
        }, 100);
      }
    },
    onError: (err: any) => {
      if (previewRef.current) {
        previewRef.current.querySelectorAll(`[data-field-id^="pending_"]`).forEach((el) => el.remove());
      }
      toast.error(err?.response?.data?.message || err?.message || "Không thể lưu trường");
    },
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
            formTemplateApi.saveWordContent(templateId, getCleanWordHtml()).catch(console.warn);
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
            formTemplateApi.saveWordContent(templateId, getCleanWordHtml()).catch(console.warn);
          }
        }, 100);
      }
    },
    onError: () => toast.error("Xóa biến thất bại"),
  });
  deleteMutationRef.current = deleteMutation;

  const activateMutation = useMutation({
    mutationFn: () => formTemplateApi.activate(templateId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      toast.success("Biểu mẫu đã được kích hoạt thành công!");
      setIsSaveCompleted(true);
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
      if (target?.closest("button, input, select, .btn-nudge-left, .btn-nudge-up, .btn-nudge-down, .btn-nudge-right, .btn-delete-field, #active-field-config-panel")) {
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
      let isLayout = false;

      if (anchorCell) {
        const containingTable = anchorCell.closest("table") as HTMLTableElement | null;
        if (containingTable && previewRef.current) {
          const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
          const domTIdx = allDocTables.indexOf(containingTable);
          tIdx = domTIdx >= 0 ? domTIdx : parseInt(containingTable.getAttribute("data-t") || anchorCell.getAttribute("data-t") || "0", 10);

          isLayout =
            containingTable.classList.contains("docx-table-borderless") ||
            containingTable.getAttribute("data-borderless") === "true" ||
            containingTable.style.border.includes("none") ||
            isSignatureLayoutTable(containingTable) ||
            (containingTable.rows.length <= 1 && containingTable.rows[0]?.cells.length === 2 && !containingTable.classList.contains("custom-user-table"));

          const containingRow = anchorCell.closest("tr") as HTMLTableRowElement | null;
          const rIndex = containingRow ? containingRow.rowIndex : parseInt(anchorCell.getAttribute("data-row") || "0", 10);
          const cIndex = (anchorCell as HTMLTableCellElement).cellIndex ?? 0;

          // If this is a data table (NOT layout / signature) AND user swept the header (rowIndex 0 or TH)
          if (!isLayout && (rIndex === 0 || anchorCell.tagName.toLowerCase() === "th" || containingRow?.parentElement?.tagName.toLowerCase() === "thead")) {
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
            // For layout/borderless tables or normal cell selections: ALWAYS PRESERVE TABLE & CELL LOCATION!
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

      // Insert badge right next to the swept text immediately so it never jumps!
      let pendingBadge: HTMLElement | null = null;
      if (!isHeaderSweep) {
        try {
          const insertRange = range.cloneRange();
          // Collapse to the end of the selection so the badge is placed right adjacent to the swept text
          insertRange.collapse(false);
          pendingBadge = document.createElement("span");
          pendingBadge.className = getBadgeClassName({ dataType: "TEXT", fieldKey: uniqueKey, label: selectedText.trim() } as any, false);
          pendingBadge.setAttribute("data-field-key", uniqueKey);
          pendingBadge.setAttribute("data-field-id", `pending_${uniqueKey}`);
          pendingBadge.setAttribute("data-data-type", "TEXT");
          pendingBadge.setAttribute("draggable", "true");
          pendingBadge.contentEditable = "false";
          pendingBadge.innerHTML = buildBadgeInnerHtml({ dataType: "TEXT", fieldKey: uniqueKey, label: selectedText.trim() } as any);
          insertRange.insertNode(pendingBadge);
        } catch (err) {
          console.warn("Could not insert pending badge inline:", err);
        }
      }

      const targetCellIndex = anchorCell ? ((anchorCell as HTMLTableCellElement).cellIndex ?? 0) : 0;
      const tableColumnsConfig = isLayout
        ? JSON.stringify({ isLayoutTable: true, cellIndex: targetCellIndex })
        : undefined;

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
        startOffset: endOffset,
        endOffset: endOffset,
        tableColumns: tableColumnsConfig,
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
      // 1. Table move handle
      const tableMoveHandle = (e.target as HTMLElement)?.closest(".table-move-handle-ui, [data-table-move-handle]") as HTMLElement | null;
      if (tableMoveHandle) {
        const tableIdxStr = tableMoveHandle.getAttribute("data-table-index");
        if (tableIdxStr) {
          const tIdx = parseInt(tableIdxStr, 10);
          draggedTableIndexRef.current = tIdx;
          e.dataTransfer?.setData("table-move-index", String(tIdx));
          if (e.dataTransfer) {
            e.dataTransfer.effectAllowed = "move";
          }
          return;
        }
      }

      // 2. Variable badge
      const badge = (e.target as HTMLElement)?.closest(".template-variable-badge") as HTMLElement | null;
      if (badge) {
        if (editorModeRef.current === "WORD") {
          e.preventDefault();
          return;
        }
        // Prevent native HTML5 drag on all IMAGE badges (handled smoothly via handlePreviewMouseDown)
        const isImageBadge = badge.classList.contains("template-variable-badge-image") || badge.getAttribute("data-data-type") === "IMAGE";
        if (isImageBadge) {
          e.preventDefault();
          return;
        }
        draggedFieldId = badge.getAttribute("data-field-id");
        draggedFieldKey = badge.getAttribute("data-field-key");
        e.dataTransfer?.setData("text/plain", draggedFieldKey || "");
        e.dataTransfer?.setData("field-id", draggedFieldId || "");

        // Set clean, visible drag ghost so user clearly sees what they're moving
        const ghost = document.createElement("div");
        ghost.style.position = "fixed";
        ghost.style.top = "-9999px";
        ghost.style.left = "-9999px";
        ghost.style.padding = "4px 10px";
        ghost.style.borderRadius = "6px";
        ghost.style.fontSize = "11px";
        ghost.style.fontFamily = "monospace";
        ghost.style.fontWeight = "600";
        ghost.style.boxShadow = "0 4px 12px rgba(0,0,0,0.18)";
        ghost.style.pointerEvents = "none";
        ghost.style.zIndex = "9999";
        const isImg = badge.classList.contains("template-variable-badge-image") || badge.getAttribute("data-data-type") === "IMAGE";
        if (isImg) {
          ghost.style.backgroundColor = "#ecfdf5";
          ghost.style.color = "#047857";
          ghost.style.border = "1.5px solid #10b981";
          ghost.textContent = `✍️ [${draggedFieldKey || "chữ_ký"}]`;
        } else {
          ghost.style.backgroundColor = "#eff6ff";
          ghost.style.color = "#1d4ed8";
          ghost.style.border = "1.5px solid #3b82f6";
          ghost.textContent = `🏷️ [${draggedFieldKey || "biến"}]`;
        }
        document.body.appendChild(ghost);
        e.dataTransfer?.setDragImage(ghost, 20, 15);
        setTimeout(() => ghost.remove(), 0);

        badge.classList.add("opacity-40", "scale-95", "pointer-events-none");
      }
    };

    const handleDragEnd = (e: DragEvent) => {
      const badge = (e.target as HTMLElement)?.closest(".template-variable-badge") as HTMLElement | null;
      if (badge) {
        badge.classList.remove("opacity-40", "scale-95", "pointer-events-none");
      }
      container.querySelectorAll(".template-variable-badge.pointer-events-none").forEach((el) => {
        el.classList.remove("opacity-40", "scale-95", "pointer-events-none");
      });
      cleanupIndicator();
      document.getElementById("signature-drop-indicator")?.remove();
      document.getElementById("table-drop-indicator")?.remove();
      container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));
      draggedTableIndexRef.current = null;
      draggedFieldId = null;
      draggedFieldKey = null;
      draggedSidebarFieldRef.current = null;
    };

    const handleDragOver = (e: DragEvent) => {
      const hasTableMove = draggedTableIndexRef.current != null || e.dataTransfer?.types?.includes("table-move-index");
      const activeId = draggedFieldId || draggedSidebarFieldRef.current;
      if (!activeId && !hasTableMove) return;
      e.preventDefault();
      if (e.dataTransfer) {
        e.dataTransfer.dropEffect = "move";
      }

      // Auto-scroll when dragging near viewport/container edges
      const scrollContainer =
        canvasScrollContainerRef.current || (container.closest(".overflow-y-auto") as HTMLDivElement | null);
      if (scrollContainer) {
        const cRect = scrollContainer.getBoundingClientRect();
        const EDGE_THRESHOLD = 80;
        if (e.clientY > cRect.bottom - EDGE_THRESHOLD) {
          const dist = e.clientY - (cRect.bottom - EDGE_THRESHOLD);
          const speed = Math.round(5 + (dist / EDGE_THRESHOLD) * 18);
          scrollContainer.scrollTop += speed;
        } else if (e.clientY < cRect.top + EDGE_THRESHOLD) {
          const dist = cRect.top + EDGE_THRESHOLD - e.clientY;
          const speed = Math.round(5 + (dist / EDGE_THRESHOLD) * 18);
          scrollContainer.scrollTop -= speed;
        }
      }

      // Handle visual table drop indicator
      if (hasTableMove) {
        cleanupIndicator();
        const rootContainer = (container.querySelector(".docx-runs-preview") || container) as HTMLElement;
        const allDocTables = Array.from(rootContainer.querySelectorAll("table"));
        const tableMoveIdxStr = e.dataTransfer?.getData("table-move-index");
        const tIdx = draggedTableIndexRef.current ?? (tableMoveIdxStr ? parseInt(tableMoveIdxStr, 10) : 0);
        const draggedTable = allDocTables[tIdx];
        if (!draggedTable) return;
        const draggedWrapper = (draggedTable.closest(".docx-table-container") || draggedTable) as HTMLElement;

        const topBlocks = (Array.from(rootContainer.children) as HTMLElement[]).filter(
          (el) =>
            el !== draggedWrapper &&
            el.id !== "table-drop-indicator" &&
            el.getAttribute("data-ui-only") !== "true"
        );

        const headerBoundaryIdx = topBlocks.findIndex((b) => {
          const tbl = b.tagName.toLowerCase() === "table" ? b : b.querySelector("table");
          return tbl && !isDataTable(tbl as HTMLTableElement);
        });
        const safeMinIdx = Math.max(1, headerBoundaryIdx >= 0 ? headerBoundaryIdx + 1 : 1);
        const sigTable = allDocTables.find(isSignatureLayoutTable);
        const sigBlock = sigTable ? (sigTable.closest(".docx-table-container") || sigTable) : null;
        const sigBlockIdx = sigBlock ? topBlocks.indexOf(sigBlock as HTMLElement) : -1;
        const safeMaxIdx = sigBlockIdx >= 0 ? sigBlockIdx - 1 : topBlocks.length - 1;

        let targetBlock: HTMLElement | null = null;
        let minDiff = Infinity;
        for (let i = safeMinIdx; i <= safeMaxIdx; i++) {
          const blk = topBlocks[i];
          if (!blk) continue;
          const rect = blk.getBoundingClientRect();
          const midY = rect.top + rect.height / 2;
          const diff = Math.abs(e.clientY - midY);
          if (diff < minDiff) {
            minDiff = diff;
            targetBlock = blk;
          }
        }

        let tableIndicator = document.getElementById("table-drop-indicator");
        if (targetBlock) {
          const rect = targetBlock.getBoundingClientRect();
          const pRect = container.getBoundingClientRect();
          const scale = zoomLevel / 100;
          const isAfter = (e.clientY - rect.top) > (rect.height / 2);
          const topPos = isAfter
            ? (rect.bottom - pRect.top) / scale
            : (rect.top - pRect.top) / scale;

          if (!tableIndicator) {
            tableIndicator = document.createElement("div");
            tableIndicator.id = "table-drop-indicator";
            tableIndicator.className = "table-drop-indicator-bar";
            tableIndicator.innerHTML = `<span class="bg-blue-600 text-white font-bold text-[10px] px-2.5 py-0.5 rounded-full shadow-md flex items-center gap-1 select-none pointer-events-none">⬇ Thả Bảng vào đây</span>`;
            container.appendChild(tableIndicator);
          }
          tableIndicator.style.top = `${topPos}px`;
          tableIndicator.style.display = "flex";
        } else if (tableIndicator) {
          tableIndicator.style.display = "none";
        }
        return;
      }

      // Check target element under cursor for signature table cell detection
      const elemUnderPoint = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const hoveredCell = elemUnderPoint?.closest("td, th") as HTMLTableCellElement | null;
      const hoveredTable = hoveredCell?.closest("table");
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const activeField = currentDrafts.find((f) => f.id === activeId);
      const isImgField = activeField?.dataType === "IMAGE";
      const isSigTbl = hoveredTable ? isSignatureLayoutTable(hoveredTable) : false;

      if (hoveredCell && (isImgField || isSigTbl)) {
        // We are hovering a signature cell or dragging an IMAGE variable into a cell!
        cleanupIndicator();
        container.querySelectorAll(".sig-drop-active-cell").forEach((c) => {
          if (c !== hoveredCell) c.classList.remove("sig-drop-active-cell");
        });
        hoveredCell.classList.add("sig-drop-active-cell");

        let sigSlot = document.getElementById("signature-drop-indicator");
        if (!sigSlot) {
          sigSlot = document.createElement("div");
          sigSlot.id = "signature-drop-indicator";
          sigSlot.className = "sig-drop-slot-preview";
          sigSlot.setAttribute("data-ui-only", "true");
        }
        sigSlot.innerHTML = `✍️ Thả chữ ký <b>[${activeField?.fieldKey || draggedFieldKey || "chữ_ký"}]</b> vào đây (ở giữa)`;

        const { referenceNode } = findSignatureInsertionPoint(hoveredCell);
        if (referenceNode) {
          if (sigSlot.nextSibling !== referenceNode) {
            referenceNode.parentNode?.insertBefore(sigSlot, referenceNode);
          }
        } else {
          if (sigSlot.parentElement !== hoveredCell) {
            hoveredCell.appendChild(sigSlot);
          }
        }

        setActiveCaretPos({
          pIdx: 0,
          rIdx: 0,
          charOffset: 0,
          lineLabel: `Ô chữ ký: [${activeField?.fieldKey || draggedFieldKey || "chữ_ký"}] (Thả để gán)`,
        });
        return;
      }

      // Not in a signature cell: clean up signature indicator
      document.getElementById("signature-drop-indicator")?.remove();
      container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));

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
        document.getElementById("signature-drop-indicator")?.remove();
        document.getElementById("table-drop-indicator")?.remove();
        container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));
      }
    };

    const handleDrop = async (e: DragEvent) => {
      // 1. Check if dropping a moved table
      const hasTableMove = draggedTableIndexRef.current != null || e.dataTransfer?.types?.includes("table-move-index");
      if (hasTableMove && container) {
        e.preventDefault();
        cleanupIndicator();
        document.getElementById("signature-drop-indicator")?.remove();
        document.getElementById("table-drop-indicator")?.remove();
        container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));

        const rootContainer = (container.querySelector(".docx-runs-preview") || container) as HTMLElement;
        const tableMoveIdxStr = e.dataTransfer?.getData("table-move-index");
        const tIdx = draggedTableIndexRef.current ?? (tableMoveIdxStr ? parseInt(tableMoveIdxStr, 10) : null);
        draggedTableIndexRef.current = null;

        if (tIdx != null) {
          const allDocTables = Array.from(rootContainer.querySelectorAll("table"));
          const draggedTable = allDocTables[tIdx];
          if (draggedTable) {
            const draggedWrapper = (draggedTable.closest(".docx-table-container") || draggedTable) as HTMLElement;

            const topBlocks = (Array.from(rootContainer.children) as HTMLElement[]).filter(
              (el) =>
                el !== draggedWrapper &&
                el.id !== "table-drop-indicator" &&
                el.getAttribute("data-ui-only") !== "true"
            );

            const headerBoundaryIdx = topBlocks.findIndex((b) => {
              const tbl = b.tagName.toLowerCase() === "table" ? b : b.querySelector("table");
              return tbl && !isDataTable(tbl as HTMLTableElement);
            });
            const safeMinIdx = Math.max(1, headerBoundaryIdx >= 0 ? headerBoundaryIdx + 1 : 1);
            const sigTable = allDocTables.find(isSignatureLayoutTable);
            const sigBlock = sigTable ? (sigTable.closest(".docx-table-container") || sigTable) : null;
            const sigBlockIdx = sigBlock ? topBlocks.indexOf(sigBlock as HTMLElement) : -1;
            const safeMaxIdx = sigBlockIdx >= 0 ? sigBlockIdx - 1 : topBlocks.length - 1;

            let targetBlock: HTMLElement | null = null;
            let minDiff = Infinity;
            for (let i = safeMinIdx; i <= safeMaxIdx; i++) {
              const blk = topBlocks[i];
              if (!blk) continue;
              const rect = blk.getBoundingClientRect();
              const midY = rect.top + rect.height / 2;
              const diff = Math.abs(e.clientY - midY);
              if (diff < minDiff) {
                minDiff = diff;
                targetBlock = blk;
              }
            }

            if (targetBlock && targetBlock.parentNode) {
              const rect = targetBlock.getBoundingClientRect();
              const isAfter = (e.clientY - rect.top) > (rect.height / 2);

              if (isAfter) {
                targetBlock.parentNode.insertBefore(draggedWrapper, targetBlock.nextSibling);
              } else {
                targetBlock.parentNode.insertBefore(draggedWrapper, targetBlock);
              }

              ensureParagraphBetweenAdjacentTables(rootContainer);
              await syncAndReindexAllTablesAndColumns(true);
              setDomRevision((r) => r + 1);
              persistFullDocumentAndVariables();
              toast.success("Đã dời vị trí bảng thành công và tự động đồng bộ lại thứ tự các bảng!");

              // Cập nhật lại vị trí floating toolbar sau khi kéo thả thành công
              setTimeout(() => {
                if (previewRef.current && draggedTable.isConnected) {
                  const scale = zoomLevel / 100;
                  const tableRect = draggedTable.getBoundingClientRect();
                  const previewRect = previewRef.current.getBoundingClientRect();
                  const top = (tableRect.top - previewRect.top) / scale;
                  const left = (tableRect.left - previewRect.left) / scale;
                  const newUserTableNum = parseInt(draggedTable.getAttribute("data-user-table") || "1", 10);
                  setHoveredTableState({
                    tableEl: draggedTable,
                    userTableNum: newUserTableNum,
                    top,
                    left,
                    width: tableRect.width / scale,
                  });
                  draggedTable.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }
              }, 50);
              return;
            }
          }
        }
      }

      // 2. Normal variable dropping
      const activeId = draggedFieldId || draggedSidebarFieldRef.current || e.dataTransfer?.getData("field-id");
      if (!activeId || !container) {
        cleanupIndicator();
        document.getElementById("signature-drop-indicator")?.remove();
        container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));
        return;
      }
      e.preventDefault();

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const targetField = currentDrafts.find((f) => f.id === activeId);

      // Find or create badge in DOM
      let badge = container.querySelector(`[data-field-id="${activeId}"]`) as HTMLElement | null;
      if (!badge && targetField) {
        highlightSavedSpan(targetField);
        badge = container.querySelector(`[data-field-id="${activeId}"]`) as HTMLElement | null;
      }
      if (badge) {
        badge.classList.remove("opacity-40", "scale-95", "pointer-events-none");
      }

      const sigIndicator = document.getElementById("signature-drop-indicator");
      const dropPointEl = document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null;
      const sigCell = (sigIndicator?.closest("td, th") || dropPointEl?.closest("td, th")) as HTMLTableCellElement | null;
      const isSigDrop = sigCell && (targetField?.dataType === "IMAGE" || isSignatureLayoutTable(sigCell.closest("table")));

      // ── Special Branch: Dropping into a Table Cell (Signature Block) ─────────────
      if (isSigDrop && sigCell && badge && targetField) {
        cleanupIndicator();
        sigIndicator?.remove();
        container.querySelectorAll(".sig-drop-active-cell").forEach((c) => c.classList.remove("sig-drop-active-cell"));

        const table = sigCell.closest("table");
        const allTables = Array.from(container.querySelectorAll("table"));
        const tIdx = table ? allTables.indexOf(table) : 0;
        const row = sigCell.closest("tr");
        const rowIdx = row ? row.rowIndex : 0;
        const colIdx = sigCell.cellIndex ?? 0;

        const { pIdx } = placeSignatureBadgeInCell(sigCell, badge, activeId);

        applyImageWrapStyles(badge, "inline", null, null, undefined, undefined, "center");
        badge.setAttribute("data-wrap-mode", "inline");
        badge.removeAttribute("data-left");
        badge.removeAttribute("data-top");
        badge.style.position = "relative";
        badge.style.left = "";
        badge.style.top = "";
        badge.style.margin = "2px auto";
        badge.style.display = "inline-flex";
        badge.scrollIntoView({ behavior: "smooth", block: "nearest" });
        badge.classList.add("ring-4", "ring-emerald-400", "scale-105");
        setTimeout(() => badge?.classList.remove("ring-4", "ring-emerald-400", "scale-105"), 400);

        let oldCfg: Record<string, any> = {};
        if (targetField.tableColumns) {
          try { oldCfg = JSON.parse(targetField.tableColumns); } catch {}
        }
        const updatedCfg = JSON.stringify({
          ...oldCfg,
          wrapMode: "inline",
          left: null,
          top: null,
          cellIndex: colIdx,
          isLayoutTable: true,
          align: "center",
        });
        targetField.tableColumns = updatedCfg;
        badge.innerHTML = buildBadgeInnerHtml({ ...targetField, tableColumns: updatedCfg });

        const updated = {
          ...targetField,
          paragraphIndex: pIdx,
          runIndex: colIdx,
          tableIndex: tIdx,
          tableRowIndex: rowIdx,
          startOffset: 0,
          endOffset: 0,
          tableColumns: updatedCfg,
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
            runIndex: colIdx,
            startOffset: 0,
            endOffset: 0,
            tableIndex: tIdx,
            tableRowIndex: rowIdx,
            tableColumns: updatedCfg,
            dataType: targetField.dataType,
          });
          toast.success(`Đã đặt chữ ký [${targetField.fieldKey}] vào ô chữ ký thành công!`);
          triggerDebouncedAutoSave();
        } catch {
          toast.error("Không thể lưu vị trí chữ ký");
        }

        draggedFieldId = null;
        draggedFieldKey = null;
        draggedSidebarFieldRef.current = null;
        return;
      }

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

      const cell = targetContainer.closest("td, th") as HTMLTableCellElement | null;
      let tIdx: number | undefined = undefined;
      let rowIdx: number | undefined = undefined;
      let colIdx: number | undefined = undefined;
      if (cell && container) {
        const table = cell.closest("table");
        if (table) {
          const allTables = Array.from(container.querySelectorAll("table"));
          const domTIdx = allTables.indexOf(table);
          tIdx = domTIdx >= 0 ? domTIdx : parseInt(table.getAttribute("data-t") || cell.getAttribute("data-t") || "0", 10);
          const row = cell.closest("tr");
          rowIdx = row ? row.rowIndex : parseInt(cell.getAttribute("data-row") || "0", 10);
          colIdx = cell.cellIndex ?? 0;
        }
      }

      const allPs = getTopLevelParagraphs(container);
      allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

      let pIdx = 0;
      if (cell) {
        const cellParas = Array.from(cell.querySelectorAll("p, .docx-para, div"));
        const cellP = targetContainer.closest("p, .docx-para, div");
        pIdx = cellP ? Math.max(0, cellParas.indexOf(cellP as HTMLElement)) : 0;
      } else {
        pIdx = allPs.indexOf(targetContainer as HTMLElement);
        if (pIdx < 0) {
          const p = targetContainer.closest("p, .docx-para");
          if (p) pIdx = allPs.indexOf(p as HTMLElement);
        }
        if (pIdx < 0) pIdx = 0;
      }

      // Find or create badge in DOM if needed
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

        if (targetField?.dataType === "IMAGE") {
          applyImageWrapStyles(badge, "inline");
          badge.setAttribute("data-wrap-mode", "inline");
          badge.removeAttribute("data-left");
          badge.removeAttribute("data-top");
          let oldCfg: Record<string, any> = {};
          if (targetField.tableColumns) {
            try { oldCfg = JSON.parse(targetField.tableColumns); } catch {}
          }
          const updatedCfg = JSON.stringify({
            ...oldCfg,
            wrapMode: "inline",
            left: null,
            top: null,
            cellIndex: colIdx !== undefined ? colIdx : oldCfg.cellIndex,
            isLayoutTable: tIdx !== undefined ? true : undefined,
          });
          targetField.tableColumns = updatedCfg;
          badge.innerHTML = buildBadgeInnerHtml({ ...targetField, tableColumns: updatedCfg });
        }

        if (cell) {
          const tbl = cell.closest("table");
          if (tbl) handleAutoFitTableVariables(tbl);
        }
      }

      if (targetField) {
        const prevSpan = badge?.previousElementSibling?.closest("[data-r]") || badge?.closest("[data-r]");
        const rIdx = colIdx !== undefined ? colIdx : (prevSpan ? parseInt(prevSpan.getAttribute("data-r") || "0", 10) : 0);

        const updated = {
          ...targetField,
          paragraphIndex: pIdx,
          runIndex: rIdx,
          tableIndex: tIdx ?? -1,
          tableRowIndex: rowIdx ?? -1,
          startOffset: charOffset,
          endOffset: charOffset,
          tableColumns: targetField.tableColumns,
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
            tableIndex: tIdx ?? -1,
            tableRowIndex: rowIdx ?? -1,
            tableColumns: targetField.tableColumns,
            dataType: targetField.dataType,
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
  }, [templateId, queryClient, updateDraftField, highlightSavedSpan, editorMode]);

  // ── Handle preview mousedown: Resize & Free Drag on IMAGE badges ───────────
  const handlePreviewMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;

    // 1. Wrap text options button: do not drag, let click handler open the layout menu
    if (target.closest(".btn-wrap-options, .btn-adjust-size, .btn-delete-field")) {
      return;
    }

    // 2. Check resize handle on IMAGE badges
    const resizeHandle = target.closest(".badge-resize-handle") as HTMLElement | null;
    if (resizeHandle) {
      if (editorModeRef.current === "WORD") {
        e.stopPropagation();
        e.preventDefault();
        return;
      }
      e.stopPropagation();
      e.preventDefault();
      const badge = resizeHandle.closest(".template-variable-badge") as HTMLElement | null;
      const fieldId =
        resizeHandle.getAttribute("data-resize-for") ||
        resizeHandle.getAttribute("data-field-id") ||
        badge?.getAttribute("data-field-id");
      if (!badge || !fieldId) return;

      const startX = e.clientX;
      const startY = e.clientY;
      const startWidth = badge.offsetWidth;
      const startHeight = badge.offsetHeight;

      let currentW = startWidth;
      let currentH = startHeight;

      const onMouseMove = (moveEvt: MouseEvent) => {
        moveEvt.preventDefault();
        const deltaX = moveEvt.clientX - startX;
        const deltaY = moveEvt.clientY - startY;
        currentW = Math.max(60, Math.min(600, Math.round(startWidth + deltaX)));
        currentH = Math.max(40, Math.min(500, Math.round(startHeight + deltaY)));
        badge.style.width = `${currentW}px`;
        badge.style.height = `${currentH}px`;
        badge.setAttribute("data-img-width", String(currentW));
        badge.setAttribute("data-img-height", String(currentH));
        const dimInd = badge.querySelector(".badge-dimension-indicator");
        if (dimInd) dimInd.textContent = `${currentW}×${currentH}px`;
      };

      const onMouseUp = async () => {
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);

        // Update local and server state
        const currentDrafts = useTemplateEditorStore.getState().draftFields;
        const existing = currentDrafts.find((f) => f.id === fieldId);
        let oldCfg: Record<string, any> = {};
        if (existing?.tableColumns) {
          try { oldCfg = JSON.parse(existing.tableColumns); } catch {}
        }
        const configStr = JSON.stringify({ ...oldCfg, width: currentW, height: currentH });
        setEditImageWidth(currentW);
        setEditImageHeight(currentH);

        if (existing) {
          const updated = { ...existing, tableColumns: configStr };
          updateDraftField(updated);
          try {
            await formTemplateApi.updateRunField(templateId!, fieldId, {
              fieldKey: existing.fieldKey,
              label: existing.label,
              dataType: existing.dataType,
              paragraphIndex: existing.paragraphIndex,
              runIndex: existing.runIndex,
              startOffset: existing.startOffset,
              endOffset: existing.endOffset,
              tableIndex: existing.tableIndex,
              tableRowIndex: existing.tableRowIndex,
              tableColumns: configStr,
            });
            toast.success(`Đã cập nhật kích thước chữ ký: ${currentW} × ${currentH} px`);
            triggerDebouncedAutoSave();
          } catch (err) {
            console.warn("Failed to save image dimensions:", err);
          }
        }
      };

      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
      return;
    }

    // 3. Direct free-dragging on FLOATING IMAGE badge, floating image or standalone text variable (no ✥ button needed!)
    const imageBadge = (target.closest(".template-variable-badge-image, [data-data-type='IMAGE']") ||
      (target.closest(".template-variable-badge")?.getAttribute("data-data-type") === "IMAGE" ? target.closest(".template-variable-badge") : null)) as HTMLElement | null;
    const floatingImg = target.closest("img.wrap-front, img.wrap-behind, img") as HTMLImageElement | null;
    const textBadge = target.closest(".template-variable-badge:not(.template-variable-badge-image)") as HTMLElement | null;
    const standaloneText = textBadge && isStandaloneTextVariable(textBadge) ? textBadge : null;

    const dragTarget = imageBadge || floatingImg || standaloneText;

    if (dragTarget && previewRef.current) {
      if (editorModeRef.current === "WORD") {
        return;
      }
      // If clicked on an interactive button inside badge, let button onClick handle it
      if ((target as HTMLElement).closest("button, .btn-delete-field, .btn-adjust-size, .btn-toggle-wrap, .btn-wrap-options, .badge-resize-handle")) {
        return;
      }
      const badge = dragTarget;
      const originalParent = badge.parentNode;
      const originalNextSibling = badge.nextSibling;
      const originalStyle = badge.getAttribute("style");
      const originalClass = badge.className;
      const originalAttributes = new Map(Array.from(badge.attributes)
        .filter(attr => attr.name.startsWith("data-") || attr.name === "draggable")
        .map(attr => [attr.name, attr.value]));
      const isStandaloneText = !imageBadge && !floatingImg && !!standaloneText;
      let currentWrapMode = (badge.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";

      activeImageDragCleanupRef.current?.();
      badge.setAttribute("draggable", "false");
      e.preventDefault();

      const fieldId = badge.getAttribute("data-field-id");
      const isImg = badge.tagName.toLowerCase() === "img";
      const scale = zoomLevel / 100;
      const pRect = previewRef.current.getBoundingClientRect();
      const bRect = badge.getBoundingClientRect();
      const dragWidth = badge.offsetWidth;
      const dragHeight = badge.offsetHeight;

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const existing = currentDrafts.find((f) => f.id === fieldId);
      let oldCfg: Record<string, any> = {};
      if (existing?.tableColumns) {
        try {
          oldCfg = JSON.parse(existing.tableColumns);
          if (oldCfg.wrapMode) currentWrapMode = oldCfg.wrapMode;
        } catch {}
      }

      const scrollContainer =
        canvasScrollContainerRef.current ||
        (previewRef.current.closest(".overflow-y-auto") as HTMLDivElement | null);
      const startScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;

      let initialLeft = badge.style.left ? parseFloat(badge.style.left) : (bRect.left - pRect.left) / scale;
      let initialTop = badge.style.top ? parseFloat(badge.style.top) : (bRect.top - pRect.top) / scale;
      const startX = e.clientX;
      const startY = e.clientY;

      let latestClientX = e.clientX;
      let latestClientY = e.clientY;

      let newL = Math.round(initialLeft);
      let newT = Math.round(initialTop);
      let isDragging = false;
      let autoScrollRafId: number | null = null;
      let positionRafId: number | null = null;

      const oldCursor = document.body.style.getPropertyValue("cursor");
      const oldCursorPriority = document.body.style.getPropertyPriority("cursor");
      const oldSelection = document.body.style.getPropertyValue("user-select");
      const oldSelectionPriority = document.body.style.getPropertyPriority("user-select");

      const updatePosition = (clientX: number, clientY: number) => {
        if (!previewRef.current) return;
        const currentScrollTop = scrollContainer ? scrollContainer.scrollTop : 0;
        const scrollDeltaY = currentScrollTop - startScrollTop;

        const deltaX = (clientX - startX) / scale;
        const deltaY = (clientY - startY + scrollDeltaY) / scale;

        const maxW = 794 - dragWidth;
        const maxH = Math.max(previewRef.current.scrollHeight, previewRef.current.offsetHeight, 1123);
        newL = Math.max(0, Math.min(maxW, initialLeft + deltaX));
        newT = Math.max(0, Math.min(maxH, initialTop + deltaY));

        badge.style.left = `${newL}px`;
        badge.style.top = `${newT}px`;
        badge.setAttribute("data-left", String(Math.round(newL)));
        badge.setAttribute("data-top", String(Math.round(newT)));

        if (isStandaloneText && previewRef.current) {
          applyFloatingTextPosition(badge, previewRef.current, Math.round(newL), Math.round(newT));
        }

        const pageInfo = getPageForDocTop(previewRef.current, newT);
        const targetPage = pageInfo.pageIndex;
        const finalXPt = Number(pxToPt(newL).toFixed(1));
        const finalYPt = Number(pxToPt(pageInfo.yInPage).toFixed(1));

        const tipEl = document.getElementById("badge-live-drag-coord-portal");
        if (tipEl) {
          tipEl.style.display = "block";
          tipEl.style.left = `${clientX + 16}px`;
          tipEl.style.top = `${clientY + 16}px`;
          tipEl.textContent = `[${existing?.fieldKey || "biến"}] • Trang ${targetPage + 1} • X: ${Math.round(newL)}px • Y: ${Math.round(pageInfo.yInPage)}px (${finalXPt} pt, ${finalYPt} pt)`;
        }
      };

      const startAutoScrollIfNeeded = () => {
        if (autoScrollRafId !== null) return;

        const loop = () => {
          if (!isDragging || !scrollContainer) {
            autoScrollRafId = null;
            return;
          }

          const cRect = scrollContainer.getBoundingClientRect();
          const EDGE_THRESHOLD = 90;
          let scrolled = false;

          if (latestClientY > cRect.bottom - EDGE_THRESHOLD) {
            const dist = latestClientY - (cRect.bottom - EDGE_THRESHOLD);
            const ratio = Math.min(2.0, Math.max(0.1, dist / EDGE_THRESHOLD));
            const speed = Math.round(5 + ratio * 20);
            const maxScroll = scrollContainer.scrollHeight - scrollContainer.clientHeight;
            if (scrollContainer.scrollTop < maxScroll) {
              scrollContainer.scrollTop = Math.min(maxScroll, scrollContainer.scrollTop + speed);
              scrolled = true;
            }
          } else if (latestClientY < cRect.top + EDGE_THRESHOLD) {
            const dist = cRect.top + EDGE_THRESHOLD - latestClientY;
            const ratio = Math.min(2.0, Math.max(0.1, dist / EDGE_THRESHOLD));
            const speed = Math.round(5 + ratio * 20);
            if (scrollContainer.scrollTop > 0) {
              scrollContainer.scrollTop = Math.max(0, scrollContainer.scrollTop - speed);
              scrolled = true;
            }
          }

          if (scrolled) {
            updatePosition(latestClientX, latestClientY);
          }

          autoScrollRafId = requestAnimationFrame(loop);
        };

        autoScrollRafId = requestAnimationFrame(loop);
      };

      const stopAutoScroll = () => {
        if (positionRafId !== null) {
          cancelAnimationFrame(positionRafId);
          positionRafId = null;
        }
        if (autoScrollRafId !== null) {
          cancelAnimationFrame(autoScrollRafId);
          autoScrollRafId = null;
        }
      };

      const cancelDrag = () => {
        stopAutoScroll();
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        window.removeEventListener("blur", cancelDrag);
        window.removeEventListener("keydown", onKeyDown);

        badge.removeAttribute("data-dragging");
        badge.classList.remove("ring-2", "ring-emerald-500", "shadow-xl");
        badge.style.opacity = "";
        badge.style.left = `${initialLeft}px`;
        badge.style.top = `${initialTop}px`;
        badge.setAttribute("data-left", String(initialLeft));
        badge.setAttribute("data-top", String(initialTop));
        if (originalParent) {
          originalParent.insertBefore(badge, originalNextSibling?.parentNode === originalParent ? originalNextSibling : null);
        }
        badge.className = originalClass;
        if (originalStyle === null) badge.removeAttribute("style");
        else badge.setAttribute("style", originalStyle);
        Array.from(badge.attributes).forEach(attr => {
          if (attr.name.startsWith("data-") || attr.name === "draggable") badge.removeAttribute(attr.name);
        });
        originalAttributes.forEach((value, name) => badge.setAttribute(name, value));

        const tipEl = document.getElementById("badge-live-drag-coord-portal");
        if (tipEl) tipEl.style.display = "none";
        if (oldCursor) document.body.style.setProperty("cursor", oldCursor, oldCursorPriority);
        else document.body.style.removeProperty("cursor");
        if (oldSelection) document.body.style.setProperty("user-select", oldSelection, oldSelectionPriority);
        else document.body.style.removeProperty("user-select");
        activeImageDragCleanupRef.current = null;
      };

      const onKeyDown = (keyEvt: KeyboardEvent) => {
        if (keyEvt.key === "Escape") {
          keyEvt.preventDefault();
          cancelDrag();
        }
      };

      const onMouseMove = (moveEvt: MouseEvent) => {
        latestClientX = moveEvt.clientX;
        latestClientY = moveEvt.clientY;

        const dist = Math.hypot(moveEvt.clientX - startX, moveEvt.clientY - startY);
        if (!isDragging && dist < 4) {
          return;
        }

        if (!isDragging) {
          isDragging = true;
          window.getSelection()?.removeAllRanges();

          if (isStandaloneText && previewRef.current) {
            const initL = Math.round((bRect.left - pRect.left) / scale);
            const initT = Math.round((bRect.top - pRect.top) / scale);
            applyFloatingTextPosition(badge, previewRef.current, initL, initT);
            initialLeft = initL;
            initialTop = initT;
          } else if (currentWrapMode !== "front" && currentWrapMode !== "behind") {
            currentWrapMode = "front";
            const initL = Math.round((bRect.left - pRect.left) / scale);
            const initT = Math.round((bRect.top - pRect.top) / scale);
            applyImageWrapStyles(badge, "front", initL, initT, dragWidth, dragHeight);
            badge.setAttribute("data-wrap-mode", "front");
            badge.setAttribute("data-left", String(initL));
            badge.setAttribute("data-top", String(initT));
            initialLeft = initL;
            initialTop = initT;
          }

          badge.setAttribute("data-dragging", "true");
          badge.classList.add("ring-2", "ring-emerald-500", "shadow-xl");
          badge.style.opacity = "0.95";
          document.body.style.setProperty("cursor", "grabbing", "important");
          document.body.style.setProperty("user-select", "none", "important");
        }

        moveEvt.preventDefault();
        if (positionRafId === null) {
          positionRafId = requestAnimationFrame(() => {
            positionRafId = null;
            updatePosition(latestClientX, latestClientY);
          });
        }
        startAutoScrollIfNeeded();
      };

      const onMouseUp = async (upEvt: MouseEvent) => {
        if (isDragging) updatePosition(upEvt.clientX, upEvt.clientY);
        stopAutoScroll();
        document.removeEventListener("mousemove", onMouseMove);
        document.removeEventListener("mouseup", onMouseUp);
        window.removeEventListener("blur", cancelDrag);
        window.removeEventListener("keydown", onKeyDown);

        if (oldCursor) document.body.style.setProperty("cursor", oldCursor, oldCursorPriority);
        else document.body.style.removeProperty("cursor");
        if (oldSelection) document.body.style.setProperty("user-select", oldSelection, oldSelectionPriority);
        else document.body.style.removeProperty("user-select");
        activeImageDragCleanupRef.current = null;

        if (!isDragging) {
          return;
        }

        justFinishedDragRef.current = true;
        setTimeout(() => {
          justFinishedDragRef.current = false;
        }, 150);

        const tipEl = document.getElementById("badge-live-drag-coord-portal");
        if (tipEl) tipEl.style.display = "none";
        badge.removeAttribute("data-dragging");
        badge.classList.remove("ring-2", "ring-emerald-500", "shadow-xl");
        badge.style.opacity = "";

        // Check if floating image was dropped over a table cell: dock into the cell!
        const dropEl = document.elementFromPoint(upEvt.clientX, upEvt.clientY) as HTMLElement | null;
        const targetCell = dropEl?.closest("td, th") as HTMLTableCellElement | null;
        if (targetCell && previewRef.current?.contains(targetCell) && fieldId) {
          const tbl = targetCell.closest("table");
          const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
          const tIdx = tbl ? allDocTables.indexOf(tbl) : 0;
          const row = targetCell.closest("tr");
          const rowIdx = row ? row.rowIndex : 0;
          const colIdx = targetCell.cellIndex ?? 0;

          const { pIdx } = placeSignatureBadgeInCell(targetCell, badge, fieldId);

          applyImageWrapStyles(badge, "inline", null, null, dragWidth, dragHeight, "center");
          badge.setAttribute("data-wrap-mode", "inline");
          badge.removeAttribute("data-left");
          badge.removeAttribute("data-top");
          badge.style.position = "relative";
          badge.style.left = "";
          badge.style.top = "";
          badge.style.margin = "2px auto";
          badge.style.display = "inline-flex";

          const currentDrafts = useTemplateEditorStore.getState().draftFields;
          const targetField = fieldId ? (currentDrafts.find((f) => f.id === fieldId) || existing) : existing;

          const updatedCfg = JSON.stringify({
            ...oldCfg,
            width: dragWidth,
            height: dragHeight,
            wrapMode: "inline",
            left: null,
            top: null,
            cellIndex: colIdx,
            isLayoutTable: true,
            align: "center",
          });

          if (targetField) {
            const updatedField = {
              ...targetField,
              tableIndex: tIdx,
              tableRowIndex: rowIdx,
              runIndex: colIdx,
              paragraphIndex: pIdx,
              startOffset: 0,
              endOffset: 0,
              tableColumns: updatedCfg,
            };
            updateDraftField(updatedField);
            badge.innerHTML = buildBadgeInnerHtml(updatedField);
            if (templateId) {
              queryClient.setQueryData<TemplateFieldResponse[]>(
                ["run-fields", templateId],
                (old) => (old ? old.map((f) => (f.id === fieldId ? updatedField : f)) : [updatedField])
              );
            }
            try {
              await formTemplateApi.updateFieldPosition(templateId!, fieldId, {
                paragraphIndex: pIdx,
                runIndex: colIdx,
                startOffset: 0,
                endOffset: 0,
                tableIndex: tIdx,
                tableRowIndex: rowIdx,
                tableColumns: updatedCfg,
                dataType: targetField.dataType,
              });
              toast.success(`Đã đưa chữ ký [${targetField.fieldKey}] vào ô chữ ký thành công!`);
              triggerDebouncedAutoSave();
            } catch (err) {
              console.warn("Failed to persist dropped image position:", err);
            }
          }
          return;
        }

        if (currentWrapMode !== "behind") {
          currentWrapMode = "front";
        }

        const pageInfo = getPageForDocTop(previewRef.current, newT);
        const targetPage = pageInfo.pageIndex;
        const finalXPt = Number(pxToPt(newL).toFixed(1));
        const finalYPt = Number(pxToPt(pageInfo.yInPage).toFixed(1));

        const currentDrafts = useTemplateEditorStore.getState().draftFields;
        const targetField = fieldId ? (currentDrafts.find((f) => f.id === fieldId) || existing) : existing;

        // Locate closest anchor paragraph so floating image follows document flow when tables expand
        const paras = previewRef.current ? signatureParagraphs(previewRef.current) : [];
        let anchorPara: HTMLElement | null = null;
        let bestDist = Infinity;
        for (const p of paras) {
          const pTop = (p.getBoundingClientRect().top - previewRef.current!.getBoundingClientRect().top) / scale;
          const dist = Math.abs(newT - pTop);
          if (pTop <= newT + 50 && dist < bestDist) {
            bestDist = dist;
            anchorPara = p;
          }
        }
        if (!anchorPara && paras.length > 0) {
          anchorPara = paras[0];
        }

        // Keep a signature near its original cell attached to that cell. The empty
        // body paragraph following a signature table can otherwise win by distance.
        const flowParent = imageFlowAnchorsRef.current.get(badge)?.parent;
        const savedAnchor = previewRef.current && typeof oldCfg.anchorTableIndex === "number"
          ? resolveSignatureAnchor(previewRef.current, oldCfg) : null;
        const sourceCell = (flowParent instanceof HTMLElement ? flowParent.closest("td, th") : null)
          || savedAnchor?.closest("td, th");
        if (sourceCell && previewRef.current) {
          const rootTop = previewRef.current.getBoundingClientRect().top;
          const rect = sourceCell.getBoundingClientRect();
          const cellTop = (rect.top - rootTop) / scale;
          const cellBottom = (rect.bottom - rootTop) / scale;
          if (newT >= cellTop - 120 && newT <= cellBottom + 120) {
            const candidates = signatureParagraphs(sourceCell as HTMLElement);
            anchorPara = candidates.reduce<HTMLElement | null>((nearest, paragraph) => {
              const distance = Math.abs(newT - (paragraph.getBoundingClientRect().top - rootTop) / scale);
              const nearestDistance = nearest ? Math.abs(newT - (nearest.getBoundingClientRect().top - rootTop) / scale) : Infinity;
              return distance < nearestDistance ? paragraph : nearest;
            }, null) || anchorPara;
          }
        }

        const anchorParaIndex = anchorPara
          ? parseInt(anchorPara.getAttribute("data-p") || "0", 10)
          : (targetField?.paragraphIndex ?? 0);
        const anchorCell = anchorPara?.closest("td, th") as HTMLTableCellElement | null;
        const anchorTable = anchorCell?.closest("table");
        const cellAnchor = {
          anchorTableIndex: anchorTable && previewRef.current ? Array.from(previewRef.current.querySelectorAll("table")).indexOf(anchorTable) : undefined,
          anchorRowIndex: anchorCell ? (anchorCell.parentElement as HTMLTableRowElement).rowIndex : undefined,
          anchorCellIndex: anchorCell?.cellIndex,
          anchorCellParagraphIndex: anchorCell && anchorPara ? signatureParagraphs(anchorCell).indexOf(anchorPara) : undefined,
          anchorOffsetXPt: anchorCell && anchorPara && previewRef.current
            ? (newL - (anchorPara.getBoundingClientRect().left - previewRef.current.getBoundingClientRect().left) / scale) * 0.75 : undefined,
        };
        const paraOffsetY = anchorPara && previewRef.current
          ? Math.round(newT - (anchorPara.getBoundingClientRect().top - previewRef.current.getBoundingClientRect().top) / scale) : 0;
        const paraOffsetYPt = Number(pxToPt(paraOffsetY).toFixed(1));

        badge.style.left = `${newL}px`;
        badge.style.top = `${newT}px`;
        badge.setAttribute("data-left", String(newL));
        badge.setAttribute("data-top", String(newT));

        if (isStandaloneText && previewRef.current) {
          applyFloatingTextPosition(badge, previewRef.current, newL, newT);
        }
        badge.setAttribute("data-page-index", String(targetPage));
        badge.setAttribute("data-x-pt", String(finalXPt));
        badge.setAttribute("data-y-pt", String(finalYPt));
        badge.setAttribute("data-wrap-mode", currentWrapMode);
        badge.setAttribute("data-anchor-p", String(anchorParaIndex));
        badge.setAttribute("data-para-offset-y", String(paraOffsetY));
        badge.setAttribute("data-para-offset-y-pt", String(paraOffsetYPt));

        if (fieldId) {
          if (targetField) {
            const alignVal = oldCfg.align || "left";
            const updatedCfg = JSON.stringify({
              ...oldCfg,
              ...(isStandaloneText ? { floating: true } : {}),
              anchorVersion: 2,
              width: dragWidth,
              height: dragHeight,
              wrapMode: currentWrapMode,
              relativeTo: "paragraph",
              anchorParagraphIndex: anchorParaIndex,
              ...cellAnchor,
              paraOffsetY,
              paraOffsetYPt,
              left: newL,
              top: newT,
              pageIndex: targetPage,
              xPt: finalXPt,
              yPt: finalYPt,
              align: alignVal,
              ...(isStandaloneText ? {} : { cellIndex: cellAnchor.anchorCellIndex ?? null, isLayoutTable: !!anchorCell }),
            });

            if (isStandaloneText && previewRef.current) {
              applyFloatingTextPosition(badge, previewRef.current, newL, newT);
            } else {
              applyImageWrapStyles(badge, currentWrapMode, newL, newT, dragWidth, dragHeight);
            }

            const updatedField = {
              ...targetField,
              paragraphIndex: anchorParaIndex,
              tableIndex: cellAnchor.anchorTableIndex ?? -1,
              tableRowIndex: cellAnchor.anchorRowIndex ?? -1,
              tableColumns: updatedCfg,
            };
            updateDraftField(updatedField);
            setEditImageLeft(newL);
            setEditImageTop(newT);
            setEditImageWrapMode(currentWrapMode);
            if (templateId) {
              queryClient.setQueryData<TemplateFieldResponse[]>(
                ["run-fields", templateId],
                (old) => (old ? old.map((f) => (f.id === fieldId ? updatedField : f)) : [updatedField])
              );
            }

            try {
              await formTemplateApi.updateRunField(templateId!, fieldId, {
                fieldKey: targetField.fieldKey,
                label: targetField.label,
                dataType: targetField.dataType,
                paragraphIndex: anchorParaIndex,
                runIndex: targetField.runIndex,
                startOffset: targetField.startOffset,
                endOffset: targetField.endOffset,
                tableIndex: cellAnchor.anchorTableIndex ?? -1,
                tableRowIndex: cellAnchor.anchorRowIndex ?? -1,
                tableColumns: updatedCfg,
              });
              toast.success(`Đã cập nhật vị trí ${isStandaloneText ? "biến" : "chữ ký"}: Trang ${targetPage + 1} (X: ${finalXPt} pt, Y: ${finalYPt} pt)`);
              triggerDebouncedAutoSave();
            } catch (err) {
              console.warn("Failed to persist dragged image position:", err);
              toast.error("Không thể lưu vị trí biến. Vui lòng thử lại.");
            }
          }
        } else if (isImg) {
          applyImageWrapStyles(badge, currentWrapMode, newL, newT, dragWidth, dragHeight);
          badge.setAttribute("data-left", String(newL));
          badge.setAttribute("data-top", String(newT));
          badge.setAttribute("data-page-index", String(targetPage));
          badge.setAttribute("data-x-pt", String(finalXPt));
          badge.setAttribute("data-y-pt", String(finalYPt));
          badge.setAttribute("data-wrap-mode", currentWrapMode);
          updateDocStats();
          triggerDebouncedAutoSave();
        }
      };

      activeImageDragCleanupRef.current = cancelDrag;
      document.addEventListener("mousemove", onMouseMove);
      document.addEventListener("mouseup", onMouseUp);
      window.addEventListener("blur", cancelDrag);
      window.addEventListener("keydown", onKeyDown);
      return;
    }
  };

  const uploadAndInsertSignatureImage = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      toast.error("Vui lòng chọn file hình ảnh hợp lệ (PNG, JPG, ...)");
      return;
    }
    const toastId = toast.loading("Đang tải ảnh lên Object Storage (MinIO)...");
    try {
      const res = await formTemplateApi.uploadImage(file);
      const url = res.data?.result?.url;
      const fileKey = res.data?.result?.fileKey;
      if (!url || !fileKey) {
        toast.error("Không nhận được đường dẫn ảnh từ máy chủ", { id: toastId });
        return;
      }

      // Measure dimensions of uploaded image
      const imgObj = new Image();
      imgObj.src = url;
      await new Promise((resolve) => {
        imgObj.onload = resolve;
        imgObj.onerror = resolve;
      });
      let finalW = 194;
      let finalH = 124;
      if (imgObj.naturalWidth && imgObj.naturalHeight) {
        const ratio = imgObj.naturalWidth / imgObj.naturalHeight;
        if (ratio >= 1) {
          finalW = Math.min(240, Math.max(120, imgObj.naturalWidth));
          finalH = Math.round(finalW / ratio);
        } else {
          finalH = Math.min(160, Math.max(80, imgObj.naturalHeight));
          finalW = Math.round(finalH * ratio);
        }
      }

      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const baseKey = "chu_ky";
      let uniqueKey = baseKey;
      let count = 2;
      while (currentDrafts.some((f) => f.fieldKey === uniqueKey)) {
        uniqueKey = `${baseKey}_${count++}`;
      }

      let pIdx = activeCaretPos?.pIdx ?? -1;
      let rIdx = activeCaretPos?.rIdx ?? 0;
      let tIdx = activeCaretPos?.tIdx;
      let rowIdx = activeCaretPos?.rowIdx;
      let charOffset = activeCaretPos?.charOffset ?? 0;

      const sel = window.getSelection();
      if (sel && sel.rangeCount > 0 && previewRef.current?.contains(sel.anchorNode)) {
        const parentEl = sel.anchorNode instanceof Element ? sel.anchorNode : sel.anchorNode?.parentElement;
        const cell = parentEl?.closest("[data-cell], td, th");
        const p = parentEl?.closest("p, .docx-para");
        if (cell) {
          const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
          const tbl = cell.closest("table");
          if (tbl) tIdx = allDocTables.indexOf(tbl as HTMLTableElement);
          const row = cell.closest("tr");
          if (row) rowIdx = row.rowIndex;
          const td = cell.closest("td, th");
          if (td && "cellIndex" in td) rIdx = (td as HTMLTableCellElement).cellIndex;
        } else if (p) {
          const allPs = getTopLevelParagraphs(previewRef.current);
          const found = allPs.indexOf(p as HTMLElement);
          if (found >= 0) pIdx = found;
        }
      }
      if (tIdx === undefined && pIdx < 0) {
        const allPs = previewRef.current ? getTopLevelParagraphs(previewRef.current) : [];
        pIdx = allPs.length > 0 ? allPs.length - 1 : 0;
      }

      const configStr = JSON.stringify({
        width: finalW,
        height: finalH,
        wrapMode: "inline",
        imageUrl: url,
        imageKey: fileKey,
      });

      if (!isSidebarLocked) {
        setIsSidebarCollapsed(false);
      }

      saveMutation.mutate({
        fieldKey: uniqueKey,
        label: "Chữ ký số / Ảnh",
        dataType: "IMAGE",
        paragraphIndex: pIdx >= 0 ? pIdx : 0,
        runIndex: rIdx,
        tableIndex: tIdx,
        tableRowIndex: rowIdx,
        startOffset: charOffset,
        endOffset: charOffset,
        tableColumns: configStr,
      });

      toast.success(`Đã lưu ảnh và chèn biến Chữ ký [${uniqueKey}] thành công!`, { id: toastId });
    } catch (err: any) {
      toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message), { id: toastId });
    }
  };

  const handleInsertImageFileAtCaret = () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";
    input.onchange = async (e: any) => {
      const file = e.target.files?.[0];
      if (file) {
        await uploadAndInsertSignatureImage(file);
      }
    };
    input.click();
  };

  const handleDocumentPaste = async (e: React.ClipboardEvent) => {
    const items = e.clipboardData?.items;
    if (items) {
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            e.preventDefault();
            await uploadAndInsertSignatureImage(file);
            triggerDebouncedAutoPaginate();
            return;
          }
        }
      }
    }
    triggerDebouncedAutoPaginate();
  };

  const handleDocumentDrop = async (e: React.DragEvent) => {
    const files = e.dataTransfer?.files;
    if (files && files.length > 0) {
      const file = files[0];
      if (file.type.startsWith("image/")) {
        e.preventDefault();
        await uploadAndInsertSignatureImage(file);
      }
    }
  };

  // ── Handle preview click: Select badge in document editor ───────────────────
  const handlePreviewClick = (e: React.MouseEvent) => {
    if (justFinishedDragRef.current) {
      justFinishedDragRef.current = false;
      return;
    }
    const target = e.target as HTMLElement;

    // Check page break action buttons: delete page or merge page
    const deletePageBtn = target.closest(".btn-delete-page");
    if (deletePageBtn) {
      e.stopPropagation();
      e.preventDefault();
      const pb = deletePageBtn.closest(".docx-page-break") as HTMLElement | null;
      if (pb) {
        handleDeletePageBreak(pb, true);
      }
      return;
    }

    const mergePageBtn = target.closest(".btn-merge-page");
    if (mergePageBtn) {
      e.stopPropagation();
      e.preventDefault();
      const pb = mergePageBtn.closest(".docx-page-break") as HTMLElement | null;
      if (pb) {
        handleDeletePageBreak(pb, false);
      }
      return;
    }

    // Check quick wrap mode toggle button on signature badge
    const wrapToggleBtn = target.closest(".btn-toggle-wrap");
    if (wrapToggleBtn) {
      e.stopPropagation();
      e.preventDefault();
      const badge = wrapToggleBtn.closest(".template-variable-badge") as HTMLElement | null;
      const fid = badge?.getAttribute("data-field-id") || "";
      const currentMode = (badge?.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
      const nextMode: WordWrapMode = currentMode === "inline" ? "front" : "inline";
      handleSelectWrapMode(nextMode, "IMAGE_BADGE", fid);
      return;
    }

    // Check adjust size button on signature badge
    const sizeBtn = target.closest(".btn-adjust-size");
    if (sizeBtn) {
      e.stopPropagation();
      e.preventDefault();
      const badge = sizeBtn.closest(".template-variable-badge") as HTMLElement | null;
      const fid = badge?.getAttribute("data-field-id") || "";
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      const field = currentDrafts.find((f) => f.id === fid);
      let w = badge ? badge.offsetWidth : 194;
      let h = badge ? badge.offsetHeight : 124;
      let wrapMode: WordWrapMode = (badge?.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
      if (field?.tableColumns) {
        try {
          const cfg = JSON.parse(field.tableColumns);
          if (cfg.width) w = parseInt(cfg.width, 10);
          if (cfg.height) h = parseInt(cfg.height, 10);
          if (cfg.wrapMode) wrapMode = cfg.wrapMode;
        } catch {}
      }
      const rect = sizeBtn.getBoundingClientRect();
      setSignatureSizeState({
        isOpen: true,
        fieldId: fid,
        fieldKey: field?.fieldKey || badge?.getAttribute("data-field-key") || "",
        label: field?.label || "Chữ ký",
        width: w,
        height: h,
        wrapMode,
        x: rect.left,
        y: rect.bottom + 6,
      });
      return;
    }

    const wrapBtn = target.closest(".btn-wrap-options");
    if (wrapBtn) {
      e.stopPropagation();
      e.preventDefault();
      const badge = wrapBtn.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      const currentMode = (badge?.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
      const rect = wrapBtn.getBoundingClientRect();
      setWrapOptionsMenuState({
        isOpen: true,
        x: rect.right + 4,
        y: rect.top,
        targetType: "IMAGE_BADGE",
        fieldId: fid || undefined,
        currentMode,
      });
      return;
    }

    // Check 4-way nudge buttons (Left, Up, Down, Right)
    const nudgeLeft = target.closest(".btn-nudge-left");
    if (nudgeLeft) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeLeft.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveField(fid, "LEFT");
      return;
    }

    const nudgeUp = target.closest(".btn-nudge-up");
    if (nudgeUp) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeUp.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveField(fid, "UP");
      return;
    }

    const nudgeDown = target.closest(".btn-nudge-down");
    if (nudgeDown) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeDown.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveField(fid, "DOWN");
      return;
    }

    const nudgeRight = target.closest(".btn-nudge-right");
    if (nudgeRight) {
      e.stopPropagation();
      e.preventDefault();
      const badge = nudgeRight.closest(".template-variable-badge");
      const fid = badge?.getAttribute("data-field-id");
      if (fid) handleMoveField(fid, "RIGHT");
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
      if (!target.closest("button, input, select, textarea, #active-field-config-panel, .btn-nudge-left, .btn-nudge-up, .btn-nudge-down, .btn-nudge-right, .btn-delete-field")) {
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
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      let finalKey = preset.key;
      let suffix = 2;
      while (currentDrafts.some((f) => f.id !== activeFieldId && f.fieldKey === finalKey)) {
        finalKey = `${preset.key}_${suffix++}`;
      }
      newKey = finalKey;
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

        if (templateId) {
          queryClient.setQueryData<TemplateFieldResponse[]>(
            ["run-fields", templateId],
            (old) => (old ? old.map((f) => (f.id === activeFieldId ? updated : f)) : [updated])
          );
          formTemplateApi.updateFieldPosition(templateId, activeFieldId, {
            paragraphIndex: target.paragraphIndex,
            runIndex: target.runIndex,
            startOffset: target.startOffset,
            endOffset: target.endOffset,
            tableIndex: target.tableIndex,
            tableRowIndex: target.tableRowIndex,
            tableColumns: target.tableColumns,
            dataType: newDataType,
          }).catch((err) => console.warn("Failed syncing category change:", err));
        }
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
        const updated = {
          ...target,
          dataType: newType,
        };
        updateDraftField(updated);
        highlightSavedSpan(updated);

        if (templateId) {
          queryClient.setQueryData<TemplateFieldResponse[]>(
            ["run-fields", templateId],
            (old) => (old ? old.map((f) => (f.id === activeFieldId ? updated : f)) : [updated])
          );
          formTemplateApi.updateFieldPosition(templateId, activeFieldId, {
            paragraphIndex: target.paragraphIndex,
            runIndex: target.runIndex,
            startOffset: target.startOffset,
            endOffset: target.endOffset,
            tableIndex: target.tableIndex,
            tableRowIndex: target.tableRowIndex,
            tableColumns: target.tableColumns,
            dataType: newType,
          }).catch((err) => console.warn("Failed auto-syncing field dataType:", err));
        }
      }
    }
  };

  // ── Active field smart preset change ────────────────────────────────────────
  const handleSmartPresetChange = (presetKey: string) => {
    setEditSmartPreset(presetKey);
    const preset = SMART_PRESETS.find((p) => p.key === presetKey);
    if (preset) {
      const currentDrafts = useTemplateEditorStore.getState().draftFields;
      let finalKey = preset.key;
      let suffix = 2;
      while (currentDrafts.some((f) => f.id !== activeFieldId && f.fieldKey === finalKey)) {
        finalKey = `${preset.key}_${suffix++}`;
      }

      setEditFieldKey(finalKey);
      setEditLabel(preset.label);
      setEditDataType(preset.dataType);

      if (activeFieldId) {
        const target = currentDrafts.find((f) => f.id === activeFieldId);
        if (target) {
          const updated = {
            ...target,
            dataType: preset.dataType,
            fieldKey: finalKey,
            label: preset.label,
          };
          updateDraftField(updated);
          highlightSavedSpan(updated);

          if (templateId) {
            queryClient.setQueryData<TemplateFieldResponse[]>(
              ["run-fields", templateId],
              (old) => (old ? old.map((f) => (f.id === activeFieldId ? updated : f)) : [updated])
            );
            formTemplateApi.updateFieldPosition(templateId, activeFieldId, {
              paragraphIndex: target.paragraphIndex,
              runIndex: target.runIndex,
              startOffset: target.startOffset,
              endOffset: target.endOffset,
              tableIndex: target.tableIndex,
              tableRowIndex: target.tableRowIndex,
              tableColumns: target.tableColumns,
              dataType: preset.dataType,
            }).catch((err) => console.warn("Failed auto-syncing field preset:", err));
          }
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
      const cleanHtml = getCleanWordHtml();
      try {
        await formTemplateApi.saveWordContent(templateId, cleanHtml);
      } catch (err) {
        console.warn("Failed to auto-save Word content during variable config:", err);
      }
    }

    const activeField = useTemplateEditorStore.getState().draftFields.find((f) => f.id === activeFieldId);
    const effectiveDataType = (activeField?.dataType === "IMAGE" && editDataType === "TEXT") ? "IMAGE" : editDataType;
    const isImage = effectiveDataType === "IMAGE";

    let existingCfg: any = {};
    if (activeField?.tableColumns) {
      try { existingCfg = JSON.parse(activeField.tableColumns); } catch {}
    }

    const activeBadge = (previewRef.current?.querySelector(`[data-field-id="${activeFieldId}"]`) ||
      previewRef.current?.querySelector(`[data-field-key="${cleanKey}"]`)) as HTMLElement | null;
    const badgeLeft = activeBadge?.getAttribute("data-left") ? parseFloat(activeBadge.getAttribute("data-left")!) : (activeBadge?.style.left ? parseFloat(activeBadge.style.left) : null);
    const badgeTop = activeBadge?.getAttribute("data-top") ? parseFloat(activeBadge.getAttribute("data-top")!) : (activeBadge?.style.top ? parseFloat(activeBadge.style.top) : null);
    const resolvedLeft = editImageLeft !== null && editImageLeft !== undefined ? editImageLeft : (existingCfg.left !== undefined ? existingCfg.left : badgeLeft);
    const resolvedTop = editImageTop !== null && editImageTop !== undefined ? editImageTop : (existingCfg.top !== undefined ? existingCfg.top : badgeTop);

    let resolvedCellIndex: number | undefined = undefined;
    if (typeof existingCfg.anchorCellIndex === "number" && existingCfg.anchorCellIndex >= 0) {
      resolvedCellIndex = existingCfg.anchorCellIndex;
    } else if (typeof existingCfg.cellIndex === "number" && existingCfg.cellIndex >= 0) {
      resolvedCellIndex = existingCfg.cellIndex;
    } else {
      const cellEl = activeBadge?.closest("td, th") as HTMLTableCellElement | null;
      if (cellEl && typeof cellEl.cellIndex === "number") {
        resolvedCellIndex = cellEl.cellIndex;
      }
    }

    const payload: Parameters<typeof formTemplateApi.updateRunField>[2] = {
      fieldKey: cleanKey,
      label: cleanLabel,
      dataType: effectiveDataType,
      tableColumns:
        editCategory === "TABLE" || effectiveDataType === "TABLE"
          ? JSON.stringify(editTableColumns)
          : isImage
          ? JSON.stringify({
              ...existingCfg,
              width: editImageWidth,
              height: editImageHeight,
              wrapMode: editImageWrapMode,
              left: resolvedLeft,
              top: resolvedTop,
              align: editImageAlign,
              imageUrl: editImageUrl || existingCfg.imageUrl || undefined,
              imageKey: editImageKey || existingCfg.imageKey || undefined,
              isLayoutTable: typeof activeField?.tableIndex === "number" && activeField.tableIndex >= 0,
              cellIndex: resolvedCellIndex,
              anchorCellIndex: resolvedCellIndex,
            })
          : activeField?.tableColumns || undefined,
      paragraphIndex: activeField?.paragraphIndex,
      runIndex: activeField?.runIndex,
      startOffset: activeField?.startOffset,
      endOffset: activeField?.endOffset,
      tableIndex: activeField?.tableIndex,
      tableRowIndex: activeField?.tableRowIndex,
    };

    updateMutation.mutate(payload, {
      onSuccess: () => {
        if (previewRef.current) {
          if (effectiveDataType === "IMAGE" || editDataType === "IMAGE") {
            const badge = (previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) ||
              previewRef.current.querySelector(`[data-field-key="${cleanKey}"]`)) as HTMLElement | null;
            if (badge) {
              const inTable = Boolean(badge.closest("td, th, table"));
              badge.setAttribute("data-field-key", cleanKey);
              badge.setAttribute("data-data-type", "IMAGE");
              badge.setAttribute("draggable", inTable || editImageWrapMode === "inline" ? "true" : "false");
              badge.classList.add("template-variable-badge-image");
              badge.classList.remove("template-variable-badge-text", "template-variable-badge-number", "template-variable-badge-date", "template-variable-badge-file");
              applyImageWrapStyles(badge, editImageWrapMode, resolvedLeft, resolvedTop, editImageWidth, editImageHeight, editImageAlign);
              badge.setAttribute("data-img-width", String(editImageWidth));
              badge.setAttribute("data-img-height", String(editImageHeight));
              badge.setAttribute("data-align", editImageAlign);
              badge.innerHTML = buildBadgeInnerHtml({
                id: activeFieldId,
                fieldKey: cleanKey,
                label: cleanLabel,
                dataType: "IMAGE",
                paragraphIndex: 0,
                runIndex: 0,
                startOffset: 0,
                endOffset: 0,
                tableColumns: payload.tableColumns,
              });
            }
          } else {
            const badge = (previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) ||
              previewRef.current.querySelector(`[data-field-key="${cleanKey}"]`)) as HTMLElement | null;
            if (badge) {
              badge.setAttribute("data-field-key", cleanKey);
              badge.setAttribute("data-data-type", effectiveDataType);
              badge.classList.remove("template-variable-badge-image");
              badge.removeAttribute("data-line-break");
              badge.classList.remove("badge-multiline");
              badge.setAttribute("title", `[${cleanKey}] (${cleanLabel}) - Nhấp để cấu hình`);
              badge.innerHTML = buildBadgeInnerHtml({
                ...(activeField || {}),
                id: activeFieldId,
                fieldKey: cleanKey,
                label: cleanLabel,
                dataType: effectiveDataType,
                tableColumns: payload.tableColumns,
              } as TemplateFieldResponse);
            }
          }
        }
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
      const isBorderless = !isDataTable(tbl);

      if (!isBorderless) {
        const userNum = userSeq++;
        const fieldsForThisTable = draftFields.filter((f) => f.dataType !== "IMAGE" && f.tableIndex === physIdx);
        dataTableEntries.push({
          userNumber: userNum,
          tableIndex: physIdx,
          fields: fieldsForThisTable,
        });
      }
    });

    // Also include any table that has fields with tableIndex >= 0 (unless explicitly borderless or signature layout)
    draftFields.forEach((f) => {
      if (f.dataType === "IMAGE") return;
      if (typeof f.tableIndex === "number" && f.tableIndex >= 0) {
        const already = dataTableEntries.some((ut) => ut.tableIndex === f.tableIndex);
        if (!already && f.tableIndex < allDocTables.length) {
          const tbl = allDocTables[f.tableIndex];
          if (isDataTable(tbl)) {
            dataTableEntries.push({
              userNumber: userSeq++,
              tableIndex: f.tableIndex,
              fields: draftFields.filter((df) => df.dataType !== "IMAGE" && df.tableIndex === f.tableIndex),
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
    if (field.dataType === "IMAGE") return null;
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
    <div className="h-full w-full flex-1 min-h-0 bg-slate-100 flex flex-col overflow-hidden">
      {/* Top Header: Single unified clean row */}
      <header className="bg-white border-b border-gray-200 shadow-2xs shrink-0 z-20">
        <div className="max-w-[1920px] mx-auto px-3 sm:px-5 py-2 flex items-center justify-between gap-3">
          {/* Left: Back button & Template info */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={() => navigate("/innovation-rounds?tab=templates")}
              className="flex items-center gap-1.5 text-gray-600 hover:text-gray-900 transition-colors py-1 px-2.5 rounded-lg hover:bg-gray-100 font-medium text-xs sm:text-sm shrink-0 cursor-pointer"
              title="Quay lại danh sách biểu mẫu"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">Quay lại</span>
            </button>

            <div className="h-4 w-px bg-gray-200 shrink-0" />

            {/* Template Name & Status */}
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="h-4 w-4 text-[#21409A] shrink-0" />
              <h1 className="font-bold text-gray-900 text-xs sm:text-sm truncate max-w-[200px] sm:max-w-xs md:max-w-md lg:max-w-lg" title={templateData?.name}>
                {templateData?.name || "Đang tải biểu mẫu..."}
              </h1>
              {isActive && (
                <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 shrink-0">
                  <CheckCircle className="h-3 w-3" /> Đã kích hoạt
                </span>
              )}
              {isRoundTemplate && templateData?.innovationRoundName && (
                <span className="hidden xl:inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 bg-blue-50 border border-blue-200 rounded-full px-2 py-0.5 shrink-0 truncate max-w-[180px]">
                  Đợt: {templateData.innovationRoundName}
                </span>
              )}
            </div>
          </div>

          {/* Right: Symmetrical Mode Switcher & Template Actions */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Segmented Mode Switcher with Distinct Colors & Balanced Symmetry */}
            <div className="flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200 shadow-2xs gap-0.5">
              {/* Variable Configuration Mode Button */}
              <button
                type="button"
                onClick={() => handleSwitchMode("VARIABLE")}
                className={cn(
                  "flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  editorMode === "VARIABLE"
                    ? "bg-indigo-600 text-white shadow-xs font-bold"
                    : "text-slate-600 hover:text-indigo-700 hover:bg-white/70"
                )}
                title="Chế độ Gán & Cấu hình biến"
              >
                <Tag className={cn("h-3.5 w-3.5 shrink-0", editorMode === "VARIABLE" ? "text-white" : "text-indigo-600")} />
                <span>Gán & Cấu hình biến</span>
                <span className={cn(
                  "font-mono text-[10px] px-1.5 py-0.2 rounded-full font-bold shrink-0",
                  editorMode === "VARIABLE" ? "bg-white/20 text-white" : "bg-slate-200 text-slate-700"
                )}>
                  {draftFields.length}
                </span>
              </button>

              {/* Word Drafting Mode Button */}
              <button
                type="button"
                onClick={() => handleSwitchMode("WORD")}
                className={cn(
                  "flex items-center justify-center gap-1.5 h-8 px-3 rounded-md text-xs font-semibold transition-all cursor-pointer whitespace-nowrap",
                  editorMode === "WORD"
                    ? "bg-[#21409A] text-white shadow-xs font-bold"
                    : "text-slate-600 hover:text-[#21409A] hover:bg-white/70"
                )}
                title="Chế độ Soạn thảo nội dung Word (Biến được khóa bảo vệ)"
              >
                <PenTool className={cn("h-3.5 w-3.5 shrink-0", editorMode === "WORD" ? "text-white" : "text-[#21409A]")} />
                <span>Soạn thảo Word</span>
              </button>
            </div>

            <div className="h-5 w-px bg-gray-200 shrink-0" />

            {/* Save to Library Button / Status */}
            {templateData?.isLibraryTemplate ? (
              <span className="hidden md:inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md px-2 py-1 shrink-0">
                <Check className="h-3 w-3" /> Trong Thư viện
              </span>
            ) : (
              <Button
                size="sm"
                variant="outline"
                disabled={isTogglingLibrary}
                onClick={handleSaveToLibrary}
                className="h-8 px-2.5 text-xs text-[#21409A] border-blue-200 bg-blue-50/50 hover:bg-blue-100 font-semibold gap-1.5 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                title="Lưu biểu mẫu này vào Thư viện mẫu dùng chung của toàn hệ thống"
              >
                {isTogglingLibrary ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <BookmarkPlus className="h-3.5 w-3.5 text-[#21409A] shrink-0" />
                )}
                <span>Lưu vào Thư viện</span>
              </Button>
            )}

            {/* Delete Template Button */}
            <Button
              size="sm"
              variant="outline"
              onClick={() => setShowDeleteTemplateModal(true)}
              className="h-8 px-2.5 text-xs text-rose-700 border-rose-200 bg-white hover:bg-rose-50 hover:border-rose-300 font-semibold gap-1 whitespace-nowrap shrink-0 cursor-pointer shadow-2xs"
              title="Xóa cấu hình và file của biểu mẫu này"
            >
              <Trash2 className="h-3.5 w-3.5 text-rose-600 shrink-0" />
            </Button>

            {/* Single Blue Save Button: "Lưu mẫu" */}
            <Button
              size="sm"
              disabled={isSavingAll || isSaveCompleted}
              onClick={handleSaveTemplate}
              className="bg-[#21409A] hover:bg-[#1a337a] text-white gap-1.5 text-xs font-semibold whitespace-nowrap shrink-0 shadow-sm transition-all cursor-pointer h-8 px-3.5"
              title="Lưu nội dung và toàn bộ cấu hình biểu mẫu (Phím tắt: Ctrl+S)"
            >
              {isSaveCompleted ? (
                <CheckCircle className="h-3.5 w-3.5 text-emerald-300 shrink-0" />
              ) : isSavingAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
              ) : (
                <Save className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>{isSaveCompleted ? "Đã lưu!" : isSavingAll ? "Đang lưu..." : "Lưu mẫu"}</span>
            </Button>
          </div>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <div className={cn(
        "flex-1 min-h-0 w-full max-w-[1920px] mx-auto px-3 sm:px-5 py-2 flex gap-4 overflow-hidden transition-all duration-300",
        isFullscreen ? "p-0 max-w-none" : ""
      )}>
        {/* Document Editor Preview with Streamlined 2-Row Ribbon */}
        <div className="flex-1 min-w-0 h-full flex flex-col bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          {/* Streamlined Word Ribbon */}
          <div
            className="bg-gray-50 border-b border-gray-200 shrink-0"
            onMouseDown={(e) => {
              const tag = (e.target as HTMLElement).tagName;
              if (tag !== "SELECT" && tag !== "INPUT") {
                e.preventDefault();
              }
            }}
          >
            {/* Ribbon Row 1: Typography & Text Formatting */}
            <div className="px-3 py-1.5 flex flex-wrap items-center gap-1 border-b border-gray-200/70 bg-white text-xs">
              {/* Undo / Redo */}
              <button
                type="button"
                onClick={() => execCommand("undo")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Hoàn tác (Ctrl+Z)"
              >
                <Undo2 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("redo")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Làm lại (Ctrl+Y)"
              >
                <Redo2 className="h-3.5 w-3.5" />
              </button>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Font Family selector */}
              <select
                onChange={(e) => handleSetFontFamily(e.target.value)}
                className="h-7 text-xs rounded border border-gray-300 bg-white px-2 text-gray-700 font-medium shrink-0 max-w-[140px]"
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
                className="h-7 text-xs rounded border border-gray-300 bg-white px-2 text-gray-700 font-medium shrink-0 max-w-[140px]"
                defaultValue="<p>"
                title="Kiểu đoạn văn / Tiêu đề"
              >
                <option value="<p>">Thường (Normal)</option>
                <option value="<h1>">Tiêu đề 1 (H1)</option>
                <option value="<h2>">Tiêu đề 2 (H2)</option>
                <option value="<h3>">Tiêu đề 3 (H3)</option>
              </select>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Bold, Italic, Underline, Strike, Sub, Super */}
              <button
                type="button"
                onClick={() => execCommand("bold")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 font-bold shrink-0 transition-colors cursor-pointer"
                title="In đậm (Ctrl+B)"
              >
                <Bold className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("italic")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 italic shrink-0 transition-colors cursor-pointer"
                title="In nghiêng (Ctrl+I)"
              >
                <Italic className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("underline")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 underline shrink-0 transition-colors cursor-pointer"
                title="Gạch chân (Ctrl+U)"
              >
                <Underline className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("strikeThrough")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 line-through shrink-0 transition-colors cursor-pointer"
                title="Gạch ngang chữ"
              >
                <Strikethrough className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("subscript")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Chỉ số dưới (X₂)"
              >
                <Subscript className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => execCommand("superscript")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Chỉ số trên (X²)"
              >
                <Superscript className="h-3.5 w-3.5" />
              </button>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Text Color Picker Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowTextColorPopover(!showTextColorPopover);
                    setShowHighlightPopover(false);
                  }}
                  className={cn(
                    "h-7 px-2 flex items-center gap-1 rounded hover:bg-gray-100 transition-colors border cursor-pointer",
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

              {/* Highlight Marker Color Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowHighlightPopover(!showHighlightPopover);
                    setShowTextColorPopover(false);
                  }}
                  className={cn(
                    "h-7 px-2 flex items-center gap-1 rounded hover:bg-gray-100 transition-colors border cursor-pointer",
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

              {/* Clear format */}
              <button
                type="button"
                onClick={() => execCommand("removeFormat")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-600 shrink-0 transition-colors cursor-pointer"
                title="Xóa định dạng"
              >
                <RemoveFormatting className="h-3.5 w-3.5" />
              </button>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Alignments */}
              <button
                type="button"
                onClick={() => handleAlignBlock("left")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Căn trái (Ctrl+L)"
              >
                <AlignLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAlignBlock("center")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Căn giữa (Ctrl+E)"
              >
                <AlignCenter className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAlignBlock("right")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Căn phải (Ctrl+R)"
              >
                <AlignRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleAlignBlock("justify")}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Căn đều hai bên (Ctrl+J)"
              >
                <AlignJustify className="h-3.5 w-3.5" />
              </button>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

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

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Tab & Indentation */}
              <button
                type="button"
                onClick={handleInsertTab}
                className="h-7 px-1.5 flex items-center justify-center gap-0.5 rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer border border-transparent hover:border-gray-200"
                title="Chèn khoảng cách Tab (4 khoảng trắng) [Phím Tab]"
              >
                <span className="text-[11px] font-mono font-bold leading-none">Tab</span>
                <span className="text-[10px] text-gray-400">⇥</span>
              </button>
              <button
                type="button"
                onClick={handleOutdentBlock}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Giảm lề thụt đầu dòng (Outdent) [Shift+Tab]"
              >
                <Outdent className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleIndentBlock}
                className="h-7 w-7 flex items-center justify-center rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer"
                title="Tăng lề thụt đầu dòng (Indent)"
              >
                <Indent className="h-3.5 w-3.5" />
              </button>

              <div className="h-4 w-px bg-gray-200 mx-1 shrink-0" />

              {/* Quick Dash List (-) */}
              <button
                type="button"
                onClick={() => handleApplyBulletStyle("-")}
                className="h-7 px-1.5 flex items-center justify-center gap-1 rounded hover:bg-gray-100 text-gray-700 shrink-0 transition-colors cursor-pointer border border-transparent hover:border-gray-200"
                title="Danh sách gạch đầu dòng (-)"
              >
                <Minus className="h-3.5 w-3.5 text-blue-700" />
                <span className="text-[11px] font-semibold">Gạch</span>
              </button>

              {/* Bullets Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowBulletPopover(!showBulletPopover);
                    setShowNumberingPopover(false);
                    setShowTextColorPopover(false);
                    setShowHighlightPopover(false);
                  }}
                  className={cn(
                    "h-7 px-1.5 flex items-center gap-0.5 rounded hover:bg-gray-100 transition-colors border cursor-pointer",
                    showBulletPopover ? "bg-blue-50 border-blue-300 text-blue-700" : "border-transparent hover:border-gray-200 text-gray-700"
                  )}
                  title="Ký hiệu dấu đầu dòng (Bullets & Gạch đầu dòng)"
                >
                  <List className="h-3.5 w-3.5" />
                  <ChevronDown className="h-2.5 w-2.5 text-gray-400" />
                </button>

                {showBulletPopover && (
                  <div className="absolute left-0 top-full mt-1.5 z-50 w-52 bg-white rounded-lg shadow-xl border border-gray-200 p-2 space-y-1">
                    <div className="text-[11px] font-bold text-gray-700 px-1 pb-1 border-b border-gray-100">
                      Chọn ký hiệu đầu dòng
                    </div>
                    {[
                      { marker: "-", label: "Gạch đầu dòng (-)", icon: "—" },
                      { marker: "•", label: "Dấu chấm tròn (•)", icon: "•" },
                      { marker: "▪", label: "Dấu ô vuông (▪)", icon: "▪" },
                      { marker: "➢", label: "Dấu mũi tên (➢)", icon: "➢" },
                      { marker: "✓", label: "Dấu tích (✓)", icon: "✓" },
                    ].map((b) => (
                      <button
                        key={b.marker}
                        type="button"
                        onClick={() => handleApplyBulletStyle(b.marker)}
                        className="w-full flex items-center gap-2.5 px-2 py-1.5 rounded hover:bg-blue-50 text-left text-xs text-gray-700 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        <span className="w-5 text-center font-bold text-sm text-blue-600 shrink-0">{b.icon}</span>
                        <span>{b.label}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Numbering Popover */}
              <div className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowNumberingPopover(!showNumberingPopover);
                    setShowBulletPopover(false);
                    setShowTextColorPopover(false);
                    setShowHighlightPopover(false);
                  }}
                  className={cn(
                    "h-7 px-1.5 flex items-center gap-0.5 rounded hover:bg-gray-100 transition-colors border cursor-pointer",
                    showNumberingPopover ? "bg-blue-50 border-blue-300 text-blue-700" : "border-transparent hover:border-gray-200 text-gray-700"
                  )}
                  title="Danh sách số thứ tự (1, 2, 3 / a, b, c / I, II, III)"
                >
                  <ListOrdered className="h-3.5 w-3.5" />
                  <ChevronDown className="h-2.5 w-2.5 text-gray-400" />
                </button>

                {showNumberingPopover && (
                  <div className="absolute left-0 top-full mt-1.5 z-50 w-56 bg-white rounded-lg shadow-xl border border-gray-200 p-2 space-y-1">
                    <div className="text-[11px] font-bold text-gray-700 px-1 pb-1 border-b border-gray-100">
                      Chọn kiểu số thứ tự
                    </div>
                    {[
                      { fmt: "decimal", label: "Số Ả Rập", example: "1. 2. 3." },
                      { fmt: "lower-alpha", label: "Chữ cái thường", example: "a. b. c." },
                      { fmt: "upper-roman", label: "Số La Mã hoa", example: "I. II. III." },
                      { fmt: "lower-roman", label: "Số La Mã thường", example: "i. ii. iii." },
                    ].map((n) => (
                      <button
                        key={n.fmt}
                        type="button"
                        onClick={() => handleApplyNumberingStyle(n.fmt)}
                        className="w-full flex items-center justify-between px-2 py-1.5 rounded hover:bg-blue-50 text-left text-xs text-gray-700 hover:text-blue-700 transition-colors cursor-pointer"
                      >
                        <span className="font-medium">{n.label}</span>
                        <span className="font-mono text-[11px] text-gray-400 font-semibold">{n.example}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Ribbon Row 2: Insert Tools, Layout, Page & View Controls */}
            <div className="px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 bg-slate-50 text-xs">
              {/* Left group: Sidebar Toggle, Caret, Insert Variable, Image, Table & Pages */}
              <div className="flex flex-wrap items-center gap-1.5">
                {/* Toggle Variable Sidebar Button (moved to LEFT) */}
                <button
                  type="button"
                  onClick={() => setIsSidebarCollapsed(!isSidebarCollapsed)}
                  className={cn(
                    "h-7 px-2.5 flex items-center gap-1.5 rounded border text-xs font-semibold transition-all cursor-pointer shadow-2xs shrink-0",
                    !isSidebarCollapsed
                      ? "bg-blue-50 text-[#21409A] border-blue-200 hover:bg-blue-100"
                      : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                  )}
                  title={isSidebarCollapsed ? "Mở danh sách biến bên phải" : "Thu gọn danh sách biến"}
                >
                  {isSidebarCollapsed ? (
                    <>
                      <PanelRightOpen className="h-3.5 w-3.5 text-[#21409A]" />
                      <span>Hiện biến ({draftFields.length})</span>
                    </>
                  ) : (
                    <>
                      <PanelRightClose className="h-3.5 w-3.5 text-gray-500" />
                      <span>Thu gọn biến</span>
                    </>
                  )}
                </button>

                <div className="h-4 w-px bg-gray-300 mx-0.5 shrink-0" />

                {/* Active Caret Position Indicator */}
                <div className="inline-flex items-center gap-1 px-2 py-1 bg-white border border-slate-200 rounded text-xs text-slate-700 font-medium shadow-2xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                  <span>Con trỏ: <strong className="text-[#21409A] font-semibold">{activeCaretPos?.lineLabel || "Dòng 1"}</strong></span>
                </div>

                {/* Insert Variable at Caret */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleInsertVariableAtCaret}
                  className="h-7 px-2.5 text-xs text-[#21409A] border-blue-200 bg-blue-50/80 hover:bg-blue-100 font-semibold gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  title="Chèn biến mới tại vị trí con trỏ chuột hoặc từ văn bản đang chọn"
                >
                  <Plus className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                  <span>Chèn biến</span>
                </Button>

                {/* Insert Image */}
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={handleInsertImageFileAtCaret}
                  className="h-7 px-2 text-xs text-teal-800 border-teal-300 bg-teal-50/80 hover:bg-teal-100 font-semibold gap-1 whitespace-nowrap shrink-0 shadow-2xs cursor-pointer"
                  title="Tải ảnh từ máy tính chèn vào tài liệu tại vị trí con trỏ"
                >
                  <Upload className="h-3.5 w-3.5 text-teal-600 shrink-0" />
                  <span>Chèn ảnh</span>
                </Button>

                <div className="h-4 w-px bg-gray-300 mx-0.5 shrink-0" />

                {/* Interactive Word Table Grid Picker */}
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

                <div className="h-4 w-px bg-gray-300 mx-0.5 shrink-0" />

                {/* Page Management */}
                <div className="flex items-center gap-1 shrink-0 bg-white px-2 py-0.5 rounded border border-gray-200 shadow-2xs">
                  <span className="font-semibold text-xs text-[#21409A] pr-1">
                    Trang {currentPage}/{pageCount}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddNewPage(false)}
                    className="p-1 rounded text-slate-600 hover:text-blue-700 hover:bg-blue-50 transition-colors cursor-pointer"
                    title="Thêm trang mới (Phím tắt: Ctrl+Enter)"
                  >
                    <FilePlus className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={handleDeleteCurrentPage}
                    disabled={pageCount <= 1}
                    className="p-1 rounded text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                    title={pageCount > 1 ? `Xóa trang ${currentPage}` : "Tài liệu chỉ có 1 trang"}
                  >
                    <FileMinus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Right group: Zoom & Fullscreen */}
              <div className="flex items-center gap-1.5 shrink-0">
                {/* Zoom controls */}
                <div className="flex items-center bg-white rounded border border-gray-200 p-0.5 shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.max(50, z - 10))}
                    className="h-6 w-6 flex items-center justify-center rounded text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                    title="Thu nhỏ"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span className="text-[11px] font-mono font-medium px-1.5 text-gray-700 min-w-[38px] text-center">
                    {zoomLevel}%
                  </span>
                  <button
                    type="button"
                    onClick={() => setZoomLevel((z) => Math.min(150, z + 10))}
                    className="h-6 w-6 flex items-center justify-center rounded text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                    title="Phóng to"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>

                {/* Fullscreen toggle */}
                <button
                  type="button"
                  onClick={() => setIsFullscreen(!isFullscreen)}
                  className="h-7 px-2 flex items-center gap-1 rounded border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-xs font-medium transition-colors whitespace-nowrap shadow-2xs cursor-pointer"
                  title={isFullscreen ? "Thu nhỏ lại bình thường" : "Mở rộng toàn màn hình"}
                >
                  {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
                  <span className="hidden md:inline">{isFullscreen ? "Thu nhỏ" : "Toàn màn hình"}</span>
                </button>
              </div>
            </div>
          </div>



          {/* Document Sheet Canvas: flex-1 min-h-0 overflow-y-auto */}
          <div
            ref={canvasScrollContainerRef}
            onContextMenu={handleContextMenu}
            onScroll={updatePageInfo}
            className="p-4 sm:p-8 overflow-y-auto flex-1 min-h-0 bg-[#e2e8f0] flex flex-col items-center custom-scrollbar relative select-text scroll-smooth"
          >
            {previewLoading ? (
              <div className="flex flex-col items-center justify-center py-24 text-gray-400">
                <Loader2 className="h-8 w-8 animate-spin text-[#21409A] mb-3 shrink-0" />
                <p className="text-sm font-medium">Đang tải và chuẩn bị nội dung tài liệu Word...</p>
              </div>
            ) : previewHtml ? (
              <div
                className="relative my-6 shrink-0 transition-transform origin-top"
                style={{
                  width: "794px",
                  transform: `scale(${zoomLevel / 100})`,
                  transformOrigin: "top center",
                }}
                onMouseLeave={() => {
                  if (!tableToolbarLeaveTimerRef.current) {
                    tableToolbarLeaveTimerRef.current = setTimeout(() => {
                      setHoveredTableState(null);
                      tableToolbarLeaveTimerRef.current = null;
                    }, 500);
                  }
                }}
              >
                <div
                  ref={previewRef}
                  onContextMenu={handleContextMenu}
                  onPaste={handleDocumentPaste}
                  onDragOver={(e) => {
                    if (e.dataTransfer?.types?.includes("Files")) {
                      e.preventDefault();
                    }
                  }}
                  onDrop={handleDocumentDrop}
                  contentEditable={true}
                  suppressContentEditableWarning={true}
                  className={cn(
                    "docx-preview relative h-auto w-[794px] max-w-[794px] bg-white text-gray-900 leading-normal select-text shrink-0 cursor-text outline-none focus:ring-2 focus:ring-blue-400",
                    editorMode === "WORD" ? "docx-editor-word-mode" : "docx-editor-variable-mode"
                  )}
                  style={{
                    width: "794px",
                    minHeight: `${Math.max(1, pageCount) * 1123 + Math.max(0, pageCount - 1) * 32}px`,
                    height: "auto",
                    padding: "75px 57px 75px 95px",
                    boxSizing: "border-box",
                    fontFamily: "'Times New Roman', Times, serif",
                    fontSize: "13pt",
                    lineHeight: "1.25",
                    backgroundColor: "#ffffff",
                    boxShadow: "0 4px 20px -2px rgba(0, 0, 0, 0.15), 0 2px 6px -1px rgba(0, 0, 0, 0.1)",
                    border: "1px solid #cbd5e1",
                    ["--docx-doc-min-height" as any]: `${Math.max(1, pageCount) * 1123 + Math.max(0, pageCount - 1) * 32}px`,
                  }}
                  onMouseDown={(e) => {
                    handlePreviewMouseDown(e);
                  }}
                  onMouseMove={(e) => {
                    const target = e.target as HTMLElement;
                    const table = target.closest("table") as HTMLTableElement | null;
                    if (table && previewRef.current && isDataTable(table)) {
                      if (tableToolbarLeaveTimerRef.current) {
                        clearTimeout(tableToolbarLeaveTimerRef.current);
                        tableToolbarLeaveTimerRef.current = null;
                      }
                      const scale = zoomLevel / 100;
                      const tableRect = table.getBoundingClientRect();
                      const previewRect = previewRef.current.getBoundingClientRect();
                      const top = (tableRect.top - previewRect.top) / scale;
                      const left = (tableRect.left - previewRect.left) / scale;
                      const userTableNum = parseInt(table.getAttribute("data-user-table") || "1", 10);
                      if (hoveredTableState?.tableEl !== table || Math.abs(hoveredTableState.top - top) > 10) {
                        setHoveredTableState({
                          tableEl: table,
                          userTableNum,
                          top,
                          left,
                          width: tableRect.width / scale,
                        });
                      }
                    } else {
                      // Chuột ra khỏi bảng: giữ toolbar 500ms để người dùng di chuyển chuột lên bấm nút thoải mái
                      if (!tableToolbarLeaveTimerRef.current && hoveredTableState) {
                        tableToolbarLeaveTimerRef.current = setTimeout(() => {
                          setHoveredTableState(null);
                          tableToolbarLeaveTimerRef.current = null;
                        }, 500);
                      }
                    }
                  }}
                  onMouseUp={(e) => {
                    if (activeImageDragCleanupRef.current || justFinishedDragRef.current) return;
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
                      triggerDebouncedAutoPaginate();
                    }
                  }}
                  onKeyDown={handleKeyDown}
                  onBlur={(e) => {
                    const target = e.target as HTMLElement;
                    const cell = target.closest("th, td") as HTMLTableCellElement | null;
                    const table = cell?.closest("table");
                    const row = cell?.closest("tr");
                    if (table && row && row.rowIndex === 0) {
                      // User edited a header row cell! Automatically sync/re-index column keys and labels
                      syncAndReindexAllTablesAndColumns(true);
                    }
                  }}
                  onInput={() => {
                    updateDocStats();
                    triggerDebouncedAutoPaginate();
                    syncDomParagraphsAndFieldPositions(false);
                    triggerDebouncedAutoSave();
                  }}
                />

                {/* Word-style Floating 4-way Table Move Handle */}
                {hoveredTableState && (
                  <div
                    className="table-move-handle-ui absolute z-30 flex items-center transition-opacity duration-150 select-none print:hidden shadow-md rounded-md bg-white border border-blue-400/80 p-0.5 gap-1"
                    style={{
                      top: `${Math.max(4, hoveredTableState.top - 28)}px`,
                      left: `${Math.max(4, hoveredTableState.left - 4)}px`,
                    }}
                    onMouseEnter={() => {
                      if (tableToolbarLeaveTimerRef.current) {
                        clearTimeout(tableToolbarLeaveTimerRef.current);
                        tableToolbarLeaveTimerRef.current = null;
                      }
                    }}
                    onMouseLeave={() => {
                      if (!tableToolbarLeaveTimerRef.current) {
                        tableToolbarLeaveTimerRef.current = setTimeout(() => {
                          setHoveredTableState(null);
                          tableToolbarLeaveTimerRef.current = null;
                        }, 400);
                      }
                    }}
                  >
                    {/* Cầu nối vô hình nối từ toolbar xuống mép trên của bảng để chống flicker */}
                    <div className="absolute top-full left-0 right-0 h-6 pointer-events-auto bg-transparent" />

                    {/* Draggable 4-way move crosshair */}
                    <div
                      draggable={true}
                      data-table-move-handle="true"
                      data-table-index={String(
                        previewRef.current
                          ? Array.from(previewRef.current.querySelectorAll("table")).indexOf(hoveredTableState.tableEl)
                          : 0
                      )}
                      onDragStart={(e) => {
                        if (!hoveredTableState?.tableEl || !previewRef.current) return;
                        const allDocTables = Array.from(previewRef.current.querySelectorAll("table"));
                        const tIdx = allDocTables.indexOf(hoveredTableState.tableEl);
                        draggedTableIndexRef.current = tIdx;
                        e.dataTransfer.setData("table-move-index", String(tIdx));
                        e.dataTransfer.setData("text/plain", "table-move");
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      className="flex items-center justify-center w-6 h-6 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 cursor-grab active:cursor-grabbing transition-colors"
                      title="Nút di chuyển bảng 4 hướng: Nhấn giữ và kéo thả để dời bảng tới bất kỳ vị trí nào trên trang"
                    >
                      <Move className="w-3.5 h-3.5 text-blue-700" />
                    </div>

                    {/* Table Name Badge */}
                    <span className="px-1.5 py-0.5 text-[11px] font-bold text-blue-900 bg-blue-50 rounded border border-blue-200 whitespace-nowrap">
                      Bảng {hoveredTableState.userTableNum}
                    </span>

                    {/* Quick Move UP */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveTable(hoveredTableState.tableEl, "UP");
                      }}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-blue-100 text-blue-800 cursor-pointer text-xs font-bold transition-colors"
                      title="Dời Bảng lên trên 1 đoạn văn (kéo thả hoặc nhấn nút)"
                    >
                      ▲
                    </button>

                    {/* Quick Move DOWN */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveTable(hoveredTableState.tableEl, "DOWN");
                      }}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-blue-100 text-blue-800 cursor-pointer text-xs font-bold transition-colors"
                      title="Dời Bảng xuống dưới 1 đoạn văn (kéo thả hoặc nhấn nút)"
                    >
                      ▼
                    </button>

                    {/* Quick Scan from Headers */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleScanTableVariablesFromHeaders(hoveredTableState.tableEl);
                      }}
                      className="px-1.5 py-0.5 rounded bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 cursor-pointer text-[10px] font-bold transition-colors flex items-center gap-0.5"
                      title="Quét tiêu đề các cột của bảng này để tự động tạo biến theo đúng tên header"
                    >
                      <Columns className="w-2.5 h-2.5 text-amber-600" />
                      <span>Quét biến</span>
                    </button>

                    {/* Delete Table */}
                    <button
                      type="button"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (
                          window.confirm(
                            `Bạn có chắc muốn xóa Bảng ${hoveredTableState.userTableNum} cùng toàn bộ các biến trong bảng này?`
                          )
                        ) {
                          handleDeleteWholeTableContext(hoveredTableState.tableEl);
                          setHoveredTableState(null);
                          await syncAndReindexAllTablesAndColumns(true);
                        }
                      }}
                      className="w-5 h-5 flex items-center justify-center rounded hover:bg-red-100 text-gray-400 hover:text-red-600 cursor-pointer text-xs transition-colors"
                      title="Xóa toàn bộ bảng này"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Button to add a new Word page at the bottom of the document */}
                <div className="mt-8 mb-4 flex justify-center w-full print:hidden">
                  <button
                    type="button"
                    onClick={() => handleAddNewPage(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 border-dashed border-indigo-300 hover:border-indigo-500 bg-white hover:bg-indigo-50/80 text-indigo-900 font-semibold text-xs shadow-xs hover:shadow-md transition-all cursor-pointer group"
                    title="Tạo thêm 1 trang giấy A4 mới vào cuối tài liệu Word"
                  >
                    <FilePlus className="h-4 w-4 text-indigo-600 group-hover:scale-110 transition-transform" />
                    <span>+ Thêm trang Word mới vào cuối tài liệu</span>
                  </button>
                </div>
              </div>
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
                <FileText className="h-3.5 w-3.5" /> Trang {currentPage} / {pageCount}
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

        {/* Right Configuration Sidebar with Smooth Transition */}
        {!isFullscreen && (
          <div
            className={cn(
              "shrink-0 h-full min-h-0 flex flex-col space-y-2 overflow-hidden transition-all duration-300 ease-in-out",
              isSidebarCollapsed
                ? "w-0 opacity-0 -mr-4 pointer-events-none"
                : "w-full md:w-[340px] lg:w-[368px] opacity-100 mr-0"
            )}
          >
            {/* Sidebar Top Header with Lock & Minimize Controls */}
            <div className="bg-white rounded-xl border border-gray-200 px-3 py-2 shadow-2xs flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <Settings2 className="h-4 w-4 text-[#21409A] shrink-0" />
                <span className="text-xs font-bold text-gray-800 truncate">Cấu hình biến & Bảng</span>
                <span className="font-mono text-[10px] bg-sky-100 text-[#21409A] font-bold px-1.5 py-0.2 rounded-full shrink-0">
                  {draftFields.length}
                </span>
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
                                <ImageIcon className="h-3 w-3 text-emerald-600" />
                                Chữ ký
                              </span>
                            </SelectItem>
                            <SelectItem value="FILE">
                              <span className="flex items-center gap-1">
                                <Paperclip className="h-3 w-3 text-amber-600" />
                                Tệp đính kèm (File)
                              </span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    )}
                  </div>

                  {editCategory === "NORMAL" && editDataType === "IMAGE" && (
                    <div className="space-y-2 bg-emerald-50/70 p-2.5 rounded-lg border border-emerald-200">
                      <div className="flex items-center justify-between text-[11px] font-bold text-emerald-950">
                        <span className="flex items-center gap-1.5">
                          <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                          Kích thước Chữ ký / Ảnh
                        </span>
                        <span className="text-[10px] text-emerald-700 font-mono font-normal">
                          {editImageWidth} × {editImageHeight} px
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <Label className="text-[10px] font-semibold text-gray-700">Chiều rộng (px)</Label>
                          <Input
                            type="number"
                            min={40}
                            max={600}
                            value={editImageWidth}
                            onChange={(e) => {
                              const w = parseInt(e.target.value, 10) || 194;
                              setEditImageWidth(w);
                              if (activeFieldId && previewRef.current) {
                                const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                if (b) {
                                  b.style.width = `${w}px`;
                                  b.setAttribute("data-img-width", String(w));
                                  const dim = b.querySelector(".badge-dimension-indicator");
                                  if (dim) dim.textContent = `${w}×${editImageHeight}px`;
                                }
                              }
                            }}
                            className="h-7 text-xs bg-white font-mono"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-[10px] font-semibold text-gray-700">Chiều cao (px)</Label>
                          <Input
                            type="number"
                            min={30}
                            max={500}
                            value={editImageHeight}
                            onChange={(e) => {
                              const h = parseInt(e.target.value, 10) || 124;
                              setEditImageHeight(h);
                              if (activeFieldId && previewRef.current) {
                                const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                if (b) {
                                  b.style.height = `${h}px`;
                                  b.setAttribute("data-img-height", String(h));
                                  const dim = b.querySelector(".badge-dimension-indicator");
                                  if (dim) dim.textContent = `${editImageWidth}×${h}px`;
                                }
                              }
                            }}
                            className="h-7 text-xs bg-white font-mono"
                          />
                        </div>
                      </div>

                      <div className="space-y-1 pt-1 border-t border-emerald-200/60">
                        <span className="text-[10px] text-gray-500 font-medium">Kích thước mẫu:</span>
                        <div className="flex flex-wrap gap-1">
                          {[
                            { label: "Chữ ký chuẩn", w: 194, h: 124 },
                            { label: "3×4 cm", w: 114, h: 152 },
                            { label: "4×6 cm", w: 152, h: 228 },
                            { label: "Vuông", w: 100, h: 100 },
                            { label: "Chữ ký nhỏ", w: 140, h: 80 },
                          ].map((preset) => (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => {
                                setEditImageWidth(preset.w);
                                setEditImageHeight(preset.h);
                                if (activeFieldId && previewRef.current) {
                                  const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                  if (b) {
                                    b.style.width = `${preset.w}px`;
                                    b.style.height = `${preset.h}px`;
                                    b.setAttribute("data-img-width", String(preset.w));
                                    b.setAttribute("data-img-height", String(preset.h));
                                    const dim = b.querySelector(".badge-dimension-indicator");
                                    if (dim) dim.textContent = `${preset.w}×${preset.h}px`;
                                  }
                                }
                              }}
                              className="text-[10px] px-1.5 py-0.5 rounded bg-white hover:bg-emerald-100 text-emerald-900 border border-emerald-200 font-medium cursor-pointer"
                            >
                              {preset.label} ({preset.w}×{preset.h})
                            </button>
                          ))}
                        </div>
                      </div>



                      {/* Word-Style Wrap Text Modes in Sidebar */}
                      <div className="space-y-1.5 pt-2 border-t border-emerald-200/60">
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-950">
                          <span className="flex items-center gap-1.5">
                            <WordLayoutOptionsButtonIcon className="h-3.5 w-3.5 text-sky-700" />
                            Bố trí văn bản (Wrap Text)
                          </span>
                          <span className="text-[10px] text-sky-800 font-semibold uppercase bg-sky-100 px-1 rounded">
                            {editImageWrapMode}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1">
                          {WORD_WRAP_OPTIONS.map((opt) => (
                            <button
                              key={opt.key}
                              type="button"
                              onClick={() => {
                                setEditImageWrapMode(opt.key);
                                if (activeFieldId && previewRef.current) {
                                  const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                  if (b) {
                                    let l = editImageLeft;
                                    let t = editImageTop;
                                    if ((opt.key === "front" || opt.key === "behind") && (l == null || t == null)) {
                                      const bRect = b.getBoundingClientRect();
                                      const pRect = previewRef.current.getBoundingClientRect();
                                      const scale = zoomLevel / 100;
                                      l = Math.round((bRect.left - pRect.left) / scale);
                                      t = Math.round((bRect.top - pRect.top) / scale);
                                      setEditImageLeft(l);
                                      setEditImageTop(t);
                                    }
                                    applyImageWrapStyles(b, opt.key, l, t, editImageWidth, editImageHeight, editImageAlign);
                                    b.innerHTML = buildBadgeInnerHtml({
                                      id: activeFieldId,
                                      fieldKey: editFieldKey,
                                      label: editLabel,
                                      dataType: "IMAGE",
                                      paragraphIndex: 0,
                                      runIndex: 0,
                                      startOffset: 0,
                                      endOffset: 0,
                                      tableColumns: JSON.stringify({
                                        width: editImageWidth,
                                        height: editImageHeight,
                                        wrapMode: opt.key,
                                        left: l,
                                        top: t,
                                        align: editImageAlign,
                                        imageUrl: editImageUrl || undefined,
                                        imageKey: editImageKey || undefined,
                                      }),
                                    });
                                  }
                                }
                              }}
                              className={`flex items-center gap-1.5 p-1.5 rounded border text-left text-xs transition-colors cursor-pointer ${
                                editImageWrapMode === opt.key
                                  ? "bg-sky-100 border-sky-400 font-bold text-sky-950 shadow-2xs"
                                  : "bg-white hover:bg-slate-50 border-gray-200 text-gray-700"
                              }`}
                            >
                              <div className="w-5 h-5 flex items-center justify-center shrink-0">
                                <WordWrapModeIcon mode={opt.key} className="w-4 h-4" />
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="text-[11px] truncate leading-tight font-medium">{opt.label}</div>
                                <div className="text-[9px] text-gray-500 truncate leading-tight">{opt.viLabel}</div>
                              </div>
                            </button>
                          ))}
                        </div>

                        {(editImageWrapMode === "front" || editImageWrapMode === "behind") && (
                          <div className="p-2 bg-sky-50 rounded border border-sky-200 mt-2 space-y-2">
                            <div className="text-[10px] text-sky-900 font-semibold flex items-center justify-between">
                              <span>Tọa độ tự do trên trang:</span>
                              <span className="font-mono text-sky-700 font-bold">X: {editImageLeft ?? 0}px • Y: {editImageTop ?? 0}px</span>
                            </div>
                            <div className="grid grid-cols-2 gap-1.5">
                              <div className="space-y-0.5">
                                <Label className="text-[9px] text-gray-600 font-medium">Tọa độ X (px)</Label>
                                <Input
                                  type="number"
                                  value={editImageLeft ?? 0}
                                  onChange={(e) => {
                                    const l = parseInt(e.target.value, 10) || 0;
                                    setEditImageLeft(l);
                                    if (activeFieldId && previewRef.current) {
                                      const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                      if (b) {
                                        b.style.left = `${l}px`;
                                        b.setAttribute("data-left", String(l));
                                      }
                                    }
                                  }}
                                  className="h-6.5 text-xs bg-white font-mono"
                                />
                              </div>
                              <div className="space-y-0.5">
                                <Label className="text-[9px] text-gray-600 font-medium">Tọa độ Y (px)</Label>
                                <Input
                                  type="number"
                                  value={editImageTop ?? 0}
                                  onChange={(e) => {
                                    const t = parseInt(e.target.value, 10) || 0;
                                    setEditImageTop(t);
                                    if (activeFieldId && previewRef.current) {
                                      const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                      if (b) {
                                        b.style.top = `${t}px`;
                                        b.setAttribute("data-top", String(t));
                                      }
                                    }
                                  }}
                                  className="h-6.5 text-xs bg-white font-mono"
                                />
                              </div>
                            </div>
                            <p className="text-[9px] text-sky-700 leading-tight">
                              💡 Bạn có thể nhấn giữ và kéo thả trực tiếp nút di chuyển ✥ trên chữ ký tới bất kỳ vị trí nào trên trang!
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Original Signature Image Preview & Upload Controls */}
                      <div className="space-y-2 pt-2 border-t border-emerald-200/80">
                        <div className="flex items-center justify-between text-[11px] font-bold text-emerald-950">
                          <span className="flex items-center gap-1.5">
                            <ImageIcon className="h-3.5 w-3.5 text-emerald-700" />
                            Ảnh chữ ký gốc
                          </span>
                          {editImageUrl ? (
                            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-100 px-1.5 py-0.2 rounded flex items-center gap-1">
                              <CheckCircle className="h-2.5 w-2.5" /> Có ảnh
                            </span>
                          ) : (
                            <span className="text-[10px] text-amber-700 font-normal">Chưa có ảnh</span>
                          )}
                        </div>

                        {editImageUrl ? (
                          <div className="flex flex-col items-center justify-center p-2 bg-white rounded-lg border border-emerald-200 shadow-2xs gap-1.5">
                            <div className="w-full h-24 bg-slate-50 border border-dashed border-emerald-300 rounded flex items-center justify-center p-1 overflow-hidden">
                              <img
                                src={editImageUrl}
                                alt="Chữ ký gốc"
                                className="max-h-full max-w-full object-contain pointer-events-none select-none"
                              />
                            </div>
                            <div className="flex items-center justify-between w-full text-[10px] text-slate-500 font-mono px-0.5">
                              <span className="truncate max-w-[170px]" title={editImageKey || editImageUrl}>
                                {editImageKey || "Đã lưu trữ"}
                              </span>
                              <span className="font-semibold text-emerald-700">
                                {editImageWidth}×{editImageHeight}px
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="p-2.5 text-center bg-white/70 rounded-lg border border-dashed border-emerald-200 text-xs text-slate-500 space-y-1">
                            <p className="text-[11px] text-slate-600 font-medium">Chưa chọn ảnh chữ ký gốc</p>
                            <p className="text-[10px] text-slate-400">Tải ảnh từ máy tính hoặc dùng chữ ký mẫu để nhúng vào biểu mẫu</p>
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-xs h-7.5 bg-white border-emerald-300 hover:bg-emerald-50 text-emerald-800 font-medium cursor-pointer shadow-2xs whitespace-nowrap"
                            onClick={() => {
                              const input = document.createElement("input");
                              input.type = "file";
                              input.accept = "image/*";
                              input.onchange = async (e) => {
                                const file = (e.target as HTMLInputElement).files?.[0];
                                if (!file || !templateId || !activeFieldId) return;
                                const toastId = toast.loading("Đang tải ảnh chữ ký lên Object Storage...");
                                try {
                                  const res = await formTemplateApi.uploadImage(file);
                                  const fileKey = res.data?.result?.fileKey;
                                  const url = res.data?.result?.url || URL.createObjectURL(file);
                                  if (fileKey) {
                                    setEditImageUrl(url);
                                    setEditImageKey(fileKey);
                                    const activeField = draftFields.find((f) => f.id === activeFieldId);
                                    const configStr = JSON.stringify({
                                      width: editImageWidth,
                                      height: editImageHeight,
                                      wrapMode: editImageWrapMode,
                                      left: editImageLeft,
                                      top: editImageTop,
                                      align: editImageAlign,
                                      imageUrl: url,
                                      imageKey: fileKey,
                                    });
                                    if (activeField) {
                                      await formTemplateApi.updateRunField(templateId, activeFieldId, {
                                        fieldKey: activeField.fieldKey,
                                        label: activeField.label,
                                        dataType: "IMAGE",
                                        tableColumns: configStr,
                                        paragraphIndex: activeField.paragraphIndex,
                                        runIndex: activeField.runIndex,
                                        startOffset: activeField.startOffset,
                                        endOffset: activeField.endOffset,
                                        tableIndex: activeField.tableIndex,
                                        tableRowIndex: activeField.tableRowIndex,
                                      });
                                    }
                                    if (previewRef.current) {
                                      const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                      if (b && activeField) {
                                        b.innerHTML = buildBadgeInnerHtml({
                                          ...activeField,
                                          tableColumns: configStr,
                                        });
                                      }
                                    }
                                    toast.success("Đã tải và lưu ảnh chữ ký thành công!", { id: toastId });
                                    triggerDebouncedAutoSave();
                                  }
                                } catch (err: any) {
                                  toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message), { id: toastId });
                                }
                              };
                              input.click();
                            }}
                          >
                            <Upload className="h-3 w-3 mr-1 text-emerald-600" />
                            Tải file ảnh
                          </Button>

                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-xs h-7.5 bg-white border-teal-300 hover:bg-teal-50 text-teal-800 font-medium cursor-pointer shadow-2xs whitespace-nowrap"
                            onClick={async () => {
                              if (!templateId || !activeFieldId) return;
                              const toastId = toast.loading("Đang tạo chữ ký mẫu...");
                              try {
                                const activeField = draftFields.find((f) => f.id === activeFieldId);
                                const sigText = editLabel || activeField?.label || "TS. Nguyễn Văn A";
                                const blob = await generateSampleSignatureBlob(sigText);
                                const file = new File([blob], "chu_ky_mau.png", { type: "image/png" });
                                const res = await formTemplateApi.uploadImage(file);
                                const fileKey = res.data?.result?.fileKey;
                                const url = res.data?.result?.url || URL.createObjectURL(blob);
                                if (fileKey) {
                                  setEditImageUrl(url);
                                  setEditImageKey(fileKey);
                                  const configStr = JSON.stringify({
                                    width: editImageWidth,
                                    height: editImageHeight,
                                    wrapMode: editImageWrapMode,
                                    left: editImageLeft,
                                    top: editImageTop,
                                    align: editImageAlign,
                                    imageUrl: url,
                                    imageKey: fileKey,
                                  });
                                  if (activeField) {
                                    await formTemplateApi.updateRunField(templateId, activeFieldId, {
                                      fieldKey: activeField.fieldKey,
                                      label: activeField.label,
                                      dataType: "IMAGE",
                                      tableColumns: configStr,
                                      paragraphIndex: activeField.paragraphIndex,
                                      runIndex: activeField.runIndex,
                                      startOffset: activeField.startOffset,
                                      endOffset: activeField.endOffset,
                                      tableIndex: activeField.tableIndex,
                                      tableRowIndex: activeField.tableRowIndex,
                                    });
                                  }
                                  if (previewRef.current) {
                                    const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                    if (b && activeField) {
                                      b.innerHTML = buildBadgeInnerHtml({
                                        ...activeField,
                                        tableColumns: configStr,
                                      });
                                    }
                                  }
                                  toast.success("Đã áp dụng chữ ký mẫu thành công!", { id: toastId });
                                  triggerDebouncedAutoSave();
                                }
                              } catch (err: any) {
                                toast.error("Lỗi khi tạo chữ ký: " + (err?.message || ""), { id: toastId });
                              }
                            }}
                          >
                            <FileSignature className="h-3 w-3 mr-1 text-teal-600" />
                            Ký mẫu nhanh
                          </Button>
                        </div>

                        {editImageUrl && (
                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={async () => {
                                if (!templateId || !activeFieldId) return;
                                setEditImageUrl(null);
                                setEditImageKey(null);
                                const activeField = draftFields.find((f) => f.id === activeFieldId);
                                const configStr = JSON.stringify({
                                  width: editImageWidth,
                                  height: editImageHeight,
                                  wrapMode: editImageWrapMode,
                                  left: editImageLeft,
                                  top: editImageTop,
                                  align: editImageAlign,
                                });
                                if (activeField) {
                                  await formTemplateApi.updateRunField(templateId, activeFieldId, {
                                    fieldKey: activeField.fieldKey,
                                    label: activeField.label,
                                    dataType: "IMAGE",
                                    tableColumns: configStr,
                                    paragraphIndex: activeField.paragraphIndex,
                                    runIndex: activeField.runIndex,
                                    startOffset: activeField.startOffset,
                                    endOffset: activeField.endOffset,
                                    tableIndex: activeField.tableIndex,
                                    tableRowIndex: activeField.tableRowIndex,
                                  });
                                }
                                if (previewRef.current) {
                                  const b = previewRef.current.querySelector(`[data-field-id="${activeFieldId}"]`) as HTMLElement | null;
                                  if (b && activeField) {
                                    b.innerHTML = buildBadgeInnerHtml({
                                      ...activeField,
                                      tableColumns: configStr,
                                    });
                                  }
                                }
                                toast.info("Đã xóa ảnh chữ ký");
                                triggerDebouncedAutoSave();
                              }}
                              className="text-[11px] text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer font-medium"
                            >
                              <Trash2 className="h-2.5 w-2.5" /> Xóa ảnh chữ ký
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {editCategory === "SMART" && (
                    <div className="space-y-1.5 bg-teal-50/70 p-2 rounded-lg border border-teal-200">
                      <div className="flex items-center gap-1 text-[11px] font-bold text-teal-900">
                        <Tag className="h-3 w-3 text-teal-600" />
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

                  {/* Căn chỉnh biến trong ô bảng */}
                  {activeField?.tableIndex !== undefined && (activeField.tableIndex as number) >= 0 && (
                    <div className="p-2 rounded-lg bg-blue-50/70 border border-blue-200 text-xs text-blue-900 flex items-start gap-1.5">
                      <Columns className="h-3.5 w-3.5 text-blue-700 shrink-0 mt-0.5" />
                      <div className="leading-snug">
                        <span className="font-semibold block text-[11px] text-blue-950">Biến thuộc cột bảng</span>
                        <span className="text-[10px] text-blue-700">Tự động co gọn nguyên khối, nằm gọn gàng trong ô và không bị tràn hay đứt gãy chữ.</span>
                      </div>
                    </div>
                  )}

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
                <MousePointer2 className="h-3.5 w-3.5 text-[#21409A] shrink-0" />
                <span className="text-[11px]">Bôi đen chữ trong tài liệu để tạo biến, hoặc bấm vào biến bên dưới</span>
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

      {/* Floating button to restore right sidebar when collapsed */}
      {isSidebarCollapsed && !isFullscreen && (
        <button
          type="button"
          onClick={() => setIsSidebarCollapsed(false)}
          className="fixed right-5 bottom-8 z-40 bg-[#21409A] hover:bg-[#1a337a] text-white font-medium text-xs px-4 py-2.5 rounded-full shadow-2xl flex items-center gap-2 border-2 border-white hover:scale-105 transition-all cursor-pointer animate-in fade-in slide-in-from-bottom-2 duration-200"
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
          className="bg-white rounded-xl shadow-2xl border border-gray-200/90 text-xs text-gray-800 py-1.5 select-none w-80 max-w-[95vw] max-h-[88vh] overflow-y-auto custom-scrollbar animate-in fade-in zoom-in-95 duration-100 divide-y divide-gray-100"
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
            <div className="p-1.5 space-y-1.5">
              <div className="px-2 py-1 text-[11px] font-bold text-purple-900 bg-purple-50 rounded flex items-center justify-between border border-purple-100">
                <span className="flex items-center gap-1.5">
                  <TableIcon className="h-3.5 w-3.5 text-purple-600" />
                  Thao tác Bảng Word
                </span>
                <span className="text-[10px] text-purple-600 font-mono font-normal">
                  Hàng {(contextMenu.rowEl?.rowIndex ?? 0) + 1} • Cột {(contextMenu.cellEl?.cellIndex ?? 0) + 1}
                </span>
              </div>

              {/* 1. Thao tác Hàng & Cột */}
              <div className="space-y-0.5">
                <div className="px-2 py-0.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Dòng & Cột
                </div>
                <div className="grid grid-cols-2 gap-1 px-1">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleInsertTableRowContext(contextMenu.cellEl, "ABOVE");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-purple-50 hover:text-purple-900 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-purple-600" />
                    <span>Dòng lên trên</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleInsertTableRowContext(contextMenu.cellEl, "BELOW");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-purple-50 hover:text-purple-900 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-purple-600" />
                    <span>Dòng xuống dưới</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleInsertTableColContext(contextMenu.cellEl, "LEFT");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-purple-50 hover:text-purple-900 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-purple-600" />
                    <span>Cột bên trái</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleInsertTableColContext(contextMenu.cellEl, "RIGHT");
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-purple-50 hover:text-purple-900 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5 text-purple-600" />
                    <span>Cột bên phải</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1 px-1 pt-0.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleDeleteTableRowContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-red-50 text-red-600 flex items-center gap-1.5 text-xs transition-colors cursor-pointer font-medium"
                    title="Xóa dòng hiện tại và hủy toàn bộ các biến trên dòng này"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    <span>Xóa dòng này</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleDeleteTableColContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="text-left px-2 py-1.5 rounded hover:bg-red-50 text-red-600 flex items-center gap-1.5 text-xs transition-colors cursor-pointer font-medium"
                    title="Xóa cột hiện tại và hủy toàn bộ các biến trong cột này"
                  >
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    <span>Xóa cột này</span>
                  </button>
                </div>
              </div>

              <div className="h-px bg-gray-100 my-1" />

              {/* 2. Căn chỉnh & Gộp ô */}
              <div className="space-y-1">
                <div className="px-2 py-0.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Căn lề & Gộp ô
                </div>

                {/* Horizontal Alignment */}
                <div className="flex items-center gap-1 px-1">
                  <span className="text-[10px] text-gray-500 w-14 shrink-0">Căn ngang:</span>
                  <div className="flex items-center gap-1 bg-gray-50 p-0.5 rounded border border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellTextAlign("left", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="p-1 rounded hover:bg-white hover:shadow-xs text-gray-700"
                      title="Căn trái"
                    >
                      <AlignLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellTextAlign("center", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="p-1 rounded hover:bg-white hover:shadow-xs text-gray-700"
                      title="Căn giữa"
                    >
                      <AlignCenter className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellTextAlign("right", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="p-1 rounded hover:bg-white hover:shadow-xs text-gray-700"
                      title="Căn phải"
                    >
                      <AlignRight className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellTextAlign("justify", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="p-1 rounded hover:bg-white hover:shadow-xs text-gray-700"
                      title="Căn đều hai bên"
                    >
                      <AlignJustify className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Vertical Alignment */}
                <div className="flex items-center gap-1 px-1">
                  <span className="text-[10px] text-gray-500 w-14 shrink-0">Căn dọc:</span>
                  <div className="flex items-center gap-1 bg-gray-50 p-0.5 rounded border border-gray-200">
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellVerticalAlign("top", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="px-1.5 py-0.5 text-[10px] rounded hover:bg-white hover:shadow-xs text-gray-700 font-medium"
                      title="Căn đỉnh ô"
                    >
                      Đỉnh
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellVerticalAlign("middle", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="px-1.5 py-0.5 text-[10px] rounded hover:bg-white hover:shadow-xs text-gray-700 font-medium"
                      title="Căn giữa ô"
                    >
                      Giữa
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        handleSetCellVerticalAlign("bottom", contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="px-1.5 py-0.5 text-[10px] rounded hover:bg-white hover:shadow-xs text-gray-700 font-medium"
                      title="Căn đáy ô"
                    >
                      Đáy
                    </button>
                  </div>
                </div>

                {/* Merge and Split buttons */}
                <div className="space-y-0.5 pt-0.5">
                  <button
                    type="button"
                    onClick={async () => {
                      await handleMergeCellRightContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 text-gray-700 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <Combine className="h-3.5 w-3.5 text-purple-600" />
                    <span>Gộp với ô bên phải</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleMergeCellDownContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 text-gray-700 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <Combine className="h-3.5 w-3.5 text-purple-600" />
                    <span>Gộp với ô bên dưới</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleSplitCellContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 text-gray-700 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <Split className="h-3.5 w-3.5 text-purple-600" />
                    <span>Tách ô đã gộp</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleDistributeTableColsEvenly(contextMenu.tableEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-purple-50 text-gray-700 hover:text-purple-900 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <Columns className="h-3.5 w-3.5 text-purple-600" />
                    <span>Chia đều độ rộng các cột</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await handleClearCellContentContext(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-orange-50 text-orange-700 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                  >
                    <Eraser className="h-3.5 w-3.5 text-orange-600" />
                    <span>Xóa trắng ô & hủy biến trong ô</span>
                  </button>
                </div>
              </div>

              <div className="h-px bg-gray-100 my-1" />

              {/* 3. Định dạng Viền & Màu nền */}
              <div className="space-y-1">
                <div className="px-2 py-0.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Viền & Màu nền
                </div>
                <div className="space-y-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleCellBottomBorder(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 text-xs font-medium text-gray-700 transition-colors cursor-pointer"
                    title="Tạo gạch viền dưới (thường dùng cho TÊN ĐƠN VỊ hoặc Độc lập – Tự do – Hạnh phúc trong bảng Quốc hiệu)"
                  >
                    <Underline className="h-3.5 w-3.5 text-blue-600" />
                    <span>Gạch viền dưới ô (Bottom Border)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleCellAllBorders(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 text-xs font-medium text-gray-700 transition-colors cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 text-blue-600" />
                    <span>Bật/Tắt viền ô này (Cell Border)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleClearCellBorder(contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 text-xs font-medium text-gray-700 transition-colors cursor-pointer"
                  >
                    <Square className="h-3.5 w-3.5 text-gray-400 stroke-dashed" />
                    <span>Bỏ viền ô này (No Border)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleTableFullBorder(contextMenu.tableEl, true);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 text-xs font-medium text-gray-700 transition-colors cursor-pointer"
                  >
                    <Grid className="h-3.5 w-3.5 text-blue-600" />
                    <span>Bật khung toàn bộ bảng (All Borders)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleToggleTableFullBorder(contextMenu.tableEl, false);
                      setContextMenu(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-blue-50 hover:text-blue-900 flex items-center gap-2 text-xs font-medium text-gray-700 transition-colors cursor-pointer"
                  >
                    <Grid className="h-3.5 w-3.5 text-gray-400" />
                    <span>Ẩn toàn bộ viền bảng (Borderless)</span>
                  </button>
                </div>

                {/* Color swatches */}
                <div className="flex items-center gap-1.5 px-2 pt-1">
                  <span className="text-[10px] text-gray-500 shrink-0">Nền ô:</span>
                  <button
                    type="button"
                    onClick={() => {
                      handleSetCellBgColor("transparent", contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-5 h-5 rounded-full border border-gray-300 bg-white hover:scale-110 transition-transform"
                    title="Không màu"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleSetCellBgColor("#f3f4f6", contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-5 h-5 rounded-full border border-gray-300 bg-[#f3f4f6] hover:scale-110 transition-transform"
                    title="Xám nhạt"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleSetCellBgColor("#eff6ff", contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-5 h-5 rounded-full border border-blue-200 bg-[#eff6ff] hover:scale-110 transition-transform"
                    title="Xanh nhạt"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleSetCellBgColor("#fefce8", contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-5 h-5 rounded-full border border-amber-200 bg-[#fefce8] hover:scale-110 transition-transform"
                    title="Vàng nhạt"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      handleSetCellBgColor("#ecfdf5", contextMenu.cellEl);
                      setContextMenu(null);
                    }}
                    className="w-5 h-5 rounded-full border border-emerald-200 bg-[#ecfdf5] hover:scale-110 transition-transform"
                    title="Xanh ngọc nhạt"
                  />
                </div>
              </div>

              <div className="h-px bg-gray-100 my-1" />

              {/* 4. Biến & Dữ liệu */}
              <div className="space-y-0.5">
                <div className="px-2 py-0.5 text-[10px] font-bold text-gray-500 uppercase tracking-wider">
                  Biến & Dữ liệu
                </div>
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
                    handleScanTableVariablesFromHeaders(contextMenu.tableEl);
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-amber-50 hover:text-amber-900 flex items-center gap-2 text-xs font-semibold text-amber-800 transition-colors cursor-pointer"
                  title="Tự động quét các cột trong hàng tiêu đề của bảng và tạo biến theo đúng tên header"
                >
                  <Columns className="h-3.5 w-3.5 text-amber-600" />
                  <span>Quét & tạo biến từ tiêu đề bảng này</span>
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
              </div>

              <div className="h-px bg-gray-100 my-1" />

              {/* 5. Vùng nguy hiểm */}
              <button
                type="button"
                onClick={async () => {
                  await handleDeleteWholeTableContext(contextMenu.tableEl);
                  setContextMenu(null);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-700 font-semibold flex items-center gap-2 text-xs transition-colors cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5 text-red-600" />
                <span>Xóa toàn bộ bảng & tất cả biến trong bảng</span>
              </button>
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

              {(() => {
                const targetField = draftFields.find(
                  (f) => f.id === contextMenu.fieldId || f.fieldKey === contextMenu.fieldKey
                );
                const isImageBadge =
                  targetField?.dataType === "IMAGE" ||
                  contextMenu.targetElement?.classList.contains("template-variable-badge-image") ||
                  contextMenu.targetElement?.getAttribute("data-data-type") === "IMAGE";
                if (isImageBadge) {
                  return (
                    <button
                      type="button"
                      onClick={() => {
                        const badgeEl =
                          (previewRef.current?.querySelector(`[data-field-id="${contextMenu.fieldId}"]`) as HTMLElement | null) ||
                          contextMenu.targetElement;
                        const curMode = (badgeEl?.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
                        setWrapOptionsMenuState({
                          isOpen: true,
                          x: contextMenu.x + 10,
                          y: contextMenu.y + 10,
                          targetType: "IMAGE_BADGE",
                          fieldId: contextMenu.fieldId || undefined,
                          currentMode: curMode,
                        });
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 hover:text-sky-900 flex items-center gap-2 text-xs font-semibold text-sky-800 transition-colors cursor-pointer border border-sky-200 bg-sky-50/50"
                    >
                      <WordLayoutOptionsButtonIcon className="w-4 h-4 text-sky-700" />
                      <span>Bố trí chữ & Di chuyển (Wrap Text)</span>
                    </button>
                  );
                }
                return null;
              })()}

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
                    onClick={async () => {
                      await handleQuickChangeDataType(contextMenu.fieldId, "IMAGE");
                    }}
                    className="text-left px-2 py-1 rounded hover:bg-emerald-50 text-xs flex items-center gap-1 text-emerald-800 font-semibold cursor-pointer border border-emerald-200 bg-emerald-50/50"
                  >
                    <ImageIcon className="h-3 w-3 text-emerald-600" />
                    <span>Chữ ký</span>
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

                {/* ── NON-IMAGE VARIABLE: 4-Way Move Controls ── */}
                {(() => {
                  const targetField = draftFields.find(
                    (f) => f.id === contextMenu.fieldId || f.fieldKey === contextMenu.fieldKey
                  );
                  if (targetField?.dataType !== "IMAGE" && contextMenu.fieldId) {
                    return (
                      <div className="space-y-1 pt-1 border-t border-gray-100">
                        <div className="px-2.5 pt-0.5 text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                          Di chuyển vị trí biến:
                        </div>
                        <div className="grid grid-cols-2 gap-1 px-1">
                          <button
                            type="button"
                            onClick={() => {
                              handleMoveField(contextMenu.fieldId!, "UP");
                              setContextMenu(null);
                            }}
                            className="text-left px-2 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                          >
                            <ArrowUp className="h-3.5 w-3.5 text-gray-500" />
                            <span>Lên 1 dòng/ô</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleMoveField(contextMenu.fieldId!, "DOWN");
                              setContextMenu(null);
                            }}
                            className="text-left px-2 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                          >
                            <ArrowDown className="h-3.5 w-3.5 text-gray-500" />
                            <span>Xuống 1 dòng/ô</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleMoveField(contextMenu.fieldId!, "LEFT");
                              setContextMenu(null);
                            }}
                            className="text-left px-2 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                          >
                            <ArrowLeft className="h-3.5 w-3.5 text-gray-500" />
                            <span>Sang ô trái</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              handleMoveField(contextMenu.fieldId!, "RIGHT");
                              setContextMenu(null);
                            }}
                            className="text-left px-2 py-1.5 rounded-md hover:bg-slate-100 flex items-center gap-1.5 text-xs text-gray-700 transition-colors cursor-pointer"
                          >
                            <ArrowRight className="h-3.5 w-3.5 text-gray-500" />
                            <span>Sang ô phải</span>
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return null;
                })()}

                {/* ── Table Cell Quick Actions if Variable is in a Table ── */}
                {contextMenu.cellEl && (
                  <div className="space-y-0.5 border-t border-gray-100 pt-1.5 pb-0.5">
                    <div className="px-2 py-0.5 text-[10px] font-bold text-purple-700 uppercase tracking-wider flex items-center justify-between">
                      <span>Thao tác bảng tại ô này</span>
                      <span className="font-mono text-[9px] text-gray-500">
                        Hàng {(contextMenu.rowEl?.rowIndex ?? 0) + 1} • Cột {(contextMenu.cellEl?.cellIndex ?? 0) + 1}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleDeleteTableRowContext(contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      <span>Xóa dòng chứa biến này</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleDeleteTableColContext(contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-red-50 text-red-600 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                      <span>Xóa cột chứa biến này</span>
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleClearCellContentContext(contextMenu.cellEl);
                        setContextMenu(null);
                      }}
                      className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-orange-50 text-orange-700 flex items-center gap-2 text-xs transition-colors cursor-pointer"
                    >
                      <Eraser className="h-3.5 w-3.5 text-orange-600" />
                      <span>Hủy biến & xóa trắng ô này</span>
                    </button>
                  </div>
                )}

                <div className="h-px bg-gray-100 my-1" />

                {contextMenu.fieldId && (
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

              <div className="border-b border-slate-200 pb-1" role="group" aria-label="Bố trí hình ảnh">
                {WORD_WRAP_OPTIONS.map(option => (
                  <button key={option.key} type="button"
                    aria-pressed={(contextMenu.imageEl?.getAttribute("data-wrap-mode") || "inline") === option.key}
                    className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 aria-pressed:bg-slate-100 text-sm text-slate-700 flex items-center gap-2"
                    onClick={() => {
                      const image = contextMenu.imageEl;
                      setContextMenu(null);
                      if (image) void handleSelectWrapMode(option.key, "IMG_ELEMENT", undefined, image);
                    }}>
                    <WordWrapModeIcon mode={option.key} className="h-4 w-4" />
                    <span>{option.viLabel}</span>
                  </button>
                ))}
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

                <button
                  type="button"
                  onClick={() => {
                    const curMode =
                      (contextMenu.imageEl?.getAttribute("data-wrap-mode") as WordWrapMode) || "inline";
                    setWrapOptionsMenuState({
                      isOpen: true,
                      x: contextMenu.x + 10,
                      y: contextMenu.y + 10,
                      targetType: "IMG_ELEMENT",
                      imgEl: contextMenu.imageEl,
                      currentMode: curMode,
                    });
                    setContextMenu(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-md hover:bg-sky-50 hover:text-sky-900 flex items-center gap-2 text-xs font-semibold text-sky-800 transition-colors cursor-pointer border border-sky-200 bg-sky-50/50"
                >
                  <WordLayoutOptionsButtonIcon className="w-4 h-4 text-sky-700" />
                  <span>Bố trí chữ & Di chuyển (Wrap Text)</span>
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
                      handleAlignBlock("left");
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
                      handleAlignBlock("center");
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
                      handleAlignBlock("right");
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
                      handleAlignBlock("justify");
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

      {/* ── Word Layout Options Menu (Wrap Text) ── */}
      {wrapOptionsMenuState?.isOpen && (
        <WordWrapOptionsMenu
          currentMode={wrapOptionsMenuState.currentMode}
          x={wrapOptionsMenuState.x}
          y={wrapOptionsMenuState.y}
          onClose={() => setWrapOptionsMenuState(null)}
          onSelectMode={(mode) => {
            handleSelectWrapMode(
              mode,
              wrapOptionsMenuState.targetType,
              wrapOptionsMenuState.fieldId,
              wrapOptionsMenuState.imgEl
            );
            setWrapOptionsMenuState(null);
          }}
        />
      )}
      {/* ── Signature Size Adjustment Dialog ── */}
      {signatureSizeState?.isOpen && (
        <SignatureSizeDialog
          isOpen={signatureSizeState.isOpen}
          fieldId={signatureSizeState.fieldId}
          fieldKey={signatureSizeState.fieldKey}
          label={signatureSizeState.label}
          currentWidth={signatureSizeState.width}
          currentHeight={signatureSizeState.height}
          currentWrapMode={signatureSizeState.wrapMode}
          x={signatureSizeState.x}
          y={signatureSizeState.y}
          onApply={handleApplySignatureSize}
          onClose={() => setSignatureSizeState(null)}
        />
      )}

      {/* ── Drag Coordinate Tooltip during Free Dragging (Imperative DOM, zero re-renders) ── */}
      <div id="badge-live-drag-coord-portal" className="badge-live-drag-coord" style={{ display: "none" }} />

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
                if (field.dataType === "IMAGE") {
                  testNormalFields.push(field);
                  return;
                }
                let isLayoutField = false;
                if (field.tableColumns) {
                  try {
                    const cfg = JSON.parse(field.tableColumns);
                    if (cfg.isLayoutTable === true || cfg.isScalar === true) isLayoutField = true;
                  } catch {}
                }
                if (isLayoutField) {
                  testNormalFields.push(field);
                  return;
                }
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
                      onClick={async () => {
                        const sample: Record<string, string> = {
                          ho_ten: "Nguyễn Văn A",
                          don_vi: "Khoa Công nghệ Thông tin",
                          nam_hoc: "2024-2025",
                          ten_sang_kien: "Hệ thống quản lý sáng kiến trực tuyến IUH",
                          mo_ta: "Áp dụng công nghệ số hóa quy trình thẩm định sáng kiến toàn trường.",
                          ngay_nop: format(new Date(), "yyyy-MM-dd"),
                        };
                        const newPreviews: Record<string, string> = { ...testImagePreviews };

                        let uploadedSigKey: string | null = null;
                        let uploadedSigUrl: string | null = null;
                        const hasImg = testNormalFields.some((f) => f.dataType === "IMAGE");
                        if (hasImg) {
                          try {
                            const blob = await generateSampleSignatureBlob("Nguyễn Văn A (Đã ký điện tử)");
                            const file = new File([blob], "chu_ky_mau.png", { type: "image/png" });
                            const res = await formTemplateApi.uploadImage(file);
                            uploadedSigKey = res.data?.result?.fileKey || null;
                            uploadedSigUrl = res.data?.result?.url || URL.createObjectURL(blob);
                          } catch (e) {
                            console.warn("Failed to upload test signature to MinIO", e);
                          }
                        }

                        testNormalFields.forEach((f) => {
                          if (f.dataType === "DATE") {
                            sample[f.fieldKey] = format(new Date(), "yyyy-MM-dd");
                          } else if (f.dataType === "NUMBER") {
                            sample[f.fieldKey] = "50000000";
                          } else if (f.dataType === "IMAGE") {
                            let existingKey: string | null = null;
                            let existingUrl: string | null = null;
                            if (f.tableColumns) {
                              try {
                                const c = JSON.parse(f.tableColumns);
                                if (c.imageKey) existingKey = c.imageKey;
                                if (c.imageUrl) existingUrl = c.imageUrl;
                              } catch {}
                            }
                            if (existingKey || existingUrl) {
                              sample[f.fieldKey] = existingKey || existingUrl!;
                              if (existingUrl) newPreviews[f.fieldKey] = existingUrl;
                            } else if (uploadedSigKey) {
                              sample[f.fieldKey] = uploadedSigKey;
                              if (uploadedSigUrl) newPreviews[f.fieldKey] = uploadedSigUrl;
                            }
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

                        setTestImagePreviews(newPreviews);
                        setTestFormData((prev) => ({ ...prev, ...sample }));
                        toast.info("Đã nạp dữ liệu mẫu thử nghiệm (kèm bảng dữ liệu)");
                      }}
                      className="h-7 text-xs text-[#21409A] hover:bg-blue-50 cursor-pointer"
                    >
                      <FileText className="h-3 w-3 mr-1 text-[#21409A]" />
                      Nạp dữ liệu mẫu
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
                        <div key={field.id} className="space-y-1.5 p-3 rounded-lg border border-slate-200 bg-white hover:border-slate-300 transition-all">
                          <Label className="text-xs font-semibold text-slate-800 flex items-center justify-between gap-1.5">
                            <span className="flex items-center gap-1.5 truncate">
                              {field.dataType === "NUMBER" && <Hash className="h-3.5 w-3.5 text-amber-600 shrink-0" />}
                              {field.dataType === "DATE" && <Calendar className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                              {field.dataType === "TEXT" && <Type className="h-3.5 w-3.5 text-blue-600 shrink-0" />}
                              {field.dataType === "IMAGE" && <ImageIcon className="h-3.5 w-3.5 text-blue-700 shrink-0" />}
                              <span className="truncate">{field.label}</span>
                              {field.dataType === "IMAGE" && field.tableColumns && (() => {
                                try {
                                  const dims = JSON.parse(field.tableColumns);
                                  if (dims.width && dims.height) {
                                    return (
                                      <span className="text-[10px] font-mono text-slate-400 font-normal shrink-0 ml-1">
                                        ({dims.width}×{dims.height}px)
                                      </span>
                                    );
                                  }
                                } catch {}
                                return null;
                              })()}
                            </span>
                            <span className="font-mono text-[10px] text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded font-medium shrink-0">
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
                              className="bg-white text-xs h-8.5"
                            />
                          ) : field.dataType === "NUMBER" ? (
                            <Input
                              type="number"
                              placeholder="Nhập số..."
                              value={testFormData[field.fieldKey] || ""}
                              onChange={(e) =>
                                setTestFormData({ ...testFormData, [field.fieldKey]: e.target.value })
                              }
                              className="bg-white text-xs h-8.5 font-mono"
                            />
                          ) : field.dataType === "IMAGE" ? (
                            <div className="space-y-1.5">
                              {testFormData[field.fieldKey] ? (
                                <div className="h-9 px-2 rounded-md border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    {(() => {
                                      const previewUrl =
                                        testImagePreviews[field.fieldKey] ||
                                        (testFormData[field.fieldKey]?.startsWith("http") || testFormData[field.fieldKey]?.startsWith("data:")
                                          ? testFormData[field.fieldKey]
                                          : undefined);
                                      return previewUrl ? (
                                        <img
                                          src={previewUrl}
                                          alt={field.label}
                                          className="h-7 w-12 object-contain rounded border border-slate-200 bg-white shrink-0 p-0.5"
                                        />
                                      ) : (
                                        <ImageIcon className="h-4 w-4 text-emerald-600 shrink-0" />
                                      );
                                    })()}
                                    <div className="min-w-0">
                                      <span className="text-[11px] font-semibold text-emerald-700 flex items-center gap-1">
                                        <Check className="h-3 w-3 shrink-0" /> Đã chọn ảnh
                                      </span>
                                    </div>
                                  </div>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={testUploadingFieldKey === field.fieldKey}
                                      className="h-6.5 px-2 text-[11px] font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 cursor-pointer shadow-2xs"
                                      onClick={() => {
                                        const input = document.createElement("input");
                                        input.type = "file";
                                        input.accept = "image/*";
                                        input.onchange = async (e) => {
                                          const file = (e.target as HTMLInputElement).files?.[0];
                                          if (file) {
                                            setTestUploadingFieldKey(field.fieldKey);
                                            const toastId = toast.loading("Đang tải ảnh lên Object Storage (MinIO)...");
                                            try {
                                              const res = await formTemplateApi.uploadImage(file);
                                              const fileKey = res.data?.result?.fileKey;
                                              const url = res.data?.result?.url;
                                              if (fileKey) {
                                                setTestFormData((prev) => ({
                                                  ...prev,
                                                  [field.fieldKey]: fileKey,
                                                }));
                                                setTestImagePreviews((prev) => ({
                                                  ...prev,
                                                  [field.fieldKey]: url || URL.createObjectURL(file),
                                                }));
                                                toast.success("Đã tải ảnh lên Object Storage thành công!", { id: toastId });
                                              }
                                            } catch (err: any) {
                                              toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message), { id: toastId });
                                            } finally {
                                              setTestUploadingFieldKey(null);
                                            }
                                          }
                                        };
                                        input.click();
                                      }}
                                    >
                                      Đổi
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      className="h-6.5 px-1.5 text-[11px] text-red-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                                      onClick={() => {
                                        setTestFormData((prev) => {
                                          const next = { ...prev };
                                          delete next[field.fieldKey];
                                          return next;
                                        });
                                        setTestImagePreviews((prev) => {
                                          const next = { ...prev };
                                          delete next[field.fieldKey];
                                          return next;
                                        });
                                        toast.info("Đã xóa ảnh chữ ký");
                                      }}
                                      title="Xóa ảnh"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div className="h-9 px-2 rounded-md border border-dashed border-slate-300 bg-slate-50/70 flex items-center justify-between gap-2">
                                  <span className="text-xs text-slate-400 truncate flex items-center gap-1.5">
                                    <ImageIcon className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                                    <span>Chưa chọn ảnh</span>
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={testUploadingFieldKey === field.fieldKey}
                                      className="h-6.5 px-2 text-[11px] font-medium text-slate-700 bg-white border-slate-200 hover:bg-slate-50 hover:border-slate-300 cursor-pointer shadow-2xs gap-1"
                                      onClick={() => {
                                        const input = document.createElement("input");
                                        input.type = "file";
                                        input.accept = "image/*";
                                        input.onchange = async (e) => {
                                          const file = (e.target as HTMLInputElement).files?.[0];
                                          if (file) {
                                            setTestUploadingFieldKey(field.fieldKey);
                                            const toastId = toast.loading("Đang tải ảnh lên Object Storage (MinIO)...");
                                            try {
                                              const res = await formTemplateApi.uploadImage(file);
                                              const fileKey = res.data?.result?.fileKey;
                                              const url = res.data?.result?.url;
                                              if (fileKey) {
                                                setTestFormData((prev) => ({
                                                  ...prev,
                                                  [field.fieldKey]: fileKey,
                                                }));
                                                setTestImagePreviews((prev) => ({
                                                  ...prev,
                                                  [field.fieldKey]: url || URL.createObjectURL(file),
                                                }));
                                                toast.success("Đã tải ảnh lên Object Storage thành công!", { id: toastId });
                                              }
                                            } catch (err: any) {
                                              toast.error("Lỗi khi tải ảnh: " + (err?.response?.data?.message || err?.message), { id: toastId });
                                            } finally {
                                              setTestUploadingFieldKey(null);
                                            }
                                          }
                                        };
                                        input.click();
                                      }}
                                    >
                                      {testUploadingFieldKey === field.fieldKey ? (
                                        <Loader2 className="h-3 w-3 animate-spin text-blue-600" />
                                      ) : (
                                        <Upload className="h-3 w-3 text-slate-500" />
                                      )}
                                      Tải ảnh
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      disabled={testUploadingFieldKey === field.fieldKey}
                                      className="h-6.5 px-2 text-[11px] font-medium text-slate-600 hover:text-blue-900 hover:bg-blue-50 cursor-pointer"
                                      onClick={async () => {
                                        setTestUploadingFieldKey(field.fieldKey);
                                        const toastId = toast.loading("Đang tạo và lưu chữ ký mẫu lên Object Storage...");
                                        try {
                                          const blob = await generateSampleSignatureBlob("Nguyễn Văn A (Đã ký điện tử)");
                                          const file = new File([blob], "chu_ky_mau.png", { type: "image/png" });
                                          const res = await formTemplateApi.uploadImage(file);
                                          const fileKey = res.data?.result?.fileKey;
                                          const url = res.data?.result?.url;
                                          if (fileKey) {
                                            setTestFormData((prev) => ({
                                              ...prev,
                                              [field.fieldKey]: fileKey,
                                            }));
                                            setTestImagePreviews((prev) => ({
                                              ...prev,
                                              [field.fieldKey]: url || URL.createObjectURL(blob),
                                            }));
                                            toast.success("Đã nạp chữ ký mẫu lên Object Storage!", { id: toastId });
                                          }
                                        } catch (err: any) {
                                          toast.error("Lỗi tạo chữ ký: " + (err?.message || "Không thể tạo chữ ký"), { id: toastId });
                                        } finally {
                                          setTestUploadingFieldKey(null);
                                        }
                                      }}
                                      title="Tự sinh chữ ký điện tử mẫu"
                                    >
                                      Ký mẫu
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          ) : (
                            <Input
                              value={testFormData[field.fieldKey] || ""}
                              onChange={(e) =>
                                setTestFormData({ ...testFormData, [field.fieldKey]: e.target.value })
                              }
                              placeholder={`Nhập ${field.label.toLowerCase()}...`}
                              className="bg-white text-xs h-8.5"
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
                      await formTemplateApi.saveWordContent(templateId, getCleanWordHtml());
                    } catch (e) {
                      console.warn("Auto-save Word content before test form generation:", e);
                    }
                  }

                  // Build payload with multi-row table data
                  const payload: Record<string, any> = { ...testFormData };
                  const testTableMap = new Map<number, TemplateFieldResponse[]>();
                  draftFields.forEach((f) => {
                    if (f.dataType === "IMAGE") return;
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
          min-height: var(--docx-doc-min-height, 1123px) !important;
          height: auto !important;
          background-color: #ffffff !important;
          background: #ffffff !important;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
          line-height: 1.25;
          color: #111827;
        }
        .docx-preview:focus {
          outline: none !important;
        }
        .docx-preview .docx-runs-preview {
          min-height: 100% !important;
          height: auto !important;
          background-color: #ffffff !important;
          background: #ffffff !important;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
          line-height: 1.25;
          color: #111827;
        }
        .docx-preview > *:first-child,
        .docx-preview > .docx-runs-preview > *:first-child,
        .docx-preview table:first-child,
        .docx-preview .docx-runs-preview table:first-child {
          margin-top: 0 !important;
        }
        .docx-preview p.docx-para {
          margin-top: 0;
          margin-bottom: 2.5px;
          line-height: 1.25;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
        }
        .docx-preview ul {
          list-style-type: disc;
          padding-left: 28pt;
          margin-top: 2px;
          margin-bottom: 4px;
        }
        .docx-preview ul.list-dash,
        .docx-preview ul[style*="'-'"],
        .docx-preview ul[style*="\"-\""] {
          list-style-type: '- ';
        }
        .docx-preview ol {
          list-style-type: decimal;
          padding-left: 28pt;
          margin-top: 2px;
          margin-bottom: 4px;
        }
        .docx-preview li {
          line-height: 1.25;
          margin-bottom: 2px;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
        }
        .docx-preview .docx-list-item {
          display: block;
        }
        .docx-preview .docx-list-marker {
          font-weight: inherit;
          color: inherit;
          margin-right: 4px;
          user-select: text;
        }
        .docx-preview .docx-heading-1 { font-size: 1.25rem; font-weight: 700; color: #1e3a8a; margin-top: 0.6rem; margin-bottom: 0.3rem; font-family: 'Times New Roman', Times, serif; }
        .docx-preview .docx-heading-2 { font-size: 1.15rem; font-weight: 700; color: #1e40af; margin-top: 0.5rem; margin-bottom: 0.25rem; font-family: 'Times New Roman', Times, serif; }
        .docx-preview .docx-heading-3 { font-size: 1.05rem; font-weight: 600; color: #1e3a8a; margin-top: 0.4rem; margin-bottom: 0.2rem; font-family: 'Times New Roman', Times, serif; }
        .docx-preview span[data-r] { cursor: text; border-radius: 2px; }
        .docx-preview span[data-r]:hover { background: rgba(14,165,233,0.08); }
        /* Borderless tables (Header Quốc hiệu, Chữ ký...) */
        .docx-preview table.docx-table-borderless:not([style*="width"]),
        .docx-preview table[data-borderless="true"]:not([style*="width"]) {
          width: 100%;
        }
        .docx-preview table.docx-table-borderless,
        .docx-preview table[data-borderless="true"] {
          border: none;
          background-color: transparent;
          margin: 4px 0;
        }
        .docx-preview table.docx-table-borderless td,
        .docx-preview table[data-borderless="true"] td,
        .docx-preview table.docx-table-borderless th,
        .docx-preview table[data-borderless="true"] th {
          border: none !important;
          background-color: transparent !important;
          padding: 3px 6px;
          line-height: 1.2;
          vertical-align: top !important;
        }
        /* Preserve any custom cell borders inside borderless tables (decorative underlines under đơn vị, độc lập tự do, etc.) */
        .docx-preview table.docx-table-borderless td[style*="border"],
        .docx-preview table[data-borderless="true"] td[style*="border"],
        .docx-preview table.docx-table-borderless th[style*="border"],
        .docx-preview table[data-borderless="true"] th[style*="border"] {
          /* Inline styles take precedence */
        }

        .docx-preview .kltn-decorative-line {
          display: inline-block !important;
          border-bottom: 1.5px solid #000000 !important;
          vertical-align: middle !important;
          margin: 2px auto 0 auto !important;
          height: 0 !important;
          line-height: 0 !important;
        }

        /* Bordered Data tables */
        .docx-preview table.docx-table-bordered,
        .docx-preview table.custom-user-table,
        .docx-preview table:has(tr:first-child > td:nth-child(3)),
        .docx-preview table:has(tr:first-child > th:nth-child(3)),
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) {
          border-collapse: collapse;
          margin: 6px 0;
          border: 1px solid #000000;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13pt;
          line-height: 1.2;
        }
        .docx-preview table.docx-table-bordered th,
        .docx-preview table.custom-user-table th,
        .docx-preview table:has(tr:first-child > td:nth-child(3)) th,
        .docx-preview table:has(tr:first-child > th:nth-child(3)) th,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) th {
          border: 1px solid #000000;
          background-color: #f1f5f9;
          color: #000000;
          font-weight: 700;
          padding: 4px 6px;
          font-size: 13pt;
          font-family: 'Times New Roman', Times, serif;
          text-align: center;
          line-height: 1.2;
        }
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]):not([style*="width"]) {
          width: 100%;
        }
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) {
          border-collapse: collapse;
        }
        .docx-preview table.docx-table-bordered td,
        .docx-preview table.custom-user-table td,
        .docx-preview table:has(tr:first-child > td:nth-child(3)) td,
        .docx-preview table:has(tr:first-child > th:nth-child(3)) td,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) td,
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) th {
          border: 1px solid #000000;
          padding: 4px 6px;
          font-size: 13pt;
          font-family: 'Times New Roman', Times, serif;
          line-height: 1.2;
          vertical-align: top;
          min-width: 38px !important;
          box-sizing: border-box !important;
          word-break: break-word !important;
          overflow-wrap: break-word !important;
        }
        .docx-preview table:not(.docx-table-borderless):not([data-borderless="true"]) tr:hover td {
          background-color: rgba(241, 245, 249, 0.45);
        }
        .docx-preview span[data-cell] { cursor: pointer; display: block; }
        .docx-preview span[data-cell]:hover { background: rgba(14,165,233,0.12); }
        .docx-preview .template-variable-badge:not(.template-variable-badge-image),
        .template-variable-badge:not(.template-variable-badge-image),
        span[data-field-id]:not(.template-variable-badge-image):not(.badge-resize-handle) {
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
          text-indent: 0 !important;
          letter-spacing: -0.01em !important;
          word-spacing: 0 !important;
          line-height: normal !important;
          position: relative !important;
          cursor: grab !important;
          gap: 2.5px !important;
          transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease !important;
        }

        /* Auto-wrap badges inside table cells, strictly preserving whole words */
        td .template-variable-badge:not(.template-variable-badge-image),
        th .template-variable-badge:not(.template-variable-badge-image),
        td span[data-field-id]:not(.template-variable-badge-image),
        th span[data-field-id]:not(.template-variable-badge-image),
        .docx-preview td .template-variable-badge:not(.template-variable-badge-image),
        .docx-preview th .template-variable-badge:not(.template-variable-badge-image),
        .docx-preview td span[data-field-id]:not(.template-variable-badge-image),
        .docx-preview th span[data-field-id]:not(.template-variable-badge-image) {
          display: inline-flex !important;
          flex-direction: row !important;
          flex-wrap: wrap !important;
          align-items: center !important;
          justify-content: center !important;
          width: auto !important;
          max-width: 100% !important;
          min-width: 0 !important;
          height: auto !important;
          min-height: 18px !important;
          max-height: none !important;
          box-sizing: border-box !important;
          white-space: normal !important;
          overflow: visible !important;
          word-break: normal !important;
          overflow-wrap: normal !important;
          text-align: center !important;
          margin: 1px auto !important;
          padding: 1.5px 3.5px !important;
          font-size: 10px !important;
          line-height: 1.2 !important;
          border-radius: 4px !important;
          vertical-align: middle !important;
        }

        td .template-variable-badge:not(.template-variable-badge-image) .badge-text,
        th .template-variable-badge:not(.template-variable-badge-image) .badge-text,
        td span[data-field-id]:not(.template-variable-badge-image) .badge-text,
        th span[data-field-id]:not(.template-variable-badge-image) .badge-text,
        .docx-preview td .template-variable-badge:not(.template-variable-badge-image) .badge-text,
        .docx-preview th .template-variable-badge:not(.template-variable-badge-image) .badge-text {
          display: inline !important;
          max-width: 100% !important;
          width: auto !important;
          white-space: normal !important;
          word-break: normal !important;
          overflow-wrap: normal !important;
          text-align: center !important;
          line-height: 1.2 !important;
          letter-spacing: -0.01em !important;
        }

        td .template-variable-badge:not(.template-variable-badge-image) > span,
        th .template-variable-badge:not(.template-variable-badge-image) > span,
        td span[data-field-id]:not(.template-variable-badge-image) > span,
        th span[data-field-id]:not(.template-variable-badge-image) > span {
          max-width: 100% !important;
          word-break: normal !important;
          overflow-wrap: normal !important;
        }
        .template-variable-badge-image {
          box-sizing: border-box !important;
          user-select: none !important;
          position: relative;
        }
        .badge-resize-handle {
          position: absolute !important;
          right: 0 !important;
          bottom: 0 !important;
          left: auto !important;
          top: auto !important;
          width: 14px !important;
          height: 14px !important;
          cursor: se-resize !important;
          z-index: 30 !important;
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          background-color: #059669 !important;
          color: #ffffff !important;
          border-top-left-radius: 4px !important;
          border-bottom-right-radius: 6px !important;
          border-bottom-left-radius: 0 !important;
          border-top-right-radius: 0 !important;
          padding: 0 !important;
          margin: 0 !important;
          line-height: 1 !important;
          font-size: 8px !important;
          pointer-events: auto !important;
          user-select: none !important;
          box-sizing: border-box !important;
          transition: background-color 0.15s ease !important;
        }
        .badge-resize-handle:hover {
          background-color: #047857 !important;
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
        .docx-preview .template-variable-badge,
        .template-variable-badge,
        span[data-field-id],
        .docx-preview .template-variable-badge *,
        .template-variable-badge *,
        span[data-field-id] * {
          text-indent: 0 !important;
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
        .sig-drop-active-cell {
          outline: 2.5px dashed #059669 !important;
          background-color: rgba(16, 185, 129, 0.08) !important;
          transition: all 0.15s ease-in-out !important;
        }
        .sig-drop-slot-preview {
          display: flex !important;
          align-items: center !important;
          justify-content: center !important;
          border: 2px dashed #10b981 !important;
          background-color: #ecfdf5 !important;
          color: #047857 !important;
          border-radius: 6px !important;
          padding: 8px 12px !important;
          margin: 6px auto !important;
          font-size: 11px !important;
          font-weight: 600 !important;
          box-shadow: 0 1px 3px rgba(16, 185, 129, 0.2) !important;
          pointer-events: none !important;
          animation: wordCaretBlink 0.8s infinite alternate !important;
        }
        @keyframes wordCaretBlink {
          from { opacity: 1; }
          to { opacity: 0.35; }
        }
      `}</style>
    </div>
  );
}
