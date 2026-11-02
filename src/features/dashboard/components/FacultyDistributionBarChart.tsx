import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Building2 } from "lucide-react";

export interface FacultyDataPoint {
  faculty: string;
  count: number;
  approved: number;
  color: string;
}

const DEFAULT_FACULTY_DATA: FacultyDataPoint[] = [
  { faculty: "CNTT", count: 42, approved: 35, color: "#21409A" },
  { faculty: "Cơ khí", count: 34, approved: 28, color: "#21409A" },
  { faculty: "Điện - ĐT", count: 31, approved: 25, color: "#21409A" },
  { faculty: "CN Hóa học", count: 26, approved: 22, color: "#21409A" },
  { faculty: "QT Kinh doanh", count: 23, approved: 17, color: "#21409A" },
  { faculty: "Ngoại ngữ", count: 18, approved: 14, color: "#21409A" },
  { faculty: "Viện KHCN-MT", count: 15, approved: 13, color: "#21409A" },
];

interface FacultyDistributionBarChartProps {
  data?: FacultyDataPoint[];
  isLoading?: boolean;
}

export function FacultyDistributionBarChart({ data, isLoading }: FacultyDistributionBarChartProps) {
  const chartData = data && data.length > 0 ? data : DEFAULT_FACULTY_DATA;

  return (
    <Card className="h-full flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-[#21409A]" />
            Sáng kiến theo Đơn vị / Khoa / Viện
          </CardTitle>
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
              <BarChart data={chartData} margin={{ top: 15, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                <XAxis
                  dataKey="faculty"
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
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload as FacultyDataPoint;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white p-3 shadow-md text-xs space-y-1">
                          <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
                            {item.faculty}
                          </p>
                          <div className="flex items-center justify-between gap-4 text-slate-600">
                            <span>Tổng hồ sơ nộp:</span>
                            <span className="font-semibold text-slate-900">{item.count}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-emerald-800">
                            <span>Đã duyệt thông qua:</span>
                            <span className="font-semibold">{item.approved}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-[#21409A] text-[11px] pt-0.5">
                            <span>Tỷ lệ đạt chuẩn:</span>
                            <span className="font-medium">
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
                  fill="#21409A"
                  radius={[4, 4, 0, 0]}
                  barSize={28}
                  className="hover:opacity-85 transition-opacity"
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
