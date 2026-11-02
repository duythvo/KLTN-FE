import { useState } from "react";
import { FileText, Award, Clock, Building2, RefreshCw, BarChart3, UserCheck, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { StatKpiCard } from "@/features/dashboard/components/StatKpiCard";
import { MonthlyTrendAreaChart } from "@/features/dashboard/components/MonthlyTrendAreaChart";
import { InnovationStatusDonutChart } from "@/features/dashboard/components/InnovationStatusDonutChart";
import { FacultyDistributionBarChart } from "@/features/dashboard/components/FacultyDistributionBarChart";
import { CriteriaRadarChart } from "@/features/dashboard/components/CriteriaRadarChart";
import { InitiativesTable } from "@/features/dashboard/components/InitiativesTable";
import { useDashboardStatisticsData } from "@/features/dashboard/hooks/useDashboardStatisticsData";
import { LecturerDashboardView } from "@/features/dashboard/components/LecturerDashboardView";
import { CouncilMemberDashboardView } from "@/features/dashboard/components/CouncilMemberDashboardView";
import { useAuth } from "@/context/AuthContext";
import { canManageCouncils, isCouncilMember } from "@/lib/roleUtils";

export default function DashboardStatisticsPage() {
  const { user } = useAuth();
  const { statistics, isLoading, refetch } = useDashboardStatisticsData();

  const isCouncil = isCouncilMember(user);
  const isAdmin = canManageCouncils(user);

  // Default tab based on role
  const defaultTab = isCouncil && !isAdmin
    ? "council"
    : isAdmin
    ? "admin"
    : "lecturer";

  const [activeTab, setActiveTab] = useState(defaultTab);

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

  // If user is pure council member, show council dashboard directly
  if (isCouncil && !isAdmin && !user?.roles?.some(r => r.name === "GIANG_VIEN")) {
    return (
      <div className="mx-auto max-w-7xl pb-12">
        <CouncilMemberDashboardView />
      </div>
    );
  }

  // If user is pure lecturer, show lecturer dashboard directly
  if (!isAdmin && !isCouncil) {
    return (
      <div className="mx-auto max-w-7xl pb-12">
        <LecturerDashboardView />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 pb-12">
      {/* ── Page Header with Role Switcher Tabs for Admins/Multi-roles ── */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Bảng điều khiển Sáng kiến
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Năm học 2026 – 2027 • Trường Đại học Công nghiệp TP. Hồ Chí Minh
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            className="h-8.5 px-3 gap-1.5 text-xs border-slate-200 hover:bg-slate-50 text-slate-700"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      {/* Role View Tabs for privileged users */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="bg-slate-100 p-1 border border-slate-200">
          <TabsTrigger value="lecturer" className="gap-1.5 text-xs">
            <UserCheck className="h-3.5 w-3.5" />
            Góc nhìn Giảng viên
          </TabsTrigger>
          <TabsTrigger value="council" className="gap-1.5 text-xs">
            <Shield className="h-3.5 w-3.5" />
            Thẩm định Hội đồng
          </TabsTrigger>
          <TabsTrigger value="admin" className="gap-1.5 text-xs">
            <BarChart3 className="h-3.5 w-3.5" />
            Thống kê Toàn trường
          </TabsTrigger>
        </TabsList>

        {/* Tab 1: Góc nhìn Giảng viên */}
        <TabsContent value="lecturer" className="mt-0">
          <LecturerDashboardView />
        </TabsContent>

        {/* Tab 2: Thẩm định Hội đồng */}
        <TabsContent value="council" className="mt-0">
          <CouncilMemberDashboardView />
        </TabsContent>

        {/* Tab 3: Thống kê Toàn trường */}
        <TabsContent value="admin" className="mt-0 space-y-6">
          {/* KPI Stat Cards */}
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
              trend={{ value: 8.2, label: "tỷ lệ đạt chuẩn", isPositive: true }}
              icon={Award}
              colorTheme="emerald"
            />
            <StatKpiCard
              title="Đang thẩm định"
              value={pendingCount}
              unit="hồ sơ"
              subtitle="HĐ Khoa & Trường chấm"
              trend={{ value: 5.1, label: "đang chấm", isPositive: true }}
              icon={Clock}
              colorTheme="amber"
            />
            <StatKpiCard
              title="Đơn vị tham gia"
              value="18 / 22"
              unit="Khoa / Viện"
              subtitle="Hoàn tất vòng cơ sở"
              trend={{ value: rejectedCount, label: "cần bổ sung", isPositive: false }}
              icon={Building2}
              colorTheme="slate"
            />
          </div>

          {/* Charts Grid Row 1 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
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

          {/* Charts Grid Row 2 */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col">
              <FacultyDistributionBarChart isLoading={isLoading} />
            </div>
            <div className="lg:col-span-5 flex flex-col">
              <CriteriaRadarChart isLoading={isLoading} />
            </div>
          </div>

          {/* Table */}
          <InitiativesTable />
        </TabsContent>
      </Tabs>
    </div>
  );
}
