import { useEffect, useMemo, useState } from "react";
import { COUNCIL_RESULT } from "@/constants/labels";
import { motion, useReducedMotion } from "motion/react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { InnovationStatisticsResult } from "@/services/innovation.types";
import { DonutChart } from "./DonutChart";

type Faculty = InnovationStatisticsResult["faculties"][number];
type Stage = InnovationStatisticsResult["stages"][number];

/** Màu trạng thái — đã kiểm tra cho người mù màu (CVD ΔE ≥ 8); màu hổ phách luôn đi kèm nhãn chữ. */
export const STAGE_COLORS: Record<string, string> = {
  khoa: "#E0A100",
  truong: "#0284C7",
  "truong-approved": "#7C3AED",
  recognized: "#059669",
  "khoa-rejected": "#DC2626",
  "truong-rejected": "#9F1239",
};
const RESULT_SERIES = [
  { key: "passed", name: COUNCIL_RESULT.PASSED, color: "#21409A" },
  { key: "pending", name: COUNCIL_RESULT.PENDING, color: "#E0A100" },
  { key: "rejected", name: COUNCIL_RESULT.FAILED, color: "#DC2626" },
] as const;

const EASE = [0.22, 1, 0.36, 1] as const;
const AXIS_TICK = { fontSize: 12, fill: "#64748b" };
const GRID = "#e2e8f0";
const tooltipStyle = {
  contentStyle: { borderRadius: 8, borderColor: "#e2e8f0", boxShadow: "0 4px 12px rgb(15 23 42 / 0.08)", fontSize: 13 },
  labelStyle: { color: "#0f172a", fontWeight: 600 },
  itemStyle: { color: "#334155" },
};

/** Hiệu ứng xuất hiện so le theo vị trí `index` cho các khối trên trang thống kê. */
export function Reveal({
  index,
  className,
  children,
}: {
  index: number;
  className?: string;
  children: React.ReactNode;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.25 + index * 0.1, ease: EASE }}
    >
      {children}
    </motion.div>
  );
}

function useNarrow(query = "(max-width: 640px)") {
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setNarrow(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [query]);
  return narrow;
}

function monthLabel(month: string) {
  const [year, value] = month.split("-");
  return value && year ? `T${Number(value)}/${year.slice(2)}` : month;
}

/**
 * Hồ sơ nộp theo tháng + hồ sơ chấm điểm theo bước; toàn trường thêm kết quả theo khoa
 * ({@code showFaculties} — QTV khoa chỉ có một khoa nên không vẽ).
 */
export function InnovationDashboardCharts({
  data,
  onFaculty,
  onStage,
  showFaculties = true,
}: {
  data: InnovationStatisticsResult;
  onFaculty: (row: Faculty) => void;
  onStage: (row: Stage) => void;
  showFaculties?: boolean;
}) {
  const faculties = useMemo(
    () =>
      [...(data.faculties ?? [])].sort(
        (a, b) => b.passed + b.pending + b.rejected - (a.passed + a.pending + a.rejected),
      ),
    [data.faculties],
  );
  const stages = data.stages ?? [];
  const narrow = useNarrow();
  const months = useMemo(
    () => (data.newPerMonth ?? []).map((row) => ({ ...row, label: monthLabel(row.month) })),
    [data.newPerMonth],
  );
  const hasMonths = months.some((row) => row.count > 0);
  // Ở màn xl thẻ chỉ rộng một phần ba, nên luôn rút gọn tên; tooltip và bảng vẫn hiện tên đầy đủ.
  const shortName = (name: string) => name.replace(/^Khoa\s+/, "").replace(/^Công nghệ\s+/, "CN ");
  // Nhãn trục một dòng: độ rộng trục theo tên dài nhất (~7px mỗi ký tự ở cỡ 12px).
  const yWidth = Math.min(
    narrow ? 140 : 320,
    Math.max(80, ...faculties.map((row) => shortName(row.name).length * 7 + 12)),
  );

  return (
    <div className={showFaculties ? "grid gap-5 xl:grid-cols-3" : "grid gap-5 lg:grid-cols-2"}>
      <Reveal index={0}>
        <Card className="h-full border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">Hồ sơ nộp theo tháng</CardTitle>
          </CardHeader>
          <CardContent>
            {hasMonths ? (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={months} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
                    <Tooltip
                      {...tooltipStyle}
                      cursor={{ stroke: "#94a3b8", strokeWidth: 1 }}
                      formatter={(value) => [value, "Hồ sơ nộp"]}
                    />
                    <Area
                      type="monotone"
                      dataKey="count"
                      name="Hồ sơ nộp"
                      stroke="#21409A"
                      strokeWidth={2}
                      fill="#21409A"
                      fillOpacity={0.1}
                      dot={false}
                      activeDot={{ r: 5, stroke: "#fff", strokeWidth: 2, fill: "#21409A" }}
                      isAnimationActive
                      animationBegin={300}
                      animationDuration={1100}
                      animationEasing="ease-out"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p role="status" className="py-20 text-center text-sm text-slate-500">
                Chưa có hồ sơ nộp trong 12 tháng gần đây.
              </p>
            )}
          </CardContent>
        </Card>
      </Reveal>

      <Reveal index={1}>
        <StagePipeline stages={stages} onStage={onStage} />
      </Reveal>

      {showFaculties && (
        <Reveal index={2}>
          <Card className="h-full border-slate-200 shadow-2xs">
            <CardHeader className="pb-2">
              <CardTitle className="text-base font-semibold">Kết quả đánh giá theo khoa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {faculties.length ? (
                <>
                  <div style={{ height: Math.max(220, faculties.length * 34 + 60) }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={faculties}
                        layout="vertical"
                        margin={{ top: 4, right: 16, left: 0, bottom: 0 }}
                        barCategoryGap={10}
                      >
                        <CartesianGrid horizontal={false} stroke={GRID} />
                        <XAxis
                          type="number"
                          allowDecimals={false}
                          tick={AXIS_TICK}
                          tickLine={false}
                          axisLine={{ stroke: GRID }}
                        />
                        <YAxis
                          type="category"
                          dataKey="name"
                          width={yWidth}
                          tickLine={false}
                          axisLine={false}
                          tick={({
                            x,
                            y,
                            payload,
                          }: {
                            x: number | string;
                            y: number | string;
                            payload: { value: string };
                          }) => (
                            <text x={x} y={y} dy={4} textAnchor="end" fontSize={12} fill="#334155">
                              {shortName(payload.value)}
                            </text>
                          )}
                        />
                        <Tooltip {...tooltipStyle} cursor={{ fill: "#21409A", fillOpacity: 0.05 }} />
                        <Legend
                          itemSorter={null}
                          iconType="circle"
                          iconSize={8}
                          wrapperStyle={{ fontSize: 13, color: "#334155", paddingTop: 8 }}
                        />
                        {RESULT_SERIES.map((series, index) => (
                          <Bar
                            key={series.key}
                            dataKey={series.key}
                            name={series.name}
                            stackId="result"
                            fill={series.color}
                            stroke="#fff"
                            strokeWidth={2}
                            maxBarSize={24}
                            cursor="pointer"
                            onClick={(entry) => onFaculty(entry.payload as Faculty)}
                            radius={index === RESULT_SERIES.length - 1 ? [0, 4, 4, 0] : 0}
                            isAnimationActive
                            animationBegin={450 + index * 180}
                            animationDuration={800}
                            animationEasing="ease-out"
                          />
                        ))}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  {faculties.some((row) => row.provisional) && (
                    <p className="text-xs text-slate-500">Khoa có hội đồng chưa đóng hiển thị kết quả tạm tính.</p>
                  )}
                  <details className="text-sm">
                    <summary className="cursor-pointer font-medium text-[#21409A]">Xem bảng số liệu</summary>
                    <Table className="mt-3">
                      <TableHeader>
                        <TableRow>
                          <TableHead>Khoa</TableHead>
                          {RESULT_SERIES.map((series) => (
                            <TableHead key={series.key} className="text-right">
                              {series.name}
                            </TableHead>
                          ))}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {faculties.map((row) => (
                          <TableRow key={row.id} className="cursor-pointer" onClick={() => onFaculty(row)}>
                            <TableCell className="font-medium text-[#21409A]">
                              {row.name}
                              {row.provisional ? " (tạm tính)" : ""}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">{row.passed}</TableCell>
                            <TableCell className="text-right tabular-nums">{row.pending}</TableCell>
                            <TableCell className="text-right tabular-nums">{row.rejected}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </details>
                </>
              ) : (
                <p role="status" className="py-16 text-center text-sm text-slate-500">
                  Chưa có dữ liệu đánh giá theo khoa.
                </p>
              )}
            </CardContent>
          </Card>
        </Reveal>
      )}
    </div>
  );
}

/** Vành khuyên: tỉ lệ các bài có chấm điểm theo từng bước xử lý. */
function StagePipeline({ stages, onStage }: { stages: Stage[]; onStage: (row: Stage) => void }) {
  return (
    <Card className="h-full border-slate-200 shadow-2xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold">Hồ sơ chấm điểm theo bước</CardTitle>
      </CardHeader>
      <CardContent>
        <DonutChart
          items={stages.map((row) => ({
            key: row.key,
            label: row.label,
            count: row.count,
            color: STAGE_COLORS[row.key] ?? "#21409A",
          }))}
          centerLabel="hồ sơ chấm điểm"
          emptyText="Chưa có hồ sơ chấm điểm đã nộp."
          onSelect={(key) => {
            const row = stages.find((r) => r.key === key);
            if (row) onStage(row);
          }}
        />
      </CardContent>
    </Card>
  );
}
