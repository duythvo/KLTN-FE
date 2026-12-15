import { RefreshButton } from "@/components/common/RefreshButton";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";
import type { InnovationStatus } from "@/services/innovation.types";
import { StatusFilterSelect } from "./StatusFilterSelect";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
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
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import type { InnovationResponse } from "@/services/innovation.types";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
Plus,
} from "lucide-react";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "@/features/innovations/api";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { COMMON_UI_MESSAGES } from "@/constants/messages-common-ui";
import { getErrorMessage } from "@/lib/utils";
import { useDeleteInnovation,useSubmitInnovation } from "../hooks/useInnovationMutations";
import { useMyInnovations } from "../hooks/useMyInnovations";
import { InnovationStatusBadge } from "./InnovationStatusBadge";

const ALL_STATUSES = Object.keys(INNOVATION_STATUS_CONFIG) as InnovationStatus[];

const SCORE_TYPE_OPTIONS = [
  { value: "ALL", label: "Tất cả loại" },
  { value: "SCORE", label: "Có chấm điểm" },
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
  const { roundId: roundFilter, setRoundId: setRoundFilter, reset: resetRound, isDefault: isDefaultRound, rounds } = useRoundFilter();
  const [scoreTypeFilter, setScoreTypeFilter] = useState("ALL");
  // bài đã nộp chỉ hiện nút Sửa khi còn hạn nộp và chưa vào hội đồng (quá hạn thì khoá)
  const editableSubmitted = useQuery({
    queryKey: ["innovations", "editable-submitted"],
    // cùng khoá và dạng dữ liệu (mảng id) với CurrentRoundBanner — không đổi sang Set
    queryFn: async () => (await innovationApi.editableSubmitted()).data.result ?? [],
  }).data;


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
    roundId: roundFilter === "ALL" ? undefined : roundFilter,
    scoreType: scoreTypeFilter === "ALL" ? undefined : scoreTypeFilter,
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
    resetRound();
    setScoreTypeFilter("ALL");
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    keyword || status !== "ALL" || !isDefaultRound || scoreTypeFilter !== "ALL"
  );

  // đợt / loại lọc ở server: số đếm, phân trang và dữ liệu luôn khớp nhau
  const innovations = rawInnovations;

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
            <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} lateSubmitted={item.lateSubmitted} />
          </div>
        ),
      },
      {
        header: "Đợt",
        hidden: roundFilter !== "ALL",
        className: "text-xs text-slate-600",
        cell: (item) => (
          <span className="line-clamp-1">
            {item.innovationRoundResponse?.name || "—"}
          </span>
        ),
      },
      {
        header: "Ngày tạo",
        className: "text-xs text-slate-500 whitespace-nowrap",
        cell: (item) => (
          <span>
            {item.createdAt
              ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi })
              : "—"}
          </span>
        ),
      },
      {
        header: "Trạng thái",
        hidden: status !== "ALL",
        cell: (item) => (
          <div className="flex flex-wrap items-center gap-1">
            <InnovationStatusBadge status={item.status} />
          </div>
        ),
      },
      {
        header: "Thao tác",
        align: "right",
        headerClassName: "pr-4",
        className: "text-right pr-4 min-w-[140px]",
        cell: (item) => (
          <TableActions>
            <TableViewButton
              title="Xem chi tiết sáng kiến"
              onClick={() => navigate(`/innovations/${item.id}`)}
            />
            {(item.status === "DRAFT" || (item.status === "SUBMITTED" && editableSubmitted?.includes(item.id))) && (
              <TableEditButton
                title={item.status === "DRAFT" ? "Chỉnh sửa nội dung sáng kiến" : "Sửa hồ sơ đã nộp (còn trong hạn nộp)"}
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
      headerActions={
        <div className="flex items-center gap-2">
          <RefreshButton onClick={() => refetch()} refreshing={isFetching} />
          {onCreateClick && (
            <Button
              id="btn-create-innovation"
              onClick={onCreateClick}
              className="bg-[#21409A] hover:bg-[#1b347d] text-white"
              size="sm"
            >
              <Plus className="mr-1.5 h-4 w-4" />
              Tạo sáng kiến
            </Button>
          )}
        </div>
      }
    >
      <DataTableToolbar
        searchPlaceholder="Tìm theo tên sáng kiến..."
        searchValue={keyword}
        onSearch={handleSearch}
        onReset={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        filters={
          <>
            <StatusFilterSelect statuses={ALL_STATUSES} value={status} onChange={(v) => { setStatus(v); setPage(0); }} />

            <RoundFilterSelect value={roundFilter} rounds={rounds} onChange={(v) => { setRoundFilter(v); setPage(0); }} />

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
