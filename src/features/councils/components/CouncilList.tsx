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
    <Badge className="bg-blue-50 text-blue-700 border-0 hover:bg-blue-50">
      <Building2 className="mr-1 h-3 w-3" /> Hội đồng Khoa
    </Badge>
  ) : (
    <Badge className="bg-purple-50 text-purple-700 border-0 hover:bg-purple-50">
      <Shield className="mr-1 h-3 w-3" /> Hội đồng Trường
    </Badge>
  );
}

interface CouncilListProps {
  level?: string;
  isMyCouncils?: boolean;
  statusFilter?: string;
  activeFilter?: boolean;
  onCouncilClick?: (id: string) => void;
  onCreateClick?: () => void;
  createButton?: React.ReactNode;
}

export function CouncilList({
  level: initialLevel,
  isMyCouncils = false,
  statusFilter,
  activeFilter,
  onCouncilClick,
  onCreateClick,
  createButton,
}: CouncilListProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(9);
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

  const { councils, totalElements, totalPages, isLoading, isError, refetch } = isMyCouncils
    ? myQuery
    : allQuery;

  const handleSearch = () => {
    setKeyword(inputKeyword);
    setPage(0);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
          <Input
            id="council-search"
            placeholder="Tìm hội đồng..."
            value={inputKeyword}
            onChange={(e) => setInputKeyword(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            className="pl-9"
          />
        </div>
        <Select value={level} onValueChange={(v: string) => { setLevel(v); setPage(0); }}>
          <SelectTrigger id="council-level-filter" className="w-44">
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
        <Button variant="outline" size="icon" onClick={() => refetch()} className="shrink-0">
          <RefreshCw className="h-4 w-4" />
        </Button>
        {createButton}
      </div>

      {/* Stats */}
      <p className="text-sm text-gray-500">
        Tổng: <strong className="text-gray-900">{totalElements}</strong> hội đồng
      </p>

      {/* Error */}
      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          Không thể tải danh sách hội đồng
        </div>
      )}

      {/* Grid */}
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {isLoading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-xl bg-gray-100" />
          ))}

        {!isLoading && councils.length === 0 && (
          <div className="col-span-full flex flex-col items-center gap-3 py-16">
            <Users className="h-12 w-12 text-gray-200" />
            <p className="text-sm text-gray-400">Chưa có hội đồng nào</p>
            {onCreateClick && (
              <Button
                onClick={onCreateClick}
                className="mt-2 bg-[#21409A] hover:bg-[#21409A]/90 text-white shadow-sm"
                size="sm"
              >
                Tạo hội đồng đầu tiên
              </Button>
            )}
          </div>
        )}

        {councils.map((council: CouncilResponse) => (
          <Card
            key={council.id}
            className="group cursor-pointer rounded-xl border-gray-200 shadow-sm transition-all duration-200 hover:border-[#21409A]/30 hover:shadow-md"
            onClick={() => onCouncilClick?.(council.id)}
          >
            <CardContent className="p-6">
              <div className="flex items-start justify-between gap-2">
                <h3 className="line-clamp-2 flex-1 text-sm font-semibold text-gray-900 group-hover:text-[#21409A] transition-colors">
                  {council.name}
                </h3>
                <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-gray-300 group-hover:text-[#21409A] transition-colors" />
              </div>

              <div className="mt-3 space-y-2">
                <LevelBadge level={council.reviewCouncilLevel} />

                {council.departmentName && (
                  <p className="flex items-center gap-1.5 text-xs text-gray-500">
                    <Building2 className="h-3.5 w-3.5" />
                    {council.departmentName}
                  </p>
                )}

                {(council.startDate || council.endDate || council.finishAt) && (
                  <p className="flex items-center gap-1.5 text-xs text-gray-500">
                    <CalendarCheck className="h-3.5 w-3.5" />
                    {council.startDate && council.endDate
                      ? `${format(new Date(council.startDate), "dd/MM/yyyy", { locale: vi })} – ${format(new Date(council.endDate), "dd/MM/yyyy", { locale: vi })}`
                      : `Hạn: ${format(new Date(council.endDate || council.finishAt!), "dd/MM/yyyy", { locale: vi })}`}
                  </p>
                )}

                <p className="flex items-center gap-1.5 text-xs text-gray-400">
                  <Users className="h-3.5 w-3.5" />
                  {council.members?.length ?? 0} thành viên
                </p>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Pagination */}
      <Pagination
        page={page}
        pageSize={pageSize}
        totalElements={totalElements}
        totalPages={totalPages}
        onPageChange={setPage}
        onPageSizeChange={setPageSize}
        pageSizeOptions={[6, 9, 15, 30]}
        disabled={isLoading}
      />
    </div>
  );
}
