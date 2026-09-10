import { useEffect, useRef, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Download, FileText, X } from "lucide-react";
import { formTemplateApi } from "@/features/formTemplates/api";
import { toast } from "sonner";
import { renderAsync } from "docx-preview";

interface Props {
  open: boolean;
  onClose: () => void;
  docId: string | null;
  fileName?: string;
}

export function DocumentPreviewDialog({ open, onClose, docId, fileName }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [loading, setLoading] = useState(false);
  const [docxUrl, setDocxUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !docId) return;
    setLoading(true);
    setDocxUrl(null);

    formTemplateApi
      .getDocPresignedUrl(docId, "docx")
      .then(async (res) => {
        const url = res.data.result;
        setDocxUrl(url);
        const response = await fetch(url);
        const blob = await response.blob();
        if (containerRef.current) {
          containerRef.current.innerHTML = "";
          await renderAsync(blob, containerRef.current, undefined, {
            className: "docx-preview-output",
            inWrapper: true,
            ignoreWidth: false,
            ignoreHeight: false,
            ignoreFonts: false,
            breakPages: true,
            experimental: false,
            useBase64URL: true,
          });
        }
      })
      .catch(() => toast.error("Không thể tải bản xem trước"))
      .finally(() => setLoading(false));
  }, [open, docId]);

  const handleDownload = () => {
    if (!docxUrl) return;
    const a = document.createElement("a");
    a.href = docxUrl;
    a.download = fileName || "output.docx";
    a.click();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="px-6 py-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center justify-between">
            <DialogTitle className="flex items-center gap-2 text-base font-semibold">
              <FileText className="h-5 w-5 text-indigo-600" />
              Xem trước tài liệu
            </DialogTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownload}
                disabled={!docxUrl}
                className="gap-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Tải xuống
              </Button>
              <button
                onClick={onClose}
                className="p-1.5 rounded-md hover:bg-gray-100 text-gray-500 hover:text-gray-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-auto bg-gray-100 p-4">
          {loading && (
            <div className="flex flex-col items-center justify-center h-full gap-3 text-gray-500">
              <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
              <p className="text-sm">Đang tải tài liệu...</p>
            </div>
          )}
          <div
            ref={containerRef}
            className="bg-white shadow-md mx-auto"
            style={{ display: loading ? "none" : "block" }}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
