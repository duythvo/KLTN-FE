import { useMemo } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PieChart as PieIcon } from "lucide-react";

export interface StatusSlice {
  name: string;
  value: number;
  percentage?: number;
  color: string;
}

const DEFAULT_MOCK_STATUS_DATA: StatusSlice[] = [
  { name: "Đã công nhận cấp Trường", value: 38, color: "#21409A" },
  { name: "HĐ Khoa đã thông qua", value: 46, color: "#75C7A3" },
  { name: "Chờ HĐ Trường chấm", value: 24, color: "#38BDF8" },
  { name: "Chờ HĐ Khoa thẩm định", value: 31, color: "#FDB924" },
  { name: "Bản nháp đang soạn", value: 19, color: "#94A3B8" },
  { name: "Cần bổ sung / Sửa đổi", value: 12, color: "#FB923C" },
  { name: "Không đạt yêu cầu", value: 7, color: "#F87171" },
];

interface InnovationStatusDonutChartProps {
  data?: Array<{ status: string; count: number; percentage?: number; color?: string }>;
  isLoading?: boolean;
}

export function InnovationStatusDonutChart({ data, isLoading }: InnovationStatusDonutChartProps) {
  const chartData: StatusSlice[] = useMemo(() => {
    if (data && data.length > 0 && data.some((d) => d.count > 0)) {
      const colors = ["#21409A", "#75C7A3", "#38BDF8", "#FDB924", "#94A3B8", "#FB923C", "#F87171"];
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
    <Card className="h-full flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <PieIcon className="h-4 w-4 text-[#21409A]" />
            Phân bố Trạng thái Sáng kiến
          </CardTitle>
        </div>
        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 whitespace-nowrap">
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
                          <div className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-md text-xs space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-slate-900 border-b border-slate-100 pb-1">
                              <span
                                className="h-2 w-2 rounded-full"
                                style={{ backgroundColor: item.color }}
                              />
                              {item.name}
                            </div>
                            <div className="mt-1 flex items-baseline justify-between gap-3 text-slate-600">
                              <span>Số lượng:</span>
                              <span className="font-semibold text-slate-900">{item.value} hồ sơ</span>
                            </div>
                            <div className="flex items-baseline justify-between gap-3 text-slate-500">
                              <span>Tỷ trọng:</span>
                              <span className="font-semibold text-[#21409A]">{pct}%</span>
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
                <span className="text-xl font-bold tracking-tight text-slate-900">{total}</span>
                <span className="text-xs text-slate-500 font-medium">
                  Hồ sơ
                </span>
              </div>
            </div>

            {/* Custom Multi-Color Legend */}
            <div className="md:col-span-5 space-y-1 text-xs">
              {chartData.map((item, idx) => {
                const pct = item.percentage ?? Math.round((item.value / total) * 100);
                return (
                  <div
                    key={idx}
                    className="flex items-center justify-between gap-2 px-1.5 py-1 rounded hover:bg-slate-50 transition-colors"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2 w-2 shrink-0 rounded-xs"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-slate-700 text-xs">{item.name}</span>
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
