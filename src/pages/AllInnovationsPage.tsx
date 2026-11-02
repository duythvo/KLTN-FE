import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  FileText,
  Search,
  Loader2,
  RefreshCw,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Pagination } from "@/components/common/Pagination";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useAllInnovations } from "@/features/innovations/hooks/useAllInnovations";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";

const STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "SUBMITTED", label: "Đã nộp" },
  { value: "PENDING_KHOA_REVIEW", label: "Đang chấm tại Khoa" },
  { value: "KHOA_APPROVED", label: "Khoa đã duyệt" },
  { value: "KHOA_REJECTED", label: "Khoa từ chối" },
  { value: "PENDING_TRUONG_REVIEW", label: "Đang chấm tại Trường" },
  { value: "FINAL_APPROVED", label: "Đã phê duyệt chung cuộc" },
];

export default function AllInnovationsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [keyword, setKeyword] = useState("");
  const [inputKeyword, setInputKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const [roundId, setRoundId] = useState("ALL");
  const [departmentId, setDepartmentId] = useState("ALL");

  const { rounds = [] } = useInnovationRounds({ page: 0, size: 50 });
  const { departments = [] } = useAllDepartments();

  const queryStatus = status === "ALL" ? undefined : status;
  const queryRoundId = roundId === "ALL" ? undefined : roundId;
  const queryDepartmentId = departmentId === "ALL" ? undefined : departmentId;

  const {
    innovations,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useAllInnovations({
    page,
    size: pageSize,
    departmentId: queryDepartmentId,
    roundId: queryRoundId,
    status: queryStatus,
    keyword: keyword || undefined,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setKeyword(inputKeyword.trim());
    setPage(0);
  };

  const handleResetFilters = () => {
    setInputKeyword("");
    setKeyword("");
    setStatus("ALL");
    setRoundId("ALL");
    setDepartmentId("ALL");
    setPage(0);
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Danh sách Sáng kiến Toàn trường
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tra cứu, lọc và theo dõi hồ sơ sáng kiến của tất cả các Khoa/Viện trong toàn trường
          </p>
        </div>
      </div>

      {/* ── Multipurpose Filters Bar ── */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <Input
              value={inputKeyword}
              onChange={(e) => setInputKeyword(e.target.value)}
              placeholder="Tìm theo tên sáng kiến, tác giả..."
              className="pl-9 h-9 text-xs"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" className="text-xs shrink-0">
            Tìm
          </Button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          {/* Lọc theo Khoa */}
          <Select value={departmentId} onValueChange={(v) => { setDepartmentId(v); setPage(0); }}>
            <SelectTrigger className="w-48 h-9 text-xs bg-white">
              <SelectValue placeholder="Khoa / Viện" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">Tất cả Khoa / Viện</SelectItem>
              {departments.map((d) => (
                <SelectItem key={d.id} value={d.id} className="text-xs">
                  {d.departmentName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Lọc theo Đợt */}
          <Select value={roundId} onValueChange={(v) => { setRoundId(v); setPage(0); }}>
            <SelectTrigger className="w-44 h-9 text-xs bg-white">
              <SelectValue placeholder="Đợt sáng kiến" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">Tất cả đợt</SelectItem>
              {rounds.map((r) => (
                <SelectItem key={r.id} value={r.id} className="text-xs">
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Lọc theo Trạng thái */}
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
            <SelectTrigger className="w-40 h-9 text-xs bg-white">
              <SelectValue placeholder="Trạng thái" />
            </SelectTrigger>
            <SelectContent>
              {STATUS_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value} className="text-xs">
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {(keyword || status !== "ALL" || roundId !== "ALL" || departmentId !== "ALL") && (
            <Button
              onClick={handleResetFilters}
              variant="ghost"
              size="sm"
              className="text-xs text-slate-500 shrink-0"
            >
              Đặt lại
            </Button>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="text-xs text-slate-600 gap-1.5 shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* ── Table Card ── */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <Table>
          <TableHeader className="bg-slate-50/80">
            <TableRow>
              <TableHead className="w-14 text-center text-xs font-semibold text-slate-600">STT</TableHead>
              <TableHead className="min-w-[280px] text-xs font-semibold text-slate-600">Tên sáng kiến</TableHead>
              <TableHead className="min-w-[150px] text-xs font-semibold text-slate-600">Tác giả</TableHead>
              <TableHead className="w-44 text-xs font-semibold text-slate-600">Đợt áp dụng</TableHead>
              <TableHead className="w-32 text-xs font-semibold text-slate-600">Ngày tạo</TableHead>
              <TableHead className="w-36 text-center text-xs font-semibold text-slate-600">Trạng thái</TableHead>
              <TableHead className="w-24 text-right text-xs font-semibold text-slate-600 pr-5">Thao tác</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={7} className="h-44 text-center">
                  <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                    <Loader2 className="h-6 w-6 animate-spin text-[#21409A]" />
                    <span className="text-xs">Đang tải danh sách sáng kiến toàn trường...</span>
                  </div>
                </TableCell>
              </TableRow>
            ) : innovations.length === 0 ? (
              <TableRow>
                <TableCell colSpan={7} className="h-44 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-1.5">
                    <FileText className="h-8 w-8 text-slate-300" />
                    <p className="text-sm font-medium text-slate-600">Không tìm thấy sáng kiến nào</p>
                    <p className="text-xs text-slate-400">
                      Vui lòng thử tìm kiếm với từ khóa khác hoặc điều chỉnh lại bộ lọc
                    </p>
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              innovations.map((item, index) => {
                const roundName = item.innovationRoundResponse?.name || "Đợt chung";
                const createdDateStr = item.createdAt
                  ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi })
                  : "—";

                return (
                  <TableRow
                    key={item.id}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                    onClick={() => navigate(`/innovations/${item.id}`)}
                  >
                    <TableCell className="text-center text-xs font-medium text-slate-500">
                      {page * pageSize + index + 1}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <span className="text-xs font-semibold text-slate-900 line-clamp-2 hover:text-[#21409A]">
                          {item.innovationName}
                        </span>
                        {item.isScore && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-200">
                            ⭐ Đăng ký xét thi đua
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-xs text-slate-700">
                      <span className="font-medium text-slate-900">{item.createdBy || "Giảng viên"}</span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-600">
                      <span className="line-clamp-1">{roundName}</span>
                    </TableCell>
                    <TableCell className="text-xs text-slate-500">
                      {createdDateStr}
                    </TableCell>
                    <TableCell className="text-center">
                      <InnovationStatusBadge status={item.status} />
                    </TableCell>
                    <TableCell className="text-right pr-5" onClick={(e) => e.stopPropagation()}>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/innovations/${item.id}`)}
                        className="h-8 w-8 p-0 text-slate-500 hover:text-[#21409A]"
                        title="Xem chi tiết sáng kiến"
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>

      {/* ── Pagination ── */}
      {totalPages > 1 && (
        <Pagination
          page={page}
          totalPages={totalPages}
          totalElements={totalElements}
          pageSize={pageSize}
          onPageChange={setPage}
        />
      )}
    </div>
  );
}
