import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { Award, ChevronDown, FileCheck2, FileText, Loader2, Upload, X } from "lucide-react";
import { DataTableCard } from "@/components/common/DataTableCard";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { pdfProblem } from "@/features/innovationRounds/scoringRuleApi";
import { recognitionApi, type PendingRecognition, type RecognitionDecision } from "@/features/recognition/api";
import { getErrorMessage } from "@/lib/utils";
import { apiClient } from "@/lib/axios";

const ALL = "ALL";
const today = () => new Date().toLocaleDateString("en-CA"); // yyyy-MM-dd theo giờ máy
const viDate = (iso: string) => new Date(iso).toLocaleDateString("vi-VN");

/**
 * Công bố sáng kiến: QLKH chọn nhiều sáng kiến Trường đã duyệt (cùng một đợt), nhập số quyết định, ngày ký và file PDF
 * đã ký — các sáng kiến đó mới chuyển "Đã công nhận". Không còn tự công bố khi tới giai đoạn Công bố.
 */
export default function RecognitionDecisionsPage() {
  const [roundId, setRoundId] = useState(ALL);
  const [picked, setPicked] = useState<string[]>([]);
  const [publishing, setPublishing] = useState(false);
  const cache = useQueryClient();
  const filter = roundId === ALL ? undefined : roundId;
  const navigate = useNavigate();
  // Mẫu 4 / Mẫu 5 (danh sách đề nghị công nhận) của đợt đang lọc: lấy mẫu của đợt (chưa có thì chép từ thư viện) rồi mở trang điền
  const announcement = useMutation({
    mutationFn: async (type: "MAU_4" | "MAU_5") =>
      (await apiClient.post<{ result: string }>(`/api/innovation-rounds/${filter}/announcement-templates/${type}`)).data.result,
    onSuccess: (templateId) => navigate(`/templates-v3/${templateId}/fill`),
    onError: (e) => toast.error(getErrorMessage(e, "Không mở được mẫu danh sách công bố")),
  });

  const rounds = useQuery({
    queryKey: ["innovation-rounds", "recognition-filter"],
    queryFn: async () => (await innovationRoundApi.getAll({ size: 100 })).data.result?.content ?? [],
  });
  const pending = useQuery({ queryKey: ["recognition", "pending", filter], queryFn: () => recognitionApi.pending(filter) });
  const decisions = useQuery({ queryKey: ["recognition", "decisions", filter], queryFn: () => recognitionApi.list(filter) });

  const rows = useMemo(() => pending.data ?? [], [pending.data]);
  const selected = rows.filter((r) => picked.includes(r.innovationId));
  const selectedRounds = new Set(selected.map((r) => r.roundId));
  const mixed = selectedRounds.size > 1;
  const allPicked = rows.length > 0 && rows.every((r) => picked.includes(r.innovationId));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleAll = () => setPicked(allPicked ? [] : rows.map((r) => r.innovationId));

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader title="Công bố sáng kiến"
        breadcrumbs={[{ label: "Quản lý đợt sáng kiến", href: "/innovation-rounds" }, { label: "Công bố sáng kiến" }]}
        actions={<div className="flex flex-wrap items-center gap-2">
          {filter && (["MAU_4", "MAU_5"] as const).map((type) => (
            <Button key={type} variant="outline" size="sm" disabled={announcement.isPending} onClick={() => announcement.mutate(type)} className="gap-1.5"
              title={type === "MAU_4" ? "Danh sách sáng kiến không chấm điểm" : "Danh sách sáng kiến có chấm điểm"}>
              <FileText className="h-4 w-4" />{type === "MAU_4" ? "Mẫu 4" : "Mẫu 5"}
            </Button>
          ))}
          <Select value={roundId} onValueChange={(v) => { setRoundId(v); setPicked([]); }}>
            <SelectTrigger className="w-full bg-white sm:w-72" aria-label="Lọc theo đợt"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tất cả đợt</SelectItem>
              {(rounds.data ?? []).map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>} />

      <DataTableCard title="Chờ công bố" icon={Award} totalCount={rows.length}
        headerActions={
          <div className="flex items-center gap-3">
            {mixed && <span className="text-xs text-amber-700">Chỉ chọn sáng kiến cùng một đợt</span>}
            <Button disabled={!selected.length || mixed} onClick={() => setPublishing(true)} className="gap-1.5">
              <FileCheck2 className="h-4 w-4" />Công bố{selected.length ? ` (${selected.length})` : ""}
            </Button>
          </div>
        }>
        {pending.isLoading ? <p role="status" className="py-6 text-center text-sm text-slate-500">Đang tải…</p>
          : pending.isError ? <p role="alert" className="py-6 text-center text-sm text-red-700">{getErrorMessage(pending.error, "Không tải được danh sách")}</p>
          : !rows.length ? <p className="py-6 text-center text-sm text-slate-500">Không có sáng kiến chờ công bố</p>
          : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-xs text-slate-500">
                    <th className="w-10 px-3 py-2"><input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={allPicked} onChange={toggleAll} aria-label="Chọn tất cả" /></th>
                    <th className="px-3 py-2 font-medium">Tên sáng kiến</th>
                    <th className="px-3 py-2 font-medium">Tác giả</th>
                    <th className="px-3 py-2 font-medium">Khoa</th>
                    <th className="px-3 py-2 font-medium">Đợt</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((r) => (
                    <tr key={r.innovationId} className="cursor-pointer hover:bg-slate-50" onClick={() => toggle(r.innovationId)}>
                      <td className="px-3 py-2.5"><input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={picked.includes(r.innovationId)}
                        onChange={() => toggle(r.innovationId)} onClick={(e) => e.stopPropagation()} aria-label={r.innovationName} /></td>
                      <td className="px-3 py-2.5 font-medium text-slate-900">{r.innovationName}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.authorName ?? "—"}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.departmentName ?? "—"}</td>
                      <td className="px-3 py-2.5 text-slate-700">{r.roundName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </DataTableCard>

      <DataTableCard title="Đã công bố" icon={FileText} totalCount={decisions.data?.length ?? 0}>
        {decisions.isLoading ? <p role="status" className="py-6 text-center text-sm text-slate-500">Đang tải…</p>
          : decisions.isError ? <p role="alert" className="py-6 text-center text-sm text-red-700">{getErrorMessage(decisions.error, "Không tải được quyết định")}</p>
          : !decisions.data?.length ? <p className="py-6 text-center text-sm text-slate-500">Chưa có quyết định công bố</p>
          : <div className="space-y-2">{decisions.data.map((d) => <DecisionRow key={d.id} decision={d} />)}</div>}
      </DataTableCard>

      {publishing && selected.length > 0 && !mixed && (
        <PublishDialog items={selected} onClose={() => setPublishing(false)}
          onDone={() => { setPublishing(false); setPicked([]); void cache.invalidateQueries({ queryKey: ["recognition"] }); void cache.invalidateQueries({ queryKey: ["innovations"] }); }} />
      )}
    </div>
  );
}

function DecisionRow({ decision: d }: { decision: RecognitionDecision }) {
  const [open, setOpen] = useState(false);
  const openPdf = () => recognitionApi.openFile(d.id).catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")));
  return (
    <div className="rounded-lg border border-slate-200">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2.5 text-sm">
        <span className="font-semibold text-slate-900">QĐ {d.decisionNumber}</span>
        <span className="text-slate-600">{viDate(d.issuedDate)}</span>
        <span className="text-slate-600">{d.roundName}</span>
        <button type="button" className="inline-flex items-center gap-1 text-[#21409A] hover:underline" onClick={openPdf}>
          <FileText className="h-3.5 w-3.5" />{d.fileName}
        </button>
        <Button type="button" variant="ghost" size="sm" className="ml-auto h-7 gap-1 text-xs" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          {d.innovations.length} sáng kiến<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} />
        </Button>
      </div>
      {open && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {d.innovations.map((i) => (
            <li key={i.innovationId} className="flex flex-wrap gap-x-3 px-3 py-2 text-sm">
              <a href={`/innovations/${i.innovationId}`} className="font-medium text-slate-900 hover:text-[#21409A] hover:underline">{i.innovationName}</a>
              <span className="text-slate-500">{[i.authorName, i.departmentName].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function PublishDialog({ items, onClose, onDone }: { items: PendingRecognition[]; onClose: () => void; onDone: () => void }) {
  const [number, setNumber] = useState("");
  const [date, setDate] = useState(today());
  const [file, setFile] = useState<File | null>(null);
  const publish = useMutation({
    mutationFn: () => recognitionApi.publish({ roundId: items[0].roundId, decisionNumber: number.trim(), issuedDate: date,
      innovationIds: items.map((i) => i.innovationId), file: file! }),
    onSuccess: (d) => { toast.success(`Đã công bố ${d.innovations.length} sáng kiến theo QĐ ${d.decisionNumber}`); onDone(); },
    onError: (e) => toast.error(getErrorMessage(e, "Không công bố được")),
  });
  const pick = (f: File | undefined) => {
    if (!f) return;
    const problem = pdfProblem(f);
    if (problem) toast.error(problem); else setFile(f);
  };
  const ready = number.trim() && date && date <= today() && file;

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !publish.isPending) onClose(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-[#21409A]">Công bố {items.length} sáng kiến</DialogTitle>
          <DialogDescription>{items[0].roundName}</DialogDescription>
        </DialogHeader>
        <form id="publish-form" className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (ready) publish.mutate(); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label htmlFor="rd-number">Số quyết định <span className="text-red-500">*</span></Label>
              <Input id="rd-number" required maxLength={100} placeholder="VD: 1234/QĐ-ĐHCN" value={number} onChange={(e) => setNumber(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="rd-date">Ngày ký <span className="text-red-500">*</span></Label>
              <Input id="rd-date" type="date" required max={today()} value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1">
            <Label htmlFor="rd-file">File quyết định (PDF) <span className="text-red-500">*</span></Label>
            <div className="flex items-center gap-2 text-sm">
              <label className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-dashed border-[#21409A] px-3 py-1.5 text-[#21409A] hover:bg-slate-50">
                <Upload className="h-4 w-4" />{file ? "Chọn file khác" : "Chọn file"}
                <input id="rd-file" type="file" accept=".pdf,application/pdf" className="sr-only" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
              </label>
              {file && <span className="flex min-w-0 items-center gap-1 text-slate-700"><span className="truncate">{file.name}</span>
                <button type="button" aria-label="Gỡ file" className="text-slate-400 hover:text-red-600" onClick={() => setFile(null)}><X className="h-4 w-4" /></button></span>}
            </div>
          </div>
          <ul className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 text-sm">
            {items.map((i) => <li key={i.innovationId} className="px-3 py-2"><span className="font-medium text-slate-900">{i.innovationName}</span>
              <span className="text-slate-500">{i.authorName ? ` · ${i.authorName}` : ""}</span></li>)}
          </ul>
        </form>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={publish.isPending}>Hủy</Button>
          <Button type="submit" form="publish-form" disabled={!ready || publish.isPending} className="gap-1.5">
            {publish.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Công bố
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
