import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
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
    <Card className="h-full flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-[#21409A]" />
            Xu hướng Tiếp nhận & Phê duyệt Sáng kiến
          </CardTitle>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-[#21409A]" />
            <span>Hồ sơ nộp</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-slate-700">
            <span className="h-2 w-2 rounded-full bg-[#75C7A3]" />
            <span>Đã phê duyệt</span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-2 flex-1 flex flex-col justify-center">
        {isLoading ? (
          <div className="flex h-52 items-center justify-center text-xs text-slate-400">
            Đang tải dữ liệu biểu đồ...
          </div>
        ) : (
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 15, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradientSubmitted" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#21409A" stopOpacity={0.2} />
                    <stop offset="95%" stopColor="#21409A" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="gradientApproved" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#75C7A3" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#75C7A3" stopOpacity={0.0} />
                  </linearGradient>
                </defs>

                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="month"
                  tickLine={false}
                  axisLine={{ stroke: "#E2E8F0" }}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                />
                <YAxis
                  allowDecimals={false}
                  tickLine={false}
                  axisLine={{ stroke: "#E2E8F0" }}
                  tick={{ fontSize: 11, fill: "#64748B" }}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-md text-xs space-y-1.5">
                          <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
                            Tháng {label}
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
                  stroke="#75C7A3"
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
