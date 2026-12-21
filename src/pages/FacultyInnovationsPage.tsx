import { RefreshButton } from "@/components/common/RefreshButton";
import { pageHeading, pageTitle } from "@/constants/navigation";
import { InnovationSelectionBar } from "@/features/unitMinutes/InnovationSelection";
import { useInnovationSelection } from "@/features/unitMinutes/useInnovationSelection";
import { innovationApi } from "@/features/innovations/api";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useConfirmDialog } from "@/components/common/ConfirmDialog";
import { facultyDecisionApi } from "@/features/facultyDecision/api";
import { getErrorMessage } from "@/lib/utils";
import { apiClient } from "@/lib/axios";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStageSelect } from "@/features/innovations/components/InnovationStageTabs";
import { useStageCounts } from "@/features/innovations/hooks/useStageCounts";
import { ALL_STAGE, initialStage, stageOf, stageParam } from "@/features/innovations/listStages";
import { DataTable, DataTableCard, DataTableToolbar, TableActions, TableViewButton } from "@/components/common";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { StatusFilterSelect } from "@/features/innovations/components/StatusFilterSelect";
import { RoundFilterSelect } from "@/features/innovationRounds/components/RoundFilterSelect";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useDepartmentInnovations } from "@/features/innovations/hooks/useDepartmentInnovations";
import type { InnovationResponse } from "@/services/innovation.types";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { Shield } from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

/** Trang sáng kiến của khoa (kèm duyệt thẳng bài không chấm điểm). */
export default function FacultyInnovationsPage() {
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [confirm, confirmDialog] = useConfirmDialog();
  // sáng kiến không chấm điểm: Khoa duyệt thẳng → ký Mẫu 2 → QLKH công bố
  const decide = useMutation({
    mutationFn: ({ id, approve }: { id: string; approve: boolean }) => facultyDecisionApi.decide([id], approve),
    onSuccess: (_, v) => {
      toast.success(v.approve ? "Đã duyệt sáng kiến" : "Đã ghi Khoa không duyệt");
      void cache.invalidateQueries({ queryKey: ["innovations"] });
      void cache.invalidateQueries({ queryKey: ["unit-signatures"] });
    },
    onError: (e) => toast.error(getErrorMessage(e, "Không ghi được kết luận")),
  });
  const askDecide = async (item: InnovationResponse, approve: boolean) => {
    if (
      await confirm({
        title: approve ? "Duyệt sáng kiến?" : "Không duyệt sáng kiến?",
        description: (
          <>
            Sáng kiến <b>{item.innovationName}</b>{" "}
            {approve ? "chuyển sang Khoa duyệt, chờ ký Mẫu 2 và công bố." : "chuyển sang Khoa không duyệt."}
          </>
        ),
        confirmText: approve ? "Duyệt" : "Không duyệt",
        destructive: !approve,
      })
    )
      decide.mutate({ id: item.id, approve });
  };
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [keyword, setKeyword] = useState("");
  const [inputKeyword, setInputKeyword] = useState("");
  const [initial] = useState(() => initialStage("FACULTY", searchParams));
  const [stage, setStage] = useState(initial.stage);
  const [status, setStatus] = useState(initial.status);
  const currentStage = stageOf("FACULTY", stage);
  const {
    roundId,
    setRoundId,
    reset: resetRound,
    isDefault: isDefaultRound,
    rounds,
  } = useRoundFilter(searchParams.get("roundId"));

  const queryStatus = status === "ALL" ? undefined : status;
  const queryRoundId = roundId === "ALL" ? undefined : roundId;

  const { innovations, totalElements, totalPages, isLoading, isFetching, refetch } = useDepartmentInnovations({
    page,
    size: pageSize,
    status: queryStatus,
    roundId: queryRoundId,
    keyword: keyword || undefined,
    stage: stageParam(stage),
  });
  const counts = useStageCounts("FACULTY", { roundId: queryRoundId });
  const selection = useInnovationSelection();
  /** toàn bộ sáng kiến khớp bộ lọc (mọi trang) — "Chọn tất cả", xuất Excel */
  const fetchAll = async () => {
    const size = Math.min(Math.max(totalElements, 1), 1000);
    const params = { page: 0, size, roundId: queryRoundId, keyword: keyword || undefined };
    const res = stageParam(stage)
      ? await innovationApi.getDepartmentInnovations({ ...params, status: queryStatus, stage: stageParam(stage) })
      : queryStatus?.startsWith("STAGE_")
        ? await innovationApi.getStatisticsRecords({ scope: "FACULTY", stage: queryStatus.slice(6), ...params })
        : await innovationApi.getDepartmentInnovations({ ...params, status: queryStatus });
    return res.data.result?.content ?? [];
  };

  const progress = useQuery({
    queryKey: ["innovation-review-progress", user?.id, innovations.map((i) => i.id)],
    enabled: innovations.length > 0,
    queryFn: async () =>
      (
        await apiClient.get<{
          result: {
            innovationId: string;
            submittedCount: number;
            eligibleCount: number;
            averageScore: number | null;
            provisional: boolean;
          }[];
        }>("/api/innovations/review-progress", { params: { ids: innovations.map((i) => i.id).join(",") } })
      ).data.result,
  });
  const handleResetFilters = () => {
    setInputKeyword("");
    setKeyword("");
    setStatus("ALL");
    resetRound();
    setStage(ALL_STAGE);
    setPage(0);
  };

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        {...pageHeading("facultyInnovations")}
        title={
          user?.departmentName
            ? `${pageTitle("facultyInnovations")} · ${user.departmentName}`
            : pageTitle("facultyInnovations")
        }
        actions={
          <Button
            onClick={() => navigate("/faculty/councils")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
          >
            <Shield className="h-4 w-4" />
            {pageTitle("facultyCouncils")}
          </Button>
        }
        className="mb-0"
      />

      <DataTableCard
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <InnovationSelectionBar
              selection={selection}
              total={totalElements}
              fetchAll={fetchAll}
              fileName={`Sang_kien_${user?.departmentName ?? "khoa"}`}
              departmentName={user?.departmentName}
            />
            <RefreshButton
              onClick={() => {
                refetch();
                counts.refetch();
              }}
              refreshing={isFetching}
            />
          </div>
        }
        toolbar={
          <DataTableToolbar
            searchValue={inputKeyword}
            onSearchChange={setInputKeyword}
            onSearch={() => {
              setKeyword(inputKeyword.trim());
              setPage(0);
            }}
            searchPlaceholder="Tìm theo tên sáng kiến, tác giả..."
            onReset={handleResetFilters}
            hasActiveFilters={Boolean(keyword || status !== "ALL" || !isDefaultRound || stage !== ALL_STAGE)}
            filters={
              <>
                <InnovationStageSelect
                  scope="FACULTY"
                  value={stage}
                  counts={counts.data}
                  onChange={(next) => {
                    setStage(next);
                    setStatus("ALL");
                    setPage(0);
                  }}
                />
                <StatusFilterSelect
                  statuses={currentStage.statuses}
                  value={status}
                  onChange={(v) => {
                    setStatus(v);
                    setPage(0);
                  }}
                />

                <RoundFilterSelect
                  value={roundId}
                  rounds={rounds}
                  onChange={(v) => {
                    setRoundId(v);
                    setPage(0);
                  }}
                />
              </>
            }
          />
        }
      >
        <DataTable
          mobileCards
          columns={selection.columns(innovations, [
            {
              header: "STT",
              align: "center",
              width: "w-14",
              cell: (_, idx) => <span className="font-medium text-slate-500">{page * pageSize + idx + 1}</span>,
            },
            {
              header: "Tên sáng kiến",
              className: "min-w-[280px] font-medium text-slate-900",
              cell: (item: InnovationResponse) => (
                <div className="flex flex-col gap-1 max-w-sm">
                  <span className="line-clamp-2 text-sm leading-snug">{item.innovationName}</span>
                  <InnovationIndicators
                    isScore={item.isScore}
                    coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0}
                    lateSubmitted={item.lateSubmitted}
                  />
                </div>
              ),
            },
            {
              header: "Tác giả",
              className: "min-w-[160px] whitespace-nowrap",
              cell: (item: InnovationResponse) => (
                <span className="font-medium text-slate-800 text-xs sm:text-sm">
                  {item.authorName || item.createdBy || "—"}
                </span>
              ),
            },
            {
              header: "Đợt",
              hidden: roundId !== "ALL",
              className: "w-44 text-xs text-slate-600",
              cell: (item: InnovationResponse) => (
                <span className="line-clamp-1">{item.innovationRoundResponse?.name || "Đợt chung"}</span>
              ),
            },
            {
              header: "Tiến độ chấm",
              help: "Số phiếu đã chấm / số thành viên được chấm · điểm trung bình. Điểm in nghiêng là tạm tính, chưa chốt.",
              className: "whitespace-nowrap text-xs text-slate-600",
              cell: (item: InnovationResponse) => {
                const row = progress.data?.find((r) => r.innovationId === item.id);
                return !item.isScore ? (
                  "Khoa duyệt trực tiếp"
                ) : progress.isError ? (
                  "—"
                ) : progress.isPending ? (
                  "…"
                ) : !row ? (
                  "Chưa vào hội đồng"
                ) : (
                  <span>
                    {row.submittedCount}/{row.eligibleCount} phiếu ·{" "}
                    <span className={row.provisional ? "italic" : "font-medium text-slate-800"}>
                      {row.averageScore?.toFixed(1) ?? "—"}
                    </span>
                  </span>
                );
              },
            },
            {
              header: "Ngày tạo",
              className: "w-32 text-xs text-slate-500 whitespace-nowrap",
              cell: (item: InnovationResponse) =>
                item.createdAt ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi }) : "—",
            },
            {
              header: "Trạng thái",
              hidden: status !== "ALL",
              align: "left",
              width: "w-36",
              cell: (item: InnovationResponse) => (
                <div className="flex flex-wrap items-center gap-1">
                  <InnovationStatusBadge status={item.status} />
                </div>
              ),
            },
            {
              header: "Thao tác",
              align: "right",
              width: "w-48",
              headerClassName: "pr-4",
              className: "pr-4",
              cell: (item: InnovationResponse) => (
                <TableActions>
                  {!item.isScore && item.status === "SUBMITTED" && (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="success"
                        className="h-7 px-2 text-xs"
                        disabled={decide.isPending}
                        onClick={() => void askDecide(item, true)}
                      >
                        Duyệt
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="dangerSoft"
                        className="h-7 px-2 text-xs"
                        disabled={decide.isPending}
                        onClick={() => void askDecide(item, false)}
                      >
                        Không duyệt
                      </Button>
                    </>
                  )}
                  <TableViewButton title="Xem chi tiết sáng kiến" onClick={() => navigate(`/innovations/${item.id}`)} />
                </TableActions>
              ),
            },
          ])}
          data={innovations}
          isLoading={isLoading}
          onRowClick={selection.rowClick((item) => navigate(`/innovations/${item.id}`))}
          emptyMessage="Chưa có sáng kiến nào phù hợp"
          emptyDescription={
            keyword || status !== "ALL" || !isDefaultRound || stage !== ALL_STAGE
              ? "Không tìm thấy sáng kiến phù hợp với bộ lọc"
              : `Chưa có sáng kiến ở mục "${currentStage.label}"`
          }
          pagination={{
            page,
            pageSize,
            totalElements,
            totalPages,
            onPageChange: setPage,
          }}
        />
      </DataTableCard>
      {confirmDialog}
    </div>
  );
}
