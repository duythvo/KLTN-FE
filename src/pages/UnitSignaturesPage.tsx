import { useState } from "react";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
import { pageHeading } from "@/constants/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileText, PenLine, Signature } from "lucide-react";
import { DataTable, type ColumnDef } from "@/components/common/DataTable";
import { DataTableCard } from "@/components/common/DataTableCard";
import { DataTableToolbar } from "@/components/common/DataTableToolbar";
import { PageHeader } from "@/components/common/PageHeader";
import SignatureCaptureModal from "@/components/common/SignatureCaptureModal";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { unitSignatureApi, type UnitSignatureRow } from "@/features/unitSignatures/api";
import { getErrorMessage } from "@/lib/utils";

const ALL = "ALL";
const PAGE_SIZE = 10;
const viDateTime = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";

/**
 * Ký văn bản: trưởng đơn vị (QTV khoa) ký ô "Xác nhận của đơn vị" của Mẫu 2 cho nhiều sáng kiến Khoa đã duyệt cùng lúc —
 * bằng chữ ký trong hồ sơ hoặc vẽ tay. Ký xong, file PDF / Word của sáng kiến có chữ ký và lịch sử hồ sơ ghi lại lần ký.
 */
export default function UnitSignaturesPage() {
  const [tab, setTab] = useState<"pending" | "signed">("pending");
  const { roundId, setRoundId, reset: resetRound, isDefault: isDefaultRound, rounds } = useRoundFilter(null, ALL);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [selected, setPicked] = useState<UnitSignatureRow[]>([]); // giữ cả dòng: chọn được qua nhiều trang
  const [signing, setSigning] = useState(false);
  const cache = useQueryClient();
  const signed = tab === "signed";
  const filter = roundId === ALL ? undefined : roundId;

  const list = useQuery({
    queryKey: ["unit-signatures", signed, filter, q, page],
    queryFn: () => unitSignatureApi.list(signed, filter, q, page, PAGE_SIZE),
  });
  const rows = list.data?.content ?? [];
  const picked = selected.map((r) => r.documentId);
  const allPicked = !signed && rows.length > 0 && rows.every((r) => picked.includes(r.documentId));
  const toggle = (row: UnitSignatureRow) =>
    setPicked((p) =>
      p.some((x) => x.documentId === row.documentId) ? p.filter((x) => x.documentId !== row.documentId) : [...p, row],
    );
  const toggleAll = () =>
    setPicked((p) =>
      allPicked
        ? p.filter((x) => !rows.some((r) => r.documentId === x.documentId))
        : [...p, ...rows.filter((r) => !picked.includes(r.documentId))],
    );

  const sign = useMutation({
    mutationFn: (signature: string) =>
      unitSignatureApi.sign(
        selected.map((r) => r.documentId),
        signature,
      ),
    onSuccess: (r) => {
      toast.success(`Đã ký ${r.signed} văn bản`);
      setPicked([]);
      void cache.invalidateQueries({ queryKey: ["unit-signatures"] });
      void cache.invalidateQueries({ queryKey: ["innovations"] });
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không ký được văn bản")),
  });
  // "Chọn tất cả N": lấy mọi văn bản khớp bộ lọc (qua nhiều trang), không chỉ trang đang xem
  const total = list.data?.totalElements ?? 0;
  const pickAll = useMutation({
    mutationFn: async () => {
      const all: UnitSignatureRow[] = [];
      for (let p = 0; ; p++) {
        const res = await unitSignatureApi.list(false, filter, q, p, 100);
        all.push(...res.content);
        if (p + 1 >= res.totalPages) break;
      }
      return all;
    },
    onSuccess: (all) => setPicked(all),
    onError: (e) => toast.error(getErrorMessage(e, "Không tải được danh sách")),
  });
  const openPdf = (id: string) =>
    unitSignatureApi.openPdf(id).catch((e) => toast.error(getErrorMessage(e, "Không mở được file PDF")));

  const columns: ColumnDef<UnitSignatureRow>[] = [
    ...(!signed
      ? [
          {
            header: (
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#21409A]"
                checked={allPicked}
                onChange={toggleAll}
                aria-label="Chọn tất cả"
              />
            ),
            width: "w-10",
            cell: (r: UnitSignatureRow) => (
              <input
                type="checkbox"
                className="h-4 w-4 accent-[#21409A]"
                checked={picked.includes(r.documentId)}
                onChange={() => toggle(r)}
                onClick={(e) => e.stopPropagation()}
                aria-label={r.innovationName}
              />
            ),
          },
        ]
      : []),
    {
      header: "Tên sáng kiến",
      cell: (r) => (
        <a
          href={`/innovations/${r.innovationId}`}
          onClick={(e) => e.stopPropagation()}
          className="font-medium text-slate-900 hover:text-[#21409A] hover:underline"
        >
          {r.innovationName}
        </a>
      ),
    },
    { header: "Tác giả", cell: (r) => r.authorName ?? "—" },
    { header: "Đợt", cell: (r) => r.roundName ?? "—", hidden: !!filter },
    ...(signed
      ? [
          { header: "Người ký", cell: (r: UnitSignatureRow) => r.signerName ?? "—" },
          { header: "Thời gian ký", cell: (r: UnitSignatureRow) => viDateTime(r.signedAt), width: "w-40" },
        ]
      : []),
    {
      header: "Mẫu 2",
      align: "right",
      width: "w-24",
      cell: (r) => (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 gap-1 text-xs"
          onClick={(e) => {
            e.stopPropagation();
            void openPdf(r.documentId);
          }}
        >
          <FileText className="h-3.5 w-3.5" />
          PDF
        </Button>
      ),
    },
  ];

  return (
    <div className="mx-auto w-full max-w-7xl 2xl:max-w-[1760px] space-y-5 pb-10">
      <PageHeader {...pageHeading("facultySignatures")} />

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as typeof tab);
          setPicked([]);
          setPage(0);
        }}
      >
        <TabsList>
          <TabsTrigger value="pending">Chờ ký</TabsTrigger>
          <TabsTrigger value="signed">Đã ký</TabsTrigger>
        </TabsList>
      </Tabs>

      <DataTableCard
        headerActions={
          !signed && (
            <Button disabled={!selected.length || sign.isPending} onClick={() => setSigning(true)} className="gap-1.5">
              <PenLine className="h-4 w-4" />
              Ký{selected.length ? ` (${selected.length})` : ""}
            </Button>
          )
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo tên sáng kiến, tác giả..."
          searchValue={q}
          onSearch={(v: string) => {
            setQ(v);
            setPage(0);
          }}
          onReset={() => {
            setQ("");
            resetRound();
            setPage(0);
          }}
          hasActiveFilters={!!q || !isDefaultRound}
          filters={
            <RoundFilterSelect
              value={roundId}
              rounds={rounds}
              allValue={ALL}
              onChange={(v) => {
                setRoundId(v);
                setPage(0);
              }}
            />
          }
        />
        {!signed && selected.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 rounded-md bg-blue-50 px-3 py-2 text-sm text-slate-700">
            <span>
              Đã chọn <b>{selected.length}</b> văn bản.
            </span>
            {selected.length < total && (
              <Button
                type="button"
                variant="link"
                className="h-auto p-0"
                disabled={pickAll.isPending}
                onClick={() => pickAll.mutate()}
              >
                {pickAll.isPending ? "Đang chọn…" : `Chọn tất cả ${total} văn bản`}
              </Button>
            )}
            <Button type="button" variant="link" className="h-auto p-0 text-slate-600" onClick={() => setPicked([])}>
              Bỏ chọn
            </Button>
          </div>
        )}
        <DataTable
          columns={columns}
          data={rows}
          keyExtractor={(r) => r.documentId}
          isLoading={list.isLoading}
          isError={list.isError}
          errorMessage={getErrorMessage(list.error, "Không tải được danh sách")}
          emptyIcon={Signature}
          emptyMessage={q ? "Không có văn bản phù hợp" : signed ? "Chưa ký văn bản nào" : "Không có văn bản chờ ký"}
          emptyDescription={!signed && !q ? "Mẫu 2 xuất hiện ở đây khi Khoa duyệt sáng kiến." : undefined}
          onRowClick={signed ? undefined : (r) => toggle(r)}
          pagination={{
            page,
            pageSize: PAGE_SIZE,
            totalElements: list.data?.totalElements ?? 0,
            totalPages: list.data?.totalPages ?? 0,
            onPageChange: setPage,
          }}
        />
      </DataTableCard>

      <SignatureCaptureModal
        open={signing}
        onOpenChange={setSigning}
        title={`Ký ${selected.length} văn bản`}
        description="Chữ ký được đặt vào ô Xác nhận của đơn vị trong Mẫu 2 của các sáng kiến đã chọn."
        onConfirm={(signature) => {
          setSigning(false);
          sign.mutate(signature);
        }}
      />
    </div>
  );
}
