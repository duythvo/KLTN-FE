import { useState, useMemo } from "react";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  FileText,
  Plus,
  Search,
  Send,
  Loader2,
  RefreshCw,
  Trash2,
  Eye,
  Edit3,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useMyInnovations } from "../hooks/useMyInnovations";
import { useSubmitInnovation, useDeleteInnovation } from "../hooks/useInnovationMutations";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { InnovationStatusBadge } from "./InnovationStatusBadge";
import { Pagination } from "@/components/common/Pagination";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";

const STATUS_OPTIONS: { value: string; label: string }[] = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "DRAFT", label: "Bản nháp" },
  { value: "SUBMITTED", label: "Đã nộp" },
  { value: "PENDING_KHOA_REVIEW", label: "Chờ khoa duyệt" },
  { value: "KHOA_APPROVED", label: "Khoa đã duyệt" },
  { value: "KHOA_REJECTED", label: "Khoa từ chối" },
  { value: "PENDING_TRUONG_REVIEW", label: "Chờ trường duyệt" },
  { value: "FINAL_APPROVED", label: "Đã phê duyệt" },
];

const SCORE_TYPE_OPTIONS = [
  { value: "ALL", label: "Tất cả loại sáng kiến" },
  { value: "SCORE", label: "Có chấm điểm thi đua" },
  { value: "NO_SCORE", label: "Không chấm điểm" },
];

interface InnovationListProps {
  onCreateClick?: () => void;
  onRowClick?: (id: string) => void;
}

export function InnovationList({ onCreateClick, onRowClick }: InnovationListProps) {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [inputKeyword, setInputKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const [roundFilter, setRoundFilter] = useState("ALL");
  const [scoreTypeFilter, setScoreTypeFilter] = useState("ALL");

  // Fetch rounds for the round filter dropdown
  const { rounds = [] } = useInnovationRounds({ page: 0, size: 50 });

  const queryStatus = status === "ALL" ? undefined : status;

  const {
    innovations: rawInnovations = [],
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  } = useMyInnovations({
    page,
    size: pageSize,
    keyword: keyword || undefined,
    status: queryStatus,
  });

  const { mutate: submit, isPending: isSubmitting } = useSubmitInnovation();
  const { mutate: deleteInnovation, isPending: isDeleting } = useDeleteInnovation();

  const handleSearch = () => {
    setKeyword(inputKeyword);
    setPage(0);
  };

  const handleResetFilters = () => {
    setInputKeyword("");
    setKeyword("");
    setStatus("ALL");
    setRoundFilter("ALL");
    setScoreTypeFilter("ALL");
    setPage(0);
  };

  // Client-side filtering for Round and Score Type if backend endpoint doesn't support them directly
  const innovations = useMemo(() => {
    return rawInnovations.filter((item) => {
      if (roundFilter !== "ALL") {
        const itemRoundId = item.innovationRoundResponse?.id;
        if (itemRoundId !== roundFilter) return false;
      }
      if (scoreTypeFilter === "SCORE" && !item.isScore) return false;
      if (scoreTypeFilter === "NO_SCORE" && item.isScore) return false;
      return true;
    });
  }, [rawInnovations, roundFilter, scoreTypeFilter]);

  const handleSubmit = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const item = innovations.find(innovation => innovation.id === id);
      const roundId = item?.innovationRoundResponse?.id;
      if (!roundId) {
        toast.error("Hãy mở hồ sơ và chọn đợt sáng kiến trước khi nộp.");
        return;
      }
      const window = (await innovationRoundApi.getOperationWindow(roundId)).data.result;
      if (!window.submissionAllowed) {
        toast.error("Hiện không trong giai đoạn tiếp nhận sáng kiến của đợt này.");
        return;
      }
    } catch {
      toast.error("Không thể xác nhận thời gian tiếp nhận sáng kiến. Vui lòng thử lại.");
      return;
    }
    submit(id, {
      onSuccess: () => toast.success("Đã nộp sáng kiến thành công"),
      onError: () => toast.error("Nộp sáng kiến thất bại"),
    });
  };

  const handleDelete = (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm(`Bạn có chắc chắn muốn xóa bản nháp sáng kiến "${name}"?`)) {
      deleteInnovation(id, {
        onSuccess: () => toast.success(`Đã xóa sáng kiến "${name}" thành công`),
        onError: (err: any) =>
          toast.error(err.response?.data?.message || "Xóa sáng kiến thất bại"),
      });
    }
  };

  return (
    <Card className="border-slate-200 shadow-xs bg-white">
      <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between space-y-0 pb-4 border-b border-slate-100">
        <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <FileText className="h-5 w-5 text-[#21409A]" />
          Danh sách Sáng kiến của tôi
          <span className="ml-1 rounded-full bg-[#21409A]/10 px-2.5 py-0.5 text-xs font-semibold text-[#21409A]">
            {totalElements}
          </span>
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 w-8 text-slate-400 hover:text-[#21409A]"
            title="Làm mới"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
          </Button>
          {onCreateClick && (
            <Button
              id="btn-create-innovation"
              onClick={onCreateClick}
              className="bg-[#21409A] hover:bg-[#21409A]/90 text-white"
              size="sm"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo sáng kiến mới
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        {/* ── Multipurpose Filters Bar ── */}
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          {/* Keyword Search */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              id="innovation-search"
              placeholder="Tìm theo tên sáng kiến hoặc tác giả..."
              value={inputKeyword}
              onChange={(e) => setInputKeyword(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
              className="pl-9 text-xs sm:text-sm border-slate-200"
            />
          </div>

          {/* Status Filter */}
          <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
            <SelectTrigger id="innovation-status-filter" className="w-full sm:w-44 text-xs">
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

          {/* Round Filter */}
          <Select value={roundFilter} onValueChange={(v) => { setRoundFilter(v); setPage(0); }}>
            <SelectTrigger id="innovation-round-filter" className="w-full sm:w-48 text-xs">
              <SelectValue placeholder="Đợt sáng kiến" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL" className="text-xs">Tất cả đợt sáng kiến</SelectItem>
              {rounds.map((r) => (
                <SelectItem key={r.id} value={r.id} className="text-xs">
                  {r.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Score Type Filter */}
          <Select value={scoreTypeFilter} onValueChange={(v) => { setScoreTypeFilter(v); setPage(0); }}>
            <SelectTrigger id="innovation-score-filter" className="w-full sm:w-44 text-xs">
              <SelectValue placeholder="Loại sáng kiến" />
            </SelectTrigger>
            <SelectContent>
              {SCORE_TYPE_OPTIONS.map((s) => (
                <SelectItem key={s.value} value={s.value} className="text-xs">
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button onClick={handleSearch} variant="outline" size="sm" className="shrink-0 text-xs">
            <Search className="mr-1.5 h-3.5 w-3.5 text-slate-500" />
            Tìm
          </Button>

          {(keyword || status !== "ALL" || roundFilter !== "ALL" || scoreTypeFilter !== "ALL") && (
            <Button onClick={handleResetFilters} variant="ghost" size="sm" className="shrink-0 text-xs text-slate-500">
              Đặt lại
            </Button>
          )}
        </div>

        {/* ── Table with STT, Tên, Đợt, Năm học, Thời gian nộp, Trạng thái, Thao tác ── */}
        <div className={`overflow-x-auto rounded-lg border border-slate-200 ${isPlaceholderData ? "opacity-60" : ""}`}>
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/80 hover:bg-slate-50/80">
                <TableHead className="w-12 text-center text-xs font-semibold text-slate-700">STT</TableHead>
                <TableHead className="min-w-[220px] text-xs font-semibold text-slate-700">Tên sáng kiến</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Đợt sáng kiến</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Năm học</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Thời gian nộp</TableHead>
                <TableHead className="text-xs font-semibold text-slate-700">Trạng thái</TableHead>
                <TableHead className="text-right text-xs font-semibold text-slate-700 pr-4 min-w-[150px]">
                  Thao tác
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading && (
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={i}>
                    <TableCell colSpan={7} className="py-4 text-center">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                    </TableCell>
                  </TableRow>
                ))
              )}
              {isError && (
                <TableRow>
                  <TableCell colSpan={7} className="py-8 text-center text-sm text-red-500">
                    Lỗi tải dữ liệu: {error instanceof Error ? error.message : "Lỗi không xác định"}
                  </TableCell>
                </TableRow>
              )}
              {!isLoading && !isError && innovations.length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} className="py-12 text-center">
                    <div className="flex flex-col items-center gap-2">
                      <FileText className="h-10 w-10 text-slate-300" />
                      <p className="text-sm font-medium text-slate-500">Chưa có sáng kiến nào phù hợp</p>
                    </div>
                  </TableCell>
                </TableRow>
              )}
              {innovations.map((item, idx) => {
                const rowNumber = page * pageSize + idx + 1;
                const roundName = item.innovationRoundResponse?.name || "Đợt 1 năm học 2026-2027";
                const academicYear =
                  item.innovationRoundResponse?.acedamicYear ||
                  item.innovationRoundResponse?.academicYear ||
                  "2026 – 2027";

                return (
                  <TableRow
                    key={item.id}
                    className="cursor-pointer hover:bg-slate-50/70 transition-colors"
                    onClick={() => onRowClick ? onRowClick(item.id) : navigate(`/innovations/${item.id}`)}
                  >
                    {/* STT */}
                    <TableCell className="text-center text-xs font-medium text-slate-500">
                      {rowNumber}
                    </TableCell>

                    {/* Tên sáng kiến */}
                    <TableCell className="font-medium text-slate-900">
                      <div className="flex flex-col gap-1 max-w-sm">
                        <span className="line-clamp-2 text-sm leading-snug">{item.innovationName}</span>
                        {item.isScore && (
                          <span className="inline-flex w-fit items-center rounded-sm bg-amber-50 px-1.5 py-0.5 text-[10px] font-medium text-amber-700">
                            Có chấm điểm thi đua
                          </span>
                        )}
                      </div>
                    </TableCell>

                    {/* Đợt sáng kiến */}
                    <TableCell className="text-xs text-slate-600">
                      <span className="line-clamp-1">{roundName}</span>
                    </TableCell>

                    {/* Năm học */}
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {academicYear}
                    </TableCell>

                    {/* Thời gian nộp */}
                    <TableCell className="text-xs text-slate-500 whitespace-nowrap">
                      {item.createdAt
                        ? format(new Date(item.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })
                        : "—"}
                    </TableCell>

                    {/* Trạng thái */}
                    <TableCell>
                      <InnovationStatusBadge status={item.status} />
                    </TableCell>

                    {/* Thao tác (Xem, Sửa, Nộp, Xóa) */}
                    <TableCell className="text-right pr-4" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        {/* Nút Xem */}
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => navigate(`/innovations/${item.id}`)}
                          className="h-8 w-8 text-slate-500 hover:text-[#21409A] hover:bg-blue-50"
                          title="Xem chi tiết sáng kiến"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>

                        {/* Nút Sửa (cho phép khi là DRAFT) */}
                        {item.status === "DRAFT" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => navigate(`/innovations/${item.id}?tab=form`)}
                            className="h-8 w-8 text-slate-500 hover:text-amber-600 hover:bg-amber-50"
                            title="Chỉnh sửa nội dung"
                          >
                            <Edit3 className="h-4 w-4" />
                          </Button>
                        )}

                        {/* Nút Nộp (cho phép khi là DRAFT) */}
                        {item.status === "DRAFT" && (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => handleSubmit(item.id, e)}
                            disabled={isSubmitting || isDeleting}
                            className="h-7 px-2.5 text-xs border-[#21409A] text-[#21409A] hover:bg-[#21409A] hover:text-white"
                            title="Nộp sáng kiến lên cấp Khoa"
                          >
                            {isSubmitting ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5 mr-1" />
                            )}
                            Nộp
                          </Button>
                        )}

                        {/* Nút Xóa (cho phép khi là DRAFT) */}
                        {item.status === "DRAFT" && (
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={(e) => handleDelete(item.id, item.innovationName, e)}
                            disabled={isSubmitting || isDeleting}
                            className="h-8 w-8 text-slate-400 hover:text-red-600 hover:bg-red-50"
                            title="Xóa bản nháp sáng kiến"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        <Pagination
          page={page}
          pageSize={pageSize}
          totalElements={totalElements}
          totalPages={totalPages}
          onPageChange={setPage}
          onPageSizeChange={setPageSize}
          pageSizeOptions={[5, 10, 20, 50]}
          disabled={isLoading}
        />
      </CardContent>
    </Card>
  );
}
