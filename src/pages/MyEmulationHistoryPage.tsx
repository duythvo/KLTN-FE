import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Award, Download, Medal, Pencil, Plus, Trash2, TrendingUp, Upload } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/common/PageHeader";
import { SectionHeader } from "@/components/common/SectionHeader";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getErrorMessage } from "@/lib/utils";
import {
  HISTORY_SECTIONS, HISTORY_STATUS_LABEL, downloadHistoryTemplate, formatDecisionDate, historyApi, readHistoryFile,
  type HistoryItem, type HistoryKind, type HistoryStatus,
} from "@/features/evaluation/history";

const ICONS: Record<HistoryKind, typeof Award> = { RATING: TrendingUp, TITLE: Medal, AWARD: Award };
const EMPTY = { academicYear: "", content: "", decisionNumber: "", decisionDate: "", issuingAuthority: "" };
const STATUS_STYLE: Record<HistoryStatus, string> = {
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  VERIFIED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  REJECTED: "bg-red-50 text-red-800 ring-red-200",
};

function StatusBadge({ row }: { row: HistoryItem }) {
  const status = row.status ?? "PENDING";
  return (
    <span title={status === "REJECTED" && row.reviewNote ? `Lý do: ${row.reviewNote}` : undefined}
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ${STATUS_STYLE[status]}`}>
      {row.source === "SYSTEM" ? "Hệ thống ghi nhận" : HISTORY_STATUS_LABEL[status]}
    </span>
  );
}

/** The staff member's own emulation history; it prefills the three history tables of the dossier. */
export default function MyEmulationHistoryPage() {
  const cache = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [confirm, confirmDialog] = useConfirmDialog();
  const history = useQuery({ queryKey: ["my-history"], queryFn: historyApi.mine });
  const refresh = () => cache.invalidateQueries({ queryKey: ["my-history"] });
  const importer = useMutation({
    mutationFn: async (f: File) => historyApi.importRows(await readHistoryFile(f)),
    onSuccess: rows => { cache.setQueryData(["my-history"], rows); toast.success(`Đã nhập lịch sử (${rows.length} dòng).`); },
    onError: e => toast.error(getErrorMessage(e, e instanceof Error ? e.message : "Không nhập được tệp Excel.")),
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-16">
      <PageHeader
        breadcrumbs={[{ label: "Đánh giá cá nhân" }, { label: "Lịch sử thi đua" }]}
        title="Lịch sử thi đua"
        actions={<>
          <Button variant="outline" onClick={() => void downloadHistoryTemplate(history.data ?? [])}><Download className="h-4 w-4" />Tải mẫu Excel</Button>
          <Button className="bg-[#21409A] text-white hover:bg-[#1b347d]" disabled={importer.isPending} onClick={() => file.current?.click()}>
            <Upload className="h-4 w-4" />{importer.isPending ? "Đang nhập…" : "Nhập từ Excel"}
          </Button>
          <input ref={file} type="file" accept=".xlsx,.xls" className="hidden" aria-label="Chọn tệp Excel lịch sử"
            onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) importer.mutate(f); }} />
        </>}
      />
      {history.isError && <p role="alert" className="text-sm text-red-700">Không tải được lịch sử. <Button variant="link" onClick={() => history.refetch()}>Thử lại</Button></p>}
      {HISTORY_SECTIONS.map(section => (
        <HistorySection key={section.kind} section={section} loading={history.isPending}
          rows={(history.data ?? []).filter(r => r.kind === section.kind)} onChanged={refresh}
          onDelete={async row => {
            if (!row.id || !(await confirm({ title: "Xóa dòng lịch sử?", description: `${row.academicYear} · ${row.content}`, confirmText: "Xóa" }))) return;
            try { await historyApi.remove(row.id); refresh(); } catch (e) { toast.error(getErrorMessage(e, "Không xóa được.")); }
          }} />
      ))}
      {confirmDialog}
    </div>
  );
}

function HistorySection({ section, rows, loading, onChanged, onDelete }: {
  section: (typeof HISTORY_SECTIONS)[number]; rows: HistoryItem[]; loading: boolean;
  onChanged: () => void; onDelete: (row: HistoryItem) => void;
}) {
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const listId = `history-${section.kind}`;
  const save = async () => {
    setSaving(true);
    try {
      const item: HistoryItem = {
        kind: section.kind, academicYear: form.academicYear, content: form.content,
        decisionNumber: form.decisionNumber || null, decisionDate: form.decisionDate || null,
        issuingAuthority: form.issuingAuthority || null,
      };
      if (editing) await historyApi.update(editing, item); else await historyApi.create(item);
      setForm(EMPTY); setEditing(null); onChanged();
    } catch (e) { toast.error(getErrorMessage(e, "Không lưu được dòng lịch sử.")); }
    finally { setSaving(false); }
  };

  return (
    <Card className="border border-slate-200 bg-white shadow-xs">
      <CardContent className="space-y-3 p-4">
        <SectionHeader icon={ICONS[section.kind]} title={section.title} />
        <form className="grid gap-2 sm:grid-cols-[9rem_1fr_10rem] lg:grid-cols-[8rem_1fr_9rem_9.5rem_1fr_auto]" onSubmit={e => { e.preventDefault(); void save(); }}>
          <Input aria-label="Năm học" placeholder="2024-2025" value={form.academicYear} required pattern="\d{4}-\d{4}"
            onChange={e => setForm(f => ({ ...f, academicYear: e.target.value }))} />
          <Input aria-label={section.contentLabel} placeholder={section.contentLabel} list={listId} value={form.content} required maxLength={500}
            onChange={e => setForm(f => ({ ...f, content: e.target.value }))} />
          <datalist id={listId}>{section.suggestions.map(s => <option key={s} value={s} />)}</datalist>
          <Input aria-label="Số quyết định" placeholder="Số quyết định" value={form.decisionNumber} maxLength={200}
            onChange={e => setForm(f => ({ ...f, decisionNumber: e.target.value }))} />
          <Input aria-label="Ngày quyết định" type="date" value={form.decisionDate} max={new Date().toISOString().slice(0, 10)}
            onChange={e => setForm(f => ({ ...f, decisionDate: e.target.value }))} />
          <Input aria-label="Cơ quan ban hành" placeholder="Cơ quan ban hành" value={form.issuingAuthority} maxLength={255}
            onChange={e => setForm(f => ({ ...f, issuingAuthority: e.target.value }))} />
          <div className="flex gap-2">
            <Button type="submit" disabled={saving} className="bg-[#21409A] text-white hover:bg-[#1b347d]">
              {editing ? "Lưu" : <><Plus className="h-4 w-4" />Thêm</>}
            </Button>
            {editing && <Button type="button" variant="ghost" onClick={() => { setEditing(null); setForm(EMPTY); }}>Hủy</Button>}
          </div>
        </form>
        {editing && rows.find(r => r.id === editing)?.status === "VERIFIED" && (
          <p className="text-xs text-amber-700">Dòng này đã được đơn vị xác thực — sau khi sửa sẽ chuyển về trạng thái chờ xác thực.</p>
        )}
        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="w-32">Năm học</TableHead>
                <TableHead>{section.contentLabel}</TableHead>
                <TableHead className="w-40">Số quyết định</TableHead>
                <TableHead className="w-28">Ngày QĐ</TableHead>
                <TableHead>Cơ quan ban hành</TableHead>
                <TableHead className="w-36">Trạng thái</TableHead>
                <TableHead className="w-24 text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Đang tải…</TableCell></TableRow>
                : rows.length === 0 ? <TableRow><TableCell colSpan={7} className="py-6 text-center text-sm text-slate-500">Chưa có dữ liệu</TableCell></TableRow>
                : rows.map(row => {
                  const locked = row.source === "SYSTEM";
                  return (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium text-[#21409A]">{row.academicYear}</TableCell>
                    <TableCell className="text-slate-800">{row.content}</TableCell>
                    <TableCell className="text-slate-600">{row.decisionNumber || "—"}</TableCell>
                    <TableCell className="text-slate-600">{formatDecisionDate(row.decisionDate) || "—"}</TableCell>
                    <TableCell className="text-slate-600">{row.issuingAuthority || "—"}</TableCell>
                    <TableCell><StatusBadge row={row} /></TableCell>
                    <TableCell className="text-right">
                      <Button variant="ghost" size="icon" aria-label={`Sửa ${row.academicYear}`} disabled={locked}
                        onClick={() => {
                          setEditing(row.id ?? null);
                          setForm({ academicYear: row.academicYear, content: row.content, decisionNumber: row.decisionNumber ?? "",
                            decisionDate: row.decisionDate ?? "", issuingAuthority: row.issuingAuthority ?? "" });
                        }}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" size="icon" className="text-red-600 hover:bg-red-50" aria-label={`Xóa ${row.academicYear}`}
                        disabled={locked || row.status === "VERIFIED"}
                        title={row.status === "VERIFIED" ? "Dòng đã được đơn vị xác thực, không thể xóa" : undefined}
                        onClick={() => onDelete(row)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                  );
                })}
            </TableBody>
          </Table>
        </div>
      </CardContent>
    </Card>
  );
}
