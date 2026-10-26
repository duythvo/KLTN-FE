import { useState } from "react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import {
  CalendarRange,
  Clock,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useInnovationRounds } from "../hooks/useInnovationRounds";
import { Pagination } from "@/components/common/Pagination";
import type { InnovationRoundStatus } from "@/services/innovationRound.types";

const STATUS_CONFIG: Record<
  InnovationRoundStatus,
  { label: string; className: string; icon: React.ReactNode }
> = {
  DRAFT: {
    label: "Nháp",
    className: "bg-gray-100 text-gray-600",
    icon: <AlertCircle className="h-3 w-3" />,
  },
  ACTIVE: {
    label: "Đang hoạt động",
    className: "bg-emerald-50 text-emerald-700",
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  OPEN: {
    label: "Đang mở",
    className: "bg-blue-50 text-blue-700",
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  INACTIVE: {
    label: "Không hoạt động",
    className: "bg-amber-50 text-amber-700",
    icon: <Clock className="h-3 w-3" />,
  },
  COMPLETED: {
    label: "Hoàn thành",
    className: "bg-[#21409A]/10 text-[#21409A]",
    icon: <CheckCircle2 className="h-3 w-3" />,
  },
  CANCELLED: {
    label: "Đã hủy",
    className: "bg-red-50 text-red-600",
    icon: <XCircle className="h-3 w-3" />,
  },
};

interface RoundListProps {
  onRoundClick?: (id: string) => void;
  createButton?: React.ReactNode;
}

export function RoundList({ onRoundClick, createButton }: RoundListProps) {
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(9);

  const {
    rounds,
    totalElements,
    totalPages,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    refetch,
  } = useInnovationRounds({ page, size: pageSize });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <p className="text-sm text-gray-500">
            Tổng: <strong className="text-gray-900">{totalElements}</strong> đợt
          </p>
          {isFetching && !isLoading && (
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <Loader2 className="h-3 w-3 animate-spin text-[#21409A]" />
              Đang tải...
            </span>
          )}
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => refetch()}
            disabled={isFetching}
            className="h-8 w-8"
            title="Làm mới"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          </Button>
          {createButton}
        </div>
      </div>

      {isError && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-600">
          Không thể tải danh sách đợt sáng kiến. Vui lòng thử lại.
        </div>
      )}

      <div
        className={`grid gap-4 sm:grid-cols-2 lg:grid-cols-3 transition-opacity duration-150 ${
          isPlaceholderData ? "opacity-60" : ""
        }`}
      >
        {isLoading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-40 animate-pulse rounded-xl bg-gray-100" />
          ))}

        {!isLoading && rounds.length === 0 && (
          <div className="col-span-full flex flex-col items-center gap-3 py-12">
            <CalendarRange className="h-12 w-12 text-gray-200" />
            <p className="text-sm text-gray-400">Chưa có đợt sáng kiến nào</p>
          </div>
        )}

        {rounds.map((round) => {
          const cfg =
            STATUS_CONFIG[round.innovationRoundStatus] ?? STATUS_CONFIG.INACTIVE;
          return (
            <Card
              key={round.id}
              className="group cursor-pointer border-gray-200 shadow-sm transition-all hover:border-[#21409A]/30 hover:shadow-md"
              onClick={() => onRoundClick?.(round.id)}
            >
              <CardContent className="p-5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="line-clamp-2 text-sm font-semibold text-gray-900 group-hover:text-[#21409A] transition-colors flex-1">
                    {round.name}
                  </h3>
                  <Badge
                    variant="secondary"
                    className={`flex items-center gap-1 border-0 text-xs ${cfg.className} shrink-0`}
                  >
                    {cfg.icon}
                    {cfg.label}
                  </Badge>
                </div>

                {round.acedamicYear && (
                  <p className="mt-2 text-xs text-gray-400">
                    Năm học:{" "}
                    <span className="font-medium text-gray-700">
                      {round.acedamicYear}
                    </span>
                  </p>
                )}

                {(round.startDate || round.endDate) && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-gray-500">
                    <CalendarRange className="h-3.5 w-3.5 shrink-0" />
                    {round.startDate
                      ? format(new Date(round.startDate), "dd/MM/yyyy", {
                          locale: vi,
                        })
                      : "?"}
                    {" — "}
                    {round.endDate
                      ? format(new Date(round.endDate), "dd/MM/yyyy", {
                          locale: vi,
                        })
                      : "?"}
                  </div>
                )}

                {round.description && (
                  <p className="mt-2 line-clamp-2 text-xs text-gray-400">
                    {round.description}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* ── Pagination Component ── */}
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
