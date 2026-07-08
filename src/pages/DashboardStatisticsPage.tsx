import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DashboardStatsList } from "@/features/dashboard/components/DashboardStatsList";
import { InitiativesTable } from "@/features/dashboard/components/InitiativesTable";

function DashboardStatisticsPage() {
  return (
    <div className="flex flex-col gap-6 p-6">
      {/* Heading */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="mt-1 text-sm text-gray-500">Tổng quan về tình trạng sáng kiến trong hệ thống</p>
      </div>

      {/* Stat cards */}
      <DashboardStatsList />

      {/* Charts */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">Phân bố trạng thái</CardTitle>
            <CardDescription>Tỷ lệ sáng kiến theo từng trạng thái</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-center justify-center text-sm text-gray-300">
              Biểu đồ donut (sắp ra mắt)
            </div>
          </CardContent>
        </Card>

        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">Xu hướng theo tháng</CardTitle>
            <CardDescription>Số lượng sáng kiến mới mỗi tháng</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex h-48 items-center justify-center text-sm text-gray-300">
              Biểu đồ cột (sắp ra mắt)
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <InitiativesTable />
    </div>
  );
}

export default DashboardStatisticsPage;
