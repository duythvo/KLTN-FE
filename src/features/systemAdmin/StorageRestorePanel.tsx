import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Switch } from "@/components/ui/switch";
import { adminError, systemAdminApi } from "@/features/systemAdmin/api";
import type { StorageRestoreMode, StorageRestoreStatus } from "@/services/systemAdmin.types";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Upload } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

const CHUNK_BYTES = 8 * 1024 * 1024; // dưới giới hạn 20MB của nginx / multipart

// crypto.randomUUID chỉ có trên HTTPS/localhost; máy chủ truy cập qua http://IP thì tự dựng UUID v4
const newUploadId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
        (Number(c) ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (Number(c) / 4)))).toString(16));

const modes: Record<StorageRestoreMode, { label: string; hint: string }> = {
  MISSING_ONLY: {
    label: "Chỉ thêm tệp còn thiếu",
    hint: "Giữ nguyên mọi tệp đang có, chỉ nạp các tệp chưa tồn tại trên máy chủ này.",
  },
  OVERWRITE: {
    label: "Thêm và ghi đè tệp khác nội dung",
    hint: "Nạp tệp còn thiếu và thay các tệp có nội dung khác bản sao lưu. Tệp chỉ có trên máy chủ này được giữ lại.",
  },
  MIRROR: {
    label: "Thay thế toàn bộ kho tệp",
    hint: "Kho tệp trở thành giống hệt bản sao lưu: ghi đè tệp khác nội dung và XÓA tệp không có trong bản sao lưu.",
  },
};

const counters: [keyof StorageRestoreStatus, string][] = [
  ["added", "Thêm mới"],
  ["overwritten", "Ghi đè"],
  ["identical", "Đã giống"],
  ["skipped", "Bỏ qua (đã có)"],
  ["deleted", "Xóa"],
  ["failed", "Lỗi"],
];

export function StorageRestorePanel({ onDone }: { onDone: () => void }) {
  const qc = useQueryClient();
  const [file, setFile] = useState<File | null>(null);
  const [mode, setMode] = useState<StorageRestoreMode>("MISSING_ONLY");
  const [dryRun, setDryRun] = useState(true);
  const [uploaded, setUploaded] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [confirming, setConfirming] = useState(false);

  const status = useQuery({
    queryKey: ["admin-storage-restore"],
    queryFn: async () => (await systemAdminApi.restoreStatus()).data.result ?? null,
    refetchInterval: (q) => (q.state.data?.state === "RUNNING" ? 2000 : false),
  });
  const current = status.data;
  const running = uploaded !== null || current?.state === "RUNNING";

  const submit = async () => {
    if (!file) return;
    setConfirming(false);
    setError("");
    const uploadId = newUploadId();
    try {
      setUploaded(0);
      for (let offset = 0; offset < file.size; ) {
        const chunk = file.slice(offset, offset + CHUNK_BYTES);
        let attempt = 0;
        for (;;) {
          try {
            offset = (await systemAdminApi.restoreChunk(uploadId, offset, chunk)).data.result;
            break;
          } catch (e) {
            if (++attempt >= 3) throw e;
          }
        }
        setUploaded(offset);
      }
      await systemAdminApi.startRestore(uploadId, mode, dryRun);
      toast.success(dryRun ? "Đã bắt đầu chạy thử khôi phục kho tệp" : "Đã bắt đầu khôi phục kho tệp");
      await qc.invalidateQueries({ queryKey: ["admin-storage-restore"] });
      onDone();
    } catch (e) {
      setError(adminError(e));
    } finally {
      setUploaded(null);
    }
  };

  const start = () => (mode === "MIRROR" && !dryRun ? setConfirming(true) : void submit());

  return (
    <section className="space-y-4 rounded-lg border bg-white p-5" aria-labelledby="restore-storage">
      <div>
        <h2 id="restore-storage" className="text-lg font-semibold">Khôi phục kho tệp từ bản sao lưu</h2>
        <p className="text-sm text-slate-600">
          Dùng để đồng bộ MinIO giữa các máy chủ: tạo bản sao lưu <b>Kho tệp</b> (hoặc <b>CSDL và kho tệp</b>) ở máy chủ nguồn,
          tải ZIP về, rồi nạp ZIP đó tại đây trên máy chủ đích. Khóa tệp được giữ nguyên nên khớp với CSDL.
        </p>
      </div>
      {error && (
        <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>
      )}
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          start();
        }}
      >
        <div className="space-y-2">
          <Label htmlFor="restore-file">Tệp ZIP sao lưu</Label>
          <input
            id="restore-file"
            type="file"
            accept=".zip,application/zip"
            disabled={running}
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm file:mr-3 file:rounded-md file:border file:bg-white file:px-3 file:py-1.5 file:text-sm"
          />
          {file && <p className="text-xs text-slate-600">{file.name} — {(file.size / 1024 / 1024).toFixed(2)} MB</p>}
        </div>
        <fieldset className="space-y-2" disabled={running}>
          <legend className="text-sm font-medium">Cách nạp</legend>
          {(Object.keys(modes) as StorageRestoreMode[]).map((m) => (
            <label key={m} className="flex cursor-pointer gap-3 rounded-md border p-3 text-sm has-[:checked]:border-[#21409A] has-[:checked]:bg-blue-50/50">
              <input type="radio" name="restore-mode" value={m} checked={mode === m} onChange={() => setMode(m)} className="mt-1" />
              <span>
                <span className={`font-medium ${m === "MIRROR" ? "text-red-700" : ""}`}>{modes[m].label}</span>
                <span className="block text-slate-600">{modes[m].hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex items-center gap-3">
          <Switch id="restore-dry-run" checked={dryRun} onCheckedChange={setDryRun} disabled={running} />
          <Label htmlFor="restore-dry-run" className="font-normal">
            Chạy thử — chỉ đếm số tệp sẽ thêm / ghi đè / xóa, không thay đổi kho tệp
          </Label>
        </div>
        <Button type="submit" disabled={!file || running} className="bg-[#21409A] text-white">
          <Upload className="mr-2 h-4 w-4" aria-hidden="true" />
          {uploaded !== null ? "Đang tải lên…" : current?.state === "RUNNING" ? "Đang khôi phục…" : dryRun ? "Chạy thử" : "Khôi phục"}
        </Button>
      </form>

      {uploaded !== null && file && (
        <div className="space-y-1" role="status">
          <p className="text-sm">Đang tải lên {Math.round((uploaded / Math.max(file.size, 1)) * 100)}%</p>
          <Progress value={uploaded} max={Math.max(file.size, 1)} />
        </div>
      )}

      {current && (
        <div className="space-y-2 rounded-md border bg-slate-50 p-4 text-sm" role="status">
          <p className="font-medium">
            Lần gần nhất: {modes[current.mode].label}
            {current.dryRun && " (chạy thử)"} —{" "}
            {current.state === "RUNNING" ? "đang chạy" : current.state === "COMPLETED" ? "hoàn tất" : "thất bại"}
          </p>
          <p className="text-slate-600">
            {current.startedBy} · {new Date(current.startedAt).toLocaleString("vi-VN")}
          </p>
          {current.state === "RUNNING" && <Progress value={current.processed} max={Math.max(current.total, 1)} />}
          <p>Đã xử lý {current.processed}/{current.total} tệp trong bản sao lưu</p>
          <dl className="grid grid-cols-2 gap-2 sm:grid-cols-6">
            {counters.map(([key, label]) => (
              <div key={key} className="rounded border bg-white p-2">
                <dt className="text-xs text-slate-500">{label}</dt>
                <dd className={`text-base font-semibold ${key === "failed" && current.failed ? "text-red-700" : ""}`}>
                  {current[key] as number}
                </dd>
              </div>
            ))}
          </dl>
          {current.error && <p className="text-red-700">{current.error}</p>}
          {current.failedKeys.length > 0 && (
            <details>
              <summary className="cursor-pointer text-red-700">Tệp lỗi</summary>
              <ul className="mt-1 list-disc pl-5 break-all">
                {current.failedKeys.map((k) => <li key={k}>{k}</li>)}
              </ul>
            </details>
          )}
        </div>
      )}

      <Dialog open={confirming} onOpenChange={setConfirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thay thế toàn bộ kho tệp?</DialogTitle>
            <DialogDescription>
              Mọi tệp trên máy chủ này không có trong {file?.name} sẽ bị XÓA vĩnh viễn và các tệp khác nội dung sẽ bị ghi đè.
              Nên tạo bản sao lưu kho tệp của máy chủ này trước, và chạy thử để xem số tệp bị xóa.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirming(false)}>Hủy</Button>
            <Button variant="destructive" onClick={() => void submit()}>Thay thế toàn bộ</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
