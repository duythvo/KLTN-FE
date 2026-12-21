import { useNavigate } from "react-router-dom";
import { TodoPanel } from "./TodoPanel";
import { Button } from "@/components/ui/button";
import { BadgeCheck, Clock3, Files } from "lucide-react";
import { StatKpiCard } from "./StatKpiCard";
import { DataTable, DataTableCard } from "@/components/common";
import { useDashboardStatisticsData } from "../hooks/useDashboardStatisticsData";
import { useMyInnovations } from "@/features/innovations/hooks/useMyInnovations";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";

/** Trang chủ của giảng viên: thống kê sáng kiến của mình và danh sách gần đây. */
export function LecturerDashboardView() {
  const navigate = useNavigate();
  const { statistics, isLoading, isError, refetch } = useDashboardStatisticsData({ scope: "PERSONAL" });
  const { innovations, isLoading: loadingIdeas } = useMyInnovations({ page: 0, size: 5 });
  const drafts = useMyInnovations({ page: 0, size: 1, status: "DRAFT" });
  return (
    <div className="space-y-5">
      <TodoPanel
        items={[
          {
            label: "Bản nháp chưa nộp",
            count: drafts.isLoading ? undefined : drafts.totalElements,
            to: "/innovations",
          },
        ]}
      />
      {isError ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          Không thể tải thống kê cá nhân.{" "}
          <Button variant="outline" onClick={() => refetch()}>
            Thử lại
          </Button>
        </div>
      ) : isLoading ? (
        <div role="status" aria-label="Đang tải thống kê" className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-[120px] animate-pulse rounded-xl border border-slate-200 bg-slate-50" />
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          {(
            [
              ["Tổng hồ sơ", statistics?.totalInnovations, Files, "blue"],
              ["Đang xử lý", statistics?.pending, Clock3, "amber"],
              ["Đã công nhận", statistics?.approved, BadgeCheck, "emerald"],
            ] as const
          ).map(([label, value, icon, colorTheme], index) => (
            <StatKpiCard
              key={label}
              index={index}
              title={label}
              value={value ?? 0}
              icon={icon}
              colorTheme={colorTheme}
            />
          ))}
        </div>
      )}
      <DataTableCard
        title="Hồ sơ gần đây"
        headerActions={
          <Button variant="ghost" size="sm" onClick={() => navigate("/innovations")}>
            Xem tất cả
          </Button>
        }
      >
        <DataTable
          mobileCards
          data={innovations}
          isLoading={loadingIdeas}
          emptyMessage="Bạn chưa có sáng kiến nào"
          onRowClick={(item) => navigate(`/innovations/${item.id}`)}
          columns={[
            { header: "Tên sáng kiến", accessorKey: "innovationName" },
            { header: "Đợt", cell: (item) => item.innovationRoundResponse?.name || "—" },
            { header: "Trạng thái", cell: (item) => <InnovationStatusBadge status={item.status} /> },
          ]}
        />
      </DataTableCard>
    </div>
  );
}
