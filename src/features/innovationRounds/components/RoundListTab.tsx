import { useState, useEffect } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  CalendarRange,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Loader2,
  Search,
  Eye,
  Edit,
  Trash2,
  FileSpreadsheet,
  Plus,
  Filter,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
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
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  useInnovationRounds,
  useDeleteInnovationRound,
} from "../hooks/useInnovationRounds";
import { Pagination } from "@/components/common/Pagination";
import type {
  InnovationRoundResponse,
  InnovationRoundStatus,
} from "@/services/innovationRound.types";
import { toast } from "sonner";

const STATUS_CONFIG: Record<
  InnovationRoundStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  DRAFT: {
    label: "Bản nháp",
    className: "bg-gray-100 text-gray-700 border-gray-300",
    icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
  },
  OPEN: {
    label: "Đang mở",
    className: "bg-blue-50 text-blue-700 border-blue-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-blue-600" />,
  },
  INACTIVE: {
    label: "Không hoạt động",
    className: "bg-amber-50 text-amber-700 border-amber-200",
    icon: <Clock className="h-3.5 w-3.5 text-amber-600" />,
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />,
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-red-50 text-red-600 border-red-200",
    icon: <XCircle className="h-3.5 w-3.5 text-red-600" />,
  },
};

interface RoundListTabProps {
  onViewDetail: (roundId: string) => void;
  onEditRound?: (round: InnovationRoundResponse) => void;
  onConfigureTemplates: (roundId: string) => void;
  onCreateNew: () => void;
}

export function RoundListTab({
  onViewDetail,
  onEditRound,
  onConfigureTemplates,
  onCreateNew,
}: RoundListTabProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [debouncedKeyword, setDebouncedKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Deletion modal state
  const [roundToDelete, setRoundToDelete] = useState<InnovationRoundResponse | null>(null);

  // 350ms debounce for search input to prevent query hammering
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedKeyword(searchKeyword.trim());
      setPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const {
    rounds,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useInnovationRounds({
    keyword: debouncedKeyword || undefined,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page,
    size: pageSize,
  });

  const { mutate: deleteRound, isPending: isDeleting } = useDeleteInnovationRound();

  const handleConfirmDelete = () => {
    if (!roundToDelete) return;
    deleteRound(roundToDelete.id, {
      onSuccess: () => {
        toast.success(`Đã xóa đợt sáng kiến "${roundToDelete.name}" thành công`);
        setRoundToDelete(null);
      },
      onError: (err: any) => {
        toast.error(
          err.response?.data?.message || "Không thể xóa đợt sáng kiến này."
        );
      },
    });
  };

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* ── Filter & Search Toolbar (Sticky Top) ── */}
      <div className="shrink-0 mb-2.5 flex flex-col gap-2.5 rounded-xl border border-gray-200 bg-white p-2.5 shadow-2xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          {/* Search Box */}
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-gray-400" />
            <Input
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              placeholder="Tìm kiếm theo tên đợt, năm học, mô tả..."
              className="h-8 pl-8.5 bg-gray-50/70 border-gray-200 text-xs"
            />
          </div>

          {/* Status Filter */}
          <div className="w-full sm:w-44">
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="h-8 bg-gray-50/70 border-gray-200 text-xs">
                <Filter className="mr-1.5 h-3 w-3 text-gray-400" />
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả trạng thái</SelectItem>
                <SelectItem value="OPEN">Đang mở</SelectItem>
                <SelectItem value="DRAFT">Bản nháp</SelectItem>
                <SelectItem value="ACTIVE">Đang hoạt động</SelectItem>
                <SelectItem value="COMPLETED">Hoàn thành</SelectItem>
                <SelectItem value="INACTIVE">Không hoạt động</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 px-2.5 text-xs text-gray-600 hover:text-gray-900 border border-gray-200"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
            <span className="hidden sm:inline-block ml-1">Làm mới</span>
          </Button>

          <Button
            size="sm"
            onClick={onCreateNew}
            className="h-8 px-3 text-xs bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-2xs font-medium gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            Tạo đợt mới
          </Button>
        </div>
      </div>

      {/* ── Table Card (Scroll Table Viewport with Sticky Header & Pinned Pagination) ── */}
      <div className="flex-1 min-h-0 flex flex-col rounded-xl border border-gray-200 bg-white shadow-xs overflow-hidden">
        <div className="flex-1 min-h-0 overflow-y-auto overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="sticky top-0 z-10 border-b border-gray-200 bg-gray-50/95 backdrop-blur-xs text-xs font-semibold uppercase tracking-wider text-gray-500 shadow-2xs">
              <tr>
                <th scope="col" className="px-4 py-3">Đợt sáng kiến</th>
                <th scope="col" className="px-3 py-3">Năm học</th>
                <th scope="col" className="px-3 py-3">Thời gian</th>
                <th scope="col" className="px-3 py-3">Giai đoạn</th>
                <th scope="col" className="px-3 py-3">Tiêu chí</th>
                <th scope="col" className="px-3 py-3">Trạng thái</th>
                <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td colSpan={7} className="px-5 py-6">
                      <div className="h-4 w-full rounded bg-gray-100" />
                    </td>
                  </tr>
                ))
              ) : rounds.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <CalendarRange className="h-10 w-10 text-gray-300" />
                      <p className="text-sm font-medium text-gray-500">
                        Không tìm thấy đợt sáng kiến nào
                      </p>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={onCreateNew}
                        className="mt-2 text-xs text-[#21409A]"
                      >
                        <Plus className="mr-1.5 h-3.5 w-3.5" />
                        Tạo đợt sáng kiến đầu tiên
                      </Button>
                    </div>
                  </td>
                </tr>
              ) : (
                rounds.map((round) => {
                  const cfg =
                    STATUS_CONFIG[round.innovationRoundStatus] ?? STATUS_CONFIG.INACTIVE;

                  return (
                    <tr
                      key={round.id}
                      className="hover:bg-blue-50/30 transition-colors group"
                    >
                      {/* Đợt sáng kiến */}
                      <td className="px-5 py-4">
                        <div className="flex flex-col">
                          <span
                            onClick={() => onViewDetail(round.id)}
                            className="font-semibold text-gray-900 group-hover:text-[#21409A] transition-colors cursor-pointer"
                          >
                            {round.name}
                          </span>
                          {round.description && (
                            <span className="line-clamp-1 text-xs text-gray-400 mt-0.5">
                              {round.description}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Năm học */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        {round.acedamicYear || round.academicYear ? (
                          <Badge variant="outline" className="font-medium bg-gray-50">
                            {round.acedamicYear || round.academicYear}
                          </Badge>
                        ) : (
                          <span className="text-gray-400 text-xs">—</span>
                        )}
                      </td>

                      {/* Thời gian */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <div className="flex items-center gap-1.5 text-xs text-gray-700">
                          <CalendarRange className="h-3.5 w-3.5 text-gray-400" />
                          <span>
                            {round.startDate
                              ? format(new Date(round.startDate), "dd/MM/yyyy", { locale: vi })
                              : "?"}
                            {" — "}
                            {round.endDate
                              ? format(new Date(round.endDate), "dd/MM/yyyy", { locale: vi })
                              : "?"}
                          </span>
                        </div>
                      </td>

                      {/* Giai đoạn */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                          <span className="font-semibold text-[#21409A]">
                            {round.phaseCount ?? 4}
                          </span>{" "}
                          giai đoạn
                        </span>
                      </td>

                      {/* Tiêu chí */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-gray-700">
                          <span className="font-semibold text-purple-700">
                            {round.criteriaCount ?? 3}
                          </span>{" "}
                          tiêu chí (100đ)
                        </span>
                      </td>

                      {/* Trạng thái */}
                      <td className="px-4 py-4 whitespace-nowrap">
                        <Badge
                          variant="outline"
                          className={`inline-flex items-center gap-1 border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
                        >
                          {cfg.icon}
                          {cfg.label}
                        </Badge>
                      </td>

                      {/* Thao tác */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* Xem chi tiết */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onViewDetail(round.id)}
                            className="h-8 gap-1 text-xs text-[#21409A] hover:bg-[#21409A]/10 font-medium whitespace-nowrap shrink-0"
                            title="Xem tổng quan đợt"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Xem
                          </Button>

                          {/* Cấu hình biểu mẫu */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => onConfigureTemplates(round.id)}
                            className="h-8 gap-1 text-xs text-indigo-700 hover:bg-indigo-50 font-medium whitespace-nowrap shrink-0"
                            title="Cấu hình biểu mẫu cho đợt này"
                          >
                            <FileSpreadsheet className="h-3.5 w-3.5" />
                            Biểu mẫu
                          </Button>

                          {/* Chỉnh sửa - Chỉ cho phép khi trạng thái là DRAFT */}
                          {onEditRound && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={round.innovationRoundStatus !== "DRAFT"}
                              onClick={() => {
                                if (round.innovationRoundStatus === "DRAFT") {
                                  onEditRound(round);
                                } else {
                                  toast.error("Đợt sáng kiến đã kích hoạt/mở, không thể chỉnh sửa!");
                                }
                              }}
                              className={`h-8 w-8 p-0 ${
                                round.innovationRoundStatus === "DRAFT"
                                  ? "text-gray-600 hover:text-gray-900"
                                  : "text-gray-300 cursor-not-allowed hover:bg-transparent"
                              }`}
                              title={
                                round.innovationRoundStatus === "DRAFT"
                                  ? "Chỉnh sửa thông tin đợt (Bản nháp)"
                                  : "Chỉ đợt sáng kiến ở trạng thái Bản nháp mới được phép chỉnh sửa"
                              }
                            >
                              <Edit className="h-3.5 w-3.5" />
                            </Button>
                          )}

                          {/* Xóa đợt sáng kiến */}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setRoundToDelete(round)}
                            className="h-8 w-8 p-0 text-red-600 hover:bg-red-50 hover:text-red-700 transition-colors"
                            title="Xóa đợt sáng kiến"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ── Pagination Footer (Pinned at bottom of table card) ── */}
        <div className="shrink-0 border-t border-gray-100 bg-white px-4 py-2.5">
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
        </div>
      </div>

      {/* ── Deletion Confirmation Modal ── */}
      <Dialog
        open={!!roundToDelete}
        onOpenChange={(open) => !open && setRoundToDelete(null)}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Xác nhận xóa đợt sáng kiến
            </DialogTitle>
            <DialogDescription className="text-sm text-gray-600 pt-2">
              Bạn có chắc chắn muốn xóa đợt sáng kiến{" "}
              <strong className="text-gray-900">
                "{roundToDelete?.name}"
              </strong>
              ? Toàn bộ cấu hình quyết định, tiêu chí, giai đoạn và biểu mẫu kèm theo sẽ bị xóa vĩnh viễn khỏi hệ thống.
            </DialogDescription>
          </DialogHeader>

          <DialogFooter className="mt-4 gap-2 sm:gap-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setRoundToDelete(null)}
              disabled={isDeleting}
            >
              Hủy bỏ
            </Button>
            <Button
              type="button"
              onClick={handleConfirmDelete}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white font-medium gap-1.5"
            >
              {isDeleting && <Loader2 className="h-4 w-4 animate-spin" />}
              Xác nhận xóa
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
