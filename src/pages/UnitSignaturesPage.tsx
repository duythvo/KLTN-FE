import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, PenLine, Signature } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { unitSignatureApi, type UnitSignatureRow } from "@/features/unitSignatures/api";
import { getErrorMessage } from "@/lib/utils";

const ALL = "ALL";
const viDateTime = (iso?: string) => (iso ? new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—");

/**
 * Ký văn bản: trưởng đơn vị (QTV khoa) ký ô "Xác nhận của đơn vị" của Mẫu 2 cho nhiều sáng kiến Khoa đã duyệt cùng lúc —
 * bằng chữ ký trong hồ sơ hoặc vẽ tay. Ký xong, file PDF / Word của sáng kiến có chữ ký và lịch sử hồ sơ ghi lại lần ký.
 */
export default function UnitSignaturesPage() {
  const [tab, setTab] = useState<"pending" | "signed">("pending");
  const [roundId, setRoundId] = useState(ALL);
  const [q, setQ] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [signing, setSigning] = useState(false);
  const cache = useQueryClient();
  const signed = tab === "signed";
  const filter = roundId === ALL ? undefined : roundId;

  const rounds = useQuery({
    queryKey: ["innovation-rounds", "unit-signature-filter"],
    queryFn: async () => (await innovationRoundApi.getAll({ size: 100 })).data.result?.content ?? [],
  });
  const list = useQuery({ queryKey: ["unit-signatures", signed, filter, q], queryFn: () => unitSignatureApi.list(signed, filter, q) });
  const rows = list.data ?? [];
  const allPicked = !signed && rows.length > 0 && rows.every((r) => picked.includes(r.documentId));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const selected = rows.filter((r) => picked.includes(r.documentId));

  const sign = useMutation({
    mutationFn: (signature: string) => unitSignatureApi.sign(selected.map((r) => r.documentId), signature),
    onSuccess: (r) => {
      toast.success(`Đã ký ${r.signed} văn bản`);
      setPicked([]);
      void cache.invalidateQueries({ queryKey: ["unit-signatures"] });
      void cache.invalidateQueries({ queryKey: ["innovations"] });
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không ký được văn bản")),
  });
  const openPdf = (id: string) => unitSignatureApi.openPdf(id).catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")));

  const columns: ColumnDef<UnitSignatureRow>[] = [
    ...(!signed ? [{
      header: <input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={allPicked}
        onChange={() => setPicked(allPicked ? [] : rows.map((r) => r.documentId))} aria-label="Chọn tất cả" />,
      width: "w-10",
      cell: (r: UnitSignatureRow) => <input type="checkbox" className="h-4 w-4 accent-[#21409A]" checked={picked.includes(r.documentId)}
        onChange={() => toggle(r.documentId)} onClick={(e) => e.stopPropagation()} aria-label={r.innovationName} />,
    }] : []),
    {
      header: "Tên sáng kiến",
      cell: (r) => <a href={`/innovations/${r.innovationId}`} onClick={(e) => e.stopPropagation()}
        className="font-medium text-slate-900 hover:text-[#21409A] hover:underline">{r.innovationName}</a>,
    },
    { header: "Tác giả", cell: (r) => r.authorName ?? "—" },
    { header: "Đợt", cell: (r) => r.roundName ?? "—" },
    ...(signed ? [
      { header: "Người ký", cell: (r: UnitSignatureRow) => r.signerName ?? "—" },
      { header: "Thời gian ký", cell: (r: UnitSignatureRow) => viDateTime(r.signedAt), width: "w-40" },
    ] : []),
    {
      header: "Mẫu 2", align: "right", width: "w-24",
      cell: (r) => <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 text-xs"
        onClick={(e) => { e.stopPropagation(); void openPdf(r.documentId); }}><FileText className="h-3.5 w-3.5" />PDF</Button>,
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader title="Ký văn bản" breadcrumbs={[{ label: "Khoa" }, { label: "Ký văn bản" }]}
        actions={<Select value={roundId} onValueChange={(v) => { setRoundId(v); setPicked([]); }}>
          <SelectTrigger className="w-full bg-white sm:w-72" aria-label="Lọc theo đợt"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả đợt</SelectItem>
            {(rounds.data ?? []).map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
          </SelectContent>
        </Select>} />

      <Tabs value={tab} onValueChange={(v) => { setTab(v as typeof tab); setPicked([]); }}>
        <TabsList><TabsTrigger value="pending">Chờ ký</TabsTrigger><TabsTrigger value="signed">Đã ký</TabsTrigger></TabsList>
      </Tabs>

      <DataTableCard title={signed ? "Mẫu 2 đã ký" : "Mẫu 2 chờ ký"} icon={Signature} totalCount={rows.length}
        headerActions={!signed && (
          <Button disabled={!selected.length || sign.isPending} onClick={() => setSigning(true)} className="gap-1.5">
            <PenLine className="h-4 w-4" />Ký{selected.length ? ` (${selected.length})` : ""}
          </Button>
        )}>
        <DataTableToolbar searchPlaceholder="Tìm theo tên sáng kiến hoặc tác giả…" searchValue={q}
          onSearch={(v: string) => { setQ(v); setPicked([]); }} onReset={() => setQ("")} hasActiveFilters={!!q} />
        <DataTable columns={columns} data={rows} keyExtractor={(r) => r.documentId}
          isLoading={list.isLoading} isError={list.isError} errorMessage={getErrorMessage(list.error, "Không tải được danh sách")}
          emptyIcon={Signature}
          emptyMessage={q ? "Không có văn bản phù hợp" : signed ? "Chưa ký văn bản nào" : "Không có văn bản chờ ký"}
          emptyDescription={!signed && !q ? "Mẫu 2 xuất hiện ở đây khi Khoa duyệt sáng kiến." : undefined}
          onRowClick={signed ? undefined : (r) => toggle(r.documentId)} />
      </DataTableCard>

      <SignatureCaptureModal open={signing} onOpenChange={setSigning} title={`Ký ${selected.length} văn bản`}
        description="Chữ ký được đặt vào ô Xác nhận của đơn vị trong Mẫu 2 của các sáng kiến đã chọn."
        onConfirm={(signature) => { setSigning(false); sign.mutate(signature); }} />
    </div>
  );
}
