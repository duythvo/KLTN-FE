import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Download, Eye, FilePenLine, FileText } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveDownload } from "@/features/formTemplates/download";
import { innovationApi, type InnovationDocument } from "../api";

const pdfName = (doc: InnovationDocument) => doc.fileName.replace(/\.docx$/i, "") + ".pdf";

/**
 * The Mẫu 1 / Mẫu 2 files of an innovation: one card per file — view (PDF in a new tab), download PDF or Word.
 * "Chỉnh sửa hồ sơ" reopens the forms while the round accepts submissions (the server refuses once scoring starts).
 */
export function InnovationDocuments({ innovationId, editable }: { innovationId: string; editable: boolean }) {
  const navigate = useNavigate();
  const docs = useQuery({
    queryKey: ["innovation-documents", innovationId],
    queryFn: async () => (await innovationApi.documents(innovationId)).data.result,
  });

  const view = async (doc: InnovationDocument) => {
    const tab = window.open("", "_blank"); // opened before the download, else the browser blocks the popup
    try {
      const url = URL.createObjectURL((await innovationApi.downloadDocument(doc.id, "pdf")).data);
      if (tab) tab.location.href = url;
      else window.location.assign(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      toast.error(e instanceof Error ? e.message : "Không mở được PDF.");
    }
  };
  const download = async (doc: InnovationDocument, format: "docx" | "pdf") => {
    try {
      saveDownload((await innovationApi.downloadDocument(doc.id, format)).data, format === "pdf" ? pdfName(doc) : doc.fileName);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Không tải được tệp.");
    }
  };

  return (
    <section className="space-y-3" data-innovation-documents>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FileText className="size-4 text-[#21409A]" />Hồ sơ sáng kiến ({docs.data?.length ?? 0} tệp)
        </h3>
        {editable && (
          <Button size="sm" variant="outline" onClick={() => navigate(`/innovations/create?edit=${innovationId}`)}>
            <FilePenLine className="size-4" />Chỉnh sửa hồ sơ
          </Button>
        )}
      </div>
      {docs.isPending && <p role="status" className="text-sm text-slate-500">Đang tải hồ sơ…</p>}
      {docs.isError && <p role="alert" className="text-sm text-red-700">{docs.error instanceof Error ? docs.error.message : "Không tải được hồ sơ."}</p>}
      {docs.data?.length === 0 && <p className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">Chưa có tệp hồ sơ nào.</p>}
      <div className="grid gap-3 md:grid-cols-2">
        {docs.data?.map((doc) => (
          <div key={doc.id} data-document-card className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-start gap-3">
              <div className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[#21409A]"><FileText className="size-6" /></div>
              <div className="min-w-0">
                <p className="break-words text-sm font-semibold text-slate-900">{doc.fileName}</p>
                <p className="mt-0.5 text-xs text-slate-500">Cập nhật {new Date(doc.createdAt).toLocaleString("vi-VN")}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => void view(doc)}><Eye className="size-4" />Xem</Button>
              <Button size="sm" variant="outline" onClick={() => void download(doc, "pdf")}><Download className="size-4" />Tải PDF</Button>
              <Button size="sm" variant="outline" onClick={() => void download(doc, "docx")}><Download className="size-4" />Tải Word</Button>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
