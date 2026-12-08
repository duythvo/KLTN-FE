import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { INNOVATION_STATUS_OPTIONS } from "@/features/innovations/status";
import {
DataTable,
DataTableCard,
DataTableToolbar,
TableActions,
TableDeleteButton,
TableEditButton,
TableSendButton,
TableViewButton,
type ColumnDef,
} from "@/components/common";
import { Button } from "@/components/ui/button";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import { innovationRoundApi } from "@/features/innovationRounds/api";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { InnovationResponse } from "@/services/innovation.types";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
FileText,
Plus,
RefreshCw,
} from "lucide-react";
import { useMemo,useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";
import { useDeleteInnovation,useSubmitInnovation } from "../hooks/useInnovationMutations";
import { useMyInnovations } from "../hooks/useMyInnovations";
import { InnovationStatusBadge } from "./InnovationStatusBadge";
import { DuplicateBadge } from "@/features/duplicateCheck/DuplicateBadge";
import { useDuplicateLevels } from "@/features/duplicateCheck/useDuplicateLevels";

const STATUS_OPTIONS = INNOVATION_STATUS_OPTIONS;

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
  const [confirmAction, confirmDialog] = useConfirmDialog();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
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

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setStatus("ALL");
    setRoundFilter("ALL");
    setScoreTypeFilter("ALL");
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    keyword || status !== "ALL" || roundFilter !== "ALL" || scoreTypeFilter !== "ALL"
  );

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
  const duplicateLevels = useDuplicateLevels(innovations.map((i) => i.id));

  const handleSubmit = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const item = innovations.find((innovation) => innovation.id === id);
      const roundId = item?.innovationRoundResponse?.id;
      if (!roundId) {
        toast.error("Hãy mở hồ sơ và chọn đợt sáng kiến trước khi nộp.");
        return;
      }
      const windowRes = (await innovationRoundApi.getOperationWindow(roundId)).data.result;
      if (!windowRes.submissionAllowed) {
        toast.error("Hiện không trong giai đoạn tiếp nhận sáng kiến của đợt này.");
        return;
      }
    } catch {
      toast.error(COMMON_UI_MESSAGES.innovationWindowCheckFailed);
      return;
    }
    submit(id, {
      onSuccess: () => toast.success(COMMON_UI_MESSAGES.innovationSubmitted),
      onError: (err: unknown) => toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.innovationSubmitFailed)),
    });
  };

  const handleDelete = async (id: string, name: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (
      await confirmAction({
        title: COMMON_UI_MESSAGES.innovationDeleteConfirmTitle,
        description: `Bản nháp "${name}" sẽ bị xóa vĩnh viễn và không thể hoàn tác.`,
      })
    ) {
      deleteInnovation(id, {
        onSuccess: () => toast.success(COMMON_UI_MESSAGES.innovationDeleted),
        onError: (err: unknown) =>
          toast.error(getErrorMessage(err, COMMON_UI_MESSAGES.innovationDeleteFailed)),
      });
    }
  };

  const columns: ColumnDef<InnovationResponse>[] = [
      {
        header: "STT",
        className: "w-12 text-center",
        cell: (_item, idx) => (
          <span className="text-center text-xs font-medium text-slate-500">
            {page * pageSize + idx + 1}
          </span>
        ),
      },
      {
        header: "Tên sáng kiến",
        className: "min-w-[220px]",
        cell: (item) => (
          <div className="flex flex-col gap-1 max-w-sm">
            <span className="line-clamp-2 text-sm leading-snug font-medium text-slate-900">
              {item.innovationName}
            </span>
            <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} />
          </div>
        ),
      },
      {
        header: "Đợt sáng kiến",
        className: "text-xs text-slate-600",
        cell: (item) => (
          <span className="line-clamp-1">
            {item.innovationRoundResponse?.name || "—"}
          </span>
        ),
      },
      {
        header: "Năm học",
        className: "text-xs text-slate-500 whitespace-nowrap",
        cell: (item) => (
          <span>
            {item.innovationRoundResponse?.academicYear || "—"}
          </span>
        ),
      },
      {
        header: "Thời gian nộp",
        className: "text-xs text-slate-500 whitespace-nowrap",
        cell: (item) => (
          <span>
            {item.createdAt
              ? format(new Date(item.createdAt), "dd/MM/yyyy HH:mm", { locale: vi })
              : "—"}
          </span>
        ),
      },
      {
        header: "Trạng thái",
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1">
            <InnovationStatusBadge status={item.status} />
            <DuplicateBadge level={duplicateLevels[item.id]} hideLow />
          </div>
        ),
      },
      {
        header: "Thao tác",
        className: "text-right pr-4 min-w-[140px]",
        cell: (item) => (
          <TableActions>
            <TableViewButton
              title="Xem chi tiết sáng kiến"
              onClick={() => navigate(`/innovations/${item.id}`)}
            />
            {item.status === "DRAFT" && (
              <TableEditButton
                title="Chỉnh sửa nội dung sáng kiến"
                onClick={() => navigate(`/innovations/create?edit=${item.id}`)}
              />
            )}
            {item.status === "DRAFT" && (
              <TableSendButton
                title="Nộp sáng kiến lên cấp Khoa"
                onClick={(e) => handleSubmit(item.id, e)}
                disabled={isSubmitting || isDeleting}
              />
            )}
            {item.status === "DRAFT" && (
              <TableDeleteButton
                title="Xóa bản nháp sáng kiến"
                onClick={(e) => handleDelete(item.id, item.innovationName, e)}
                disabled={isSubmitting || isDeleting}
              />
            )}
          </TableActions>
        ),
      },
    ];

  return (
    <DataTableCard
      title="Danh sách Sáng kiến của tôi"
      icon={FileText}
      totalCount={totalElements}
      headerActions={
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
              className="bg-[#21409A] hover:bg-[#1b347d] text-white"
              size="sm"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo sáng kiến mới
            </Button>
          )}
        </div>
      }
    >
      <DataTableToolbar
        searchPlaceholder="Tìm theo tên sáng kiến hoặc tác giả..."
        searchValue={keyword}
        onSearch={handleSearch}
        onReset={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        filters={
          <>
            {/* Status Filter */}
            <Select
              value={status}
              onValueChange={(v) => {
                setStatus(v);
                setPage(0);
              }}
            >
              <SelectTrigger id="innovation-status-filter" className="w-full sm:w-44 text-xs bg-white">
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
            <Select
              value={roundFilter}
              onValueChange={(v) => {
                setRoundFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger id="innovation-round-filter" className="w-full sm:w-48 text-xs bg-white">
                <SelectValue placeholder="Đợt sáng kiến" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL" className="text-xs">
                  Tất cả đợt sáng kiến
                </SelectItem>
                {rounds.map((r) => (
                  <SelectItem key={r.id} value={r.id} className="text-xs">
                    {r.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Score Type Filter */}
            <Select
              value={scoreTypeFilter}
              onValueChange={(v) => {
                setScoreTypeFilter(v);
                setPage(0);
              }}
            >
              <SelectTrigger id="innovation-score-filter" className="w-full sm:w-44 text-xs bg-white">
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
          </>
        }
      />

      <DataTable mobileCards
        columns={columns}
        data={innovations}
        isLoading={isLoading}
        isError={isError}
        errorMessage={getErrorMessage(error, COMMON_UI_MESSAGES.innovationListLoadFailed)}
        emptyMessage="Chưa có sáng kiến nào phù hợp"
        onRowClick={(item) =>
          onRowClick ? onRowClick(item.id) : navigate(`/innovations/${item.id}`)
        }
        className={isPlaceholderData ? "opacity-60" : ""}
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
      {confirmDialog}
    </DataTableCard>
  );
}
