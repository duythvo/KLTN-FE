import { lazy, Suspense, useEffect, useState } from "react";
import { saveAs } from "file-saver";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const DocxViewer = lazy(() => import("@/features/templateEditorV3/DocxViewer"));

export interface PreviewDoc {
  title: string;
  fileName: string;
  kind: "docx" | "xlsx";
  blob: Blob;
}

/** Bảng tính đầu tiên của file Excel dưới dạng HTML (sheet_to_html tự thoát ký tự trong ô). */
function XlsxTable({ blob }: { blob: Blob }) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    (async () => {
      const XLSX = await import("xlsx");
      const wb = XLSX.read(await blob.arrayBuffer());
      const sheet = wb.Sheets[wb.SheetNames[0]];
      if (alive) setHtml(sheet ? XLSX.utils.sheet_to_html(sheet, { header: "", footer: "" }) : "");
    })().catch(() => alive && setError(true));
    return () => { alive = false; };
  }, [blob]);
  if (error) return <p role="alert" className="text-sm text-red-700">Không đọc được file Excel. Bấm "Tải về" để mở bằng Excel.</p>;
  if (html == null) return <p role="status" className="text-sm text-slate-500">Đang mở bảng tính…</p>;
  return (
    <div className="h-[75vh] overflow-auto rounded-xl border border-slate-200 bg-white p-3
      [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-slate-200 [&_td]:px-2 [&_td]:py-1 [&_td]:text-sm [&_td]:text-slate-800"
      dangerouslySetInnerHTML={{ __html: html }} />
  );
}

/** Xem hồ sơ ngay trên trình duyệt (Word bằng trình xem SuperDoc, Excel dạng bảng) và tải về. */
export function DocumentPreviewDialog({ doc, onClose, docs, onPick }: {
  doc: PreviewDoc | null; onClose: () => void;
  /** Nhiều tài liệu của cùng một hồ sơ (vd. Mẫu 01 + Mẫu 6): hiện nút chuyển qua lại. */
  docs?: PreviewDoc[]; onPick?: (d: PreviewDoc) => void;
}) {
  return (
    <Dialog open={!!doc} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[95vh] overflow-y-auto sm:max-w-6xl" aria-describedby={undefined}>
        <DialogHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pr-8">
          <DialogTitle>{doc?.title}</DialogTitle>
          {doc && (
            <div className="flex shrink-0 flex-wrap gap-2">
              {docs && docs.length > 1 && onPick && docs.map((d) => (
                <Button key={d.fileName} size="sm" variant={d === doc ? "default" : "outline"} aria-pressed={d === doc} onClick={() => onPick(d)}>
                  {d.title.split(" · ")[0]}
                </Button>
              ))}
              <Button size="sm" variant="outline" onClick={() => saveAs(doc.blob, doc.fileName)} className="gap-1.5">
                <Download className="h-4 w-4" />Tải về
              </Button>
            </div>
          )}
        </DialogHeader>
        {doc?.kind === "docx" && (
          <Suspense fallback={<p role="status" className="text-sm text-slate-500">Đang mở trình xem Word…</p>}>
            <DocxViewer file={doc.blob} className="h-[75vh]" />
          </Suspense>
        )}
        {doc?.kind === "xlsx" && <XlsxTable blob={doc.blob} />}
      </DialogContent>
    </Dialog>
  );
}
