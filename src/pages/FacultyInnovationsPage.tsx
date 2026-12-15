import { RefreshButton } from "@/components/common/RefreshButton";
import { InnovationSelectionBar } from "@/features/unitMinutes/InnovationSelection";
import { useInnovationSelection } from "@/features/unitMinutes/useInnovationSelection";
import { innovationApi } from "@/features/innovations/api";
import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/axios";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { InnovationStageSelect } from "@/features/innovations/components/InnovationStageTabs";
import { useStageCounts } from "@/features/innovations/hooks/useStageCounts";
import { ALL_STAGE, initialStage, stageOf, stageParam } from "@/features/innovations/listStages";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";
import {
DataTable,
DataTableCard,
DataTableToolbar,
TableActions,
TableViewButton,
} from "@/components/common";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import {
Select,
SelectContent,
SelectItem,
SelectTrigger,
SelectValue,
} from "@/components/ui/select";
import { useAuth } from "@/context/AuthContext";
import { useRoundFilter } from "@/features/innovationRounds/hooks/useRoundFilter";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useDepartmentInnovations } from "@/features/innovations/hooks/useDepartmentInnovations";
import type { InnovationResponse } from "@/services/innovation.types";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
FileText,
Shield,
} from "lucide-react";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

export default function FacultyInnovationsPage() {
  const navigate = useNavigate();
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
  const { roundId, setRoundId, reset: resetRound, isDefault: isDefaultRound, rounds } = useRoundFilter(searchParams.get("roundId"));


  const queryStatus = status === "ALL" ? undefined : status;
  const queryRoundId = roundId === "ALL" ? undefined : roundId;

  const {
    innovations,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    refetch,
  } = useDepartmentInnovations({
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
    const res = stageParam(stage) ? await innovationApi.getDepartmentInnovations({ ...params, status: queryStatus, stage: stageParam(stage) })
      : queryStatus?.startsWith("STAGE_") ? await innovationApi.getStatisticsRecords({ scope: "FACULTY", stage: queryStatus.slice(6), ...params })
      : await innovationApi.getDepartmentInnovations({ ...params, status: queryStatus });
    return res.data.result?.content ?? [];
  };

  const progress=useQuery({queryKey:["innovation-review-progress",user?.id,innovations.map(i=>i.id)],enabled:innovations.length>0,
    queryFn:async () => (await apiClient.get<{result:{innovationId:string;submittedCount:number;eligibleCount:number;averageScore:number|null;provisional:boolean}[]}>("/api/innovations/review-progress",{params:{ids:innovations.map(i=>i.id).join(",")}})).data.result});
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
        breadcrumbs={[
          { label: "Quản lý Sáng kiến" },
          { label: "Danh sách Sáng kiến Khoa" },
        ]}
        title="Danh sách Sáng kiến Khoa"
        badge={
          user?.departmentName ? (
            <span className="rounded-full bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-[#21409A] border border-blue-200">
              {user.departmentName}
            </span>
          ) : undefined
        }
        actions={
          <Button
            onClick={() => navigate("/faculty/councils")}
            className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs text-xs gap-1.5 shrink-0"
          >
            <Shield className="h-4 w-4" />
            Hội đồng thẩm định Khoa
          </Button>
        }
        className="mb-0"
      />

      <DataTableCard
        title={currentStage.label}
        titleIcon={FileText}
        badgeCount={totalElements}
        headerActions={
          <div className="flex flex-wrap items-center gap-2">
            <InnovationSelectionBar selection={selection} total={totalElements} fetchAll={fetchAll}
              fileName={`Sang_kien_${user?.departmentName ?? "khoa"}`} departmentName={user?.departmentName} />
            <RefreshButton onClick={() => { refetch(); counts.refetch(); }} refreshing={isFetching} />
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
                <InnovationStageSelect scope="FACULTY" value={stage} counts={counts.data}
                  onChange={next => { setStage(next); setStatus("ALL"); setPage(0); }} />
                {currentStage.statuses.length > 0 && <Select value={status} onValueChange={(v) => { setStatus(v); setPage(0); }}>
                  <SelectTrigger className="w-full sm:w-44 h-9 text-xs bg-white" aria-label="Trạng thái">
                    <SelectValue placeholder="Trạng thái" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL" className="text-xs">Tất cả trạng thái</SelectItem>
                    {currentStage.statuses.map((value) => (
                      <SelectItem key={value} value={value} className="text-xs">
                        {INNOVATION_STATUS_CONFIG[value].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>}

                <Select value={roundId} onValueChange={(v) => { setRoundId(v); setPage(0); }}>
                  <SelectTrigger className="w-full sm:w-48 h-9 text-xs bg-white">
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
              </>
            }
          />
        }
      >
        <DataTable mobileCards
          columns={selection.columns(innovations, [
            {
              header: "STT",
              align: "center",
              width: "w-14",
              cell: (_, idx) => (
                <span className="font-medium text-slate-500">{page * pageSize + idx + 1}</span>
              ),
            },
            {
              header: "Tên sáng kiến",
              className: "min-w-[280px] font-medium text-slate-900",
              cell: (item: InnovationResponse) => (
                <div className="flex flex-col gap-1 max-w-sm">
                  <span className="line-clamp-2 text-sm leading-snug">{item.innovationName}</span>
                  <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} lateSubmitted={item.lateSubmitted} />
                </div>
              ),
            },
            {
              header: "Tác giả",
              className: "min-w-[160px]",
              cell: (item: InnovationResponse) => (
                <span className="font-medium text-slate-800 text-xs sm:text-sm">
                  {item.authorName || item.createdBy || "—"}
                </span>
              ),
            },
            {
              header: "Đợt áp dụng",
              className: "w-44 text-xs text-slate-600",
              cell: (item: InnovationResponse) => (
                <span className="line-clamp-1">{item.innovationRoundResponse?.name || "Đợt chung"}</span>
              ),
            },
            {
              header: "Tiến độ cấp Khoa",
              cell: (item:InnovationResponse) => {
                const row=progress.data?.find(r=>r.innovationId===item.id);
                return !item.isScore ? "Chỉ theo dõi" : progress.isError ? "Không tải được tiến độ" : progress.isPending ? "Đang tải…" : !row ? "Chưa phân công" : <div className="space-y-1"><p>{row.submittedCount}/{row.eligibleCount} phiếu</p><p className="text-sm text-slate-500">{row.averageScore?.toFixed(1) ?? "—"} điểm · {row.provisional ? "Tạm tính":"Đã chốt"}</p></div>;
              },
            },
            {
              header: "Ngày tạo",
              className: "w-32 text-xs text-slate-500 whitespace-nowrap",
              cell: (item: InnovationResponse) => (
                item.createdAt ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi }) : "—"
              ),
            },
            {
              header: "Trạng thái",
              align: "left",
              width: "w-36",
              cell: (item: InnovationResponse) => <div className="flex flex-wrap items-center gap-1"><InnovationStatusBadge status={item.status} /></div>,
            },
            {
              header: "Thao tác",
              align: "right",
              width: "w-24",
              headerClassName: "pr-4",
              className: "pr-4",
              cell: (item: InnovationResponse) => (
                <TableActions>
                  <TableViewButton
                    title="Xem chi tiết sáng kiến"
                    onClick={() => navigate(`/innovations/${item.id}`)}
                  />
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
    </div>
  );
}
