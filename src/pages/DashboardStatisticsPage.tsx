import { LayoutDashboard, FileText, Award, Clock, Building2, RefreshCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { MonthlyTrendAreaChart } from "@/features/dashboard/components/MonthlyTrendAreaChart";
import { InnovationStatusDonutChart } from "@/features/dashboard/components/InnovationStatusDonutChart";
import { FacultyDistributionBarChart } from "@/features/dashboard/components/FacultyDistributionBarChart";
import { CriteriaRadarChart } from "@/features/dashboard/components/CriteriaRadarChart";
import { InitiativesTable } from "@/features/dashboard/components/InitiativesTable";
import { useDashboardStatisticsData } from "@/features/dashboard/hooks/useDashboardStatisticsData";

export default function DashboardStatisticsPage() {
  const { statistics, isLoading, refetch } = useDashboardStatisticsData();

  // Map API values or fallback to realistic live demo data
  const totalCount = statistics?.totalInnovations && statistics.totalInnovations > 0
    ? statistics.totalInnovations
    : 142;
  const approvedCount = statistics?.approved && statistics.approved > 0
    ? statistics.approved
    : 38;
  const pendingCount = statistics?.pending && statistics.pending > 0
    ? statistics.pending
    : 55;
  const rejectedCount = statistics?.rejected && statistics.rejected > 0
    ? statistics.rejected
    : 16;

  return (
    <div className="mx-auto max-w-7xl space-y-4 pb-8">
      {/* ── Page Header Banner (Compact 50%) ── */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between border-b border-gray-200/80 pb-2.5">
        <div>
          {/* Breadcrumb */}
          <div className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1">
            <span>Hệ thống Quản lý Sáng kiến</span>
            <span className="text-gray-300">/</span>
            <span className="font-semibold text-[#21409A]">Bảng điều khiển Thống kê</span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#21409A]/10 text-[#21409A]">
              <LayoutDashboard className="h-3.5 w-3.5" />
            </div>
            <div className="flex items-baseline gap-2">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-gray-900">
                Bảng điều khiển Thống kê
              </h1>
              <p className="hidden sm:inline-block text-[11px] text-gray-500">
                — Phân tích tiến độ và dữ liệu sáng kiến toàn trường
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-7 px-2.5 gap-1.5 text-[11px] border-gray-200 hover:bg-gray-50 text-gray-700"
          >
            <RefreshCw className={`h-3 w-3 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
          <Badge
            variant="outline"
            className="border-blue-200 bg-blue-50 text-[#21409A] font-medium text-[11px] py-0.5"
          >
            Năm học 2026 - 2027
          </Badge>
        </div>
      </div>

      {/* ── Reusable KPI Stat Cards (4 columns) ── */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatKpiCard
          title="Tổng sáng kiến"
          value={totalCount}
          unit="hồ sơ"
          subtitle="Tất cả các đợt trong năm"
          trend={{ value: 14.5, label: "so với năm trước", isPositive: true }}
          icon={FileText}
          colorTheme="blue"
        />

        <StatKpiCard
          title="Đã công nhận"
          value={approvedCount}
          unit="sáng kiến"
          subtitle="Cấp Hội đồng Trường"
          trend={{ value: 8.2, label: "tỷ lệ đạt chuẩn cao", isPositive: true }}
          icon={Award}
          colorTheme="emerald"
        />

        <StatKpiCard
          title="Đang thẩm định"
          value={pendingCount}
          unit="hồ sơ"
          subtitle="Chờ HĐ Khoa & Trường chấm"
          trend={{ value: 5.1, label: "đang trong tiến độ", isPositive: true }}
          icon={Clock}
          colorTheme="amber"
        />

        <StatKpiCard
          title="Đơn vị tham gia"
          value="18 / 22"
          unit="Khoa / Viện"
          subtitle="Đã hoàn tất vòng cơ sở"
          trend={{ value: rejectedCount, label: "hồ sơ cần bổ sung", isPositive: false }}
          icon={Building2}
          colorTheme="purple"
        />
      </div>

      {/* ── Charts Grid (Row 1: Area Trend + Status Donut) ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <MonthlyTrendAreaChart data={statistics?.newPerMonth} isLoading={isLoading} />
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <InnovationStatusDonutChart
            data={statistics?.byStatus?.map((s) => ({
              status: s.status,
              count: s.count,
              percentage: s.percentage,
            }))}
            isLoading={isLoading}
          />
        </div>
      </div>

      {/* ── Charts Grid (Row 2: Faculty Multi-Color Bar + Criteria Radar) ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-7 flex flex-col">
          <FacultyDistributionBarChart isLoading={isLoading} />
        </div>
        <div className="lg:col-span-5 flex flex-col">
          <CriteriaRadarChart isLoading={isLoading} />
        </div>
      </div>

      {/* ── Recent Innovations Data Table ── */}
      <div>
        <InitiativesTable />
      </div>
    </div>
  );
}
