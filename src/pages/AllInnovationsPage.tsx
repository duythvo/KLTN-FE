import { DASHBOARD_STAGE_OPTIONS } from "@/features/dashboard/stages";
import { InnovationIndicators } from "@/features/innovations/components/InnovationIndicators";
import { INNOVATION_STATUS_OPTIONS } from "@/features/innovations/status";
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
import { useAuth } from "@/context/AuthContext";
import { hasRole, ROLES } from "@/lib/roleUtils";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

const STATUS_OPTIONS = [...INNOVATION_STATUS_OPTIONS, ...DASHBOARD_STAGE_OPTIONS];

export default function AllInnovationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const canDecide = hasRole(user, ROLES.QUAN_TRI_VIEN_QLKH_HTQT, ROLES.QUAN_TRI_VIEN_HE_THONG);
  const [view, setView] = useState("all");
  const [page, setPage] = useState(0);
  const pageSize = 10;
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState(searchParams.get("status") || "ALL");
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
    schoolPending: view === "school-pending",
  });

  const handleSearch = (term: string) => {
    setKeyword(term);
    setPage(0);
  };

  const handleResetFilters = () => {
    setKeyword("");
    setStatus("ALL");
    setRoundId("ALL");
    setDepartmentId("ALL");
    setPage(0);
  };

  const hasActiveFilters = Boolean(
    keyword || status !== "ALL" || roundId !== "ALL" || departmentId !== "ALL"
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
        cell: (item) => <InnovationStatusBadge status={item.status} />,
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
    [page, pageSize, navigate]
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <PageHeader
        breadcrumbs={[
          { label: "Quản lý Sáng kiến" },
          { label: "Danh sách Sáng kiến Toàn trường" },
        ]}
        title="Danh sách Sáng kiến Toàn trường"
        className="mb-0"
      />

      {/* ── DataTable Card matching Hình 1 Standard ── */}
      {canDecide && <Tabs value={view} onValueChange={value => { setView(value); setStatus("ALL"); setPage(0); }}>
        <TabsList>
          <TabsTrigger value="all">Tất cả sáng kiến</TabsTrigger>
          <TabsTrigger value="school-pending">Chờ Trường duyệt</TabsTrigger>
        </TabsList>
      </Tabs>}
      <DataTableCard
        title="Danh sách sáng kiến toàn trường"
        icon={FileText}
        totalCount={totalElements}
        headerActions={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => refetch()}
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

              {/* Lọc theo Trạng thái */}
              <Select
                value={status}
                disabled={view === "school-pending"}
                onValueChange={(v) => {
                  setStatus(v);
                  setPage(0);
                }}
              >
                <SelectTrigger className="w-40 h-9 text-xs bg-white">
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
            </>
          }
        />

        <DataTable mobileCards
          columns={columns}
          data={innovations}
          keyExtractor={(item) => item.id}
          isLoading={isLoading}
          onRowClick={(item) => navigate(`/innovations/${item.id}`)}
          emptyMessage="Không tìm thấy sáng kiến nào"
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
