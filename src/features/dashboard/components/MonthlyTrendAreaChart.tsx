import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { TrendingUp } from "lucide-react";

export interface MonthlyDataPoint {
  month: string;
  submitted: number;
  approved: number;
}

const DEFAULT_MOCK_MONTHLY_DATA: MonthlyDataPoint[] = [
  { month: "Th 09", submitted: 18, approved: 12 },
  { month: "Th 10", submitted: 28, approved: 20 },
  { month: "Th 11", submitted: 42, approved: 30 },
  { month: "Th 12", submitted: 35, approved: 26 },
  { month: "Th 01", submitted: 22, approved: 18 },
  { month: "Th 02", submitted: 16, approved: 14 },
  { month: "Th 03", submitted: 38, approved: 29 },
  { month: "Th 04", submitted: 48, approved: 36 },
  { month: "Th 05", submitted: 54, approved: 44 },
  { month: "Th 06", submitted: 32, approved: 28 },
];

interface MonthlyTrendAreaChartProps {
  data?: Array<{ month: string; count: number }>;
  isLoading?: boolean;
}

export function MonthlyTrendAreaChart({ data, isLoading }: MonthlyTrendAreaChartProps) {
  // Map or merge with mock data
  const chartData = data && data.length > 0 && data.some((d) => d.count > 0)
    ? data.map((d) => ({
        month: d.month,
        submitted: d.count,
        approved: Math.round(d.count * 0.72),
      }))
    : DEFAULT_MOCK_MONTHLY_DATA;

  return (
    <Card className="h-full flex flex-col justify-between rounded-xl border border-gray-200/80 bg-white shadow-2xs transition-all duration-300 hover:shadow-md">
      <CardHeader className="p-4 pb-2 border-b border-gray-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#21409A]" />
            Xu hướng Tiếp nhận & Phê duyệt Sáng kiến
          </CardTitle>
          <CardDescription className="text-xs text-gray-500 mt-0.5">
            Biến động số lượng hồ sơ nộp và tỷ lệ đạt chuẩn theo các tháng
          </CardDescription>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-gray-700">
            <span className="h-2.5 w-2.5 rounded-full bg-[#21409A]" />
            <span>Hồ sơ nộp</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-gray-700">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            <span>Đã phê duyệt</span>
          </div>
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
              <AreaChart data={chartData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradientSubmitted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#21409A" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#21409A" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradientApproved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis
                  dataKey="month"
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
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-lg border border-gray-200 bg-white/95 backdrop-blur-xs p-3 shadow-lg text-xs space-y-1.5">
                          <p className="font-bold text-gray-900 border-b pb-1">
                            Tháng: {label}
                          </p>
                          {payload.map((entry, idx) => (
                            <div key={idx} className="flex items-center justify-between gap-4">
                              <span
                                className="flex items-center gap-1.5 font-medium"
                                style={{ color: entry.color }}
                              >
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: entry.color }}
                                />
                                {entry.name === "submitted" ? "Hồ sơ nộp:" : "Đã duyệt:"}
                              </span>
                              <span className="font-bold text-gray-900">{entry.value}</span>
                            </div>
                          ))}
                        </div>
                      );
                    }
                    return null;
                  }}
                />

                <Area
                  type="monotone"
                  dataKey="submitted"
                  name="submitted"
                  stroke="#21409A"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientSubmitted)"
                  isAnimationActive={true}
                  animationDuration={1300}
                />
                <Area
                  type="monotone"
                  dataKey="approved"
                  name="approved"
                  stroke="#10B981"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#gradientApproved)"
                  isAnimationActive={true}
                  animationDuration={1500}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
