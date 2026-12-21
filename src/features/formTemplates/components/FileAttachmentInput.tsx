import { useEffect, useMemo, useRef, useState } from "react";
import { formTemplateApi } from "../api";
import { isRecord } from "../markerFormValidation";
import { getErrorMessage } from "@/lib/utils";

/** Định dạng tệp minh chứng được nhận — trùng danh sách BE (FormAttachmentServiceImpl.ALLOWED_EXTENSIONS). */
const ALLOWED_ATTACHMENT_EXTENSIONS = [
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "odt",
  "ods",
  "odp",
  "rtf",
  "txt",
  "csv",
  "png",
  "jpg",
  "jpeg",
  "gif",
  "webp",
  "mp4",
  "zip",
  "rar",
  "7z",
];
const attachmentTypeIssue = (fileName: string): string | null => {
  const ext = fileName.includes(".") ? fileName.slice(fileName.lastIndexOf(".") + 1).toLowerCase() : "";
  return ALLOWED_ATTACHMENT_EXTENSIONS.includes(ext)
    ? null
    : `định dạng không được hỗ trợ${ext ? ` (.${ext})` : ""}. Chỉ nhận: ${ALLOWED_ATTACHMENT_EXTENSIONS.join(", ")}`;
};

/** Ô tải file đính kèm cho trường "file" của biểu mẫu. */
export function FileAttachmentInput({
  id,
  value,
  onChange,
}: {
  id: string;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [progress, setProgress] = useState("");
  const request = useRef<AbortController | null>(null);
  const latestChange = useRef(onChange);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    latestChange.current = onChange;
  }, [onChange]);
  useEffect(() => () => request.current?.abort(), []);
  const files = useMemo(
    () => (Array.isArray(value) ? value.filter(isRecord) : isRecord(value) ? [value] : []),
    [value],
  );
  const latestFiles = useRef(files);
  useEffect(() => {
    latestFiles.current = files;
  }, [files]);

  const upload = async (selected: File[]) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setUploading(true);
    setError("");
    try {
      const failed: string[] = [];
      for (const [index, file] of selected.entries()) {
        if (controller.signal.aborted) return;
        const typeIssue = attachmentTypeIssue(file.name);
        if (typeIssue) {
          failed.push(`${file.name}: ${typeIssue}`);
          continue;
        }
        setProgress(`Đang tải tệp ${index + 1}/${selected.length}…`);
        try {
          const result = await formTemplateApi.uploadFile(file, controller.signal);
          if (controller.signal.aborted) return;
          const next = [...latestFiles.current, result.data.result];
          latestFiles.current = next;
          latestChange.current(next);
        } catch (error) {
          if (controller.signal.aborted) return;
          failed.push(`${file.name}: ${getErrorMessage(error, "không tải được tệp")}`);
        }
      }
      setError(failed.join("; "));
    } finally {
      if (!controller.signal.aborted) {
        setUploading(false);
        setProgress("");
        if (input.current) input.current.value = "";
      }
    }
  };

  return (
    <div className="space-y-2" data-file-uploading={uploading ? "" : undefined}>
      <input
        ref={input}
        id={id}
        type="file"
        multiple
        disabled={uploading}
        accept={ALLOWED_ATTACHMENT_EXTENSIONS.map((ext) => `.${ext}`).join(",")}
        className="block max-w-full text-sm"
        onChange={(event) => {
          const selected = Array.from(event.target.files ?? []);
          if (selected.length) void upload(selected);
        }}
      />
      {uploading && (
        <p role="status" className="text-sm text-slate-600">
          {progress || "Đang tải tệp…"}
        </p>
      )}
      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file, index) => {
            const token = typeof file.fileToken === "string" ? file.fileToken : null;
            return (
              <li key={String(file.fileKey || index)} className="flex flex-wrap items-center gap-3 text-sm">
                {token ? (
                  <a
                    href={`/form-attachments/${encodeURIComponent(token)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="break-all text-[#21409A] underline"
                  >
                    {String(file.fileName || "Xem tệp đính kèm")}
                  </a>
                ) : (
                  <span className="break-all">{String(file.fileName || "Tệp đã chọn")}</span>
                )}
                <button
                  type="button"
                  disabled={uploading}
                  className="rounded border border-slate-300 px-3 py-1.5"
                  aria-label={`Xoá tệp ${String(file.fileName || index + 1)}`}
                  onClick={() => {
                    const next = latestFiles.current.filter((_, position) => position !== index);
                    latestFiles.current = next;
                    onChange(next);
                    setError("");
                  }}
                >
                  Xoá tệp
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}
