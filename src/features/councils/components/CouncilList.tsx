import { useState, useMemo } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Users,
  Shield,
  Building2,
  CalendarCheck,
  RefreshCw,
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
  DataTableCard,
  DataTableToolbar,
  DataTable,
  TableActions,
  TableViewButton,
  type ColumnDef,
} from "@/components/common";
import { useCouncils, useMyCouncils } from "../hooks/useCouncils";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import type { CouncilResponse, ReviewCouncilLevel } from "@/services/council.types";

const LEVEL_OPTIONS = [
  { value: "ALL", label: "Tất cả cấp hội đồng" },
  { value: "KHOA", label: "Hội đồng Khoa" },
  { value: "TRUONG", label: "Hội đồng Trường" },
];

function LevelBadge({ level }: { level: ReviewCouncilLevel }) {
  return level === "KHOA" ? (
    <Badge className="bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-50 font-medium text-xs">
      <Building2 className="mr-1 h-3 w-3 text-blue-600" /> Hội đồng Khoa
    </Badge>
  ) : (
    <Badge className="bg-purple-50 text-purple-700 border border-purple-200 hover:bg-purple-50 font-medium text-xs">
      <Shield className="mr-1 h-3 w-3 text-purple-600" /> Hội đồng Trường
    </Badge>
  );
}

interface CouncilListProps {
  title?: string;
  level?: string;
  isMyCouncils?: boolean;
  statusFilter?: string;
  activeFilter?: boolean;
  onCouncilClick?: (id: string) => void;
  onCreateClick?: () => void;
  createButton?: React.ReactNode;
}

export function CouncilList({
  title,
  level: initialLevel,
  isMyCouncils = false,
  statusFilter,
  activeFilter,
  onCouncilClick,
  onCreateClick,
  createButton,
}: CouncilListProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [level, setLevel] = useState(initialLevel || "ALL");
  const [roundId, setRoundId] = useState("ALL");
  const { rounds, isLoading: isLoadingRounds } = useInnovationRounds({
    page: 0,
    size: 100,
    enabled: !isMyCouncils,
  });

  const queryLevel = level === "ALL" ? undefined : level;

  const allQuery = useCouncils({
    page,
    size: pageSize,
    keyword: keyword || undefined,
    level: queryLevel,
    roundId: roundId === "ALL" ? undefined : roundId,
    status: statusFilter || undefined,
    active: activeFilter,
    enabled: !isMyCouncils,
  });

  const myQuery = useMyCouncils({
    page,
    size: pageSize,
    enabled: isMyCouncils,
  });

  const { councils, totalElements, totalPages, isLoading, isError, refetch } = isMyCouncils
    ? myQuery
    : allQuery;

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setLevel(initialLevel || "ALL");
    setRoundId("ALL");
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    keyword || roundId !== "ALL" || (level !== "ALL" && (!initialLevel || level !== initialLevel))
  );

  const cardTitle =
    title ||
    (initialLevel === "KHOA"
      ? "Danh sách Hội đồng Khoa"
      : initialLevel === "TRUONG"
      ? "Danh sách Hội đồng Trường"
      : isMyCouncils
      ? "Hội đồng của tôi"
      : "Danh sách Hội đồng Thẩm định");

  const columns: ColumnDef<CouncilResponse>[] = useMemo(
    () => [
      {
        header: "STT",
        className: "w-14 text-center",
        cell: (_item, idx) => (
          <span className="text-center text-xs font-medium text-slate-500">
            {page * pageSize + idx + 1}
          </span>
        ),
      },
      {
        header: "Tên hội đồng",
        className: "min-w-[280px]",
        cell: (council) => (
          <div className="flex flex-col gap-1">
            <span className="font-semibold text-slate-900 text-xs sm:text-sm line-clamp-2 hover:text-[#21409A] transition-colors">
              {council.name}
            </span>
            {council.code && (
              <span className="font-mono text-[11px] text-slate-400">
                Mã: {council.code}
              </span>
            )}
          </div>
        ),
      },
      {
        header: "Cấp hội đồng",
        className: "w-40",
        cell: (council) => <LevelBadge level={council.reviewCouncilLevel} />,
      },
      {
        header: "Khoa / Đơn vị",
        className: "w-52 text-xs text-slate-700",
        cell: (council) =>
          council.departmentName ? (
            <div className="flex items-center gap-1.5">
              <Building2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <span className="truncate">{council.departmentName}</span>
            </div>
          ) : (
            <span className="text-slate-400">Cấp Trường</span>
          ),
      },
      {
        header: "Thời gian thẩm định",
        className: "w-52 text-xs text-slate-600 whitespace-nowrap",
        cell: (council) => {
          if (council.startDate && council.endDate) {
            return (
              <div className="flex items-center gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  {format(new Date(council.startDate), "dd/MM/yyyy", { locale: vi })} –{" "}
                  {format(new Date(council.endDate), "dd/MM/yyyy", { locale: vi })}
                </span>
              </div>
            );
          }
          if (council.endDate || council.finishAt) {
            return (
              <div className="flex items-center gap-1.5">
                <CalendarCheck className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                <span>
                  Hạn: {format(new Date(council.endDate || council.finishAt!), "dd/MM/yyyy", { locale: vi })}
                </span>
              </div>
            );
          }
          return <span className="text-slate-400">—</span>;
        },
      },
      {
        header: "Số thành viên",
        className: "w-36 text-center text-xs text-slate-600",
        cell: (council) => (
          <div className="flex justify-center">
            <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
              <Users className="h-3 w-3 text-slate-400" />
              {council.members?.length ?? 0} thành viên
            </span>
          </div>
        ),
      },
      {
        header: "Tiến độ",
        className: "min-w-[170px]",
        cell: (council) => council.progress ? (
          <div className="space-y-1 text-sm">
            <span className="font-semibold tabular-nums" aria-label={`Đạt ${council.progress.passed}, từ chối ${council.progress.rejected}, chờ ${council.progress.pending}`}>
              {council.progress.passed} / {council.progress.rejected} / {council.progress.pending}
            </span>
            <p className="text-[13px] text-slate-500">Đạt / Từ chối / Chờ{council.status === "COMPLETED" ? "" : " (tạm tính)"}</p>
          </div>
        ) : <span>—</span>,
      },
      {
        header: "Thao tác",
        className: "w-24 text-right pr-4",
        cell: (council) => (
          <TableActions>
            <TableViewButton
              title="Xem chi tiết hội đồng"
              onClick={() => onCouncilClick?.(council.id)}
            />
          </TableActions>
        ),
      },
    ],
    [page, pageSize, onCouncilClick]
  );

  return (
    <DataTableCard
      title={cardTitle}
      icon={Shield}
      totalCount={totalElements}
      headerActions={
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
            className="h-8 text-xs text-slate-600 hover:text-[#21409A] gap-1.5"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline-block">Làm mới</span>
          </Button>
          {createButton}
          {!createButton && onCreateClick && (
            <Button
              size="sm"
              onClick={onCreateClick}
              className="bg-[#21409A] hover:bg-[#1b347d] text-white shadow-2xs text-xs gap-1.5 h-8 font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              Thành lập hội đồng
            </Button>
          )}
        </div>
      }
    >
      <DataTableToolbar
        searchPlaceholder="Tìm kiếm hội đồng..."
        searchValue={keyword}
        onSearch={handleSearch}
        onReset={handleResetFilters}
        hasActiveFilters={hasActiveFilters}
        filters={
          <>
          {!isMyCouncils && (
            <Select
              value={roundId}
              onValueChange={(value) => {
                setRoundId(value);
                setPage(0);
              }}
              disabled={isLoadingRounds}
            >
              <SelectTrigger id="council-round-filter" aria-label="Lọc theo đợt sáng kiến" className="h-9 w-full bg-white text-sm sm:w-60">
                <SelectValue placeholder="Đợt sáng kiến" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Tất cả đợt sáng kiến</SelectItem>
                {rounds.map((round) => (
                  <SelectItem key={round.id} value={round.id}>
                    {round.name}{round.acedamicYear ? ` (${round.acedamicYear})` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          {!initialLevel && !isMyCouncils ? (
            <Select
              value={level}
              onValueChange={(v) => {
                setLevel(v);
                setPage(0);
              }}
            >
              <SelectTrigger id="council-level-filter" className="w-44 h-9 text-xs bg-white">
                <SelectValue placeholder="Cấp hội đồng" />
              </SelectTrigger>
              <SelectContent>
                {LEVEL_OPTIONS.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value} className="text-xs">
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}
          </>
        }
      />

      <DataTable mobileCards
        columns={columns}
        data={councils}
        keyExtractor={(council) => council.id}
        isLoading={isLoading}
        isError={isError}
        errorMessage="Không thể tải danh sách hội đồng. Vui lòng kiểm tra lại kết nối."
        emptyMessage="Chưa có hội đồng nào phù hợp"
        emptyIcon={Shield}
        onRowClick={(council) => onCouncilClick?.(council.id)}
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
    </DataTableCard>
  );
}
