import { ResponsiveContainer, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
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
    <Card className="h-full flex flex-col justify-between rounded-xl border border-gray-200/80 bg-white shadow-2xs transition-all duration-300 hover:shadow-md">
      <CardHeader className="p-4 pb-2 border-b border-gray-100 flex flex-row items-center justify-between shrink-0">
        <div>
          <CardTitle className="text-sm font-bold text-gray-900 flex items-center gap-2">
            <Award className="h-4 w-4 text-[#21409A]" />
            Chất lượng Thẩm định theo Tiêu chí
          </CardTitle>
          <CardDescription className="text-xs text-gray-500 mt-0.5">
            Điểm trung bình các hồ sơ theo thang điểm 100 quy chuẩn
          </CardDescription>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-blue-700">
            <span className="h-2.5 w-2.5 rounded-full bg-[#21409A]" />
            <span>Điểm thực tế</span>
          </div>
          <div className="flex items-center gap-1.5 font-medium text-emerald-700">
            <span className="h-2.5 w-2.5 rounded-full bg-[#10B981]" />
            <span>Chuẩn kỳ vọng</span>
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
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={chartData}>
                <PolarGrid stroke="#E5E7EB" />
                <PolarAngleAxis
                  dataKey="subject"
                  tick={{ fontSize: 11, fill: "#4B5563", fontWeight: 500 }}
                />
                <PolarRadiusAxis
                  angle={30}
                  domain={[0, 40]}
                  tick={{ fontSize: 10, fill: "#9CA3AF" }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0].payload as RadarDataPoint;
                      return (
                        <div className="rounded-lg border border-gray-200 bg-white/95 backdrop-blur-xs p-2.5 shadow-lg text-xs space-y-1">
                          <p className="font-bold text-gray-900 border-b pb-1">
                            {item.subject}
                          </p>
                          <div className="flex items-center justify-between gap-4 text-blue-700">
                            <span>Điểm trung bình:</span>
                            <span className="font-bold">{item.score} / {item.fullMark}</span>
                          </div>
                          <div className="flex items-center justify-between gap-4 text-emerald-700">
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
                  fillOpacity={0.35}
                  isAnimationActive={true}
                  animationDuration={1200}
                />
                <Radar
                  name="Chuẩn kỳ vọng"
                  dataKey="benchmark"
                  stroke="#10B981"
                  fill="#10B981"
                  fillOpacity={0.15}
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
