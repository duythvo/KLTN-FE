import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";

/** Một lát của biểu đồ vành khuyên. */
export interface DonutItem {
  key: string;
  label: string;
  count: number;
  color: string;
}

// bán kính lỗ = bán kính - nét/2 = 57px; chữ ở giữa được chỉnh cỡ để nằm gọn trong lỗ
const DONUT = { size: 200, radius: 72, stroke: 30, gap: 1.5 };
const EASE = [0.22, 1, 0.36, 1] as const;

/** Biểu đồ vành khuyên tỉ lệ phần/tổng dùng chung cho các trang thống kê: vẽ dần khi tải, lát đang trỏ phóng to, lát khác mờ đi. */
export function DonutChart({
  items,
  centerLabel,
  onSelect,
  emptyText = "Chưa có dữ liệu.",
}: {
  items: DonutItem[];
  centerLabel: string;
  onSelect?: (key: string) => void;
  emptyText?: string;
}) {
  const reduced = useReducedMotion();
  const [hovered, setHovered] = useState<string | null>(null);
  const total = items.reduce((sum, row) => sum + row.count, 0);
  const visible = items.filter((row) => row.count > 0);
  const circumference = 2 * Math.PI * DONUT.radius;
  const center = DONUT.size / 2;
  const active = visible.find((row) => row.key === hovered);
  const share = (v: number) => (total ? Math.round((v / total) * 100) : 0);

  const gap = visible.length > 1 ? DONUT.gap : 0;
  const segments = visible.map((row, index) => {
    const before = visible.slice(0, index).reduce((sum, item) => sum + item.count, 0);
    const length = (row.count / total) * circumference;
    return { row, index, dash: Math.max(length - gap, 0.5), start: (before / total) * circumference };
  });

  if (total === 0)
    return (
      <p role="status" className="py-16 text-center text-sm text-slate-500">
        {emptyText}
      </p>
    );
  return (
    <div className="space-y-4">
      <div className="relative mx-auto" style={{ width: DONUT.size, height: DONUT.size }}>
        <svg
          viewBox={`0 0 ${DONUT.size} ${DONUT.size}`}
          className="h-full w-full -rotate-90 overflow-visible"
          role="img"
          aria-label={visible.map((row) => `${row.label}: ${row.count}`).join(", ")}
        >
          <circle cx={center} cy={center} r={DONUT.radius} fill="none" stroke="#f1f5f9" strokeWidth={DONUT.stroke} />
          {segments.map(({ row, index, dash, start }) => {
            const isActive = hovered === row.key;
            const dimmed = hovered !== null && !isActive;
            return (
              <motion.circle
                key={row.key}
                cx={center}
                cy={center}
                r={DONUT.radius}
                fill="none"
                stroke={row.color}
                strokeDashoffset={-start}
                className={`${onSelect ? "cursor-pointer" : ""} outline-none`}
                style={{ filter: isActive ? `drop-shadow(0 4px 10px ${row.color}66)` : undefined }}
                initial={reduced ? false : { strokeDasharray: `0 ${circumference}`, strokeWidth: DONUT.stroke }}
                animate={{
                  strokeDasharray: `${dash} ${circumference}`,
                  strokeWidth: isActive ? DONUT.stroke + 8 : DONUT.stroke,
                  opacity: dimmed ? 0.35 : 1,
                }}
                transition={{
                  strokeDasharray: { duration: 0.9, delay: 0.45 + index * 0.15, ease: EASE },
                  strokeWidth: { type: "spring", stiffness: 320, damping: 22 },
                  opacity: { duration: 0.2 },
                }}
                onMouseEnter={() => setHovered(row.key)}
                onMouseLeave={() => setHovered(null)}
                onClick={() => onSelect?.(row.key)}
              >
                <title>{`${row.label}: ${row.count}`}</title>
              </motion.circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <motion.div
            key={active?.key ?? "total"}
            initial={reduced ? false : { opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, ease: EASE }}
            className="flex max-w-[82px] flex-col items-center"
          >
            {/* count and % share one line so the label gets 3 lines and still fits the 114px hole */}
            <span className="flex items-baseline gap-1">
              <span
                className="text-3xl font-bold leading-none tabular-nums"
                style={{ color: active ? active.color : "#0f172a" }}
              >
                {active ? active.count : total}
              </span>
              {active && (
                <span className="text-xs font-semibold tabular-nums" style={{ color: active.color }}>
                  {share(active.count)}%
                </span>
              )}
            </span>
            <span
              className="mt-1 line-clamp-3 text-[11px] leading-tight text-slate-500"
              title={active?.label ?? centerLabel}
            >
              {active ? active.label : centerLabel}
            </span>
          </motion.div>
        </div>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((row) => {
          const isActive = hovered === row.key;
          return (
            <li key={row.key}>
              <button
                type="button"
                onClick={() => onSelect?.(row.key)}
                onMouseEnter={() => row.count > 0 && setHovered(row.key)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => row.count > 0 && setHovered(row.key)}
                onBlur={() => setHovered(null)}
                className={`flex w-full items-center gap-3 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-slate-50 ${isActive ? "bg-slate-50" : ""} ${onSelect ? "" : "cursor-default"}`}
              >
                <span
                  className={`h-2.5 w-2.5 shrink-0 rounded-full transition-transform ${isActive ? "scale-150" : ""}`}
                  style={{ backgroundColor: row.color }}
                />
                <span className="flex-1 text-slate-700">{row.label}</span>
                <span className="font-semibold tabular-nums text-slate-900">{row.count}</span>
                <span className="w-10 text-right text-xs tabular-nums text-slate-500">{share(row.count)}%</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
