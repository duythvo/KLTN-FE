import {
DataTable,
DataTableCard,
DataTableToolbar,
TableActions,
TableDeleteButton,
TableEditButton,
TableTemplateButton,
TableViewButton,
type ColumnDef,
} from "@/components/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
Dialog,
DialogContent,
DialogDescription,
DialogFooter,
DialogHeader,
DialogTitle,
} from "@/components/ui/dialog";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import { useOptionalAuth } from "@/context/AuthContext";
import { canManageRounds } from "@/lib/roleUtils";
import { getErrorMessage } from "@/lib/utils";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { ExtendRoundDialog } from "./ExtendRoundDialog";
import type {
InnovationRoundResponse,
InnovationRoundStatus,
} from "@/services/innovationRound.types";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
AlertCircle,
CalendarRange,
CheckCircle2,
Loader2,
Plus,
RefreshCw,
Trash2,
XCircle,
} from "lucide-react";
import { useMemo,useState } from "react";
import { toast } from "sonner";
import {
useActivateInnovationRound,
useDeleteInnovationRound,
useInnovationRounds,
} from "../hooks/useInnovationRounds";

const STATUS_CONFIG: Record<
  InnovationRoundStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  DRAFT: {
    label: "Nháp",
    className: "bg-slate-100 text-slate-700 border-slate-300",
    icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />,
  },
  COMPLETE: {
    label: "Hoàn thành",
    className: "bg-indigo-50 text-indigo-700 border-indigo-200",
    icon: <CheckCircle2 className="h-3.5 w-3.5 text-indigo-600" />,
  },
  DISABLED: {
    label: "Đã huỷ",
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
  const canManage = canManageRounds(useOptionalAuth()?.user);
  const { mutate: activateRound, isPending: isActivating } = useActivateInnovationRound();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [searchKeyword, setSearchKeyword] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  // Deletion modal state
  const [roundToDelete, setRoundToDelete] = useState<InnovationRoundResponse | null>(null);
  const [roundToExtend, setRoundToExtend] = useState<string>();

  const {
    rounds,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useInnovationRounds({
    keyword: searchKeyword.trim() || undefined,
    status: statusFilter === "ALL" ? undefined : statusFilter,
    page,
    size: pageSize,
  });

  const { mutate: deleteRound, isPending: isDeleting } = useDeleteInnovationRound();

  const handleConfirmDelete = () => {
    if (!roundToDelete) return;
    deleteRound(roundToDelete.id, {
      onSuccess: () => {
        toast.success(COMMON_UI_MESSAGES.roundDeleted);
        setRoundToDelete(null);
      },
      onError: (err: unknown) => {
        toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.roundDeleteFailed));
      },
    });
  };

  const handleSearch = (term: string) => {
    setSearchKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setSearchKeyword("");
    setStatusFilter("ALL");
    setPage(0);
  };

  const hasActiveFilters = Boolean(searchKeyword || statusFilter !== "ALL");

  const columns: ColumnDef<InnovationRoundResponse>[] = useMemo(
    () => [
      {
        header: "Đợt sáng kiến",
        className: "min-w-[220px]",
        cell: (round) => (
          <div className="flex flex-col">
            <span
              onClick={() => onViewDetail(round.id)}
              className="font-semibold text-slate-900 hover:text-[#21409A] transition-colors cursor-pointer"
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
        header: "Năm học",
        className: "w-32 whitespace-nowrap",
        cell: (round) =>
          round.acedamicYear || round.academicYear ? (
            <Badge variant="outline" className="font-medium bg-slate-50 text-slate-700">
              {round.acedamicYear || round.academicYear}
            </Badge>
          ) : (
            <span className="text-slate-400 text-xs">—</span>
          ),
      },
      {
        header: "Thời gian",
        className: "w-52 whitespace-nowrap",
        cell: (round) => (
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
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
        header: "Giai đoạn",
        className: "w-32 whitespace-nowrap",
        cell: (round) => (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
            <span className="font-semibold text-[#21409A]">
              {round.phaseCount ?? 4}
            </span>{" "}
            giai đoạn
          </span>
        ),
      },
      {
        header: "Tiêu chí",
        className: "w-36 whitespace-nowrap",
        cell: (round) => (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-700">
            <span className="font-semibold text-purple-700">
              {round.criteriaCount ?? 3}
            </span>{" "}
            tiêu chí (100đ)
          </span>
        ),
      },
      {
        header: "Trạng thái",
        className: "w-36 whitespace-nowrap text-left",
        cell: (round) => {
          const cfg =
            STATUS_CONFIG[round.innovationRoundStatus] ?? { label: "Không xác định", className: "bg-slate-100 text-slate-700 border-slate-300", icon: <AlertCircle className="size-3.5" /> };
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
        header: "Thao tác",
        className: "w-36 text-right pr-4 whitespace-nowrap",
        cell: (round) => (
          <TableActions>
            <TableViewButton
              title="Xem tổng quan đợt sáng kiến"
              onClick={() => onViewDetail(round.id)}
            />
            {canManage && <TableTemplateButton
              title="Cấu hình biểu mẫu cho đợt này"
              onClick={() => onConfigureTemplates(round.id)}
            />}
            {canManage && round.innovationRoundStatus === "DRAFT" && (
              <Button size="sm" variant="outline" disabled={isActivating || isDeleting}
                aria-label={`Kích hoạt đợt ${round.name}`} className="text-emerald-800 hover:bg-emerald-50"
                onClick={() => activateRound(round.id, {
                  onSuccess: () => toast.success(COMMON_UI_MESSAGES.roundActivated),
                  onError: (err: unknown) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.roundActivateFailed)),
                })}>
                {isActivating ? <Loader2 className="size-4 animate-spin" /> : <CheckCircle2 className="size-4" />}Kích hoạt
              </Button>
            )}
            {canManage && onEditRound && (
              <TableEditButton
                title={
                  round.innovationRoundStatus === "DRAFT"
                    ? "Chỉnh sửa thông tin đợt (Bản nháp)"
                    : round.innovationRoundStatus === "ACTIVE"
                      ? "Gia hạn đợt sáng kiến"
                      : "Đợt đã kết thúc, không thể chỉnh sửa"
                }
                disabled={round.innovationRoundStatus !== "DRAFT" && round.innovationRoundStatus !== "ACTIVE"}
                onClick={() => {
                  if (round.innovationRoundStatus === "DRAFT") onEditRound(round);
                  else if (round.innovationRoundStatus === "ACTIVE") setRoundToExtend(round.id);
                  else toast.error(COMMON_UI_MESSAGES.roundEditLocked);
                }}
              />
            )}
            {canManage && <TableDeleteButton
              title="Xóa đợt sáng kiến"
              onClick={() => setRoundToDelete(round)}
            />}
          </TableActions>
        ),
      },
    ],
    [onViewDetail, onConfigureTemplates, onEditRound, canManage, activateRound, isActivating, isDeleting]
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col space-y-4">
      {/* ── Standard DataTableCard ── */}
      <DataTableCard
        title="Danh sách đợt sáng kiến"
        icon={CalendarRange}
        totalCount={totalElements}
        headerActions={
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => refetch()}
              disabled={isFetching}
              className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
              title="Làm mới dữ liệu"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isFetching ? "animate-spin text-[#21409A]" : ""
                }`}
              />
              <span className="hidden sm:inline-block">Làm mới</span>
            </Button>

            {canManage && <Button
              size="sm"
              onClick={onCreateNew}
              className="h-8 px-3 text-xs bg-[#21409A] hover:bg-[#1b347d] text-white shadow-2xs font-medium gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              Tạo đợt mới
            </Button>}
          </div>
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm kiếm theo tên đợt, năm học, mô tả..."
          searchValue={searchKeyword}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          filters={
            <Select
              value={statusFilter}
              onValueChange={(val) => {
                setStatusFilter(val);
                setPage(0);
              }}
            >
              <SelectTrigger className="w-44 h-9 bg-white text-xs">
                <SelectValue placeholder="Trạng thái" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">
                  Tất cả trạng thái
                </SelectItem>
                <SelectItem value="DRAFT" className="text-xs">
                  Nháp
                </SelectItem>
                <SelectItem value="ACTIVE" className="text-xs">
                  Đang hoạt động
                </SelectItem>
                <SelectItem value="COMPLETE" className="text-xs">
                  Hoàn thành
                </SelectItem>
                <SelectItem value="DISABLED" className="text-xs">
                  Đã huỷ
                </SelectItem>
              </SelectContent>
            </Select>
          }
        />

        <DataTable
          columns={columns}
          data={rounds}
          keyExtractor={(round) => round.id}
          isLoading={isLoading}
          emptyMessage="Không tìm thấy đợt sáng kiến nào"
          pagination={{
            page,
            totalPages,
            totalElements,
            pageSize,
            onPageChange: setPage,
            onPageSizeChange: setPageSize,
            pageSizeOptions: [5, 10, 20, 50],
          }}
        />
      </DataTableCard>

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
            <DialogDescription className="text-sm text-slate-600 pt-2">
              Bạn có chắc chắn muốn xóa đợt sáng kiến{" "}
              <strong className="text-slate-900">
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
      <ExtendRoundDialog roundId={roundToExtend} open={!!roundToExtend} onOpenChange={open => { if (!open) setRoundToExtend(undefined); }} />
    </div>
  );
}
