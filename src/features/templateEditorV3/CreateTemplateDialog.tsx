import { useState } from "react";
import { FilePenLine, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TEMPLATE_MESSAGES } from "@/constants/messages";
import { AUDIENCES, EES_AUDIENCES, EES_TYPE_PREFIX, TEMPLATE_TYPES, eesAudienceOf, type V3UploadState } from "./templateMeta";
import { TemplateTypeSelect } from "./TemplateTypeSelect";


/**
 * "Tạo biểu mẫu Word v3": the Word file, name, scope, audience, type. Shown on the editor page itself, so the
 * editor (SuperDoc, ~5 s to start) is already starting behind it while the user picks the file and fills it in.
 */
export function CreateTemplateDialog({ initial, rounds, onClose, onStart, eesForms }: {
  initial: Partial<V3UploadState>; rounds: { id: string; name: string }[]; onClose: () => void; onStart: (state: V3UploadState) => void;
  /** Chế độ đánh giá viên chức: chọn biểu mẫu thay cho phạm vi / đối tượng / loại mẫu (loại = "EES:<mã>", phạm vi Thư viện). */
  eesForms?: { code: string; name: string }[];
}) {
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState(initial.name ?? "");
  const [round, setRound] = useState(initial.innovationRoundId ?? "");
  const [type, setType] = useState(TEMPLATE_TYPES.find(item => item.value === initial.templateType?.toUpperCase())?.value ?? initial.templateType ?? (eesForms ? "" : "MAU_1"));
  const templateType = type.trim();
  const [audience, setAudience] = useState(AUDIENCES.find(value => value === initial.targetAudience) ?? AUDIENCES[0]);
  // mẫu đánh giá viên chức: đối tượng mặc định theo chức năng, đổi được (mẫu mới cho nhóm người dùng khác)
  const [eesAudience, setEesAudience] = useState(EES_AUDIENCES.find(v => v === initial.targetAudience) ?? eesAudienceOf(initial.templateType));
  const [error, setError] = useState("");
  const pick = (f?: File) => {
    if (!f) return;
    if (!/\.docx$/i.test(f.name)) return setError(TEMPLATE_MESSAGES.fileRequired);
    setError("");
    setFile(f);
    if (!name.trim()) setName(f.name.replace(/\.docx$/i, ""));
  };
  return (
    <Dialog open onOpenChange={(open) => { if (!open) onClose(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl" data-create-dialog aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>Tạo biểu mẫu</DialogTitle>
        </DialogHeader>
        <label className={`flex min-w-0 cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed p-5 text-center ${file ? "border-emerald-300 bg-emerald-50 text-emerald-800" : "border-slate-300 bg-slate-50 text-[#21409A]"}`}
          onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); pick(e.dataTransfer.files[0]); }}>
          <FileUp className="size-5" />
          <span className="max-w-full break-words text-sm font-medium">{file ? file.name : "Chọn hoặc thả file .docx"}</span>
          <input aria-label="File Word" type="file" accept=".docx" className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          {eesForms && (
            <label htmlFor="create-template-ees-form" className="min-w-0 text-sm font-medium text-slate-700 sm:col-span-2">Biểu mẫu đánh giá viên chức
              <Select value={type.startsWith(EES_TYPE_PREFIX) ? type : ""} onValueChange={value => {
                setType(value);
                setEesAudience(eesAudienceOf(value));
                if (!name.trim()) setName(eesForms.find(f => EES_TYPE_PREFIX + f.code === value)?.name ?? "");
              }}>
                <SelectTrigger id="create-template-ees-form" className="mt-1 w-full min-w-0"><SelectValue placeholder="Chọn biểu mẫu" /></SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">
                  {eesForms.map(f => <SelectItem key={f.code} value={EES_TYPE_PREFIX + f.code}>{f.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </label>
          )}
          <label className="text-sm font-medium text-slate-700 sm:col-span-2">Tên mẫu
            <Input className="mt-1" maxLength={255} value={name} onChange={(e) => setName(e.target.value)} placeholder="Nhập tên biểu mẫu" />
          </label>
          {eesForms && (
            <label htmlFor="create-template-ees-audience" className="min-w-0 text-sm font-medium text-slate-700 sm:col-span-2">Đối tượng
              <Select value={eesAudience} onValueChange={setEesAudience}>
                <SelectTrigger id="create-template-ees-audience" className="mt-1 w-full min-w-0"><SelectValue /></SelectTrigger>
                <SelectContent className="max-w-[calc(100vw-2rem)]">{EES_AUDIENCES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
              </Select>
            </label>
          )}
          {!eesForms && <>
          <label htmlFor="create-template-scope" className="min-w-0 text-sm font-medium text-slate-700">Phạm vi
            <Select value={round || "library"} onValueChange={value => setRound(value === "library" ? "" : value)}>
              <SelectTrigger id="create-template-scope" className="mt-1 w-full min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-2rem)]"><SelectItem value="library">Thư viện</SelectItem>
                {rounds.map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                {round && !rounds.some(r => r.id === round) && <SelectItem value={round}>Đợt đã chọn</SelectItem>}
              </SelectContent>
            </Select>
          </label>
          <label htmlFor="create-template-audience" className="min-w-0 text-sm font-medium text-slate-700">Đối tượng
            <Select value={audience} onValueChange={setAudience}>
              <SelectTrigger id="create-template-audience" className="mt-1 w-full min-w-0"><SelectValue /></SelectTrigger>
              <SelectContent className="max-w-[calc(100vw-2rem)]">{AUDIENCES.map(value => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent>
            </Select>
          </label>
          <div className="min-w-0 space-y-1 text-sm font-medium text-slate-700 sm:col-span-2">
            <label htmlFor="create-template-type">Loại mẫu</label>
            <TemplateTypeSelect id="create-template-type" value={type} onChange={setType} />
          </div>
          </>}
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Huỷ</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={!file || !name.trim() || !templateType || (!!eesForms && !templateType.startsWith(EES_TYPE_PREFIX))}
            onClick={() => file && templateType && onStart({ file, name: name.trim(), innovationRoundId: eesForms ? null : round || null, templateType,
              targetAudience: eesForms ? eesAudience : audience })}>
            <FilePenLine className="size-4" />Soạn mẫu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
