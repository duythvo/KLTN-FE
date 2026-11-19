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
  { key: "passed", name: "Đạt", color: "#21409A" },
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
  // Cards are one-third width on xl, so always shorten; the tooltip and table keep the full name.
  const shortName = (name: string) => name.replace(/^Khoa\s+/, "").replace(/^Công nghệ\s+/, "CN ");
  // Single-line tick labels: size the axis to the longest name (~7px per char at 12px).
  const yWidth = Math.min(narrow ? 140 : 320, Math.max(80, ...faculties.map((row) => shortName(row.name).length * 7 + 12)));

  return (
    <div className="grid gap-5 xl:grid-cols-3">
      <Reveal index={0}>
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

      <Reveal index={1}>
        <StagePipeline stages={stages} onStage={onStage} />
      </Reveal>

      <Reveal index={2}>
        <Card className="h-full border-slate-200 shadow-2xs">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold text-slate-900">Kết quả đánh giá theo khoa</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {faculties.length ? (
              <>
                <div style={{ height: Math.max(220, faculties.length * 34 + 60) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={faculties} layout="vertical" margin={{ top: 4, right: 16, left: 0, bottom: 0 }} barCategoryGap={10}>
                      <CartesianGrid horizontal={false} stroke={GRID} />
                      <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} tickLine={false} axisLine={{ stroke: GRID }} />
                      <YAxis type="category" dataKey="name" width={yWidth} tickLine={false} axisLine={false}
                        tick={({ x, y, payload }: { x: number | string; y: number | string; payload: { value: string } }) => (
                          <text x={x} y={y} dy={4} textAnchor="end" fontSize={12} fill="#334155">{shortName(payload.value)}</text>
                        )} />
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

/** Donut: part-to-whole of scored submissions across processing steps. */
const DONUT = { size: 180, radius: 66, stroke: 22, gap: 1.5 };

function StagePipeline({ stages, onStage }: { stages: Stage[]; onStage: (row: Stage) => void }) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  const total = stages.reduce((sum, row) => sum + row.count, 0);
  const visible = stages.filter((row) => row.count > 0);
  const circumference = 2 * Math.PI * DONUT.radius;
  const center = DONUT.size / 2;
  const active = visible.find((row) => row.key === hovered);

  const gap = visible.length > 1 ? DONUT.gap : 0;
  const segments = visible.map((row, index) => {
    const before = visible.slice(0, index).reduce((sum, item) => sum + item.count, 0);
    const length = (row.count / total) * circumference;
    return { row, index, dash: Math.max(length - gap, 0.5), start: (before / total) * circumference };
  });

  return (
    <Card className="h-full border-slate-200 shadow-2xs">
      <CardHeader className="pb-2">
        <CardTitle className="text-base font-semibold text-slate-900">Hồ sơ chấm điểm theo bước</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {total > 0 ? (
          <>
            <div className="relative mx-auto" style={{ width: DONUT.size, height: DONUT.size }}>
              <svg viewBox={`0 0 ${DONUT.size} ${DONUT.size}`} className="h-full w-full -rotate-90 overflow-visible" role="img"
                aria-label={visible.map((row) => `${row.label}: ${row.count}`).join(", ")}>
                <circle cx={center} cy={center} r={DONUT.radius} fill="none" stroke="#f1f5f9" strokeWidth={DONUT.stroke} />
                {segments.map(({ row, index, dash, start }) => {
                  const color = STAGE_COLORS[row.key] ?? "#21409A";
                  const isActive = hovered === row.key;
                  const dimmed = hovered !== null && !isActive;
                  return (
                    <motion.circle
                      key={row.key}
                      cx={center}
                      cy={center}
                      r={DONUT.radius}
                      fill="none"
                      stroke={color}
                      strokeDashoffset={-start}
                      className="cursor-pointer outline-none"
                      style={{ filter: isActive ? `drop-shadow(0 4px 10px ${color}66)` : undefined }}
                      initial={reduced ? false : { strokeDasharray: `0 ${circumference}`, strokeWidth: DONUT.stroke }}
                      animate={{
                        strokeDasharray: `${dash} ${circumference}`,
                        strokeWidth: isActive ? DONUT.stroke + 10 : DONUT.stroke,
                        opacity: dimmed ? 0.35 : 1,
                      }}
                      transition={{
                        strokeDasharray: { duration: 0.9, delay: 0.45 + index * 0.15, ease: EASE },
                        strokeWidth: { type: "spring", stiffness: 320, damping: 22 },
                        opacity: { duration: 0.2 },
                      }}
                      onMouseEnter={() => setHovered(row.key)}
                      onMouseLeave={() => setHovered(null)}
                      onClick={() => onStage(row)}
                    >
                      <title>{`${row.label}: ${row.count}`}</title>
                    </motion.circle>
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <motion.span
                  key={active?.key ?? "total"}
                  initial={reduced ? false : { opacity: 0, scale: 0.85 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.25, ease: EASE }}
                  className="text-4xl font-bold tabular-nums"
                  style={{ color: active ? STAGE_COLORS[active.key] ?? "#21409A" : "#0f172a" }}
                >
                  {active ? active.count : total}
                </motion.span>
                <span className="mt-0.5 max-w-[120px] text-xs leading-tight text-slate-500">
                  {active ? `${active.label} · ${Math.round((active.count / total) * 100)}%` : "hồ sơ chấm điểm"}
                </span>
              </div>
            </div>
            <ul className="divide-y divide-slate-100">
              {stages.map((row) => {
                const isActive = hovered === row.key;
                return (
                  <li key={row.key}>
                    <button
                      type="button"
                      onClick={() => onStage(row)}
                      onMouseEnter={() => row.count > 0 && setHovered(row.key)}
                      onMouseLeave={() => setHovered(null)}
                      onFocus={() => row.count > 0 && setHovered(row.key)}
                      onBlur={() => setHovered(null)}
                      className={`flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-slate-50 ${isActive ? "bg-slate-50" : ""}`}
                    >
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform ${isActive ? "scale-150" : ""}`}
                        style={{ backgroundColor: STAGE_COLORS[row.key] ?? "#21409A" }} />
                      <span className="flex-1 text-slate-700">{row.label}</span>
                      <span className="font-semibold tabular-nums text-slate-900">{row.count}</span>
                      <span className="w-10 text-right text-xs tabular-nums text-slate-500">{Math.round((row.count / total) * 100)}%</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        ) : (
          <p role="status" className="py-16 text-center text-sm text-slate-500">Chưa có hồ sơ chấm điểm đã nộp.</p>
        )}
      </CardContent>
    </Card>
  );
}
