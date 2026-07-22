import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import mammoth from "mammoth";
import { formTemplateApi } from "@/features/formTemplates/api";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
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
  Save,
  Type,
  Hash,
  Calendar,
  ImageIcon,
  Table as TableIcon,
  Trash2,
  FileText,
  GripVertical,
  Loader2,
  Variable,
  CheckCircle,
} from "lucide-react";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useTemplateEditorStore } from "@/store/templateEditorStore";
import type { VarType, FieldType } from "@/services/formTemplate.types";
import {
  countOccurrencesBefore,
  generateVarKey,
  getSelectionOffsetInParagraph,
} from "@/lib/mammothUtils";
import type {
  TemplateVariable,
  PendingSelection,
} from "@/store/templateEditorStore";

// ─── Type icons ──────────────────────────────────────────────────────────────

const TYPE_CONFIG: Record<
  VarType,
  { icon: typeof Type; label: string; color: string; bg: string }
> = {
  TEXT: {
    icon: Type,
    label: "Văn bản",
    color: "text-blue-600",
    bg: "bg-blue-50 border-blue-200",
  },
  NUMBER: {
    icon: Hash,
    label: "Số",
    color: "text-amber-600",
    bg: "bg-amber-50 border-amber-200",
  },
  DATE: {
    icon: Calendar,
    label: "Ngày tháng",
    color: "text-emerald-600",
    bg: "bg-emerald-50 border-emerald-200",
  },
  IMAGE: {
    icon: ImageIcon,
    label: "Hình ảnh",
    color: "text-pink-600",
    bg: "bg-pink-50 border-pink-200",
  },
  TABLE: {
    icon: TableIcon,
    label: "Bảng dữ liệu",
    color: "text-purple-600",
    bg: "bg-purple-50 border-purple-200",
  },
};

// ─── Sortable Variable Item ─────────────────────────────────────────────────

function SortableVariableItem({
  variable,
  onRemove,
}: {
  variable: TemplateVariable;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition } =
    useSortable({ id: variable.varKey });
  const style = { transform: CSS.Transform.toString(transform), transition };
  const cfg = TYPE_CONFIG[variable.type];
  const Icon = cfg.icon;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`border rounded-lg p-3 text-sm flex items-start justify-between mb-3 shadow-sm z-50 ${cfg.bg}`}
    >
      <div className="flex items-center gap-2">
        <button
          {...attributes}
          {...listeners}
          className="text-gray-400 hover:text-gray-600 cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="w-4 h-4" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 font-medium text-gray-900 mb-1">
            <Icon className={`w-3.5 h-3.5 ${cfg.color} shrink-0`} />
            <span className="font-mono text-xs truncate" title={`\${${variable.varKey}}`}>${`{${variable.varKey}}`}</span>
          </div>
          <p className="text-xs text-gray-600 truncate" title={variable.label}>{variable.label}</p>
          <div className="flex items-center gap-2 mt-1">
            <span
              className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${cfg.color} ${cfg.bg}`}
            >
              {cfg.label}
            </span>
            {variable.required && (
              <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-red-50 text-red-600 border border-red-200">
                Bắt buộc
              </span>
            )}
            {variable.maxLength && (
              <span className="text-[10px] text-gray-500">
                max: {variable.maxLength}
              </span>
            )}
          </div>
        </div>
      </div>
      <button
        onClick={onRemove}
        className="text-gray-400 hover:text-red-500 z-10 relative ml-2 shrink-0"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

// ─── Variable Config Dialog ──────────────────────────────────────────────────

interface VariableConfigDialogProps {
  pending: PendingSelection | null;
  existingKeys: string[];
  onConfirm: (variable: Omit<TemplateVariable, "id" | "orderIndex">) => void;
  onCancel: () => void;
}

function VariableConfigDialog({
  pending,
  existingKeys,
  onConfirm,
  onCancel,
}: VariableConfigDialogProps) {
  const [varKey, setVarKey] = useState("");
  const [label, setLabel] = useState("");
  const [type, setType] = useState<VarType>("TEXT");
  const [required, setRequired] = useState(true);
  const [maxLength, setMaxLength] = useState<string>("");
  const [tableColumnsJson, setTableColumnsJson] = useState("");
  const [replaceOriginal, setReplaceOriginal] = useState(false);

  // Reset form when a new selection opens the dialog
  useEffect(() => {
    if (pending) {
      const selectedText = pending.selectedText.trim();
      const autoKey = generateVarKey(selectedText);
      setVarKey(autoKey);
      setType("TEXT");
      setRequired(true);
      setMaxLength("");
      setTableColumnsJson("");
      // Smart default: If the selected text is mostly symbols/dots (e.g. "....", "___"), default to REPLACE.
      const isOnlySymbols = /^[^a-zA-Z0-9\u00C0-\u1EF9]+$/.test(selectedText);
      setReplaceOriginal(isOnlySymbols);
      
      setLabel(isOnlySymbols ? "" : selectedText);
    }
  }, [pending]);

  const handleConfirm = () => {
    if (!varKey.trim()) {
      toast.error("Vui lòng nhập mã biến (var key)");
      return;
    }
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(varKey)) {
      toast.error(
        "Mã biến chỉ chấp nhận chữ cái, số và dấu gạch dưới (bắt đầu bằng chữ)"
      );
      return;
    }
    if (!label.trim()) {
      toast.error("Vui lòng nhập nhãn hiển thị");
      return;
    }

    // Check for duplicate varKey
    if (existingKeys.includes(varKey.trim())) {
      toast.error(
        `Mã biến "${varKey}" đã tồn tại. Vui lòng chọn mã khác.`
      );
      return;
    }

    let tableColumns:
      | { key: string; label: string; type: VarType }[]
      | undefined;
    if (type === "TABLE" && tableColumnsJson.trim()) {
      try {
        tableColumns = JSON.parse(tableColumnsJson);
      } catch {
        toast.error("Cấu hình cột bảng không phải JSON hợp lệ");
        return;
      }
    }

    onConfirm({
      varKey: varKey.trim(),
      label: label.trim(),
      type,
      required,
      maxLength: maxLength ? parseInt(maxLength, 10) : undefined,
      tableColumns,
      replaceOriginal,
      occurrenceIndex: pending?.occurrenceIndex,
    });
  };

  return (
    <Dialog open={!!pending} onOpenChange={(open) => !open && onCancel()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-[#21409A]">
            <Variable className="h-5 w-5" />
            Tạo biến mới
          </DialogTitle>
          <DialogDescription asChild className="w-full overflow-hidden">
            <div>
              Cấu hình biến cho đoạn văn bản:
              <div className="font-semibold text-gray-900 break-all line-clamp-2 mt-1 whitespace-pre-wrap" title={pending?.selectedText}>
                &ldquo;{pending?.selectedText}&rdquo;
              </div>
            </div>
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 w-full overflow-hidden">
          {/* Context preview */}
          <div className="rounded-md bg-gray-50 p-3 text-xs font-mono text-gray-600 border break-all whitespace-pre-wrap max-h-24 overflow-y-auto">
            <span className="text-gray-400">
              ...{pending?.paragraphContextBefore}
            </span>
            <span className="bg-blue-200 text-blue-900 px-1 rounded mx-0.5">
              {pending?.selectedText}
            </span>
            <span className="text-gray-400">
              {pending?.paragraphContextAfter}...
            </span>
          </div>

          {/* Var Key */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">
              Mã biến (Var Key) <span className="text-red-500">*</span>
            </Label>
            <Input
              value={varKey}
              onChange={(e) => setVarKey(e.target.value)}
              placeholder="hoVaTen"
              className="font-mono text-sm"
            />
            <p className="text-[11px] text-gray-400">
              Sẽ xuất hiện trong file docx dưới dạng {"${" + varKey + "}"}
            </p>
          </div>

          {/* Label */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">
              Nhãn hiển thị (Label) <span className="text-red-500">*</span>
            </Label>
            <Input
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="Họ và tên"
            />
          </div>

          {/* Type selector */}
          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Kiểu dữ liệu</Label>
            <Select
              value={type}
              onValueChange={(v) => setType(v as VarType)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(TYPE_CONFIG).map(([key, cfg]) => {
                  const TypeIcon = cfg.icon;
                  return (
                    <SelectItem key={key} value={key}>
                      <span className="flex items-center gap-2">
                        <TypeIcon className={`h-4 w-4 ${cfg.color}`} />
                        {cfg.label}
                      </span>
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
          </div>

          {/* Required toggle */}
          <div className="flex items-center space-x-2">
            <Switch
              checked={required}
              onCheckedChange={setRequired}
              id="required-toggle"
            />
            <Label htmlFor="required-toggle" className="cursor-pointer text-sm font-medium">
              Bắt buộc nhập
            </Label>
          </div>

          {/* Replace original toggle */}
          <div className="flex items-start space-x-2">
            <Switch
              checked={replaceOriginal}
              onCheckedChange={setReplaceOriginal}
              id="replace-original-toggle"
              className="mt-0.5"
            />
            <div className="flex flex-col">
              <Label htmlFor="replace-original-toggle" className="cursor-pointer text-sm font-medium">
                Xóa chữ đã quét (thay thế hoàn toàn)
              </Label>
              <p className="text-[11px] text-gray-500 leading-tight mt-1">
                Bật: xóa chữ gốc (dùng khi quét các dấu ".......").
                Tắt: giữ lại chữ gốc và chèn biến vào bên cạnh.
              </p>
            </div>
          </div>

          {/* MaxLength — only for TEXT */}
          {type === "TEXT" && (
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-gray-600">
                Độ dài tối đa (tùy chọn)
              </Label>
              <Input
                type="number"
                value={maxLength}
                onChange={(e) => setMaxLength(e.target.value)}
                placeholder="Không giới hạn"
                min={1}
              />
              <p className="text-[11px] text-gray-400">
                Chỉ là gợi ý trên form, không giới hạn ở cấp file
              </p>
            </div>
          )}

          {/* Table columns — only for TABLE */}
          {type === "TABLE" && (
            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-gray-600">
                Cấu hình cột (JSON)
              </Label>
              <Input
                value={tableColumnsJson}
                onChange={(e) => setTableColumnsJson(e.target.value)}
                placeholder='[{"key":"hoTen","label":"Họ tên","type":"TEXT"}]'
                className="font-mono text-xs"
              />
              <p className="text-[11px] text-gray-400">
                Mỗi cột cần: key, label, type (TEXT/NUMBER/DATE)
              </p>
            </div>
          )}
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onCancel}>
            Hủy
          </Button>
          <Button
            onClick={handleConfirm}
            className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
          >
            <Save className="h-4 w-4 mr-2" />
            Xác nhận
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function VisualTemplateEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const containerRef = useRef<HTMLDivElement>(null);

  const [isLoadingDoc, setIsLoadingDoc] = useState(true);
  const [selectionRange, setSelectionRange] = useState<Range | null>(null);
  const isSavedRef = useRef(false);

  // Zustand store
  const {
    variables,
    pendingSelection,
    addPendingVariable,
    clearPendingSelection,
    setVariables,
    addVariable,
    removeVariable,
    reorderVariables,
    reset,
  } = useTemplateEditorStore();

  // Reset store on unmount to prevent state leakage to other templates
  useEffect(() => {
    return () => {
      reset();
    };
  }, [reset]);

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  // ─── Fetch template detail ─────────────────────────────────────────────────

  const { data: templateRes, isLoading } = useQuery({
    queryKey: ["templates", "detail", id],
    queryFn: () => formTemplateApi.getById(id!),
    enabled: !!id,
  });
  const template = templateRes?.data?.result;

  // ─── Load existing fields as variables (for re-editing) ────────────────────

  useEffect(() => {
    if (template?.fields) {
      let existingVars: TemplateVariable[] = template.fields.map((f) => ({
        id: f.id,
        varKey: f.fieldKey,
        label: f.label,
        type: (["TEXT", "NUMBER", "DATE", "IMAGE", "TABLE"].includes(f.fieldType)
          ? f.fieldType
          : "TEXT") as VarType,
        required: f.required,
        maxLength: f.maxLength,
        orderIndex: f.orderIndex,
        tableColumns: f.tableColumns
          ? JSON.parse(f.tableColumns)
          : undefined,
      }));

      // Check local storage for drafts
      const draft = localStorage.getItem(`templateDraft_${id}`);
      if (draft) {
        try {
          const parsedDraft = JSON.parse(draft);
          if (parsedDraft && parsedDraft.length > 0) {
            if (window.confirm("Bạn có một bản nháp chưa lưu cho biểu mẫu này. Bạn có muốn khôi phục không?")) {
              existingVars = parsedDraft;
            } else {
              localStorage.removeItem(`templateDraft_${id}`);
            }
          }
        } catch {
          localStorage.removeItem(`templateDraft_${id}`);
        }
      }
      
      setVariables(existingVars);
    }
  }, [template, id, setVariables]);

  // Auto-save to LocalStorage whenever variables change
  useEffect(() => {
    if (variables && variables.length > 0 && !isSavedRef.current) {
      localStorage.setItem(`templateDraft_${id}`, JSON.stringify(variables));
    }
  }, [variables, id]);

  // ─── Render docx as HTML using mammoth.js ──────────────────────────────────

  useEffect(() => {
    if (!id) return;
    setIsLoadingDoc(true);

    formTemplateApi
      .download(id)
      .then((res) => {
        return res.data.arrayBuffer();
      })
      .then((buffer: ArrayBuffer) => {
        return mammoth.convertToHtml({ arrayBuffer: buffer });
      })
      .then((result) => {
        if (containerRef.current) {
          if (!result.value || result.value.trim() === "") {
            containerRef.current.innerHTML = `<div class="p-8 text-center text-amber-600 bg-amber-50 rounded-lg border border-amber-200">
              <h3 class="font-bold mb-2">Tài liệu không có nội dung văn bản</h3>
              <p>Mammoth.js không thể trích xuất được chữ từ file DOCX này. Điều này thường xảy ra nếu:</p>
              <ul class="text-left list-disc list-inside mt-2 space-y-1 text-sm">
                <li>Văn bản được đặt bên trong <b>Text Box</b> (Hộp văn bản) hoặc các khối hình khối (Shapes).</li>
                <li>Tài liệu là một bức ảnh hoặc file PDF được đổi đuôi sang .docx.</li>
                <li>Tài liệu thực sự trống.</li>
              </ul>
              <p class="mt-4 text-sm font-semibold">Vui lòng thiết kế lại biểu mẫu bằng cách gõ văn bản thông thường (hoặc dùng Bảng - Table) thay vì dùng Text Box.</p>
            </div>`;
          } else {
            containerRef.current.innerHTML = result.value;
          }
        }
        if (result.messages.length > 0) {
          console.warn("Mammoth warnings:", result.messages);
        }
        setIsLoadingDoc(false);
      })
      .catch((err) => {
        console.error("Failed to render docx:", err);
        toast.error("Không thể đọc file Word");
        setIsLoadingDoc(false);
      });
  }, [id]);

  // ─── DOM Token Reconstruction ────────────────────────────────────────────────
  
  useEffect(() => {
    if (isLoadingDoc || !containerRef.current || variables.length === 0) return;

    // Helper to escape regex special characters
    const escapeRegExp = (string: string) => string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

    let modified = true;
    while (modified) {
      modified = false;
      
      const walk = document.createTreeWalker(
        containerRef.current,
        NodeFilter.SHOW_TEXT,
        null
      );
      
      let node: Node | null;
      while ((node = walk.nextNode())) {
        const textNode = node as Text;
        const parentNode = textNode.parentNode as HTMLElement;
        
        if (parentNode?.nodeName === "SPAN" && parentNode.dataset.badge) {
          continue; // already processed
        }

        let found = false;
        for (const v of variables) {
          const tokenSpaced = ` [${v.varKey}]`;
          const tokenUnspaced = `[${v.varKey}]`;
          
          let index = textNode.textContent?.indexOf(tokenSpaced);
          let matchStr = tokenSpaced;
          
          if (index === undefined || index === -1) {
            index = textNode.textContent?.indexOf(tokenUnspaced);
            matchStr = tokenUnspaced;
          }

          if (index !== undefined && index > -1) {
            // Found a token, let's wrap it and attach the badge
            const range = document.createRange();
            range.setStart(textNode, index);
            range.setEnd(textNode, index + matchStr.length);

            const badge = document.createElement("span");
            badge.style.display = "inline-block";
            badge.style.alignItems = "center";
            badge.style.justifyContent = "center";
            badge.style.background = "#eef2ff";
            badge.style.color = "#21409A";
            badge.style.fontSize = "0.75em";
            badge.style.fontWeight = "bold";
            badge.style.padding = "2px 6px";
            badge.style.borderRadius = "4px";
            badge.style.border = "1px solid #c7d2fe";
            badge.style.cursor = "move"; 
            badge.textContent = matchStr.trim();
            badge.contentEditable = "false";
            badge.title = v.label;
            badge.dataset.badge = v.varKey;
            
            if (v.type === "IMAGE") {
               badge.style.resize = "both";
               badge.style.overflow = "hidden";
               badge.style.minWidth = "100px";
               badge.style.minHeight = "40px";
            }

            badge.style.position = "absolute";
            badge.style.zIndex = "50";
            badge.style.left = "0px";
            badge.style.top = "-24px";
            badge.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";

            badge.addEventListener("mousedown", (e) => {
              if (v.type === "IMAGE") {
                const rect = badge.getBoundingClientRect();
                if (e.clientX >= rect.right - 16 && e.clientY >= rect.bottom - 16) {
                  return; 
                }
              }
              e.preventDefault();
              e.stopPropagation();
              const startX = e.clientX;
              const startY = e.clientY;
              const initialLeft = parseInt(badge.style.left || "0", 10) || 0;
              const initialTop = parseInt(badge.style.top || "0", 10) || 0;
              const onMouseMove = (moveEvent: MouseEvent) => {
                const dx = moveEvent.clientX - startX;
                const dy = moveEvent.clientY - startY;
                badge.style.left = `${initialLeft + dx}px`;
                badge.style.top = `${initialTop + dy}px`;
              };
              const onMouseUp = () => {
                document.removeEventListener("mousemove", onMouseMove);
                document.removeEventListener("mouseup", onMouseUp);
              };
              document.addEventListener("mousemove", onMouseMove);
              document.addEventListener("mouseup", onMouseUp);
            });

            // Replace the token with just the badge
            const wrapper = document.createElement("span");
            wrapper.style.position = "relative";
            wrapper.dataset.token = v.varKey;
            
            wrapper.appendChild(badge);

            range.deleteContents();
            range.insertNode(wrapper);

            modified = true;
            found = true;
            break;
          }
        }
        if (found) break; // break out of textNodes loop and restart TreeWalker
      }
    }
  }, [variables, isLoadingDoc]);

  // ─── Handle text selection ─────────────────────────────────────────────────

  const handleMouseUp = useCallback(
    (e: React.MouseEvent) => {
      if ((e.target as HTMLElement).closest("[role=dialog]")) return;

      const selection = window.getSelection();
      if (!selection || selection.isCollapsed || !containerRef.current) return;

      const selectedText = selection.toString().trim();
      if (!selectedText || selectedText.length < 1) return;

      const range = selection.getRangeAt(0);
      const paragraphEl =
        range.startContainer.parentElement?.closest("p") ??
        range.startContainer.parentElement;
      const paragraphText = paragraphEl?.textContent ?? "";

      if (!paragraphText) return;

      const rangeStartNodeText = range.startContainer.textContent ?? "";
      const selectionOffset = getSelectionOffsetInParagraph(
        paragraphText,
        selectedText,
        range.startOffset,
        rangeStartNodeText
      );

      const before = paragraphText.slice(
        Math.max(0, selectionOffset - 40),
        selectionOffset
      );
      const afterStart = selectionOffset + selectedText.length;
      const after = paragraphText.slice(afterStart, afterStart + 40);

      const fullDocText = containerRef.current.textContent ?? "";
      const occurrenceIndex = countOccurrencesBefore(
        fullDocText,
        paragraphText,
        selectedText,
        selectionOffset
      );

      setSelectionRange(range.cloneRange());

      addPendingVariable({
        selectedText,
        paragraphContextBefore: before,
        paragraphContextAfter: after,
        occurrenceIndex,
      });
    },
    [addPendingVariable]
  );

  // ─── Confirm variable creation (LOCAL only — no API call) ──────────────────

  const handleVariableConfirm = (
    varConfig: Omit<TemplateVariable, "id" | "orderIndex">
  ) => {
    if (!pendingSelection) return;

    // Create the variable locally
    const newVariable: TemplateVariable = {
      ...varConfig,
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      orderIndex: variables.length,
      originalText: pendingSelection.selectedText,
      paragraphContextBefore: pendingSelection.paragraphContextBefore,
      paragraphContextAfter: pendingSelection.paragraphContextAfter,
    };

    addVariable(newVariable);

    // Visual feedback: replace selected text with the token
    if (selectionRange) {
      try {
        const textToInsert = ` [${newVariable.varKey}]`;
        const textNode = document.createTextNode(textToInsert);
        if (newVariable.replaceOriginal) {
          selectionRange.deleteContents();
        } else {
          selectionRange.collapse(false); // Move to the end of the selection if not replacing
        }
        
        selectionRange.insertNode(textNode);

        setSelectionRange(null);
        window.getSelection()?.removeAllRanges();
      } catch (err) {
        console.error("Error inserting token:", err);
      }
    }

    toast.success(`Đã thêm biến \${${newVariable.varKey}}`);
    clearPendingSelection();
    setSelectionRange(null);
    window.getSelection()?.removeAllRanges();
  };

  // ─── Delete variable (LOCAL only) ──────────────────────────────────────────

  const handleRemoveVariable = (varKey: string) => {
    const variable = variables.find(v => v.varKey === varKey);
    removeVariable(varKey);
    
    // Cleanup DOM visually
    if (containerRef.current && variable) {
      const badges = containerRef.current.querySelectorAll(`span[data-badge="${varKey}"]`);
      badges.forEach(badge => {
         const wrapper = badge.closest('span[data-token]');
         if (wrapper) {
             if (variable.replaceOriginal && variable.originalText) {
                 const textNode = document.createTextNode(variable.originalText);
                 wrapper.parentNode?.replaceChild(textNode, wrapper);
             } else {
                 wrapper.remove(); // Just remove the appended token
             }
         } else {
             badge.remove();
         }
      });
    }

    toast.success(`Đã xóa biến ${varKey}`);
  };

  // ─── DnD reorder ──────────────────────────────────────────────────────────

  const handleDragEnd = (event: {
    active: { id: string | number };
    over: { id: string | number } | null;
  }) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = variables.findIndex(
      (v) => v.varKey === String(active.id)
    );
    const newIndex = variables.findIndex(
      (v) => v.varKey === String(over.id)
    );

    if (oldIndex !== -1 && newIndex !== -1) {
      reorderVariables(oldIndex, newIndex);
    }
  };

  // ─── Save variables to backend ─────────────────────────────────

  const saveMutation = useMutation({
    mutationFn: async ({ active }: { active: boolean }) => {
      // Build visual replacements
      const requests = variables.map((v) => ({
        originalText: v.originalText || v.label,
        fieldKey: v.varKey,
        type: (v.type === "TABLE" ? "TABLE" : "TEXT") as
          | "TEXT"
          | "TABLE"
          | "REPEATING",
        replaceOriginal: v.replaceOriginal,
        occurrenceIndex: v.occurrenceIndex,
        contextBefore: v.paragraphContextBefore,
        contextAfter: v.paragraphContextAfter,
      }));
      
      // Apply visual replacements
      await formTemplateApi.applyVisualEditor(id!, requests);

      // Save field configs
      const fields = variables.map((v, i) => {
        let optionsObj: any = undefined;
        if (v.type === "IMAGE") {
          const badge = document.querySelector(`span[data-badge="${v.varKey}"]`) as HTMLElement;
          if (badge) {
            optionsObj = { width: badge.offsetWidth, height: badge.offsetHeight };
          }
        }

        return {
          fieldKey: v.varKey,
          label: v.label,
          fieldType: v.type as FieldType,
          required: v.required,
          orderIndex: i,
          tableColumns: v.tableColumns
            ? JSON.stringify(v.tableColumns)
            : undefined,
          options: optionsObj ? JSON.stringify(optionsObj) : undefined,
        };
      });

      await formTemplateApi.configureFields(id!, fields);
      
      if (active) {
        await formTemplateApi.activate(id!);
      }
      
      return active;
    },
    onSuccess: (isActive) => {
      isSavedRef.current = true;
      // Clear local storage draft upon success
      localStorage.removeItem(`templateDraft_${id}`);
      
      toast.success(isActive ? "Đã lưu và kích hoạt biểu mẫu!" : "Đã lưu bản nháp thành công!");
      qc.invalidateQueries({ queryKey: ["templates"] });
      qc.invalidateQueries({ queryKey: ["formTemplates"] });
      // Navigate and pass state
      navigate("/templates", { state: { selectedRoundId: template?.innovationRoundId } });
    },
    onError: () => toast.error("Lỗi khi lưu biểu mẫu"),
  });

  // ─── Loading state ────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-[#21409A]" />
      </div>
    );
  }

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="flex flex-col h-[calc(100vh-4rem)]">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Cấu Hình Mẫu Biểu Sáng Kiến
            </h1>
            <p className="text-sm text-gray-500">{template?.name}</p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 text-slate-700 text-xs p-3 rounded-lg flex flex-col gap-1.5 shadow-sm">
          <p className="font-semibold text-slate-900 flex items-center gap-1 mb-0.5">
            💡 Hướng dẫn:
          </p>
          <p className="flex items-center">
            <span className="bg-blue-100 text-blue-700 font-medium px-1.5 py-0.5 rounded mr-2 border border-blue-200">
              Bôi đen chữ
            </span>
            chọn đoạn văn bản → tạo biến
          </p>
          <p className="flex items-center text-gray-500">
            Hệ thống sẽ thay thế đoạn chữ bằng token {`\${tên_biến}`} trong
            file .docx
          </p>
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left Side: Document Viewer */}
        <div className="flex-1 bg-gray-100 overflow-y-auto p-8 relative">
          {isLoadingDoc && (
            <div className="absolute inset-0 bg-white/80 z-10 flex flex-col items-center justify-center">
              <Loader2 className="h-8 w-8 animate-spin text-[#21409A] mb-2" />
              <p className="text-sm text-gray-500">
                Đang tải tài liệu gốc...
              </p>
            </div>
          )}

          <div
            ref={containerRef}
            onMouseUp={handleMouseUp}
            className="mx-auto min-h-full max-w-[900px] bg-white rounded-lg border border-gray-200 p-12 shadow-sm select-text document-preview"
          />
        </div>

        {/* Right Side: Variables Sidebar */}
        <div className="w-80 bg-white border-l flex flex-col shrink-0">
          <div className="p-4 border-b flex items-center justify-between">
            <h2 className="font-semibold flex items-center gap-2">
              Danh sách biến
              <span className="bg-blue-100 text-blue-700 text-xs px-2 py-0.5 rounded-full">
                {variables.length}
              </span>
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <p className="text-xs text-gray-500 mb-4 px-1">
              Kéo thả để sắp xếp thứ tự hiển thị trên Form nhập liệu.
            </p>
            {variables.length === 0 ? (
              <div className="text-center text-gray-400 mt-10">
                <FileText className="mx-auto h-8 w-8 mb-2 opacity-50" />
                <p className="text-sm">
                  Bôi đen văn bản trong tài liệu để tạo biến mới.
                </p>
              </div>
            ) : (
              <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
              >
                <SortableContext
                  items={variables.map((v) => v.varKey)}
                  strategy={verticalListSortingStrategy}
                >
                  {variables.map((v) => (
                    <SortableVariableItem
                      key={v.varKey}
                      variable={v}
                      onRemove={() => handleRemoveVariable(v.varKey)}
                    />
                  ))}
                </SortableContext>
              </DndContext>
            )}
          </div>

          <div className="p-4 border-t bg-gray-50 shrink-0">
            <div className="flex flex-col gap-3">
          <Button
            onClick={() => saveMutation.mutate({ active: false })}
            disabled={saveMutation.isPending || variables.length === 0}
            variant="outline"
            className="border-[#21409A] text-[#21409A] hover:bg-[#eef2ff]"
          >
            {saveMutation.isPending && saveMutation.variables?.active === false ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Save className="h-4 w-4 mr-2" />
            )}
            Lưu bản nháp
          </Button>
          <Button
            onClick={() => saveMutation.mutate({ active: true })}
            disabled={saveMutation.isPending || variables.length === 0}
            className="bg-[#21409A] text-white hover:bg-[#21409A]/90"
          >
            {saveMutation.isPending && saveMutation.variables?.active === true ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <CheckCircle className="h-4 w-4 mr-2" />
            )}
            Lưu & Kích hoạt
          </Button>
        </div>
          </div>
        </div>
      </div>

      {/* Variable Config Dialog */}
      <VariableConfigDialog
        pending={pendingSelection}
        existingKeys={variables.map((v) => v.varKey)}
        onConfirm={handleVariableConfirm}
        onCancel={() => {
          clearPendingSelection();
          setSelectionRange(null);
          window.getSelection()?.removeAllRanges();
        }}
      />

      {/* Document preview styles */}
      <style>{`
        .document-preview table {
          width: 100%;
          border-collapse: collapse;
          margin-bottom: 1em;
        }
        .document-preview table,
        .document-preview th,
        .document-preview td {
          border: 1px solid #d1d5db;
        }
        .document-preview th {
          background: #f9fafb;
          font-weight: 600;
        }
        .document-preview td,
        .document-preview th {
          padding: 6px 10px;
        }
        .document-preview p {
          margin-bottom: 0.5em;
          line-height: 1.6;
        }
        .document-preview img {
          max-width: 100%;
          height: auto;
        }
        ::selection {
          background: #93c5fd;
          color: #1e3a5f;
        }
      `}</style>
    </div>
  );
}
