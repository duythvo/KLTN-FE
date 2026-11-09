import { useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  Users,
  Shield,
  Building2,
  CalendarCheck,
  ChevronRight,
  Search,
  RefreshCw,
  LayoutGrid,
  List as ListIcon,
  Eye,
  Loader2,
  CheckCircle2,
  Clock,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCouncils, useMyCouncils } from "../hooks/useCouncils";
import { Pagination } from "@/components/common/Pagination";
import type { CouncilResponse, ReviewCouncilLevel } from "@/services/council.types";

const LEVEL_OPTIONS = [
  { value: "", label: "Tất cả" },
  { value: "KHOA", label: "Hội đồng Khoa" },
  { value: "TRUONG", label: "Hội đồng Trường" },
];

function LevelBadge({ level }: { level: ReviewCouncilLevel }) {
  return level === "KHOA" ? (
    <Badge
      variant="outline"
      className="bg-blue-50 text-blue-700 border-blue-200 text-xs whitespace-nowrap inline-flex items-center gap-1 font-medium px-2 py-0.5 shrink-0"
    >
      <Building2 className="h-3.5 w-3.5 shrink-0" /> Khoa
    </Badge>
  ) : (
    <Badge
      variant="outline"
      className="bg-purple-50 text-purple-700 border-purple-200 text-xs whitespace-nowrap inline-flex items-center gap-1 font-medium px-2 py-0.5 shrink-0"
    >
      <Shield className="h-3.5 w-3.5 shrink-0" /> Trường
    </Badge>
  );
}

function CouncilStatusBadge({ status }: { status?: string }) {
  if (status === "COMPLETED") {
    return (
      <Badge
        variant="outline"
        className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 shrink-0"
      >
        <CheckCircle2 className="h-3 w-3 shrink-0" /> Đã hoàn thành
      </Badge>
    );
  }
  if (status === "CANCELLED") {
    return (
      <Badge
        variant="outline"
        className="bg-rose-50 text-rose-700 border-rose-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 shrink-0"
      >
        Đã hủy
      </Badge>
    );
  }
  return (
    <Badge
      variant="outline"
      className="bg-blue-50 text-[#21409A] border-blue-200 text-[11px] font-medium whitespace-nowrap inline-flex items-center gap-1 px-2 py-0.5 shrink-0"
    >
      <Clock className="h-3 w-3 shrink-0" /> Đang hoạt động
    </Badge>
  );
}

interface CouncilListProps {
  level?: string;
  isMyCouncils?: boolean;
  statusFilter?: string;
  activeFilter?: boolean;
  defaultView?: "table" | "grid";
  onCouncilClick?: (id: string) => void;
  onCreateClick?: () => void;
  createButton?: React.ReactNode;
}

export function CouncilList({
  level: initialLevel,
  isMyCouncils = false,
  statusFilter,
  activeFilter,
  defaultView = "table",
  onCouncilClick,
  onCreateClick,
  createButton,
}: CouncilListProps) {
  const [viewMode, setViewMode] = useState<"table" | "grid">(defaultView);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(defaultView === "table" ? 10 : 9);
  const [keyword, setKeyword] = useState("");
  const [inputKeyword, setInputKeyword] = useState("");
  const [level, setLevel] = useState(initialLevel || "");

  const allQuery = useCouncils({
    page,
    size: pageSize,
    keyword: keyword || undefined,
    level: level || undefined,
    status: statusFilter || undefined,
    active: activeFilter,
    enabled: !isMyCouncils,
  });

  const myQuery = useMyCouncils({
    page,
    size: pageSize,
    enabled: isMyCouncils,
  });

  const { councils = [], totalElements = 0, totalPages = 1, isLoading, isError, refetch } = isMyCouncils
    ? myQuery
    : allQuery;

  const handleSearch = () => {
    setKeyword(inputKeyword);
    setPage(0);
  };

  const handleViewChange = (mode: "table" | "grid") => {
    setViewMode(mode);
    setPageSize(mode === "table" ? 10 : 9);
    setPage(0);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            id="council-search"
            placeholder="Tìm theo tên hội đồng, thành viên..."
            value={inputKeyword}
            onChange={(e) => setInputKeyword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-9 bg-white"
          />
        </div>

        {!initialLevel && (
          <Select value={level} onValueChange={(v: string) => { setLevel(v); setPage(0); }}>
            <SelectTrigger id="council-level-filter" className="w-44 bg-white">
              <SelectValue placeholder="Cấp hội đồng" />
            </SelectTrigger>
            <SelectContent>
              {LEVEL_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* View mode toggle (Table / Grid) */}
        <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 shrink-0">
          <Button
            type="button"
            variant={viewMode === "table" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => handleViewChange("table")}
            className="h-8 px-2.5 text-xs gap-1"
            title="Hiển thị dạng bảng"
          >
            <ListIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Bảng</span>
          </Button>
          <Button
            type="button"
            variant={viewMode === "grid" ? "secondary" : "ghost"}
            size="sm"
            onClick={() => handleViewChange("grid")}
            className="h-8 px-2.5 text-xs gap-1"
            title="Hiển thị dạng thẻ"
          >
            <LayoutGrid className="h-4 w-4" />
            <span className="hidden sm:inline">Thẻ</span>
          </Button>
        </div>

        <Button variant="outline" size="icon" onClick={() => refetch()} className="shrink-0 bg-white" title="Làm mới">
          <RefreshCw className="h-4 w-4" />
        </Button>
        {createButton}
      </div>

      {/* Stats */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <p>
          Tổng số: <strong className="text-slate-900 font-semibold">{totalElements}</strong> hội đồng
        </p>
      </div>

      {/* Error */}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          Không thể tải danh sách hội đồng
        </div>
      )}

      {/* ── Table View (Default) ── */}
      {viewMode === "table" ? (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50/70 hover:bg-slate-50/70 border-b border-slate-200">
                <TableHead className="w-12 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">STT</TableHead>
                <TableHead className="min-w-[240px] text-xs font-semibold text-slate-600">Tên Hội đồng</TableHead>
                <TableHead className="w-24 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">Cấp</TableHead>
                <TableHead className="w-52 text-xs font-semibold text-slate-600 whitespace-nowrap">Chủ tịch / Nhân sự</TableHead>
                <TableHead className="w-40 text-xs font-semibold text-slate-600 whitespace-nowrap">Thời gian</TableHead>
                <TableHead className="w-24 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">Sáng kiến</TableHead>
                <TableHead className="w-32 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">Trạng thái</TableHead>
                <TableHead className="w-20 text-right text-xs font-semibold text-slate-600 pr-5 whitespace-nowrap">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-44 text-center">
                    <div className="flex flex-col items-center justify-center gap-2 text-slate-500">
                      <Loader2 className="h-6 w-6 animate-spin text-[#21409A]" />
                      <span className="text-xs">Đang tải danh sách hội đồng...</span>
                    </div>
                  </TableCell>
                </TableRow>
              ) : councils.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="h-44 text-center text-slate-500">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <Users className="h-8 w-8 text-slate-300" />
                      <p className="text-sm font-medium text-slate-600">Chưa có hội đồng nào</p>
                      {onCreateClick && (
                        <Button
                          onClick={onCreateClick}
                          className="mt-1 bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs"
                          size="sm"
                        >
                          Tạo hội đồng
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                councils.map((council: CouncilResponse, index: number) => {
                  const chair = council.members?.find((m) => m.role === "CHU_TICH")?.fullName;
                  const dateStr =
                    council.startDate && council.endDate
                      ? `${format(new Date(council.startDate), "dd/MM/yyyy", { locale: vi })} – ${format(new Date(council.endDate), "dd/MM/yyyy", { locale: vi })}`
                      : council.endDate || council.finishAt
                        ? `Hạn: ${format(new Date(council.endDate || council.finishAt!), "dd/MM/yyyy", { locale: vi })}`
                        : "—";

                  return (
                    <TableRow
                      key={council.id}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      onClick={() => onCouncilClick?.(council.id)}
                    >
                      <TableCell className="text-center text-xs font-medium text-slate-500 whitespace-nowrap">
                        {page * pageSize + index + 1}
                      </TableCell>
                      <TableCell className="text-xs">
                        <div className="font-semibold text-slate-900 line-clamp-1 hover:text-[#21409A]">
                          {council.name}
                        </div>
                        {council.departmentName && (
                          <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                            {council.departmentName}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-center whitespace-nowrap">
                        <LevelBadge level={council.reviewCouncilLevel} />
                      </TableCell>
                      <TableCell className="text-xs text-slate-700">
                        {chair ? (
                          <div className="font-medium text-slate-900 truncate">
                            {chair} <span className="text-[11px] font-normal text-slate-400">(Chủ tịch)</span>
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">Chưa chỉ định</span>
                        )}
                        <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                          <Users className="h-3 w-3" />
                          {council.members?.length ?? 0} thành viên
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-slate-600 whitespace-nowrap">
                        {dateStr}
                      </TableCell>
                      <TableCell className="text-center text-xs font-semibold text-slate-700 whitespace-nowrap">
                        {council.assignedInnovationsCount ?? 0}
                      </TableCell>
                      <TableCell className="text-center whitespace-nowrap">
                        <CouncilStatusBadge status={council.status} />
                      </TableCell>
                      <TableCell className="text-right pr-5 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onCouncilClick?.(council.id)}
                          className="h-8 w-8 p-0 text-slate-500 hover:text-[#21409A]"
                          title="Xem chi tiết"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        /* ── Grid Cards View ── */
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {isLoading &&
            Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-44 animate-pulse rounded-xl bg-slate-100" />
            ))}

          {!isLoading && councils.length === 0 && (
            <div className="col-span-full flex flex-col items-center gap-3 py-16">
              <Users className="h-12 w-12 text-slate-200" />
              <p className="text-sm text-slate-400">Chưa có hội đồng nào</p>
              {onCreateClick && (
                <Button
                  onClick={onCreateClick}
                  className="mt-2 bg-[#21409A] hover:bg-[#1b347d] text-white shadow-xs"
                  size="sm"
                >
                  Tạo hội đồng
                </Button>
              )}
            </div>
          )}

          {councils.map((council: CouncilResponse) => (
            <Card
              key={council.id}
              className="group cursor-pointer rounded-xl border-slate-200 shadow-xs transition-all duration-200 hover:border-[#21409A]/30 hover:shadow-md"
              onClick={() => onCouncilClick?.(council.id)}
            >
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 flex-1 text-sm font-semibold text-slate-900 group-hover:text-[#21409A] transition-colors">
                    {council.name}
                  </h3>
                  <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-300 group-hover:text-[#21409A] transition-colors" />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <LevelBadge level={council.reviewCouncilLevel} />
                    <CouncilStatusBadge status={council.status} />
                  </div>

                  {council.departmentName && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Building2 className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{council.departmentName}</span>
                    </p>
                  )}

                  {(council.startDate || council.endDate || council.finishAt) && (
                    <p className="flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarCheck className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {council.startDate && council.endDate
                          ? `${format(new Date(council.startDate), "dd/MM/yyyy", { locale: vi })} – ${format(new Date(council.endDate), "dd/MM/yyyy", { locale: vi })}`
                          : `Hạn: ${format(new Date(council.endDate || council.finishAt!), "dd/MM/yyyy", { locale: vi })}`}
                      </span>
                    </p>
                  )}

                  <p className="flex items-center gap-1.5 text-xs text-slate-400">
                    <Users className="h-3.5 w-3.5 shrink-0" />
                    {council.members?.length ?? 0} thành viên
                  </p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Pagination */}
      <Pagination
        page={page}
        pageSize={pageSize}
        totalElements={totalElements}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={viewMode === "table" ? [10, 20, 50] : [6, 9, 12, 24]}
        disabled={isLoading}
      />
    </div>
  );
}
