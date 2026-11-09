import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  FileText,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DataTable,
  DataTableToolbar,
  type DataTableColumn,
} from "@/components/common/DataTable";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";
import { useAllInnovations } from "@/features/innovations/hooks/useAllInnovations";
import { useInnovationRounds } from "@/features/innovationRounds/hooks/useInnovationRounds";
import { useAllDepartments } from "@/features/departments/hooks/useDepartments";
import type { InnovationResponse } from "@/services/innovation.types";

const STATUS_OPTIONS = [
  { value: "ALL", label: "Tất cả trạng thái" },
  { value: "SUBMITTED", label: "Đã nộp" },
  { value: "PENDING_KHOA_REVIEW", label: "Đang chấm tại Khoa" },
  { value: "KHOA_APPROVED", label: "Khoa đã duyệt" },
  { value: "KHOA_REJECTED", label: "Khoa từ chối" },
  { value: "PENDING_TRUONG_REVIEW", label: "Đang chấm tại Trường" },
  { value: "FINAL_APPROVED", label: "Đã phê duyệt chung cuộc" },
];

export default function AllInnovationsPage() {
  const navigate = useNavigate();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(10);
  const [keyword, setKeyword] = useState("");
  const [status, setStatus] = useState("ALL");
  const [roundId, setRoundId] = useState("ALL");
  const [departmentId, setDepartmentId] = useState("ALL");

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
  });

  const handleResetFilters = () => {
    setKeyword("");
    setStatus("ALL");
    setRoundId("ALL");
    setDepartmentId("ALL");
    setPage(0);
  };

  const columns: DataTableColumn<InnovationResponse>[] = [
    {
      id: "index",
      header: "STT",
      width: "56px",
      align: "center",
      cell: (_, idx) => (
        <span className="text-xs font-medium text-slate-500">
          {page * pageSize + idx + 1}
        </span>
      ),
    },
    {
      id: "innovationName",
      header: "Tên sáng kiến",
      cell: (item) => (
        <div className="space-y-1 max-w-lg">
          <span className="text-xs font-semibold text-slate-900 line-clamp-2 hover:text-[#21409A] transition-colors">
            {item.innovationName}
          </span>
          {item.isScore && (
            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-200">
              ⭐ Đăng ký xét thi đua
            </span>
          )}
        </div>
      ),
    },
    {
      id: "createdBy",
      header: "Tác giả",
      width: "160px",
      cell: (item) => (
        <span className="text-xs font-medium text-slate-800 truncate block">
          {item.createdBy || "Giảng viên"}
        </span>
      ),
    },
    {
      id: "roundName",
      header: "Đợt áp dụng",
      width: "180px",
      cell: (item) => (
        <span className="text-xs text-slate-600 line-clamp-1">
          {item.innovationRoundResponse?.name || "Đợt chung"}
        </span>
      ),
    },
    {
      id: "createdAt",
      header: "Ngày tạo",
      width: "130px",
      cell: (item) => (
        <span className="text-xs text-slate-500 whitespace-nowrap">
          {item.createdAt
            ? format(new Date(item.createdAt), "dd/MM/yyyy", { locale: vi })
            : "—"}
        </span>
      ),
    },
    {
      id: "status",
      header: "Trạng thái",
      align: "center",
      width: "160px",
      cell: (item) => <InnovationStatusBadge status={item.status} />,
    },
    {
      id: "actions",
      header: "Thao tác",
      align: "right",
      width: "80px",
      cell: (item) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/innovations/${item.id}`);
          }}
          className="h-8 w-8 p-0 text-slate-500 hover:text-[#21409A]"
          title="Xem chi tiết sáng kiến"
        >
          <Eye className="h-4 w-4" />
        </Button>
      ),
    },
  ];

  const isFiltered =
    Boolean(keyword.trim()) ||
    status !== "ALL" ||
    roundId !== "ALL" ||
    departmentId !== "ALL";

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-16">
      {/* ── Page Header ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Danh sách Sáng kiến Toàn trường
          </h1>
        </div>
      </div>

      {/* ── Unified DataTable ── */}
      <DataTable
        columns={columns}
        data={innovations}
        keyExtractor={(item) => item.id}
        isLoading={isLoading}
        loadingText="Đang tải danh sách sáng kiến toàn trường..."
        emptyIcon={FileText}
        emptyTitle="Không tìm thấy sáng kiến nào"
        emptyDescription="Thử tìm kiếm với từ khóa khác hoặc điều chỉnh lại bộ lọc."
        onRowClick={(item) => navigate(`/innovations/${item.id}`)}
        toolbar={
          <DataTableToolbar
            searchPlaceholder="Tìm theo tên sáng kiến, tác giả..."
            searchValue={keyword}
            onSearchChange={(val) => {
              setKeyword(val);
              setPage(0);
            }}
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
                  <SelectTrigger className="w-48 h-9 text-xs bg-slate-50/50">
                    <SelectValue placeholder="Khoa / Viện" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="ALL" className="text-xs">Tất cả Khoa / Viện</SelectItem>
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
                  <SelectTrigger className="w-44 h-9 text-xs bg-slate-50/50">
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

                {/* Lọc theo Trạng thái */}
                <Select
                  value={status}
                  onValueChange={(v) => {
                    setStatus(v);
                    setPage(0);
                  }}
                >
                  <SelectTrigger className="w-40 h-9 text-xs bg-slate-50/50">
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
            isFiltered={isFiltered}
            onResetFilters={handleResetFilters}
            onRefresh={() => refetch()}
            isRefreshing={isFetching}
          />
        }
        pagination={{
          page,
          pageSize,
          totalElements,
          totalPages,
          onPageChange: setPage,
          onPageSizeChange: (newPageSize) => {
            setPageSize(newPageSize);
            setPage(0);
          },
        }}
      />
    </div>
  );
}
