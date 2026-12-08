import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Award, BadgeCheck, CheckCircle2, Eye, Search, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/common/Pagination";
import { councilApi } from "../api";
import type { CouncilInnovationResponse } from "@/services/council.types";
import type { InnovationStatus } from "@/services/innovation.types";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";

/** Hội đồng Trường đã đóng chỉ còn 3 kết quả này (hồ sơ treo được chốt khi đóng) — ô thống kê, bộ lọc và cột Kết quả dùng chung nhãn. */
const RESULTS = [
  { status: "FINAL_APPROVED", icon: BadgeCheck, className: "text-emerald-800 bg-emerald-50 border-emerald-200" },
  { status: "TRUONG_APPROVED", icon: CheckCircle2, className: "text-teal-800 bg-teal-50 border-teal-200" },
  { status: "TRUONG_REJECTED", icon: XCircle, className: "text-rose-700 bg-rose-50 border-rose-200" },
] as const satisfies readonly { status: InnovationStatus; icon: unknown; className: string }[];
const ALL = "ALL";

/**
 * Kết quả thẩm định chung cuộc: từng sáng kiến của hội đồng Trường đã đóng (một đợt một hội đồng Trường),
 * với số phiếu và kết quả. Khác tab "Danh sách Hội đồng Trường" (quản lý hội đồng).
 */
export function SchoolFinalResults() {
  const navigate = useNavigate();
  const [councilId, setCouncilId] = useState<string>("");
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<string>(ALL);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const councils = useQuery({
    queryKey: ["school-final-councils"],
    queryFn: async () => (await councilApi.getAll({ level: "TRUONG", status: "COMPLETED", page: 0, size: 100 })).data.result.content,
  });
  const selected = councils.data?.find((c) => c.id === councilId) ?? councils.data?.[0];

  const innovations = useQuery({
    queryKey: ["school-final-innovations", selected?.id, page, pageSize, search, status],
    queryFn: async () => (await councilApi.getInnovations(selected!.id, {
      page, size: pageSize, keyword: search || undefined, status: status === ALL ? undefined : status,
    })).data.result,
    enabled: !!selected,
  });
  // số hồ sơ theo từng kết quả (đếm từ server, không phụ thuộc trang/tìm kiếm đang xem)
  const counts = useQueries({
    queries: RESULTS.map((r) => ({
      queryKey: ["school-final-count", selected?.id, r.status],
      queryFn: async () => (await councilApi.getInnovations(selected!.id, { page: 0, size: 1, status: r.status })).data.result.totalElements,
      enabled: !!selected,
    })),
  });
  const filterBy = (value: string) => { setStatus(value); setPage(0); };

  if (councils.isPending) return <p role="status" className="rounded-xl border bg-white p-6 text-sm text-slate-500">Đang tải kết quả…</p>;
  if (councils.isError) return <div role="alert" className="rounded-xl border bg-white p-6 text-sm text-red-700">Không tải được kết quả. <Button variant="outline" size="sm" onClick={() => councils.refetch()}>Thử lại</Button></div>;
  if (!selected) return (
    <div className="rounded-xl border border-dashed bg-white p-10 text-center">
      <Award className="mx-auto h-8 w-8 text-slate-300" />
      <p className="mt-2 font-medium text-slate-700">Chưa có kết quả chung cuộc</p>
      <p className="mt-1 text-sm text-slate-500">Kết quả hiện khi hội đồng Trường của đợt kết thúc (tới giai đoạn Công bố hoặc khi đợt kết thúc).</p>
    </div>
  );

  const rows = innovations.data?.content ?? [];

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#21409A]"><Award className="h-4 w-4" />Kết quả thẩm định chung cuộc</h2>
          <p className="mt-0.5 text-sm text-slate-500">Kết quả biểu quyết của hội đồng Trường cho từng sáng kiến (đạt khi ≥ 50% thành viên đồng ý).</p>
        </div>
        <Select value={selected.id} onValueChange={(v) => { setCouncilId(v); setStatus(ALL); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-80" aria-label="Chọn đợt sáng kiến"><SelectValue /></SelectTrigger>
          <SelectContent>
            {councils.data!.map((c) => <SelectItem key={c.id} value={c.id}>{c.roundName ? `${c.roundName} — ` : ""}{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {RESULTS.map((r, i) => {
          const active = status === r.status;
          return (
            <button key={r.status} type="button" aria-pressed={active} onClick={() => filterBy(active ? ALL : r.status)}
              className={`flex items-center gap-3 rounded-lg border p-3 text-left transition hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#21409A] ${r.className} ${active ? "ring-2 ring-current" : ""}`}>
              <r.icon className="h-5 w-5 shrink-0" aria-hidden />
              <div><p className="text-xs font-medium">{INNOVATION_STATUS_CONFIG[r.status].label}</p><p className="text-xl font-bold">{counts[i].data ?? "—"}</p></div>
            </button>
          );
        })}
      </div>

      <form className="flex flex-wrap gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(keyword.trim()); setPage(0); }}>
        <div className="relative min-w-[200px] flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm sáng kiến, tác giả…" className="pl-9" aria-label="Tìm sáng kiến" />
        </div>
        <Select value={status} onValueChange={filterBy}>
          <SelectTrigger className="w-full sm:w-60" aria-label="Lọc theo kết quả"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Tất cả kết quả</SelectItem>
            {RESULTS.map((r) => <SelectItem key={r.status} value={r.status}>{INNOVATION_STATUS_CONFIG[r.status].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Button type="submit" variant="outline"><Search className="h-4 w-4" />Tìm</Button>
      </form>

      <Table containerClassName="rounded-lg border border-slate-200">
        <TableHeader>
          <TableRow>
            <TableHead className="w-12 text-center">STT</TableHead>
            <TableHead>Tên sáng kiến</TableHead>
            <TableHead>Tác giả</TableHead>
            <TableHead>Khoa / Đơn vị</TableHead>
            <TableHead className="text-center">Điểm TB / Phiếu</TableHead>
            <TableHead>Kết quả</TableHead>
            <TableHead className="text-right">Thao tác</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {innovations.isPending && <TableRow><TableCell colSpan={7} className="py-8 text-center text-slate-500">Đang tải…</TableCell></TableRow>}
          {innovations.isError && <TableRow><TableCell colSpan={7} className="py-8 text-center text-red-700">Không tải được danh sách sáng kiến.</TableCell></TableRow>}
          {innovations.data && rows.length === 0 && <TableRow><TableCell colSpan={7} className="py-8 text-center text-slate-500">Không có sáng kiến phù hợp.</TableCell></TableRow>}
          {rows.map((item: CouncilInnovationResponse, index) => {
            const id = item.innovationId ?? item.id;
            const vote = item.schoolVote;
            return (
              <TableRow key={item.id}>
                <TableCell className="text-center text-slate-500">{page * pageSize + index + 1}</TableCell>
                <TableCell className="min-w-[220px] font-medium text-slate-900">{item.innovationName}</TableCell>
                <TableCell className="whitespace-nowrap">{item.authorName ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-slate-600">{item.departmentName ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-center">{vote ? `${vote.yes} đồng ý / ${vote.no} không (của ${vote.eligibleCount})` : item.scoreCount ? `${(item.averageScore ?? 0).toFixed(1)} đ (${item.scoreCount} phiếu)` : "—"}</TableCell>
                <TableCell>{item.isScore === false ? <Badge variant="secondary">Chỉ theo dõi</Badge> : <InnovationStatusBadge status={item.status} />}</TableCell>
                <TableCell className="text-right">
                  <Button variant="ghost" size="icon" aria-label={`Xem sáng kiến ${item.innovationName}`} onClick={() => navigate(`/innovations/${id}`)}><Eye className="h-4 w-4 text-[#21409A]" /></Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      {innovations.data && (
        <Pagination page={page} pageSize={pageSize} totalElements={innovations.data.totalElements}
          totalPages={Math.max(1, innovations.data.totalPages)} onPageChange={setPage}
          onPageSizeChange={(size) => { setPageSize(size); setPage(0); }} />
      )}
    </section>
  );
}
