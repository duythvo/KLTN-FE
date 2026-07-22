import { useState, useEffect, useRef } from "react";
import mammoth from "mammoth";
import { formTemplateApi } from "@/features/formTemplates/api";
import { useQuery } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Loader2, FileText } from "lucide-react";

interface TemplatePreviewDialogProps {
  templateId: string;
  isOpen: boolean;
  onClose: () => void;
}

export function TemplatePreviewDialog({
  templateId,
  isOpen,
  onClose,
}: TemplatePreviewDialogProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isLoadingDoc, setIsLoadingDoc] = useState(false);

  const { data: templateRes } = useQuery({
    queryKey: ["templates", "detail", templateId],
    queryFn: () => formTemplateApi.getById(templateId),
    enabled: !!templateId && isOpen,
  });

  const templateName = templateRes?.data?.result?.name;

  useEffect(() => {
    if (!isOpen || !templateId) return;

    let isMounted = true;
    setIsLoadingDoc(true);

    formTemplateApi
      .download(templateId)
      .then((res) => {
        return res.data.arrayBuffer();
      })
      .then((buffer: ArrayBuffer) => {
        return mammoth.convertToHtml({ arrayBuffer: buffer });
      })
      .then((result) => {
        if (isMounted && containerRef.current) {
          containerRef.current.innerHTML = result.value;
        }
        setIsLoadingDoc(false);
      })
      .catch((err) => {
        console.error("Failed to render docx:", err);
        if (isMounted) {
          if (containerRef.current) {
            containerRef.current.innerHTML =
              '<p class="text-red-500 text-center py-4">Không thể tải nội dung xem trước.</p>';
          }
          setIsLoadingDoc(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [isOpen, templateId]);

  // ─── DOM Token Reconstruction ────────────────────────────────────────────────
  
  useEffect(() => {
    if (isLoadingDoc || !containerRef.current || !templateRes?.data?.result?.fields) return;

    const fields = templateRes.data.result.fields;
    if (fields.length === 0) return;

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
        for (const f of fields) {
          const tokenSpaced = ` [${f.fieldKey}]`;
          const tokenUnspaced = `[${f.fieldKey}]`;
          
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
            badge.style.display = "inline-flex";
            badge.style.alignItems = "center";
            badge.style.justifyContent = "center";
            badge.style.background = "#eef2ff";
            badge.style.color = "#21409A";
            badge.style.fontSize = "0.85em";
            badge.style.fontWeight = "bold";
            badge.style.padding = "2px 8px";
            badge.style.borderRadius = "4px";
            badge.style.border = "1px solid #c7d2fe";
            badge.textContent = matchStr.trim();
            badge.title = f.label;
            badge.dataset.badge = f.fieldKey;

            // Replace the token with just the badge
            const wrapper = document.createElement("span");
            wrapper.style.display = "inline-flex";
            wrapper.style.verticalAlign = "middle";
            wrapper.dataset.token = f.fieldKey;
            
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
  }, [isLoadingDoc, templateRes]);

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-4xl max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-6 py-4 border-b bg-gray-50/50">
          <DialogTitle className="flex items-center gap-2 text-gray-900">
            <FileText className="h-5 w-5 text-[#21409A]" />
            Xem trước: {templateName || "Đang tải..."}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 bg-gray-100 relative min-h-[400px]">
          {isLoadingDoc ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-white/50 z-10">
              <Loader2 className="h-8 w-8 animate-spin text-[#21409A] mb-2" />
              <p className="text-sm text-gray-500">
                Đang tạo bản xem trước...
              </p>
            </div>
          ) : null}

          <div
            ref={containerRef}
            className="mx-auto max-w-[800px] bg-white rounded shadow-sm p-10 min-h-[800px] document-preview"
          />
        </div>
      </DialogContent>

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
      `}</style>
    </Dialog>
  );
}
