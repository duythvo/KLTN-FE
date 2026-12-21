import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { SectionHeader } from "@/components/common/SectionHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { adminError, systemAdminApi } from "@/features/systemAdmin/api";
import type { StorageRestoreMode, StorageRestoreStatus } from "@/services/systemAdmin.types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArchiveRestore, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

const CHUNK_BYTES = 8 * 1024 * 1024; // dưới giới hạn 20MB của nginx / multipart

// crypto.randomUUID chỉ có trên HTTPS/localhost; máy chủ truy cập qua http://IP thì tự dựng UUID v4
const newUploadId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16),
      );

const modes: Record<StorageRestoreMode, { label: string; hint: string }> = {
  MISSING_ONLY: { label: "Thêm tệp thiếu", hint: "Giữ nguyên tệp đang có." },
  OVERWRITE: { label: "Ghi đè tệp khác", hint: "Ghi đè tệp khác nội dung, giữ tệp chỉ có trên máy chủ này." },
  MIRROR: { label: "Thay thế toàn bộ", hint: "Xóa cả tệp không có trong bản sao lưu." },
};

const states: Record<StorageRestoreStatus["state"], { label: string; tone: string }> = {
  RUNNING: { label: "Đang chạy", tone: "border-amber-200 bg-amber-50 text-amber-700" },
  COMPLETED: { label: "Hoàn tất", tone: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  FAILED: { label: "Thất bại", tone: "border-red-200 bg-red-50 text-red-700" },
};

const counters: [keyof StorageRestoreStatus, string][] = [
  ["added", "Thêm"],
  ["overwritten", "Ghi đè"],
  ["identical", "Giống"],
  ["skipped", "Bỏ qua"],
  ["deleted", "Xóa"],
  ["failed", "Lỗi"],
];

/** Khôi phục kho file từ bản sao lưu (tải lên theo từng mảnh, có chạy thử). */
export function StorageRestorePanel({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  const fileInput = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<StorageRestoreMode>("MISSING_ONLY");
  const [dryRun, setDryRun] = useState(true);
  const [uploaded, setUploaded] = useState<number | null>(null);
  const [error, setError] = useState("");

  const status = useQuery({
    queryKey: ["admin-storage-restore"],
    queryFn: async () => (await systemAdminApi.restoreStatus()).data.result ?? null,
    refetchInterval: (q) => (q.state.data?.state === "RUNNING" ? 2000 : false),
  });
  const last = status.data;
  const running = uploaded !== null || last?.state === "RUNNING";

  const submit = async () => {
    if (!file) return;
    if (
      mode === "MIRROR" &&
      !dryRun &&
      !(await confirm({
        title: "Thay thế toàn bộ kho tệp?",
        description: (
          <>
            Tệp không có trong <b>{file.name}</b> sẽ bị xóa vĩnh viễn và tệp khác nội dung sẽ bị ghi đè.
          </>
        ),
        confirmText: "Thay thế",
      }))
    )
      return;
    setError("");
    const uploadId = newUploadId();
    try {
      setUploaded(0);
      for (let offset = 0; offset < file.size;) {
        const chunk = file.slice(offset, offset + CHUNK_BYTES);
        for (let attempt = 1; ; attempt++) {
          try {
            offset = (await systemAdminApi.restoreChunk(uploadId, offset, chunk)).data.result;
            break;
          } catch (e) {
            if (attempt >= 3) throw e;
          }
        }
        setUploaded(offset);
      }
      await systemAdminApi.startRestore(uploadId, mode, dryRun);
      toast.success(dryRun ? COMMON_UI_MESSAGES.storageDryRunStarted : COMMON_UI_MESSAGES.storageRestoreStarted);
      await qc.invalidateQueries({ queryKey: ["admin-storage-restore"] });
      onDone();
    } catch (e) {
      setError(adminError(e));
    } finally {
      setUploaded(null);
    }
  };

  const shown = last ? counters.filter(([key]) => (last[key] as number) > 0) : [];

  return (
    <Card className="h-full border border-slate-200 bg-white shadow-xs">
      <CardContent className="flex h-full flex-col gap-4 p-5">
        <SectionHeader icon={ArchiveRestore} title="Khôi phục kho tệp" />
        <p className="text-xs text-slate-500">Chỉ khôi phục file Sáng kiến; file Đánh giá viên chức giữ nguyên.</p>
        {error && (
          <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </p>
        )}
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="restore-file">Tệp ZIP sao lưu</Label>
            <input
              ref={fileInput}
              id="restore-file"
              type="file"
              accept=".zip,application/zip"
              disabled={running}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="sr-only"
            />
            <div className="flex min-w-0 items-center gap-3">
              <Button type="button" variant="soft" disabled={running} onClick={() => fileInput.current?.click()}>
                <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
                Chọn tệp
              </Button>
              <span className="truncate text-sm text-slate-600">
                {file ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB` : "Kho tệp hoặc CSDL và kho tệp"}
              </span>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Cách nạp</Label>
            <Tabs value={mode} onValueChange={(v) => !running && setMode(v as StorageRestoreMode)}>
              <TabsList aria-label="Cách nạp" className="w-full sm:w-auto">
                {(Object.keys(modes) as StorageRestoreMode[]).map((m) => (
                  <TabsTrigger key={m} value={m} disabled={running} className="flex-1 text-xs sm:flex-none">
                    {modes[m].label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
            <p className={`text-xs ${mode === "MIRROR" ? "text-red-600" : "text-slate-500"}`}>{modes[mode].hint}</p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Switch id="restore-dry-run" checked={dryRun} onCheckedChange={setDryRun} disabled={running} />
              <Label htmlFor="restore-dry-run" className="font-normal">
                Chạy thử, không ghi thay đổi
              </Label>
            </div>
            <Button type="submit" disabled={!file || running} className="bg-primary text-white">
              {uploaded !== null
                ? "Đang tải lên…"
                : last?.state === "RUNNING"
                  ? "Đang khôi phục…"
                  : dryRun
                    ? "Chạy thử"
                    : "Khôi phục"}
            </Button>
          </div>
        </form>

        {uploaded !== null && file && (
          <Progress value={uploaded} max={Math.max(file.size, 1)} aria-label="Tiến độ tải lên" />
        )}

        {last && (
          <div className="mt-auto space-y-2 border-t border-slate-200 pt-3 text-sm" role="status">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={`text-xs ${states[last.state].tone}`}>
                {states[last.state].label}
              </Badge>
              <span className="text-slate-700">
                {modes[last.mode].label}
                {last.dryRun && " (chạy thử)"} · {last.processed}/{last.total} tệp
              </span>
              <span className="text-xs text-slate-500">{new Date(last.startedAt).toLocaleString("vi-VN")}</span>
            </div>
            {last.state === "RUNNING" && (
              <Progress value={last.processed} max={Math.max(last.total, 1)} aria-label="Tiến độ khôi phục" />
            )}
            {shown.length > 0 && (
              <p className="text-xs text-slate-600">
                {shown.map(([key, label], i) => (
                  <span key={key} className={key === "failed" ? "text-red-600" : undefined}>
                    {i > 0 && " · "}
                    {label} {last[key] as number}
                  </span>
                ))}
              </p>
            )}
            {last.error && <p className="text-xs text-red-600">{last.error}</p>}
            {last.failedKeys.length > 0 && (
              <details className="text-xs">
                <summary className="cursor-pointer text-red-600">Tệp lỗi</summary>
                <ul className="mt-1 list-disc break-all pl-5 text-slate-600">
                  {last.failedKeys.map((k) => (
                    <li key={k}>{k}</li>
                  ))}
                </ul>
              </details>
            )}
          </div>
        )}
        {confirmDialog}
      </CardContent>
    </Card>
  );
}
