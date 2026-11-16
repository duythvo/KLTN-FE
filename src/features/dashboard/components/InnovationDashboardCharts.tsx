import { useEffect, useMemo, useState } from "react";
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

type Faculty = InnovationStatisticsResult["faculties"][number];
type Stage = InnovationStatisticsResult["stages"][number];

/** Status colours — validated (CVD ΔE ≥ 8); amber always ships with a visible label. */
export const STAGE_COLORS: Record<string, string> = {
  khoa: "#E0A100",
  truong: "#0284C7",
  recognized: "#059669",
  "khoa-rejected": "#DC2626",
  "truong-rejected": "#9F1239",
};
const RESULT_SERIES = [
  { key: "passed", name: "Đạt", color: "#059669" },
  { key: "pending", name: "Chờ", color: "#E0A100" },
  { key: "rejected", name: "Từ chối", color: "#DC2626" },
] as const;

const EASE = [0.22, 1, 0.36, 1] as const;
const AXIS_TICK = { fontSize: 12, fill: "#64748b" };
const GRID = "#e2e8f0";
const tooltipStyle = {
  contentStyle: { borderRadius: 8, borderColor: "#e2e8f0", boxShadow: "0 4px 12px rgb(15 23 42 / 0.08)", fontSize: 13 },
  labelStyle: { color: "#0f172a", fontWeight: 600 },
  itemStyle: { color: "#334155" },
};

function Reveal({ index, className, children }: { index: number; className?: string; children: React.ReactNode }) {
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

export function InnovationDashboardCharts({ data, onFaculty, onStage }: {
  data: InnovationStatisticsResult; onFaculty: (row: Faculty) => void; onStage: (row: Stage) => void;
}) {
  const faculties = useMemo(
    () => [...(data.faculties ?? [])].sort((a, b) => b.passed + b.pending + b.rejected - (a.passed + a.pending + a.rejected)),
    [data.faculties]
  );
  const stages = data.stages ?? [];
  const narrow = useNarrow();
  const months = useMemo(() => (data.newPerMonth ?? []).map((row) => ({ ...row, label: monthLabel(row.month) })), [data.newPerMonth]);
  const hasMonths = months.some((row) => row.count > 0);

  return (
    <div className="grid gap-5 xl:grid-cols-5">
      <Reveal index={0} className="xl:col-span-3">
        <Card className="h-full border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">Hồ sơ nộp theo tháng</CardTitle>
          </CardHeader>
          <CardContent>
            {hasMonths ? (
              <div className="h-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={months} margin={{ top: 12, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke={GRID} />
                    <XAxis dataKey="label" tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={false} />
                    <Tooltip {...tooltipStyle} cursor={{ stroke: "#94a3b8", strokeWidth: 1 }} formatter={(value) => [value, "Hồ sơ nộp"]} />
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
              <p role="status" className="py-20 text-center text-sm text-slate-500">Chưa có hồ sơ nộp trong 12 tháng gần đây.</p>
            )}
          </CardContent>
        </Card>
      </Reveal>

      <Reveal index={1} className="xl:col-span-2">
        <StagePipeline stages={stages} onStage={onStage} />
      </Reveal>

      <Reveal index={2} className="xl:col-span-5">
        <Card className="border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">Kết quả đánh giá theo khoa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {faculties.length ? (
              <>
                <div style={{ height: Math.max(220, faculties.length * 44 + 70) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={faculties} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barCategoryGap={10}>
                      <CartesianGrid horizontal={false} stroke={GRID} />
                      <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} />
                      <YAxis type="category" dataKey="name" width={narrow ? 112 : 200} tick={{ ...AXIS_TICK, fill: "#334155" }} tickLine={false} axisLine={false}
                        tickFormatter={(name: string) => (narrow ? name.replace(/^Khoa\s+/, "").replace(/^Công nghệ\s+/, "CN ") : name)} />
                      <Tooltip {...tooltipStyle} cursor={{ fill: "#21409A", fillOpacity: 0.05 }} />
                      <Legend itemSorter={null} iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 13, color: "#334155", paddingTop: 8 }} />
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
                        {RESULT_SERIES.map((series) => <TableHead key={series.key} className="text-right">{series.name}</TableHead>)}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {faculties.map((row) => (
                        <TableRow key={row.id} className="cursor-pointer" onClick={() => onFaculty(row)}>
                          <TableCell className="font-medium text-[#21409A]">{row.name}{row.provisional ? " (tạm tính)" : ""}</TableCell>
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
              <p role="status" className="py-16 text-center text-sm text-slate-500">Chưa có dữ liệu đánh giá theo khoa.</p>
            )}
          </CardContent>
        </Card>
      </Reveal>
    </div>
  );
}

/** Tall segmented bar: part-to-whole of scored submissions across processing steps. */
function StagePipeline({ stages, onStage }: { stages: Stage[]; onStage: (row: Stage) => void }) {
  const reduced = useReducedMotion();
  const total = stages.reduce((sum, row) => sum + row.count, 0);
  const visible = stages.filter((row) => row.count > 0);

  return (
    <Card className="h-full border-slate-200 shadow-2xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">Hồ sơ chấm điểm theo bước</CardTitle>
      </CardHeader>
      <CardContent className="space-y-5">
        {total > 0 ? (
          <>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold tabular-nums text-slate-900">{total}</span>
              <span className="text-sm text-slate-500">hồ sơ</span>
            </div>
            <div className="flex h-10 w-full gap-0.5 overflow-hidden rounded-lg bg-slate-100" role="img"
              aria-label={visible.map((row) => `${row.label}: ${row.count}`).join(", ")}>
              {visible.map((row, index) => {
                const percent = (row.count / total) * 100;
                return (
                  <motion.button
                    key={row.key}
                    type="button"
                    title={`${row.label}: ${row.count}`}
                    onClick={() => onStage(row)}
                    className="flex h-full min-w-0 items-center justify-center text-xs font-semibold text-white outline-none hover:brightness-110 focus-visible:ring-2 focus-visible:ring-[#21409A]"
                    style={{ backgroundColor: STAGE_COLORS[row.key] ?? "#21409A" }}
                    initial={reduced ? false : { width: 0 }}
                    animate={{ width: `${percent}%` }}
                    transition={{ duration: 0.8, delay: 0.45 + index * 0.12, ease: EASE }}
                  >
                    {percent >= 12 && <span className="truncate px-1 tabular-nums">{Math.round(percent)}%</span>}
                  </motion.button>
                );
              })}
            </div>
            <ul className="divide-y divide-slate-100">
              {stages.map((row) => (
                <li key={row.key}>
                  <button
                    type="button"
                    onClick={() => onStage(row)}
                    className="flex w-full items-center gap-3 rounded-md px-1 py-2 text-left text-sm transition-colors hover:bg-slate-50"
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: STAGE_COLORS[row.key] ?? "#21409A" }} />
                    <span className="flex-1 text-slate-700">{row.label}</span>
                    <span className="font-semibold tabular-nums text-slate-900">{row.count}</span>
                    <span className="w-10 text-right text-xs tabular-nums text-slate-500">{Math.round((row.count / total) * 100)}%</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p role="status" className="py-16 text-center text-sm text-slate-500">Chưa có hồ sơ chấm điểm đã nộp.</p>
        )}
      </CardContent>
    </Card>
  );
}
