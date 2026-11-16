import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { BadgeCheck, Clock3, Files } from "lucide-react";
import { StatKpiCard } from "./StatKpiCard";
import { DataTable, DataTableCard } from "@/components/common";
import { useDashboardStatisticsData } from "../hooks/useDashboardStatisticsData";
import { useMyInnovations } from "@/features/innovations/hooks/useMyInnovations";
import { InnovationStatusBadge } from "@/features/innovations/components/InnovationStatusBadge";

export function LecturerDashboardView() {
  const navigate = useNavigate();
  const { statistics, isLoading, isError, refetch } = useDashboardStatisticsData({ scope: "PERSONAL" });
  const { innovations, isLoading: loadingIdeas } = useMyInnovations({ page: 0, size: 10 });
  return <div className="space-y-5">
    <div className="flex flex-wrap justify-end gap-3"><Button variant="outline" onClick={() => navigate("/innovations")}>Sáng kiến của tôi</Button><Button onClick={() => navigate("/innovations/create")}>Đăng ký sáng kiến</Button></div>
    {isError ? <div role="alert">Không thể tải thống kê cá nhân. <Button variant="outline" onClick={() => refetch()}>Thử lại</Button></div>
      : isLoading ? <p role="status">Đang tải thống kê…</p> : <div className="grid gap-4 sm:grid-cols-3">
        {([["Tổng hồ sơ", statistics?.totalInnovations, Files, "blue"], ["Đang xử lý", statistics?.pending, Clock3, "amber"], ["Đã công nhận", statistics?.approved, BadgeCheck, "emerald"]] as const).map(([label, value, icon, colorTheme]) => <StatKpiCard key={label} title={label} value={value ?? 0} icon={icon} colorTheme={colorTheme} />)}
      </div>}
    <DataTableCard title="Hồ sơ gần đây"><DataTable data={innovations} isLoading={loadingIdeas} emptyMessage="Bạn chưa có sáng kiến nào"
      onRowClick={item => navigate(`/innovations/${item.id}`)} columns={[
        { header: "Tên sáng kiến", accessorKey: "innovationName" },
        { header: "Đợt", cell: item => item.innovationRoundResponse?.name || "—" },
        { header: "Trạng thái", cell: item => <InnovationStatusBadge status={item.status} /> },
      ]} /></DataTableCard>
  </div>;
}
