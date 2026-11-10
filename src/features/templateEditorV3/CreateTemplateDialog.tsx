import { useState } from "react";
import { FilePenLine, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AUDIENCES, audienceOptions, TEMPLATE_TYPES, type V3UploadState } from "./templateMeta";

const input = "w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm focus:outline-2 focus:outline-[#21409A]";

/**
 * "Tạo biểu mẫu Word v3": the Word file, name, scope, audience, type. Shown on the editor page itself, so the
 * editor (SuperDoc, ~5 s to start) is already starting behind it while the user picks the file and fills it in.
 */
export function CreateTemplateDialog({ initial, rounds, onClose, onStart }: {
  initial: Partial<V3UploadState>; rounds: { id: string; name: string }[]; onClose: () => void; onStart: (state: V3UploadState) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(initial.name ?? "");
  const [round, setRound] = useState(initial.innovationRoundId ?? "");
  const [type, setType] = useState((initial.templateType ?? "MAU_1").toUpperCase());
  const [audience, setAudience] = useState(initial.targetAudience ?? AUDIENCES[0]);
  const [error, setError] = useState("");
  const pick = (f?: File) => {
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return setError("Chỉ hỗ trợ file Word .docx (file .doc cần mở bằng Word và lưu lại dạng .docx).");
    setError("");
    setFile(f);
    if (!name.trim()) setName(f.name.replace(/\.docx$/i, ""));
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="sm:max-w-xl" data-create-dialog>
        <DialogHeader>
          <DialogTitle>Tạo biểu mẫu Word v3</DialogTitle>
          <DialogDescription>Tải file Word gốc lên. Bước sau bạn giữ Ctrl và quét chữ để tạo biến ngay trên trang Word.</DialogDescription>
        </DialogHeader>
        <label className={`flex cursor-pointer flex-col items-center gap-1 rounded-xl border-2 border-dashed p-6 text-center ${file ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-blue-200 bg-blue-50/40 text-[#21409A]"}`}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
          <FileUp className="size-6" />
          <span className="font-medium">{file ? file.name : "Chọn hoặc kéo thả file Word (.docx)"}</span>
          {file && <span className="text-xs">{Math.round(file.size / 1024)} KB · bấm để chọn file khác</span>}
          <input aria-label="File Word" type="file" accept=".docx" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Tên biểu mẫu
            <input className={`${input} mt-1`} value={name} onChange={(e) => setName(e.target.value)} placeholder="VD: Mẫu 1 - Đơn đề nghị công nhận sáng kiến" />
          </label>
          <label className="text-sm font-medium text-slate-700">Phạm vi
            <select className={`${input} mt-1`} value={round} onChange={(e) => setRound(e.target.value)}>
              <option value="">Thư viện mẫu (dùng chung)</option>
              {rounds.map((r) => <option key={r.id} value={r.id}>Đợt: {r.name}</option>)}
              {/* the round it was opened for, while the list of rounds is still loading */}
              {round && !rounds.some((r) => r.id === round) && <option value={round}>Đợt đã chọn…</option>}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">Đối tượng
            <select className={`${input} mt-1`} value={audience} onChange={(e) => setAudience(e.target.value)}>
              {audienceOptions(initial.targetAudience).map((a) => <option key={a}>{a}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Loại mẫu
            <select className={`${input} mt-1`} value={type} onChange={(e) => setType(e.target.value)}>
              {TEMPLATE_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </label>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1a347d]" disabled={!file || !name.trim()}
            onClick={() => file && onStart({ file, name: name.trim(), innovationRoundId: round || null, templateType: type, targetAudience: audience })}>
            <FilePenLine className="size-4" />Mở trình soạn thảo
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
