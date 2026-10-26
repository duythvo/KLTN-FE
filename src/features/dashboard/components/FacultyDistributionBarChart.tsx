import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Cell } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Building2 } from "lucide-react";

export interface FacultyDataPoint {
  faculty: string;
  count: number;
  approved: number;
  color: string;
}

const DEFAULT_FACULTY_DATA: FacultyDataPoint[] = [
  { faculty: "CNTT", count: 42, approved: 35, color: "#21409A" },
  { faculty: "Cơ khí", count: 34, approved: 28, color: "#0284C7" },
  { faculty: "Điện - ĐT", count: 31, approved: 25, color: "#06B6D4" },
  { faculty: "CN Hóa học", count: 26, approved: 22, color: "#10B981" },
  { faculty: "QT Kinh doanh", count: 23, approved: 17, color: "#F59E0B" },
  { faculty: "Ngoại ngữ", count: 18, approved: 14, color: "#8B5CF6" },
  { faculty: "Viện KHCN-MT", count: 15, approved: 13, color: "#EC4899" },
];

interface FacultyDistributionBarChartProps {
  data?: FacultyDataPoint[];
  isLoading?: boolean;
}

export function FacultyDistributionBarChart({ data, isLoading }: FacultyDistributionBarChartProps) {
  const chartData = data && data.length > 0 ? data : DEFAULT_FACULTY_DATA;

  return (
    <Card className="h-full flex flex-col justify-between rounded-xl border border-gray-200/80 bg-white shadow-2xs transition-all duration-300 hover:shadow-md">
      <CardHeader className="p-4 pb-2 border-b border-gray-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#21409A]" />
            Sáng kiến theo Đơn vị / Khoa / Viện
          </CardTitle>
          <CardDescription className="text-xs text-gray-500 mt-0.5">
            Top các đơn vị có số lượng hồ sơ tham gia tích cực nhất
          </CardDescription>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-2 flex-1 flex flex-col justify-center">
        {isLoading ? (
          <div className="flex h-52 items-center justify-center text-xs text-gray-400 animate-pulse">
            Đang tải dữ liệu biểu đồ...
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis
                  dataKey="faculty"
                  tickLine={false}
                  axisLine={{ stroke: "#E5E7EB" }}
                  tick={{ fontSize: 11, fill: "#6B7280" }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={{ stroke: "#E5E7EB" }}
                  tick={{ fontSize: 11, fill: "#6B7280" }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload as FacultyDataPoint;
                      return (
                        <div className="rounded-lg border border-gray-200 bg-white/95 backdrop-blur-xs p-3 shadow-lg text-xs space-y-1">
                          <p className="font-bold text-gray-900 border-b pb-1">
                            {item.faculty}
                          </p>
                          <div className="flex items-center justify-between gap-4 text-gray-600">
                            <span>Tổng hồ sơ nộp:</span>
                            <span className="font-bold text-gray-900">{item.count}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-emerald-700">
                            <span>Đã duyệt thông qua:</span>
                            <span className="font-bold">{item.approved}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-blue-600 text-[11px] pt-0.5">
                            <span>Tỷ lệ đạt chuẩn:</span>
                            <span className="font-semibold">
                              {Math.round((item.approved / item.count) * 100)}%
                            </span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  barSize={32}
                  isAnimationActive={true}
                  animationDuration={1200}
                >
                  {chartData.map((entry, index) => (
                    <Cell
                      key={`bar-cell-${index}`}
                      fill={entry.color}
                      className="transition-all duration-300 hover:opacity-80 cursor-pointer"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
