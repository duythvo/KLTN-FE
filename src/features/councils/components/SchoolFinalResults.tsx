import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Award, CheckCircle2, Clock, Eye, Search, XCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Pagination } from "@/components/common/Pagination";
import { councilApi } from "../api";
import type { CouncilInnovationResponse } from "@/services/council.types";


const RESULT: Record<string, { label: string; variant: "success" | "default" | "destructive" | "secondary" }> = {
  FINAL_APPROVED: { label: "Đã công nhận", variant: "success" },
  TRUONG_APPROVED: { label: "Đạt — chờ công bố", variant: "default" },
  TRUONG_REJECTED: { label: "Không đạt", variant: "destructive" },
};

/**
 * Kết quả thẩm định chung cuộc: từng sáng kiến của hội đồng Trường đã đóng (một đợt một hội đồng Trường),
 * với số phiếu và kết quả. Khác tab "Danh sách Hội đồng Trường" (quản lý hội đồng).
 */
export function SchoolFinalResults() {
  const navigate = useNavigate();
  const [councilId, setCouncilId] = useState<string>("");
  const [keyword, setKeyword] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);

  const councils = useQuery({
    queryKey: ["school-final-councils"],
    queryFn: async () => (await councilApi.getAll({ level: "TRUONG", status: "COMPLETED", page: 0, size: 100 })).data.result.content,
  });
  const selected = councils.data?.find((c) => c.id === councilId) ?? councils.data?.[0];

  const innovations = useQuery({
    queryKey: ["school-final-innovations", selected?.id, page, pageSize, search],
    queryFn: async () => (await councilApi.getInnovations(selected!.id, { page, size: pageSize, keyword: search || undefined })).data.result,
    enabled: !!selected,
  });

  if (councils.isPending) return <p role="status" className="rounded-xl border bg-white p-6 text-sm text-slate-500">Đang tải kết quả…</p>;
  if (councils.isError) return <div role="alert" className="rounded-xl border bg-white p-6 text-sm text-red-700">Không tải được kết quả. <Button variant="outline" size="sm" onClick={() => councils.refetch()}>Thử lại</Button></div>;
  if (!selected) return (
    <div className="rounded-xl border border-dashed bg-white p-10 text-center">
      <Award className="mx-auto h-8 w-8 text-slate-300" />
      <p className="mt-2 font-medium text-slate-700">Chưa có kết quả chung cuộc</p>
      <p className="mt-1 text-sm text-slate-500">Kết quả hiện khi hội đồng Trường của đợt kết thúc (tới giai đoạn Công bố hoặc khi đợt kết thúc).</p>
    </div>
  );

  const progress = selected.progress;
  const rows = innovations.data?.content ?? [];
  const stats = [
    { label: "Đạt", value: progress?.passed ?? 0, icon: CheckCircle2, className: "text-emerald-700 bg-emerald-50 border-emerald-200" },
    { label: "Không đạt", value: progress?.rejected ?? 0, icon: XCircle, className: "text-rose-700 bg-rose-50 border-rose-200" },
    { label: "Chưa chốt", value: progress?.pending ?? 0, icon: Clock, className: "text-amber-800 bg-amber-50 border-amber-200" },
  ];

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-[#21409A]"><Award className="h-4 w-4" />Kết quả thẩm định chung cuộc</h2>
          <p className="mt-0.5 text-sm text-slate-500">Kết quả biểu quyết của hội đồng Trường cho từng sáng kiến (đạt khi ≥ 50% thành viên đồng ý).</p>
        </div>
        <Select value={selected.id} onValueChange={(v) => { setCouncilId(v); setPage(0); }}>
          <SelectTrigger className="w-full sm:w-80" aria-label="Chọn đợt sáng kiến"><SelectValue /></SelectTrigger>
          <SelectContent>
            {councils.data!.map((c) => <SelectItem key={c.id} value={c.id}>{c.roundName ? `${c.roundName} — ` : ""}{c.name}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {stats.map((s) => (
          <div key={s.label} className={`flex items-center gap-3 rounded-lg border p-3 ${s.className}`}>
            <s.icon className="h-5 w-5 shrink-0" aria-hidden />
            <div><p className="text-xs font-medium">{s.label}</p><p className="text-xl font-bold">{s.value}</p></div>
          </div>
        ))}
      </div>

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); setSearch(keyword.trim()); setPage(0); }}>
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
          <Input value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="Tìm sáng kiến, tác giả…" className="pl-9" aria-label="Tìm sáng kiến" />
        </div>
        <Button type="submit" variant="outline"><Search className="h-4 w-4" />Tìm</Button>
      </form>

      <Table containerClassName="rounded-lg border border-slate-200">
        <TableHeader>
          <TableRow>
            <TableHead className="w-12 text-center">STT</TableHead>
            <TableHead>Tên sáng kiến</TableHead>
            <TableHead>Tác giả</TableHead>
            <TableHead>Khoa / Đơn vị</TableHead>
            <TableHead className="text-center">Phiếu (đồng ý / không)</TableHead>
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
            const result = RESULT[item.status] ?? { label: item.isScore === false ? "Chỉ theo dõi" : "Chưa chốt", variant: "secondary" as const };
            const vote = item.schoolVote;
            return (
              <TableRow key={item.id}>
                <TableCell className="text-center text-slate-500">{page * pageSize + index + 1}</TableCell>
                <TableCell className="min-w-[220px] font-medium text-slate-900">{item.innovationName}</TableCell>
                <TableCell className="whitespace-nowrap">{item.authorName ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-slate-600">{item.departmentName ?? "—"}</TableCell>
                <TableCell className="whitespace-nowrap text-center">{vote ? `${vote.yes} / ${vote.no} (của ${vote.eligibleCount})` : "—"}</TableCell>
                <TableCell><Badge variant={result.variant}>{result.label}</Badge></TableCell>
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
