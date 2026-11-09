import { useState, useEffect } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  CalendarRange,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  Loader2,
  Eye,
  Edit,
  Trash2,
  FileSpreadsheet,
  Plus,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
import {
  DataTable,
  DataTableToolbar,
  type DataTableColumn,
} from "@/components/common/DataTable";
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

  const columns: DataTableColumn<InnovationRoundResponse>[] = [
    {
      id: "name",
      header: "Đợt sáng kiến",
      cell: (round) => (
        <div className="flex flex-col">
          <span
            onClick={() => onViewDetail(round.id)}
            className="font-semibold text-slate-900 hover:text-[#21409A] transition-colors cursor-pointer text-xs"
          >
            {round.name}
          </span>
          {round.description && (
            <span className="line-clamp-1 text-xs text-slate-400 mt-0.5">
              {round.description}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "academicYear",
      header: "Năm học",
      width: "120px",
      cell: (round) =>
        round.acedamicYear || round.academicYear ? (
          <Badge variant="outline" className="font-medium bg-slate-50 text-xs">
            {round.acedamicYear || round.academicYear}
          </Badge>
        ) : (
          <span className="text-slate-400 text-xs">—</span>
        ),
    },
    {
      id: "timeRange",
      header: "Thời gian",
      width: "210px",
      cell: (round) => (
        <div className="flex items-center gap-1.5 text-xs text-slate-700 whitespace-nowrap">
          <CalendarRange className="h-3.5 w-3.5 text-slate-400 shrink-0" />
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
      ),
    },
    {
      id: "phases",
      header: "Giai đoạn",
      width: "110px",
      cell: (round) => (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 whitespace-nowrap">
          <span className="font-semibold text-[#21409A]">
            {round.phaseCount ?? 4}
          </span>{" "}
          giai đoạn
        </span>
      ),
    },
    {
      id: "criteria",
      header: "Tiêu chí",
      width: "120px",
      cell: (round) => (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 whitespace-nowrap">
          <span className="font-semibold text-purple-700">
            {round.criteriaCount ?? 3}
          </span>{" "}
          tiêu chí (100đ)
        </span>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      align: "center",
      width: "150px",
      cell: (round) => {
        const cfg =
          STATUS_CONFIG[round.innovationRoundStatus] ?? STATUS_CONFIG.INACTIVE;
        return (
          <Badge
            variant="outline"
            className={`inline-flex items-center gap-1 border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
          >
            {cfg.icon}
            {cfg.label}
          </Badge>
        );
      },
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      width: "200px",
      cell: (round) => (
        <div className="flex items-center justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onViewDetail(round.id)}
            className="h-8 gap-1 text-xs text-[#21409A] hover:bg-blue-50 font-medium whitespace-nowrap"
            title="Xem tổng quan đợt"
          >
            <Eye className="h-3.5 w-3.5" />
            Xem
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => onConfigureTemplates(round.id)}
            className="h-8 gap-1 text-xs text-indigo-700 hover:bg-indigo-50 font-medium whitespace-nowrap"
            title="Cấu hình biểu mẫu cho đợt này"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Biểu mẫu
          </Button>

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
                  ? "text-slate-600 hover:text-slate-900"
                  : "text-slate-300 cursor-not-allowed hover:bg-transparent"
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
      ),
    },
  ];

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      <DataTable
        columns={columns}
        data={rounds}
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        loadingText="Đang tải danh sách đợt sáng kiến..."
        emptyIcon={CalendarRange}
        emptyTitle="Không tìm thấy đợt sáng kiến nào"
        emptyDescription="Thử tìm kiếm với từ khóa khác hoặc bấm 'Tạo đợt mới'."
        emptyAction={
          <Button
            variant="outline"
            size="sm"
            onClick={onCreateNew}
            className="text-xs text-[#21409A]"
          >
            <Plus className="mr-1.5 h-3.5 w-3.5" />
            Tạo đợt sáng kiến đầu tiên
          </Button>
        }
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm kiếm theo tên đợt, năm học, mô tả..."
            searchValue={searchKeyword}
            onSearchChange={setSearchKeyword}
            filters={
              <Select
                value={statusFilter}
                onValueChange={(val) => {
                  setStatusFilter(val);
                  setPage(0);
                }}
              >
                <SelectTrigger className="h-9 w-44 bg-slate-50/50 text-xs">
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
            }
            isFiltered={Boolean(searchKeyword.trim()) || statusFilter !== "ALL"}
            onResetFilters={() => {
              setSearchKeyword("");
              setStatusFilter("ALL");
              setPage(0);
            }}
            onRefresh={() => refetch()}
            isRefreshing={isFetching}
            actions={
              <Button
                size="sm"
                onClick={onCreateNew}
                className="h-9 px-3 text-xs bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-2xs font-medium gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                Tạo đợt mới
              </Button>
            }
          />
        }
        pagination={{
          page,
          pageSize,
          totalElements,
          totalPages,
          onPageChange: setPage,
          onPageSizeChange: setPageSize,
          pageSizeOptions: [5, 10, 20, 50],
          disabled: isLoading,
        }}
      />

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
