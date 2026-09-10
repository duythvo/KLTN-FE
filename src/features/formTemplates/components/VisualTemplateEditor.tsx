import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { formTemplateApi } from "@/features/formTemplates/api";
import { useTemplateEditorStore } from "@/store/templateEditorStore";
import type { TemplateFieldResponse, TemplateFieldDataType } from "@/services/templateField.types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
} from "@/components/ui/dialog";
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
} from "lucide-react";
import { toast } from "sonner";

// ── Types ─────────────────────────────────────────────────────────────────────

interface SelectionMeta {
  selectedText: string;
  paragraphIndex: number;
  runIndex: number;
  startOffset: number;
  endOffset: number;
  tableIndex?: number;
  tableRowIndex?: number;
  isTableCell: boolean;
}

type DataType = TemplateFieldDataType;

const DATA_TYPE_CONFIG: Record<DataType, { icon: typeof Type; label: string; color: string; bg: string }> = {
  TEXT:   { icon: Type,      label: "Văn bản",  color: "text-blue-600",  bg: "bg-blue-50 border-blue-200" },
  NUMBER: { icon: Hash,      label: "Số",        color: "text-amber-600", bg: "bg-amber-50 border-amber-200" },
  DATE:   { icon: Calendar,  label: "Ngày",      color: "text-green-600", bg: "bg-green-50 border-green-200" },
  TABLE:  { icon: TableIcon, label: "Bảng",      color: "text-purple-600",bg: "bg-purple-50 border-purple-200" },
};

// ── Component ─────────────────────────────────────────────────────────────────

export default function TemplateFieldEditor() {
  const { id: templateId } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const previewRef = useRef<HTMLDivElement>(null);

  const { draftFields, setDraftFields, addDraftField, removeDraftField } =
    useTemplateEditorStore();

  const [selectionMeta, setSelectionMeta] = useState<SelectionMeta | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [fieldKey, setFieldKey] = useState("");
  const [fieldLabel, setFieldLabel] = useState("");
  const [dataType, setDataType] = useState<DataType>("TEXT");
  const [tableColumns, setTableColumns] = useState("");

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
    if (savedFields) setDraftFields(savedFields);
  }, [savedFields, setDraftFields]);

  // ── Mutations ─────────────────────────────────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: (req: Parameters<typeof formTemplateApi.saveRunField>[1]) =>
      formTemplateApi.saveRunField(templateId!, req).then((r) => r.data.result),
    onSuccess: (saved) => {
      addDraftField(saved);
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      toast.success(`Đã đánh dấu trường "${saved.label}"`);
      setDialogOpen(false);
      resetDialogState();
      highlightSavedSpan(saved);
    },
    onError: (err: Error) => toast.error(err.message || "Không thể lưu trường"),
  });

  const deleteMutation = useMutation({
    mutationFn: (fieldId: string) =>
      formTemplateApi.deleteRunField(templateId!, fieldId),
    onSuccess: (_, fieldId) => {
      removeDraftField(fieldId);
      queryClient.invalidateQueries({ queryKey: ["run-fields", templateId] });
      toast.success("Đã xóa trường");
    },
    onError: () => toast.error("Xóa trường thất bại"),
  });

  const activateMutation = useMutation({
    mutationFn: () => formTemplateApi.activate(templateId!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["template", templateId] });
      toast.success("Template đã được kích hoạt");
      navigate("/templates");
    },
    onError: () => toast.error("Kích hoạt thất bại"),
  });

  // ── Selection handling ────────────────────────────────────────────────────

  const handleMouseUp = useCallback(() => {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !previewRef.current) return;

    const selectedText = selection.toString().trim();
    if (!selectedText) return;

    const range = selection.getRangeAt(0);

    // TABLE cell selection
    const anchorNode = selection.anchorNode;
    const parentEl = anchorNode instanceof Element ? anchorNode : anchorNode?.parentElement;
    const anchorCell = parentEl?.closest("[data-cell]") as HTMLElement | null;
    if (anchorCell) {
      const tIdx = parseInt(anchorCell.getAttribute("data-t") || "-1");
      const rowIdx = parseInt(anchorCell.getAttribute("data-row") || "-1");
      if (tIdx >= 0 && rowIdx >= 0) {
        setSelectionMeta({
          selectedText: anchorCell.closest("tr")?.innerText || selectedText,
          paragraphIndex: -1,
          runIndex: -1,
          startOffset: 0,
          endOffset: 0,
          tableIndex: tIdx,
          tableRowIndex: rowIdx,
          isTableCell: true,
        });
        setDataType("TABLE");
        setDialogOpen(true);
        selection.removeAllRanges();
        return;
      }
    }

    // Paragraph selection
    const anchorSpan = parentEl?.closest("[data-r]") as HTMLElement | null;
    const anchorPara = parentEl?.closest("[data-p]") as HTMLElement | null;

    let pIdx = -1;
    let rIdx = 0;
    let startOffset = 0;
    let endOffset = selectedText.length;

    if (anchorSpan) {
      pIdx = parseInt(anchorSpan.getAttribute("data-p") || "-1");
      rIdx = parseInt(anchorSpan.getAttribute("data-r") || "0");
      const spanText = anchorSpan.textContent || "";
      startOffset = Math.min(range.startOffset, spanText.length);
      endOffset = Math.max(range.endOffset, startOffset + selectedText.length);
      if (endOffset > spanText.length) {
        endOffset = spanText.length;
      }
    } else if (anchorPara) {
      pIdx = parseInt(anchorPara.getAttribute("data-p") || "-1");
    }

    if (pIdx < 0) {
      const containerP = (range.commonAncestorContainer instanceof Element
        ? range.commonAncestorContainer
        : range.commonAncestorContainer?.parentElement
      )?.closest("[data-p]");
      if (containerP) {
        pIdx = parseInt(containerP.getAttribute("data-p") || "0");
      } else {
        pIdx = 0;
      }
    }

    setSelectionMeta({
      selectedText,
      paragraphIndex: pIdx,
      runIndex: rIdx,
      startOffset,
      endOffset: Math.max(startOffset + 1, endOffset),
      isTableCell: false,
    });

    const autoKey = selectedText
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/[^a-z0-9]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 30);

    setFieldKey(autoKey || "field_key");
    setFieldLabel(selectedText);
    setDataType("TEXT");
    setDialogOpen(true);
    selection.removeAllRanges();
  }, []);


  // ── Highlight saved fields in preview ────────────────────────────────────

  const highlightSavedSpan = (field: TemplateFieldResponse) => {
    if (!previewRef.current) return;
    if (field.paragraphIndex >= 0) {
      const span = previewRef.current.querySelector(
        `[data-p="${field.paragraphIndex}"][data-r="${field.runIndex}"]`
      ) as HTMLElement | null;
      if (span) {
        span.className = "template-badge-container inline-inline font-mono";
        span.innerHTML = `<span class="inline-flex items-baseline bg-blue-100 text-blue-900 border border-blue-300 rounded px-1.5 py-0.5 text-sm font-semibold font-mono shadow-sm mx-0.5" title="${field.label}">
          \${${field.fieldKey}}<sup class="text-[10px] text-blue-600 font-normal font-sans ml-0.5">${field.fieldKey}</sup>
        </span>`;
      }
    } else if (field.tableIndex !== undefined && field.tableIndex >= 0) {
      const row = previewRef.current.querySelector(
        `[data-t="${field.tableIndex}"][data-row="${field.tableRowIndex}"]`
      ) as HTMLElement | null;
      if (row) {
        row.style.backgroundColor = "rgba(147, 51, 234, 0.12)";
        row.style.outline = "2px dashed #9333ea";
        row.title = `[TABLE] ${field.label}`;
      }
    }
  };

  // Re-apply highlights when preview HTML or saved fields change
  useEffect(() => {
    if (!previewRef.current || !draftFields.length) return;
    draftFields.forEach(highlightSavedSpan);
  }, [previewHtml, draftFields]);


  // ── Dialog submit ─────────────────────────────────────────────────────────

  const handleSaveField = () => {
    if (!selectionMeta) return;
    if (!fieldKey.trim() || !fieldLabel.trim()) {
      toast.error("Vui lòng nhập field key và nhãn");
      return;
    }

    const req = selectionMeta.isTableCell
      ? {
          fieldKey: fieldKey.trim(),
          label: fieldLabel.trim(),
          dataType: "TABLE" as DataType,
          paragraphIndex: -1,
          runIndex: -1,
          startOffset: 0,
          endOffset: 0,
          tableIndex: selectionMeta.tableIndex,
          tableRowIndex: selectionMeta.tableRowIndex,
          tableColumns: tableColumns || undefined,
        }
      : {
          fieldKey: fieldKey.trim(),
          label: fieldLabel.trim(),
          dataType,
          paragraphIndex: selectionMeta.paragraphIndex,
          runIndex: selectionMeta.runIndex,
          startOffset: selectionMeta.startOffset,
          endOffset: selectionMeta.endOffset,
        };

    saveMutation.mutate(req);
  };

  const resetDialogState = () => {
    setFieldKey("");
    setFieldLabel("");
    setDataType("TEXT");
    setTableColumns("");
    setSelectionMeta(null);
  };

  // ── Render ────────────────────────────────────────────────────────────────

  const isActive = templateData?.status === "ACTIVE";

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate("/templates")}
              className="flex items-center gap-1.5 text-gray-500 hover:text-gray-800 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="text-sm">Quay lại</span>
            </button>
            <div className="h-4 w-px bg-gray-300" />
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-indigo-600" />
              <span className="font-semibold text-gray-800">
                {templateData?.name || "Đang tải..."}
              </span>
              {isActive && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">
                  <CheckCircle className="h-3 w-3" /> Đã kích hoạt
                </span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-500">
              {draftFields.length} trường đã đánh dấu
            </span>
            {!isActive && (
              <Button
                size="sm"
                className="bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
                onClick={() => activateMutation.mutate()}
                disabled={activateMutation.isPending || draftFields.length === 0}
              >
                {activateMutation.isPending ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Zap className="h-3.5 w-3.5" />
                )}
                Kích hoạt
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Instruction banner */}
      <div className="bg-indigo-50 border-b border-indigo-100">
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center gap-2 text-sm text-indigo-700">
          <MousePointer2 className="h-4 w-4 flex-shrink-0" />
          <span>
            <strong>Bôi đen văn bản</strong> trong bản xem trước để đánh dấu trường động.
            Với bảng biểu, nhấp vào ô trong hàng mẫu.
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-[1fr_320px] gap-6">
        {/* Preview panel */}
        <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="bg-gray-50 border-b border-gray-200 px-4 py-2.5 flex items-center gap-2">
            <FileText className="h-4 w-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-600">Nội dung template</span>
          </div>
          <div className="p-6 overflow-auto max-h-[calc(100vh-220px)]">
            {previewLoading ? (
              <div className="flex items-center justify-center py-16">
                <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
              </div>
            ) : previewHtml ? (
              <div
                ref={previewRef}
                className="docx-preview prose prose-sm max-w-none select-text"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
                onMouseUp={handleMouseUp}
              />
            ) : (
              <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                <FileText className="h-10 w-10 mb-2" />
                <p className="text-sm">Không thể tải bản xem trước</p>
              </div>
            )}
          </div>
        </div>

        {/* Fields panel */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="bg-gray-50 border-b border-gray-200 px-4 py-2.5">
              <span className="text-sm font-medium text-gray-600">Trường đã đánh dấu</span>
            </div>
            <div className="divide-y divide-gray-100 max-h-[calc(100vh-260px)] overflow-auto">
              {draftFields.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-10 text-gray-400">
                  <MousePointer2 className="h-7 w-7 mb-2" />
                  <p className="text-sm text-center px-4">
                    Chưa có trường nào. Bôi đen văn bản để bắt đầu.
                  </p>
                </div>
              ) : (
                draftFields.map((field) => {
                  const cfg = DATA_TYPE_CONFIG[field.dataType];
                  const Icon = cfg.icon;
                  return (
                    <div
                      key={field.id}
                      className="flex items-start gap-3 px-4 py-3 hover:bg-gray-50 transition-colors group"
                    >
                      <div className={`mt-0.5 p-1.5 rounded-md border ${cfg.bg}`}>
                        <Icon className={`h-3.5 w-3.5 ${cfg.color}`} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-gray-800 truncate">{field.label}</p>
                        <p className="text-xs text-gray-400 font-mono truncate">{"{" + "{" + field.fieldKey + "}}"}</p>
                        <p className="text-xs text-gray-400">{cfg.label}</p>
                      </div>
                      <button
                        onClick={() => deleteMutation.mutate(field.id)}
                        disabled={deleteMutation.isPending}
                        className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-red-50 text-red-400 hover:text-red-600 transition-all"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Field creation dialog */}
      <Dialog open={dialogOpen} onOpenChange={(o) => { if (!o) { setDialogOpen(false); resetDialogState(); } }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Đánh dấu trường động</DialogTitle>
            <DialogDescription>
              {selectionMeta?.isTableCell
                ? "Đánh dấu hàng bảng này là trường TABLE (dữ liệu lặp)"
                : `Văn bản được chọn: "${selectionMeta?.selectedText?.slice(0, 40)}${(selectionMeta?.selectedText?.length || 0) > 40 ? "..." : ""}"`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="fe-field-key">Field Key</Label>
              <Input
                id="fe-field-key"
                placeholder="vd: hoTen, namSinh"
                value={fieldKey}
                onChange={(e) => setFieldKey(e.target.value.replace(/\s+/g, "_"))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="fe-field-label">Nhãn hiển thị</Label>
              <Input
                id="fe-field-label"
                placeholder="vd: Họ và tên"
                value={fieldLabel}
                onChange={(e) => setFieldLabel(e.target.value)}
              />
            </div>
            {!selectionMeta?.isTableCell && (
              <div className="space-y-1.5">
                <Label>Loại dữ liệu</Label>
                <Select value={dataType} onValueChange={(v) => setDataType(v as DataType)}>
                  <SelectTrigger id="fe-data-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.entries(DATA_TYPE_CONFIG) as [DataType, typeof DATA_TYPE_CONFIG[DataType]][]).map(([key, cfg]) => {
                      const Icon = cfg.icon;
                      return (
                        <SelectItem key={key} value={key}>
                          <div className="flex items-center gap-2">
                            <Icon className={`h-3.5 w-3.5 ${cfg.color}`} />
                            {cfg.label}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>
            )}
            {(selectionMeta?.isTableCell || dataType === "TABLE") && (
              <div className="space-y-1.5">
                <Label htmlFor="fe-table-cols">Cột bảng (JSON, tuỳ chọn)</Label>
                <Input
                  id="fe-table-cols"
                  placeholder='[{"key":"ten","label":"Họ tên"}]'
                  value={tableColumns}
                  onChange={(e) => setTableColumns(e.target.value)}
                />
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => { setDialogOpen(false); resetDialogState(); }}>
              Hủy
            </Button>
            <Button
              onClick={handleSaveField}
              disabled={saveMutation.isPending}
              className="bg-indigo-600 hover:bg-indigo-700 text-white"
            >
              {saveMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              ) : null}
              Lưu trường
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Preview styles */}
      <style>{`
        .docx-preview p.docx-para { margin-bottom: 0.6em; line-height: 1.7; }
        .docx-preview span[data-r] { cursor: text; border-radius: 2px; }
        .docx-preview span[data-r]:hover { background: rgba(99,102,241,0.08); }
        .docx-preview table.docx-table { border-collapse: collapse; width: 100%; margin: 1em 0; }
        .docx-preview table.docx-table td { border: 1px solid #d1d5db; padding: 6px 10px; font-size: 0.875rem; }
        .docx-preview span[data-cell] { cursor: pointer; display: block; }
        .docx-preview span[data-cell]:hover { background: rgba(139,92,246,0.1); }
      `}</style>
    </div>
  );
}
