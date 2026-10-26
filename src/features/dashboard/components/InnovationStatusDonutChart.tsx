import { useMemo } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { PieChart as PieIcon } from "lucide-react";

export interface StatusSlice {
  name: string;
  value: number;
  percentage?: number;
  color: string;
}

const DEFAULT_MOCK_STATUS_DATA: StatusSlice[] = [
  { name: "Đã công nhận cấp Trường", value: 38, color: "#21409A" },
  { name: "HĐ Khoa đã thông qua", value: 46, color: "#10B981" },
  { name: "Chờ HĐ Trường chấm", value: 24, color: "#0284C7" },
  { name: "Chờ HĐ Khoa thẩm định", value: 31, color: "#F59E0B" },
  { name: "Bản nháp đang soạn", value: 19, color: "#8B5CF6" },
  { name: "Cần bổ sung / Sửa đổi", value: 12, color: "#EC4899" },
  { name: "Không đạt yêu cầu", value: 7, color: "#EF4444" },
];

interface InnovationStatusDonutChartProps {
  data?: Array<{ status: string; count: number; percentage?: number; color?: string }>;
  isLoading?: boolean;
}

export function InnovationStatusDonutChart({ data, isLoading }: InnovationStatusDonutChartProps) {
  const chartData: StatusSlice[] = useMemo(() => {
    if (data && data.length > 0 && data.some((d) => d.count > 0)) {
      const colors = ["#21409A", "#10B981", "#0284C7", "#F59E0B", "#8B5CF6", "#EC4899", "#EF4444", "#14B8A6"];
      return data.map((item, idx) => ({
        name: item.status,
        value: item.count,
        percentage: item.percentage,
        color: item.color || colors[idx % colors.length],
      }));
    }
    return DEFAULT_MOCK_STATUS_DATA;
  }, [data]);

  const total = useMemo(() => chartData.reduce((acc, curr) => acc + curr.value, 0), [chartData]);

  return (
    <Card className="h-full flex flex-col justify-between rounded-xl border border-gray-200/80 bg-white shadow-2xs transition-all duration-300 hover:shadow-md">
      <CardHeader className="p-4 pb-2 border-b border-gray-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <PieIcon className="h-4 w-4 text-[#21409A]" />
            Phân bố Trạng thái Sáng kiến
          </CardTitle>
          <CardDescription className="text-xs text-gray-500 mt-0.5">
            Tỷ lệ hồ sơ qua các vòng xét duyệt của toàn trường
          </CardDescription>
        </div>
        <span className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-semibold text-[#21409A] border border-blue-100 whitespace-nowrap">
          Tổng: {total}
        </span>
      </CardHeader>

      <CardContent className="p-4 pt-2 flex-1 flex flex-col justify-center">
        {isLoading ? (
          <div className="flex h-52 items-center justify-center text-xs text-gray-400 animate-pulse">
            Đang tải dữ liệu biểu đồ...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Donut Chart */}
            <div className="relative h-52 md:col-span-7">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={46}
                    outerRadius={75}
                    paddingAngle={3}
                    dataKey="value"
                    isAnimationActive={true}
                    animationDuration={1200}
                    animationEasing="ease-out"
                  >
                    {chartData.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={entry.color}
                        stroke="#FFFFFF"
                        strokeWidth={2}
                        className="transition-all duration-300 hover:opacity-80 cursor-pointer"
                      />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (active && payload && payload.length) {
                        const item = payload[0].payload as StatusSlice;
                        const pct = item.percentage ?? Math.round((item.value / total) * 100);
                        return (
                          <div className="rounded-lg border border-gray-200 bg-white/95 backdrop-blur-xs p-2 shadow-lg text-xs">
                            <div className="flex items-center gap-1.5 font-bold text-gray-900">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.name}
                            </div>
                            <div className="mt-1 flex items-baseline justify-between gap-3 text-gray-600">
                              <span>Số lượng:</span>
                              <span className="font-bold text-gray-900">{item.value} hồ sơ</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 text-gray-500">
                              <span>Tỷ trọng:</span>
                              <span className="font-semibold text-blue-600">{pct}%</span>
                            </div>
                          </div>
                        );
                      }
                      return null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>

              {/* Center Stat */}
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-xl font-bold tracking-tight text-gray-900">{total}</span>
                <span className="text-[9px] font-medium uppercase tracking-wider text-gray-400">
                  Hồ sơ
                </span>
              </div>
            </div>

            {/* Custom Multi-Color Legend */}
            <div className="md:col-span-5 space-y-1 text-[11px]">
              {chartData.map((item, idx) => {
                const pct = item.percentage ?? Math.round((item.value / total) * 100);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-1.5 py-0.5 rounded hover:bg-gray-50 transition-colors"
                  >
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-xs"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-gray-700 font-medium">{item.name}</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 whitespace-nowrap">
                      <span className="font-bold text-gray-900">{item.value}</span>
                      <span className="text-[10px] text-gray-400 w-6 text-right">
                        {pct}%
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
