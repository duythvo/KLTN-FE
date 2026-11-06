import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import mammoth from "mammoth";
import { formTemplateApi } from "@/features/formTemplates/api";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  Loader2,
  FileText,
  FileDown,
  Tag,
} from "lucide-react";
import { TemplateTestFormDialog } from "./TemplateTestFormDialog";
import { TemplateEngineDialog } from "./TemplateEngineDialog";
import type { TemplateFieldResponse } from "@/services/templateField.types";

interface TemplatePreviewDialogProps {
  templateId: string;
  isOpen: boolean;
  onClose: () => void;
}

export function TemplatePreviewDialog(props: TemplatePreviewDialogProps) {
  return <TemplateEngineDialog {...props} kind="preview" legacy={<LegacyTemplatePreviewDialog {...props} />} />;
}

function LegacyTemplatePreviewDialog({
  templateId,
  isOpen,
  onClose,
}: TemplatePreviewDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);
  const [showTestForm, setShowTestForm] = useState(false);

  const { data: templateRes } = useQuery({
    queryKey: ["templates", "detail", templateId],
    queryFn: () => formTemplateApi.getById(templateId),
    enabled: !!templateId && isOpen,
  });

  const { data: runFields = [] } = useQuery({
    queryKey: ["run-fields", templateId],
    queryFn: () => formTemplateApi.getRunFields(templateId).then((r) => r.data.result || []),
    enabled: !!templateId && isOpen,
  });

  const templateName = templateRes?.data?.result?.name;

  const [docHtml, setDocHtml] = useState<string | null>(null);

  // 1. Fetch & store document preview HTML
  useEffect(() => {
    if (!isOpen || !templateId) return;

    let isMounted = true;
    setIsLoadingDoc(true);

    formTemplateApi
      .getPreviewRuns(templateId)
      .then((res) => {
        if (isMounted) {
          setDocHtml(res.data);
          setIsLoadingDoc(false);
        }
      })
      .catch(() => {
        return formTemplateApi
          .download(templateId)
          .then((res) => res.data.arrayBuffer())
          .then((buffer: ArrayBuffer) => mammoth.convertToHtml({ arrayBuffer: buffer }))
          .then((result) => {
            if (isMounted) {
              setDocHtml(result.value);
              setIsLoadingDoc(false);
            }
          });
      })
      .catch((err) => {
        console.error("Failed to render docx preview:", err);
        if (isMounted) {
          setDocHtml('<p class="text-red-500 text-center py-4">Không thể tải nội dung xem trước.</p>');
          setIsLoadingDoc(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, templateId]);

  // 2. Render all configured variable badges directly on the document file
  useEffect(() => {
    if (!containerRef.current || !docHtml) return;

    containerRef.current.innerHTML = docHtml;
    if (!runFields.length) return;

    const preview = containerRef.current;
    const allPs = Array.from(preview.querySelectorAll("p, .docx-para"));
    allPs.forEach((p, i) => p.setAttribute("data-p", String(i)));

    // Clean up any previously attached preview badges
    preview.querySelectorAll(".preview-doc-badge").forEach((el) => el.remove());

    runFields.forEach((field: TemplateFieldResponse) => {
      // Find target paragraph or cell
      let targetEl: HTMLElement | null = null;

      if (field.dataType === "TABLE" || typeof field.tableIndex === "number") {
        const tIdx = field.tableIndex ?? 0;
        const rowIdx = field.tableRowIndex ?? 0;
        const row = preview.querySelector(`[data-t="${tIdx}"][data-row="${rowIdx}"]`) as HTMLElement | null;
        if (row) {
          targetEl = (row.querySelector("td, th, [data-cell]") || row) as HTMLElement;
        } else {
          const table = preview.querySelector(`[data-t="${tIdx}"]`) as HTMLElement | null;
          if (table) targetEl = (table.querySelector("td, th, [data-cell]") || table) as HTMLElement;
        }
      }

      if (!targetEl && typeof field.paragraphIndex === "number" && field.paragraphIndex >= 0) {
        const pIdx = Math.min(field.paragraphIndex, Math.max(0, allPs.length - 1));
        targetEl = allPs[pIdx] as HTMLElement;
      }

      if (!targetEl) {
        targetEl = (allPs[0] || preview.firstElementChild || preview) as HTMLElement;
      }

      // Create distinctive visual badge
      const badge = document.createElement("span");
      badge.className = "preview-doc-badge";
      badge.setAttribute("data-preview-badge", field.fieldKey);
      badge.style.display = "inline-flex";
      badge.style.alignItems = "center";
      badge.style.verticalAlign = "middle";
      badge.style.margin = "0 4px";
      badge.style.padding = field.dataType === "IMAGE" ? "4px 8px" : "2px 6px";
      badge.style.borderRadius = "5px";
      badge.style.fontSize = "11px";
      badge.style.fontWeight = "bold";
      badge.style.fontFamily = "monospace";
      badge.style.whiteSpace = "nowrap";
      badge.style.cursor = "default";
      badge.style.userSelect = "none";
      badge.title = `${field.label} [${field.fieldKey}] (${field.dataType})`;

      if (field.dataType === "IMAGE") {
        badge.style.background = "#fff1f2";
        badge.style.color = "#881337";
        badge.style.border = "1.5px dashed #f43f5e";
        badge.innerHTML = `
          <svg class="w-3.5 h-3.5 text-rose-600 mr-1 inline shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"></path></svg>
          [${field.fieldKey}] <sub style="font-size: 9px; opacity: 0.8; font-family: sans-serif; margin-left: 2px;">(Ký số 3x4)</sub>
        `;
      } else if (field.dataType === "NUMBER") {
        badge.style.background = "#fffbeb";
        badge.style.color = "#78350f";
        badge.style.border = "1px solid #f59e0b";
        badge.innerHTML = `# [${field.fieldKey}] <sup style="font-size: 9px; opacity: 0.8; font-family: sans-serif; margin-left: 2px;">${field.label}</sup>`;
      } else if (field.dataType === "DATE") {
        badge.style.background = "#f0fdf4";
        badge.style.color = "#14532d";
        badge.style.border = "1px solid #22c55e";
        badge.innerHTML = `📅 [${field.fieldKey}] <sup style="font-size: 9px; opacity: 0.8; font-family: sans-serif; margin-left: 2px;">${field.label}</sup>`;
      } else if (field.dataType === "TABLE") {
        badge.style.background = "#faf5ff";
        badge.style.color = "#581c87";
        badge.style.border = "1.5px dashed #a855f7";
        badge.innerHTML = `▦ [BẢNG: ${field.fieldKey}] <sup style="font-size: 9px; opacity: 0.8; font-family: sans-serif; margin-left: 2px;">${field.label}</sup>`;
      } else {
        badge.style.background = "#eef2ff";
        badge.style.color = "#1e1b4b";
        badge.style.border = "1px solid #6366f1";
        badge.innerHTML = `[${field.fieldKey}] <sup style="font-size: 9px; opacity: 0.8; font-family: sans-serif; margin-left: 2px;">${field.label}</sup>`;
      }

      // Insert at exact character offset
      const charOffset = field.startOffset ?? 0;
      if (charOffset <= 0) {
        const first = Array.from(targetEl.childNodes).find(
          (n) => !(n instanceof HTMLElement && n.classList.contains("preview-doc-badge"))
        );
        if (first) targetEl.insertBefore(badge, first);
        else targetEl.appendChild(badge);
      } else {
        const walker = document.createTreeWalker(targetEl, NodeFilter.SHOW_TEXT);
        let curr = 0;
        let tNode = walker.nextNode() as Text | null;
        let placed = false;
        while (tNode) {
          const len = tNode.nodeValue?.length || 0;
          if (curr + len >= charOffset) {
            const offsetInNode = Math.max(0, Math.min(charOffset - curr, len));
            if (offsetInNode === len) {
              tNode.parentNode?.insertBefore(badge, tNode.nextSibling);
            } else if (offsetInNode === 0) {
              tNode.parentNode?.insertBefore(badge, tNode);
            } else {
              const second = tNode.splitText(offsetInNode);
              second.parentNode?.insertBefore(badge, second);
            }
            placed = true;
            break;
          }
          curr += len;
          tNode = walker.nextNode() as Text | null;
        }
        if (!placed) targetEl.appendChild(badge);
      }
    });
  }, [docHtml, runFields]);

  return (
    <>
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-5xl max-h-[90vh] flex flex-col p-0 overflow-hidden shadow-2xl">
          {/* Header */}
          <DialogHeader className="px-6 py-3.5 border-b bg-white shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3 pr-6">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-5 w-5 text-[#21409A] shrink-0" />
                <div className="truncate">
                  <DialogTitle className="text-sm sm:text-base font-bold text-gray-900 truncate">
                    Xem trước: {templateName || "Đang tải biểu mẫu..."}
                  </DialogTitle>
                  <p className="text-[11px] text-gray-500 flex items-center gap-1.5 mt-0.5">
                    <span>Đã cấu hình:</span>
                    <strong className="text-indigo-700 font-bold font-mono">
                      {runFields.length} trường biến
                    </strong>
                  </p>
                </div>
              </div>

              {/* Action Button: Thử điền form & Xuất file */}
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  onClick={() => {
                    onClose();
                    navigate(`/templates/${templateId}/test-form`);
                  }}
                  disabled={runFields.length === 0}
                  className="bg-[#21409A] hover:bg-[#1b347d] text-white font-medium text-xs h-8 gap-1.5 shadow-2xs whitespace-nowrap shrink-0 cursor-pointer"
                  title="Mở form thử nghiệm điền dữ liệu"
                >
                  <FileDown className="h-3.5 w-3.5 shrink-0" />
                  Điền & Xuất biểu mẫu
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* Subheader: Danh sách các trường biến trên file */}
          <div className="bg-slate-50 border-b border-gray-200 px-6 py-2 shrink-0">
            <div className="flex items-center gap-2 overflow-x-auto py-1 scrollbar-thin">
              <span className="text-xs font-bold text-gray-700 whitespace-nowrap flex items-center gap-1 shrink-0">
                <Tag className="h-3.5 w-3.5 text-indigo-600" />
                Danh sách biến ({runFields.length}):
              </span>

              {runFields.length === 0 ? (
                <span className="text-xs text-gray-400 italic">
                  Chưa có biến nào được cấu hình trên file này.
                </span>
              ) : (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {runFields.map((field: TemplateFieldResponse) => {
                    const isImg = field.dataType === "IMAGE";
                    const isNum = field.dataType === "NUMBER";
                    const isDate = field.dataType === "DATE";
                    const isTbl = field.dataType === "TABLE";

                    return (
                      <span
                        key={field.id}
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-mono font-medium border shadow-2xs whitespace-nowrap ${
                          isImg
                            ? "bg-rose-50 text-rose-900 border-rose-200"
                            : isNum
                            ? "bg-amber-50 text-amber-900 border-amber-200"
                            : isDate
                            ? "bg-green-50 text-green-900 border-green-200"
                            : isTbl
                            ? "bg-purple-50 text-purple-900 border-purple-200"
                            : "bg-indigo-50 text-indigo-900 border-indigo-200"
                        }`}
                        title={`${field.label} (${field.dataType})`}
                      >
                        <strong className="font-bold">[{field.fieldKey}]</strong>
                        <span className="text-[10px] opacity-75 font-sans">({field.label})</span>
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Document Sheet Canvas */}
          <div className="flex-1 overflow-y-auto min-h-0 p-6 bg-slate-100/90 relative flex flex-col items-center">
            {isLoadingDoc ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/70 z-10">
                <Loader2 className="h-8 w-8 animate-spin text-[#21409A] mb-2 shrink-0" />
                <p className="text-xs font-medium text-gray-600">Đang chuẩn bị bản xem trước biểu mẫu...</p>
              </div>
            ) : null}

            <div
              ref={containerRef}
              className="mx-auto w-full max-w-[850px] bg-white rounded-lg shadow-md p-8 sm:p-14 min-h-[900px] document-preview font-serif text-gray-900 leading-relaxed"
            />
          </div>
        </DialogContent>

        <style>{`
          .document-preview table {
            width: 100%;
            border-collapse: collapse;
            margin: 1em 0;
            border: 1px solid #000000 !important;
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 13pt !important;
          }
          .document-preview table,
          .document-preview th,
          .document-preview td {
            border: 1px solid #000000 !important;
          }
          .document-preview th {
            background: #f9fafb;
            font-weight: 700;
            text-align: center;
          }
          .document-preview td,
          .document-preview th {
            padding: 6px 10px;
            font-family: 'Times New Roman', Times, serif !important;
            font-size: 13pt !important;
          }
          .document-preview .docx-heading-1 { font-size: 1.45rem !important; font-weight: 700 !important; color: #1e3a8a !important; margin-top: 1.2rem !important; margin-bottom: 0.5rem !important; }
          .document-preview .docx-heading-2 { font-size: 1.25rem !important; font-weight: 700 !important; color: #1e40af !important; margin-top: 1rem !important; margin-bottom: 0.35rem !important; }
          .document-preview .docx-heading-3 { font-size: 1.1rem !important; font-weight: 600 !important; color: #1e3a8a !important; margin-top: 0.75rem !important; margin-bottom: 0.25rem !important; }
          .document-preview p {
            margin-bottom: 0.6em;
            line-height: 1.7;
          }
          .document-preview img {
            max-width: 100%;
            height: auto;
          }
          .document-preview .preview-doc-badge {
            display: inline-flex !important;
            vertical-align: middle !important;
            margin: 0 4px !important;
            box-shadow: 0 1px 2px rgba(0,0,0,0.05);
          }
        `}</style>
      </Dialog>

      {/* Test Form Generation Modal */}
      {showTestForm && (
        <TemplateTestFormDialog
          templateId={templateId}
          templateName={templateName}
          isOpen={showTestForm}
          onClose={() => setShowTestForm(false)}
        />
      )}
    </>
  );
}
