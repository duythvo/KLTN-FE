import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Award } from "lucide-react";

export interface RadarDataPoint {
  subject: string;
  score: number;
  benchmark: number;
  fullMark: number;
}

const DEFAULT_RADAR_DATA: RadarDataPoint[] = [
  { subject: "Tính mới (30đ)", score: 26.5, benchmark: 24, fullMark: 30 },
  { subject: "Tính khả thi (30đ)", score: 27.2, benchmark: 25, fullMark: 30 },
  { subject: "Tính hiệu quả (40đ)", score: 36.8, benchmark: 32, fullMark: 40 },
  { subject: "Khả năng nhân rộng", score: 25.4, benchmark: 22, fullMark: 30 },
  { subject: "Hồ sơ minh chứng", score: 28.5, benchmark: 26, fullMark: 30 },
];

interface CriteriaRadarChartProps {
  data?: RadarDataPoint[];
  isLoading?: boolean;
}

export function CriteriaRadarChart({ data, isLoading }: CriteriaRadarChartProps) {
  const chartData = data && data.length > 0 ? data : DEFAULT_RADAR_DATA;

  return (
    <Card className="h-full flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white shadow-2xs">
      <CardHeader className="p-4 border-b border-slate-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-[#21409A]" />
            Chất lượng Thẩm định theo Tiêu chí
          </CardTitle>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-[#21409A]">
            <span className="h-2 w-2 rounded-full bg-[#21409A]" />
            <span>Điểm thực tế</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-[#75C7A3]" />
            <span>Chuẩn kỳ vọng</span>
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
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={chartData}>
                <PolarGrid stroke="#E2E8F0" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fontSize: 11, fill: "#475569", fontWeight: 500 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 40]}
                  tick={{ fontSize: 10, fill: "#94A3B8" }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload as RadarDataPoint;
                      return (
                        <div className="rounded-lg border border-slate-200 bg-white p-2.5 shadow-md text-xs space-y-1">
                          <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">
                            {item.subject}
                          </p>
                          <div className="flex items-center justify-between gap-4 text-[#21409A]">
                            <span>Điểm trung bình:</span>
                            <span className="font-semibold">{item.score} / {item.fullMark}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-emerald-800">
                            <span>Mục tiêu chuẩn:</span>
                            <span className="font-semibold">{item.benchmark} / {item.fullMark}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Radar
                  name="Điểm thực tế"
                  dataKey="score"
                  stroke="#21409A"
                  fill="#21409A"
                  fillOpacity={0.25}
                  isAnimationActive={true}
                  animationDuration={1200}
                />
                <Radar
                  name="Chuẩn kỳ vọng"
                  dataKey="benchmark"
                  stroke="#75C7A3"
                  fill="#75C7A3"
                  fillOpacity={0.2}
                  isAnimationActive={true}
                  animationDuration={1500}
                />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
