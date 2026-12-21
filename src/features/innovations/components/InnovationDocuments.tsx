import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { Eye, Pencil, FileText, Paperclip } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { saveDownload } from "@/features/formTemplates/download";
import { innovationApi, type InnovationDocument } from "../api";
import { TEMPLATE_MESSAGES as M } from "@/constants/messages";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";

const pdfName = (doc: InnovationDocument) => doc.fileName.replace(/\.docx$/i, "") + ".pdf";

/**
 * View opens the generated PDF in a separate browser tab; downloads retain the original format.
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
    if (!tab) {
      toast.error(M.pdfPopupBlocked);
      return;
    }
    tab.opener = null;
    try {
      const response = await innovationApi.downloadDocument(doc.id, "pdf");
      const url = URL.createObjectURL(new Blob([response.data], { type: "application/pdf" }));
      if (tab.closed) {
        URL.revokeObjectURL(url);
        return;
      }
      tab.location.replace(url);
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      tab.close();
      toast.error(M.pdfViewFailed);
    }
  };
  const download = async (doc: InnovationDocument, format: "docx" | "pdf") => {
    try {
      saveDownload(
        (await innovationApi.downloadDocument(doc.id, format)).data,
        format === "pdf" ? pdfName(doc) : doc.fileName,
      );
    } catch {
      toast.error(format === "pdf" ? M.pdfDownloadFailed : M.wordDownloadFailed);
    }
  };

  return (
    <section className="space-y-3" data-innovation-documents>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-primary">
          <FileText className="size-4 text-[#21409A]" />
          Hồ sơ sáng kiến ({docs.data?.length ?? 0} tệp)
        </h3>
        {editable && (
          <Button size="sm" variant="soft" onClick={() => navigate(`/innovations/create?edit=${innovationId}`)}>
            <Pencil className="size-4" />
            Chỉnh sửa hồ sơ
          </Button>
        )}
      </div>
      {docs.isPending && (
        <p role="status" className="text-sm text-slate-500">
          Đang tải hồ sơ…
        </p>
      )}
      {docs.isError && (
        <p role="alert" className="text-sm text-red-700">
          {getErrorMessage(docs.error, COMMON_UI_MESSAGES.innovationDocsLoadFailed)}
        </p>
      )}
      {docs.data?.length === 0 && (
        <p className="rounded-xl border border-dashed p-6 text-center text-sm text-slate-500">Chưa có tệp hồ sơ nào.</p>
      )}
      <div className="grid gap-3">
        {docs.data?.map((doc, index) => {
          const green =
            doc.templateType?.toUpperCase() === "MAU_2" ||
            (doc.templateType?.toUpperCase() !== "MAU_1" && index % 2 === 1);
          return (
            <div
              key={doc.id}
              data-document-card
              className={`flex min-w-0 flex-col gap-4 rounded-xl border p-4 sm:flex-row sm:items-center ${green ? "border-emerald-200 bg-emerald-50/60" : "border-blue-200 bg-blue-50/60"}`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div
                  className={`flex size-11 shrink-0 items-center justify-center rounded-lg ${green ? "bg-emerald-100 text-emerald-700" : "bg-blue-100 text-[#21409A]"}`}
                >
                  <FileText className="size-5" />
                </div>
                <div className="min-w-0">
                  <p className="break-words text-sm font-semibold text-slate-900">{doc.fileName}</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Cập nhật {new Date(doc.createdAt).toLocaleString("vi-VN")}
                  </p>
                  {!!doc.attachments?.length && (
                    <div className="mt-2" data-document-attachments>
                      <p className="text-xs font-medium text-slate-600">Tệp đính kèm ({doc.attachments.length}):</p>
                      <ul className="mt-1 space-y-1">
                        {doc.attachments.map((file) => (
                          <li key={file.fileToken} className="flex min-w-0 items-center gap-1.5 text-sm">
                            <Paperclip className="size-3.5 shrink-0 text-slate-500" aria-hidden="true" />
                            <a
                              href={`/form-attachments/${encodeURIComponent(file.fileToken)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="break-all text-[#21409A] underline"
                            >
                              {file.fileName}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
              <div className="flex max-w-full shrink-0 flex-wrap justify-end gap-2 sm:max-w-[65%] lg:max-w-none">
                <Button
                  size="sm"
                  variant="soft"
                  className="bg-white"
                  onClick={() => void view(doc)}
                  aria-label={`Xem PDF ${doc.fileName} trong tab mới`}
                >
                  <Eye className="size-4" />
                  Xem PDF
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  className="bg-white"
                  onClick={() => void download(doc, "docx")}
                  aria-label={`Tải file Word ${doc.fileName}`}
                >
                  <img src="/icons/file-word.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />
                  Tải về
                </Button>
                <Button
                  size="sm"
                  variant="soft"
                  className="bg-white"
                  onClick={() => void download(doc, "pdf")}
                  aria-label={`Tải file PDF ${doc.fileName}`}
                >
                  <img src="/icons/file-pdf.svg" alt="" aria-hidden="true" className="size-5 shrink-0" />
                  Tải PDF
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
