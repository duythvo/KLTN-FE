import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { DuplicateBadge } from "@/features/duplicateCheck/DuplicateBadge";
import { useDuplicateLevels } from "@/features/duplicateCheck/useDuplicateLevels";
import { InnovationStageSelect } from "@/features/innovations/components/InnovationStageTabs";
import { useStageCounts } from "@/features/innovations/hooks/useStageCounts";
import { ALL_STAGE, initialStage, stageOf, stageParam } from "@/features/innovations/listStages";
import { INNOVATION_STATUS_CONFIG } from "@/features/innovations/status";
import { useState, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  FileText,
  RefreshCw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/common/PageHeader";
import {
  DataTableCard,
  DataTableToolbar,
  DataTable,
  TableActions,
  TableViewButton,
  type ColumnDef,
} from "@/components/common";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useAllInnovations } from "@/features/innovations/hooks/useAllInnovations";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import type { InnovationResponse } from "@/services/innovation.types";

export default function AllInnovationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [initial] = useState(() => initialStage("SCHOOL", searchParams));
  const [stage, setStage] = useState(initial.stage);
  const currentStage = stageOf("SCHOOL", stage);
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState(initial.status);
  const [roundId, setRoundId] = useState(searchParams.get("roundId") || "ALL");
  const [departmentId, setDepartmentId] = useState(searchParams.get("departmentId") || "ALL");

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
    stage: stageParam(stage),
  });
  const duplicateLevels = useDuplicateLevels(innovations.map((i) => i.id));
  const counts = useStageCounts("SCHOOL", { roundId: queryRoundId, departmentId: queryDepartmentId });

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setStatus("ALL");
    setRoundId("ALL");
    setDepartmentId("ALL");
    setStage(ALL_STAGE);
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    keyword || status !== "ALL" || roundId !== "ALL" || departmentId !== "ALL" || stage !== ALL_STAGE
  );

  const columns: ColumnDef<InnovationResponse>[] = useMemo(
    () => [
      {
        header: "STT",
        className: "w-14 text-center",
        cell: (_item, index) => (
          <span className="text-center text-xs font-medium text-slate-500">
            {page * pageSize + index + 1}
          </span>
        ),
      },
      {
        header: "Tên sáng kiến",
        className: "min-w-[280px]",
        cell: (item) => (
          <div className="space-y-1">
            <span className="text-xs font-semibold text-slate-900 line-clamp-2 hover:text-[#21409A]">
              {item.innovationName}
            </span>
            <InnovationIndicators isScore={item.isScore} coAuthorCount={item.coAuthorCount ?? item.coInnovations?.length ?? 0} />
          </div>
        ),
      },
      {
        header: "Tác giả",
        className: "min-w-[150px]",
        cell: (item) => (
          <span className="text-xs font-medium text-slate-900">
            {item.createdBy || "Giảng viên"}
          </span>
        ),
      },
      {
        header: "Đợt áp dụng",
        className: "w-44",
        cell: (item) => (
          <span className="text-xs text-slate-600 line-clamp-1">
            {item.innovationRoundResponse?.name || "Đợt chung"}
          </span>
        ),
      },
      {
        header: "Ngày tạo",
        className: "w-32",
        cell: (item) => (
          <span className="text-xs text-slate-500">
            {item.createdAt
              ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi })
              : "—"}
          </span>
        ),
      },
      {
        header: "Trạng thái",
        className: "w-36 text-left",
        cell: (item) => <div className="flex flex-wrap items-center gap-1"><InnovationStatusBadge status={item.status} /><DuplicateBadge level={duplicateLevels[item.id]} hideLow /></div>,
      },
      {
        header: "Thao tác",
        className: "min-w-[220px] text-right pr-5",
        cell: (item) => (
          <TableActions className="pr-2">
            <TableViewButton
              title="Xem chi tiết sáng kiến"
              onClick={() => navigate(`/innovations/${item.id}`)}
            />

          </TableActions>
        ),
      },
    ],
    [page, pageSize, navigate, duplicateLevels]
  );

  return (
    <div className="mx-auto max-w-7xl 2xl:max-w-[1760px] space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản lý Sáng kiến" },
          { label: "Danh sách Sáng kiến Toàn trường" },
        ]}
        title="Danh sách Sáng kiến Toàn trường"
        className="mb-0"
      />

      <DataTableCard
        title={currentStage.label}
        icon={FileText}
        totalCount={totalElements}
        headerActions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => { refetch(); counts.refetch(); }}
            disabled={isFetching}
            className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? "animate-spin text-[#21409A]" : ""}`} />
            Làm mới
          </Button>
        }
      >
        <DataTableToolbar
          searchPlaceholder="Tìm theo tên sáng kiến, tác giả..."
          searchValue={keyword}
          onSearch={handleSearch}
          onReset={handleResetFilters}
          hasActiveFilters={hasActiveFilters}
          filters={
            <>
              <InnovationStageSelect scope="SCHOOL" value={stage} counts={counts.data}
                onChange={next => { setStage(next); setStatus("ALL"); setPage(0); }} />
              {/* Lọc theo Khoa */}
              <Select
                value={departmentId}
                onValueChange={(v) => {
                  setDepartmentId(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-48 h-9 text-xs bg-white">
                  <SelectValue placeholder="Khoa / Viện" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">
                    Tất cả Khoa / Viện
                  </SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id} className="text-xs">
                      {d.departmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Lọc theo Đợt */}
              <Select
                value={roundId}
                onValueChange={(v) => {
                  setRoundId(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-44 h-9 text-xs bg-white">
                  <SelectValue placeholder="Đợt sáng kiến" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL" className="text-xs">
                    Tất cả đợt
                  </SelectItem>
                  {rounds.map((r) => (
                    <SelectItem key={r.id} value={r.id} className="text-xs">
                      {r.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {currentStage.statuses.length > 0 && <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-40 h-9 text-xs bg-white" aria-label="Trạng thái">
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
            </>
          }
        />

        <DataTable mobileCards
          columns={columns}
          data={innovations}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          onRowClick={(item) => navigate(`/innovations/${item.id}`)}
          emptyMessage={hasActiveFilters ? "Không tìm thấy sáng kiến phù hợp" : `Chưa có sáng kiến ở mục "${currentStage.label}"`}
          pagination={{
            page,
            totalPages,
            totalElements,
            pageSize,
            onPageChange: setPage,
          }}
        />
      </DataTableCard>

    </div>
  );
}
