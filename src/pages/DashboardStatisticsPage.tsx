import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { DashboardStatsList } from "@/features/dashboard/components/DashboardStatsList";
import { InitiativesTable } from "@/features/dashboard/components/InitiativesTable";
import { useDashboardStatisticsData } from "@/features/dashboard/hooks/useDashboardStatisticsData";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  SUBMITTED: "Đã nộp",
  PENDING_KHOA_REVIEW: "Chờ HĐ Khoa",
  KHOA_APPROVED: "HĐ Khoa duyệt",
  KHOA_REJECTED: "HĐ Khoa từ chối",
  PENDING_TRUONG_REVIEW: "Chờ HĐ Trường",
  TRUONG_APPROVED: "HĐ Trường duyệt",
  TRUONG_REJECTED: "HĐ Trường từ chối",
  FINAL_APPROVED: "Phê duyệt cuối",
};

const STATUS_COLORS: Record<string, string> = {
  DRAFT: "#9CA3AF",
  SUBMITTED: "#3B82F6",
  PENDING_KHOA_REVIEW: "#F59E0B",
  KHOA_APPROVED: "#10B981",
  KHOA_REJECTED: "#EF4444",
  PENDING_TRUONG_REVIEW: "#8B5CF6",
  TRUONG_APPROVED: "#06B6D4",
  TRUONG_REJECTED: "#DC2626",
  FINAL_APPROVED: "#21409A",
};

function DashboardStatisticsPage() {
  const { statistics, isLoading } = useDashboardStatisticsData();

  const pieData =
    statistics?.byStatus.map((item) => ({
      name: STATUS_LABELS[item.status] || item.status,
      value: item.count,
      percentage: item.percentage,
      color: STATUS_COLORS[item.status] || "#6B7280",
    })) ?? [];

  const barData =
    statistics?.newPerMonth.map((item) => ({
      month: item.month,
      count: item.count,
    })) ?? [];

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
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Donut Chart: Phân bố trạng thái */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">Phân bố trạng thái</CardTitle>
            <CardDescription>Tỷ lệ sáng kiến theo từng trạng thái</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {isLoading ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                Đang tải biểu đồ...
              </div>
            ) : pieData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                Không có dữ liệu
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(value: any, name: any, entry: any) => [
                      `${value ?? 0} sáng kiến (${entry?.payload?.percentage ?? 0}%)`,
                      name,
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: "12px", paddingTop: "8px" }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        {/* Bar Chart: Xu hướng theo tháng */}
        <Card className="border-gray-200 shadow-sm">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold text-gray-800">Xu hướng theo tháng</CardTitle>
            <CardDescription>Số lượng sáng kiến mới mỗi tháng</CardDescription>
          </CardHeader>
          <CardContent className="h-72">
            {isLoading ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                Đang tải biểu đồ...
              </div>
            ) : barData.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-gray-400">
                Không có dữ liệu
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                  <XAxis dataKey="month" tickLine={false} tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <YAxis allowDecimals={false} tickLine={false} tick={{ fontSize: 12, fill: "#6B7280" }} />
                  <Tooltip formatter={(val: any) => [`${val ?? 0} sáng kiến`, "Số lượng"]} />
                  <Bar dataKey="count" fill="#21409A" radius={[4, 4, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <InitiativesTable />
    </div>
  );
}

export default DashboardStatisticsPage;
